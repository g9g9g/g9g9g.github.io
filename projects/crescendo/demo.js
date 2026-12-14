/* =====================================================================
 *  Crescendo 체험하기
 *  데모 1: 악보 → MusicXML 변환 파이프라인 (미리 준비한 결과를 단계별로 보여 줌. 실제 OMR 없음)
 *  데모 2: 푸시부터 배포까지 (ai.gitlab-ci.yml, k8s/, ai/k8s/ 를 읽고 그린 다이어그램)
 *  - 원본 앱 코드가 아니라 개념 재현이다. 설정값은 원본 저장소(g9g9g/Crescendo)에서 읽은 값만 쓴다.
 *  - 외부 라이브러리 없음. 악보는 직접 만든 간단한 SVG 생성기로 그린다.
 *  - 곡: 베토벤 「환희의 송가」 주제 선율(퍼블릭 도메인), 다장조로 옮겨 직접 입력.
 * ===================================================================== */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function el(html) {
    var t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstChild;
  }

  /* =================================================================
   *  공통: 악보 데이터와 SVG 생성기
   * ================================================================= */
  var DIVISIONS = 2; // 4분음표 = 2 (8분음표까지 표현)
  function N(step, oct, dur) { return { step: step, oct: oct, dur: dur }; }
  function R(dur, extra) { var r = { rest: true, dur: dur }; if (extra) for (var k in extra) r[k] = extra[k]; return r; }

  // 「환희의 송가」 주제 8마디 (4/4, 다장조)
  var MELODY = [
    [N('E', 4, 2), N('E', 4, 2), N('F', 4, 2), N('G', 4, 2)],
    [N('G', 4, 2), N('F', 4, 2), N('E', 4, 2), N('D', 4, 2)],
    [N('C', 4, 2), N('C', 4, 2), N('D', 4, 2), N('E', 4, 2)],
    [N('E', 4, 3), N('D', 4, 1), N('D', 4, 4)],
    [N('E', 4, 2), N('E', 4, 2), N('F', 4, 2), N('G', 4, 2)],
    [N('G', 4, 2), N('F', 4, 2), N('E', 4, 2), N('D', 4, 2)],
    [N('C', 4, 2), N('C', 4, 2), N('D', 4, 2), N('E', 4, 2)],
    [N('D', 4, 3), N('C', 4, 1), N('C', 4, 4)]
  ];
  function clone(ms) { return ms.map(function (m) { return m.map(function (n) { var o = {}; for (var k in n) o[k] = n[k]; return o; }); }); }

  // 가정한 인식 결과: 2쪽(5~8마디)을 따로 인식했고, 마지막 마디의 2분음표 C를 엔진이 놓쳤다.
  var PAGE1_RAW = clone(MELODY.slice(0, 4));
  var PAGE2_RAW = clone(MELODY.slice(4, 8));
  PAGE2_RAW[3] = PAGE2_RAW[3].slice(0, 2);

  var STEP_IDX = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
  var TYPE_OF = { 1: 'eighth', 2: 'quarter', 3: 'quarter', 4: 'half', 6: 'half', 8: 'whole' };
  function isDotted(d) { return d === 3 || d === 6; }

  function clefSVG(x, y0) {
    // 직접 그린 단순한 높은음자리표 모양 (글꼴 사용 안 함)
    return '<path class="cr-clef" d="M' + (x + 9) + ' ' + (y0 - 8) +
      ' C' + (x + 17) + ' ' + (y0 + 2) + ' ' + (x + 2) + ' ' + (y0 + 14) + ' ' + (x + 2) + ' ' + (y0 + 26) +
      ' C' + (x + 2) + ' ' + (y0 + 36) + ' ' + (x + 16) + ' ' + (y0 + 38) + ' ' + (x + 16) + ' ' + (y0 + 28) +
      ' C' + (x + 16) + ' ' + (y0 + 20) + ' ' + (x + 6) + ' ' + (y0 + 20) + ' ' + (x + 7) + ' ' + (y0 + 28) +
      ' M' + (x + 9) + ' ' + (y0 - 8) + ' L' + (x + 9) + ' ' + (y0 + 46) +
      ' C' + (x + 9) + ' ' + (y0 + 52) + ' ' + (x + 2) + ' ' + (y0 + 52) + ' ' + (x + 3) + ' ' + (y0 + 47) + '"/>';
  }

  function noteSVG(n, x, y0) {
    var d = n.oct * 7 + STEP_IDX[n.step];
    var y = y0 + 40 - (d - 30) * 5; // E4(d=30)가 맨 아래 줄
    var s = '';
    for (var ld = 28; ld >= d; ld -= 2) { // 아래 덧줄
      var ly = y0 + 40 + (30 - ld) * 5;
      s += '<line class="cr-line" x1="' + (x - 10) + '" x2="' + (x + 10) + '" y1="' + ly + '" y2="' + ly + '"/>';
    }
    var open = n.dur >= 4;
    s += '<ellipse class="' + (open ? 'cr-head-open' : 'cr-head') + '" cx="' + x + '" cy="' + y + '" rx="6.2" ry="4.4" transform="rotate(-20 ' + x + ' ' + y + ')"/>';
    s += '<line class="cr-stem" x1="' + (x + 5.6) + '" x2="' + (x + 5.6) + '" y1="' + (y - 1) + '" y2="' + (y - 32) + '"/>';
    if (n.dur === 1) s += '<path class="cr-flag" d="M' + (x + 5.6) + ' ' + (y - 32) + ' c1 7 10 8 7 18"/>';
    if (isDotted(n.dur)) s += '<circle class="cr-head" cx="' + (x + 11) + '" cy="' + (d % 2 === 0 ? y - 5 : y) + '" r="1.7"/>';
    return s;
  }

  function restSVG(n, x, y0) {
    if (n.dur >= 8) return '<rect class="cr-head" x="' + (x - 6) + '" y="' + (y0 + 10) + '" width="12" height="5"/>';
    if (n.dur >= 4) return '<rect class="cr-head" x="' + (x - 6) + '" y="' + (y0 + 15) + '" width="12" height="5"/>';
    return '<path class="cr-flag" d="M' + (x - 2) + ' ' + (y0 + 8) + ' l5 7 l-5 6 l5 7 c-5 -2 -7 2 -3 5"/>';
  }

  /**
   * ms: 마디 배열, o: { label, perLine, paper, tilt, numStart, hl: {"마디:음": true}, missing: {"마디": true}, final }
   */
  function scoreSVG(ms, o) {
    o = o || {};
    var per = o.perLine || 4, W = per === 1 ? 320 : 640, left = 62, right = 12, sysH = 92, top = 34;
    var lines = Math.ceil(ms.length / per), H = lines * sysH + 6;
    var mw = (W - left - right) / per;
    var s = '<svg class="cr-score' + (o.paper ? ' is-paper' : '') + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || '악보') + '">';
    if (o.paper) s += '<rect class="cr-paper" x="0" y="0" width="' + W + '" height="' + H + '" rx="4"/>';
    s += '<g class="cr-ink"' + (o.tilt ? ' transform="rotate(' + o.tilt + ' ' + W / 2 + ' ' + H / 2 + ')"' : '') + '>';
    for (var l = 0; l < lines; l++) {
      var y0 = top + l * sysH;
      for (var i = 0; i < 5; i++) s += '<line class="cr-line" x1="8" x2="' + (W - right) + '" y1="' + (y0 + i * 10) + '" y2="' + (y0 + i * 10) + '"/>';
      s += '<line class="cr-line" x1="8" x2="8" y1="' + y0 + '" y2="' + (y0 + 40) + '"/>';
      s += clefSVG(12, y0);
      if (l === 0) s += '<text class="cr-time" x="50" y="' + (y0 + 18) + '">4</text><text class="cr-time" x="50" y="' + (y0 + 38) + '">4</text>';
      for (var j = 0; j < per; j++) {
        var idx = l * per + j;
        if (idx >= ms.length) break;
        var mx = left + j * mw, t = 0;
        // 간격: 8분음표도 4분음표만큼 자리를 준다(겹치지 않게). 마디 전체는 최소 한 마디(8) 기준.
        var wt = function (n) { return Math.max(n.dur, 2); };
        var total = Math.max(8, ms[idx].reduce(function (a, n) { return a + wt(n); }, 0));
        s += '<text class="cr-mnum" x="' + (mx + 3) + '" y="' + (y0 - 10) + '">' + ((o.numStart || 1) + idx) + '</text>';
        ms[idx].forEach(function (n, k) {
          var x = mx + 18 + (t / total) * (mw - 32);
          t += wt(n);
          var hl = o.hl && o.hl[idx + ':' + k];
          s += '<g' + (hl ? ' class="cr-hl"' : '') + '>' + (n.rest ? restSVG(n, x, y0) : noteSVG(n, x, y0)) + '</g>';
        });
        if (o.missing && o.missing[idx]) {
          var gx = mx + 18 + (t / total) * (mw - 32) - 12;
          s += '<g class="cr-hl"><rect class="cr-gap" x="' + gx + '" y="' + (y0 - 4) + '" width="' + (mx + mw - gx - 6) + '" height="48" rx="4"/>' +
            '<text class="cr-gap-q" x="' + (gx + (mx + mw - gx - 6) / 2) + '" y="' + (y0 + 25) + '">?</text></g>';
        }
        var bx = mx + mw;
        var last = idx === ms.length - 1;
        if (last && o.final) {
          s += '<line class="cr-line" x1="' + (bx - 6) + '" x2="' + (bx - 6) + '" y1="' + y0 + '" y2="' + (y0 + 40) + '"/>' +
            '<rect class="cr-head" x="' + (bx - 3) + '" y="' + y0 + '" width="3.5" height="40"/>';
        } else {
          s += '<line class="cr-line" x1="' + bx + '" x2="' + bx + '" y1="' + y0 + '" y2="' + (y0 + 40) + '"/>';
        }
      }
    }
    return s + '</g></svg>';
  }

  /* ---------- MusicXML 생성 (화면 표시용) ---------- */
  function noteXML(n, ind) {
    var p = ind || '      ';
    var out = [p + '<note>'];
    if (n.rest) out.push(p + '  <rest/>');
    else out.push(p + '  <pitch><step>' + n.step + '</step><octave>' + n.oct + '</octave></pitch>');
    out.push(p + '  <duration>' + n.dur + '</duration>');
    out.push(p + '  <voice>1</voice>');
    out.push(p + '  <type>' + (n.rest ? n.restType || TYPE_OF[n.dur] : TYPE_OF[n.dur]) + '</type>');
    if (!n.rest && isDotted(n.dur)) out.push(p + '  <dot/>');
    out.push(p + '</note>');
    return out;
  }
  function attrsXML() {
    return [
      '      <attributes>',
      '        <divisions>' + DIVISIONS + '</divisions>',
      '        <key><fifths>0</fifths></key>',
      '        <time><beats>4</beats><beat-type>4</beat-type></time>',
      '        <clef><sign>G</sign><line>2</line></clef>',
      '      </attributes>'
    ];
  }
  /** 줄 배열 [{t: 텍스트, mark: bool}] 로 만든다 */
  function measureLines(m, num, withAttrs) {
    var out = [{ t: '    <measure number="' + num + '">' }];
    if (withAttrs) attrsXML().forEach(function (t) { out.push({ t: t }); });
    m.forEach(function (n) { noteXML(n).forEach(function (t) { out.push({ t: t, mark: !!n.inserted }); }); });
    out.push({ t: '    </measure>' });
    return out;
  }
  function xmlHTML(lines) {
    return lines.map(function (l) { return l.mark ? '<mark>' + esc(l.t) + '</mark>' : esc(l.t); }).join('\n');
  }

  /* ---------- 후처리 알고리즘 (omr_service.py 의 clean_musicxml 을 개념만 옮김) ---------- */
  // 마디 길이 검증: 기대 길이 = divisions × beats × (4 / beat-type). 모자라면 그만큼의 쉼표를 마디 끝에 붙인다.
  function checkDuration(m) {
    var beats = 4, beatType = 4;
    var expected = DIVISIONS * beats * (4 / beatType);
    var actual = m.reduce(function (a, n) { return a + n.dur; }, 0);
    var r = { expected: expected, actual: actual, missing: 0, restType: null };
    if (actual < expected) {
      var miss = expected - actual;
      r.missing = miss;
      if (miss >= DIVISIONS * 4) r.restType = 'whole';
      else if (miss >= DIVISIONS * 2) r.restType = 'half';
      else if (miss >= DIVISIONS) r.restType = 'quarter';
      else if (miss >= DIVISIONS / 2) r.restType = 'eighth';
      else r.restType = '16th';
    }
    return r;
  }
  function fixDurations(ms) {
    var log = [];
    var out = clone(ms);
    out.forEach(function (m, i) {
      var r = checkDuration(m);
      if (r.missing > 0) {
        m.push(R(r.missing, { inserted: true, restType: r.restType }));
        log.push({ idx: i, r: r });
      }
    });
    return { measures: out, log: log };
  }

  // 반복구간(볼타) 복구: 개념 예시 데이터로 실제 규칙을 그대로 돌린다.
  var SCAN_PREVIOUS_MEASURES = 3;
  var VOLTA_RAW = [
    { n: 1, first: ['G4', 'A4'], left: [], right: [] },
    { n: 2, first: ['C5', 'B4'], left: [], right: [] },
    { n: 3, first: ['E4', 'F4'], left: [], right: [], repeat: true },
    { n: 4, first: ['E4', 'F4'], left: [{ num: '1', type: 'start' }], right: [] } // 엔진이 2번 엔딩을 1번으로 잘못 붙인 상태
  ];
  function fixVolta(raw) {
    var ms = raw.map(function (m) {
      return { n: m.n, first: m.first.slice(), repeat: m.repeat, left: m.left.map(function (e) { return { num: e.num, type: e.type }; }), right: m.right.slice() };
    });
    var log = [];
    function has(list, num, type) { return list.some(function (e) { return e.num === num && e.type === type; }); }
    ms.forEach(function (m, i) {
      if (!m.repeat || i + 1 >= ms.length) return;
      var next = ms[i + 1];
      var before = next.left.length;
      next.left = next.left.filter(function (e) { return e.num !== '1'; });
      if (next.left.length !== before) log.push('마디 ' + next.n + ': 잘못 붙은 1번 엔딩 표시를 지움');
      if (!has(next.left, '2', 'start')) { next.left.push({ num: '2', type: 'start' }); log.push('마디 ' + next.n + ': 도돌이표 다음 마디라서 2번 엔딩 시작을 붙임'); }
      if (!has(m.right, '1', 'stop')) { m.right.push({ num: '1', type: 'stop' }); log.push('마디 ' + m.n + ': 도돌이표가 있는 마디에 1번 엔딩 끝을 붙임'); }
      var target = next.first.slice(0, 2).join(' ');
      var found = false;
      for (var k = i; k > Math.max(-1, i - SCAN_PREVIOUS_MEASURES); k--) {
        if (ms[k].first.slice(0, 2).join(' ') === target) {
          if (!has(ms[k].left, '1', 'start')) ms[k].left.push({ num: '1', type: 'start' });
          log.push('마디 ' + ms[k].n + ': 마디 ' + next.n + '의 첫 두 음(' + target + ')과 같은 음으로 시작해서 1번 엔딩 시작을 붙임');
          found = true;
          break;
        }
      }
      if (!found && i > 0) {
        ms[i - 1].left.push({ num: '1', type: 'start' });
        log.push('마디 ' + ms[i - 1].n + ': 같은 음을 못 찾아 바로 앞 마디에 1번 엔딩 시작을 붙임');
      }
    });
    return { measures: ms, log: log };
  }

  function voltaSVG(ms, label) {
    var W = 360, bw = 84, x0 = 12, H = 116;
    var s = '<svg class="cr-volta" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label) + '">';
    // 엔딩 괄호: start 가 있는 마디부터 stop 이 있는 마디(없으면 같은 마디)까지
    ms.forEach(function (m, i) {
      m.left.forEach(function (e) {
        if (e.type !== 'start') return;
        var endIdx = i;
        for (var k = i; k < ms.length; k++) { if (ms[k].right.some(function (r) { return r.num === e.num; })) { endIdx = k; break; } }
        var xa = x0 + i * bw + 4, xb = x0 + (endIdx + 1) * bw - 6;
        var closed = ms[endIdx].right.some(function (r) { return r.num === e.num && r.type === 'stop'; });
        s += '<path class="cr-bracket" d="M' + xa + ' 40 V20 H' + xb + (closed ? ' V40' : '') + '"/>' +
          '<text class="cr-vtext" x="' + (xa + 5) + '" y="34">' + e.num + '.</text>';
      });
    });
    ms.forEach(function (m, i) {
      var x = x0 + i * bw;
      s += '<rect class="cr-mbox" x="' + x + '" y="46" width="' + bw + '" height="52"/>';
      s += '<text class="cr-vnum" x="' + (x + 6) + '" y="62">마디 ' + m.n + '</text>';
      s += '<text class="cr-vnotes" x="' + (x + 6) + '" y="86">' + m.first.join(' ') + ' …</text>';
      if (m.repeat) {
        s += '<circle class="cr-dotfill" cx="' + (x + bw - 10) + '" cy="66" r="2.6"/><circle class="cr-dotfill" cx="' + (x + bw - 10) + '" cy="78" r="2.6"/>' +
          '<rect class="cr-dotfill" x="' + (x + bw - 4) + '" y="46" width="4" height="52"/>';
      }
    });
    return s + '</svg>';
  }

  /* =================================================================
   *  데모 1: 변환 파이프라인
   * ================================================================= */
  // omr_service.py 의 performance_configs (실제 값)
  function perfConfigs(defaultWorkers) {
    return {
      fast: { dpi: 400, grayscale: true, skip_deskew: true, cache_enabled: true, max_workers: defaultWorkers },
      balanced: { dpi: 400, grayscale: true, skip_deskew: false, cache_enabled: true, max_workers: defaultWorkers },
      accurate: { dpi: 400, grayscale: false, skip_deskew: false, cache_enabled: false, max_workers: 1 }
    };
  }
  var MODES = ['fast', 'balanced', 'accurate'];
  var STEPS = ['업로드', '이미지 정규화', 'OMR 엔진 선택', '인식', 'MusicXML 후처리', '결과'];

  function initOMR(root) {
    var uid = 'cr-omr';
    var state = { mode: 'balanced', audiveris: true, oemer: true, cpu: 4, step: 0, timer: null };

    root.innerHTML =
      '<div class="cr-controls">' +
        '<fieldset class="cr-field"><legend>성능 모드</legend><div class="cr-seg">' +
          MODES.map(function (m) {
            return '<label><input type="radio" name="' + uid + '-mode" value="' + m + '"' + (m === state.mode ? ' checked' : '') + '><span>' + m + '</span></label>';
          }).join('') +
        '</div></fieldset>' +
        '<fieldset class="cr-field"><legend>서버에 설치된 엔진 (가정)</legend>' +
          '<label class="cr-check"><input type="checkbox" data-engine="audiveris" checked> Audiveris</label>' +
          '<label class="cr-check"><input type="checkbox" data-engine="oemer" checked> OEMER</label>' +
        '</fieldset>' +
        '<div class="cr-field"><label for="' + uid + '-cpu" class="cr-legend">CPU 코어 수 (가정)</label>' +
          '<select id="' + uid + '-cpu" class="cr-select">' + [1, 2, 4, 8].map(function (c) { return '<option' + (c === state.cpu ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div>' +
      '</div>' +
      '<div class="cr-table-wrap" tabindex="0" role="region" aria-label="성능 모드별 설정값 표"><table class="cr-table"><caption>성능 모드별 설정값 (<code>omr_service.py</code>의 실제 값)</caption><thead></thead><tbody></tbody></table></div>' +
      '<ul class="cr-table-notes small muted">' +
        '<li><strong>DPI · 그레이스케일</strong>: PDF를 페이지 이미지로 바꿀 때(pdf2image) 쓰여요. 그레이스케일은 메모리 사용량을 줄이는 설정이에요.</li>' +
        '<li><strong>기울기 보정 생략 · 캐시</strong>: OEMER 실행 인자(<code>without_deskew</code>, <code>save_cache</code>)로 넘어가요. Audiveris 경로에서는 쓰이지 않아요.</li>' +
        '<li><strong>워커 수</strong>: Audiveris가 있으면 max(2, CPU − 1), OEMER만 있으면 1(메모리를 많이 써서 순차 처리), accurate는 항상 1이에요. PDF 변환 스레드 수로 쓰이고, 페이지 인식 자체는 엔진과 상관없이 한 쪽씩 순서대로 해요.</li>' +
        '<li>서버 기본값과 배포 설정(<code>PERFORMANCE_MODE</code>)은 모두 balanced예요. 처리 시간이나 정확도는 모드별로 측정하지 않아서 수치를 적지 않았어요.</li>' +
      '</ul>' +
      '<ol class="cr-stepper" aria-label="변환 단계">' +
        STEPS.map(function (t, i) { return '<li><button type="button" class="cr-stepbtn" data-step="' + i + '"><span class="cr-stepno">' + (i + 1) + '</span>' + t + '</button></li>'; }).join('') +
      '</ol>' +
      '<div class="cr-stage" aria-live="polite"></div>' +
      '<div class="btn-row cr-nav">' +
        '<button type="button" class="btn btn-sm" data-act="prev">← 이전</button>' +
        '<button type="button" class="btn btn-sm btn-primary" data-act="next">다음 →</button>' +
        '<button type="button" class="btn btn-sm" data-act="play" aria-pressed="false">▶ 처음부터 자동 재생</button>' +
      '</div>';

    var thead = root.querySelector('thead'), tbody = root.querySelector('tbody');
    var stage = root.querySelector('.cr-stage');
    var stepBtns = root.querySelectorAll('.cr-stepbtn');
    var playBtn = root.querySelector('[data-act="play"]');

    function engine() { return state.audiveris ? 'Audiveris' : (state.oemer ? 'OEMER' : null); }
    function defaultWorkers() { return state.audiveris ? Math.max(2, state.cpu - 1) : 1; }
    function cfg() { return perfConfigs(defaultWorkers())[state.mode]; }
    function yn(v) { return v ? '예' : '아니오'; }

    function renderTable() {
      var c = perfConfigs(defaultWorkers());
      thead.innerHTML = '<tr><th scope="col">설정</th>' + MODES.map(function (m) {
        return '<th scope="col"' + (m === state.mode ? ' class="is-on" aria-current="true"' : '') + '>' + m + (m === state.mode ? ' <span class="cr-pick">선택</span>' : '') + '</th>';
      }).join('') + '</tr>';
      var rows = [
        ['DPI (<code>dpi</code>)', function (x) { return x.dpi; }],
        ['그레이스케일 (<code>grayscale</code>)', function (x) { return yn(x.grayscale); }],
        ['기울기 보정 생략 (<code>skip_deskew</code>)', function (x) { return yn(x.skip_deskew); }],
        ['캐시 (<code>cache_enabled</code>)', function (x) { return yn(x.cache_enabled); }],
        ['워커 수 (<code>max_workers</code>)', function (x) { return x.max_workers; }]
      ];
      tbody.innerHTML = rows.map(function (r) {
        return '<tr><th scope="row">' + r[0] + '</th>' + MODES.map(function (m) {
          return '<td' + (m === state.mode ? ' class="is-on"' : '') + '>' + r[1](c[m]) + '</td>';
        }).join('') + '</tr>';
      }).join('');
    }

    function pagesHTML(gray, tiltNote) {
      var cls = 'cr-pages' + (gray ? ' is-gray' : '');
      return '<div class="' + cls + '">' +
        '<figure><div class="cr-page">' + scoreSVG(MELODY.slice(0, 4), { paper: true, tilt: -0.8, label: '1쪽 악보 이미지: 환희의 송가 1~4마디' }) + '</div><figcaption>1쪽 (1~4마디)</figcaption></figure>' +
        '<figure><div class="cr-page">' + scoreSVG(MELODY.slice(4, 8), { paper: true, tilt: 0.9, numStart: 5, final: true, label: '2쪽 악보 이미지: 환희의 송가 5~8마디' }) + '</div><figcaption>2쪽 (5~8마디)' + (tiltNote ? ' · ' + tiltNote : '') + '</figcaption></figure>' +
      '</div>';
    }

    var stepRender = [
      // 0 업로드
      function () {
        return '<h4>1. 업로드</h4>' +
          '<p>앱에서 악보 PDF나 사진을 올리면 AI 서버의 <code>POST /ai/omr/convert</code>가 받아 임시 폴더에 저장해요. 받는 형식은 <code>pdf</code>, <code>png</code>, <code>jpg</code>, <code>jpeg</code>예요.</p>' +
          '<p class="small muted">이 데모의 입력: 「환희의 송가」 주제 8마디를 2쪽짜리 PDF로 스캔했다고 가정한 그림이에요. 스캔처럼 조금 기울고 누런 종이로 그렸어요.</p>' +
          pagesHTML(false);
      },
      // 1 정규화
      function () {
        var c = cfg();
        return '<h4>2. 이미지 정규화</h4>' +
          '<p>PDF는 페이지마다 PNG 이미지로 바꿔요(<code>pdf2image</code> + poppler). 지금 모드(<strong>' + state.mode + '</strong>)에서는 ' +
          '<strong>DPI ' + c.dpi + '</strong>, 그레이스케일 <strong>' + yn(c.grayscale) + '</strong>, 변환 스레드 <strong>' + c.max_workers + '개</strong>예요.</p>' +
          (c.grayscale ? '<p class="small">회색조로 바꾸면 색 정보가 빠져 메모리를 덜 써요.</p>'
            : '<p class="small">accurate 모드는 색을 그대로 둬요.</p>') +
          '<pre class="cr-code" tabindex="0"><code>' + esc('images = convert_from_path(\n    pdf_path,\n    dpi=config[\'dpi\'],              # ' + c.dpi + '\n    grayscale=config[\'grayscale\'],  # ' + (c.grayscale ? 'True' : 'False') + '\n    thread_count=config[\'max_workers\']  # ' + c.max_workers + '\n)') + '</code></pre>' +
          pagesHTML(c.grayscale, engine() === 'OEMER' ? (c.skip_deskew ? '기울기 보정 생략(OEMER)' : '기울기 보정은 OEMER가 인식 때 수행') : '');
      },
      // 2 엔진 선택
      function () {
        var e = engine();
        function row(on, cond, result, detail) {
          return '<li class="cr-branch' + (on ? ' is-on' : '') + '"><span class="cr-branch-mark" aria-hidden="true">' + (on ? '✓' : '·') + '</span>' +
            '<div><strong>' + cond + '</strong> → ' + result + (on ? ' <span class="cr-pick">선택됨</span>' : '') + '<br><span class="small muted">' + detail + '</span></div></li>';
        }
        return '<h4>3. OMR 엔진 선택</h4>' +
          '<p>서버가 뜰 때 두 엔진이 설치돼 있는지 확인해 두고, 변환할 때 아래 순서로 골라요. 위 체크박스로 설치 상태를 바꿔 보세요.</p>' +
          '<ol class="cr-branches">' +
            row(e === 'Audiveris', 'Audiveris 있음', 'Audiveris', '<code>audiveris -batch -export -output &lt;폴더&gt; &lt;이미지&gt;</code> 실행, 최대 300초. 결과 .mxl/.xml을 읽어 후처리해요.') +
            row(e === 'OEMER', 'Audiveris 없음, OEMER 있음', 'OEMER (폴백)', 'ONNX Runtime CPU 모드로 실행. 메모리를 많이 써서 페이지를 하나씩 순서대로 처리해요.') +
            row(!e, '둘 다 없음', '샘플 MusicXML', '오류 대신 빈 샘플 악보와 "엔진을 설치하라"는 안내 메시지를 돌려줘요.') +
          '</ol>' +
          '<p class="small muted">워커 수 계산: ' + (state.audiveris ? 'Audiveris 있음 → max(2, ' + state.cpu + ' − 1) = ' + defaultWorkers() : 'Audiveris 없음 → 1') +
          (state.mode === 'accurate' ? ' (accurate 모드는 항상 1)' : '') + '</p>';
      },
      // 3 인식
      function () {
        var e = engine();
        if (!e) return '<h4>4. 인식</h4><p>엔진이 없어서 인식을 건너뛰고 빈 샘플 악보를 만들어요(처리한 페이지 0쪽).</p>';
        return '<h4>4. 인식 (' + e + ')</h4>' +
          '<p>페이지 이미지를 한 쪽씩 순서대로 엔진에 넣어 페이지마다 MusicXML을 받아요. 각 페이지 결과는 마디 번호가 1부터 다시 시작해요.</p>' +
          (e === 'OEMER' ? '<p class="small">OEMER는 ONNX Runtime을 CPU 전용, 스레드 1개로 설정해 메모리 사용량을 줄여요.</p>' : '') +
          '<p class="small muted">이 데모의 인식 결과는 미리 만들어 둔 것이에요. 2쪽 마지막 마디의 2분음표를 엔진이 놓쳤다고 가정했어요(표시한 부분).</p>' +
          '<div class="cr-two">' +
            '<figure><figcaption><code>page_0.xml</code> · 마디 1~4</figcaption>' + scoreSVG(PAGE1_RAW, { label: '1쪽 인식 결과 1~4마디' }) + '</figure>' +
            '<figure><figcaption><code>page_1.xml</code> · 마디 1~4 (번호가 다시 1부터)</figcaption>' + scoreSVG(PAGE2_RAW, { missing: { 3: true }, label: '2쪽 인식 결과 1~4마디. 4마디 끝의 음표가 빠짐' }) + '</figure>' +
          '</div>';
      },
      // 4 후처리
      function () {
        var e = engine();
        if (!e) return '<h4>5. MusicXML 후처리</h4><p>인식 결과가 없어서 후처리도 건너뛰어요.</p>';
        var merge = mergeCard();
        if (e === 'OEMER') {
          return '<h4>5. MusicXML 후처리</h4>' +
            '<p class="note small">원본 코드에서 반복구간 복구와 마디 길이 검증(<code>clean_musicxml</code>)은 Audiveris 결과에 연결돼 있어요. OEMER 결과는 이 단계를 건너뛰고 페이지 병합만 해요. Audiveris를 켜고 다시 보세요.</p>' + merge;
        }
        var dur = fixDurations(PAGE2_RAW);
        var v = fixVolta(VOLTA_RAW);
        var d = dur.log[0];
        var beforeLines = measureLines(PAGE2_RAW[3], 4, false);
        var afterLines = measureLines(dur.measures[3], 4, false);
        return '<h4>5. MusicXML 후처리</h4>' +
          '<p>엔진 결과에서 자주 틀리는 부분을 규칙으로 고쳐요. 페이지마다 아래 ①②를 적용한 뒤 ③에서 합쳐요.</p>' +
          '<div class="cr-cards">' +
          '<section class="cr-card" aria-labelledby="cr-c1"><h5 id="cr-c1">① 반복구간(볼타) 복구</h5>' +
            '<p class="small">도돌이표(<code>repeat backward</code>) 다음 마디에 2번 엔딩을 붙이고, 그 마디의 <strong>첫 두 음</strong>(화음이면 가장 높은 음)과 같은 음으로 시작하는 마디를 도돌이표 마디부터 앞쪽 ' + SCAN_PREVIOUS_MEASURES + '마디 안에서 찾아 1번 엔딩 시작을 붙여요. 못 찾으면 바로 앞 마디에 붙여요.</p>' +
            '<p class="small muted">「환희의 송가」 샘플에는 도돌이표가 없어서, 같은 규칙을 개념 예시 4마디에 돌린 결과예요.</p>' +
            '<div class="cr-ba"><figure><figcaption>전: 엔진 결과</figcaption>' + voltaSVG(VOLTA_RAW, '후처리 전: 마디 3에 도돌이표, 마디 4에 1번 엔딩 표시가 잘못 붙어 있음') + '</figure>' +
            '<figure><figcaption>후: 규칙 적용</figcaption>' + voltaSVG(v.measures, '후처리 후: 마디 3에 1번 엔딩, 마디 4에 2번 엔딩') + '</figure></div>' +
            '<ol class="small cr-log">' + v.log.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol>' +
          '</section>' +
          '<section class="cr-card" aria-labelledby="cr-c2"><h5 id="cr-c2">② 마디 길이 검증과 쉼표 삽입</h5>' +
            '<p class="small">마디 길이는 <code>divisions × beats × (4 / beat-type)</code> = ' + DIVISIONS + ' × 4 × (4 / 4) = <strong>' + d.r.expected + '</strong>이어야 해요. ' +
            '2쪽 4마디는 음표 길이 합이 <strong>' + d.r.actual + '</strong>라서 <strong>' + d.r.missing + '</strong>만큼 모자라요. 모자란 길이가 divisions × 2 이상이라 <strong>2분쉼표(' + d.r.restType + ')</strong>를 마디 끝에 넣어요.</p>' +
            '<p class="small muted">빠진 음을 되살리는 게 아니라, 마디 길이를 맞춰 악보가 깨지지 않게 하는 처리예요. 길이가 넘치는 마디는 온쉼표를 2분쉼표로 줄이고, 쉼표만 있는 빈 마디는 지워요.</p>' +
            '<div class="cr-ba"><figure><figcaption>전: 길이 ' + d.r.actual + ' / ' + d.r.expected + '</figcaption>' + scoreSVG([PAGE2_RAW[3]], { perLine: 1, numStart: 4, missing: { 0: true }, label: '후처리 전 마디: 점4분음표 D, 8분음표 C, 뒤가 비어 있음' }) +
              '<pre class="cr-code cr-code-sm" tabindex="0"><code>' + xmlHTML(beforeLines.slice(-7)) + '</code></pre></figure>' +
            '<figure><figcaption>후: 길이 ' + d.r.expected + ' / ' + d.r.expected + '</figcaption>' + scoreSVG([dur.measures[3]], { perLine: 1, numStart: 4, final: true, hl: { '0:2': true }, label: '후처리 후 마디: 끝에 2분쉼표가 들어감' }) +
              '<pre class="cr-code cr-code-sm" tabindex="0"><code>' + xmlHTML(afterLines.slice(-13)) + '</code></pre></figure></div>' +
          '</section>' + merge +
          '</div>';
      },
      // 5 결과
      function () {
        var e = engine();
        if (!e) {
          return '<h4>6. 결과</h4><p>엔진이 없을 때는 아래 같은 샘플 악보(온음표 C 하나)와 안내 메시지를 돌려줘요.</p>' +
            '<pre class="cr-code" tabindex="0"><code>' + esc('{\n  "success": true,\n  "pages_processed": 0,\n  "message": "No OMR engine available. Install OEMER or Audiveris"\n}') + '</code></pre>';
        }
        var final = finalMeasures();
        var lines = [
          { t: '<?xml version="1.0" encoding="UTF-8"?>' },
          { t: '<score-partwise version="3.1">' },
          { t: '  <part-list>' }, { t: '    <score-part id="P1"><part-name>Music</part-name></score-part>' }, { t: '  </part-list>' },
          { t: '  <part id="P1">' }
        ];
        final.forEach(function (m, i) { lines = lines.concat(measureLines(m, i + 1, i === 0)); });
        lines.push({ t: '  </part>' }, { t: '</score-partwise>' });
        // 원문 일부: 머리 + 1마디 + … + 8마디
        var firstEnd = 0, lastStart = 0;
        lines.forEach(function (l, i) {
          if (!firstEnd && l.t === '    </measure>') firstEnd = i;
          if (l.t === '    <measure number="8">') lastStart = i;
        });
        var excerpt = lines.slice(0, firstEnd + 1).concat([{ t: '    <!-- 2~7마디 생략 -->' }], lines.slice(lastStart));
        var hl = {};
        if (e === 'Audiveris') hl['7:2'] = true;
        var check = checkDuration(final[7]);
        return '<h4>6. 결과</h4>' +
          '<p>합친 MusicXML을 S3에 올리고, 앱은 24시간 동안 유효한 Presigned URL로 내려받아요(S3를 쓸 때 응답에는 XML 본문 대신 URL이 들어가요).</p>' +
          (e === 'Audiveris'
            ? '<p class="small">8마디 끝은 후처리로 넣은 2분쉼표예요(색으로 표시). 원래 악보의 2분음표 C를 엔진이 놓친 자리예요.</p>'
            : '<p class="note note-warn small">OEMER 경로는 후처리를 하지 않아서 8마디 길이가 ' + check.actual + ' / ' + check.expected + '로 모자란 채 남아요.</p>') +
          '<div class="cr-result">' +
            '<figure><figcaption>MusicXML 원문 일부</figcaption><pre class="cr-code cr-code-tall" tabindex="0"><code>' + xmlHTML(excerpt) + '</code></pre></figure>' +
            '<figure><figcaption>같은 MusicXML을 그린 악보 (직접 만든 SVG)</figcaption>' +
              scoreSVG(final, { final: true, hl: hl, missing: e === 'Audiveris' ? null : { 7: true }, label: '변환 결과 악보 8마디' + (e === 'Audiveris' ? '. 8마디 끝에 2분쉼표' : '. 8마디 끝이 비어 있음') }) +
            '</figure>' +
          '</div>';
      }
    ];

    function finalMeasures() {
      var p2 = engine() === 'Audiveris' ? fixDurations(PAGE2_RAW).measures : clone(PAGE2_RAW);
      return clone(PAGE1_RAW).concat(p2);
    }

    function mergeCard() {
      var rows = '';
      for (var i = 0; i < 4; i++) rows += '<tr><td>1쪽</td><td>' + (i + 1) + '</td><td>' + (i + 1) + '</td></tr>';
      for (var j = 0; j < 4; j++) rows += '<tr class="is-on"><td>2쪽</td><td>' + (j + 1) + '</td><td><strong>' + (4 + j + 1) + '</strong></td></tr>';
      return '<section class="cr-card" aria-labelledby="cr-c3"><h5 id="cr-c3">③ 다중 페이지 병합</h5>' +
        '<p class="small">첫 페이지를 바탕으로, 다음 페이지의 마디를 첫 파트 뒤에 붙이면서 마디 번호를 앞 페이지 마지막 번호(4) 다음부터 이어 매겨요.</p>' +
        '<div class="cr-table-wrap" tabindex="0" role="region" aria-label="병합 전후 마디 번호 표"><table class="cr-table cr-table-sm"><caption class="sr-only">병합 전후 마디 번호</caption>' +
        '<thead><tr><th scope="col">페이지</th><th scope="col">인식 때 번호</th><th scope="col">병합 후 번호</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '</section>';
    }

    function render() {
      renderTable();
      stepBtns.forEach(function (b, i) {
        if (i === state.step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
        b.classList.toggle('is-done', i < state.step);
      });
      stage.innerHTML = stepRender[state.step]();
      root.querySelector('[data-act="prev"]').disabled = state.step === 0;
      root.querySelector('[data-act="next"]').disabled = state.step === STEPS.length - 1;
    }

    function stop() {
      if (state.timer) { clearInterval(state.timer); state.timer = null; }
      playBtn.setAttribute('aria-pressed', 'false');
      playBtn.textContent = '▶ 처음부터 자동 재생';
    }
    function go(i) { state.step = Math.max(0, Math.min(STEPS.length - 1, i)); render(); }

    root.addEventListener('change', function (ev) {
      var t = ev.target;
      if (t.name === uid + '-mode') state.mode = t.value;
      else if (t.getAttribute('data-engine')) state[t.getAttribute('data-engine')] = t.checked;
      else if (t.id === uid + '-cpu') state.cpu = parseInt(t.value, 10);
      render();
    });
    root.addEventListener('click', function (ev) {
      var b = ev.target.closest('button');
      if (!b || !root.contains(b)) return;
      if (b.hasAttribute('data-step')) { stop(); go(parseInt(b.getAttribute('data-step'), 10)); return; }
      var act = b.getAttribute('data-act');
      if (act === 'prev') { stop(); go(state.step - 1); }
      else if (act === 'next') { stop(); go(state.step + 1); }
      else if (act === 'play') {
        if (state.timer) { stop(); return; }
        go(0);
        playBtn.setAttribute('aria-pressed', 'true');
        playBtn.textContent = '■ 자동 재생 멈추기';
        state.timer = setInterval(function () {
          if (state.step >= STEPS.length - 1) { stop(); return; }
          go(state.step + 1);
        }, reduceMotion ? 6000 : 3500);
      }
    });

    render();
  }

  /* =================================================================
   *  데모 2: 푸시부터 배포까지
   * ================================================================= */
  var CI = 'ai.gitlab-ci.yml';
  var NODES = [
    { id: 'push', title: '코드 푸시', sub: 'ai 브랜치', x: 40, y: 18, w: 280,
      what: 'AI 서버 담당 브랜치(<code>ai</code>)에 커밋이 푸시되면 파이프라인이 시작돼요. 파이프라인은 <strong>build</strong>와 <strong>deploy</strong> 두 스테이지예요.',
      why: '이미지 태그로 쓸 값을 커밋 해시에서 바로 가져와, 어떤 커밋이 빌드·배포됐는지 이미지 이름만 보고 알 수 있게 했어요.',
      code: 'stages:\n  - build\n  - deploy\n\nvariables:\n  DOCKER_REGISTRY: <레지스트리>\n  IMAGE_TAG: $CI_COMMIT_SHORT_SHA\n  KUBE_NAMESPACE: <네임스페이스>',
      src: [CI] },
    { id: 'rules', title: '변경 감지', sub: 'rules: changes', x: 40, y: 82, w: 280,
      what: '빌드 잡은 <code>ai/ai-server/</code> 아래 파일이 바뀐 커밋에서만 자동으로 돌아요. 배포 잡은 여기에 <code>ai/k8s/</code> 매니페스트와 CI 설정 파일 변경도 감지해요. 해당 파일이 안 바뀌었으면 잡을 수동 실행 버튼으로만 남겨 둬요.',
      why: '백엔드·모바일이나 문서만 바뀐 커밋 때문에 Audiveris까지 들어간 큰 AI 이미지를 다시 빌드·배포하지 않게 했어요. 파트마다 자기 서비스만 독립적으로 배포돼요.',
      code: 'rules:\n  - if: \'$CI_COMMIT_BRANCH == "ai"\'\n    changes:\n      - ai/ai-server/**/*\n    when: always\n  - if: \'$CI_COMMIT_BRANCH == "ai"\'\n    when: manual\n    allow_failure: true',
      src: [CI] },
    { id: 'build', title: '이미지 빌드', sub: 'docker build --no-cache', x: 40, y: 168, w: 280, group: 'build',
      what: 'Docker-in-Docker 환경에서 AI 서버 이미지를 캐시 없이 새로 빌드해요. 이미지는 <code>python:3.11-slim</code> 위에 PDF 변환용 poppler와 Audiveris 5.7.1을 설치하고, Audiveris 실행 파일이 없으면 빌드를 실패시켜요.',
      why: '엔진이 빠진 이미지가 배포되는 일을 빌드 단계에서 막았어요. 백엔드는 멀티 스테이지 빌드로 Gradle(JDK 21) 단계에서 jar만 만들고, 실행 이미지는 JRE(Alpine)와 jar만 담아 root가 아닌 전용 사용자로 실행해요.',
      code: '# ' + CI + '\n- cd ai/ai-server\n- docker build --no-cache -t $DOCKER_REGISTRY/crescendo-ai-server:$IMAGE_TAG .\n\n# backend/Dockerfile\nFROM gradle:8.10-jdk21 AS builder\nRUN gradle clean bootJar --no-daemon -x test\nFROM eclipse-temurin:21-jre-alpine\nCOPY --from=builder /app/build/libs/*.jar app.jar\nUSER spring:spring',
      src: [CI, 'ai/ai-server/Dockerfile', 'backend/Dockerfile'] },
    { id: 'tag', title: '태깅 · 푸시', sub: '커밋 SHA + latest', x: 40, y: 228, w: 280, group: 'build',
      what: '같은 이미지에 커밋 짧은 해시 태그와 <code>latest</code> 태그를 함께 붙여 컨테이너 레지스트리에 둘 다 푸시해요.',
      why: '커밋 해시 태그로 버전을 추적하고, 배포 매니페스트는 <code>latest</code>를 가리키게 해서 배포 때마다 매니페스트를 고치지 않아도 되게 했어요.',
      code: '- docker tag <레지스트리>/crescendo-ai-server:$IMAGE_TAG \\\n             <레지스트리>/crescendo-ai-server:latest\n- docker push <레지스트리>/crescendo-ai-server:$IMAGE_TAG\n- docker push <레지스트리>/crescendo-ai-server:latest',
      src: [CI] },
    { id: 'secret', title: '시크릿 갱신', sub: 'dry-run → apply', x: 40, y: 330, w: 280, group: 'deploy',
      what: '배포 잡은 kubectl 이미지에서 CI 변수로 받은 kubeconfig로 클러스터에 접속해요. 레지스트리 접속용 시크릿을 <code>--dry-run=client</code>로 YAML만 만든 뒤 <code>apply</code> 해서, 없으면 만들고 있으면 덮어써요.',
      why: '토큰이 바뀌어도 배포할 때마다 시크릿이 최신 값으로 맞춰지고, "이미 있음" 오류로 잡이 실패하지 않아요. 토큰·계정 값은 저장소가 아니라 CI 변수에만 있어요. DB 비밀번호 같은 앱 설정도 매니페스트에 값을 쓰지 않고 Secret을 참조(<code>secretKeyRef</code>)해요.',
      code: '- kubectl create secret docker-registry <레지스트리 시크릿>\n    --docker-username=$REGISTRY_USER\n    --docker-password=$REGISTRY_TOKEN\n    -n $KUBE_NAMESPACE\n    --dry-run=client -o yaml | kubectl apply -f -',
      src: [CI, 'k8s/backend/deployment.yaml'] },
    { id: 'apply', title: '매니페스트 적용', sub: 'kubectl apply', x: 40, y: 390, w: 280, group: 'deploy',
      what: 'AI 서버 Deployment · Service와 Ingress 매니페스트를 적용한 뒤, <code>app=ai-server</code> 파드를 지워 새로 뜨게 해요.',
      why: '매니페스트가 <code>latest</code> 태그와 <code>imagePullPolicy: Always</code>를 써서 이미지가 바뀌어도 매니페스트는 그대로예요. 파드를 지우면 Deployment가 새 파드를 만들며 새 이미지를 받아 와요. AI 서버는 Recreate 전략이라 기존 파드를 내린 뒤 새 파드를 띄워, 메모리를 많이 쓰는 AI 서버 두 개가 동시에 뜨지 않아요.',
      code: '- kubectl apply -f ai/k8s/ai-server/\n- kubectl apply -f ai/k8s/ingress.yaml\n- kubectl delete pod -l app=ai-server -n $KUBE_NAMESPACE --wait=false\n\n# ai/k8s/ai-server/deployment.yaml\nstrategy:\n  type: Recreate  # Rolling Update 대신 Recreate 사용',
      src: [CI, 'ai/k8s/ai-server/deployment.yaml'] },
    { id: 'rollout', title: '롤아웃 확인', sub: 'rollout status · 8분', x: 40, y: 450, w: 280, group: 'deploy',
      what: '<code>kubectl rollout status</code>로 새 파드가 준비될 때까지 최대 8분 기다려요. 그 안에 준비되지 않으면 잡이 실패해서 파이프라인에 바로 드러나요.',
      why: '이미지를 올린 것으로 끝내지 않고 서비스가 실제로 준비된 것까지 확인해야 배포 성공으로 봐요. 배포 뒤 서버가 응답하지 않으면 liveness 프로브가 컨테이너를 다시 시작해 자동으로 복구돼요.',
      code: '- kubectl rollout status deployment/ai-server -n $KUBE_NAMESPACE --timeout=8m',
      src: [CI] },
    { id: 'ingress', title: 'Ingress (TLS)', sub: 'NGINX + cert-manager', x: 70, y: 560, w: 220,
      what: 'NGINX Ingress가 운영 도메인으로 들어온 요청을 경로로 나눠요. <code>/api</code>, <code>/swagger-ui</code>, <code>/v3/api-docs</code>는 백엔드(8080), <code>/ai</code>는 AI 서버(8000)로 보내요. 백엔드용과 AI 서버용 Ingress를 따로 둬서 각 파트의 배포가 서로의 설정을 건드리지 않아요.',
      why: 'cert-manager의 Let\'s Encrypt 발급자를 어노테이션으로 연결해 TLS 인증서를 자동으로 발급·갱신해요. 인증서 만료를 손으로 챙기지 않아도 돼요.',
      code: 'metadata:\n  annotations:\n    cert-manager.io/cluster-issuer: letsencrypt-prod\nspec:\n  ingressClassName: nginx\n  tls:\n  - hosts: [<운영 도메인>]\n  rules:\n  - host: <운영 도메인>\n    http:\n      paths:\n      - path: /ai        # → ai-server-service:8000\n      - path: /api       # → crescendo-backend-service:8080',
      src: ['k8s/ingress.yaml', 'ai/k8s/ingress.yaml'] },
    { id: 'backend', title: 'Backend', sub: '512Mi ~ 1Gi · 파드 2개', x: 14, y: 640, w: 160,
      what: 'Spring Boot 백엔드를 파드 2개로 띄워요. 파드마다 메모리 512Mi를 보장하고 1Gi까지, CPU는 250m ~ 500m를 쓰게 했어요. DB 계정, JWT 키 등은 Secret에서 환경 변수로 넣어요.',
      why: 'JVM 옵션 <code>-XX:MaxRAMPercentage=75.0</code>으로 힙 크기를 컨테이너 메모리 한도에 맞춰, 한도 안에서 동작하게 했어요.',
      code: 'replicas: 2\nresources:\n  requests:\n    memory: "512Mi"\n    cpu: "250m"\n  limits:\n    memory: "1Gi"\n    cpu: "500m"\n\n# backend/Dockerfile\nENV JAVA_OPTS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -XX:+UseG1GC"',
      src: ['k8s/backend/deployment.yaml', 'backend/Dockerfile'] },
    { id: 'ai', title: 'AI Server', sub: '6Gi ~ 12Gi · 파드 1개', x: 186, y: 640, w: 160,
      what: 'Flask AI 서버(악보 변환 등)를 파드 1개로 띄워요. 메모리 6Gi를 보장하고 12Gi까지, CPU는 1 ~ 2코어예요. 성능 모드는 <code>PERFORMANCE_MODE=balanced</code>, GPU는 쓰지 않아요. 업로드·결과 파일은 파드 안 임시 볼륨(emptyDir)에 두고 최종 결과는 S3로 보내요.',
      why: '인식 엔진이 메모리를 많이 써서 요청량(requests)을 크게 잡아 여유가 있는 노드에만 배치되게 하고, 한도(limits)로 다른 서비스의 메모리를 침범하지 않게 했어요.',
      code: 'replicas: 1\nenv:\n- name: PERFORMANCE_MODE\n  value: "balanced"\n- name: USE_GPU\n  value: "False"\nresources:\n  requests:\n    memory: "6Gi"\n    cpu: "1000m"\n  limits:\n    memory: "12Gi"\n    cpu: "2000m"',
      src: ['ai/k8s/ai-server/deployment.yaml'] },
    { id: 'probe-be', title: '프로브 3종', sub: 'startup · liveness · readiness', x: 14, y: 716, w: 160,
      what: '세 프로브 모두 8080 포트 TCP 연결로 확인해요. startup은 60초 뒤부터 10초 간격으로 18번 실패까지 기다리고, liveness는 120초 뒤부터 10초 간격, readiness는 90초 뒤부터 5초 간격으로 확인해요.',
      why: 'startup 프로브가 성공하기 전에는 liveness · readiness가 돌지 않아서, 시작이 느린 Spring Boot가 뜨는 도중에 재시작되지 않아요. readiness가 통과한 파드에만 요청이 가요.',
      code: 'startupProbe:\n  tcpSocket: { port: 8080 }\n  initialDelaySeconds: 60\n  periodSeconds: 10\n  failureThreshold: 18\nlivenessProbe:\n  tcpSocket: { port: 8080 }\n  initialDelaySeconds: 120\n  periodSeconds: 10\nreadinessProbe:\n  tcpSocket: { port: 8080 }\n  initialDelaySeconds: 90\n  periodSeconds: 5',
      src: ['k8s/backend/deployment.yaml'] },
    { id: 'probe-ai', title: '프로브 2종', sub: 'liveness · readiness', x: 186, y: 716, w: 160,
      what: '두 프로브 모두 HTTP <code>GET /ai/omr/health</code>로 확인해요. liveness는 60초 뒤부터 30초 간격(제한 10초), readiness는 30초 뒤부터 10초 간격(제한 5초)이고 둘 다 3번 실패하면 실패로 봐요.',
      why: '준비 안 된 AI 서버로는 요청이 가지 않고, 응답이 멈추면 컨테이너를 다시 시작해요. AI 서버 매니페스트에는 startup 프로브가 없고, liveness 첫 확인을 60초 뒤로 늦춰 기동 시간을 줘요.',
      code: 'livenessProbe:\n  httpGet: { path: /ai/omr/health, port: 8000 }\n  initialDelaySeconds: 60\n  periodSeconds: 30\n  timeoutSeconds: 10\n  failureThreshold: 3\nreadinessProbe:\n  httpGet: { path: /ai/omr/health, port: 8000 }\n  initialDelaySeconds: 30\n  periodSeconds: 10\n  timeoutSeconds: 5\n  failureThreshold: 3',
      src: ['ai/k8s/ai-server/deployment.yaml'] }
  ];
  var NODE_H = 44;

  function cicdSVG() {
    var W = 360, H = 778;
    var byId = {};
    NODES.forEach(function (n) { byId[n.id] = n; });
    function cx(n) { return n.x + n.w / 2; }
    function arrow(x1, y1, x2, y2, dashed) {
      return '<line class="cr-arrow' + (dashed ? ' is-dashed' : '') + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + (y2 - 2) + '" marker-end="url(#cr-ah)"/>';
    }
    var s = '<svg class="cr-cicd" viewBox="0 0 ' + W + ' ' + H + '" aria-labelledby="cr-cicd-title">' +
      '<title id="cr-cicd-title">코드 푸시부터 Kubernetes 배포까지의 흐름과 클러스터 구성 다이어그램</title>' +
      '<defs><marker id="cr-ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="cr-ahead" d="M0 0 L10 5 L0 10 z"/></marker></defs>';
    // 스테이지 / 클러스터 묶음
    s += '<rect class="cr-group" x="24" y="140" width="312" height="140" rx="10"/><text class="cr-gtitle" x="36" y="160">build 스테이지</text>';
    s += '<rect class="cr-group" x="24" y="302" width="312" height="202" rx="10"/><text class="cr-gtitle" x="36" y="322">deploy 스테이지</text>';
    s += '<rect class="cr-group is-cluster" x="4" y="530" width="352" height="240" rx="12"/><text class="cr-gtitle" x="16" y="550">Kubernetes 클러스터</text>';
    var seq = ['push', 'rules', 'build', 'tag', 'secret', 'apply', 'rollout'];
    for (var i = 0; i < seq.length - 1; i++) {
      var a = byId[seq[i]], b = byId[seq[i + 1]];
      s += arrow(cx(a), a.y + NODE_H, cx(b), b.y);
    }
    var ro = byId.rollout, ing = byId.ingress, be = byId.backend, ai = byId.ai;
    s += arrow(cx(ro), ro.y + NODE_H, cx(ro), 530, true);
    s += arrow(cx(ing) - 40, ing.y + NODE_H, cx(be), be.y);
    s += arrow(cx(ing) + 40, ing.y + NODE_H, cx(ai), ai.y);
    s += '<text class="cr-elabel" x="' + (cx(be) - 6) + '" y="' + (be.y - 12) + '" text-anchor="end">/api</text>';
    s += '<text class="cr-elabel" x="' + (cx(ai) + 6) + '" y="' + (ai.y - 12) + '">/ai</text>';
    s += '<line class="cr-link" x1="' + cx(be) + '" y1="' + (be.y + NODE_H) + '" x2="' + cx(be) + '" y2="716"/>';
    s += '<line class="cr-link" x1="' + cx(ai) + '" y1="' + (ai.y + NODE_H) + '" x2="' + cx(ai) + '" y2="716"/>';
    NODES.forEach(function (n) {
      s += '<g class="cr-node" data-node="' + n.id + '" tabindex="0" role="button" aria-pressed="false" aria-label="' + esc(n.title + ', ' + n.sub) + '">' +
        '<rect x="' + n.x + '" y="' + n.y + '" width="' + n.w + '" height="' + NODE_H + '" rx="8"/>' +
        '<text class="cr-ntitle" x="' + cx(n) + '" y="' + (n.y + 19) + '">' + esc(n.title) + '</text>' +
        '<text class="cr-nsub" x="' + cx(n) + '" y="' + (n.y + 35) + '">' + esc(n.sub) + '</text></g>';
    });
    return s + '</svg>';
  }

  function initCICD(root) {
    root.innerHTML =
      '<p class="small muted">노드를 누르거나, Tab으로 옮겨 가 Enter · Space로 고르면 오른쪽(좁은 화면은 아래) 설명이 바뀌어요. ↑ ↓ 키로 노드 사이를 이동할 수 있어요.</p>' +
      '<div class="cr-cicd-layout">' +
        '<div class="cr-cicd-fig">' + cicdSVG() + '</div>' +
        '<div class="cr-panel" tabindex="-1" aria-live="polite"></div>' +
      '</div>' +
      '<p class="small muted cr-cicd-foot">코드 블록은 원본 설정의 일부를 줄여 옮긴 것이고, 레지스트리 계정 · 도메인 · 네임스페이스 · 시크릿 이름과 변수 이름은 일반화했어요. 공개 저장소에는 AI 서버용 파이프라인(<code>ai.gitlab-ci.yml</code>)만 있어서, 위쪽 빌드 · 배포 흐름은 이 파일 기준이에요. 백엔드는 <code>backend/Dockerfile</code>과 <code>k8s/backend/</code> 매니페스트를 근거로 그렸어요.</p>';
    var panel = root.querySelector('.cr-panel');
    var nodes = Array.prototype.slice.call(root.querySelectorAll('.cr-node'));
    var byId = {};
    NODES.forEach(function (n) { byId[n.id] = n; });

    function select(id, fromUser) {
      var n = byId[id];
      nodes.forEach(function (g) {
        var on = g.getAttribute('data-node') === id;
        g.setAttribute('aria-pressed', String(on));
        g.classList.toggle('is-on', on);
      });
      panel.innerHTML =
        '<h4>' + esc(n.title) + ' <span class="small muted">' + esc(n.sub) + '</span></h4>' +
        '<h5>무엇을 하나</h5><p>' + n.what + '</p>' +
        '<h5>왜 이렇게 했나</h5><p>' + n.why + '</p>' +
        '<pre class="cr-code cr-code-sm" tabindex="0"><code>' + esc(n.code) + '</code></pre>' +
        '<p class="small muted cr-src">근거: ' + n.src.map(function (p) { return '<code>' + esc(p) + '</code>'; }).join(', ') + '</p>';
      if (fromUser && window.matchMedia && !window.matchMedia('(min-width: 880px)').matches) {
        var r = panel.getBoundingClientRect();
        if (r.top > window.innerHeight - 80 || r.bottom < 0) panel.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      }
    }

    root.addEventListener('click', function (ev) {
      var g = ev.target.closest && ev.target.closest('.cr-node');
      if (g) select(g.getAttribute('data-node'), true);
    });
    root.addEventListener('keydown', function (ev) {
      var g = ev.target.closest && ev.target.closest('.cr-node');
      if (!g) return;
      var i = nodes.indexOf(g);
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); select(g.getAttribute('data-node'), true); }
      else if (ev.key === 'ArrowDown' || ev.key === 'ArrowRight') { ev.preventDefault(); nodes[(i + 1) % nodes.length].focus(); }
      else if (ev.key === 'ArrowUp' || ev.key === 'ArrowLeft') { ev.preventDefault(); nodes[(i - 1 + nodes.length) % nodes.length].focus(); }
      else if (ev.key === 'Home') { ev.preventDefault(); nodes[0].focus(); }
      else if (ev.key === 'End') { ev.preventDefault(); nodes[nodes.length - 1].focus(); }
    });
    select('rules', false);
  }

  function init() {
    var omr = document.querySelector('[data-omr-root]');
    if (omr) initOMR(omr);
    var cicd = document.querySelector('[data-cicd-root]');
    if (cicd) initCICD(cicd);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
