#!/usr/bin/env bash
# 자동 배포: main 브랜치에 새 코드가 올라오면 서버가 스스로 받아서 반영한다.
# systemd 타이머(hakchik-deploy.timer)가 1분마다 이 파일을 실행한다.
#
# 안전장치
#  - 서버(server/*.py)에 파이썬 문법 오류가 있으면 반영하지 않고 이전 버전으로 되돌린다.
#  - 재시작 후 /health가 응답하지 않으면 이전 버전으로 되돌리고 다시 켠다.
#  - 한 번 실패한 버전은 기억해 두고 다시 시도하지 않는다. (더 새로운 버전이 올라오면 그때 다시 시도)
#  - 화면(frontend/)이나 문서만 바뀌었으면 서버를 재시작하지 않는다.
set -u

# 아래 값은 환경변수로 바꿀 수 있다. (기본값이 실제 서버 설정이다)
APP_DIR="${APP_DIR:-/root/hakchik-navi}"
BRANCH="${BRANCH:-main}"
SERVICE="${SERVICE:-hakchik}"
HEALTH_URL="${HEALTH_URL:-http://localhost:3000/health}"
HEALTH_WAIT="${HEALTH_WAIT:-15}"
PY="${PY:-$APP_DIR/server/venv/bin/python}"
PIP="${PIP:-$APP_DIR/server/venv/bin/pip}"
SYSTEMCTL="${SYSTEMCTL:-systemctl}"
STATE_FILE="${STATE_FILE:-/root/.hakchik-deploy-failed}"

# 파일 전체를 먼저 읽어 두도록 함수로 감싼다. (배포 중 이 파일이 바뀌어도 실행이 꼬이지 않게)
main() {
  cd "$APP_DIR" || { echo "폴더를 찾을 수 없어요: $APP_DIR"; return 1; }

  git fetch -q origin "$BRANCH" || { echo "깃허브에서 가져오지 못했어요(네트워크?). 다음에 다시 시도해요."; return 0; }
  local OLD NEW
  OLD=$(git rev-parse HEAD)
  NEW=$(git rev-parse "origin/$BRANCH")
  [ "$OLD" = "$NEW" ] && return 0   # 바뀐 게 없으면 조용히 끝

  if [ -f "$STATE_FILE" ] && [ "$(cat "$STATE_FILE")" = "$NEW" ]; then
    return 0   # 이미 실패했던 버전이면 건너뜀 (로그가 쌓이지 않게 조용히)
  fi
  if [ "$(git rev-parse --abbrev-ref HEAD)" != "$BRANCH" ]; then
    echo "서버가 $BRANCH 브랜치가 아니라서 자동 배포를 건너뛰어요."
    return 0
  fi

  echo "새 버전 발견: ${OLD:0:7} -> ${NEW:0:7}"
  git merge -q --ff-only "origin/$BRANCH" || { echo "반영하지 못했어요(서버에 직접 고친 파일이 있나요?)"; return 1; }
  local CHANGED
  CHANGED=$(git diff --name-only "$OLD" "$NEW")

  rollback() {
    echo "실패: $1 -> 이전 버전(${OLD:0:7})으로 되돌려요."
    git reset -q --hard "$OLD"
    echo "$NEW" > "$STATE_FILE"
  }

  # 1) 파이썬 문법 검사
  if echo "$CHANGED" | grep -q '^server/.*\.py$'; then
    if ! "$PY" -m py_compile server/*.py; then rollback "서버 코드에 문법 오류가 있어요"; return 1; fi
  fi

  # 2) 필요한 프로그램 목록이 바뀌었으면 설치
  if echo "$CHANGED" | grep -q '^server/requirements.txt$'; then
    if ! "$PIP" install -q -r server/requirements.txt; then rollback "프로그램 설치에 실패했어요"; return 1; fi
  fi

  # 3) 서버/지시문/데이터가 바뀌었을 때만 재시작 (이 파일들은 서버가 켜질 때 읽는다)
  if echo "$CHANGED" | grep -qE '^(server|prompts|data)/'; then
    "$SYSTEMCTL" restart "$SERVICE"
    local ok=0 i
    for ((i = 0; i < HEALTH_WAIT; i++)); do
      if curl -fsS -m 3 "$HEALTH_URL" > /dev/null 2>&1; then ok=1; break; fi
      sleep 1
    done
    if [ "$ok" -ne 1 ]; then
      rollback "재시작 후 /health가 응답하지 않아요"
      "$SYSTEMCTL" restart "$SERVICE"
      return 1
    fi
    echo "배포 완료(서버 재시작): ${OLD:0:7} -> ${NEW:0:7}"
  else
    echo "배포 완료(재시작 없음, 화면·문서만 변경): ${OLD:0:7} -> ${NEW:0:7}"
  fi
  rm -f "$STATE_FILE"
  return 0
}

main "$@"
exit $?
