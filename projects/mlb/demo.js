/* MLB 승부 예측 · 정적 대시보드 데모
 * - data/predictions-2026-07-19.json, data/research.json 만 읽는다 (서버, API 호출 없음)
 * - 값은 원본 저장소(g9g9g/mlb_data_pipeLine)의 파일에서 옮긴 그대로 쓰고 새로 계산하지 않는다
 * - 차트 라이브러리 없이 DOM + SVG
 */
(function () {
  'use strict';
  var SVGNS = 'http://www.w3.org/2000/svg';
  var root = document.getElementById('demo');
  if (!root) return;

  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') el.textContent = attrs[k];
      else if (k === 'class') el.className = attrs[k];
      else el.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function s(tag, attrs, text) {
    var el = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    if (text != null) el.textContent = text;
    return el;
  }
  function ref(n) { return h('span', { class: 'mlb-ref', title: '출처: PROGRESS.md ' + n + '번', text: 'PROGRESS ' + n + '번' }); }
  function slot(name) { return root.querySelector('[data-mlb-slot="' + name + '"]'); }
  function fill(name, nodes) {
    var el = slot(name);
    el.className = 'mlb-panel';
    el.textContent = '';
    nodes.forEach(function (n) { if (n) el.appendChild(n); });
  }

  /* ---------------- 1. 예측 카드 ---------------- */
  function renderPredictions(data) {
    var state = { sort: 'time', ko: true };
    var games = data.games.map(function (g, i) { g._i = i; return g; });

    var sortSel = h('select', { id: 'mlb-sort' }, [
      h('option', { value: 'time', text: '시작 시간순' }),
      h('option', { value: 'prob', text: '홈 승률 높은 순' }),
      h('option', { value: 'close', text: '접전 순 (50%에 가까운 순)' })
    ]);
    var langBtn = h('button', { type: 'button', class: 'btn btn-sm', 'aria-pressed': 'true' }, ['팀 이름: 한글']);
    var grid = h('ul', { class: 'mlb-games', 'aria-label': '경기별 예측' });
    var live = h('p', { class: 'sr-only', 'aria-live': 'polite' });

    function teamName(g, side) {
      return state.ko ? g[side + '_ko'] : g[side];
    }
    function draw() {
      var list = games.slice();
      if (state.sort === 'prob') list.sort(function (a, b) { return b.home_win_pct - a.home_win_pct || a._i - b._i; });
      else if (state.sort === 'close') list.sort(function (a, b) { return Math.abs(a.home_win_pct - 50) - Math.abs(b.home_win_pct - 50) || a._i - b._i; });
      grid.textContent = '';
      list.forEach(function (g) {
        var p = g.home_win_pct;
        var homePick = g.pick === 'home';
        var dh = g.doubleheader_game ? h('span', { class: 'badge', text: '더블헤더 ' + g.doubleheader_game + '차전' }) : null;
        var bar = h('div', { class: 'mlb-bar', role: 'img', 'aria-label': '홈 승률 ' + p + '%' }, [
          h('span', { class: 'mlb-bar-fill', style: 'width:' + p + '%' }),
          h('span', { class: 'mlb-bar-mid', 'aria-hidden': 'true' })
        ]);
        grid.appendChild(h('li', { class: 'mlb-game' + (homePick ? ' is-home' : ' is-away') }, [
          h('div', { class: 'mlb-game-top' }, [
            h('span', { class: 'small muted', text: '한국시간 ' + g.start_kst + ' · 현지(ET) ' + g.start_et }),
            dh
          ]),
          h('div', { class: 'mlb-matchup' }, [
            h('div', { class: 'mlb-team' + (homePick ? '' : ' is-pick') }, [
              h('span', { class: 'mlb-side', text: '원정' }),
              h('strong', { text: teamName(g, 'away') }),
              h('span', { class: 'small muted', text: '선발 ' + (g.away_sp || '미정') })
            ]),
            h('div', { class: 'mlb-team' + (homePick ? ' is-pick' : '') }, [
              h('span', { class: 'mlb-side', text: '홈' }),
              h('strong', { text: teamName(g, 'home') }),
              h('span', { class: 'small muted', text: '선발 ' + (g.home_sp || '미정') })
            ])
          ]),
          h('div', { class: 'mlb-prob' }, [
            h('span', { class: 'mlb-prob-num' }, [h('span', { class: 'small muted', text: '홈 승률 ' }), h('strong', { text: p.toFixed(1) + '%' })]),
            h('span', { class: 'mlb-pick', text: homePick ? '예측: 홈 승' : '예측: 원정 승' })
          ]),
          bar
        ]));
      });
    }
    sortSel.addEventListener('change', function () {
      state.sort = sortSel.value; draw();
      live.textContent = sortSel.options[sortSel.selectedIndex].text + '으로 정렬했어요.';
    });
    langBtn.addEventListener('click', function () {
      state.ko = !state.ko;
      langBtn.setAttribute('aria-pressed', String(state.ko));
      langBtn.textContent = state.ko ? '팀 이름: 한글' : '팀 이름: 영문';
      draw();
    });
    draw();

    var homeCount = games.filter(function (g) { return g.pick === 'home'; }).length;
    fill('pred', [
      h('div', { class: 'mlb-panel-head' }, [
        h('h3', { text: '샘플 하루: ' + data.date + ' 경기 예측' }),
        h('p', { class: 'small muted' }, [
          '저장소에 남아 있는 예측 기록은 이 하루치뿐이라 날짜 선택 없이 보여 줘요. 모델: ' + data.model + '. ',
          h('span', { class: 'mlb-ref', title: '출처: ' + data.source, text: '2026-07-19_prediction.csv/.txt' })
        ])
      ]),
      h('div', { class: 'mlb-controls' }, [
        h('label', { for: 'mlb-sort', class: 'small', text: '정렬' }), sortSel, langBtn
      ]),
      live,
      grid,
      h('p', { class: 'small muted mlb-foot', text: games.length + '경기 중 홈 승 예측 ' + homeCount + '경기, 원정 승 예측 ' + (games.length - homeCount) + '경기. 이 샘플 파일에는 실제 결과가 없어서 적중 여부는 표시하지 않아요. 원본 대시보드는 다음 날 결과와 자동 대조해 적중 여부를 표시해요.' })
    ]);
  }

  /* ---------------- 2. 실패한 실험 타임라인 ---------------- */
  var RESULT_LABEL = { none: '개선 없음', worse: '소폭 하락', improved: '개선' };
  function renderExperiments(r) {
    var ol = h('ol', { class: 'mlb-timeline' });
    r.experiments.forEach(function (e) {
      ol.appendChild(h('li', { class: 'mlb-exp is-' + e.result }, [
        h('div', { class: 'mlb-exp-head' }, [
          h('span', { class: 'mlb-exp-tag', text: RESULT_LABEL[e.result] }),
          ref(e.ref)
        ]),
        h('h4', { text: e.title }),
        h('p', { class: 'mlb-exp-auc' }, [h('span', { class: 'small muted', text: 'AUC ' }), e.auc]),
        h('p', { class: 'small', text: e.conclusion })
      ]));
    });
    var c = r.ceiling;
    var ul = h('ul', { class: 'small' });
    c.reasons.forEach(function (t) { ul.appendChild(h('li', { text: t })); });
    fill('exp', [
      h('div', { class: 'mlb-panel-head' }, [
        h('h3', { text: '성능을 올리려 했던 실험들' }),
        h('p', { class: 'small muted', text: 'PROGRESS.md에 적힌 순서대로예요. 홀드아웃 AUC는 문서에 적힌 값만 옮겼어요. 실제로 성능을 올린 건 Elo 재튜닝 하나였어요.' })
      ]),
      ol,
      h('div', { class: 'note mlb-ceiling' }, [
        h('h4', {}, ['결론: 성능 천장 ' + c.value + ' ', ref(c.ref)]),
        ul
      ])
    ]);
  }

  /* ---------------- 3. 성능 · 캘리브레이션 ---------------- */
  function featureChart(rows, key) {
    var W = 640, labelW = 150, top = 8, rowH = 30, barH = 18, right = 56;
    var H = top + rows.length * rowH + 30;
    var min = 0.5, max = 0.65;
    var x = function (v) { return labelW + (v - min) / (max - min) * (W - labelW - right); };
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'mlb-chart', role: 'img',
      'aria-label': '피처 구성별 ' + (key === 'holdout' ? '홀드아웃(2025)' : '테스트(2024)') + ' AUC 막대 그래프. 자세한 값은 아래 표에 있어요.' });
    [0.5, 0.55, 0.6, 0.65].forEach(function (t) {
      svg.appendChild(s('line', { x1: x(t), x2: x(t), y1: top - 4, y2: H - 24, class: 'mlb-grid' }));
      svg.appendChild(s('text', { x: x(t), y: H - 8, 'text-anchor': 'middle', class: 'mlb-axis' }, t.toFixed(2)));
    });
    rows.forEach(function (r, i) {
      var y = top + i * rowH;
      var cls = 'mlb-barrect' + (r.leak ? ' is-leak' : '') + (r.serving ? ' is-serving' : '');
      svg.appendChild(s('text', { x: labelW - 8, y: y + barH / 2 + 5, 'text-anchor': 'end', class: 'mlb-label' }, r.short));
      svg.appendChild(s('rect', { x: x(min), y: y, width: Math.max(0, x(r[key]) - x(min)), height: barH, rx: 3, class: cls }));
      svg.appendChild(s('text', { x: x(r[key]) + 6, y: y + barH / 2 + 5, class: 'mlb-val' }, r[key].toFixed(3) + (r.leak ? ' 누수' : '')));
    });
    return svg;
  }
  function featureTable(rows) {
    var tbody = h('tbody');
    rows.forEach(function (r) {
      tbody.appendChild(h('tr', {}, [h('th', { scope: 'row', text: r.label }), h('td', { text: r.test.toFixed(3) }), h('td', { text: r.holdout.toFixed(3) })]));
    });
    return h('div', { class: 'mlb-table-wrap' }, [h('table', { class: 'mlb-table' }, [
      h('thead', {}, [h('tr', {}, [h('th', { scope: 'col', text: '피처 구성' }), h('th', { scope: 'col', text: '테스트 2024' }), h('th', { scope: 'col', text: '홀드아웃 2025' })])]),
      tbody
    ])]);
  }
  function renderPerf(r) {
    var fs = r.featureSets, cal = r.calibration;
    var kpis = h('ul', { class: 'mlb-kpis' }, [
      h('li', { class: 'mlb-kpi' }, [h('span', { class: 'small muted', text: '홀드아웃(2025) AUC' }), h('strong', { text: '0.58' }),
        h('span', { class: 'small muted', text: '전체 피처 0.582 · lean 0.574' }), ref('9')]),
      h('li', { class: 'mlb-kpi' }, [h('span', { class: 'small muted', text: '캘리브레이션 오차(ECE)' }), h('strong', { text: '0.009' }),
        h('span', { class: 'small muted', text: '정확히는 0.0094' }), ref('19')]),
      h('li', { class: 'mlb-kpi' }, [h('span', { class: 'small muted', text: '예측 확률 범위' }), h('strong', { text: '26.98~76.50%' }),
        h('span', { class: 'small muted', text: '2021~2025, 12,274경기' }), ref('19')])
    ]);

    var chartBox = h('div', { class: 'mlb-chart-box' });
    var seg = h('div', { class: 'mlb-seg', role: 'group', 'aria-label': '평가 구간' });
    [['holdout', '홀드아웃 2025'], ['test', '테스트 2024']].forEach(function (o, i) {
      var b = h('button', { type: 'button', class: 'btn btn-sm', 'aria-pressed': String(i === 0), 'data-key': o[0], text: o[1] });
      b.addEventListener('click', function () {
        seg.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        chartBox.textContent = ''; chartBox.appendChild(featureChart(fs.rows, o[0]));
      });
      seg.appendChild(b);
    });
    chartBox.appendChild(featureChart(fs.rows, 'holdout'));

    var calList = h('ul', { class: 'mlb-cal' });
    cal.items.forEach(function (it) {
      calList.appendChild(h('li', {}, [
        h('span', { class: 'small muted', text: it.label }),
        h('strong', { text: it.value }),
        it.note ? h('span', { class: 'small muted', text: it.note }) : null,
        ref(it.ref)
      ]));
    });

    fill('perf', [
      h('div', { class: 'mlb-panel-head' }, [
        h('h3', { text: '성능 요약' }),
        h('p', { class: 'small muted', text: 'AUC 0.5는 무작위 수준이에요. 단일 경기 승패 예측에서는 작은 차이도 의미가 있어서, 높은 숫자보다 누수 없는 숫자를 기준으로 삼았어요.' })
      ]),
      kpis,
      h('h4', {}, ['피처 구성별 AUC ', ref(fs.ref)]),
      h('p', { class: 'small muted', text: fs.note + ' 맨 위 막대는 시즌 누적치를 그대로 써서 미래 정보가 섞인 경우라, 높아 보여도 실제 성능이 아니에요. 가로축은 0.50부터 시작해요.' }),
      seg,
      chartBox,
      h('details', { class: 'mlb-details' }, [h('summary', { text: '표로 보기' }), featureTable(fs.rows)]),
      h('h4', {}, ['캘리브레이션 점검 ', ref(cal.ref)]),
      h('p', { class: 'small muted', text: '"60%라고 예측한 경기는 실제로 60% 정도 이겼는가"를 본 점검이에요. 평가 표본: ' + cal.evalGames + '. 구간별 표는 저장소에 결과 파일로 남아 있지 않아 기록된 요약 수치만 보여 줘요.' }),
      calList,
      h('p', { class: 'note small', text: cal.conclusion })
    ]);
  }

  /* ---------------- 4. 예측 추적 단계 다이어그램 ---------------- */
  function pipelineSvg(steps, width) {
    var cols = width >= 860 ? 4 : width >= 520 ? 2 : 1;
    var gapX = 36, gapY = 40, boxH = 64;
    var W = Math.max(280, Math.round(width));
    var boxW = (W - gapX * (cols - 1) - 4) / cols;
    var rows = Math.ceil(steps.length / cols);
    var H = rows * boxH + (rows - 1) * gapY + 4;
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, class: 'mlb-flow', role: 'img',
      'aria-label': '자동 실행 단계: ' + steps.map(function (st, i) { return (i + 1) + '. ' + st.name; }).join(', ') });
    var defs = s('defs');
    var mk = s('marker', { id: 'mlb-arrow', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' });
    mk.appendChild(s('path', { d: 'M0,0 L10,5 L0,10 z', class: 'mlb-arrowhead' }));
    defs.appendChild(mk); svg.appendChild(defs);
    var pos = steps.map(function (_, i) {
      var r = Math.floor(i / cols), c = i % cols;
      return { x: 2 + c * (boxW + gapX), y: 2 + r * (boxH + gapY), r: r, c: c };
    });
    pos.forEach(function (p, i) {
      if (i === 0) return;
      var a = pos[i - 1];
      var d;
      if (a.r === p.r) d = 'M' + (a.x + boxW) + ',' + (a.y + boxH / 2) + ' H' + (p.x - 2);
      else if (cols === 1) d = 'M' + (a.x + boxW / 2) + ',' + (a.y + boxH) + ' V' + (p.y - 2);
      else {
        var midY = a.y + boxH + gapY / 2;
        d = 'M' + (a.x + boxW / 2) + ',' + (a.y + boxH) + ' V' + midY + ' H' + (p.x + boxW / 2) + ' V' + (p.y - 2);
      }
      svg.appendChild(s('path', { d: d, class: 'mlb-edge', 'marker-end': 'url(#mlb-arrow)' }));
    });
    steps.forEach(function (st, i) {
      var p = pos[i];
      var g = s('g', { class: 'mlb-node' + (i === 0 || i === steps.length - 1 ? ' is-track' : '') });
      g.appendChild(s('rect', { x: p.x, y: p.y, width: boxW, height: boxH, rx: 10 }));
      g.appendChild(s('text', { x: p.x + 14, y: p.y + 24, class: 'mlb-node-num' }, String(i + 1)));
      g.appendChild(s('text', { x: p.x + 14, y: p.y + 46, class: 'mlb-node-name' }, st.name));
      svg.appendChild(g);
    });
    return svg;
  }
  function renderTracking(r) {
    var t = r.tracking;
    var box = h('div', { class: 'mlb-flow-box' });
    var lastW = 0;
    function draw() {
      var w = box.clientWidth;
      if (!w || Math.abs(w - lastW) < 4) return;
      lastW = w;
      box.textContent = '';
      box.appendChild(pipelineSvg(t.steps, w));
    }
    if (window.ResizeObserver) new ResizeObserver(draw).observe(box);
    else window.addEventListener('resize', draw);

    var ol = h('ol', { class: 'mlb-steps small' });
    t.steps.forEach(function (st) { ol.appendChild(h('li', {}, [h('strong', { text: st.name }), ': ' + st.detail])); });

    fill('track', [
      h('div', { class: 'mlb-panel-head' }, [
        h('h3', { text: '예측 기록과 결과 대조 자동화' }),
        h('p', { class: 'small muted' }, [
          'Windows 작업 스케줄러가 파이프라인 스크립트를 매일 오전 6시에 실행해요. 단계는 저장소의 run_hourly_update.py 순서를 일반화한 이름이에요. 먼저 지난 예측을 대조하고, 데이터와 피처를 갱신한 뒤, 마지막에 그날 경기를 예측해 기록해요. 한 단계가 실패해도 나머지는 계속 진행해요. ',
          ref('16, 17')
        ])
      ]),
      box,
      ol,
      h('p', { class: 'note small' }, [h('strong', { text: '검증: ' }), t.validation + ' ', ref(t.ref)])
    ]);
    requestAnimationFrame(draw);
  }

  /* ---------------- 불러오기 ---------------- */
  function getJSON(url) {
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error(url + ' ' + res.status);
      return res.json();
    });
  }
  function showError() {
    ['pred', 'exp', 'perf', 'track'].forEach(function (k) {
      var el = slot(k);
      if (!el) return;
      el.className = 'note note-warn small';
      el.textContent = '데이터 파일을 불러오지 못했어요. 파일을 직접 열었다면(file://) 저장소 루트에서 python -m http.server 로 띄운 뒤 http 주소로 열어 주세요.';
    });
  }
  Promise.all([getJSON('data/predictions-2026-07-19.json'), getJSON('data/research.json')]).then(function (d) {
    renderPredictions(d[0]);
    renderExperiments(d[1]);
    renderPerf(d[1]);
    renderTracking(d[1]);
  }).catch(function (e) { if (window.console) console.warn(e); showError(); });
})();
