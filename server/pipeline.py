"""/check의 분석 흐름.

1. AI: 학생 문장에서 사건 고르기          (prompts/split_plan.md)
2. 코드: data/risk_rules.json에서 규칙 찾기 (위험 판단은 AI가 아니라 규칙이 한다)
3. AI: 규칙마다 쉬운 2문장으로 풀어쓰기    (prompts/write_card.md)
4. 코드: docs/api.md 모양으로 묶기
"""
import json
import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import llm

ROOT = Path(__file__).resolve().parent.parent


def _read(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


SPLIT_PROMPT = _read("prompts/split_plan.md")
CARD_PROMPT = _read("prompts/write_card.md")
INQUIRY_PROMPT = _read("prompts/write_inquiry.md")
RISK_RULES = json.loads(_read("data/risk_rules.json"))
RULES = {r["id"]: r for r in json.loads(_read("data/rules.json"))}

# split_plan.md의 "사건 목록: ..." 줄에서 허용하는 사건 이름을 읽는다. (사건 목록을 한 곳에서만 관리)
_m = re.search(r"사건 목록:\s*(.+)", SPLIT_PROMPT)
ALLOWED_EVENTS = [e.strip() for e in _m.group(1).split(",")] if _m else []

GREETING = "안녕하세요, ○○학과 [학번] [이름]입니다."
LEVEL_ORDER ={"높음": 0, "중간": 1, "낮음": 2}
LEAVE_KINDS = {"입학학기휴학", "장기휴학", "학기중휴학"}  # 해당하면 일반휴학도 함께 본다
SOURCE_LABEL = {"학칙": "학칙", "교학": "교학규정", "장학": "장학규정", "장학지침": "장학사업 운영 지침"}

# TODO: 신청 순서(steps)는 아직 확정된 데이터가 없다. 팀과 확인 후 고칠 것.
STEP_OF = [
    ({"입학학기휴학", "일반휴학", "장기휴학", "학기중휴학"}, "휴학 신청"),
    ({"군휴학"}, "군휴학 전환"),
    ({"복학"}, "복학 신청"),
    ({"재수강", "수강변경", "소수학점수강", "저학점수강"}, "수강 신청"),
    ({"교환학생"}, "교환학생 신청"),
    ({"복수전공"}, "복수전공 신청"),
    ({"조기졸업"}, "조기졸업 신청"),
]


def _parse_json(text: str) -> dict:
    m = re.search(r"\{.*\}", text, re.S)
    if not m:
        raise ValueError("AI 답에서 JSON을 찾지 못했어요")
    return json.loads(m.group(0))


# 같은 문장의 사건 고르기 결과를 기억한다. 발표장에서 여러 명이 같은 예시 문장을 넣으면
# AI를 다시 부르지 않아 호출 한도에 덜 걸린다. 문장 원문은 메모리에만 두고 파일·로그에는 남기지 않는다.
_SPLIT_CACHE: dict = {}
_SPLIT_LOCK = threading.Lock()
_SPLIT_CACHE_MAX = 500


def split_events(plan: str):
    """문장 -> (사건 목록, 범위밖 목록). 같은 문장이면 기억해 둔 결과를 쓴다."""
    key = " ".join(plan.split())
    with _SPLIT_LOCK:
        hit = _SPLIT_CACHE.get(key)
    if hit:
        return list(hit[0]), list(hit[1])
    events, out_of_scope = _split_events_ai(plan)
    with _SPLIT_LOCK:
        if len(_SPLIT_CACHE) >= _SPLIT_CACHE_MAX:
            _SPLIT_CACHE.pop(next(iter(_SPLIT_CACHE)))  # 가장 오래된 것부터 지운다
        _SPLIT_CACHE[key] = (list(events), list(out_of_scope))
    return events, out_of_scope


def _split_events_ai(plan: str):
    """AI에게 문장에서 사건을 고르게 한다."""
    data = None
    for _ in range(2):  # AI가 JSON 형식을 안 지키면 한 번 더 묻는다
        try:
            data = _parse_json(llm.chat(SPLIT_PROMPT, plan, max_tokens=300))
            break
        except ValueError:
            continue
    if data is None:
        # 두 번 다 형식을 못 지키면(예: 학사와 무관한 문장) 사건 없음으로 처리한다.
        # 뜻 없는 입력("ㅁㄴㅇㄹ")은 범위밖도 비워서 화면이 '질문을 이해하지 못했어요'로 안내하게 한다.
        return [], ([] if _is_gibberish(plan) else [plan[:30]])
    events = []
    for e in data.get("사건", []):
        if e in ALLOWED_EVENTS and e not in events:  # 목록에 없는 사건은 버린다
            events.append(e)
    if LEAVE_KINDS & set(events) and "일반휴학" not in events:
        events.append("일반휴학")
    # 이미 사건으로 고른 것이 범위밖에도 들어간 경우를 뺀다
    out_of_scope = [str(x) for x in data.get("범위밖", []) if str(x) not in ALLOWED_EVENTS]
    return _adjust_events(plan, events, out_of_scope)


def _is_gibberish(plan: str) -> bool:
    """뜻 없는 입력인지. 화면(frontend/app.js의 isGibberish)과 같은 기준:
    완성된 한글(가~힣)이 2자 미만이고 영어 단어도 3개 미만이면 뜻 없는 입력으로 본다. (예: ㅁㄴㅇㄹ, ㅋㅋㅋ, 123)"""
    return len(re.findall(r"[가-힣]", plan)) < 2 and len(re.findall(r"[A-Za-z]+", plan)) < 3


def _adjust_events(plan: str, events: list, out_of_scope: list):
    """AI가 고른 사건을 정해진 규칙으로 보정한다. (제안: 이정훈, 2026-12-18)
    지시문에 예시가 있어도 AI가 자주 틀리는 숫자 비교·문맥 속 사건만 다룬다.
    AI를 다시 부르지 않으므로 느려지지 않고, 같은 문장이면 항상 같은 결과가 나온다.
    1번은 사건을 빼기만, 2·3번은 붙이기만 해서 AI가 맞게 고른 것을 거꾸로 망가뜨리지 않는다."""
    events = list(events)

    # 1) 학점 숫자: 문장 속 "N학점"이 모두 기준 이상이면 그 사건을 뺀다.
    #    숫자가 여러 개면 가장 작은 값으로 본다("15학점 중 9학점만" → 9). 기준 12·6은 risk_rules.json R11·R13과 같다.
    nums = [int(n) for n in re.findall(r"(\d+)\s*학점", plan)]
    if nums and min(nums) >= 12 and "저학점수강" in events:
        events.remove("저학점수강")
    if nums and min(nums) >= 6 and "소수학점수강" in events:
        events.remove("소수학점수강")

    # 2) 종류를 말하지 않은 장학금은 성적장학금으로 본다. 국가·근로장학금이거나 장학금을 부정하면 붙이지 않는다.
    if ("장학금" in plan and "성적장학금" not in events
            and not re.search(r"국가장학금|근로장학금", plan)
            and not re.search(r"장학금[은는을이]?\s*(신경\s*안|말고|상관\s*없|관심\s*없|안\s*받아도|필요\s*없)", plan)):
        events.append("성적장학금")

    # 3) 복학 문장의 이전 휴학: 군 관련 말이 있으면 군휴학, 아니면 '휴학 끝·쉬다가' 같은 말이 있을 때 일반휴학.
    if "복학" in events:
        if re.search(r"군대|군\s*복무|전역|제대|입대", plan):
            if "군휴학" not in events:
                events.append("군휴학")
        elif re.search(r"휴학\s*끝|휴학\s*마치|쉬던|쉬다가", plan) and "일반휴학" not in events:
            events.append("일반휴학")

    # 4) 뜻 없는 입력은 범위밖도 비운다. ("점심 뭐 먹지" 같은 정상 문장은 건드리지 않는다)
    if _is_gibberish(plan):
        out_of_scope = []

    return events, out_of_scope


def match_rules(events):
    """사건이 규칙의 조건을 모두 만족하면 그 규칙을 고른다. 위험도 높은 순."""
    found = [r for r in RISK_RULES if set(r["조건"]) <= set(events)]
    return sorted(found, key=lambda r: (LEVEL_ORDER.get(r["위험도"], 9), r["id"]))


def _label(rule_id: str) -> str:
    rule = RULES.get(rule_id)
    if not rule:
        return rule_id
    return f"{SOURCE_LABEL.get(rule_id.split('-')[0], rule_id.split('-')[0])} {rule['조문']}"


def _clean(text: str) -> str:
    """AI 설명에 섞인 마크다운 기호(**, #, -)와 줄바꿈을 정리해 한 문단으로 만든다."""
    text = re.sub(r"\*\*|__|`", "", text)
    text = re.sub(r"^\s*[#>\-•]+\s*", "", text, flags=re.M)
    return re.sub(r"\s*\n+\s*", " ", text).strip()


# 카드 설명은 학생이 뭐라고 입력했는지와 상관없이 규칙마다 똑같은 내용이다.
# 그래서 한 번 AI가 쓴 설명은 기억해 두고 다시 쓴다. (AI 호출이 줄어 호출 한도에 덜 걸리고 응답도 빨라진다)
# 서버를 다시 켜면 비워지므로 지시문이나 규칙을 고친 뒤에는 재시작만 하면 새로 만든다.
_CARD_CACHE: dict = {}
_CACHE_LOCK = threading.Lock()


def _ask_card(rule: dict) -> str:
    """AI에게 카드 설명을 받는다. 실패하면 LLMError."""
    articles = "\n\n".join(
        f"{_label(i)} ({RULES[i]['제목']})\n{RULES[i]['원문']}" for i in rule["근거"] if i in RULES
    )
    user = (
        f"[위험 규칙]\n요지: {rule['요지']}\n제안: {rule['제안']}\n확신도: {rule['확신도']}\n\n"
        f"[조문 원문]\n{articles}\n\n설명 문장만 출력하라."
    )
    text = _clean(llm.chat(CARD_PROMPT, user, max_tokens=300))
    if not text:
        raise llm.LLMError("빈 설명")
    return text


def explain(rule: dict) -> str:
    """규칙 하나를 쉬운 2문장으로. AI가 실패하면 규칙의 요지를 그대로 쓴다. (요지는 기억하지 않는다)"""
    with _CACHE_LOCK:
        cached = _CARD_CACHE.get(rule["id"])
    if cached:
        return cached
    try:
        text = _ask_card(rule)
    except llm.LLMError as e:
        print("카드 설명 AI 실패, 규칙 요지로 대체:", e)
        return rule["요지"]
    with _CACHE_LOCK:
        _CARD_CACHE[rule["id"]] = text
    return text


def warm_up() -> None:
    """서버를 켠 직후 모든 규칙의 카드 설명을 미리 만들어 둔다. 실패하면 조용히 멈춘다."""
    for rule in RISK_RULES:
        with _CACHE_LOCK:
            if rule["id"] in _CARD_CACHE:
                continue
        try:
            text = _ask_card(rule)
        except llm.LLMError as e:
            print("미리 채우기 중단:", e)
            return
        with _CACHE_LOCK:
            _CARD_CACHE[rule["id"]] = text
        time.sleep(0.7)  # 호출 한도에 걸리지 않게 천천히
    print(f"카드 설명 {len(_CARD_CACHE)}개 미리 채움")


def _first_sentence(text: str) -> str:
    m = re.match(r"(.+?[.!?。])(\s|$)", text)
    return (m.group(1) if m else text)[:60]


def write_inquiry(risk_title: str, basis: list, description: str) -> dict:
    """문의 메일 제목과 본문을 만든다. AI가 실패하면 AI 없이 만든 기본 문구를 돌려준다."""
    label_to_id = {_label(i): i for i in RULES}
    articles = "\n\n".join(
        f"{b}\n{RULES[label_to_id[b]]['원문']}" for b in basis if b in label_to_id
    )
    user = (
        f"[위험 카드]\n제목: {risk_title}\n설명: {description or '(없음)'}\n근거: {', '.join(basis) or '(없음)'}\n\n"
        f"[조문 원문]\n{articles or '(없음)'}\n\nJSON만 출력하라."
    )
    try:
        data = _parse_json(llm.chat(INQUIRY_PROMPT, user, max_tokens=600))
        subject = _clean(str(data.get("제목", "")))
        mail = str(data.get("본문", "")).replace("**", "").strip()
        if subject and mail:
            # 첫 인사 줄은 AI가 바꾸지 못하게 항상 같은 문장으로 고정한다. (학번·이름은 학생이 직접 채움)
            if mail.startswith("안녕하세요"):
                mail = mail.split("\n", 1)[1].lstrip("\n") if "\n" in mail else ""
            mail = GREETING + ("\n\n" + mail if mail else "")
            return {"subject": subject, "body": mail}
    except (llm.LLMError, ValueError) as e:
        print("문의 문구 AI 실패, 기본 문구로 대체:", type(e).__name__, e)
    # AI 없이 만드는 기본 문구
    lines = [GREETING, f"{risk_title} 관련해서 확인하고 싶은 점이 있어 연락드렸습니다."]
    if description:
        lines.append(description)
    lines += ["규정만으로는 판단이 어려워서, 확인 가능할까요?", "답변 주시면 감사하겠습니다!"]
    return {"subject": f"{risk_title} 문의"[:60], "body": "\n\n".join(lines)}


def build_steps(events, risks):
    steps = [name for kinds, name in STEP_OF if kinds & set(events)]
    if any(r["confidence"] == "학과 확인 필요" for r in risks):
        steps.append("학과 확인")
    return steps


def run_check(plan: str) -> dict:
    events, out_of_scope = split_events(plan)
    rules = match_rules(events)
    with ThreadPoolExecutor(max_workers=4) as pool:  # 설명을 동시에 만들어 시간을 줄인다
        descriptions = list(pool.map(explain, rules))
    risks = [
        {
            "level": r["위험도"],
            # title: risk_rules.json의 짧은 제목. 아직 없는 규칙이면 설명의 첫 문장으로 대신한다.
            "title": r.get("제목") or _first_sentence(desc),
            "description": desc,  # AI가 쓴 쉬운 설명
            "confidence": r["확신도"],
            "basis": [_label(i) for i in r["근거"]],
            "suggestion": r["제안"],
        }
        for r, desc in zip(rules, descriptions)
    ]
    return {
        "events": events,
        "risks": risks,
        "steps": build_steps(events, risks),
        "out_of_scope": out_of_scope,
    }
