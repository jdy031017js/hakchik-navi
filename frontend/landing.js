// 학칙 내비 소개 화면 동작 (app.js는 건드리지 않음)
// - 처음 들어오면 소개 화면을 보여 주고, '점검하기'를 누르면 앱 홈으로 들어감
// - 앱 화면의 로고를 누르면 소개 화면으로 다시 돌아옴
(function () {
  const root = document.documentElement;
  const landing = document.getElementById('landing');
  if (!landing) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $$ = (sel, r = document) => [...r.querySelectorAll(sel)];

  // 안드로이드면 앱 받기 버튼을 보이고 안내 문구는 숨김 (그 반대는 반대로)
  const isAndroid = /Android/i.test(navigator.userAgent);
  $$('[data-android]').forEach(el => { el.hidden = !isAndroid; });
  $$('[data-not-android]').forEach(el => { el.hidden = isAndroid; });

  function remember() {
    try { sessionStorage.setItem('hn-entered', '1'); } catch (_) { /* 저장 안 돼도 괜찮음 */ }
  }

  // ───── 앱으로 들어가기 ─────
  function enterApp() {
    remember();
    typeTimers.forEach(clearTimeout);
    landing.classList.add('is-leaving');
    setTimeout(() => {
      root.classList.remove('landing-on');
      landing.classList.remove('is-leaving');
      window.scrollTo(0, 0);
      // app.js의 화면 전환 함수로 홈 등장 애니메이션·타자 효과를 다시 재생
      if (typeof window.show === 'function') window.show('home');
    }, reduce ? 0 : 450);
  }

  function openLanding() {
    root.classList.add('landing-on');
    window.scrollTo(0, 0);
    restartTyping();
  }

  $$('[data-enter]', landing).forEach(btn => btn.addEventListener('click', enterApp));
  $$('[data-enter-top]', landing).forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  }));
  const howLink = landing.querySelector('a[href="#ld-how"]');
  if (howLink) howLink.addEventListener('click', e => {
    e.preventDefault();
    document.getElementById('ld-how').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  });

  // 앱 홈 상단 로고를 누르면 소개 화면 다시 보기
  $$('.shell .brand').forEach(b => {
    b.style.cursor = 'pointer';
    b.setAttribute('role', 'button');
    b.setAttribute('tabindex', '0');
    b.setAttribute('aria-label', '학칙 내비 소개 보기');
    b.addEventListener('click', openLanding);
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLanding(); } });
  });

  // ───── 상단 막대: 스크롤하면 유리 배경 ─────
  const nav = landing.querySelector('.ld-nav');
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 10);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ───── 3D 장면: 마우스(휴대폰은 기울기 대신 스크롤)에 따라 살짝 움직임 ─────
  const scene = document.getElementById('ld-scene');
  if (scene && !reduce) {
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    const tick = () => {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      scene.style.setProperty('--mx', cx.toFixed(3));
      scene.style.setProperty('--my', cy.toFixed(3));
      raf = (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001) ? requestAnimationFrame(tick) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    window.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || !root.classList.contains('landing-on')) return;
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      ty = (e.clientY / window.innerHeight) * 2 - 1;
      kick();
    }, { passive: true });
    window.addEventListener('scroll', () => {
      if (!root.classList.contains('landing-on')) return;
      ty = Math.max(-1, Math.min(1, window.scrollY / 300)) * -1;
      kick();
    }, { passive: true });
  }

  // ───── 스크롤하면 나타나기 ─────
  const reveals = $$('.ld-reveal', landing);
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        en.target.classList.add('in');
        io.unobserve(en.target);
        if (en.target.querySelector('.ld-typing')) restartTyping();
        if (en.target.id === 'ld-stats') countUp();
      });
    }, { threshold: 0.2, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach(r => io.observe(r));
  } else {
    reveals.forEach(r => r.classList.add('in'));
    countUp();
    showTypedAtOnce();
  }

  // ───── 1단계 예시: 글자가 쳐지고 사건 칩이 하나씩 뜸 ─────
  const typing = landing.querySelector('.ld-typing');
  const chips = $$('.ld-demo-type .ld-chips span', landing);
  let typeTimers = [];
  function showTypedAtOnce() {
    if (!typing) return;
    typing.textContent = typing.dataset.type;
    chips.forEach(c => c.classList.add('on'));
  }
  function restartTyping() {
    if (!typing) return;
    if (reduce) { showTypedAtOnce(); return; }
    typeTimers.forEach(clearTimeout);
    typeTimers = [];
    const text = typing.dataset.type;
    typing.textContent = '';
    chips.forEach(c => c.classList.remove('on'));
    const gap = 55;
    [...text].forEach((ch, i) => typeTimers.push(setTimeout(() => { typing.textContent += ch; }, 300 + i * gap)));
    const done = 300 + text.length * gap + 250;
    chips.forEach((c, i) => typeTimers.push(setTimeout(() => c.classList.add('on'), done + i * 180)));
    typeTimers.push(setTimeout(restartTyping, done + chips.length * 180 + 3200)); // 반복
  }

  // ───── 숫자 올라가기: 서버의 실제 데이터 개수를 셈 ─────
  let counted = false;
  async function countUp() {
    if (counted) return;
    counted = true;
    const stats = document.getElementById('ld-stats');
    const targets = {};
    try {
      const [rules, risks] = await Promise.all(['/data/rules.json', '/data/risk_rules.json'].map(async p => {
        const res = await fetch(p);
        if (!res.ok) throw new Error(p);
        return res.json();
      }));
      targets.rules = Array.isArray(rules) ? rules.length : 0;
      targets.risks = Array.isArray(risks) ? risks.length : 0;
      if (!targets.rules || !targets.risks) throw new Error('empty');
    } catch (_) {
      stats.classList.add('is-hidden'); // 못 불러오면 정해진 숫자(사건 15종)만 보여 줌
    }
    $$('[data-count]', stats).forEach(b => animateNumber(b, targets[b.dataset.count] || 0));
    $$('[data-count-fixed]', stats).forEach(b => animateNumber(b, Number(b.dataset.countFixed)));
  }
  function animateNumber(node, to) {
    if (reduce) { node.textContent = to; return; }
    const start = performance.now(), dur = 1400;
    const step = now => {
      const t = Math.min(1, (now - start) / dur);
      node.textContent = Math.round(to * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
})();
