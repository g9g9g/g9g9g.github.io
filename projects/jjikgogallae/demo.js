/* =====================================================================
 *  찍고갈래? 웹 프레임 편집기 (포트폴리오 데모)
 *  - 원본 앱(React Native + Skia)의 코드가 아니라, 개념을 웹 Canvas로 재현한 것.
 *  - 핵심: drawFrame() 하나를 미리보기(축소 스케일)와 PNG 내보내기(오프스크린, 긴 변 1200px),
 *          저장 썸네일, 크게 보기가 모두 같이 쓴다.
 *  - 저장은 localStorage(모든 접근 try/catch). 실패하면 이 페이지 안에서만 목록을 유지한다.
 *  - 서버, 외부 라이브러리 없음.
 * ===================================================================== */
(function () {
  'use strict';

  var editorEl = document.getElementById('jg-editor');
  var canvas = document.getElementById('jg-canvas');
  if (!editorEl || !canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  /* ---------- 상수 ---------- */
  // 논리 좌표계 = 내보내기 해상도 (긴 변 1200px)
  var SIZES = { portrait: { w: 800, h: 1200 }, landscape: { w: 1200, h: 800 } };
  var FONT = '"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", "Noto Sans CJK KR", sans-serif';
  var STORE_KEY = 'jjikgo-demo-frames-v1';
  var NAME_MAX = 8;
  var STICKERS = [
    { shape: 'logo', label: '로고' },
    { shape: 'star', label: '별' },
    { shape: 'heart', label: '하트' },
    { shape: 'sparkle', label: '반짝이' },
    { shape: 'flower', label: '꽃' },
    { shape: 'dot', label: '동그라미' }
  ];
  var STICKER_LABEL = {};
  STICKERS.forEach(function (s) { STICKER_LABEL[s.shape] = s.label; });
  var PALETTE = [
    ['#FFFFFF', '흰색'], ['#1B1C1F', '검정'], ['#FFD6E0', '연분홍'], ['#FF8FAB', '분홍'],
    ['#FFE8A3', '연노랑'], ['#FFB84D', '귤색'], ['#C8F0D2', '연두'], ['#3FAE76', '초록'],
    ['#CFE3FF', '하늘'], ['#4A7BE0', '파랑'], ['#E3D4FF', '연보라'], ['#8A5CD6', '보라']
  ];
  var SIZE_RANGE = { text: [16, 200], sticker: [40, 600] };
  var HEX_RE = /^#?([0-9a-f]{6})$/i;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var narrowMq = window.matchMedia ? window.matchMedia('(max-width: 719px)') : { matches: false };

  /* ---------- 상태 ---------- */
  var nextId = 1;
  var state = null;       // { orient, bg, photo(Image|null), elements[], selected(id|null) }
  var frames = [];        // 저장된 프레임 (메모리 원본, localStorage 는 사본)
  var storageOk = true;

  function defaultState() {
    return {
      orient: 'portrait',
      bg: '#FFD6E0',
      photo: null,
      selected: null,
      elements: [
        { id: nextId++, type: 'text', text: '오늘의 한 장', x: 400, y: 995, size: 56, color: '#1B1C1F' },
        { id: nextId++, type: 'sticker', shape: 'logo', x: 400, y: 1100, size: 320, color: '#FF8FAB' }
      ]
    };
  }

  /* ---------- 유틸 ---------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function normHex(v) { var m = HEX_RE.exec(String(v || '').trim()); return m ? '#' + m[1].toUpperCase() : null; }
  function hexToRgb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgbToHex(r, g, b) { return '#' + [r, g, b].map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join('').toUpperCase(); }
  function isLight(h) { var c = hexToRgb(h); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) > 160; }
  function chars(s) { return Array.from ? Array.from(s) : String(s).split(''); }
  function clipName(s) { return chars(String(s || '')).slice(0, NAME_MAX).join(''); }
  function getEl(id) { for (var i = 0; i < state.elements.length; i++) if (state.elements[i].id === id) return state.elements[i]; return null; }
  function selEl() { return state.selected == null ? null : getEl(state.selected); }
  function elLabel(el) { return el.type === 'text' ? '텍스트 "' + (el.text || '') + '"' : (STICKER_LABEL[el.shape] || '스티커') + ' 스티커'; }

  // 받침 유무에 맞는 조사 (을/를, 이/가 등). 끝의 따옴표·괄호는 건너뛴다.
  function josa(word, withBatchim, without) {
    var t = String(word).replace(/["'”’)\]\s]+$/, ''), ch = t.charAt(t.length - 1), code = ch.charCodeAt(0), has;
    if (code >= 0xAC00 && code <= 0xD7A3) has = (code - 0xAC00) % 28 !== 0;
    else if (/[0-9]/.test(ch)) has = '013678'.indexOf(ch) >= 0;
    else has = /[a-z]/i.test(ch) ? /[lmnr]/i.test(ch) : false;
    return word + (has ? withBatchim : without);
  }

  var liveEl = document.getElementById('jg-status');
  function status(msg, isError) {
    if (!liveEl) return;
    liveEl.textContent = msg;
    liveEl.classList.toggle('is-error', !!isError);
  }

  /* ---------- 그리기 (미리보기·내보내기·썸네일 공용) ---------- */
  function textFont(size) { return '700 ' + size + 'px ' + FONT; }

  function roundRectPath(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function slotsFor(orient) {
    var s = SIZES[orient], m = 40, g = 24, out = [], i, j, w, h;
    if (orient === 'portrait') {           // 2×2, 아래쪽 300px 꾸미기 영역
      w = (s.w - 2 * m - g) / 2; h = (900 - m - g) / 2;
    } else {                               // 2×2, 오른쪽 320px 꾸미기 영역
      w = (880 - m - g) / 2; h = (s.h - 2 * m - g) / 2;
    }
    for (j = 0; j < 2; j++) for (i = 0; i < 2; i++) out.push({ x: m + i * (w + g), y: m + j * (h + g), w: w, h: h });
    return out;
  }

  function drawCover(c, img, w, h) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    var sc = Math.max(w / iw, h / ih), dw = iw * sc, dh = ih * sc;
    c.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }

  function starPath(c, r, inner, points) {
    c.beginPath();
    for (var i = 0; i < points * 2; i++) {
      var rr = i % 2 ? inner : r, a = -Math.PI / 2 + i * Math.PI / points;
      c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath();
  }

  function stickerBox(shape, size) { return shape === 'logo' ? { w: size, h: size * 0.34 } : { w: size, h: size }; }

  function drawSticker(c, shape, size, color) {
    var r = size / 2, i;
    c.fillStyle = color;
    if (shape === 'star') { starPath(c, r, r * 0.45, 5); c.fill(); }
    else if (shape === 'heart') {
      c.beginPath();
      c.moveTo(0, r * 0.9);
      c.bezierCurveTo(-r * 1.25, r * 0.05, -r * 0.75, -r * 0.95, 0, -r * 0.38);
      c.bezierCurveTo(r * 0.75, -r * 0.95, r * 1.25, r * 0.05, 0, r * 0.9);
      c.closePath(); c.fill();
    } else if (shape === 'sparkle') {
      c.beginPath();
      c.moveTo(0, -r);
      c.quadraticCurveTo(0, 0, r, 0);
      c.quadraticCurveTo(0, 0, 0, r);
      c.quadraticCurveTo(0, 0, -r, 0);
      c.quadraticCurveTo(0, 0, 0, -r);
      c.closePath(); c.fill();
    } else if (shape === 'flower') {
      for (i = 0; i < 5; i++) {
        var a = -Math.PI / 2 + i * 2 * Math.PI / 5;
        c.beginPath(); c.arc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.42, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = '#FFF6CC';
      c.beginPath(); c.arc(0, 0, r * 0.3, 0, Math.PI * 2); c.fill();
    } else if (shape === 'dot') {
      c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = r * 0.12;
      c.beginPath(); c.arc(0, 0, r * 0.7, 0, Math.PI * 2); c.stroke();
    } else if (shape === 'logo') {
      // 기본 스티커: 앱 로고 대신 직접 그린 텍스트 로고 도형
      var b = stickerBox('logo', size), ink = isLight(color) ? '#1B1C1F' : '#FFFFFF';
      roundRectPath(c, -b.w / 2, -b.h / 2, b.w, b.h, b.h / 2); c.fill();
      // 왼쪽: 렌즈 모양 원, 오른쪽 남은 칸 가운데에 글자 (칸보다 넓으면 글자를 줄인다)
      var lensX = -b.w / 2 + b.h * 0.5, lensR = b.h * 0.2;
      c.strokeStyle = ink; c.lineWidth = b.h * 0.07;
      c.beginPath(); c.arc(lensX, 0, lensR, 0, Math.PI * 2); c.stroke();
      c.fillStyle = ink;
      c.beginPath(); c.arc(lensX, 0, lensR * 0.4, 0, Math.PI * 2); c.fill();
      var left = lensX + lensR + b.h * 0.18, right = b.w / 2 - b.h * 0.35, room = right - left;
      var fs = b.h * 0.46;
      c.font = textFont(fs);
      var tw = c.measureText('찍고갈래?').width;
      if (tw > room) { fs = fs * room / tw; c.font = textFont(fs); }
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('찍고갈래?', (left + right) / 2, 0);
    }
  }

  function drawElement(c, el) {
    c.save();
    c.translate(el.x, el.y);
    if (el.type === 'text') {
      c.font = textFont(el.size);
      c.fillStyle = el.color;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(el.text, 0, 0);
    } else {
      drawSticker(c, el.shape, el.size, el.color);
    }
    c.restore();
  }

  // 공용 드로잉 함수: scale 만 다르게 해서 미리보기, 썸네일, 내보내기 모두 이 함수로 그린다.
  function drawFrame(c, f, scale) {
    var s = SIZES[f.orient];
    c.save();
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.fillStyle = f.bg;
    c.fillRect(0, 0, s.w, s.h);
    if (f.photo) drawCover(c, f.photo, s.w, s.h);
    slotsFor(f.orient).forEach(function (sl, i) {
      c.fillStyle = 'rgba(255,255,255,.88)';
      roundRectPath(c, sl.x, sl.y, sl.w, sl.h, 12); c.fill();
      c.fillStyle = '#8A8D94';
      c.font = '600 28px ' + FONT;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('사진 ' + (i + 1), sl.x + sl.w / 2, sl.y + sl.h / 2);
    });
    f.elements.forEach(function (el) { drawElement(c, el); });
    c.restore();
  }

  /* ---------- 경계 상자 / 맞추기 ---------- */
  var measureCtx = document.createElement('canvas').getContext('2d');
  function bounds(el) {
    var w, h;
    if (el.type === 'text') {
      measureCtx.font = textFont(el.size);
      w = Math.max(measureCtx.measureText(el.text || ' ').width, el.size * 0.6);
      h = el.size * 1.25;
    } else {
      var b = stickerBox(el.shape, el.size); w = b.w; h = b.h;
    }
    return { x: el.x - w / 2, y: el.y - h / 2, w: w, h: h };
  }
  function keepInside(el) {
    var s = SIZES[state.orient];
    el.x = clamp(el.x, 0, s.w);
    el.y = clamp(el.y, 0, s.h);
  }

  /* ---------- 미리보기 렌더 ---------- */
  var dpr = Math.min(window.devicePixelRatio || 1, 3);
  var rafPending = false;
  function previewScale() { return canvas.width / SIZES[state.orient].w; }
  function cssToLogical() { var cw = canvas.clientWidth || canvas.width; return SIZES[state.orient].w / cw; }

  function render() {
    rafPending = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var sc = previewScale();
    drawFrame(ctx, state, sc);
    var el = selEl();
    if (el) {
      var b = bounds(el), k = cssToLogical(), hs = 9 * k;
      ctx.save();
      ctx.setTransform(sc, 0, 0, sc, 0, 0);
      ctx.lineWidth = 2 * k;
      ctx.setLineDash([6 * k, 4 * k]);
      ctx.strokeStyle = '#FFFFFF';
      ctx.strokeRect(b.x - 4 * k, b.y - 4 * k, b.w + 8 * k, b.h + 8 * k);
      ctx.setLineDash([6 * k, 4 * k]); ctx.lineDashOffset = 6 * k;
      ctx.strokeStyle = '#2F5BD3';
      ctx.strokeRect(b.x - 4 * k, b.y - 4 * k, b.w + 8 * k, b.h + 8 * k);
      ctx.setLineDash([]);
      var hx = b.x + b.w + 4 * k, hy = b.y + b.h + 4 * k;
      ctx.fillStyle = '#2F5BD3'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2 * k;
      ctx.beginPath(); ctx.rect(hx - hs, hy - hs, hs * 2, hs * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
  function requestRender() {
    if (rafPending) return;
    rafPending = true;
    (window.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(render);
  }

  // 캔버스 백킹 크기를 표시 크기 × devicePixelRatio 로 맞춘다
  function syncBacking() {
    var s = SIZES[state.orient];
    var cssW = canvas.clientWidth || parseFloat(canvas.style.width) || 300;
    var bw = Math.max(1, Math.round(cssW * dpr));
    var bh = Math.max(1, Math.round(bw * s.h / s.w));
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    render();
  }

  /* ---------- 캔버스 표시 크기 (하단 시트가 열리면 실시간 축소) ---------- */
  var stageEl = document.getElementById('jg-stage');
  var pickerEl = document.getElementById('jg-picker');
  var pickerOpen = false;
  function layout() {
    var s = SIZES[state.orient], aspect = s.w / s.h;
    var cs = getComputedStyle(stageEl);
    var availW = stageEl.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var vh = window.innerHeight || 700, maxH;
    if (narrowMq.matches) {
      if (pickerOpen) {
        var sheetH = pickerEl.getBoundingClientRect().height || vh / 3;
        maxH = vh - sheetH - 56 - 40;            // 헤더(56) + 여백
      } else {
        maxH = vh * 0.62;
      }
    } else {
      maxH = Math.min(640, vh - 160);
    }
    var maxW = state.orient === 'portrait' ? 440 : 660;
    var w = Math.floor(Math.max(120, Math.min(availW, maxH * aspect, maxW)));
    canvas.style.width = w + 'px';
    if (!window.ResizeObserver) setTimeout(syncBacking, 300);
  }
  if (window.ResizeObserver) new ResizeObserver(function () { syncBacking(); }).observe(canvas);
  window.addEventListener('resize', function () { layout(); syncBacking(); });

  /* ---------- 포인터 (마우스·터치 공용) ---------- */
  var drag = null;
  function toLogical(e) {
    var r = canvas.getBoundingClientRect(), s = SIZES[state.orient];
    return { x: (e.clientX - r.left) * s.w / r.width, y: (e.clientY - r.top) * s.h / r.height };
  }
  function hitTest(p) {
    var k = cssToLogical(), pad = 6 * k;
    for (var i = state.elements.length - 1; i >= 0; i--) {
      var b = bounds(state.elements[i]);
      if (p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad) return state.elements[i];
    }
    return null;
  }
  function onHandle(el, p) {
    var b = bounds(el), k = cssToLogical(), r = 22 * k;
    var hx = b.x + b.w + 4 * k, hy = b.y + b.h + 4 * k;
    return Math.abs(p.x - hx) <= r && Math.abs(p.y - hy) <= r;
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    var p = toLogical(e), sel = selEl();
    if (sel && onHandle(sel, p)) {
      drag = { mode: 'resize', id: sel.id, pid: e.pointerId, startSize: sel.size,
        startDist: Math.max(1, Math.hypot(p.x - sel.x, p.y - sel.y)) };
    } else {
      var hit = hitTest(p);
      select(hit ? hit.id : null, true);
      if (hit) drag = { mode: 'move', id: hit.id, pid: e.pointerId, dx: p.x - hit.x, dy: p.y - hit.y };
    }
    if (drag) {
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    }
    try { canvas.focus({ preventScroll: true }); } catch (err) { canvas.focus(); }
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!drag) {
      if (e.pointerType === 'mouse') {
        var p0 = toLogical(e), s0 = selEl();
        canvas.style.cursor = s0 && onHandle(s0, p0) ? 'nwse-resize' : (hitTest(p0) ? 'move' : 'default');
      }
      return;
    }
    if (e.pointerId !== drag.pid) return;
    var el = getEl(drag.id); if (!el) { drag = null; return; }
    var p = toLogical(e);
    if (drag.mode === 'move') {
      el.x = p.x - drag.dx; el.y = p.y - drag.dy; keepInside(el);
    } else {
      var rg = SIZE_RANGE[el.type === 'text' ? 'text' : 'sticker'];
      el.size = Math.round(clamp(drag.startSize * Math.hypot(p.x - el.x, p.y - el.y) / drag.startDist, rg[0], rg[1]));
      syncInspector();
    }
    requestRender();
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    var el = getEl(drag.id);
    if (el) status(elLabel(el) + (drag.mode === 'move' ? ' 이동함' : ' 크기 ' + el.size));
    drag = null;
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  /* ---------- 키보드 ---------- */
  function onEditKey(e) {
    var el = selEl();
    if (!el) return;
    var step = e.shiftKey ? 25 : 5, handled = true, rg = SIZE_RANGE[el.type === 'text' ? 'text' : 'sticker'];
    switch (e.key) {
      case 'ArrowLeft': el.x -= step; break;
      case 'ArrowRight': el.x += step; break;
      case 'ArrowUp': el.y -= step; break;
      case 'ArrowDown': el.y += step; break;
      case '+': case '=': el.size = clamp(el.size + (e.shiftKey ? 10 : 4), rg[0], rg[1]); break;
      case '-': case '_': el.size = clamp(el.size - 4, rg[0], rg[1]); break;
      case 'Delete': case 'Backspace': removeEl(el.id); e.preventDefault(); return;
      case 'Escape': select(null); status('선택을 해제했어요'); e.preventDefault(); return;
      default: handled = false;
    }
    if (!handled) return;
    e.preventDefault();
    keepInside(el);
    syncInspector();
    requestRender();
    status(elLabel(el) + ' 위치 ' + Math.round(el.x) + ', ' + Math.round(el.y) + ' · 크기 ' + el.size);
  }
  canvas.addEventListener('keydown', onEditKey);

  /* ---------- 선택 / 추가 / 삭제 ---------- */
  var layersEl = document.getElementById('jg-layers');
  var inspectorEl = document.getElementById('jg-inspector');
  var textField = document.getElementById('jg-text-field');
  var textInput = document.getElementById('jg-text');
  var sizeInput = document.getElementById('jg-size');
  var elSwatch = document.getElementById('jg-el-swatch');

  function select(id, fromCanvas) {
    state.selected = id;
    renderLayers();
    syncInspector();
    requestRender();
    if (fromCanvas && id != null) status(elLabel(getEl(id)) + ' 선택함');
  }

  function addElement(el) {
    var s = SIZES[state.orient];
    el.id = nextId++;
    if (el.x == null) { el.x = s.w / 2 + (Math.random() - 0.5) * 120; el.y = s.h / 2 + (Math.random() - 0.5) * 120; }
    state.elements.push(el);
    select(el.id);
    status(josa(elLabel(el), '을', '를') + ' 추가했어요. 끌어서 옮기거나 화살표 키로 움직여 보세요.');
  }

  function removeEl(id) {
    var el = getEl(id); if (!el) return;
    state.elements = state.elements.filter(function (x) { return x.id !== id; });
    if (pickerTarget === id) closePicker();
    select(null);
    status(josa(elLabel(el), '을', '를') + ' 삭제했어요');
    try { canvas.focus({ preventScroll: true }); } catch (err) { /* 무시 */ }
  }

  function renderLayers() {
    layersEl.textContent = '';
    if (!state.elements.length) {
      var li0 = document.createElement('li'); li0.className = 'jg-empty'; li0.textContent = '아직 요소가 없어요.';
      layersEl.appendChild(li0); return;
    }
    state.elements.slice().reverse().forEach(function (el) {
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'jg-layer';
      b.setAttribute('aria-pressed', String(el.id === state.selected));
      b.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown Delete');
      var sw = document.createElement('span'); sw.className = 'jg-swatch'; sw.style.background = el.color; sw.setAttribute('aria-hidden', 'true');
      var nm = document.createElement('span'); nm.className = 'jg-layer-name'; nm.textContent = elLabel(el);
      b.appendChild(sw); b.appendChild(nm);
      b.addEventListener('click', function () {
        select(el.id === state.selected ? null : el.id);
        focusLayer(el.id);
        status(state.selected ? elLabel(el) + ' 선택함. 화살표 키로 이동, Delete로 삭제' : '선택을 해제했어요');
      });
      b.addEventListener('keydown', function (e) {
        if (state.selected !== el.id) return;
        onEditKey(e);
        if (/^Arrow|^[+=_-]$/.test(e.key)) focusLayer(el.id);
      });
      b.dataset.id = el.id;
      li.appendChild(b);
      layersEl.appendChild(li);
    });
  }
  function focusLayer(id) {
    var b = layersEl.querySelector('[data-id="' + id + '"]');
    if (b) b.focus();
  }

  function syncInspector() {
    var el = selEl();
    inspectorEl.hidden = !el;
    if (!el) return;
    var isText = el.type === 'text';
    textField.hidden = !isText;
    if (isText && document.activeElement !== textInput) textInput.value = el.text;
    var rg = SIZE_RANGE[isText ? 'text' : 'sticker'];
    sizeInput.min = rg[0]; sizeInput.max = rg[1];
    sizeInput.value = el.size;
    sizeInput.setAttribute('aria-valuetext', el.size + (isText ? 'px 글자' : 'px'));
    elSwatch.style.background = el.color;
  }

  textInput.addEventListener('input', function () {
    var el = selEl(); if (!el || el.type !== 'text') return;
    el.text = textInput.value.slice(0, 20);
    requestRender();
  });
  textInput.addEventListener('change', renderLayers);
  sizeInput.addEventListener('input', function () {
    var el = selEl(); if (!el) return;
    el.size = Number(sizeInput.value);
    sizeInput.setAttribute('aria-valuetext', el.size + 'px');
    requestRender();
  });
  document.getElementById('jg-el-delete').addEventListener('click', function () {
    var el = selEl(); if (el) removeEl(el.id);
  });

  document.getElementById('jg-add-text').addEventListener('click', function () {
    addElement({ type: 'text', text: '텍스트', size: 64, color: isLight(state.bg) ? '#1B1C1F' : '#FFFFFF' });
    try { textInput.focus(); textInput.select(); } catch (err) { /* 무시 */ }
  });
  Array.prototype.forEach.call(document.querySelectorAll('#demo [data-sample]'), function (b) {
    b.addEventListener('click', function () {
      addElement({ type: 'text', text: b.getAttribute('data-sample'), size: 96, color: isLight(state.bg) ? '#1B1C1F' : '#FFFFFF' });
    });
  });

  // 스티커 버튼: 아이콘도 같은 drawSticker 로 그린다
  var stickersEl = document.getElementById('jg-stickers');
  var stickerColors = { logo: '#FF8FAB', star: '#FFB84D', heart: '#FF5C8A', sparkle: '#4A7BE0', flower: '#8A5CD6', dot: '#3FAE76' };
  STICKERS.forEach(function (s) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'btn jg-sticker-btn' + (s.shape === 'logo' ? ' is-logo' : '');
    b.setAttribute('aria-label', s.label + ' 스티커 추가' + (s.shape === 'logo' ? ' (기본 스티커)' : ''));
    var c = document.createElement('canvas');
    var cw = s.shape === 'logo' ? 56 : 32, ch = 32;
    c.width = cw * dpr; c.height = ch * dpr; c.setAttribute('aria-hidden', 'true');
    var cc = c.getContext('2d');
    if (cc) {
      cc.setTransform(dpr, 0, 0, dpr, cw * dpr / 2, ch * dpr / 2);
      drawSticker(cc, s.shape, s.shape === 'logo' ? 54 : 28, stickerColors[s.shape]);
    }
    var t = document.createElement('span'); t.textContent = s.label; t.setAttribute('aria-hidden', 'true');
    b.appendChild(c); b.appendChild(t);
    b.addEventListener('click', function () {
      addElement({ type: 'sticker', shape: s.shape, size: s.shape === 'logo' ? 320 : 160, color: stickerColors[s.shape] });
    });
    stickersEl.appendChild(b);
  });

  /* ---------- 캔버스 방향 ---------- */
  var orientBtns = document.querySelectorAll('#demo [data-orient]');
  function setOrient(o, silent) {
    if (!SIZES[o]) return;
    if (o !== state.orient) {
      var a = SIZES[state.orient], b = SIZES[o];
      state.elements.forEach(function (el) { el.x = el.x * b.w / a.w; el.y = el.y * b.h / a.h; });
      state.orient = o;
    }
    Array.prototype.forEach.call(orientBtns, function (btn) { btn.setAttribute('aria-pressed', String(btn.getAttribute('data-orient') === o)); });
    layout();
    syncBacking();
    if (!silent) status((o === 'portrait' ? '세로형' : '가로형') + ' 캔버스로 바꿨어요');
  }
  Array.prototype.forEach.call(orientBtns, function (btn) {
    btn.addEventListener('click', function () { setOrient(btn.getAttribute('data-orient')); });
  });

  /* ---------- 배경 ---------- */
  var bgSwatch = document.getElementById('jg-bg-swatch');
  var photoInput = document.getElementById('jg-photo');
  var photoClear = document.getElementById('jg-photo-clear');
  function syncBg() {
    bgSwatch.style.background = state.bg;
    photoClear.hidden = !state.photo;
  }
  document.getElementById('jg-photo-btn').addEventListener('click', function () { photoInput.click(); });
  photoInput.addEventListener('change', function () {
    var f = photoInput.files && photoInput.files[0];
    photoInput.value = '';
    if (!f) return;
    if (!/^image\//.test(f.type)) { status('이미지 파일만 고를 수 있어요', true); return; }
    var url = URL.createObjectURL(f);
    var img = new Image();
    img.onload = function () {
      // 원본 대신 긴 변 1600px 이하 사본을 만들어 쓴다 (메모리 절약). 파일은 브라우저 밖으로 나가지 않는다.
      var sc = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * sc)); c.height = Math.max(1, Math.round(img.naturalHeight * sc));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      state.photo = c;
      syncBg(); requestRender();
      status('배경 사진을 넣었어요 (이 브라우저 안에서만 쓰여요)');
    };
    img.onerror = function () { URL.revokeObjectURL(url); status('이 사진은 읽을 수 없어요', true); };
    img.src = url;
  });
  photoClear.addEventListener('click', function () {
    state.photo = null; syncBg(); requestRender(); status('배경 사진을 뺐어요');
    document.getElementById('jg-photo-btn').focus();
  });

  /* ---------- 색상 선택기 (넓은 화면: 패널 / 좁은 화면: 1/3 높이 하단 시트) ---------- */
  var pickerTarget = null;   // 'bg' 또는 요소 id
  var pickerOpener = null;
  var paletteEl = document.getElementById('jg-palette');
  var rIn = document.getElementById('jg-r'), gIn = document.getElementById('jg-g'), bIn = document.getElementById('jg-b');
  var rOut = document.getElementById('jg-r-out'), gOut = document.getElementById('jg-g-out'), bOut = document.getElementById('jg-b-out');
  var hexIn = document.getElementById('jg-hex');
  var pickerTitle = document.getElementById('jg-picker-title');
  var pickerPreview = document.getElementById('jg-picker-preview');

  PALETTE.forEach(function (p) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'jg-chip';
    b.style.background = p[0];
    b.setAttribute('aria-label', p[1] + ' ' + p[0]);
    b.setAttribute('aria-pressed', 'false');
    b.dataset.hex = p[0];
    b.addEventListener('click', function () { applyColor(p[0]); });
    paletteEl.appendChild(b);
  });

  function currentColor() {
    if (pickerTarget === 'bg') return state.bg;
    var el = getEl(pickerTarget); return el ? el.color : '#000000';
  }
  function syncPicker(skipHex) {
    var hex = currentColor(), c = hexToRgb(hex);
    rIn.value = c[0]; gIn.value = c[1]; bIn.value = c[2];
    rOut.textContent = c[0]; gOut.textContent = c[1]; bOut.textContent = c[2];
    if (!skipHex) { hexIn.value = hex; hexIn.removeAttribute('aria-invalid'); }
    pickerPreview.style.background = hex;
    Array.prototype.forEach.call(paletteEl.children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.hex === hex)); });
  }
  function applyColor(hex, skipHex) {
    if (pickerTarget === 'bg') state.bg = hex;
    else { var el = getEl(pickerTarget); if (!el) return; el.color = hex; }
    syncPicker(skipHex); syncBg(); syncInspector(); requestRender();
  }
  [rIn, gIn, bIn].forEach(function (inp) {
    inp.addEventListener('input', function () { applyColor(rgbToHex(+rIn.value, +gIn.value, +bIn.value)); });
  });
  hexIn.addEventListener('input', function () {
    var h = normHex(hexIn.value);
    if (h) { hexIn.removeAttribute('aria-invalid'); applyColor(h, true); }
    else hexIn.setAttribute('aria-invalid', 'true');
  });
  hexIn.addEventListener('blur', function () { syncPicker(); });

  function openPicker(target, label, opener) {
    pickerTarget = target; pickerOpener = opener;
    pickerTitle.textContent = label + ' 색 고르기';
    syncPicker();
    pickerOpen = true;
    pickerEl.classList.add('is-open');
    if (narrowMq.matches) {
      // 하단 시트가 화면 1/3을 차지하는 만큼 캔버스를 실시간으로 줄이고, 캔버스가 보이도록 스크롤
      layout();
      var top = stageEl.getBoundingClientRect().top + window.pageYOffset - 64;
      window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' });
    }
    var first = paletteEl.querySelector('[aria-pressed="true"]') || paletteEl.firstChild;
    setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } }, 30);
  }
  function closePicker() {
    if (!pickerOpen) return;
    pickerOpen = false; pickerTarget = null;
    pickerEl.classList.remove('is-open');
    layout();
    renderLayers();
    if (pickerOpener && document.body.contains(pickerOpener)) { try { pickerOpener.focus({ preventScroll: true }); } catch (e) { pickerOpener.focus(); } }
    pickerOpener = null;
  }
  document.getElementById('jg-picker-close').addEventListener('click', closePicker);
  pickerEl.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); closePicker(); } });
  document.getElementById('jg-bg-color').addEventListener('click', function () {
    if (pickerOpen && pickerTarget === 'bg') { closePicker(); return; }
    openPicker('bg', '배경', this);
  });
  document.getElementById('jg-el-color').addEventListener('click', function () {
    var el = selEl(); if (!el) return;
    if (pickerOpen && pickerTarget === el.id) { closePicker(); return; }
    openPicker(el.id, el.type === 'text' ? '글자' : '스티커', this);
  });
  if (narrowMq.addEventListener) narrowMq.addEventListener('change', function () { layout(); });

  /* ---------- 저장 (localStorage) ---------- */
  function readStore() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.map(validRecord).filter(Boolean) : [];
    } catch (e) { storageOk = false; return []; }
  }
  function writeStore() {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(frames)); return true; }
    catch (e) { return false; }
  }
  function isDataImage(s) { return typeof s === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(s); }
  function validRecord(r) {
    if (!r || typeof r !== 'object' || !SIZES[r.orient] || !normHex(r.bg) || !Array.isArray(r.elements) || !isDataImage(r.thumb)) return null;
    var els = r.elements.map(function (e) {
      if (!e || !isFinite(e.x) || !isFinite(e.y) || !isFinite(e.size) || !normHex(e.color)) return null;
      var base = { x: +e.x, y: +e.y, size: +e.size, color: normHex(e.color) };
      if (e.type === 'text' && typeof e.text === 'string') { base.type = 'text'; base.text = e.text.slice(0, 20); return base; }
      if (e.type === 'sticker' && STICKER_LABEL[e.shape]) { base.type = 'sticker'; base.shape = e.shape; return base; }
      return null;
    }).filter(Boolean);
    return { id: String(r.id || Date.now()), name: clipName(r.name) || '프레임', orient: r.orient, bg: normHex(r.bg),
      elements: els, photo: isDataImage(r.photo) ? r.photo : null, thumb: r.thumb };
  }
  function snapshotElements() {
    return state.elements.map(function (e) {
      var o = { type: e.type, x: Math.round(e.x * 10) / 10, y: Math.round(e.y * 10) / 10, size: e.size, color: e.color };
      if (e.type === 'text') o.text = e.text; else o.shape = e.shape;
      return o;
    });
  }
  function renderToCanvas(f, longSide) {
    var s = SIZES[f.orient], sc = longSide / Math.max(s.w, s.h);
    var c = document.createElement('canvas');   // 화면에 붙이지 않는 오프스크린 캔버스
    c.width = Math.round(s.w * sc); c.height = Math.round(s.h * sc);
    drawFrame(c.getContext('2d'), f, sc);
    return c;
  }
  function photoData(f) {
    if (!f.photo) return null;
    var s = SIZES[f.orient], c = document.createElement('canvas');
    c.width = s.w; c.height = s.h;
    drawCover(c.getContext('2d'), f.photo, s.w, s.h);
    return c.toDataURL('image/jpeg', 0.8);
  }

  var nameInput = document.getElementById('jg-name');
  var nameCount = document.getElementById('jg-name-count');
  function syncNameCount() { nameCount.textContent = chars(nameInput.value).length + '/' + NAME_MAX; }
  function enforceName() {
    var v = clipName(nameInput.value);
    if (v !== nameInput.value) nameInput.value = v;
    syncNameCount();
  }
  nameInput.addEventListener('input', function (e) { if (e.isComposing) { syncNameCount(); return; } enforceName(); });
  nameInput.addEventListener('compositionend', enforceName);
  nameInput.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); saveCurrent(); } });

  function saveCurrent() {
    enforceName();
    var name = clipName(nameInput.value.trim()) || ('프레임 ' + (frames.length + 1));
    var rec;
    try {
      rec = {
        id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        name: name, orient: state.orient, bg: state.bg,
        elements: snapshotElements(),
        photo: photoData(state),
        thumb: renderToCanvas(state, 360).toDataURL('image/jpeg', 0.85)
      };
    } catch (e) { status('프레임을 그리지 못했어요', true); return; }
    frames.unshift(rec);
    var ok = writeStore();
    renderGrid();
    nameInput.value = ''; syncNameCount();
    if (ok) status(josa('"' + name + '"', '을', '를') + ' 내 프레임에 저장했어요 (이 브라우저에만 저장)');
    else status(josa('"' + name + '"', '을', '를') + ' 목록에 넣었지만 브라우저 저장소에 쓰지 못했어요 (용량 부족 또는 저장 차단). 페이지를 닫으면 사라져요.', true);
  }
  document.getElementById('jg-save').addEventListener('click', saveCurrent);

  /* ---------- PNG 내보내기 (오프스크린, 긴 변 1200px) ---------- */
  function exportPng(f, name) {
    var c = renderToCanvas(f, 1200);
    var fname = (name || 'frame').replace(/[\\/:*?"<>|]/g, '') + '.png';
    function done(url, revoke) {
      var a = document.createElement('a');
      a.href = url; a.download = fname;
      document.body.appendChild(a); a.click(); a.remove();
      if (revoke) setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      status('PNG(' + c.width + '×' + c.height + ')로 내보냈어요');
    }
    try {
      if (c.toBlob) c.toBlob(function (blob) { if (blob) done(URL.createObjectURL(blob), true); else status('내보내기에 실패했어요', true); }, 'image/png');
      else done(c.toDataURL('image/png'), false);
    } catch (e) { status('내보내기에 실패했어요', true); }
  }
  document.getElementById('jg-export').addEventListener('click', function () {
    exportPng(state, clipName(nameInput.value.trim()) || '찍고갈래-프레임');
  });

  /* ---------- 내 프레임 그리드 ---------- */
  var gridEl = document.getElementById('jg-grid');
  function renderGrid() {
    gridEl.textContent = '';
    var liNew = document.createElement('li');
    var nb = document.createElement('button');
    nb.type = 'button'; nb.className = 'jg-new';
    nb.innerHTML = '<span class="jg-plus" aria-hidden="true">+</span><span>새 프레임 만들기</span>';
    nb.addEventListener('click', newFrame);
    liNew.appendChild(nb); gridEl.appendChild(liNew);
    frames.forEach(function (f) {
      var li = document.createElement('li');
      var card = document.createElement('div'); card.className = 'jg-card';
      var th = document.createElement('div'); th.className = 'jg-thumb';
      var img = document.createElement('img');
      img.src = f.thumb; img.alt = '"' + f.name + '" 프레임 미리보기'; img.loading = 'lazy'; img.decoding = 'async';
      th.appendChild(img);
      var nm = document.createElement('p'); nm.className = 'jg-card-name'; nm.textContent = f.name; nm.title = f.name;
      var row = document.createElement('div'); row.className = 'btn-row';
      var vb = document.createElement('button'); vb.type = 'button'; vb.className = 'btn btn-sm'; vb.textContent = '크게 보기';
      vb.setAttribute('aria-label', '"' + f.name + '" 크게 보기');
      vb.addEventListener('click', function () { openView(f.id, vb); });
      var db = document.createElement('button'); db.type = 'button'; db.className = 'btn btn-sm'; db.textContent = '삭제';
      db.setAttribute('aria-label', '"' + f.name + '" 삭제');
      db.addEventListener('click', function () { deleteFrame(f.id); });
      row.appendChild(vb); row.appendChild(db);
      card.appendChild(th); card.appendChild(nm); card.appendChild(row);
      li.appendChild(card); gridEl.appendChild(li);
    });
  }
  function deleteFrame(id) {
    var f = frames.filter(function (x) { return x.id === id; })[0];
    frames = frames.filter(function (x) { return x.id !== id; });
    var ok = writeStore();
    renderGrid();
    status(f ? josa('"' + f.name + '"', '을', '를') + ' 삭제했어요' + (ok ? '' : ' (이 페이지에서만)') : '삭제했어요');
    var nb = gridEl.querySelector('.jg-new'); if (nb) nb.focus();
  }
  function newFrame() {
    var keep = state.orient;
    closePicker();
    state = defaultState();
    setOrient(keep, true);
    syncBg(); select(null);
    nameInput.value = ''; syncNameCount();
    scrollToEditor();
    status('새 프레임을 시작했어요');
  }
  function scrollToEditor() {
    var top = editorEl.getBoundingClientRect().top + window.pageYOffset - 72;
    window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' });
    try { canvas.focus({ preventScroll: true }); } catch (e) { /* 무시 */ }
  }

  // 저장 레코드 → 그릴 수 있는 프레임 상태 (사진은 비동기 로드)
  function recordToFrame(rec, cb) {
    var f = { orient: rec.orient, bg: rec.bg, photo: null, selected: null,
      elements: rec.elements.map(function (e) { var o = {}; for (var k in e) o[k] = e[k]; o.id = nextId++; return o; }) };
    if (!rec.photo) { cb(f); return; }
    var img = new Image();
    img.onload = function () { f.photo = img; cb(f); };
    img.onerror = function () { cb(f); };
    img.src = rec.photo;
  }

  /* ---------- 크게 보기 ---------- */
  var dlg = document.getElementById('jg-view');
  var viewCanvas = document.getElementById('jg-view-canvas');
  var viewTitle = document.getElementById('jg-view-title');
  var viewing = null, viewFrame = null, viewOpener = null;
  function openView(id, opener) {
    var rec = frames.filter(function (x) { return x.id === id; })[0]; if (!rec) return;
    viewing = rec; viewOpener = opener;
    viewTitle.textContent = rec.name;
    recordToFrame(rec, function (f) {
      if (viewing !== rec) return;
      viewFrame = f;
      var s = SIZES[f.orient];
      var maxW = Math.min(window.innerWidth * 0.92 - 40, 680), maxH = window.innerHeight * 0.92 - 170;
      var w = Math.max(120, Math.floor(Math.min(maxW, maxH * s.w / s.h)));
      viewCanvas.style.width = w + 'px';
      viewCanvas.width = Math.round(w * dpr); viewCanvas.height = Math.round(w * dpr * s.h / s.w);
      drawFrame(viewCanvas.getContext('2d'), f, viewCanvas.width / s.w);
      viewCanvas.setAttribute('aria-label', '"' + rec.name + '" 프레임 크게 보기');
      if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
      document.getElementById('jg-view-close').focus();
    });
  }
  function closeView() {
    if (dlg.close && dlg.open) dlg.close(); else dlg.removeAttribute('open');
  }
  dlg.addEventListener('close', function () {
    viewing = null; viewFrame = null;
    if (viewOpener && document.body.contains(viewOpener)) viewOpener.focus();
    viewOpener = null;
  });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) closeView(); });
  document.getElementById('jg-view-close').addEventListener('click', closeView);
  document.getElementById('jg-view-export').addEventListener('click', function () { if (viewFrame) exportPng(viewFrame, viewing.name); });
  document.getElementById('jg-view-delete').addEventListener('click', function () {
    if (!viewing) return;
    var id = viewing.id; viewOpener = null; closeView(); deleteFrame(id);
  });
  document.getElementById('jg-view-edit').addEventListener('click', function () {
    if (!viewFrame) return;
    var f = viewFrame, name = viewing.name;
    viewOpener = null; closeView(); closePicker();
    state = f;
    setOrient(f.orient, true);
    syncBg(); select(null);
    nameInput.value = name; syncNameCount();
    scrollToEditor();
    status(josa('"' + name + '"', '을', '를') + ' 편집기로 불러왔어요. 저장하면 새 프레임으로 추가돼요.');
  });

  /* ---------- 시작 ---------- */
  state = defaultState();
  frames = readStore();
  syncBg();
  setOrient('portrait', true);
  renderLayers();
  syncInspector();
  syncNameCount();
  renderGrid();
  if (!storageOk) status('이 브라우저에서는 저장소를 쓸 수 없어요. 저장한 프레임은 이 페이지를 닫으면 사라져요.', true);
  // 웹 글꼴을 쓰지 않지만, 시스템 글꼴 준비가 늦는 경우를 위해 한 번 더 그린다
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(requestRender);
})();
