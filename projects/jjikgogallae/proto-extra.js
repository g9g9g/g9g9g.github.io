/* =====================================================================
 *  찍고갈래? 앱 프로토타입 동작 (공통 틀 assets/proto.js 위에 얹는다)
 *
 *  - 화면 이동은 원본 앱의 내비게이션 구성을 따른다
 *      하단 탭: 찰칵(홈 → 안내사항) · 내 프레임 · 갤러리
 *      탭바를 덮는 흐름: 레이아웃 선택 → 촬영 → 사진 선택 → 결과(프레임 고르기·인쇄·저장·QR)
 *                        앨범에서 선택: 레이아웃 선택 → 앨범 사진 고르기 → 결과
 *      프레임 만들기(내 프레임의 + 카드), 로그인(모달)
 *  - 모든 데이터는 이 페이지 안의 샘플이다. 서버·기기와 통신하지 않는다
 *  - 시트 그리기(renderStrip)는 편집 캔버스·썸네일·결과물이 함께 쓴다
 * ===================================================================== */
(function () {
  'use strict';

  var root = document.getElementById('jgp');
  if (!root || !window.Proto) return;
  var app = window.Proto.get(root);
  if (!app) return;

  function $(id) { return document.getElementById(id); }
  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function icon(id, viewBox) {
    var s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', viewBox || '0 0 100 100');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('focusable', 'false');
    var u = document.createElementNS(SVGNS, 'use');
    u.setAttribute('href', '#' + id);
    s.appendChild(u);
    return s;
  }

  /* ---------- 상수 (원본 앱 값) ---------- */
  var CUT_COUNT = { portrait: 4, landscape: 3 };
  var SHOT_COUNT = 8;
  var TIMER = 6;
  var NAME_MAX = 8;
  var PALETTE = ['#FFFFFF', '#F5F1EA', '#E8E2D6', '#C9C2B4', '#6B675F', '#1C1B19', '#FBD8D4', '#FCE3C0', '#FFF3B0',
    '#D7ECD9', '#CFE3F2', '#E3D9F2', '#E8543E', '#E8A33D', '#3F7D5C', '#2F6FA6', '#6B4EA0', '#B23A6E'];
  var STICKERS = [
    { id: 'logo', name: '찍고갈래 로고', box: '0 0 120 100' },
    { id: 'heart', name: '하트' }, { id: 'star', name: '별' }, { id: 'sparkle', name: '반짝임' },
    { id: 'flower', name: '꽃' }, { id: 'note', name: '음표' }, { id: 'crown', name: '왕관' }, { id: 'speech', name: '말풍선' }
  ];
  var WEIGHTS = [{ w: 400, label: '보통' }, { w: 500, label: '중간' }, { w: 600, label: '두껍게' }, { w: 700, label: '아주 두껍게' }];
  // 시트 기하: 폭을 1 로 본 비율 (원본 stripLayout 과 같은 값)
  var PAD = 8 / 118, GAP = 3 / 118, ASPECT = 214 / 118;
  var SLOT_ASPECT = { portrait: 0.66, landscape: 2.25 };

  function slotRects(layout) {
    var content = 1 - PAD * 2;
    var cols = layout === 'portrait' ? 2 : 1;
    var n = CUT_COUNT[layout];
    var w = cols === 2 ? (content - GAP) / 2 : content;
    var hh = w / SLOT_ASPECT[layout];
    var out = [];
    for (var i = 0; i < n; i++) {
      var c = i % cols, r = Math.floor(i / cols);
      out.push({ x: PAD + c * (w + GAP), y: PAD + r * (hh + GAP), w: w, h: hh });
    }
    return out; // x, w 는 폭 기준 / y, h 도 폭 기준(높이로 나눠 % 로 바꾼다)
  }

  /* ---------- 샘플 데이터 ---------- */
  var uid = 0;
  function nid(p) { return p + (++uid); }
  function basicFrame(layout) {
    return {
      id: 'basic-' + layout, basic: true, layout: layout,
      name: layout === 'portrait' ? '베이직 세로형' : '베이직 가로형',
      design: { bg: '#FFFFFF', texts: [], stickers: [{ id: nid('s'), kind: 'logo', x: 0.5, y: 0.9, w: 0.3 }] }
    };
  }
  var state = {
    loggedIn: false,
    source: 'camera',
    layout: 'portrait',
    shots: [],        // 찍은 사진 (샘플 색 번호)
    selection: [],    // 고른 사진 (shots/album 의 번호)
    album: [0, 3, 5, 7, 1, 9, 2, 10, 4, 6, 8, 11],
    frameId: null,
    saved: false,
    framesMine: [
      { id: 'f-spring', layout: 'portrait', name: '봄소풍', design: { bg: '#FBD8D4',
        texts: [{ id: nid('t'), content: '봄소풍', x: 0.5, y: 0.86, size: 120, weight: 700, color: '#B23A6E' }],
        stickers: [{ id: nid('s'), kind: 'flower', x: 0.15, y: 0.93, w: 0.18 }, { id: nid('s'), kind: 'flower', x: 0.86, y: 0.8, w: 0.14 }] } },
      { id: 'f-birthday', layout: 'landscape', name: '생일 파티', design: { bg: '#1C1B19',
        texts: [{ id: nid('t'), content: 'HAPPY DAY', x: 0.5, y: 0.82, size: 104, weight: 700, color: '#FFF3B0' }],
        stickers: [{ id: nid('s'), kind: 'crown', x: 0.5, y: 0.93, w: 0.16 }, { id: nid('s'), kind: 'sparkle', x: 0.12, y: 0.92, w: 0.12 }] } },
      { id: 'f-club', layout: 'portrait', name: '밴드 연습', design: { bg: '#CFE3F2',
        texts: [{ id: nid('t'), content: '합주 끝!', x: 0.42, y: 0.87, size: 100, weight: 600, color: '#2F6FA6' }],
        stickers: [{ id: nid('s'), kind: 'note', x: 0.84, y: 0.87, w: 0.18 }] } }
    ],
    gallery: [
      { id: 'g1', ym: '2026-12', layout: 'portrait', photos: [0, 2, 4, 6], frame: 'f-spring' },
      { id: 'g2', ym: '2026-12', layout: 'landscape', photos: [1, 3, 5], frame: 'f-birthday' },
      { id: 'g3', ym: '2026-11', layout: 'portrait', photos: [7, 8, 9, 10], frame: 'basic-portrait' },
      { id: 'g4', ym: '2026-11', layout: 'portrait', photos: [11, 5, 3, 1], frame: 'f-club' },
      { id: 'g5', ym: '2026-11', layout: 'landscape', photos: [2, 6, 9], frame: 'basic-landscape' }
    ]
  };
  var BASIC = { portrait: basicFrame('portrait'), landscape: basicFrame('landscape') };
  function findFrame(id) {
    if (id === BASIC.portrait.id) return BASIC.portrait;
    if (id === BASIC.landscape.id) return BASIC.landscape;
    for (var i = 0; i < state.framesMine.length; i++) if (state.framesMine[i].id === id) return state.framesMine[i];
    return null;
  }

  /* ---------- 시트 그리기 (편집 캔버스·썸네일·결과물 공용) ---------- */
  function photoEl(n) { var p = h('span', 'jgp-photo p' + (n % 12)); p.setAttribute('aria-hidden', 'true'); return p; }
  function renderStrip(host, opts) {
    var layout = opts.layout;
    var design = opts.design || { bg: '#FFFFFF', texts: [], stickers: [] };
    host.textContent = '';
    var strip = h('div', 'jgp-strip' + (opts.bordered ? ' is-bordered' : ''));
    strip.style.background = design.bg;
    if (!opts.interactive) strip.setAttribute('aria-hidden', 'true');
    var photos = opts.photos || [];
    slotRects(layout).forEach(function (r, i) {
      var s = h('span', 'jgp-slot');
      s.style.left = (r.x * 100) + '%';
      s.style.width = (r.w * 100) + '%';
      s.style.top = (r.y / ASPECT * 100) + '%';
      s.style.height = (r.h / ASPECT * 100) + '%';
      if (photos[i] != null) s.appendChild(photoEl(photos[i]));
      strip.appendChild(s);
    });
    var tag = opts.interactive ? 'button' : 'span';
    design.stickers.forEach(function (st) {
      var def = STICKERS.filter(function (d) { return d.id === st.kind; })[0] || STICKERS[0];
      var e = h(tag, 'jgp-el jgp-el-sticker');
      e.style.left = (st.x * 100) + '%';
      e.style.top = (st.y * 100) + '%';
      e.style.width = (st.w * 100) + '%';
      e.appendChild(icon('jgs-' + def.id, def.box));
      if (opts.interactive) decorate(e, st, 'sticker', def.name);
      strip.appendChild(e);
    });
    design.texts.forEach(function (t) {
      var e = h(tag, 'jgp-el jgp-el-text', t.content || ' ');
      e.style.left = (t.x * 100) + '%';
      e.style.top = (t.y * 100) + '%';
      e.style.fontSize = (t.size / 12) + 'cqw'; // 글자 크기는 인쇄 폭 1200 기준 값을 시트 폭 비율로
      e.style.fontWeight = t.weight;
      e.style.color = t.color;
      if (opts.interactive) decorate(e, t, 'text', '텍스트 "' + (t.content || '') + '"');
      strip.appendChild(e);
    });
    host.appendChild(strip);
    return strip;
  }

  /* ---------- 로그인 게이트 ---------- */
  var pendingNext = null;
  function goGated(target, asTab) {
    if (state.loggedIn) {
      if (asTab) app.go(target, { reset: true }); else app.go(target);
      return;
    }
    pendingNext = { target: target, tab: !!asTab };
    app.go('login');
  }
  root.addEventListener('click', function (e) {
    var src = e.target.closest('[data-jg-source]');
    if (src && root.contains(src)) state.source = src.getAttribute('data-jg-source');
    var gt = e.target.closest('[data-jg-gate-tab]');
    if (gt && root.contains(gt) && !state.loggedIn && app.current() !== gt.getAttribute('data-tab')) {
      e.stopPropagation();
      goGated(gt.getAttribute('data-jg-gate-tab'), true);
      return;
    }
    var g = e.target.closest('[data-jg-gate]');
    if (g && root.contains(g)) { goGated(g.getAttribute('data-jg-gate'), false); }
  }, true);

  var consent = $('jgp-consent');
  var loginBtns = root.querySelectorAll('[data-jg-login]');
  function syncConsent() { Array.prototype.forEach.call(loginBtns, function (b) { b.disabled = !consent.checked; }); }
  consent.addEventListener('change', syncConsent);
  Array.prototype.forEach.call(loginBtns, function (b) {
    var label = b.textContent;
    b.addEventListener('click', function () {
      if (!consent.checked) return;
      b.textContent = '연결 중…';
      Array.prototype.forEach.call(loginBtns, function (x) { x.disabled = true; });
      setTimeout(function () {
        b.textContent = label;
        syncConsent();
        state.loggedIn = true;
        renderAccount();
        var next = pendingNext || { target: 'home', tab: true };
        pendingNext = null;
        if (next.tab) app.go(next.target, { reset: true });
        else app.go(next.target, { replace: true });
      }, 600);
    });
  });
  app.onEnter('login', function () { consent.checked = false; syncConsent(); });

  // 설정 · 계정
  function renderAccount() {
    var box = $('jgp-account-rows');
    box.textContent = '';
    if (state.loggedIn) {
      var out = h('button', 'jgp-dlg-row', '로그아웃'); out.type = 'button';
      out.addEventListener('click', function () { signOut(false); });
      var del = h('button', 'jgp-dlg-row is-danger', '회원 탈퇴'); del.type = 'button';
      del.setAttribute('data-dialog-open', 'jgp-withdraw');
      box.appendChild(out); box.appendChild(del);
    } else {
      var inn = h('button', 'jgp-dlg-row', '로그인'); inn.type = 'button';
      inn.addEventListener('click', function () { app.close(); pendingNext = { target: 'home', tab: true }; app.go('login'); });
      box.appendChild(inn);
    }
  }
  function signOut(toLogin) {
    state.loggedIn = false;
    renderAccount();
    app.close();
    app.go('home', { reset: true });
    if (toLogin) { pendingNext = { target: toLogin, tab: true }; app.go('login'); }
  }
  $('jgp-withdraw-ok').addEventListener('click', function () {
    state.framesMine = [];
    signOut(false);
    app.toast('탈퇴가 완료되었습니다.');
  });
  $('jgp-signout').addEventListener('click', function () { signOut('gallery'); });
  renderAccount();

  /* ---------- 레이아웃 선택 ---------- */
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-jg-layout]');
    if (!b || !root.contains(b)) return;
    state.layout = b.getAttribute('data-jg-layout');
    state.selection = [];
    state.shots = [];
    state.frameId = null;
    state.saved = false;
    app.go(state.source === 'album' ? 'album' : 'capture');
  });

  /* ---------- 촬영 ---------- */
  var timer = null, remaining = TIMER;
  var pick = $('jgp-cam-pick'), rotate = $('jgp-rotate'), shootUi = $('jgp-shoot-ui');
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function updateShootUi() {
    $('jgp-countdown').textContent = remaining;
    $('jgp-progress').textContent = Math.min(state.shots.length + 1, SHOT_COUNT) + '/' + SHOT_COUNT;
  }
  function startCountdown() {
    stopTimer();
    remaining = TIMER;
    updateShootUi();
    timer = setInterval(function () {
      remaining -= 1;
      if (remaining <= 0) { shoot(); return; }
      updateShootUi();
    }, 1000);
  }
  function shoot() {
    if (app.current() !== 'capture' || state.shots.length >= SHOT_COUNT) return;
    stopTimer();
    state.shots.push((state.shots.length * 5 + 3) % 12);
    var flash = root.querySelector('.jgp-flash');
    flash.classList.add('is-on');
    setTimeout(function () { flash.classList.remove('is-on'); }, 60);
    if (state.shots.length >= SHOT_COUNT) {
      setTimeout(function () { if (app.current() === 'capture') app.go('photo', { replace: true }); }, 350);
      return;
    }
    startCountdown();
  }
  app.onEnter('capture', function () {
    stopTimer();
    state.shots = [];
    state.selection = [];
    root.classList.toggle('jgp-landscape-shoot', state.layout === 'landscape');
    pick.hidden = false; rotate.hidden = true; shootUi.hidden = true;
  });
  root.addEventListener('click', function (e) {
    var cam = e.target.closest('[data-jg-cam]');
    if (!cam || !root.contains(cam)) return;
    pick.hidden = true;
    if (state.layout === 'landscape') { rotate.hidden = false; rotate.focus(); return; }
    shootUi.hidden = false; startCountdown(); $('jgp-shutter').focus();
  });
  rotate.addEventListener('click', function () { rotate.hidden = true; shootUi.hidden = false; startCountdown(); $('jgp-shutter').focus(); });
  $('jgp-shutter').addEventListener('click', shoot);
  root.addEventListener('proto:change', function (e) { if (e.detail.id !== 'capture') stopTimer(); });

  /* ---------- 나가기 확인 ---------- */
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-jg-leave]');
    if (!b || !root.contains(b)) return;
    var kind = b.getAttribute('data-jg-leave');
    if (kind === 'result' && state.saved) { app.go('home', { reset: true }); return; }
    $('jgp-leave-body').textContent = kind === 'result'
      ? '저장하지 않은 네컷이 사라지고 처음 화면으로 돌아갑니다.'
      : '지금까지 찍은 사진이 사라지고 처음 화면으로 돌아갑니다.';
    app.openDialog('jgp-leave', b);
  });

  /* ---------- 사진 고르기 (촬영본 / 앨범) ---------- */
  function ensureShots() {
    if (state.shots.length < SHOT_COUNT) {
      state.shots = [];
      for (var i = 0; i < SHOT_COUNT; i++) state.shots.push((i * 5 + 3) % 12);
    }
  }
  function renderPicker(listEl, pool, labelFn, onChange) {
    listEl.textContent = '';
    var need = CUT_COUNT[state.layout];
    pool.forEach(function (n, i) {
      var li = h('li');
      var b = h('button', 'jgp-shot');
      b.type = 'button';
      var order = state.selection.indexOf(i);
      b.setAttribute('aria-pressed', order >= 0 ? 'true' : 'false');
      b.setAttribute('aria-label', labelFn(i, order >= 0 ? order + 1 : null));
      b.appendChild(photoEl(n));
      if (order >= 0) b.appendChild(h('span', 'jgp-order', String(order + 1)));
      b.addEventListener('click', function () {
        var at = state.selection.indexOf(i);
        if (at >= 0) state.selection.splice(at, 1);
        else if (state.selection.length < need) state.selection.push(i);
        else { app.toast(need + '장까지 고를 수 있어요'); return; }
        onChange();
        var again = listEl.querySelectorAll('.jgp-shot')[i];
        if (again) again.focus();
      });
      li.appendChild(b);
      listEl.appendChild(li);
    });
  }
  function selectedPhotos() {
    var pool = state.source === 'album' ? state.album : state.shots;
    return state.selection.map(function (i) { return pool[i]; });
  }
  function renderPhotoSelect() {
    ensureShots();
    var need = CUT_COUNT[state.layout];
    $('jgp-shots').classList.toggle('is-landscape', state.layout === 'landscape');
    renderStrip($('jgp-photo-strip'), { layout: state.layout, photos: selectedPhotos(), bordered: true });
    $('jgp-photo-count').textContent = '사진 선택 (' + state.selection.length + '/' + need + ')';
    $('jgp-photo-next').disabled = state.selection.length !== need;
    renderPicker($('jgp-shots'), state.shots, function (i, order) {
      return order === null ? '촬영본 ' + (i + 1) : '촬영본 ' + (i + 1) + ', ' + order + '번으로 선택됨';
    }, renderPhotoSelect);
  }
  app.onEnter('photo', function () { state.source = 'camera'; if (state.selection.length > CUT_COUNT[state.layout]) state.selection = []; renderPhotoSelect(); });

  function renderAlbum() {
    var need = CUT_COUNT[state.layout];
    $('jgp-album-count').textContent = state.selection.length + '/' + need + '장 선택';
    $('jgp-album-next').disabled = state.selection.length !== need;
    renderPicker($('jgp-album-grid'), state.album, function (i, order) {
      return order === null ? '앨범 사진' : '앨범 사진, ' + order + '번으로 선택됨';
    }, renderAlbum);
  }
  app.onEnter('album', function () { state.source = 'album'; if (state.selection.length > CUT_COUNT[state.layout]) state.selection = []; renderAlbum(); });

  /* ---------- 결과: 프레임 고르기·인쇄·저장·QR ---------- */
  function currentFrame() { return findFrame(state.frameId) || BASIC[state.layout]; }
  function resultPhotos() {
    var need = CUT_COUNT[state.layout];
    var ph = selectedPhotos();
    if (ph.length !== need) { // 화면 목록에서 바로 들어온 경우 샘플 사진으로 채운다
      ph = []; for (var i = 0; i < need; i++) ph.push((i * 3 + 1) % 12);
    }
    return ph;
  }
  function framesFor(layout) {
    return [BASIC[layout]].concat(state.framesMine.filter(function (f) { return f.layout === layout; }));
  }
  var saveBtn = $('jgp-save');
  function setSaveButton() {
    saveBtn.textContent = '';
    saveBtn.appendChild(icon(state.saved ? 'jgi-share' : 'jgi-save', '0 0 24 24'));
    saveBtn.appendChild(h('span', null, state.saved ? '공유하기' : '저장'));
  }
  function renderResult() {
    var f = currentFrame();
    renderStrip($('jgp-result-strip'), { layout: state.layout, photos: resultPhotos(), design: f.design });
    var list = $('jgp-frame-list');
    list.textContent = '';
    framesFor(state.layout).forEach(function (fr) {
      var li = h('li');
      var b = h('button', 'jgp-frame-card');
      b.type = 'button';
      b.setAttribute('aria-pressed', fr.id === f.id ? 'true' : 'false');
      b.setAttribute('aria-label', fr.name + ' 프레임 적용');
      var host = h('span', 'jgp-strip-host');
      renderStrip(host, { layout: fr.layout, design: fr.design });
      b.appendChild(host);
      var nm = h('span', 'jgp-frame-name', fr.name); nm.setAttribute('aria-hidden', 'true');
      b.appendChild(nm);
      b.addEventListener('click', function () {
        if (state.frameId === fr.id) return;
        var wasSaved = state.saved;
        state.frameId = fr.id;
        state.saved = false;
        renderResult();
        $('jgp-save-note').textContent = wasSaved ? '프레임을 바꿨어요. 이 사진도 남기려면 다시 저장해주세요' : '';
        var again = list.querySelector('[aria-pressed="true"]');
        if (again) again.focus();
      });
      li.appendChild(b);
      list.appendChild(li);
    });
    setSaveButton();
  }
  app.onEnter('result', function () {
    if (!findFrame(state.frameId) || currentFrame().layout !== state.layout) state.frameId = BASIC[state.layout].id;
    $('jgp-save-note').textContent = state.saved ? '사진 앱 > 찍고갈래 앨범에 저장했어요' : '';
    renderResult();
  });
  root.addEventListener('click', function (e) {
    if (!e.target.closest('[data-dialog-open="jgp-result-zoom"]')) return;
    renderStrip($('jgp-zoom-strip'), { layout: state.layout, photos: resultPhotos(), design: currentFrame().design });
  }, true);
  $('jgp-print').addEventListener('click', function () {
    var b = this;
    b.disabled = true; b.querySelector('span').textContent = '인쇄 중';
    setTimeout(function () {
      b.disabled = false; b.querySelector('span').textContent = '인쇄';
      app.toast('기기의 인쇄 화면이 열리는 자리예요 (프로토타입)');
    }, 700);
  });
  saveBtn.addEventListener('click', function () {
    if (state.saved) { app.toast('공유할 앱을 고르는 화면이 열리는 자리예요 (프로토타입)'); return; }
    saveBtn.disabled = true;
    saveBtn.querySelector('span').textContent = '저장 중';
    setTimeout(function () {
      saveBtn.disabled = false;
      state.saved = true;
      var d = new Date();
      var ym = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2);
      state.gallery.unshift({ id: nid('g'), ym: ym, layout: state.layout, photos: resultPhotos(), frame: currentFrame().id });
      setSaveButton();
      $('jgp-save-note').textContent = '사진 앱 > 찍고갈래 앨범에 저장했어요';
    }, 600);
  });
  function qrSvg() {
    var N = 25, cells = [], seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function finder(x0, y0) { for (var y = 0; y < 7; y++) for (var x = 0; x < 7; x++) { var edge = x === 0 || y === 0 || x === 6 || y === 6; var core = x >= 2 && x <= 4 && y >= 2 && y <= 4; if (edge || core) cells.push([x0 + x, y0 + y]); } }
    finder(0, 0); finder(N - 7, 0); finder(0, N - 7);
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var inF = (x < 8 && y < 8) || (x > N - 9 && y < 8) || (x < 8 && y > N - 9);
      if (!inF && rnd() > 0.52) cells.push([x, y]);
    }
    var d = cells.map(function (c) { return 'M' + c[0] + ' ' + c[1] + 'h1v1h-1z'; }).join('');
    return '<svg viewBox="0 0 ' + N + ' ' + N + '" aria-hidden="true" shape-rendering="crispEdges"><path d="' + d + '" fill="#111"/></svg>';
  }
  $('jgp-qr-img').innerHTML = qrSvg();
  $('jgp-qr').addEventListener('click', function () {
    var b = this;
    b.disabled = true; b.querySelector('span').textContent = 'QR 생성 중';
    setTimeout(function () {
      b.disabled = false; b.querySelector('span').textContent = 'QR';
      $('jgp-qr-extra').textContent = state.source === 'album' ? '' : '3일 동안 받을 수 있어요. 그 뒤에는 링크가 만료돼요';
      app.openDialog('jgp-qr', b);
    }, 700);
  });

  /* ---------- 내 프레임 ---------- */
  var zoomed = null;
  function renderMyFrames() {
    var grid = $('jgp-mf-grid');
    grid.textContent = '';
    var li = h('li');
    var add = h('button', 'jgp-mf-card jgp-mf-add');
    add.type = 'button';
    add.setAttribute('aria-label', '새 프레임 만들기');
    var t = h('span', 'jgp-mf-thumb'); t.appendChild(h('span', 'jgp-plus', '+'));
    t.firstChild.setAttribute('aria-hidden', 'true');
    add.appendChild(t);
    var nm = h('span', 'jgp-mf-name', '새 프레임'); nm.setAttribute('aria-hidden', 'true');
    add.appendChild(nm);
    add.addEventListener('click', function () { goGated('builder', false); });
    li.appendChild(add); grid.appendChild(li);
    state.framesMine.forEach(function (f) {
      var li2 = h('li');
      var b = h('button', 'jgp-mf-card');
      b.type = 'button';
      b.setAttribute('aria-label', f.name + ', 크게 보기');
      var th = h('span', 'jgp-mf-thumb jgp-strip-host');
      renderStrip(th, { layout: f.layout, design: f.design });
      b.appendChild(th);
      var n2 = h('span', 'jgp-mf-name', f.name); n2.setAttribute('aria-hidden', 'true');
      b.appendChild(n2);
      b.addEventListener('click', function () {
        zoomed = f;
        renderStrip($('jgp-mf-zoom-strip'), { layout: f.layout, design: f.design });
        $('jgp-mf-zoom-name').textContent = f.name;
        app.openDialog('jgp-mf-zoom', b);
      });
      li2.appendChild(b); grid.appendChild(li2);
    });
  }
  app.onEnter('myframes', renderMyFrames);
  $('jgp-mf-delete').addEventListener('click', function () {
    if (!zoomed) return;
    $('jgp-mf-confirm-body').textContent = '"' + zoomed.name + '"을(를) 삭제하면 되돌릴 수 없어요.';
    app.openDialog('jgp-mf-confirm');
  });
  $('jgp-mf-confirm-ok').addEventListener('click', function () {
    if (zoomed) state.framesMine = state.framesMine.filter(function (f) { return f !== zoomed; });
    zoomed = null;
    app.close();
    renderMyFrames();
    var first = $('jgp-mf-grid').querySelector('button');
    if (first) first.focus();
  });

  /* ---------- 갤러리 ---------- */
  var galZoom = null;
  function renderGallery() {
    var body = $('jgp-gallery-body');
    body.textContent = '';
    if (!state.gallery.length) {
      body.appendChild(h('p', 'jgp-empty', '아직 저장한 네컷이 없어요'));
      body.appendChild(h('p', 'proto-muted', '촬영을 마치고 저장하면 여기에 모여요')).style.textAlign = 'center';
      return;
    }
    var groups = {}, order = [];
    state.gallery.forEach(function (g) { if (!groups[g.ym]) { groups[g.ym] = []; order.push(g.ym); } groups[g.ym].push(g); });
    order.sort().reverse();
    order.forEach(function (ym) {
      var p = ym.split('-');
      body.appendChild(h('h4', 'jgp-month', p[0] + '년 ' + Number(p[1]) + '월'));
      var ul = h('ul', 'jgp-gal-grid');
      groups[ym].forEach(function (g) {
        var li = h('li');
        var b = h('button', 'jgp-mf-card');
        b.type = 'button';
        b.setAttribute('aria-label', '네컷 크게 보기');
        var th = h('span', 'jgp-strip-host');
        var fr = findFrame(g.frame) || BASIC[g.layout];
        renderStrip(th, { layout: g.layout, photos: g.photos, design: fr.design, bordered: true });
        b.appendChild(th);
        b.addEventListener('click', function () {
          galZoom = g;
          renderStrip($('jgp-gal-zoom-strip'), { layout: g.layout, photos: g.photos, design: fr.design });
          app.openDialog('jgp-gal-zoom', b);
        });
        li.appendChild(b); ul.appendChild(li);
      });
      body.appendChild(ul);
    });
  }
  app.onEnter('gallery', renderGallery);
  $('jgp-gal-delete').addEventListener('click', function () { app.openDialog('jgp-gal-confirm'); });
  $('jgp-gal-confirm-ok').addEventListener('click', function () {
    if (galZoom) state.gallery = state.gallery.filter(function (g) { return g !== galZoom; });
    galZoom = null;
    app.close();
    renderGallery();
  });

  /* ---------- 프레임 만들기 ---------- */
  var ed = null; // { layout, design, sel: {type, id} | null, colorTarget: 'bg'|'text' }
  var canvasHost = $('jgp-canvas'), canvasArea = $('jgp-canvas-area');
  var colorPanel = $('jgp-color-panel');
  function newDesign() {
    return { bg: '#FFFFFF', texts: [], stickers: [{ id: nid('s'), kind: 'logo', x: 0.5, y: 0.9, w: 0.3 }] };
  }
  function selected() {
    if (!ed || !ed.sel) return null;
    var arr = ed.sel.type === 'text' ? ed.design.texts : ed.design.stickers;
    for (var i = 0; i < arr.length; i++) if (arr[i].id === ed.sel.id) return arr[i];
    return null;
  }
  function decorate(e, item, type, label) {
    e.type = 'button';
    e.setAttribute('aria-label', label + (ed && ed.sel && ed.sel.id === item.id ? ', 선택됨' : ''));
    if (ed && ed.sel && ed.sel.id === item.id) e.classList.add('is-selected');
    e.dataset.id = item.id;
    e.dataset.type = type;
  }
  function sizeCanvas() {
    if (!ed) return;
    var cs = getComputedStyle(canvasArea);
    var aw = canvasArea.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var ah = canvasArea.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    var w = Math.max(40, Math.min(aw, ah / ASPECT));
    canvasHost.style.width = w + 'px';
  }
  function renderCanvas(focusSelected) {
    renderStrip(canvasHost, { layout: ed.layout, design: ed.design, interactive: true });
    sizeCanvas();
    $('jgp-bg-dot').style.background = ed.design.bg;
    var s = selected();
    $('jgp-toolbar').hidden = !!s;
    $('jgp-text-bar').hidden = !(s && ed.sel.type === 'text');
    $('jgp-sticker-bar').hidden = !(s && ed.sel.type === 'sticker');
    if (s && ed.sel.type === 'text') {
      var inp = $('jgp-text-input');
      if (document.activeElement !== inp) inp.value = s.content;
      Array.prototype.forEach.call($('jgp-weights').children, function (b) { b.setAttribute('aria-pressed', Number(b.dataset.w) === s.weight ? 'true' : 'false'); });
      Array.prototype.forEach.call($('jgp-text-swatches').querySelectorAll('[data-hex]'), function (b) { b.setAttribute('aria-pressed', b.dataset.hex === s.color ? 'true' : 'false'); });
    }
    if (focusSelected && s) {
      var el = canvasHost.querySelector('[data-id="' + s.id + '"]');
      if (el) el.focus();
    }
  }
  if (window.ResizeObserver) new ResizeObserver(sizeCanvas).observe(canvasArea);

  app.onEnter('builder', function (el, detail) {
    if (detail && detail.direction === 'back' && ed) { renderCanvas(); return; }
    ed = { layout: 'portrait', design: newDesign(), sel: null, colorTarget: 'bg' };
    colorPanel.hidden = true;
    syncOrient();
    renderCanvas();
  });
  function syncOrient() {
    Array.prototype.forEach.call(root.querySelectorAll('[data-jg-orient]'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-jg-orient') === ed.layout ? 'true' : 'false');
    });
  }
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-jg-orient]');
    if (!b || !ed) return;
    ed.layout = b.getAttribute('data-jg-orient');
    syncOrient();
    renderCanvas();
  });

  // 요소 선택·끌기·키보드 이동
  var drag = null;
  canvasHost.addEventListener('pointerdown', function (e) {
    var el = e.target.closest('.jgp-el');
    if (!el) return;
    e.preventDefault();
    ed.sel = { type: el.dataset.type, id: el.dataset.id };
    var strip = canvasHost.querySelector('.jgp-strip');
    drag = { id: el.dataset.id, rect: strip.getBoundingClientRect(), moved: false, pid: e.pointerId };
    renderCanvas(true);
    var fresh = canvasHost.querySelector('[data-id="' + drag.id + '"]');
    if (fresh && fresh.setPointerCapture) { try { fresh.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ } }
  });
  canvasHost.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var s = selected(); if (!s) return;
    s.x = Math.min(1, Math.max(0, (e.clientX - drag.rect.left) / drag.rect.width));
    s.y = Math.min(1, Math.max(0, (e.clientY - drag.rect.top) / drag.rect.height));
    var el = canvasHost.querySelector('[data-id="' + drag.id + '"]');
    if (el) { el.style.left = (s.x * 100) + '%'; el.style.top = (s.y * 100) + '%'; }
    drag.moved = true;
  });
  function endDrag() { drag = null; }
  canvasHost.addEventListener('pointerup', endDrag);
  canvasHost.addEventListener('pointercancel', endDrag);
  canvasHost.addEventListener('click', function (e) {
    var el = e.target.closest('.jgp-el');
    if (el) { // 키보드 Enter/Space 로 고를 때
      if (!ed.sel || ed.sel.id !== el.dataset.id) { ed.sel = { type: el.dataset.type, id: el.dataset.id }; renderCanvas(true); }
      return;
    }
    if (ed.sel) { ed.sel = null; renderCanvas(); }
  });
  canvasHost.addEventListener('keydown', function (e) {
    var s = selected();
    if (!s || !e.target.closest('.jgp-el')) return;
    var step = e.shiftKey ? 0.05 : 0.01;
    var map = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (map[e.key]) {
      e.preventDefault();
      s.x = Math.min(1, Math.max(0, s.x + map[e.key][0]));
      s.y = Math.min(1, Math.max(0, s.y + map[e.key][1]));
      renderCanvas(true);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault(); removeSelected();
    } else if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation(); ed.sel = null; renderCanvas(); canvasHost.focus();
    }
  });
  canvasHost.tabIndex = -1;
  function removeSelected() {
    if (!ed.sel) return;
    var key = ed.sel.type === 'text' ? 'texts' : 'stickers';
    var id = ed.sel.id;
    ed.design[key] = ed.design[key].filter(function (x) { return x.id !== id; });
    ed.sel = null;
    renderCanvas();
    $('jgp-add-text').focus();
  }
  root.addEventListener('click', function (e) {
    if (!ed) return;
    if (e.target.closest('[data-jg-del]')) removeSelected();
    else if (e.target.closest('[data-jg-done]')) { ed.sel = null; renderCanvas(); $('jgp-add-text').focus(); }
    else {
      var sz = e.target.closest('[data-jg-size]');
      if (!sz) return;
      var s = selected(); if (!s) return;
      var d = Number(sz.getAttribute('data-jg-size'));
      if (ed.sel.type === 'text') s.size = Math.min(240, Math.max(32, s.size + d * 12));
      else s.w = Math.min(0.9, Math.max(0.08, s.w + d * 0.04));
      renderCanvas();
    }
  });
  $('jgp-add-text').addEventListener('click', function () {
    var t = { id: nid('t'), content: '텍스트', x: 0.5, y: 0.8, size: 64, weight: 400, color: '#1C1B19' };
    ed.design.texts.push(t);
    ed.sel = { type: 'text', id: t.id };
    renderCanvas();
    $('jgp-text-input').focus();
    $('jgp-text-input').select();
  });
  $('jgp-text-input').addEventListener('input', function () {
    var s = selected(); if (!s) return;
    s.content = this.value;
    renderCanvas();
  });
  WEIGHTS.forEach(function (wt) {
    var b = h('button', 'jgp-weight', '가');
    b.type = 'button';
    b.dataset.w = wt.w;
    b.style.fontWeight = wt.w;
    b.setAttribute('aria-label', wt.label);
    b.addEventListener('click', function () { var s = selected(); if (s) { s.weight = wt.w; renderCanvas(); } });
    $('jgp-weights').appendChild(b);
  });
  ['#1C1B19', '#FFFFFF', '#E8543E', '#E8A33D', '#3F7D5C', '#2F6FA6', '#6B4EA0', '#B23A6E'].forEach(function (hex) {
    var b = h('button', 'jgp-swatch');
    b.type = 'button';
    b.dataset.hex = hex;
    b.style.background = hex;
    b.setAttribute('aria-label', '글자색 ' + hex);
    b.addEventListener('click', function () { var s = selected(); if (s) { s.color = hex; renderCanvas(); } });
    $('jgp-text-swatches').appendChild(b);
  });
  var more = h('button', 'jgp-swatch jgp-swatch-more');
  more.type = 'button';
  more.setAttribute('aria-label', '색상 직접 선택');
  more.addEventListener('click', function () { openColor('text', more); });
  $('jgp-text-swatches').appendChild(more);

  // 스티커 시트
  STICKERS.forEach(function (st) {
    var b = h('button', 'jgp-sticker-btn');
    b.type = 'button';
    b.setAttribute('aria-label', st.name);
    b.appendChild(icon('jgs-' + st.id, st.box));
    b.addEventListener('click', function () {
      var item = { id: nid('s'), kind: st.id, x: 0.5, y: 0.45, w: st.id === 'logo' ? 0.3 : 0.22 };
      ed.design.stickers.push(item);
      ed.sel = { type: 'sticker', id: item.id };
      app.close();
      renderCanvas(true);
    });
    $('jgp-sticker-grid').appendChild(b);
  });

  // 색 고르기 패널: 화면 아래 1/3 정도를 차지하고, 캔버스는 남은 높이에 맞춰 줄어든다
  function hexOf(r, g, b) { return '#' + [r, g, b].map(function (v) { return ('0' + Number(v).toString(16)).slice(-2); }).join('').toUpperCase(); }
  function currentColor() { var s = selected(); return ed.colorTarget === 'text' && s ? s.color : ed.design.bg; }
  function applyColor(hex) {
    if (ed.colorTarget === 'text') { var s = selected(); if (s) s.color = hex; }
    else ed.design.bg = hex;
    syncColorPanel();
    renderCanvas();
  }
  function syncColorPanel() {
    var hex = currentColor();
    var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    $('jgp-r').value = r; $('jgp-g').value = g; $('jgp-b').value = b;
    $('jgp-r-out').textContent = r; $('jgp-g-out').textContent = g; $('jgp-b-out').textContent = b;
    if (document.activeElement !== $('jgp-hex')) $('jgp-hex').value = hex;
    Array.prototype.forEach.call($('jgp-palette').children, function (sw) { sw.setAttribute('aria-pressed', sw.dataset.hex === hex ? 'true' : 'false'); });
  }
  PALETTE.forEach(function (hex) {
    var b = h('button', 'jgp-swatch');
    b.type = 'button';
    b.dataset.hex = hex;
    b.style.background = hex;
    b.setAttribute('aria-label', '색상 ' + hex);
    b.addEventListener('click', function () { applyColor(hex); });
    $('jgp-palette').appendChild(b);
  });
  ['jgp-r', 'jgp-g', 'jgp-b'].forEach(function (id) {
    $(id).addEventListener('input', function () { applyColor(hexOf($('jgp-r').value, $('jgp-g').value, $('jgp-b').value)); });
  });
  function applyHex() {
    var v = $('jgp-hex').value.trim().toUpperCase();
    if (v && v[0] !== '#') v = '#' + v;
    var ok = /^#[0-9A-F]{6}$/.test(v);
    $('jgp-hex-error').hidden = ok;
    if (ok) applyColor(v);
  }
  $('jgp-hex-apply').addEventListener('click', applyHex);
  $('jgp-hex').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); applyHex(); } });
  var colorOpener = null;
  function openColor(target, opener) {
    ed.colorTarget = target;
    colorOpener = opener || null;
    $('jgp-color-title').textContent = target === 'text' ? '글자색' : '배경';
    $('jgp-bg-photo').hidden = target === 'text';
    $('jgp-hex-error').hidden = true;
    colorPanel.hidden = false;
    syncColorPanel();
    sizeCanvas();
    var cur = $('jgp-palette').querySelector('[aria-pressed="true"]') || $('jgp-palette').firstChild;
    cur.focus();
  }
  function closeColor() {
    colorPanel.hidden = true;
    sizeCanvas();
    if (colorOpener && colorOpener !== document.body && document.contains(colorOpener) && !colorOpener.closest('[hidden]')) colorOpener.focus();
    else $('jgp-open-bg').focus();
  }
  $('jgp-open-bg').addEventListener('click', function () { if (ed) { ed.sel = null; renderCanvas(); openColor('bg', $('jgp-open-bg')); } });
  $('jgp-color-done').addEventListener('click', closeColor);
  colorPanel.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeColor(); } });

  // 저장: 이름(최대 8자)을 받아 기기(이 페이지)에 저장하고 찰칵 홈으로 돌아간다 — 원본 앱과 같은 흐름
  var nameInput = $('jgp-name-input');
  function syncName() { $('jgp-name-count').textContent = nameInput.value.length + '/' + NAME_MAX; }
  nameInput.addEventListener('input', syncName);
  root.addEventListener('click', function (e) {
    if (e.target.closest('[data-dialog-open="jgp-name"]')) { nameInput.value = ''; syncName(); }
  }, true);
  $('jgp-name-form').addEventListener('submit', function (e) {
    e.preventDefault();
    e.stopPropagation(); // 공통 틀의 제출 처리(다이얼로그 닫기)보다 먼저, 여기서만 처리한다
    var name = nameInput.value.trim();
    if (!name) { nameInput.focus(); app.toast('프레임 이름을 입력해주세요'); return; }
    if (!ed) return;
    ed.sel = null;
    state.framesMine.unshift({ id: nid('f'), layout: ed.layout, name: name.slice(0, NAME_MAX), design: JSON.parse(JSON.stringify(ed.design)) });
    ed = null;
    app.close();
    app.go('home', { reset: true, direction: 'back' });
  });

  // 처음 열린 화면도 그려 둔다
  if (app.current() === 'myframes') renderMyFrames();
})();
