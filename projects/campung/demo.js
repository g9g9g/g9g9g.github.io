/* 캠펑 체험 데모: POI 충돌 회피(8방향 오프셋), 내 위치 마커, 친구 위치 공유 흐름
 * 원본 앱(Kotlin/Compose) 코드가 아니라 개념을 브라우저로 다시 만든 것. 모든 데이터는 가짜 샘플. */
(function () {
  'use strict';
  var svg = document.getElementById('cp-map');
  if (!svg) return;
  var NS = 'http://www.w3.org/2000/svg';

  /* ---------- 좌표계 ----------
   * 월드 좌표(캠퍼스 단위)를 viewBox 360x300 화면 좌표로 바꾼다.
   * screen = (world - viewCenter) * zoom + 화면 중심 */
  var VW = 360, VH = 300, SC = { x: VW / 2, y: VH / 2 };
  var WORLD = { w: 360, h: 300 };
  var R = 11;            // 마커 반지름(화면 단위, 줌과 무관)
  var T = 2 * R + 3;     // 충돌 임계 거리: 두 마커 중심이 이보다 가까우면 겹친 것

  var state = {
    zoom: 1.5,
    center: { x: 180, y: 150 },
    avoid: true,
    fallback: false,
    cats: {}            // 카테고리별 표시 여부
  };

  var CATS = [
    { id: 'lecture', label: '강의동', glyph: '강', color: '#2f5bd3' },
    { id: 'food', label: '식당', glyph: '식', color: '#b5541c' },
    { id: 'cafe', label: '카페', glyph: '카', color: '#7a5230' },
    { id: 'library', label: '도서관', glyph: '도', color: '#1d7a46' },
    { id: 'conv', label: '편의시설', glyph: '편', color: '#7b3fb0' }
  ];
  var CAT = {};
  CATS.forEach(function (c) { CAT[c.id] = c; state.cats[c.id] = true; });

  // 가상의 캠퍼스 POI (실제 학교와 무관한 샘플). 앞쪽일수록 먼저 자리를 잡는다.
  var POIS = [
    { id: 1, name: '중앙도서관', cat: 'library', x: 172, y: 120, desc: '열람실과 자료실이 있는 가상의 도서관이에요.' },
    { id: 2, name: '도서관 북카페', cat: 'cafe', x: 181, y: 126, desc: '도서관 1층에 붙은 작은 카페(샘플).' },
    { id: 3, name: '도서관 편의점', cat: 'conv', x: 165, y: 129, desc: '도서관 지하 편의점(샘플).' },
    { id: 4, name: '공학관', cat: 'lecture', x: 252, y: 98, desc: '공학 계열 강의실이 모인 건물(샘플).' },
    { id: 5, name: '공학관 식당', cat: 'food', x: 260, y: 106, desc: '공학관 지하 학생 식당(샘플).' },
    { id: 6, name: '공학관 카페', cat: 'cafe', x: 247, y: 107, desc: '공학관 로비 카페(샘플).' },
    { id: 7, name: '인문관', cat: 'lecture', x: 96, y: 102, desc: '인문 계열 강의실(샘플).' },
    { id: 8, name: '인문관 매점', cat: 'conv', x: 104, y: 95, desc: '인문관 2층 매점(샘플).' },
    { id: 9, name: '학생회관', cat: 'conv', x: 186, y: 206, desc: '동아리방과 복사실이 있는 건물(샘플).' },
    { id: 10, name: '학생식당', cat: 'food', x: 194, y: 212, desc: '학생회관 1층 식당(샘플).' },
    { id: 11, name: '분식 코너', cat: 'food', x: 179, y: 214, desc: '학생회관 분식 코너(샘플).' },
    { id: 12, name: '회관 카페', cat: 'cafe', x: 190, y: 199, desc: '학생회관 2층 카페(샘플).' },
    { id: 13, name: '자연과학관', cat: 'lecture', x: 270, y: 210, desc: '실험실이 많은 건물(샘플).' },
    { id: 14, name: '과학관 열람실', cat: 'library', x: 278, y: 216, desc: '자연과학관 3층 열람실(샘플).' },
    { id: 15, name: '정문 카페', cat: 'cafe', x: 74, y: 236, desc: '정문 옆 카페(샘플).' },
    { id: 16, name: '정문 편의점', cat: 'conv', x: 82, y: 243, desc: '정문 앞 편의점(샘플).' },
    { id: 17, name: '기숙사 식당', cat: 'food', x: 300, y: 56, desc: '기숙사 1층 식당(샘플).' }
  ];

  var ME = { x: 150, y: 168 };

  var FRIENDS = [
    { id: 'f1', name: '하늘', ax: 120, ay: 150 },
    { id: 'f2', name: '바다', ax: 228, ay: 160 },
    { id: 'f3', name: '솔', ax: 200, ay: 90 },
    { id: 'f4', name: '나무', ax: 90, ay: 205 },
    { id: 'f5', name: '구름', ax: 262, ay: 238 },
    { id: 'f6', name: '노을', ax: 140, ay: 64 }
  ];
  FRIENDS.forEach(function (f, i) { f.sharing = false; f.pending = false; f.t = i * 1.3; });

  var DIRS = [
    [1, 0], [-1, 0], [0, -1], [0, 1],
    [Math.SQRT1_2, -Math.SQRT1_2], [-Math.SQRT1_2, -Math.SQRT1_2],
    [Math.SQRT1_2, Math.SQRT1_2], [-Math.SQRT1_2, Math.SQRT1_2]
  ];
  var DIR_LABEL = ['오른쪽으로', '왼쪽으로', '위로', '아래로', '오른쪽 위로', '왼쪽 위로', '오른쪽 아래로', '왼쪽 아래로'];

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function toScreen(x, y) {
    return { x: (x - state.center.x) * state.zoom + SC.x, y: (y - state.center.y) * state.zoom + SC.y };
  }
  function dist(a, b) { var dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }
  function inView(p, pad) { return p.x > -pad && p.x < VW + pad && p.y > -pad && p.y < VH + pad; }
  function collides(p, placed) {
    for (var i = 0; i < placed.length; i++) if (dist(p, placed[i]) < T) return true;
    return false;
  }

  /* ---------- 충돌 감지 + 8방향 오프셋 ----------
   * 1) 현재 줌으로 모든 POI의 화면 좌표를 구한다.
   * 2) 앞 순서부터 자리를 잡는다. 이미 잡힌 마커와 임계 거리(T)보다 가까우면 충돌.
   * 3) 충돌하면 8방향 × 거리 T, 2T 후보를 차례로 보고 겹치지 않는 첫 후보로 옮긴다.
   *    빈 자리가 없으면 원래 자리에 둔다. */
  function layout(list) {
    var placed = [];
    return list.map(function (poi) {
      var p = toScreen(poi.x, poi.y);
      var out = { poi: poi, orig: p, pos: p, dir: -1 };
      if (state.avoid && collides(p, placed)) {
        search:
        for (var ring = 1; ring <= 2; ring++) {
          for (var d = 0; d < DIRS.length; d++) {
            var c = { x: p.x + DIRS[d][0] * T * ring, y: p.y + DIRS[d][1] * T * ring };
            if (!collides(c, placed)) { out.pos = c; out.dir = d; break search; }
          }
        }
      }
      placed.push(out.pos);
      return out;
    });
  }
  function countOverlaps(items) {
    var n = 0;
    for (var i = 0; i < items.length; i++)
      for (var j = i + 1; j < items.length; j++)
        if (dist(items[i].pos, items[j].pos) < T) n++;
    return n;
  }

  /* ---------- 캠퍼스 배경 (월드 좌표로 그리고 transform 으로 줌) ---------- */
  var campus = document.getElementById('cp-campus');
  (function drawCampus() {
    el('rect', { x: 0, y: 0, width: WORLD.w, height: WORLD.h, rx: 18, class: 'cp-ground' }, campus);
    el('ellipse', { cx: 176, cy: 166, rx: 46, ry: 26, class: 'cp-lawn' }, campus);
    ['M20 236 L340 236', 'M176 20 L176 280', 'M40 100 Q176 150 320 100', 'M176 236 Q250 236 300 70']
      .forEach(function (d) { el('path', { d: d, class: 'cp-road' }, campus); });
    [[150, 104, 44, 30], [232, 84, 44, 32], [76, 86, 40, 30], [166, 188, 40, 32],
     [254, 196, 40, 32], [286, 40, 30, 28], [56, 222, 34, 28]]
      .forEach(function (b) { el('rect', { x: b[0], y: b[1], width: b[2], height: b[3], rx: 4, class: 'cp-bldg' }, campus); });
  })();

  var linksG = document.getElementById('cp-links');
  var poisG = document.getElementById('cp-pois');
  var meG = document.getElementById('cp-me');
  var friendsG = document.getElementById('cp-friends');
  var statusEl = document.getElementById('cp-status');
  var lastLayout = {};

  function renderCampus() {
    var z = state.zoom;
    campus.setAttribute('transform', 'translate(' + (SC.x - state.center.x * z) + ' ' + (SC.y - state.center.y * z) + ') scale(' + z + ')');
  }

  function renderPois() {
    var focusedId = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-poi');
    linksG.textContent = '';
    poisG.textContent = '';
    var visible = POIS.filter(function (p) { return state.cats[p.cat]; });
    var items = layout(visible);
    var moved = 0, shown = 0;
    lastLayout = {};
    items.forEach(function (it) {
      lastLayout[it.poi.id] = it;
      if (!inView(it.pos, R)) return;
      shown++;
      var c = CAT[it.poi.cat];
      if (it.dir >= 0) {
        moved++;
        el('line', { x1: it.orig.x, y1: it.orig.y, x2: it.pos.x, y2: it.pos.y, class: 'cp-link' }, linksG);
        el('circle', { cx: it.orig.x, cy: it.orig.y, r: 3, class: 'cp-orig' }, linksG);
      }
      var g = el('g', {
        class: 'cp-poi', tabindex: '0', role: 'button', 'data-poi': it.poi.id,
        transform: 'translate(' + it.pos.x.toFixed(1) + ' ' + it.pos.y.toFixed(1) + ')',
        'aria-label': it.poi.name + ', ' + c.label + (it.dir >= 0 ? ', 겹침을 피해 ' + DIR_LABEL[it.dir] + ' 옮김' : '')
      }, poisG);
      el('circle', { r: R + 4, class: 'cp-ring' }, g);
      el('circle', { r: R, class: 'cp-dot', fill: c.color }, g);
      var t = el('text', { class: 'cp-glyph', 'text-anchor': 'middle', dy: '0.35em' }, g);
      t.textContent = c.glyph;
    });
    if (focusedId) {
      var again = poisG.querySelector('[data-poi="' + focusedId + '"]');
      if (again) again.focus({ preventScroll: true });
    }
    var overlaps = countOverlaps(items.filter(function (it) { return inView(it.pos, R); }));
    statusEl.textContent = '화면에 보이는 POI ' + shown + '개 · ' +
      (state.avoid ? '겹친 마커 ' + moved + '개를 8방향으로 옮겼어요' + (overlaps ? ' (자리가 없어 남은 겹침 ' + overlaps + '쌍)' : '') + '.'
                   : '겹친 쌍 ' + overlaps + '개 (충돌 회피 꺼짐).');
  }

  function renderMe() {
    meG.textContent = '';
    var p = toScreen(ME.x, ME.y);
    var g = el('g', { transform: 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')', role: 'img', 'aria-label': '내 위치' + (state.fallback ? ' (대체 마커)' : '') }, meG);
    if (state.fallback) {
      // 애니메이션을 못 불러왔을 때: 움직이지 않는 단순한 대체 마커
      el('circle', { r: 9, class: 'cp-me-fb-outer' }, g);
      el('circle', { r: 4, class: 'cp-me-fb-inner' }, g);
    } else {
      el('circle', { r: 9, class: 'cp-me-pulse' }, g);
      el('circle', { r: 9, class: 'cp-me-pulse cp-me-pulse-2' }, g);
      el('circle', { r: 7, class: 'cp-me-dot' }, g);
    }
  }

  function friendPos(f) {
    return { x: f.ax + Math.cos(f.t) * 18, y: f.ay + Math.sin(f.t * 0.8) * 12 };
  }
  function renderFriends(animated) {
    friendsG.classList.toggle('cp-moving', !!animated);
    FRIENDS.forEach(function (f) {
      var node = friendsG.querySelector('[data-friend="' + f.id + '"]');
      if (!f.sharing) { if (node) node.remove(); return; }
      var w = friendPos(f), p = toScreen(w.x, w.y);
      if (!node) {
        node = el('g', { class: 'cp-friend', 'data-friend': f.id, role: 'img', 'aria-label': '친구 ' + f.name + ' 위치' }, friendsG);
        el('rect', { x: -9, y: -9, width: 18, height: 18, rx: 5, class: 'cp-friend-box' }, node);
        var t = el('text', { class: 'cp-friend-glyph', 'text-anchor': 'middle', dy: '0.35em' }, node);
        t.textContent = f.name.charAt(0);
        var lb = el('text', { class: 'cp-friend-name', 'text-anchor': 'middle', y: 22 }, node);
        lb.textContent = f.name;
      }
      node.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)';
    });
  }

  function renderAll() { renderCampus(); renderPois(); renderMe(); renderFriends(false); }

  /* ---------- 조작: 줌, 이동, 토글, 필터 ---------- */
  var zoomInput = document.getElementById('cp-zoom');
  var zoomOut = document.getElementById('cp-zoom-out');
  zoomInput.value = String(state.zoom);
  function setZoom(z) {
    z = Math.max(+zoomInput.min, Math.min(+zoomInput.max, Math.round(z * 4) / 4));
    state.zoom = z;
    zoomInput.value = String(z);
    zoomOut.textContent = z.toFixed(2).replace(/0$/, '');
    clampCenter();
    renderAll();
  }
  function clampCenter() {
    var hw = SC.x / state.zoom, hh = SC.y / state.zoom;
    state.center.x = Math.max(Math.min(hw, WORLD.w / 2), Math.min(WORLD.w - Math.min(hw, WORLD.w / 2), state.center.x));
    state.center.y = Math.max(Math.min(hh, WORLD.h / 2), Math.min(WORLD.h - Math.min(hh, WORLD.h / 2), state.center.y));
  }
  zoomInput.addEventListener('input', function () { setZoom(parseFloat(zoomInput.value)); });
  document.getElementById('cp-zoom-minus').addEventListener('click', function () { setZoom(state.zoom - 0.25); });
  document.getElementById('cp-zoom-plus').addEventListener('click', function () { setZoom(state.zoom + 0.25); });
  document.getElementById('cp-avoid').addEventListener('change', function (e) { state.avoid = e.target.checked; renderPois(); });
  document.getElementById('cp-fallback').addEventListener('change', function (e) { state.fallback = e.target.checked; renderMe(); });

  // 지도 끌어서 이동 (마우스·터치)
  var drag = null;
  svg.addEventListener('pointerdown', function (e) {
    if (e.target.closest && e.target.closest('.cp-poi')) return;
    drag = { x: e.clientX, y: e.clientY, cx: state.center.x, cy: state.center.y, id: e.pointerId };
    svg.setPointerCapture(e.pointerId);
    svg.classList.add('cp-dragging');
  });
  svg.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var k = VW / svg.getBoundingClientRect().width / state.zoom;
    state.center.x = drag.cx - (e.clientX - drag.x) * k;
    state.center.y = drag.cy - (e.clientY - drag.y) * k;
    clampCenter();
    renderAll();
  });
  function endDrag() { drag = null; svg.classList.remove('cp-dragging'); }
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);

  // 키보드: 지도에 포커스가 있으면 방향키로 이동, +/- 로 줌. 마커에서는 Enter/Space 로 상세 열기
  svg.setAttribute('tabindex', '0');
  svg.setAttribute('aria-describedby', 'cp-zoom-help');
  svg.addEventListener('keydown', function (e) {
    var poiEl = e.target.closest && e.target.closest('.cp-poi');
    if (poiEl && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openPoi(+poiEl.getAttribute('data-poi')); return; }
    var step = 20 / state.zoom, used = true;
    if (e.key === 'ArrowLeft') state.center.x -= step;
    else if (e.key === 'ArrowRight') state.center.x += step;
    else if (e.key === 'ArrowUp') state.center.y -= step;
    else if (e.key === 'ArrowDown') state.center.y += step;
    else if (e.key === '+' || e.key === '=') { setZoom(state.zoom + 0.25); used = 'zoom'; }
    else if (e.key === '-') { setZoom(state.zoom - 0.25); used = 'zoom'; }
    else used = false;
    if (!used) return;
    e.preventDefault();
    if (used === true) { clampCenter(); renderAll(); }
  });
  poisG.addEventListener('click', function (e) {
    var poiEl = e.target.closest('.cp-poi');
    if (poiEl) openPoi(+poiEl.getAttribute('data-poi'));
  });

  // 카테고리 칩
  var chips = document.getElementById('cp-chips');
  CATS.forEach(function (c) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'cp-chip';
    b.setAttribute('aria-pressed', 'true');
    b.style.setProperty('--cp-cat', c.color);
    b.innerHTML = '<span class="cp-chip-dot" aria-hidden="true"></span>';
    b.appendChild(document.createTextNode(c.label));
    b.addEventListener('click', function () {
      state.cats[c.id] = !state.cats[c.id];
      b.setAttribute('aria-pressed', String(state.cats[c.id]));
      renderPois();
    });
    chips.appendChild(b);
  });

  // 상세 다이얼로그
  var dlg = document.getElementById('cp-dialog');
  function openPoi(id) {
    var poi = POIS.filter(function (p) { return p.id === id; })[0];
    if (!poi) return;
    var it = lastLayout[id];
    document.getElementById('cp-dlg-cat').textContent = CAT[poi.cat].label;
    document.getElementById('cp-dlg-title').textContent = poi.name;
    document.getElementById('cp-dlg-desc').textContent = poi.desc;
    document.getElementById('cp-dlg-pos').textContent = it && it.dir >= 0
      ? '다른 마커와 겹쳐서 화면에서만 ' + DIR_LABEL[it.dir] + ' 옮겨 표시했어요. 실제 위치는 점선 끝의 작은 점이에요.'
      : '원래 위치에 표시돼 있어요.';
    if (typeof dlg.showModal === 'function') dlg.showModal();
    else alert(poi.name + '\n' + poi.desc);
  }
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });

  /* ---------- 친구 위치 공유 ---------- */
  var notis = document.getElementById('cp-notis');
  var notisEmpty = document.getElementById('cp-notis-empty');
  var newReqBtn = document.getElementById('cp-new-req');
  var search = document.getElementById('cp-search');
  var flist = document.getElementById('cp-friend-list');
  var fEmpty = document.getElementById('cp-friend-empty');
  var queue = []; // 대기 중인 요청(친구 id)

  function friendById(id) { return FRIENDS.filter(function (f) { return f.id === id; })[0]; }
  var shareStatus = document.getElementById('cp-share-status');
  function announce(msg) { shareStatus.textContent = msg; }

  function renderNotis() {
    notis.textContent = '';
    queue.forEach(function (id) {
      var f = friendById(id);
      var li = document.createElement('li');
      li.className = 'cp-noti';
      li.setAttribute('data-friend', id);
      var p = document.createElement('p');
      p.innerHTML = '<strong></strong> 님이 위치 공유를 요청했어요.';
      p.querySelector('strong').textContent = f.name;
      var row = document.createElement('div');
      row.className = 'btn-row';
      var ok = document.createElement('button');
      ok.type = 'button'; ok.className = 'btn btn-sm btn-primary'; ok.textContent = '수락';
      ok.setAttribute('aria-label', f.name + ' 님 위치 공유 수락');
      ok.addEventListener('click', function () { respond(id, true); });
      var no = document.createElement('button');
      no.type = 'button'; no.className = 'btn btn-sm'; no.textContent = '거절';
      no.setAttribute('aria-label', f.name + ' 님 위치 공유 거절');
      no.addEventListener('click', function () { respond(id, false); });
      row.appendChild(ok); row.appendChild(no);
      li.appendChild(p); li.appendChild(row);
      notis.appendChild(li);
    });
    notisEmpty.hidden = queue.length > 0;
    var avail = FRIENDS.some(function (f) { return !f.sharing && !f.pending; });
    newReqBtn.disabled = !avail;
    newReqBtn.setAttribute('aria-disabled', String(!avail));
  }

  function respond(id, accept) {
    var f = friendById(id);
    var idx = queue.indexOf(id);
    queue.splice(idx, 1);
    f.pending = false;
    f.sharing = accept;
    renderNotis();
    renderFriendList();
    renderFriends(false);
    announce(accept ? f.name + ' 님과 위치를 공유해요. 지도에 친구 마커가 나타났어요.' : f.name + ' 님의 요청을 거절했어요.');
    // 버튼이 사라져도 포커스를 잃지 않게: 다음 알림의 수락 버튼, 없으면 "새 요청 받기"
    var next = notis.querySelector('button') || (newReqBtn.disabled ? search : newReqBtn);
    next.focus();
  }

  function addRequest(f) { f.pending = true; queue.push(f.id); }

  newReqBtn.addEventListener('click', function () {
    var cand = FRIENDS.filter(function (f) { return !f.sharing && !f.pending; });
    if (!cand.length) return;
    var f = cand[Math.floor(Math.random() * cand.length)];
    addRequest(f);
    renderNotis();
    renderFriendList();
    announce(f.name + ' 님에게서 위치 공유 요청이 왔어요.');
  });

  function renderFriendList() {
    var q = search.value.trim();
    flist.textContent = '';
    var n = 0;
    FRIENDS.forEach(function (f) {
      if (q && f.name.indexOf(q) < 0) return;
      n++;
      var li = document.createElement('li');
      li.className = 'cp-friend-item';
      var av = document.createElement('span');
      av.className = 'cp-avatar'; av.setAttribute('aria-hidden', 'true'); av.textContent = f.name.charAt(0);
      var info = document.createElement('span');
      info.className = 'cp-friend-info';
      var nm = document.createElement('strong'); nm.textContent = f.name;
      var st = document.createElement('span');
      st.className = 'small muted';
      st.textContent = f.sharing ? '위치 공유 중' : f.pending ? '요청 대기 중' : '공유 안 함';
      info.appendChild(nm); info.appendChild(st);
      li.appendChild(av); li.appendChild(info);
      if (f.sharing) {
        var stop = document.createElement('button');
        stop.type = 'button'; stop.className = 'btn btn-sm'; stop.textContent = '공유 끄기';
        stop.setAttribute('aria-label', f.name + ' 님과 위치 공유 끄기');
        stop.addEventListener('click', function () {
          f.sharing = false;
          renderFriendList(); renderFriends(false); renderNotis();
          announce(f.name + ' 님과 위치 공유를 껐어요.');
          search.focus();
        });
        li.appendChild(stop);
      }
      flist.appendChild(li);
    });
    fEmpty.hidden = n > 0;
  }
  search.addEventListener('input', renderFriendList);

  // 공유 중인 친구는 샘플 경로를 따라 천천히 움직인다
  setInterval(function () {
    if (document.hidden) return;
    var any = false;
    FRIENDS.forEach(function (f) { if (f.sharing) { f.t += 0.12; any = true; } });
    if (any && !drag) renderFriends(true);
  }, 900);

  // 시작 상태: 요청 두 건이 와 있다
  addRequest(FRIENDS[0]);
  addRequest(FRIENDS[1]);
  setZoom(state.zoom);
  renderNotis();
  renderFriendList();
})();
