"""AI(LLM)를 부르는 곳. AI를 바꾸고 싶으면 이 파일만 고치면 된다.

.env 설정
  LLM_PROVIDER = clova (기본) 또는 ollama
  LLM_API_KEY  = CLOVA Studio API 키 (clova일 때만 필요)
  LLM_MODEL    = 모델 이름 (clova 기본 HCX-DASH-002, ollama 기본 qwen3:4b)
"""
import json
import os
import random
import threading
import time
import urllib.error
import urllib.request
import uuid

CLOVA_URL = "https://clovastudio.stream.ntruss.com/v3/chat-completions/{model}"
OLLAMA_URL = "http://localhost:11434/api/chat"


class LLMError(Exception):
    """AI 호출이 실패했을 때. 메시지에 API 키는 절대 넣지 않는다."""


# 동시에 AI에 보내는 요청 수를 제한한다. (여러 사람이 한꺼번에 눌러도 호출 한도에 덜 걸리게)
_SLOTS = threading.BoundedSemaphore(int(os.getenv("LLM_MAX_PARALLEL", "4")))
# 호출 한도(429)나 일시적인 서버 오류일 때는 잠시 기다렸다가 다시 시도한다.
# 발표장처럼 30명 넘게 한꺼번에 누르면 3번(약 6초)으로는 모자라서 5번(최대 약 16초)까지 기다린다.
RETRY_CODES = {429, 500, 502, 503, 504}
MAX_TRIES = int(os.getenv("LLM_MAX_TRIES", "5"))


def chat(system: str, user: str, max_tokens: int = 512) -> str:
    """system(역할 지시문)과 user(질문)를 AI에 보내고 답 글자를 돌려준다."""
    provider = os.getenv("LLM_PROVIDER", "clova").strip().lower()
    with _SLOTS:
        if provider == "ollama":
            return _ollama(system, user)
        return _clova(system, user, max_tokens)


def _post(url: str, headers: dict, body: dict, timeout: int = 40) -> dict:
    for attempt in range(1, MAX_TRIES + 1):
        req = urllib.request.Request(
            url, data=json.dumps(body).encode("utf-8"), headers=headers, method="POST"
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as res:
                return json.loads(res.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code in RETRY_CODES and attempt < MAX_TRIES:
                # 1.5초, 3초, 4.5초, 5초(+0~1초)씩 늘려 기다린다. 무작위 시간을 더해 여러 사람이 동시에 다시 부르지 않게 한다.
                time.sleep(min(1.5 * attempt, 5) + random.random())
                continue
            raise LLMError(f"HTTP {e.code}") from None
        except Exception as e:  # 연결 실패, 시간 초과 등
            raise LLMError(type(e).__name__) from None
    raise LLMError("재시도 초과")


def _clova(system: str, user: str, max_tokens: int) -> str:
    key = os.getenv("LLM_API_KEY", "").strip()
    if not key or key.startswith("여기에"):
        raise LLMError("LLM_API_KEY가 설정되지 않았어요")
    model = os.getenv("LLM_MODEL", "HCX-DASH-002").strip()
    headers = {
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "Accept": "application/json",
        "X-NCP-CLOVASTUDIO-REQUEST-ID": uuid.uuid4().hex,
    }

    def body(as_parts: bool) -> dict:
        # content를 글자 하나로 보내는 방식과, [{type:text}] 목록으로 보내는 방식 둘 다 시도한다.
        def msg(role: str, text: str) -> dict:
            content = [{"type": "text", "text": text}] if as_parts else text
            return {"role": role, "content": content}

        return {
            "messages": [msg("system", system), msg("user", user)],
            "maxTokens": max_tokens,
            "temperature": 0.1,
            "topP": 0.8,
            "topK": 0,
            "repetitionPenalty": 1.1,
        }

    url = CLOVA_URL.format(model=model)
    try:
        data = _post(url, headers, body(as_parts=False))
    except LLMError as first:
        if str(first) != "HTTP 400":
            raise
        data = _post(url, headers, body(as_parts=True))

    code = str(data.get("status", {}).get("code", ""))
    if code and code != "20000":
        raise LLMError(f"CLOVA 오류 {code}")
    try:
        return data["result"]["message"]["content"]
    except (KeyError, TypeError):
        raise LLMError("CLOVA 응답 형식이 달라요") from None


def _ollama(system: str, user: str) -> str:
    body = {
        "model": os.getenv("LLM_MODEL", "qwen3:4b").strip(),
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        "stream": False,
        "think": False,  # qwen3의 긴 '생각' 출력을 끈다
        "options": {"temperature": 0.1},
    }
    data = _post(os.getenv("OLLAMA_URL", OLLAMA_URL), {"Content-Type": "application/json"}, body, timeout=120)
    try:
        return data["message"]["content"]
    except (KeyError, TypeError):
        raise LLMError("Ollama 응답 형식이 달라요") from None
