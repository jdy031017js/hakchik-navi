"""학칙 내비 정답지 돌리기

사용법 (저장소 맨 위 폴더에서):
    python scripts/run_tests.py
    python scripts/run_tests.py --cases data/test_cases_v2.json --type 경계
    python scripts/run_tests.py --server http://localhost:3000

서버의 /check에 각 문장을 보내고, AI가 고른 사건과 범위밖 여부를 정답과 비교한다.
위험 카드는 사건이 맞으면 코드가 똑같이 고르므로 사건만 맞으면 된다.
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
    if args.type:
        cases = [c for c in cases if c.get("유형") == args.type]

    rows, by_type = [], Counter()
    passed = 0
    for i, c in enumerate(cases, 1):
        res = check(args.server, c["계획"])
        want = c["정답"]
        if "_error" in res:
            ok, got_ev, got_oos = False, None, None
            note = res["_error"]
        else:
            got_ev = res.get("events", [])
            got_oos = bool(res.get("out_of_scope"))
            ev_ok = set(got_ev) == set(want["사건"])
            oos_ok = got_oos == want["범위밖_있음"]
            ok = ev_ok and oos_ok
            note = "" if ok else ("사건 다름" if not ev_ok else "범위밖 다름")
        passed += ok
        by_type[(c.get("유형", "-"), ok)] += 1
        mark = "O" if ok else "X"
        print(f"[{mark}] {c['id']} {c.get('유형', '')} | {c['계획'][:40]}")
        if not ok:
            print(f"      정답 사건: {want['사건']} / 범위밖 {want['범위밖_있음']}")
            print(f"      AI 사건:   {got_ev} / 범위밖 {got_oos}  ({note})")
        rows.append({"id": c["id"], "유형": c.get("유형"), "계획": c["계획"], "통과": ok,
                     "정답_사건": want["사건"], "AI_사건": got_ev, "AI_범위밖": got_oos, "메모": note})
        if i < len(cases):
            time.sleep(args.wait)

    total = len(cases)
    print(f"\n통과 {passed}/{total} ({passed / total:.0%})" if total else "케이스 없음")
    for t in sorted({t for t, _ in by_type}):
        o, x = by_type[(t, True)], by_type[(t, False)]
        print(f"  {t}: {o}/{o + x}")

    out_dir = ROOT / "data" / "test_results"
    out_dir.mkdir(parents=True, exist_ok=True)
    out = out_dir / (datetime.now().strftime("%Y%m%d_%H%M") + ".json")
    json.dump({"통과": passed, "전체": total, "결과": rows}, open(out, "w", encoding="utf-8"),
              ensure_ascii=False, indent=2)
    print(f"결과 저장: {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
