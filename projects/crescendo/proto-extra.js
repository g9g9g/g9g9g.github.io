/* =====================================================================
 *  Crescendo 앱 프로토타입 전용 동작 (공통 틀 assets/proto.js 위에 덧붙임)
 *  - 선택 버튼(단일/복수), 파일 선택 흉내, 검색, 악기 탭, 로그아웃
 *  - 연습 화면: 「환희의 송가」 주제 8마디를 SVG로 그리고, 재생을 누르면 커서가 음표를 따라감
 *  모든 데이터는 샘플이고 네트워크 요청은 없다.
 * ===================================================================== */
(function () {
  'use strict';

  function init() {
    var root = document.getElementById('cr-proto');
    if (!root || !window.Proto) return;
    var app = window.Proto.get(root);

    /* ---------- 선택 버튼 ---------- */
    root.addEventListener('click', function (e) {
      var btn = e.target.closest('button[aria-pressed]');
      if (!btn || !root.contains(btn)) return;
      var group = btn.closest('[data-cr-single], [data-cr-multi]');
      if (!group) return;
      if (group.hasAttribute('data-cr-single')) {
        Array.prototype.forEach.call(group.querySelectorAll('button[aria-pressed]'), function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
      } else {
        btn.setAttribute('aria-pressed', btn.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      }
    });

    /* ---------- 악보 등록: 파일 선택 흉내 ---------- */
    var upload = root.querySelector('[data-cr-upload]');
    if (upload) {
      upload.addEventListener('click', function () {
        var title = root.querySelector('[data-cr-upload-title]');
        var sub = root.querySelector('[data-cr-upload-sub]');
        title.textContent = '파일 업로드 중...';
        sub.textContent = 'ode_to_joy_sample.pdf';
        setTimeout(function () {
          title.textContent = '업로드 완료';
          sub.textContent = 'ode_to_joy_sample.pdf';
          upload.classList.add('is-done');
          var anno = root.querySelector('[data-cr-anno]');
          if (anno) anno.hidden = false;
          var t = root.querySelector('#cr-add-title');
          var c = root.querySelector('#cr-add-composer');
          if (t && !t.value) t.value = '환희의 송가';
          if (c && !c.value) c.value = '베토벤';
        }, 700);
      });
    }

    /* ---------- 검색 ---------- */
    var searchForm = root.querySelector('[data-cr-search]');
    var searchHome = root.querySelector('[data-cr-search-home]');
    var searchResults = root.querySelector('[data-cr-search-results]');
    var resultTitle = root.querySelector('[data-cr-result-title]');
    var q = root.querySelector('#cr-search-q');
    function showResults(term) {
      term = (term || '').trim();
      if (!term) return;
      q.value = term;
      resultTitle.textContent = '‘' + term + '’ 검색 결과 (샘플)';
      searchHome.hidden = true;
      searchResults.hidden = false;
    }
    function resetSearch() {
      q.value = '';
      searchHome.hidden = false;
      searchResults.hidden = true;
    }
    if (searchForm) {
      searchForm.addEventListener('submit', function (e) { e.preventDefault(); showResults(q.value); });
      root.addEventListener('click', function (e) {
        var term = e.target.closest('[data-cr-term]');
        if (term) { showResults(term.getAttribute('data-cr-term')); return; }
        var rm = e.target.closest('[data-cr-remove]');
        if (rm) {
          var chip = rm.closest('.cr-hchip');
          var next = chip.nextElementSibling || chip.previousElementSibling;
          chip.remove();
          updateHistory(next);
          return;
        }
        if (e.target.closest('[data-cr-clear-history]')) {
          root.querySelector('[data-cr-history]').innerHTML = '';
          updateHistory(null);
          return;
        }
        if (e.target.closest('[data-cr-search-reset]')) { resetSearch(); q.focus(); }
      });
    }
    function updateHistory(focusTarget) {
      var list = root.querySelector('[data-cr-history]');
      var empty = !list.children.length;
      root.querySelector('[data-cr-history-empty]').hidden = !empty;
      if (focusTarget) { var b = focusTarget.querySelector('button'); if (b) b.focus(); }
      else q.focus();
    }

    /* ---------- 프로필: 악기 탭 ---------- */
    var tabs = root.querySelector('[data-cr-tabs]');
    if (tabs) {
      tabs.addEventListener('click', function (e) {
        var b = e.target.closest('[role="tab"]');
        if (!b) return;
        Array.prototype.forEach.call(tabs.querySelectorAll('[role="tab"]'), function (t) {
          t.setAttribute('aria-selected', t === b ? 'true' : 'false');
        });
        var parts = b.getAttribute('data-cr-tier').split('|');
        root.querySelector('[data-cr-tier-name]').textContent = parts[0];
        root.querySelector('[data-cr-tier-next]').textContent = parts[1];
        root.querySelector('[data-cr-tier-bar]').style.width = parts[2] + '%';
      });
    }

    /* ---------- 로그아웃: 스택을 비우고 로그인 화면으로 ---------- */
    root.addEventListener('click', function (e) {
      if (e.target.closest('[data-cr-logout]')) {
        app.go('login', { reset: true });
        app.toast('로그아웃했어요 (샘플)');
      }
    });

    /* ---------- 유사한 악보 미리듣기 (소리 없음) ---------- */
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cr-preview]');
      if (!b) return;
      var on = b.getAttribute('aria-pressed') !== 'true';
      Array.prototype.forEach.call(root.querySelectorAll('[data-cr-preview]'), function (x) {
        x.setAttribute('aria-pressed', 'false');
        x.querySelector('use').setAttribute('href', '#cr-i-play');
      });
      if (on) {
        b.setAttribute('aria-pressed', 'true');
        b.querySelector('use').setAttribute('href', '#cr-i-pause');
        app.toast('미리듣기 재생 중 (샘플이라 소리는 나지 않아요)');
      }
    });

    initPractice(root, app);
  }

  /* =================================================================
   *  연습 화면: 「환희의 송가」 주제 8마디(4/4, 다장조, 퍼블릭 도메인)
   * ================================================================= */
  // 음 높이: 오선 맨 아래 줄(E4)을 0으로, 반 칸씩 1
  var P = { C4: -2, D4: -1, E4: 0, F4: 1, G4: 2, A4: 3, B4: 4, C5: 5 };
  // [음, 길이(4분음표=1)]
  var MEASURES = [
    [['E4', 1], ['E4', 1], ['F4', 1], ['G4', 1]],
    [['G4', 1], ['F4', 1], ['E4', 1], ['D4', 1]],
    [['C4', 1], ['C4', 1], ['D4', 1], ['E4', 1]],
    [['E4', 1.5], ['D4', .5], ['D4', 2]],
    [['E4', 1], ['E4', 1], ['F4', 1], ['G4', 1]],
    [['G4', 1], ['F4', 1], ['E4', 1], ['D4', 1]],
    [['C4', 1], ['C4', 1], ['D4', 1], ['E4', 1]],
    [['D4', 1.5], ['C4', .5], ['C4', 2]]
  ];

  function buildScore() {
    var NS = 'http://www.w3.org/2000/svg';
    var W = 300, SYS_H = 86, PER_SYS = 2, SYSTEMS = 4, LEFT = 44, GAP = 8;
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + (SYS_H * SYSTEMS + 6));
    svg.setAttribute('aria-hidden', 'true');
    var notes = [];
    function add(tag, attrs, parent) {
      var n = document.createElementNS(NS, tag);
      for (var k in attrs) n.setAttribute(k, attrs[k]);
      (parent || svg).appendChild(n);
      return n;
    }
    var hl = add('rect', { x: 0, y: 0, width: 14, height: 56, rx: 2, 'class': 'cr-note-hl', opacity: 0 });
    for (var s = 0; s < SYSTEMS; s++) {
      var top = 22 + s * SYS_H;
      var bottom = top + 4 * GAP;
      for (var l = 0; l < 5; l++) add('line', { x1: 8, x2: W - 6, y1: top + l * GAP, y2: top + l * GAP, stroke: '#111', 'stroke-width': .8 });
      add('line', { x1: 8, x2: 8, y1: top, y2: bottom, stroke: '#111', 'stroke-width': 1 });
      // 높은음자리표 자리: 단순화한 기호(글꼴 없이 선으로)
      add('path', { d: 'M20 ' + (bottom + 6) + 'c6-2 6-10 0-12s-8 6-2 10 10-4 4-20-4-16 0-18 2 10-4 16', fill: 'none', stroke: '#111', 'stroke-width': 1.4, 'stroke-linecap': 'round' });
      if (s === 0) {
        add('text', { x: 30, y: top + 15, 'font-size': 15, 'font-weight': 700, 'font-family': 'Georgia, serif' }).textContent = '4';
        add('text', { x: 30, y: top + 31, 'font-size': 15, 'font-weight': 700, 'font-family': 'Georgia, serif' }).textContent = '4';
      }
      var mw = (W - LEFT - 6) / PER_SYS;
      for (var m = 0; m < PER_SYS; m++) {
        var mi = s * PER_SYS + m;
        var x0 = LEFT + m * mw;
        add('line', { x1: x0 + mw, x2: x0 + mw, y1: top, y2: bottom, stroke: '#111', 'stroke-width': mi === 7 ? 2.4 : 1 });
        add('text', { x: x0 + 2, y: top - 6, 'font-size': 8, fill: '#666' }).textContent = String(mi + 1);
        var beat = 0;
        MEASURES[mi].forEach(function (nd) {
          var x = x0 + 10 + (beat / 4) * (mw - 14);
          var y = bottom - P[nd[0]] * (GAP / 2);
          var hollow = nd[1] >= 2;
          if (P[nd[0]] <= -2) add('line', { x1: x - 7, x2: x + 7, y1: bottom + GAP, y2: bottom + GAP, stroke: '#111', 'stroke-width': .9 });
          add('ellipse', { cx: x, cy: y, rx: 4.6, ry: 3.4, transform: 'rotate(-20 ' + x + ' ' + y + ')', fill: hollow ? '#fff' : '#111', stroke: '#111', 'stroke-width': 1.2 });
          add('line', { x1: x + 4.2, x2: x + 4.2, y1: y - 1, y2: y - 26, stroke: '#111', 'stroke-width': 1 });
          if (nd[1] === 1.5) add('circle', { cx: x + 9, cy: y - 1, r: 1.3, fill: '#111' });
          if (nd[1] === .5) add('path', { d: 'M' + (x + 4.2) + ' ' + (y - 26) + 'q7 6 3 14', fill: 'none', stroke: '#111', 'stroke-width': 1.2 });
          notes.push({ x: x, top: top - 12 });
          beat += nd[1];
        });
      }
    }
    return { svg: svg, hl: hl, notes: notes };
  }

  function initPractice(root, app) {
    var host = root.querySelector('[data-cr-score]');
    if (!host) return;
    var score = buildScore();
    host.appendChild(score.svg);
    var status = root.querySelector('[data-cr-status]');
    var playBtn = root.querySelector('[data-cr-play]');
    var repeatBtn = root.querySelector('[data-cr-repeat]');
    var micBtn = root.querySelector('[data-cr-mic]');
    var idx = -1, timer = null, zoom = 1;

    function show(i) {
      idx = i;
      if (i < 0) { score.hl.setAttribute('opacity', 0); return; }
      var n = score.notes[i];
      score.hl.setAttribute('x', n.x - 7);
      score.hl.setAttribute('y', n.top);
      score.hl.setAttribute('opacity', .85);
    }
    function setPlayIcon(playing) {
      playBtn.querySelector('use').setAttribute('href', playing ? '#cr-i-pause' : '#cr-i-play');
    }
    function stop(keep) {
      clearInterval(timer); timer = null; setPlayIcon(false);
      if (!keep) { show(-1); status.textContent = '정지했어요. 재생을 누르면 1번 마디부터 다시 시작해요.'; }
    }
    function tick() {
      var next = idx + 1;
      if (next >= score.notes.length) {
        if (repeatBtn.getAttribute('aria-pressed') === 'true') next = 0;
        else { stop(true); status.textContent = '8마디를 모두 연주했어요. 연주 기록은 종료할 때 저장할 수 있어요.'; return; }
      }
      show(next);
      // 악보 자동 넘김: 커서가 있는 줄이 보이도록 악보 영역만 스크롤
      var wrap = root.querySelector('[data-cr-score-wrap]');
      var n = score.notes[next];
      var scale = score.svg.getBoundingClientRect().width / 300;
      var y = host.offsetTop + n.top * scale;
      if (wrap && (y < wrap.scrollTop || y + 80 * scale > wrap.scrollTop + wrap.clientHeight)) wrap.scrollTop = Math.max(0, y - 16);
    }
    playBtn.addEventListener('click', function () {
      if (timer) {
        stop(true);
        status.textContent = '일시정지했어요.';
        return;
      }
      var listening = micBtn.getAttribute('aria-pressed') === 'true';
      status.textContent = listening ? '연주 인식 중... 맞는 음이 들리면 커서가 다음 음표로 넘어가요. (샘플: 자동 진행)' : '마이크가 꺼져 있어 악보만 재생해요. (샘플: 소리 없음)';
      setPlayIcon(true);
      if (idx >= score.notes.length - 1) show(-1);
      tick();
      timer = setInterval(tick, 600);
    });
    root.querySelector('[data-cr-stop]').addEventListener('click', function () { stop(false); });
    root.querySelector('[data-cr-first]').addEventListener('click', function () {
      show(0); status.textContent = '1번 마디로 이동했어요.';
    });
    [repeatBtn, micBtn, root.querySelector('[data-cr-metro]')].forEach(function (b) {
      b.addEventListener('click', function () {
        b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      });
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-cr-zoom]'), function (b) {
      b.addEventListener('click', function () {
        zoom = Math.max(1, Math.min(1.6, zoom + Number(b.getAttribute('data-cr-zoom')) * .2));
        score.svg.style.width = (zoom * 100) + '%';
      });
    });
    // 연습 화면을 떠나면 재생을 멈춘다
    root.addEventListener('proto:change', function (e) {
      if (e.detail && e.detail.from === 'practice' && e.detail.id !== 'practice') stop(false);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
