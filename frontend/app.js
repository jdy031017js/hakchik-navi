// ───────── 설정 ─────────
const API_BASE = '';      // 서버 주소. 같은 서버에서 화면을 내보내면 빈칸으로 둔다.
const USE_MOCK = true;    // true면 서버 대신 docs/api.md 예시 응답을 쓴다.

// docs/api.md 예시 응답 그대로
const MOCK_CHECK = {
  events: ['일반휴학', '군휴학', '복학', '재수강', '성적장학금'],
  risks: [
    {
      level: '높음',
      confidence: '규정에 명시',
      title: '재수강만으로는 장학금 평점 기준을 못 넘을 수 있어요',
      basis: ['학칙 제○조', '장학규정 제○조'],
      suggestion: '신규 과목 수강도 고려해 보세요'
    }
  ],
  steps: ['휴학 신청', '군휴학 전환', '복학 신청', '수강 신청', '학과 확인'],
  out_of_scope: []
};
const MOCK_INQUIRY = {
  subject: '복학 직후 학기 성적장학금 자격 문의',
  body: '안녕하세요, ○○학과 [학번] [이름]입니다. ...'
};
const MOCK_DELAY = { '/check': 1500, '/inquiry': 800 };

const KEYWORDS = ['휴학', '복학', '재수강', '장학금', '졸업'];
const MSG = {
  empty: '계획을 입력해 주세요',
  network: '서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.',
  server: '점검 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.',
  soon: '준비 중이에요',
  copied: '복사했어요',
  copyFail: '복사하지 못했어요. 본문을 길게 눌러 직접 복사해 주세요.'
};

// ───────── 상태 ─────────
const state = {
  result: null,   // /check 응답
  inquiry: null,  // /inquiry 응답 + 근거
  pending: null,  // 진행 중인 /check 요청 (AbortController)
  steps: null     // 분석 단계 애니메이션 제어
};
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

function mockRequest(path, signal) {
  return new Promise((resolve, reject) => {
    const data = path === '/check' ? MOCK_CHECK : MOCK_INQUIRY;
    const timer = setTimeout(() => resolve(JSON.parse(JSON.stringify(data))), MOCK_DELAY[path] || 800);
    if (signal) signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('취소됨', 'AbortError'));
    });
  });
}

async function postJSON(path, body, signal) {
  if (USE_MOCK) return mockRequest(path, signal);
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
  if (name === 'home') playTypewriter();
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
  return name === 'home';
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

$$('[data-tab]').forEach(btn => btn.addEventListener('click', () => {
  if (btn.dataset.tab === 'soon') toast(MSG.soon);
  else window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
}));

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
          if (done >= total) { timers.push(setTimeout(resolve, 450)); return; }
          complete(done);
          timers.push(setTimeout(tick, 220));
        };
        timers.push(setTimeout(tick, 150));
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
  '중간': { cls: 'tone-neutral', label: '위험 중간' },
  '낮음': { cls: 'tone-neutral', label: '위험 낮음' }
};
const DEPT = '학과 확인 필요';

function confidenceNode(conf) {
  if (conf === '해석 필요') return el('span', { class: 'badge tone-mid', text: conf });
  if (conf === DEPT) return el('span', { class: 'badge tone-dept', text: conf });
  if (conf === '규정에 명시') return el('span', { class: 'conf conf-sure', text: conf });
  return conf ? el('span', { class: 'conf', text: conf }) : null;
}

const BULB = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2457D6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"></path></svg>';

function riskCard(risk, index) {
  const level = String(risk.level || '');
  const conf = String(risk.confidence || '');
  const basis = asList(risk.basis);
  const badge = LEVEL_BADGE[level] || { cls: 'tone-neutral', label: level ? '위험 ' + level : '위험' };

  const card = el('article', { class: 'risk card rise', style: '--i:' + (index + 1) }, [
    el('div', { class: 'risk-head' }, [
      el('span', { class: 'badge ' + badge.cls, text: badge.label }),
      confidenceNode(conf)
    ]),
    el('h2', { text: String(risk.title || '') })
  ]);

  if (basis.length) {
    card.append(el('div', { class: 'evidence' }, [
      el('span', { class: 'evidence-title', text: '근거 조문 ' + basis.length + '개' }),
      ...basis.map(b => el('span', { class: 'evidence-item', text: b }))
    ]));
  }

  if (risk.suggestion) {
    const row = el('div', { class: 'suggest' });
    row.innerHTML = BULB; // 고정된 아이콘만 innerHTML로 넣음
    row.append(el('span', {}, [el('strong', { text: '수정 제안' }), ' ' + String(risk.suggestion)]));
    card.append(row);
  }

  if (conf === DEPT) {
    const btn = el('button', { type: 'button', class: 'btn btn-dept press', text: '학과사무실 문의 문구 만들기' });
    btn.addEventListener('click', () => openInquiry({ title: String(risk.title || ''), basis }, btn));
    card.append(btn);
  }
  return card;
}

function renderCards() {
  const { risks, events, out_of_scope: outOfScope } = state.result;
  $('#cards-title').textContent = risks.length
    ? '신청 전에 확인할 위험이 ' + risks.length + '건 있어요'
    : '규정에서 걸리는 위험을 찾지 못했어요';
  $('#cards-sub').textContent = events.length ? events.length + '개 사건 확인' : '';

  $('#tile-high').textContent = risks.filter(r => r.level === '높음').length;
  $('#tile-mid').textContent = risks.filter(r => r.confidence === '해석 필요').length;
  $('#tile-dept').textContent = risks.filter(r => r.confidence === DEPT).length;

  const list = $('#risk-list');
  const nodes = risks.map(riskCard);
  if (!risks.length) {
    nodes.push(el('div', { class: 'empty-note card rise', style: '--i:1', text: '최종 판단은 학과사무실에서 확인하세요.' }));
  }
  if (outOfScope.length) {
    nodes.push(el('div', { class: 'scope-note rise', style: '--i:' + (nodes.length + 1), text: '이번 점검 범위 밖이에요 · ' + outOfScope.join(', ') }));
  }
  list.replaceChildren(...nodes);
  $('#to-path').style.setProperty('--i', nodes.length + 1);
  $('#to-path').hidden = state.result.steps.length === 0;
}

// ───────── 절차 경로 그리기 ─────────
function renderPath() {
  const items = state.result.steps.map((step, i) =>
    el('li', { class: 'rise', style: '--i:' + i }, [
      el('div', { class: 'rail' }, [el('span', { class: 'dot', text: String(i + 1) }), el('span', { class: 'line' })]),
      el('div', { class: 'path-card card' }, [el('strong', { text: step })])
    ])
  );
  $('#path-list').replaceChildren(...items);
}

$('#to-path').addEventListener('click', () => go('path'));

// ───────── 문의 문구 ─────────
async function openInquiry(risk, btn) {
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = '문의 문구 만드는 중…';
  try {
    const data = await postJSON('/inquiry', { risk_title: risk.title, basis: risk.basis });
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

// ───────── 시작 ─────────
history.replaceState({ view: 'home', depth: 0 }, '', location.pathname + location.search);
updateDetected();
show('home', { focus: false });
