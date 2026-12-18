import os
import threading
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

load_dotenv()

import llm  # noqa: E402  (.env를 읽은 뒤에 불러온다)
from pipeline import run_check, warm_up, write_inquiry  # noqa: E402

app = FastAPI(title="학칙 내비 서버")


@app.on_event("startup")
def _warm_up_cards():
    # 서버가 켜진 뒤 뒤에서 카드 설명을 미리 만들어 둔다. (첫 손님도 빠르게)
    threading.Thread(target=warm_up, daemon=True).start()

# 프론트(HTML)가 다른 주소에서 호출해도 되도록 허용
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class CheckRequest(BaseModel):
    plan: str = ""


class InquiryRequest(BaseModel):
    risk_title: str = ""
    basis: list[str] = []
    description: str = ""  # /check 응답의 description (없으면 빈 문자열)


@app.get("/health")
def health():
    # 서버가 살아 있는지 확인하는 용도
    return {"status": "ok"}


@app.post("/check")
def check(body: CheckRequest):
    plan = body.plan.strip()
    if not plan:
        return JSONResponse(status_code=400, content={"error": "계획 문장을 입력해 주세요."})
    if len(plan) > 1000:
        return JSONResponse(status_code=400, content={"error": "계획 문장이 너무 길어요. 1000자 이하로 입력해 주세요."})

    try:
        return run_check(plan)
    except (llm.LLMError, ValueError) as e:
        # 개인정보(입력 문장)와 API 키는 로그에 남기지 않는다.
        print("분석 실패:", type(e).__name__, e)
        return JSONResponse(
            status_code=502,
            content={"error": "AI 연결에 문제가 있어요. 잠시 후 다시 시도해 주세요."},
        )


@app.post("/inquiry")
def inquiry(body: InquiryRequest):
    if not body.risk_title.strip():
        return JSONResponse(status_code=400, content={"error": "위험 카드 제목이 필요해요."})

    if len(body.risk_title) > 200 or len(body.description) > 1000 or len(body.basis) > 10:
        return JSONResponse(status_code=400, content={"error": "보낸 내용이 너무 길어요."})

    # AI가 실패해도 기본 문구로 돌려주므로 오류 없이 항상 응답한다.
    return write_inquiry(body.risk_title.strip(), body.basis, body.description.strip())


# 화면의 "규정 둘러보기", "자주 묻는 질문"이 불러 쓰는 데이터.
# data 폴더를 통째로 열지 않고, 아래 두 파일만 /data/파일이름 으로 내보낸다.
# (data/raw 안의 원본 PDF 등이 인터넷에 공개되지 않게 하기 위해서)
DATA_DIR = Path(__file__).resolve().parent.parent / "data"
PUBLIC_DATA_FILES = {"rules.json", "risk_rules.json"}


@app.get("/data/{filename}")
def get_data(filename: str):
    if filename not in PUBLIC_DATA_FILES:
        return JSONResponse(status_code=404, content={"error": "없는 파일이에요."})
    return FileResponse(DATA_DIR / filename, media_type="application/json")


# 화면(frontend/ 폴더)을 같은 서버에서 내보낸다.
# 위의 API 주소(/health, /check, /inquiry, /docs)가 먼저 처리되고,
# 나머지 주소(예: /)는 화면 파일로 연결된다. 반드시 맨 아래에 둔다.
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"


class FreshStaticFiles(StaticFiles):
    """화면 파일을 내보낼 때 '쓰기 전에 바뀌었는지 꼭 확인하라'고 알려 준다.
    이 설정이 없으면 휴대폰이 예전 app.js를 기억해 두고 써서, 자동 배포한 수정이 바로 안 보일 수 있다.
    바뀌지 않았으면 서버가 '그대로야'(304)만 답하므로 느려지지 않는다. 아이콘 그림은 하루 동안 기억해도 된다."""

    async def get_response(self, path, scope):
        res = await super().get_response(path, scope)
        res.headers["Cache-Control"] = "public, max-age=86400" if path.replace("\\", "/").startswith("icons/") else "no-cache"
        return res


@app.get("/qr")
@app.get("/qr/")
def qr_entry(request: Request):
    """발표 QR이 가리키는 주소. 서버가 휴대폰 종류를 보고 바로 나눈다.
    안드로이드(갤럭시 등)는 앱 설치 안내 화면으로, 아이폰·PC는 화면을 그리기도 전에 웹사이트(/)로 보낸다.
    화면 안의 자바스크립트에만 맡기면 인터넷이 느릴 때 아이폰에서 내려받기가 끼어들 수 있어서 서버에서 먼저 나눈다."""
    ua = request.headers.get("user-agent", "")
    headers = {"Cache-Control": "no-store", "Vary": "User-Agent"}
    if "android" in ua.lower():
        return FileResponse(FRONTEND_DIR / "qr" / "index.html", media_type="text/html", headers=headers)
    return RedirectResponse("/", status_code=302, headers=headers)


if (FRONTEND_DIR / "index.html").exists():
    app.mount("/", FreshStaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=int(os.getenv("PORT", "3000")), reload=True)
