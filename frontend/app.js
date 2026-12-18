// ───────── 설정 ─────────
const API_BASE = '';      // 서버 주소. 같은 서버에서 화면을 내보내면 빈칸으로 둔다.
const USE_MOCK = false;    // true면 서버 대신 docs/api.md 예시 응답을 쓴다.

// docs/api.md 예시 응답 그대로
const MOCK_CHECK = {
  events: ['일반휴학', '군휴학', '복학', '재수강', '성적장학금'],
  risks: [
    {
      level: '높음',
      confidence: '규정에 명시',
      title: '재수강만으로는 장학금 평점 기준을 못 넘을 수 있어요',
      description: '재수강 과목은 최고 성적에 상한이 있어서, 계획대로 해도 성적장학 기준 평점에 못 미칠 수 있어요.',
      basis: ['학칙 제○조', '장학규정 제○조'],
      suggestion: '신규 과목 수강도 고려해 보세요'
    }
  ],
  steps: ['휴학 신청', '군휴학 전환', '복학 신청', '수강 신청', '학과 확인'],
  out_of_scope: []
};
// 빈 결과 세 경우를 보는 예시 (입력 문장 → 응답). 목록에 없는 문장은 MOCK_CHECK를 씀
const MOCK_CHECK_BY_PLAN = {
  // 사건은 있는데 위험 카드가 0개 (점검 규칙 없음)
  '이번 학기 8학기 채우고 졸업 후에 편입 준비하려고요': {
    events: ['교환학생'], risks: [], steps: ['교환학생 신청', '학과 확인'], out_of_scope: []
  },
  // 사건은 없고 범위밖만 있음
  '기숙사 신청은 언제 해요?': {
    events: [], risks: [], steps: [], out_of_scope: ['기숙사']
  },
  // 사건도 범위밖도 없음
  'ㅁㄴㅇㄹ': {
    events: [], risks: [], steps: [], out_of_scope: []
  }
};
const MOCK_INQUIRY = {
  subject: '복학 직후 학기 성적장학금 자격 문의',
  body: '안녕하세요, ○○학과 [학번] [이름]입니다. ...'
};
const MOCK_DELAY = { '/check': 1500, '/inquiry': 800 };

// 규정 둘러보기·자주 묻는 질문용 예시 데이터 (data/ 폴더 원문에서 그대로 발췌)
const MOCK_RULES = [
  {
    "id": "학칙-50-2",
    "조문": "제50조 2항",
    "제목": "휴학",
    "원문": "② 1회 휴학할 수 있는 기간은 2개 학기(1년) 이내로 하여야 한다. 다만, 여름학기는 휴학기간에 포함하지 아니한다.",
    "분류": "휴학",
    "개정일": "2023-09-22"
  },
  {
    "id": "학칙-50-5",
    "조문": "제50조 5항",
    "제목": "휴학",
    "원문": "⑤ 제1항과 제3항의 규정에도 불구하고 대학에 입학(편입학을 포함한다. 이 조에서는 같다)한 학생은 입학한 학기에는 휴학을 허가하지 아니한다. 다만, 병역의무 이행, 질병, 임신ㆍ출산ㆍ육아 및 재난 등 총장이 인정하는 부득이한 사유가 있는 경우에는 휴학을 허가할 수 있다.",
    "분류": "휴학",
    "개정일": "2023-09-22"
  },
  {
    "id": "학칙-51-2",
    "조문": "제51조 2항",
    "제목": "복학",
    "원문": "② 병역의무 이행으로 휴학한 학생은 전역일부터 1년 이내에 복학을 하여야 한다. 다만, 휴학을 연장할 경우에는 휴학원을 다시 제출하여 허가를 받아야 한다.",
    "분류": "휴학",
    "개정일": ""
  },
  {
    "id": "교학-58-7",
    "조문": "제58조 7항",
    "제목": "학업성적의 평가 및 정정, 재수강",
    "원문": "⑦ 이미 성적을 취득한 교과목을 재수강 할 수 있으며, 재수강을 신청한 교과목의 원 취득성적은 무효로 한다.<개정 2021. 7. 27.>",
    "분류": "재수강",
    "개정일": "2021-07-27"
  },
  {
    "id": "교학-58-8",
    "조문": "제58조 8항",
    "제목": "학업성적의 평가 및 정정, 재수강",
    "원문": "⑧ 재수강은 기 이수 성적이 C+이하인 교과목에 한하여 가능하며, 재수강 교과목의 성적은 최대 A0로 한다.<개정 2021. 7. 27.>",
    "분류": "재수강",
    "개정일": "2021-07-27"
  },
  {
    "id": "학칙-77-0",
    "조문": "제77조",
    "제목": "재수강",
    "원문": "이미 성적을 취득한 교과목을 재수강할 수 있으며, 이에 관한 사항은 따로 정한다.",
    "분류": "재수강",
    "개정일": ""
  },
  {
    "id": "학칙-69-0",
    "조문": "제69조",
    "제목": "졸업학점",
    "원문": "대학 졸업에 필요한 학점은 130학점 이상으로 한다. 다만, 간호학과와 법학과, 컴퓨터공학과, 인공지능공학부 및 사범대학 학과는 140학점 이상, 약학과(6년제)는 240학점 이상, 약학과(2+4년제)는 160학점 이상, 건축학부는 166학점 이상, 재직자(성인학습자)를 위한 학과는 110학점으로 한다.<개정 2023. 9. 22. 2026. 3.12>",
    "분류": "졸업",
    "개정일": "2026-03-12"
  },
  {
    "id": "학칙-85-1",
    "조문": "제85조 1항",
    "제목": "조기졸업",
    "원문": "① 전 학년 성적 평점평균이 4.25이상인 학생 중에서 졸업에 필요한 모든 과정을 이수하고 졸업논문 등의 심사에 합격한 학생은 조기졸업을 할 수 있다.",
    "분류": "졸업",
    "개정일": ""
  },
  {
    "id": "장학지침-4-1",
    "조문": "제4조 1항",
    "제목": "선발기준 및 장학금 신청",
    "원문": "① 등록금재원장학금은 직전학기 12학점 이상을 취득한 자로 장학금 종류별 지급대상 성적은[별표 1]과 같이 한다. 다만, 장애인, 국가유공자 및 그 자녀는 취득학점을 적용하지 않는다.",
    "분류": "장학금",
    "개정일": ""
  },
  {
    "id": "학칙-105-1",
    "조문": "제105조 1항",
    "제목": "장학금 및 연구비",
    "원문": "① 품행이 단정하고 학업성적이 우수한 학생에게는 장학금 또는 연구비를 지급하거나 보조할 수 있다.",
    "분류": "장학금",
    "개정일": ""
  }
];
const MOCK_RISK_RULES = [
  {
    "id": "R1",
    "조건": [
      "입학학기휴학"
    ],
    "위험도": "높음",
    "확신도": "규정에 명시",
    "근거": [
      "학칙-50-5"
    ],
    "요지": "입학(편입학 포함)한 학기에는 휴학이 허가되지 않음. 병역의무 이행, 질병, 임신ㆍ출산ㆍ육아, 재난 등 총장이 인정하는 부득이한 사유는 예외",
    "제안": "입학한 학기라면 예외 사유에 해당하는지 먼저 확인하고, 아니면 다음 학기 휴학으로 계획 조정"
  },
  {
    "id": "R5",
    "조건": [
      "군휴학",
      "복학"
    ],
    "위험도": "높음",
    "확신도": "규정에 명시",
    "근거": [
      "학칙-51-2"
    ],
    "요지": "병역의무 이행으로 휴학한 학생은 전역일부터 1년 이내에 복학해야 함. 휴학을 연장하려면 휴학원을 다시 제출해 허가를 받아야 함",
    "제안": "전역일 기준 1년 안에 복학 학기를 정하고, 더 쉴 계획이면 휴학원 재제출"
  },
  {
    "id": "R10",
    "조건": [
      "재수강"
    ],
    "위험도": "높음",
    "확신도": "규정에 명시",
    "근거": [
      "교학-58-7",
      "교학-58-8"
    ],
    "요지": "재수강은 이미 받은 성적이 C+이하인 교과목만 가능하고, 재수강 교과목의 성적은 최대 A0까지만 받을 수 있음. 재수강을 신청한 교과목의 원래 성적은 무효가 됨",
    "제안": "재수강하려는 과목의 기존 성적이 C+이하인지 먼저 확인하고, 최고 A0까지만 받을 수 있다는 점과 원래 성적이 무효가 된다는 점을 고려해 신청 여부 결정"
  },
  {
    "id": "R13",
    "조건": [
      "저학점수강",
      "성적장학금"
    ],
    "위험도": "높음",
    "확신도": "규정에 명시",
    "근거": [
      "장학지침-4-1",
      "장학지침-별표1-3"
    ],
    "요지": "등록금재원장학금은 직전학기 12학점 이상을 취득한 자가 대상임. 학기에 12학점보다 적게 취득하면 다음 학기 성적장학금 대상이 되지 않음. 장애인, 국가유공자 및 그 자녀는 취득학점을 적용하지 않음",
    "제안": "다음 학기 장학금을 받으려면 이번 학기 12학점 이상 취득하도록 수강 계획을 세우기"
  }
];

const KEYWORDS = ['휴학', '복학', '재수강', '장학금', '졸업'];
const MSG = {
  empty: '계획을 입력해 주세요',
  network: '서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.',
  server: '점검 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.',
  copied: '복사했어요',
  copyFail: '복사하지 못했어요. 본문을 길게 눌러 직접 복사해 주세요.',
  dataFail: '규정 데이터를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
};

// 조문 id 앞부분 → 규정 이름
const SOURCE_NAME = {
  '학칙': '학칙',
  '교학': '교학규정',
  '장학': '장학규정',
  '장학지침': '장학사업 운영 지침'
};
// 분류 칩 순서 (데이터에 없는 분류는 뒤에 붙음)
const CATEGORY_ORDER = ['휴학', '재수강', '졸업', '장학금'];
// 검색 비슷한 말 사전 (규정 둘러보기·자주 묻는 질문 공용): 학생이 쓰는 말 → 규정에 나오는 말
const SYNONYMS = {
  '군대': '병역', '입대': '병역', '군휴학': '병역', '전역': '병역',
  '다시 듣기': '재수강', '재이수': '재수강',
  '장학': '장학', '장학금': '장학',
  '졸업 미루기': '학위취득유예', '졸업유예': '학위취득유예',
  '쉬기': '휴학', '휴학': '휴학',
  '일찍 졸업': '조기졸업'
};

// 학생 말 → 규정 용어. 짧은 말이 긴 말 안에 들어 있으면(군휴학 안의 휴학) 짧은 쪽은 건너뜀
function searchTerms(query) {
  const hit = Object.keys(SYNONYMS).filter(k => query.includes(k));
  const kept = hit.filter(k => !hit.some(other => other !== k && other.includes(k)));
  return [...new Set([query, ...kept.map(k => SYNONYMS[k])])];
}

// 찾은 단어를 mark로 감싸기 (글자는 textContent로만 넣음)
function markText(text, terms) {
  const list = terms.filter(Boolean).sort((a, b) => b.length - a.length);
  if (!list.length) return [text];
  const re = new RegExp('(' + list.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
  return text.split(re).map((part, i) => (i % 2 ? el('mark', { text: part }) : part)).filter(Boolean);
}


// 자주 묻는 질문: 위험 규칙 id → 학생 말투 질문 (요지를 보고 작성, 없으면 요지 첫 문장을 씀)
const FAQ_QUESTIONS = {
  R1: '입학하자마자 휴학할 수 있나요?',
  R2: '한 번에 1년 넘게 휴학할 수 있나요?',
  R3: '휴학은 통틀어 몇 학기까지 할 수 있나요?',
  R4: '학기 중간에도 휴학할 수 있나요?',
  R5: '전역하고 나서 언제까지 복학해야 하나요?',
  R6: '재수강하면 성적장학금 받을 때 불리한가요?',
  R7: '복학한 학기에도 성적장학금을 받을 수 있나요?',
  R8: '조기졸업하려면 어떤 조건이 필요한가요?',
  R9: '수업연한을 줄여서 일찍 졸업할 수 있나요?',
  R10: '아무 과목이나 재수강할 수 있나요?',
  R11: '한 학기에 한두 과목만 들어도 되나요?',
  R12: '학기 시작하고 나서 수강 과목을 바꿔도 되나요?',
  R13: '12학점보다 적게 들으면 장학금은 어떻게 되나요?',
  R14: '성적장학금은 평점 몇 이상이어야 받나요?',
  R15: '장학금 받는 중에 휴학하면 어떻게 되나요?',
  R16: '졸업을 미루고 더 다녀도 장학금을 받을 수 있나요?'
};

// ───────── 상태 ─────────
const state = {
  result: null,   // /check 응답
  plan: '',       // 마지막으로 점검한 학생 문장 (문의 문구에 씀)
  inquiry: null,  // /inquiry 응답 + 근거
  pending: null,  // 진행 중인 /check 요청 (AbortController)
  steps: null,    // 분석 단계 애니메이션 제어
  data: null,     // { rules, riskRules } 규정 데이터 (처음 필요할 때 불러옴)
  category: null, // 규정 둘러보기에서 고른 분류
  query: '',      // 규정 둘러보기 검색어 (비어 있으면 분류 보기)
  faqQuery: '',   // 자주 묻는 질문 검색어
  faqGrade: 'all', // 자주 묻는 질문 학년 탭 (all, 1, 23, 4)
  faqCategory: null, // 자주 묻는 질문 분류 칩
  procedures: null   // 절차 안내 (frontend/procedures.json)
};
const TAB_VIEWS = ['home', 'browse', 'faq'];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// ───────── 작은 도우미 ─────────
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// 요소 만들기 (글자는 항상 textContent로 넣어 HTML 주입을 막는다)
function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'text') node.textContent = v;
    else if (k === 'style') node.style.cssText = v;
    else node.setAttribute(k, v);
  }
  for (const c of [].concat(children)) if (c) node.append(c);
  return node;
}
const asList = v => (Array.isArray(v) ? v.map(String) : []);

let toastTimer;
function toast(message) {
  const t = $('#toast');
  t.textContent = message;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

// ───────── API ─────────
class ApiError extends Error {}

function mockRequest(path, signal, body) {
  return new Promise((resolve, reject) => {
    const data = path === '/check' ? (MOCK_CHECK_BY_PLAN[body && body.plan] || MOCK_CHECK) : MOCK_INQUIRY;
    const timer = setTimeout(() => resolve(JSON.parse(JSON.stringify(data))), MOCK_DELAY[path] || 800);
    if (signal) signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('취소됨', 'AbortError'));
    });
  });
}

async function postJSON(path, body, signal) {
  if (USE_MOCK) return mockRequest(path, signal, body);
  let res;
  try {
    res = await fetch(API_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(MSG.network);
  }
  let data = null;
  try { data = await res.json(); } catch (_) { /* JSON이 아니면 아래에서 오류 처리 */ }
  if (!res.ok || !data || data.error) {
    throw new ApiError(data && typeof data.error === 'string' ? data.error : MSG.server);
  }
  return data;
}

// ───────── 화면 전환 ─────────
const views = Object.fromEntries($$('[data-view]').map(v => [v.dataset.view, v]));
let current = null;

function show(name, { focus = true } = {}) {
  for (const [key, view] of Object.entries(views)) {
    view.hidden = key !== name;
    view.classList.remove('play');
  }
  const view = views[name];
  void view.offsetWidth; // 리플로우로 등장 애니메이션 초기화
  view.classList.add('play');
  window.scrollTo(0, 0);
  current = name;
  updateTabbars(name);
  if (name === 'home') playTypewriter();
  if (name === 'browse') enterBrowse();
  if (name === 'faq') enterFaq();
  if (name === 'path') enterPath();
  if (focus) {
    const target = $('[data-focus]', view);
    if (target) target.focus({ preventScroll: true });
  }
}

// 브라우저 기록에 남겨 휴대폰 뒤로가기도 동작하게 함
function go(name, { replace = false } = {}) {
  const depth = (history.state && history.state.depth || 0) + (replace ? 0 : 1);
  history[replace ? 'replaceState' : 'pushState']({ view: name, depth }, '', '#' + name);
  show(name);
}

function goHome() {
  const depth = history.state && history.state.depth || 0;
  if (depth > 0) history.go(-depth);
  else show('home');
}

function canShow(name) {
  if (name === 'cards' || name === 'path') return !!state.result;
  if (name === 'inquiry') return !!state.inquiry;
  if (name === 'analysis') return false; // 분석 중 화면은 기록으로 돌아오지 않음
  return TAB_VIEWS.includes(name);
}

window.addEventListener('popstate', e => {
  if (current === 'analysis') cancelPending();
  const name = e.state && e.state.view;
  if (name && canShow(name)) show(name);
  else {
    history.replaceState({ view: 'home', depth: 0 }, '', location.pathname + location.search);
    show('home');
  }
});

$$('[data-back]').forEach(btn => btn.addEventListener('click', () => history.back()));
$$('[data-home]').forEach(btn => btn.addEventListener('click', goHome));

// ───────── 홈: 타자 효과 ─────────
const typeTitle = $('[data-typewriter]');
let typeTimers = [];

(function prepareTypewriter(h1) {
  const full = [...h1.childNodes].map(n => (n.nodeName === 'BR' ? ' ' : n.textContent)).join('');
  const visual = el('span', { 'aria-hidden': 'true' });
  h1.childNodes.forEach(node => {
    if (node.nodeName === 'BR') { visual.append(el('br')); return; }
    for (const ch of node.textContent) visual.append(el('span', { class: 'type-char', text: ch }));
  });
  visual.append(el('span', { class: 'caret off', 'aria-hidden': 'true' }));
  h1.replaceChildren(el('span', { class: 'sr-only', text: full }), visual);
})(typeTitle);

function playTypewriter() {
  typeTimers.forEach(clearTimeout);
  typeTimers = [];
  const chars = $$('.type-char', typeTitle);
  const caret = $('.caret', typeTitle);
  if (reduceMotion.matches) { chars.forEach(c => c.classList.add('on')); return; }
  chars.forEach(c => c.classList.remove('on'));
  caret.classList.remove('off');
  chars[0].before(caret);
  const start = 350, gap = 60;
  chars.forEach((c, i) => typeTimers.push(setTimeout(() => { c.classList.add('on'); c.after(caret); }, start + i * gap)));
  typeTimers.push(setTimeout(() => caret.classList.add('off'), start + chars.length * gap + 1200));
}

// ───────── 홈: 입력 ─────────
const form = $('#plan-form');
const planInput = $('#plan');
const planError = $('#plan-error');
const detected = $('#detected');

function showPlanError(message) {
  planError.textContent = message;
  planError.hidden = false;
  planInput.setAttribute('aria-invalid', 'true');
}
function hidePlanError() {
  planError.hidden = true;
  planInput.removeAttribute('aria-invalid');
}

// 감지된 영역 칩: 입력할 때마다 다시 그림
function updateDetected() {
  const text = planInput.value;
  const found = KEYWORDS.filter(k => text.includes(k));
  $$('.chip', detected).forEach(c => c.remove());
  found.forEach(k => detected.append(el('span', { class: 'chip', text: k })));
  detected.hidden = found.length === 0;
}

planInput.addEventListener('input', () => {
  updateDetected();
  if (!planError.hidden) hidePlanError();
});

$$('[data-example]').forEach(btn => btn.addEventListener('click', () => {
  planInput.value = btn.textContent.trim();
  planInput.dispatchEvent(new Event('input'));
  planInput.focus();
}));

// ───────── 하단 탭 ─────────
// 탭 막대는 홈에 하나만 적어 두고, 규정 둘러보기·자주 묻는 질문 화면에 복사해 붙임
(function cloneTabbars() {
  const template = $('[data-view="home"] .tabbar');
  ['browse', 'faq'].forEach(name => views[name].append(template.cloneNode(true)));
})();

function updateTabbars(name) {
  $$('.tabbar [data-tab]').forEach(btn => {
    const active = btn.dataset.tab === name;
    btn.classList.toggle('is-active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
}

// 탭 이동: 홈에서 다른 탭으로 가면 기록을 하나 쌓고, 탭끼리는 바꿔치기해서
// 뒤로가기 한 번이면 홈으로 돌아오게 함
function goTab(name) {
  if (name === current) {
    window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    return;
  }
  if (name === 'home') goHome();
  else go(name, { replace: current !== 'home' });
}

document.addEventListener('click', e => {
  const btn = e.target.closest('.tabbar [data-tab]');
  if (btn) goTab(btn.dataset.tab);
});

// ───────── 분석 중: 5단계 애니메이션 ─────────
function runSteps() {
  const items = $$('#steps .step');
  const count = $('#progress-count');
  const fill = $('#progress-fill');
  const total = items.length;
  const timers = [];
  let done = 0;
  let stopped = false;

  const setProgress = n => {
    count.textContent = n + ' / ' + total;
    fill.style.setProperty('--p', n / total);
  };
  const complete = i => {
    items[i].classList.remove('is-current');
    items[i].classList.add('is-done');
    done = i + 1;
    setProgress(done);
    if (items[i + 1]) items[i + 1].classList.add('is-current');
  };

  items.forEach(li => li.classList.remove('is-done', 'is-current'));
  $('#step-events').hidden = true;
  setProgress(0);

  if (reduceMotion.matches) {
    items[0].classList.add('is-current');
  } else {
    // 응답을 기다리는 동안 4단계까지 진행하고, 5단계는 응답이 올 때까지 진행 중으로 둠
    timers.push(setTimeout(() => items[0].classList.add('is-current'), 300));
    for (let i = 0; i < total - 1; i++) timers.push(setTimeout(() => complete(i), 300 + (i + 1) * 700));
  }

  return {
    // 응답이 오면 남은 단계를 빠르게 완료
    finish() {
      timers.forEach(clearTimeout);
      return new Promise(resolve => {
        if (reduceMotion.matches) {
          for (let i = done; i < total; i++) complete(i);
          resolve();
          return;
        }
        if (!items.some(li => li.classList.contains('is-current')) && items[done]) items[done].classList.add('is-current');
        const tick = () => {
          if (stopped) return;
          // 응답이 이미 왔으므로 남은 단계는 짧게 보여 주고 바로 결과로 넘어간다 (예전 약 1.5초 → 약 0.7초)
          if (done >= total) { timers.push(setTimeout(resolve, 250)); return; }
          complete(done);
          timers.push(setTimeout(tick, 110));
        };
        timers.push(setTimeout(tick, 80));
      });
    },
    stop() {
      stopped = true;
      timers.forEach(clearTimeout);
    }
  };
}

function cancelPending() {
  if (state.pending) state.pending.abort();
  state.pending = null;
  if (state.steps) state.steps.stop();
  state.steps = null;
}

// ───────── 위험 점검 요청 ─────────
form.addEventListener('submit', async e => {
  e.preventDefault();
  const plan = planInput.value.trim();
  if (!plan) {
    showPlanError(MSG.empty);
    planInput.focus();
    return;
  }
  hidePlanError();
  state.plan = plan;
  cancelPending();

  $('#analysis-quote').textContent = '“' + plan + '”';
  go('analysis');

  const ctrl = new AbortController();
  const steps = runSteps();
  state.pending = ctrl;
  state.steps = steps;

  try {
    const data = await postJSON('/check', { plan }, ctrl.signal);
    if (state.pending !== ctrl) return;
    state.result = {
      events: asList(data.events),
      risks: Array.isArray(data.risks) ? data.risks : [],
      steps: asList(data.steps),
      out_of_scope: asList(data.out_of_scope)
    };
    state.inquiry = null;
    renderEvents(state.result.events);
    await steps.finish();
    if (state.pending !== ctrl) return;
    state.pending = null;
    state.steps = null;
    renderCards();
    renderPath();
    go('cards', { replace: true });
  } catch (err) {
    if (err.name === 'AbortError' || state.pending !== ctrl) return;
    state.pending = null;
    state.steps = null;
    steps.stop();
    showPlanError(err instanceof ApiError ? err.message : MSG.server);
    goHome();
  }
});

function renderEvents(events) {
  const box = $('#step-events');
  box.replaceChildren(...events.map(ev => el('span', { class: 'tag', text: ev })));
  box.hidden = events.length === 0;
}

// ───────── 위험 카드 그리기 ─────────
const LEVEL_BADGE = {
  '높음': { cls: 'tone-high', label: '위험 높음' },
  '중간': { cls: 'tone-mid', label: '위험 중간' },
  '낮음': { cls: 'tone-neutral', label: '위험 낮음' }
};
const DEPT = '학과 확인 필요';

// 색 기준: 뱃지 배경은 위험도, 확신도는 글자색으로만 구분
const CONF_CLASS = { '규정에 명시': 'conf-sure', '해석 필요': 'conf-mid', '학과 확인 필요': 'conf-dept' };

function levelBadge(level) {
  const badge = LEVEL_BADGE[level] || { cls: 'tone-neutral', label: level ? '위험 ' + level : '위험' };
  return el('span', { class: 'badge ' + badge.cls, text: badge.label });
}

function confidenceNode(conf) {
  return conf ? el('span', { class: ('conf ' + (CONF_CLASS[conf] || '')).trim(), text: conf }) : null;
}

const BULB = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2457D6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"></path></svg>';

function riskCard(risk, index) {
  const level = String(risk.level || '');
  const conf = String(risk.confidence || '');
  const basis = asList(risk.basis);
  const title = String(risk.title || '');
  const description = String(risk.description || '').trim();

  // 항상 보이는 것: 배지, 제목, 수정 제안, 문의 버튼
  // 접히는 것: AI 설명과 근거 조문 (첫 카드만 처음부터 펼침)
  const card = el('article', { class: 'risk card rise', style: '--i:' + (index + 1) }, [
    el('div', { class: 'risk-head' }, [
      levelBadge(level),
      confidenceNode(conf)
    ]),
    el('h2', { text: title })
  ]);

  if (risk.suggestion) {
    const row = el('div', { class: 'suggest' });
    row.innerHTML = BULB; // 고정된 아이콘만 innerHTML로 넣음
    row.append(el('span', {}, [el('strong', { text: '수정 제안' }), ' ' + String(risk.suggestion)]));
    card.append(row);
  }

  const more = [];
  if (description) more.push(el('p', { class: 'risk-desc', text: description }));
  if (basis.length) {
    more.push(el('div', { class: 'evidence' }, [
      el('span', { class: 'evidence-title', text: '근거 조문 ' + basis.length + '개' }),
      ...basis.map(b => el('span', { class: 'evidence-item', text: b }))
    ]));
  }
  // 펼칠 내용이 없으면 토글 버튼도 만들지 않음
  if (more.length) {
    const open = index === 0;
    const panelId = 'risk-more-' + (index + 1);
    const label = el('span', { text: open ? '접기' : '설명·근거 조문 보기' });
    const toggle = el('button', {
      type: 'button', class: 'risk-toggle', 'aria-expanded': String(open), 'aria-controls': panelId
    }, [label, el('span', { class: 'acc-chevron', 'aria-hidden': 'true' })]);
    const panel = el('div', { class: 'risk-more', id: panelId }, more);
    panel.hidden = !open;
    toggle.addEventListener('click', () => {
      const isOpen = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(isOpen));
      panel.hidden = !isOpen;
      label.textContent = isOpen ? '접기' : '설명·근거 조문 보기';
    });
    card.append(toggle, panel);
  }

  if (conf === DEPT) {
    const btn = el('button', { type: 'button', class: 'btn btn-dept press', text: '학과사무실 문의 문구 만들기' });
    btn.addEventListener('click', () => openInquiry({ title, description, basis }, btn));
    card.append(btn);
  }
  return card;
}

// 위험 카드가 0개일 때의 세 경우 (사건만 있음 / 범위밖만 있음 / 둘 다 없음)
const EMPTY_STATE = {
  rule: {
    title: '이 상황은 아직 점검 규칙이 없어요',
    text: '규정에 문제가 없다는 뜻은 아니에요. 학과사무실에 꼭 확인해 주세요.'
  },
  scope: {
    title: '학칙 내비가 아직 안내하지 않는 내용이에요',
    text: '학과사무실에 문의해 주세요.'
  },
  unknown: {
    title: '질문을 이해하지 못했어요',
    text: '휴학, 재수강, 장학금처럼 학사 계획을 문장으로 적어 주세요.'
  }
};

// 뜻을 알 수 없는 입력인지 판단. 사건이 0개일 때만 부른다.
// 기준 1 (AI 실패): 범위밖 항목이 입력 문장과 같거나, 입력 문장의 앞부분과 같으면 true.
//   짧은 범위밖 이름("기숙사")이 문장 앞에 우연히 붙는 경우를 막지 않도록, 앞부분 비교는 20자 이상일 때만 한다.
// 기준 2 (오타·의미 없음): 완성된 한글(가~힣)이 2자 미만이고 영어 단어도 3개 미만이면 true.
//   ("asdsa", "ㅁㄴㅇㄹ", "ㅋㅋㅋ", "123"). 영어 단어가 3개 이상인 영어 문장은 이 기준으로 막지 않는다.
function isGibberish(plan, outOfScope) {
  const text = String(plan || '').trim().replace(/\s+/g, ' ');
  const echoed = (outOfScope || []).some(item => {
    const s = String(item || '').trim().replace(/\s+/g, ' ');
    return s !== '' && (s === text || (s.length >= 20 && text.startsWith(s)));
  });
  if (echoed) return true;
  const hangul = (text.match(/[가-힣]/g) || []).length;
  const englishWords = (text.match(/[A-Za-z]+/g) || []).length;
  return hangul < 2 && englishWords < 3;
}

// 문의 버튼에 넣을 제목: 60자가 넘으면 60자에서 자르고 …
const shortTitle = plan => (plan.length > 60 ? plan.slice(0, 60) + '…' : plan);

function emptyCard(kind, outOfScope, index) {
  const kids = [el('p', { class: 'status-text', text: EMPTY_STATE[kind].text })];
  if (kind === 'scope') {
    kids.push(el('div', { class: 'empty-chips' }, outOfScope.map(s => el('span', { class: 'chip', text: s }))));
  }
  if (kind === 'unknown') {
    const back = el('button', { type: 'button', class: 'btn btn-ghost glass press', text: '다시 입력하기' });
    back.addEventListener('click', () => goHome());
    kids.push(back);
  } else {
    const plan = String(state.plan || '');
    const btn = el('button', { type: 'button', class: 'btn btn-dept press', text: '학과사무실 문의 문구 만들기' });
    btn.addEventListener('click', () => openInquiry({
      title: shortTitle(plan),
      description: '학칙 내비에서 관련 점검 규칙을 찾지 못한 질문이에요. 질문: ' + plan.slice(0, 900),
      basis: []
    }, btn));
    kids.push(btn);
  }
  return el('div', { class: 'status card rise', style: '--i:' + index }, kids);
}

function renderCards() {
  const { risks, events, out_of_scope: outOfScope } = state.result;
  // 카드 0개일 때: 사건 있음 → rule, 범위밖만 있고 뜻이 있음 → scope, 그 밖(뜻 없는 입력 포함) → unknown
  const kind = risks.length ? null
    : events.length ? 'rule'
    : (outOfScope.length && !isGibberish(state.plan, outOfScope)) ? 'scope'
    : 'unknown';
  $('#cards-title').textContent = kind
    ? EMPTY_STATE[kind].title
    : '신청 전에 확인할 위험이 ' + risks.length + '건 있어요';
  $('#cards-sub').textContent = events.length ? events.length + '개 사건 확인' : '';

  // 앞의 두 칸은 위험도 기준, 마지막 칸은 확신도 "학과 확인 필요" 기준
  $('#tile-high').textContent = risks.filter(r => r.level === '높음').length;
  $('#tile-mid').textContent = risks.filter(r => r.level === '중간').length;
  $('#tile-dept').textContent = risks.filter(r => r.confidence === DEPT).length;
  // 카드가 0개면 0만 있는 숫자 칸은 숨김 (안전하다고 오해하지 않게)
  $('#risk-tiles').hidden = risks.length === 0;

  const list = $('#risk-list');
  const nodes = risks.map(riskCard);
  if (kind) nodes.push(emptyCard(kind, outOfScope, 1));
  // 범위밖 칩이 카드 안에 있으면 아래 줄은 따로 두지 않음
  // 이해 못함 화면에는 범위밖 줄을 붙이지 않음 (입력 문장이 그대로 보이는 것을 막음)
  if (outOfScope.length && kind !== 'scope' && kind !== 'unknown') {
    nodes.push(el('div', { class: 'scope-note rise', style: '--i:' + (nodes.length + 1), text: '이번 점검 범위 밖이에요 · ' + outOfScope.join(', ') }));
  }
  list.replaceChildren(...nodes);
  $('#to-path').style.setProperty('--i', nodes.length + 1);
  $('#to-path').hidden = state.result.steps.length === 0;
}

// ───────── 절차 경로 그리기 ─────────
// 절차 안내 데이터 (frontend/procedures.json). 처음 화면을 열 때 한 번만 불러온다.
let procPromise = null;
function loadProcedures() {
  if (state.procedures) return Promise.resolve(state.procedures);
  if (!procPromise) {
    procPromise = getJSON('/procedures.json')
      .then(data => { state.procedures = data; return data; })
      .finally(() => { procPromise = null; });
  }
  return procPromise;
}

function enterPath() {
  loadProcedures().then(renderPath, () => {
    renderPath(); // 안내를 못 불러오면 단계 이름과 문의 버튼만 보여 줌
    toast(MSG.dataFail);
  });
}

// ───────── 신청 조건 경고 (점검 결과의 사건 → 해당 절차 단계) ─────────
// 사건이 있으면 "조건이 안 맞으면 신청할 수 없는" 내용을 그 단계에 미리 보여 준다.
const STEP_WARNINGS = {
  '입학학기휴학': { step: '휴학 신청', text: '입학(편입학 포함)한 학기에는 원칙적으로 휴학할 수 없어요. 병역의무, 질병, 임신·출산·육아 같은 부득이한 사유가 있을 때만 허가될 수 있으니 먼저 학과사무실에 확인하세요.' },
  '장기휴학': { step: '휴학 신청', text: '휴학은 한 번에 2개 학기(1년)까지만 신청할 수 있어요. 1년보다 길게 쉬는 계획은 한 번의 신청으로 처리되지 않으니, 이어서 쉬는 방법을 학과사무실에 확인하세요.' },
  '학기중휴학': { step: '휴학 신청', text: '수업일수 4분의 2가 지나면 휴학할 수 없어요(병역의무, 질병, 임신·출산·육아 사유는 예외). 지금이 학기 중 언제인지 먼저 확인하세요.' },
  '소수학점수강': { step: '수강 신청', text: '한 학기에 6학점보다 적게는 수강 신청할 수 없어요(여름학기 제외). 최소 6학점 이상으로 신청하세요.' },
  '수강변경': { step: '수강 신청', text: '수강 정정은 학기 초에 정한 기간 안에만 할 수 있어요. 기간이 지났다면 정정할 수 없어요.' },
  '재수강': { step: '수강 신청', text: '재수강은 이미 받은 성적이 C+ 이하인 과목만 신청할 수 있어요. 그 과목 성적을 먼저 확인하세요.' },
  '조기졸업': { step: '조기졸업 신청', text: '전 학년 평점평균 4.25 이상이고 졸업에 필요한 과정을 모두 이수해야 신청할 수 있어요. 건축학부·편입학 학생은 수업연한 단축 대상에서 빠질 수 있어요.' },
  '교환학생': { step: '교환학생 신청', text: '이 학교에서 2개 학기 이상 이수하고 평점평균 3.0 이상이어야 지원할 수 있어요. 해외 파견이면 다녀온 뒤 이 학교에서 1학기 이상 더 다닐 수 있어야 해요.' },
  '복수전공': { step: '복수전공 신청', text: '제2전공은 30학점 이상 취득해야 신청할 수 있고, 4학년 1학기까지만 신청할 수 있어요.' }
};

// 점검 결과의 사건을 단계 이름별 경고 문구 목록으로 모음 (같은 문구는 한 번만)
function warningsByStep(events) {
  const byStep = new Map();
  for (const ev of events) {
    if (!Object.prototype.hasOwnProperty.call(STEP_WARNINGS, ev)) continue;
    const { step, text } = STEP_WARNINGS[ev];
    if (!byStep.has(step)) byStep.set(step, []);
    const list = byStep.get(step);
    if (!list.includes(text)) list.push(text);
  }
  return byStep;
}

// 신청 전 꼭 확인 박스 (주의 박스와 같은 스타일)
function warningBox(texts) {
  return el('div', { class: 'caution' }, [
    el('span', { class: 'faq-label', text: '신청 전 꼭 확인' }),
    el('ul', {}, texts.map(t => el('li', { text: t })))
  ]);
}

// 문의 메일 설명: 경고 문구를 앞에 붙이고 1000자까지만 보냄
const inquiryDesc = (warnings, cautions) => [...warnings, ...cautions].join(' ').slice(0, 1000);

// 문의 버튼 (제목과 설명은 단계 이름과 주의 내용으로 만듦)
function procInquiryButton(label, title, description) {
  const btn = el('button', { type: 'button', class: 'btn btn-dept press path-btn', text: label });
  btn.addEventListener('click', () => openInquiry({ title, description, basis: [] }, btn));
  return btn;
}

// 버튼 종류: 링크(새 탭), 전화(tel:), 문의(문의 문구 만들기)
function procButton(step, b, desc) {
  const kind = String(b.종류 || '');
  const name = String(b.이름 || '');
  if (kind === '링크') {
    return el('a', { class: 'btn btn-ghost glass press path-btn', href: String(b.주소 || ''), target: '_blank', rel: 'noopener', text: name });
  }
  if (kind === '전화') {
    const digits = String(b.번호 || '').replace(/[^0-9+]/g, '');
    return el('a', { class: 'btn btn-ghost glass press path-btn', href: 'tel:' + digits, text: name + ' ' + String(b.번호 || '') });
  }
  if (kind === '문의') {
    return procInquiryButton(name || '학과사무실 문의 문구 만들기', '[' + step + '] 관련 문의', desc);
  }
  return null;
}

// 절차가 있는 단계: 펼치기 카드 (첫 단계는 처음부터 펼침, 경고가 있으면 펼침)
function procedureStep(step, info, index, warnings) {
  const warned = warnings.length > 0;
  const cautions = asList(info.주의);
  const panel = [];
  if (warned) panel.push(warningBox(warnings));
  for (const label of ['어디서', '언제', '준비']) {
    if (info[label]) panel.push(el('div', { class: 'faq-block' }, [el('span', { class: 'faq-label', text: label }), el('p', { text: String(info[label]) })]));
  }
  if (cautions.length) {
    panel.push(el('div', { class: 'caution' }, [
      el('span', { class: 'faq-label', text: '주의' }),
      el('ul', {}, cautions.map(c => el('li', { text: c })))
    ]));
  }
  const desc = inquiryDesc(warnings, cautions);
  // 경고가 있는 단계는 문의 버튼을 맨 위로
  const raw = Array.isArray(info.버튼) ? info.버튼.slice() : [];
  if (warned) raw.sort((a, b) => (b && b.종류 === '문의') - (a && a.종류 === '문의'));
  const buttons = raw.map(b => procButton(step, b, desc)).filter(Boolean);
  if (buttons.length) panel.push(el('div', { class: 'path-actions' }, buttons));
  return el('div', { class: 'path-step' }, [accordion([el('strong', { text: step })], panel, '', { open: index === 0 || warned })]);
}

// 절차 안내가 없는 단계: 이름(과 경고), 학과사무실 문의 버튼 하나
function plainStep(step, warnings) {
  const desc = inquiryDesc(warnings, ['이 단계의 안내가 아직 정리되지 않았어요. 학과사무실에 확인해 주세요.']);
  const kids = [el('strong', { text: step })];
  if (warnings.length) kids.push(warningBox(warnings));
  kids.push(procInquiryButton('학과사무실 문의 문구 만들기', '[' + step + '] 관련 문의', desc));
  return el('div', { class: 'path-card card' }, kids);
}

function renderPath() {
  const procs = (state.procedures && state.procedures.steps) || {};
  const warnings = warningsByStep(state.result.events || []);
  const items = state.result.steps.map((step, i) => {
    const info = procs[step];
    const w = warnings.get(step) || [];
    return el('li', { class: 'rise', style: '--i:' + i }, [
      el('div', { class: 'rail' }, [el('span', { class: 'dot', text: String(i + 1) }), el('span', { class: 'line' })]),
      info && typeof info === 'object' ? procedureStep(step, info, i, w) : plainStep(step, w)
    ]);
  });
  $('#path-list').replaceChildren(...items);
}

$('#to-path').addEventListener('click', () => go('path'));

// ───────── 문의 문구 ─────────
async function openInquiry(risk, btn) {
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = '문의 문구 만드는 중…';
  try {
    const data = await postJSON('/inquiry', { risk_title: risk.title, basis: risk.basis, description: risk.description });
    state.inquiry = { subject: String(data.subject || ''), body: String(data.body || ''), basis: risk.basis };
    renderInquiry();
    go('inquiry');
  } catch (err) {
    toast(err instanceof ApiError ? err.message : MSG.server);
  } finally {
    btn.disabled = false;
    btn.textContent = label;
  }
}

function renderInquiry() {
  const { subject, body, basis } = state.inquiry;
  $('#mail-subject').textContent = subject;
  $('#mail-body').textContent = body;
  $('#mail-tags').replaceChildren(...basis.map(b => el('span', { class: 'tag', text: '첨부 근거 · ' + b })));
}

// 클립보드 복사 (http 접속에서는 Clipboard API가 막히므로 예전 방식으로 대신함)
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) { /* 아래 방식으로 다시 시도 */ }
  const ta = el('textarea', { readonly: '', style: 'position:fixed;top:0;left:0;opacity:0' });
  ta.value = text;
  document.body.append(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
  ta.remove();
  return ok;
}

$('#copy-btn').addEventListener('click', async () => {
  if (!state.inquiry) return;
  const { subject, body } = state.inquiry;
  toast((await copyText(subject + '\n\n' + body)) ? MSG.copied : MSG.copyFail);
});

$('#mail-btn').addEventListener('click', () => {
  if (!state.inquiry) return;
  const { subject, body } = state.inquiry;
  location.href = 'mailto:?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
});

// ───────── 규정 데이터 불러오기 ─────────
let dataPromise = null;

async function getJSON(path) {
  let res;
  try { res = await fetch(API_BASE + path); } catch (_) { throw new ApiError(MSG.dataFail); }
  if (!res.ok) throw new ApiError(MSG.dataFail);
  try { return await res.json(); } catch (_) { throw new ApiError(MSG.dataFail); }
}

function loadData() {
  if (state.data) return Promise.resolve(state.data);
  if (!dataPromise) {
    dataPromise = (USE_MOCK
      ? Promise.resolve([MOCK_RULES, MOCK_RISK_RULES])
      : Promise.all([getJSON('/data/rules.json'), getJSON('/data/risk_rules.json')])
    ).then(([rules, riskRules]) => {
      state.data = {
        rules: Array.isArray(rules) ? rules : [],
        riskRules: Array.isArray(riskRules) ? riskRules : []
      };
      return state.data;
    }).finally(() => { dataPromise = null; });
  }
  return dataPromise;
}

// 불러오는 중 / 실패 안내 (실패하면 다시 시도 버튼)
function renderStatus(box, message, retry) {
  const nodes = [el('p', { class: 'status-text', text: message })];
  if (retry) {
    const btn = el('button', { type: 'button', class: 'btn btn-ghost glass press', text: '다시 시도' });
    btn.addEventListener('click', retry);
    nodes.push(btn);
  }
  box.replaceChildren(el('div', { class: 'status card' }, nodes));
}

// 목록이 길어도 등장 지연이 너무 길어지지 않게 8번째부터는 같은 지연
const riseIndex = i => '--i:' + Math.min(i, 8);

// 조문 id 앞부분(학칙, 교학, 장학, 장학지침)으로 어느 규정인지 구분
function sourceName(rule) {
  const prefix = String(rule.id || '').split('-')[0];
  return SOURCE_NAME[prefix] || prefix;
}

function ruleLabel(rule) {
  return sourceName(rule) + ' ' + String(rule.조문 || '');
}

// 펼치기 카드: 머리 버튼 + 펼쳐지는 내용
// side: 머리 오른쪽 작은 글자(항 개수), open: 처음부터 펼쳐 둘지
let accSeq = 0;
function accordion(headChildren, panelChildren, extraClass = '', { side = null, open = false } = {}) {
  const id = 'acc-' + (++accSeq);
  const head = el('button', { type: 'button', class: 'acc-head', 'aria-expanded': String(open), 'aria-controls': id }, [
    el('span', { class: 'acc-title' }, headChildren),
    side,
    el('span', { class: 'acc-chevron', 'aria-hidden': 'true' })
  ]);
  const panel = el('div', { class: 'acc-panel', id }, panelChildren);
  panel.hidden = !open;
  head.addEventListener('click', () => {
    const isOpen = head.getAttribute('aria-expanded') !== 'true';
    head.setAttribute('aria-expanded', String(isOpen));
    panel.hidden = !isOpen;
  });
  return el('div', { class: ('acc card ' + extraClass).trim() }, [head, panel]);
}

// ───────── 규정 둘러보기 ─────────
function enterBrowse() {
  const list = $('#rule-list');
  if (!state.data) renderStatus(list, '규정을 불러오는 중이에요…');
  loadData().then(renderBrowse, err => {
    $('#category-chips').replaceChildren();
    renderStatus(list, err instanceof ApiError ? err.message : MSG.dataFail, enterBrowse);
  });
}

function categoriesOf(rules) {
  const found = [...new Set(rules.map(r => String(r.분류 || '')).filter(Boolean))];
  return [...CATEGORY_ORDER.filter(c => found.includes(c)), ...found.filter(c => !CATEGORY_ORDER.includes(c))];
}

// 조 단위 묶음: "제50조 2항" → "제50조", "제10조" → "제10조", "별표 1" → "별표 1"
function articleLabel(rule) {
  const s = String(rule.조문 || '').trim();
  const m = s.match(/^제\d+조(?:의\d+)?/);
  return m ? m[0] : s.replace(/\s*\d+항$/, '');
}

// 항 라벨: "2항". 항이 없는 조문은 한 조 안에 여러 줄이 있을 때만 조문 글자를 씀
function paragraphLabel(rule, group) {
  const s = String(rule.조문 || '').trim();
  const m = s.match(/(\d+)항$/);
  if (m) return m[1] + '항';
  return group.items.length > 1 ? s : '';
}

// 조 번호 정렬용 숫자 (제50조의2 → 50.002). 조 번호가 없으면 맨 뒤
function articleNumber(label) {
  const m = label.match(/^제(\d+)조(?:의(\d+))?/);
  return m ? Number(m[1]) + (m[2] ? Number(m[2]) / 1000 : 0) : Infinity;
}

// 같은 규정(id 앞부분)의 같은 조끼리 묶고, 규정 순서 → 조 번호 순으로 정렬
function groupRules(rules) {
  const groups = new Map();
  for (const rule of rules) {
    const source = String(rule.id || '').split('-')[0];
    const label = articleLabel(rule);
    const key = source + '|' + label;
    if (!groups.has(key)) groups.set(key, { source, label, items: [] });
    groups.get(key).items.push(rule);
  }
  const order = Object.keys(SOURCE_NAME);
  const rank = s => (order.includes(s) ? order.indexOf(s) : order.length);
  return [...groups.values()].sort((a, b) =>
    (rank(a.source) - rank(b.source)) || (articleNumber(a.label) - articleNumber(b.label)) || 0
  );
}

function ruleMatches(rule, terms) {
  const text = [rule.제목, rule.원문, rule.분류, rule.조문].map(v => String(v || '')).join('\n').toLowerCase();
  return terms.some(t => text.includes(t.toLowerCase()));
}

// 조 한 장: 머리(규정 태그, 조문, 제목, 첫 항 미리보기, 항 개수) + 펼치면 항별 원문
function groupCard(group, terms, index) {
  const { label, items } = group;
  const first = items[0];
  const date = items.map(r => String(r.개정일 || '').trim()).filter(Boolean).sort().pop() || '';

  const panel = items.map(rule => {
    const tag = paragraphLabel(rule, group);
    return el('div', { class: 'rule-block' }, [
      tag ? el('span', { class: 'rule-label', text: tag }) : null,
      el('p', { class: 'rule-text' }, markText(String(rule.원문 || ''), terms))
    ]);
  });
  // 개정일은 조 전체에 한 번만. 빈칸이면 줄을 숨김
  if (date) panel.push(el('p', { class: 'rule-date', text: '최근 개정 ' + date.replace(/-/g, '.') }));

  const card = accordion(
    [
      el('span', { class: 'acc-kicker' }, [
        el('span', { class: 'src-tag', text: sourceName(first) }),
        el('span', { text: label })
      ]),
      el('strong', {}, markText(String(first.제목 || ''), terms)),
      el('span', { class: 'acc-preview' }, markText(String(first.원문 || ''), terms))
    ],
    panel,
    'rise',
    {
      side: items.length > 1 ? el('span', { class: 'rule-count', text: items.length + '개 항' }) : null,
      open: terms.length > 0
    }
  );
  card.style.cssText = riseIndex(index);
  return card;
}

function clearSearch() {
  state.query = '';
  $('#rule-search').value = '';
}

function renderBrowse() {
  const { rules } = state.data;
  const query = state.query;
  const cats = categoriesOf(rules);
  if (!cats.includes(state.category)) state.category = cats[0] || null;

  $('#category-chips').replaceChildren(...cats.map(cat => {
    const count = rules.filter(r => r.분류 === cat).length;
    const btn = el('button', { type: 'button', class: 'cat-chip press', 'aria-pressed': String(!query && cat === state.category) }, [
      cat, el('span', { class: 'cat-count', text: String(count) })
    ]);
    btn.addEventListener('click', () => {
      if (state.category === cat && !query) return;
      state.category = cat;
      clearSearch(); // 분류를 고르면 검색은 끝냄
      renderBrowse();
    });
    return btn;
  }));

  const list = $('#rule-list');
  let groups;
  let terms = [];
  if (query) {
    // 검색: 분류와 상관없이 전체에서 찾고, 맞는 조 전체를 보여줌
    terms = searchTerms(query);
    groups = groupRules(rules).filter(g => g.items.some(r => ruleMatches(r, terms)));
    if (!groups.length) {
      renderStatus(list, '찾는 내용이 없어요. 학과사무실에 문의해 주세요');
      return;
    }
  } else {
    const items = rules.filter(r => r.분류 === state.category);
    if (!items.length) { renderStatus(list, '표시할 조문이 없어요.'); return; }
    groups = groupRules(items);
  }

  const nodes = query ? [el('p', { class: 'search-note', text: '‘' + query + '’ 관련 조문 ' + groups.length + '개' })] : [];
  groups.forEach((group, i) => nodes.push(groupCard(group, terms, i)));
  list.replaceChildren(...nodes);
}

// 검색창: 한 글자마다 다시 그림 (규정 목록은 짧아서 부담 없음)
$('#rule-search').addEventListener('input', e => {
  state.query = e.target.value.trim();
  if (state.data) renderBrowse();
});

// ───────── 자주 묻는 질문 ─────────
// 학년 탭 (전체 / 1학년 / 2·3학년 / 4학년)
const FAQ_GRADES = [['all', '전체'], ['1', '1학년'], ['23', '2·3학년'], ['4', '4학년']];

// 규칙 id → 학년. 한 규칙이 여러 학년에 들어갈 수 있음. 여기 없는 규칙은 "전체"에서만 보임
const RULE_GRADES = {
  R1: ['1'], R5: ['1'],
  R4: ['23'], R6: ['23'], R7: ['23'], R10: ['23'], R12: ['23'], R13: ['23'], R14: ['23'], R15: ['23'], R16: ['23', '4'],
  R8: ['4'], R9: ['4'], R11: ['4']
};

// 위험 규칙 "조건" 사건 → 분류 칩 (한 규칙이 여러 분류에 들어갈 수 있음)
const EVENT_CATEGORY = {
  입학학기휴학: '입학',
  일반휴학: '휴학', 장기휴학: '휴학', 학기중휴학: '휴학', 군휴학: '휴학',
  복학: '복학',
  재수강: '재수강',
  성적장학금: '장학금', 저학점수강: '장학금',
  조기졸업: '졸업', 초과학기등록: '졸업',
  소수학점수강: '수강', 수강변경: '수강'
};
const FAQ_CATEGORIES = ['입학', '휴학', '복학', '수강', '재수강', '장학금', '졸업'];

function enterFaq() {
  const list = $('#faq-list');
  if (!state.data) renderStatus(list, '질문을 불러오는 중이에요…');
  loadData().then(renderFaq, err => {
    renderStatus(list, err instanceof ApiError ? err.message : MSG.dataFail, enterFaq);
  });
}

function questionOf(rule) {
  if (FAQ_QUESTIONS[rule.id]) return FAQ_QUESTIONS[rule.id];
  const first = String(rule.요지 || '').split('. ')[0];
  return first || String(rule.id || '');
}

// 같은 조문 번호가 여러 개면 숫자 순서대로 (R2 < R10)
const idNumber = id => parseInt(String(id).replace(/\D/g, ''), 10) || 0;

function faqCategoriesOf(rule) {
  return [...new Set(asList(rule.조건).map(e => EVENT_CATEGORY[e]).filter(Boolean))];
}

function faqMatches(rule, terms) {
  const text = [questionOf(rule), rule.제목, rule.요지].map(v => String(v || '')).join('\n').toLowerCase();
  return terms.some(t => text.includes(t.toLowerCase()));
}

function gradeMatches(rule) {
  return state.faqGrade === 'all' || (RULE_GRADES[rule.id] || []).includes(state.faqGrade);
}

function clearFaqSearch() {
  state.faqQuery = '';
  $('#faq-search').value = '';
}

// 학년 탭과 분류 칩 (한 번 누르면 고르고, 같은 것을 다시 누르면 풀림)
function renderFaqFilters() {
  $('#grade-tabs').replaceChildren(...FAQ_GRADES.map(([key, label]) => {
    const btn = el('button', { type: 'button', class: 'cat-chip press', 'aria-pressed': String(state.faqGrade === key), text: label });
    btn.addEventListener('click', () => {
      if (state.faqGrade === key && !state.faqQuery) return;
      state.faqGrade = key;
      clearFaqSearch();
      renderFaq();
    });
    return btn;
  }));

  $('#faq-cat-chips').replaceChildren(...FAQ_CATEGORIES.map(cat => {
    const btn = el('button', { type: 'button', class: 'cat-chip press', 'aria-pressed': String(state.faqCategory === cat), text: cat });
    btn.addEventListener('click', () => {
      state.faqCategory = state.faqCategory === cat ? null : cat;
      clearFaqSearch();
      renderFaq();
    });
    return btn;
  }));
}

// 질문 카드: 머리에 질문과 작은 위험도 배지, 펼치면 근거와 확인할 점
function faqCard(rule, byId, terms, index) {
  const question = questionOf(rule);
  const basis = asList(rule.근거);
  const level = String(rule.위험도 || '');
  const panel = [
    el('div', { class: 'risk-head' }, [levelBadge(level), confidenceNode(String(rule.확신도 || ''))]),
    el('div', { class: 'faq-block' }, [el('span', { class: 'faq-label', text: '요지' }), el('p', {}, markText(String(rule.요지 || ''), terms))])
  ];
  // 규칙에 "제목"이 있으면 펼친 내용 맨 위에 굵게 표시
  const title = String(rule.제목 || '').trim();
  if (title) panel.unshift(el('p', { class: 'faq-title' }, markText(title, terms)));
  if (rule.제안) {
    panel.push(el('div', { class: 'faq-block' }, [el('span', { class: 'faq-label', text: '제안' }), el('p', { text: String(rule.제안) })]));
  }
  if (basis.length) {
    panel.push(el('div', { class: 'evidence' }, [
      el('span', { class: 'evidence-title', text: '근거 조문 ' + basis.length + '개' }),
      ...basis.map(id => {
        const r = byId[id];
        return el('span', { class: 'evidence-item', text: r ? ruleLabel(r) + ' · ' + String(r.제목 || '') : id });
      })
    ]));
  }
  const checkBtn = el('button', { type: 'button', class: 'btn btn-primary press', text: '이 내용으로 점검하기' });
  checkBtn.addEventListener('click', () => fillPlanAndGoHome(question));
  panel.push(checkBtn);

  // 작은 배지: 색은 위험 카드와 같은 톤 (LEVEL_BADGE)
  const tone = LEVEL_BADGE[level];
  const badge = tone ? el('span', { class: 'badge faq-level ' + tone.cls, text: level }) : null;

  const card = accordion([el('strong', { class: 'faq-q' }, markText(question, terms))], panel, 'rise', {
    side: badge,
    open: terms.length > 0
  });
  card.style.cssText = riseIndex(index);
  return card;
}

function renderFaq() {
  const { rules, riskRules } = state.data;
  const byId = Object.fromEntries(rules.map(r => [r.id, r]));
  const sorted = [...riskRules].sort((a, b) => idNumber(a.id) - idNumber(b.id));
  const list = $('#faq-list');
  renderFaqFilters();
  if (!sorted.length) { renderStatus(list, '표시할 질문이 없어요.'); return; }

  const query = state.faqQuery;
  let shown;
  let terms = [];
  if (query) {
    // 검색: 학년·분류를 무시하고 전체에서 찾음
    terms = searchTerms(query);
    shown = sorted.filter(r => faqMatches(r, terms));
    if (!shown.length) {
      renderStatus(list, '찾는 질문이 없어요. 학과사무실에 문의해 주세요');
      return;
    }
  } else {
    shown = sorted.filter(r => gradeMatches(r) && (!state.faqCategory || faqCategoriesOf(r).includes(state.faqCategory)));
    if (!shown.length) {
      renderStatus(list, '이 조건에 맞는 질문이 없어요. 다른 학년이나 분류를 골라 보세요.');
      return;
    }
  }

  const nodes = query ? [el('p', { class: 'search-note', text: '‘' + query + '’ 관련 질문 ' + shown.length + '개' })] : [];
  shown.forEach((rule, i) => nodes.push(faqCard(rule, byId, terms, i)));
  list.replaceChildren(...nodes);
}

// 검색창: 한 글자마다 다시 그림
$('#faq-search').addEventListener('input', e => {
  state.faqQuery = e.target.value.trim();
  if (state.data) renderFaq();
});

function fillPlanAndGoHome(text) {
  planInput.value = text;
  planInput.dispatchEvent(new Event('input'));
  goHome();
}

// ───────── 시작 ─────────
history.replaceState({ view: 'home', depth: 0 }, '', location.pathname + location.search);
updateDetected();
show('home', { focus: false });
