"""학칙 내비 정답지 돌리기

사용법 (저장소 맨 위 폴더에서):
    python scripts/run_tests.py
    python scripts/run_tests.py --cases data/test_cases_v2.json --type 경계
    python scripts/run_tests.py --server http://localhost:3000

서버의 /check에 각 문장을 보내고 세 가지를 본다.
  1) AI가 고른 사건이 정답과 같은가
  2) 위험 카드가 몇 장 나왔나 (정답 몇 장 vs 실제 몇 장)
  3) 카드가 0장인데 원래 나와야 했던 경우 (학생에게 "위험 없음"처럼 보이는 가장 위험한 실패)
결과는 화면에 찍고, data/test_results/날짜_시간.json에도 남긴다.
"""
import argparse
import json
import time
import urllib.error
import urllib.request
from collections import Counter
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def check(server: str, plan: str) -> dict:
    req = urllib.request.Request(
        server.rstrip("/") + "/check",
        data=json.dumps({"plan": plan}).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as res:
            return json.load(res)
    except urllib.error.HTTPError as e:
        return {"_error": f"HTTP {e.code}"}
    except Exception as e:  # 연결 실패 등
        return {"_error": type(e).__name__}


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--server", default="http://101.79.18.181:3000")
    p.add_argument("--cases", default=str(ROOT / "data" / "test_cases_v2.json"))
    p.add_argument("--type", help="이 유형만 돌리기 (예: 경계, 범위밖)")
    p.add_argument("--wait", type=float, default=2.0, help="요청 사이 쉬는 초 (AI 호출 한도 때문)")
    args = p.parse_args()

    cases = json.load(open(args.cases, encoding="utf-8"))["cases"]
    # 정답 위험 id → 카드 제목 (서버 응답에는 id가 없어서 제목으로 맞춘다)
    rr = json.load(open(ROOT / "data" / "risk_rules.json", encoding="utf-8"))
    title_of = {r["id"]: r.get("제목", r["id"]) for r in rr}
    if args.type:
        cases = [c for c in cases if c.get("유형") == args.type]

    rows, by_type = [], Counter()
    passed = 0
    zero_missed, zero_ok, fewer, more = [], 0, [], []
    for i, c in enumerate(cases, 1):
        res = check(args.server, c["계획"])
        want = c["정답"]
        want_titles = [title_of.get(x, x) for x in want.get("위험", [])]
        if "_error" in res:
            ok, got_ev, got_oos, got_titles = False, None, None, []
            note = res["_error"]
        else:
            got_ev = res.get("events", [])
            got_oos = bool(res.get("out_of_scope"))
            got_titles = [r.get("title", "") for r in res.get("risks", [])]
            ev_ok = set(got_ev) == set(want["사건"])
            oos_ok = got_oos == want["범위밖_있음"]
            ok = ev_ok and oos_ok
            note = "" if ok else ("사건 다름" if not ev_ok else "범위밖 다름")
        n_want, n_got = len(want_titles), len(got_titles)
        if "_error" not in res:
            if n_got == 0 and n_want == 0:
                zero_ok += 1
            elif n_got == 0:
                zero_missed.append(c)
            elif n_got < n_want:
                fewer.append(c)
            elif n_got > n_want:
                more.append(c)
        passed += ok
        by_type[(c.get("유형", "-"), ok)] += 1
        mark = "O" if ok else "X"
        warn = "  ⚠ 카드 0장(원래 나와야 함)" if n_got == 0 and n_want > 0 and "_error" not in res else ""
        print(f"[{mark}] {c['id']} {c.get('유형', '')} | 카드 정답 {n_want} / 실제 {n_got}{warn} | {c['계획'][:36]}")
        if not ok or n_got != n_want:
            print(f"      정답 사건: {want['사건']} / 범위밖 {want['범위밖_있음']}")
            print(f"      AI 사건:   {got_ev} / 범위밖 {got_oos}  {note}")
            missing = [t for t in want_titles if t not in got_titles]
            extra = [t for t in got_titles if t not in want_titles]
            if missing: print(f"      빠진 카드: {missing}")
            if extra:   print(f"      더 나온 카드: {extra}")
        rows.append({"id": c["id"], "유형": c.get("유형"), "계획": c["계획"], "통과": ok,
                     "정답_사건": want["사건"], "AI_사건": got_ev, "AI_범위밖": got_oos,
                     "정답_카드": want_titles, "실제_카드": got_titles, "메모": note})
        if i < len(cases):
            time.sleep(args.wait)

    total = len(cases)
    print(f"\n사건 일치 {passed}/{total} ({passed / total:.0%})" if total else "케이스 없음")
    for t in sorted({t for t, _ in by_type}):
        o, x = by_type[(t, True)], by_type[(t, False)]
        print(f"  {t}: {o}/{o + x}")
    print("\n[카드 개수]")
    print(f"  카드 0장인데 원래 나와야 함: {len(zero_missed)}건  ← 학생에게 '위험 없음'처럼 보이는 실패")
    for c in zero_missed:
        print(f"    - {c['id']} {c['계획'][:40]}")
    print(f"  카드가 정답보다 적음: {len(fewer)}건 / 많음: {len(more)}건")
    print(f"  카드 0장이 맞는 경우(범위밖 등): {zero_ok}건")

    out_dir = ROOT / "data" / "test_results"
    out_dir.mkdir(parents=True, exist_ok=True)
    out = out_dir / (datetime.now().strftime("%Y%m%d_%H%M") + ".json")
    json.dump({"사건_일치": passed, "전체": total, "카드0_놓침": [c["id"] for c in zero_missed], "결과": rows}, open(out, "w", encoding="utf-8"),
              ensure_ascii=False, indent=2)
    print(f"결과 저장: {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
