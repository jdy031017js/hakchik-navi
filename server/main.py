import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

load_dotenv()

app = FastAPI(title="학칙 내비 서버")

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


@app.get("/health")
def health():
    # 서버가 살아 있는지 확인하는 용도
    return {"status": "ok"}


@app.post("/check")
def check(body: CheckRequest):
    if not body.plan.strip():
        return JSONResponse(status_code=400, content={"error": "계획 문장을 입력해 주세요."})

    # TODO: AI 연결 후 실제 분석으로 교체 (지금은 docs/api.md 예시와 같은 목 응답)
    return {
        "events": ["일반휴학", "군휴학", "복학", "재수강", "성적장학금"],
        "risks": [
            {
                "level": "높음",
                "confidence": "규정에 명시",
                "title": "재수강만으로는 장학금 평점 기준을 못 넘을 수 있어요",
                "basis": ["학칙 제○조", "장학규정 제○조"],
                "suggestion": "신규 과목 수강도 고려해 보세요",
            }
        ],
        "steps": ["휴학 신청", "군휴학 전환", "복학 신청", "수강 신청", "학과 확인"],
        "out_of_scope": [],
    }


@app.post("/inquiry")
def inquiry(body: InquiryRequest):
    if not body.risk_title.strip():
        return JSONResponse(status_code=400, content={"error": "위험 카드 제목이 필요해요."})

    # TODO: AI 연결 후 실제 문구 생성으로 교체
    return {
        "subject": f"{body.risk_title} 문의",
        "body": "안녕하세요, ○○학과 [학번] [이름]입니다. (목 응답입니다)",
    }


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
if (FRONTEND_DIR / "index.html").exists():
    app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=int(os.getenv("PORT", "3000")), reload=True)
