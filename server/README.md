# server

서버 코드, API, AI 연결
담당: 최현규
API 약속은 docs/api.md 참고

## 실행 방법

```
cd server
pip install -r requirements.txt
python main.py
```

- 기본 주소: http://127.0.0.1:3000
- 서버 확인: http://127.0.0.1:3000/health → `{"status":"ok"}`
- 자동 API 문서: http://127.0.0.1:3000/docs
- `.env.example`을 `.env`로 복사해 값을 채웁니다. (`.env`는 올리지 않습니다)

## 현재 상태

- `/check`, `/inquiry`는 아직 목(가짜) 응답입니다. AI 연결 후 교체 예정.
