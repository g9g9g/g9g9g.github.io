/* HelloWorld 체험 데모: 부부 연동 초대코드 흐름, 임신 주차 계산, 3D 카드 플립, 진통 간격 차트
 * 원본 앱(Kotlin/Compose) 코드가 아니라 개념을 브라우저로 다시 만든 것. 서버 호출 없음, 데이터는 샘플. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  if (!$('hw-panel-couple')) return;

  /* =================== 1. 부부 연동 =================== */
  var couple = { gender: 'F', code: '', linked: false };
  var who = $('hw-couple-who');
  var fView = $('hw-f-view'), mView = $('hw-m-view'), linkedView = $('hw-linked');
  var sheet = $('hw-sheet'), scrim = $('hw-scrim');
  var makeBtn = $('hw-make-code');
  var codeInput = $('hw-code-input'), codeMsg = $('hw-code-msg'), codeHint = $('hw-code-hint');

  function newCode() {
    var a = new Uint32Array(1);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return String(a[0] % 1000000).padStart(6, '0');
  }

  function renderCouple() {
    var female = couple.gender === 'F';
    who.textContent = female ? '아내 화면' : '남편 화면';
    linkedView.hidden = !couple.linked;
    // 성별 조건부 UI: 여성에게만 "초대코드 만들기"가 보인다
    fView.hidden = couple.linked || !female;
    mView.hidden = couple.linked || female;
    codeHint.textContent = couple.code
      ? '데모용 힌트: 아내 화면에서 만든 코드는 ' + couple.code + '이에요.'
      : '아직 만든 초대코드가 없어요. 여성을 골라 먼저 만들어 보세요.';
  }

  document.querySelectorAll('input[name="hw-gender"]').forEach(function (r) {
    r.addEventListener('change', function () {
      if (!r.checked) return;
      couple.gender = r.value;
      codeMsg.textContent = '';
      renderCouple();
    });
  });

  function openSheet() {
    $('hw-code').textContent = couple.code.replace(/(\d{3})(\d{3})/, '$1 $2');
    scrim.hidden = false;
    sheet.hidden = false;
    void sheet.offsetHeight; // 표시 직후 한 번 레이아웃을 잡아야 아래에서 올라오는 전환이 보인다
    sheet.classList.add('is-open'); scrim.classList.add('is-open');
    $('hw-to-husband').focus();
  }
  function closeSheet(focusTo) {
    sheet.classList.remove('is-open');
    scrim.classList.remove('is-open');
    sheet.hidden = true;
    scrim.hidden = true;
    if (focusTo) focusTo.focus();
  }

  makeBtn.addEventListener('click', function () {
    couple.code = newCode();
    renderCouple();
    openSheet();
  });
  $('hw-sheet-close').addEventListener('click', function () { closeSheet(makeBtn); });
  scrim.addEventListener('click', function () { closeSheet(makeBtn); });
  $('hw-to-husband').addEventListener('click', function () {
    closeSheet(null);
    var m = document.querySelector('input[name="hw-gender"][value="M"]');
    m.checked = true;
    couple.gender = 'M';
    renderCouple();
    codeInput.focus();
  });
  // 바텀 시트 안에서만 Tab 순환, Esc 로 닫기
  sheet.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { e.preventDefault(); closeSheet(makeBtn); return; }
    if (e.key !== 'Tab') return;
    var f = sheet.querySelectorAll('button');
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  codeInput.addEventListener('input', function () {
    codeInput.value = codeInput.value.replace(/\D/g, '').slice(0, 6);
    codeInput.removeAttribute('aria-invalid');
  });
  mView.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = codeInput.value.trim();
    var err = '';
    if (!/^\d{6}$/.test(v)) err = '숫자 6자리를 입력해 주세요.';
    else if (!couple.code) err = '아직 만든 초대코드가 없어요. 여성을 골라 먼저 코드를 만들어 보세요.';
    else if (v !== couple.code) err = '코드가 맞지 않아요. 다시 확인해 주세요.';
    if (err) {
      codeMsg.textContent = err;
      codeMsg.className = 'small hw-err';
      codeInput.setAttribute('aria-invalid', 'true');
      codeInput.focus();
      return;
    }
    couple.linked = true;
    codeMsg.textContent = '';
    renderCouple();
    $('hw-reset').focus();
  });
  $('hw-reset').addEventListener('click', function () {
    couple.code = ''; couple.linked = false; couple.gender = 'F';
    document.querySelector('input[name="hw-gender"][value="F"]').checked = true;
    codeInput.value = '';
    codeMsg.textContent = '';
    renderCouple();
    makeBtn.focus();
  });
  renderCouple();

  /* =================== 2. 임신 주차 계산 (Nägele's rule) ===================
   * 날짜는 UTC 자정 기준 "일 번호"로 바꿔 계산한다(서머타임·시간대 영향 없음). */
  var DAY = 86400000;
  function toDayNum(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return null;
    return Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY);
  }
  function toIso(n) { return new Date(n * DAY).toISOString().slice(0, 10); }
  function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function gestation(eddIso, refIso) {
    var edd = toDayNum(eddIso), ref = toDayNum(refIso);
    if (edd === null || ref === null) return null;
    var lmp = edd - 280;           // 마지막 생리 시작일 = 출산예정일 − 280일
    var days = ref - lmp;          // 기준일까지 지난 날 수
    return { lmp: toIso(lmp), days: days, weeks: Math.floor(days / 7), rest: ((days % 7) + 7) % 7, left: edd - ref };
  }
  function fmtKo(iso) { var p = iso.split('-'); return p[0] + '.' + p[1] + '.' + p[2]; }

  var edd = $('hw-edd'), ref = $('hw-ref'), out = $('hw-week-out'), bar = $('hw-progress-bar');
  ref.value = todayIso();
  edd.value = toIso(toDayNum(ref.value) + 150);

  function renderWeek() {
    var g = gestation(edd.value, ref.value);
    out.textContent = '';
    if (!g) { out.innerHTML = '<p class="small">두 날짜를 모두 입력해 주세요.</p>'; bar.style.width = '0'; return; }
    var main = document.createElement('p');
    main.className = 'hw-week-main';
    var sub = document.createElement('p');
    sub.className = 'small';
    if (g.days < 0) {
      main.textContent = '계산 범위 밖';
      sub.textContent = '기준 날짜가 마지막 생리 시작일(' + fmtKo(g.lmp) + ')보다 앞이에요.';
    } else if (g.days > 300) {
      main.textContent = '계산 범위 밖';
      sub.textContent = '기준 날짜가 출산예정일보다 많이 지났어요.';
    } else {
      main.textContent = '임신 ' + g.weeks + '주 ' + g.rest + '일';
      sub.textContent = '마지막 생리 시작일 ' + fmtKo(g.lmp) + ' 기준 · ' +
        (g.left > 0 ? '출산예정일까지 ' + g.left + '일' : g.left === 0 ? '오늘이 출산예정일' : '출산예정일에서 ' + (-g.left) + '일 지남');
    }
    out.appendChild(main); out.appendChild(sub);
    bar.style.width = Math.max(0, Math.min(100, g.days / 280 * 100)) + '%';
  }
  edd.addEventListener('input', renderWeek);
  ref.addEventListener('input', renderWeek);
  $('hw-today').addEventListener('click', function () { ref.value = todayIso(); renderWeek(); });
  renderWeek();

  // 손으로 계산한 예시와 함수 결과 비교
  var EXAMPLES = [
    { edd: '2025-10-08', ref: '2025-03-12', lmp: '2025-01-01', w: 10, d: 0, how: 'LMP 2025.01.01, 1/1→3/12 = 31+28+11 = 70일' },
    { edd: '2025-10-08', ref: '2025-06-01', lmp: '2025-01-01', w: 21, d: 4, how: 'LMP 2025.01.01, 1/1→6/1 = 31+28+31+30+31 = 151일' },
    { edd: '2024-12-01', ref: '2024-06-15', lmp: '2024-02-25', w: 15, d: 6, how: 'LMP 2024.02.25(윤년), 2/25→3/1 = 5일, 3/1→6/1 = 92일, 6/1→6/15 = 14일, 합 111일' }
  ];
  var tbody = $('hw-examples');
  EXAMPLES.forEach(function (ex) {
    var g = gestation(ex.edd, ex.ref);
    var ok = g.lmp === ex.lmp && g.weeks === ex.w && g.rest === ex.d;
    var tr = document.createElement('tr');
    [fmtKo(ex.edd), fmtKo(ex.ref), ex.w + '주 ' + ex.d + '일 (' + ex.how + ')',
     g.weeks + '주 ' + g.rest + '일 ' + (ok ? '✓ 일치' : '✗ 다름')].forEach(function (t, i) {
      var td = document.createElement('td');
      td.textContent = t;
      if (i === 3) td.className = ok ? 'hw-ok' : 'hw-err';
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });

  /* =================== 3. 3D 카드 플립 =================== */
  var flip = $('hw-flip'), front = $('hw-front'), back = $('hw-back');
  flip.addEventListener('click', function () {
    var on = flip.getAttribute('aria-pressed') !== 'true';
    flip.setAttribute('aria-pressed', String(on));
    flip.classList.toggle('is-flipped', on);
    front.setAttribute('aria-hidden', String(on));
    back.setAttribute('aria-hidden', String(!on));
  });

  /* =================== 4. 진통 간격 차트 (샘플) =================== */
  var DATA = [
    ['01:05', 20, 35], ['01:25', 18, 40], ['01:43', 17, 38], ['02:00', 15, 42], ['02:15', 14, 45],
    ['02:29', 12, 45], ['02:41', 12, 48], ['02:53', 10, 50], ['03:03', 9, 50], ['03:12', 8, 55],
    ['03:20', 7, 55], ['03:27', 6, 58], ['03:33', 6, 60], ['03:39', 5, 60], ['03:44', 5, 62]
  ]; // [시각, 직전과의 간격(분), 지속(초)]
  var NS = 'http://www.w3.org/2000/svg';
  var chart = $('hw-chart'), scroller = $('hw-chart-scroll'), tip = $('hw-tip');
  var BW = 22, GAP = 18, PADL = 30, PADT = 14, H = 150, PLOT = 110, MAX = 20;
  var W = PADL + DATA.length * (BW + GAP) + 10;
  chart.setAttribute('width', W);
  chart.setAttribute('height', H);
  chart.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  function s(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    (parent || chart).appendChild(n);
    return n;
  }
  [0, 10, 20].forEach(function (v) {
    var y = PADT + PLOT - v / MAX * PLOT;
    s('line', { x1: PADL - 4, x2: W, y1: y, y2: y, class: 'hw-grid' });
    s('text', { x: PADL - 8, y: y + 4, 'text-anchor': 'end', class: 'hw-axis' }).textContent = v + '분';
  });
  // 간격 추세선(Path)
  var pts = DATA.map(function (d, i) {
    return [PADL + i * (BW + GAP) + BW / 2, PADT + PLOT - d[1] / MAX * PLOT];
  });
  s('path', { d: 'M' + pts.map(function (p) { return p[0] + ' ' + p[1]; }).join(' L'), class: 'hw-trend' });
  var bars = DATA.map(function (d, i) {
    var x = PADL + i * (BW + GAP), h = d[1] / MAX * PLOT;
    var g = s('g', { class: 'hw-bar', tabindex: '0', role: 'button', 'data-i': i,
      'aria-label': d[0] + ', 직전 진통과 간격 ' + d[1] + '분, 지속 ' + d[2] + '초' });
    s('rect', { x: x, y: PADT + PLOT - h, width: BW, height: h, rx: 4 }, g);
    s('text', { x: x + BW / 2, y: H - 8, 'text-anchor': 'middle', class: 'hw-axis' }, g).textContent = d[0];
    return g;
  });
  var current = -1;
  function showTip(i) {
    var d = DATA[i];
    current = i;
    bars.forEach(function (b, j) { b.classList.toggle('is-active', j === i); });
    tip.textContent = d[0] + ' · 간격 ' + d[1] + '분 · 지속 ' + d[2] + '초';
    tip.hidden = false;
    // 툴팁이 스크롤 영역의 보이는 범위 밖으로 잘리지 않게 좌우를 맞춘다
    var tw = tip.offsetWidth, lo = scroller.scrollLeft + 4, hi = scroller.scrollLeft + scroller.clientWidth - tw - 4;
    var left = Math.max(lo, Math.min(hi, pts[i][0] - tw / 2));
    tip.style.left = left + 'px';
    tip.style.top = Math.max(0, pts[i][1] - 40) + 'px';
  }
  function hideTip() { current = -1; tip.hidden = true; bars.forEach(function (b) { b.classList.remove('is-active'); }); }
  bars.forEach(function (b, i) {
    b.addEventListener('click', function () { if (current === i) hideTip(); else showTip(i); });
    b.addEventListener('focus', function () { showTip(i); });
    b.addEventListener('keydown', function (e) {
      var n = null;
      if (e.key === 'ArrowRight') n = Math.min(bars.length - 1, i + 1);
      else if (e.key === 'ArrowLeft') n = Math.max(0, i - 1);
      else if (e.key === 'Escape') { hideTip(); return; }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showTip(i); return; }
      if (n !== null) { e.preventDefault(); bars[n].focus(); }
    });
  });
  scroller.addEventListener('focusout', function (e) { if (!scroller.contains(e.relatedTarget)) hideTip(); });
  scroller.addEventListener('keydown', function (e) {
    if (e.target !== scroller) return;
    if (e.key === 'ArrowRight') { scroller.scrollLeft += 80; e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { scroller.scrollLeft -= 80; e.preventDefault(); }
  });
})();
