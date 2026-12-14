/* HelloWorld 프로토타입 전용 동작 (#hw-proto 범위)
 * 공통 틀(assets/proto.js)이 화면 이동을 맡고, 여기서는 화면 안의 상태만 다룬다.
 * 서버 호출 없음. 모든 값은 샘플. */
(function () {
  'use strict';
  var root = document.getElementById('hw-proto');
  if (!root || !window.Proto) return;
  var app = Proto.get(root);
  function q(sel) { return root.querySelector(sel); }
  function qa(sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
  function h(name) { return q('[data-hwp="' + name + '"]'); }
  function hs(name) { return qa('[data-hwp="' + name + '"]'); }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, parent) {
    var n = document.createElementNS(SVGNS, tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  // 가로 페이지 넘김 (HorizontalPager.animateScrollToPage 대응). 브라우저의 smooth 스크롤은
  // 다른 스크롤과 겹치면 멈출 수 있어 직접 움직인다. 움직이는 동안만 스냅을 끈다.
  function slideTo(el, left) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.scrollLeft = left; return; }
    var from = el.scrollLeft, t0 = null, D = 320;
    el.style.scrollSnapType = 'none';
    (function step(ts) {
      if (t0 === null) t0 = ts;
      var k = Math.min(1, (ts - t0) / D), e = 1 - Math.pow(1 - k, 3);
      el.scrollLeft = from + (left - from) * e;
      if (k < 1) requestAnimationFrame(step);
      else { el.style.scrollSnapType = ''; el.scrollLeft = left; }
    })(performance.now());
  }

  var state = { nick: '봄이', gender: '', birth: '', linked: false, codeOk: false };
  var INVITE = 'K7QM2XPA';

  /* ---------- 부부 연동 상태 (프로필) ---------- */
  function renderCouple() {
    h('couple-single').hidden = state.linked;
    h('couple-linked').hidden = !state.linked;
    var btn = h('invite-btn');
    h('invite-label').textContent = state.linked ? '연동해제' : '초대코드';
    btn.textContent = state.linked ? '해제하기' : '공유하기';
    if (state.linked) { btn.removeAttribute('data-sheet-open'); btn.setAttribute('data-dialog-open', 'unlink'); }
    else { btn.removeAttribute('data-dialog-open'); btn.setAttribute('data-sheet-open', 'invite'); }
  }
  h('unlink-ok').addEventListener('click', function () { state.linked = false; renderCouple(); });
  function renderNick() { hs('nick').forEach(function (n) { n.textContent = state.nick; }); }

  /* ---------- 캘린더 ---------- */
  var events = {
    14: [{ t: '10:00 ~ 11:00', title: '산책 30분', memo: '집 앞 공원' }],
    16: [{ t: '20:00 ~ 20:30', title: '태교 음악 듣기', memo: '' }]
  };
  var selDay = 14;
  function renderMonth() {
    var box = h('month');
    box.textContent = '';
    ['일', '월', '화', '수', '목', '금', '토'].forEach(function (d) {
      var s = document.createElement('span'); s.className = 'hwp-dow'; s.textContent = d; s.setAttribute('aria-hidden', 'true'); box.appendChild(s);
    });
    var first = new Date(2026, 11, 1).getDay();
    for (var i = 0; i < first; i++) { var e = document.createElement('span'); e.setAttribute('aria-hidden', 'true'); box.appendChild(e); }
    for (var d = 1; d <= 31; d++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = d;
      b.setAttribute('aria-label', '12월 ' + d + '일' + (events[d] ? ', 일정 ' + events[d].length + '개' : ''));
      b.setAttribute('aria-pressed', d === selDay ? 'true' : 'false');
      if (d === 14) b.classList.add('hwp-today');
      if (events[d]) b.classList.add('hwp-has');
      b.dataset.day = d;
      box.appendChild(b);
    }
  }
  function renderEvents() {
    h('day-title').textContent = '12월 ' + selDay + '일 일정';
    h('event-title').textContent = '12월 ' + selDay + '일 일정 작성';
    var ul = h('events');
    ul.textContent = '';
    var list = events[selDay] || [];
    if (!list.length) {
      var li = document.createElement('li');
      li.className = 'hwp-empty';
      li.innerHTML = '<strong>작성된 일정이 없습니다.</strong><br><span class="proto-muted">+ 버튼을 눌러 새로운 일정을 추가해보세요.</span>';
      ul.appendChild(li);
      return;
    }
    list.forEach(function (ev) {
      var li = document.createElement('li');
      var t = document.createElement('strong'); t.textContent = ev.title;
      var s = document.createElement('span'); s.className = 'proto-muted'; s.textContent = ev.t + (ev.memo ? ' · ' + ev.memo : '');
      li.appendChild(t); li.appendChild(document.createElement('br')); li.appendChild(s);
      ul.appendChild(li);
    });
  }
  h('month').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-day]');
    if (!b) return;
    selDay = +b.dataset.day;
    qa('[data-hwp="month"] button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    renderEvents();
  });
  // 홈의 주간 날짜를 누르면 그 날짜를 고른 채로 캘린더가 열린다 (앱: calendar?selectedDate=...)
  qa('.hwp-weekstrip button').forEach(function (b) {
    b.addEventListener('click', function () { selDay = +b.querySelector('b').textContent; });
  });
  app.onEnter('calendar', function () { renderMonth(); renderEvents(); });
  h('event-save').addEventListener('click', function () {
    var title = document.getElementById('hwp-ev-title');
    if (!title.value.trim()) { title.focus(); app.toast('일정 제목을 입력해주세요'); return; }
    (events[selDay] = events[selDay] || []).push({
      t: document.getElementById('hwp-ev-start').value + ' ~ ' + document.getElementById('hwp-ev-end').value,
      title: title.value.trim(), memo: document.getElementById('hwp-ev-memo').value.trim()
    });
    title.value = ''; document.getElementById('hwp-ev-memo').value = '';
    app.close();
    renderMonth(); renderEvents();
    app.toast('일정을 저장했어요 (샘플)');
  });

  /* ---------- 주차 리포트 ---------- */
  var reportWeek = 24;
  function renderReport() { hs('report-week').forEach(function (n) { n.textContent = reportWeek; }); }
  h('week-prev').addEventListener('click', function () { if (reportWeek > 1) { reportWeek--; renderReport(); } });
  h('week-next').addEventListener('click', function () { if (reportWeek < 40) { reportWeek++; renderReport(); } });
  app.onEnter('weekly', function () { reportWeek = 24; renderReport(); });

  /* ---------- 출산일기: 일주일 체크 ---------- */
  // 162~168일차. 상태: 엄마만 / 아빠만 / 둘 다 / 없음 (앱의 DiaryState 색)
  var COLORS = { MOM: '#f49699', DAD: '#88a9f8', BOTH: '#9ccc65', NONE: '#e0e0e0' };
  var NAMES = { MOM: '엄마만 작성', DAD: '아빠만 작성', BOTH: '둘 다 작성', NONE: '작성 없음' };
  var week = [['BOTH', 162], ['MOM', 163], ['NONE', 164], ['DAD', 165], ['BOTH', 166], ['MOM', 167], ['NONE', 168]];
  var obsWritten = false;
  var viewDay = 167;
  function renderDays() {
    var box = h('days');
    box.textContent = '';
    week.forEach(function (w, i) {
      var st = w[0];
      if (w[1] === 167 && obsWritten) st = 'BOTH';
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'hwp-daycircle';
      b.style.background = COLORS[st];
      b.innerHTML = '<span>' + (i + 1) + '</span>';
      b.setAttribute('aria-label', w[1] + '일차, ' + NAMES[st] + (w[1] > 167 ? ', 아직 오지 않은 날' : ''));
      if (w[1] === 167) b.setAttribute('aria-current', 'date');
      if (w[1] > 167) { b.disabled = true; }
      b.addEventListener('click', function () { viewDay = w[1]; app.go('diary-day'); });
      box.appendChild(b);
    });
  }
  app.onEnter('diary', renderDays);
  renderDays();

  function renderDay() {
    h('day-num').textContent = viewDay;
    h('day-in-week').textContent = ((viewDay - 1) % 7) + 1;
    var st = 'NONE';
    week.forEach(function (w) { if (w[1] === viewDay) st = w[0]; });
    if (viewDay === 167 && obsWritten) st = 'BOTH';
    var birth = st === 'MOM' || st === 'BOTH';
    var obs = st === 'DAD' || st === 'BOTH';
    h('birth-filled').hidden = !birth; h('birth-empty').hidden = birth;
    h('obs-filled').hidden = !obs; h('obs-empty').hidden = obs;
    h('day-prev').disabled = viewDay <= 162;
    h('day-next').disabled = viewDay >= 167;
  }
  h('day-prev').addEventListener('click', function () { if (viewDay > 162) { viewDay--; renderDay(); } });
  h('day-next').addEventListener('click', function () { if (viewDay < 167) { viewDay++; renderDay(); } });
  app.onEnter('diary-day', renderDay);

  var regType = 'observation';
  qa('[data-hwp-type]').forEach(function (b) {
    b.addEventListener('click', function () { regType = b.getAttribute('data-hwp-type'); });
  });
  app.onEnter('diary-register', function () {
    h('register-title').textContent = (regType === 'birth' ? '출산' : '관찰') + '일기 작성';
    h('register-day').textContent = viewDay;
  });
  h('register-form').addEventListener('submit', function () {
    var t = document.getElementById('hwp-diary-title').value.trim();
    if (!t) return;
    if (regType === 'observation') {
      if (viewDay === 167) obsWritten = true;
      else week.forEach(function (w) { if (w[1] === viewDay) w[0] = w[0] === 'MOM' ? 'BOTH' : (w[0] === 'NONE' ? 'DAD' : w[0]); });
      h('obs-title').textContent = t;
    } else {
      week.forEach(function (w) { if (w[1] === viewDay) w[0] = w[0] === 'DAD' ? 'BOTH' : (w[0] === 'NONE' ? 'MOM' : w[0]); });
    }
    document.getElementById('hwp-diary-title').value = '';
    document.getElementById('hwp-diary-body').value = '';
    renderDays();
  }, true);

  /* ---------- 3D 카드 플립 ---------- */
  var flip = h('flip');
  flip.addEventListener('click', function () {
    var on = flip.getAttribute('aria-pressed') !== 'true';
    flip.setAttribute('aria-pressed', on ? 'true' : 'false');
    flip.setAttribute('aria-label', on ? '캐리커쳐 면, 눌러서 초음파 사진 면으로 뒤집기' : '초음파 사진 카드, 눌러서 뒤집기');
  });

  /* ---------- 임신 통계: 스와이프 탭 + 차트 ---------- */
  var pager = h('pager');
  var tabs = qa('[data-hwp-page]');
  function selectTab(i, scroll) {
    tabs.forEach(function (t, k) {
      t.setAttribute('aria-selected', k === i ? 'true' : 'false');
      t.tabIndex = k === i ? 0 : -1;
    });
    if (scroll) slideTo(pager, i * pager.clientWidth);
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { selectTab(i, true); });
    t.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        var n = (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        selectTab(n, true); tabs[n].focus();
      }
    });
  });
  var st;
  pager.addEventListener('scroll', function () {
    clearTimeout(st);
    st = setTimeout(function () { selectTab(Math.round(pager.scrollLeft / Math.max(1, pager.clientWidth)), false); }, 80);
  });
  app.onEnter('stats', function () { selectTab(0, false); pager.scrollLeft = 0; });

  // 태동 막대
  var moves = [['월', 9], ['화', 12], ['수', 11], ['목', 14], ['금', 10], ['토', 13], ['일', 15]];
  var mb = h('move-bars');
  moves.forEach(function (m) {
    var c = document.createElement('div');
    c.className = 'hwp-bcol';
    c.innerHTML = '<b>' + m[1] + '</b><span class="hwp-bfill" style="height:' + Math.round(m[1] / 15 * 96) + 'px"></span><span class="proto-muted">' + m[0] + '</span>';
    c.setAttribute('aria-label', m[0] + '요일 ' + m[1] + '회');
    c.setAttribute('role', 'img');
    mb.appendChild(c);
  });

  // 진통 기록 (최근 12시간, 샘플): [몇 시간 전, 지속 초]
  var labor = [[11.2, 32], [10.1, 35], [8.6, 38], [7.4, 40], [6.0, 42], [4.9, 45], [3.9, 47], [3.1, 50], [2.3, 52], [1.6, 55], [1.0, 58], [0.5, 60]];
  (function drawChart() {
    var chart = h('chart'), scroller = h('chart-scroll'), tip = h('tip');
    var PX = 56, W = 12 * PX + 40, H = 200, L = 34, T = 14, B = 30;
    var maxY = 70;
    chart.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    chart.setAttribute('width', W); chart.setAttribute('height', H);
    function xOf(hAgo) { return L + (12 - hAgo) * PX; }
    function yOf(sec) { return T + (1 - sec / maxY) * (H - T - B); }
    for (var v = 0; v <= 60; v += 20) {
      svg('line', { x1: L, x2: W - 6, y1: yOf(v), y2: yOf(v), class: 'hwp-grid' }, chart);
      svg('text', { x: L - 6, y: yOf(v) + 4, 'text-anchor': 'end', class: 'hwp-axis' }, chart).textContent = v + '초';
    }
    for (var i = 0; i <= 12; i += 2) {
      svg('text', { x: xOf(12 - i), y: H - 10, 'text-anchor': 'middle', class: 'hwp-axis' }, chart).textContent = i === 12 ? '현재' : (12 - i) + '시간전';
    }
    svg('path', { d: 'M' + labor.map(function (p) { return xOf(p[0]) + ' ' + yOf(p[1]); }).join(' L'), class: 'hwp-line' }, chart);
    var pts = [];
    labor.forEach(function (p, k) {
      var gap = k ? Math.round((labor[k - 1][0] - p[0]) * 60) : null;
      var x = xOf(p[0]), y = yOf(p[1]);
      if (gap) {
        var mx = (x + xOf(labor[k - 1][0])) / 2;
        svg('text', { x: mx, y: Math.min(yOf(p[1]), yOf(labor[k - 1][1])) - 10, 'text-anchor': 'middle', class: 'hwp-gaplabel' }, chart).textContent = gap + '분';
      }
      var g = svg('g', { class: 'hwp-pt', tabindex: '0', role: 'button',
        'aria-label': (p[0] < 1 ? Math.round(p[0] * 60) + '분 전' : Math.floor(p[0]) + '시간 전') + ', ' + p[1] + '초 지속, ' + (gap ? gap + '분 간격' : '첫 번째 진통') }, chart);
      svg('circle', { cx: x, cy: y, r: 14, class: 'hwp-pt-hit' }, g);
      svg('circle', { cx: x, cy: y, r: 6, class: 'hwp-pt-dot' }, g);
      g._info = { x: x, y: y, sec: p[1], gap: gap, ago: p[0] };
      pts.push(g);
    });
    var gaps = labor.slice(1).map(function (p, k) { return (labor[k][0] - p[0]) * 60; });
    h('avg').textContent = Math.round(gaps.slice(-4).reduce(function (a, b) { return a + b; }, 0) / 4) + '분';
    h('count').textContent = labor.length + '회';

    var selected = null;
    function show(g) {
      if (selected) selected.classList.remove('is-on');
      if (selected === g) { selected = null; tip.hidden = true; return; }
      selected = g; g.classList.add('is-on');
      var inf = g._info;
      tip.innerHTML = '<strong>진통 정보</strong><span>' + inf.sec + '초 지속</span><span>' + (inf.gap ? inf.gap + '분 간격' : '첫 번째 진통') + '</span>';
      placeTip();
    }
    // 차트를 가로로 스크롤해도 툴팁이 선택한 점을 따라간다. 점이 보이는 영역을 벗어나면 숨긴다
    function placeTip() {
      if (!selected) { tip.hidden = true; return; }
      var inf = selected._info, left = inf.x - scroller.scrollLeft;
      tip.hidden = left < 0 || left > scroller.clientWidth;
      tip.style.left = Math.max(4, Math.min(left - 50, scroller.clientWidth - 110)) + 'px';
      tip.style.top = Math.max(0, inf.y - 72) + 'px';
    }
    pts.forEach(function (g) {
      g.addEventListener('click', function () { show(g); });
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(g); }
      });
      g.addEventListener('focus', function () {
        var x = g._info.x;
        if (x < scroller.scrollLeft + 20 || x > scroller.scrollLeft + scroller.clientWidth - 20) scroller.scrollLeft = x - scroller.clientWidth / 2;
      });
    });
    scroller.addEventListener('scroll', placeTip);
    scroller.addEventListener('keydown', function (e) {
      if (e.target !== scroller) return;
      if (e.key === 'ArrowRight') { scroller.scrollLeft += 60; e.preventDefault(); }
      if (e.key === 'ArrowLeft') { scroller.scrollLeft -= 60; e.preventDefault(); }
    });
    app.onEnter('stats', function () {
      requestAnimationFrame(function () { scroller.scrollLeft = scroller.scrollWidth; });
    });
  })();

  /* ---------- 온보딩: 소개 슬라이드 (HorizontalPager) ---------- */
  var slides = h('slides');
  var slideEls = qa('.hwp-slide');
  var introSteps = h('intro-steps');
  var TOTAL = 6; // 소개 4 + 기본 정보 1 + 상세 정보 1
  function stepsHtml(cur) {
    var s = '';
    for (var i = 0; i < TOTAL; i++) s += '<i class="' + (i <= cur ? 'on' : '') + '"></i>';
    return s;
  }
  qa('[data-hwp-steps]').forEach(function (n) { n.innerHTML = stepsHtml(+n.getAttribute('data-hwp-steps')); });
  function curSlide() { return Math.round(slides.scrollLeft / Math.max(1, slides.clientWidth)); }
  function renderIntro() { introSteps.innerHTML = stepsHtml(curSlide()); }
  var sst;
  slides.addEventListener('scroll', function () { clearTimeout(sst); sst = setTimeout(renderIntro, 60); });
  h('intro-next').addEventListener('click', function () {
    var c = curSlide();
    if (c >= slideEls.length - 1) { app.go('onb-basic'); return; }
    slideTo(slides, (c + 1) * slides.clientWidth);
    setTimeout(renderIntro, 400);
  });
  app.onEnter('onb-intro', function () { slides.scrollLeft = 0; renderIntro(); });

  /* ---------- 온보딩: 기본 정보 ---------- */
  var nick = document.getElementById('hwp-nick'), age = document.getElementById('hwp-age');
  function renderBasic() {
    qa('[data-hwp-gender]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-hwp-gender') === state.gender ? 'true' : 'false'); });
    var n = nick.value.trim();
    h('nickprev').hidden = !(n && state.gender);
    h('nickprev-text').textContent = n + ' ' + state.gender;
    h('basic-next').disabled = !(state.gender && n && age.value.trim());
  }
  qa('[data-hwp-gender]').forEach(function (b) {
    b.addEventListener('click', function () { state.gender = b.getAttribute('data-hwp-gender'); renderBasic(); });
  });
  nick.addEventListener('input', renderBasic);
  age.addEventListener('input', function () { age.value = age.value.replace(/\D/g, '').slice(0, 2); renderBasic(); });
  h('basic-next').addEventListener('click', function () {
    if (state.gender === '엄마') state.nick = nick.value.trim() || state.nick; // 홈·프로필은 엄마 프로필의 태명을 쓴다
    app.go(state.gender === '엄마' ? 'onb-mom' : 'onb-dad');
  });

  /* ---------- 온보딩: 엄마 (임신 주차 계산) ---------- */
  var lmp = document.getElementById('hwp-lmp'), cycle = document.getElementById('hwp-cycle');
  var today = new Date(); today.setHours(0, 0, 0, 0);
  lmp.max = today.getFullYear() + '-' + pad(today.getMonth() + 1) + '-' + pad(today.getDate());
  function renderMom() {
    qa('[data-hwp-birth]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-hwp-birth') === state.birth ? 'true' : 'false'); });
    var ok = false;
    if (lmp.value) {
      var p = lmp.value.split('-');
      var d = new Date(+p[0], +p[1] - 1, +p[2]);
      var days = Math.round((today - d) / 86400000);
      // 앱 OnboardingViewModel 과 같은 식: (지난 날수 / 7) + 1, 1~42 로 자름. 예정일 = 마지막 생리일 + 280일
      var wk = Math.min(42, Math.max(1, Math.floor(days / 7) + 1));
      var edd = new Date(d.getTime()); edd.setDate(edd.getDate() + 280);
      h('calc-week').textContent = wk + '주';
      h('calc-edd').textContent = edd.getFullYear() + '년 ' + (edd.getMonth() + 1) + '월 ' + edd.getDate() + '일';
      ok = days >= 0;
    } else {
      h('calc-week').textContent = '-';
      h('calc-edd').textContent = '-';
    }
    h('mom-next').disabled = !(ok && state.birth && cycle.value.trim());
  }
  qa('[data-hwp-birth]').forEach(function (b) {
    b.addEventListener('click', function () { state.birth = b.getAttribute('data-hwp-birth'); renderMom(); });
  });
  lmp.addEventListener('input', renderMom);
  lmp.addEventListener('change', renderMom);
  cycle.addEventListener('input', function () { cycle.value = cycle.value.replace(/\D/g, '').slice(0, 2); renderMom(); });
  app.onEnter('onb-mom', renderMom);
  h('mom-next').addEventListener('click', function () {
    renderNick();
    app.go('home', { reset: true });
    app.toast('온보딩을 마쳤어요. 홈의 임신 정보는 샘플 그대로예요');
  });

  /* ---------- 온보딩: 아빠 (초대 코드 검증) ---------- */
  var code = document.getElementById('hwp-code'), err = document.getElementById('hwp-code-err');
  var checkBtn = h('code-check');
  function renderDad() {
    checkBtn.textContent = state.codeOk ? '✓ 검증 완료' : '초대 코드 검증';
    checkBtn.classList.toggle('hwp-ok', state.codeOk);
    h('dad-next').disabled = !state.codeOk;
  }
  code.addEventListener('input', function () {
    code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    state.codeOk = false; err.textContent = ''; renderDad();
  });
  checkBtn.addEventListener('click', function () {
    if (state.codeOk) return;
    state.codeOk = code.value === INVITE;
    err.textContent = state.codeOk ? '' : '유효하지 않은 초대 코드입니다.';
    renderDad();
  });
  h('dad-next').addEventListener('click', function () {
    state.linked = true; renderCouple(); renderNick();
    app.go('home', { reset: true });
    app.toast('부부 연동을 마쳤어요. 프로필에서 확인해 보세요');
  });
  app.onEnter('onb-dad', renderDad);

  renderCouple();
})();
