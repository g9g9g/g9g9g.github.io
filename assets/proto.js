/* =====================================================================
 *  앱 프로토타입 공통 틀 (assets/proto.js + assets/proto.css)
 *
 *  실제 앱 화면을 HTML로 따라 만들어 폰 프레임 안에서 눌러 볼 수 있게 한다.
 *  화면은 HTML로 직접 쓰고, 이동·뒤로 가기·시트·다이얼로그·토스트는 속성만 붙이면 동작한다.
 *
 *  ── 불러오기 (프로젝트 페이지 <head>) ───────────────────────────────
 *    <link rel="stylesheet" href="../../assets/proto.css">
 *    <script src="../../assets/proto.js" defer></script>
 *
 *  ── 기본 마크업 ──────────────────────────────────────────────────────
 *    <div class="proto" data-proto data-start="home" data-app-name="앱 이름"
 *         style="--app-primary:#ff6b3d; --app-bg:#fff7f2;">
 *
 *      <!-- 화면: data-screen = 화면 id, data-title = 화면 이름(목록·안내에 쓰임) -->
 *      <section data-screen="home" data-title="홈" data-owner="me">
 *        <header class="proto-appbar">
 *          <h3 class="proto-appbar-title">홈</h3>
 *        </header>
 *        <div class="proto-body">
 *          <button type="button" class="proto-btn proto-btn-primary" data-go="detail">상세 보기</button>
 *        </div>
 *      </section>
 *
 *      <section data-screen="detail" data-title="상세" data-owner="team" data-tab-of="home">
 *        <header class="proto-appbar">
 *          <button type="button" class="proto-icon-btn" data-back aria-label="뒤로">‹</button>
 *          <h3 class="proto-appbar-title">상세</h3>
 *        </header>
 *        <div class="proto-body">...</div>
 *      </section>
 *
 *      <!-- 하단 탭 바(선택): 화면들이 함께 쓴다. data-tab = 이동할 화면 id -->
 *      <nav class="proto-tabbar" data-proto-tabbar aria-label="하단 탭">
 *        <button type="button" data-tab="home"><span class="proto-tab-icon" aria-hidden="true">⌂</span>홈</button>
 *        <button type="button" data-tab="my"><span class="proto-tab-icon" aria-hidden="true">☺</span>내 정보</button>
 *      </nav>
 *
 *      <!-- 바텀 시트 / 다이얼로그(선택): 처음엔 숨겨져 있다가 data-sheet-open / data-dialog-open 으로 열린다 -->
 *      <div data-sheet="filter" aria-label="필터"> ... <button type="button" data-close>닫기</button></div>
 *      <div data-dialog="confirm" aria-label="삭제 확인"> ... </div>
 *    </div>
 *
 *  ── 루트(.proto[data-proto]) 속성 ──────────────────────────────────
 *    data-start="id"        처음 화면 (없으면 첫 번째 화면)
 *    data-app-name="이름"   폰 프레임의 접근성 이름("<이름> 앱 프로토타입")
 *    data-status-time="9:41" 상태바 시각 (기본 9:41)
 *    data-panel="off"       프레임 밖 보조 UI(화면 목록, 처음으로 등)를 만들지 않음
 *
 *  ── 화면(data-screen) 속성 ─────────────────────────────────────────
 *    data-title="이름"      화면 이름. 화면 목록 칩과 "현재 화면" 표시, 스크린리더 안내에 쓰인다
 *    data-owner="me|team"   "내가 구현한 화면" / "팀원 구현 화면" 배지. 다른 문구는 data-owner-label 로 지정
 *    data-tab-of="id"       탭 바에서 강조할 탭 id. 탭 id 와 같은 화면은 자동으로 해당 탭이 강조된다.
 *                           탭 id 도 아니고 data-tab-of 도 없는 화면에서는 탭 바가 숨겨진다
 *    data-in-list="false"   화면 목록에서 뺀다
 *    포커스 대상: 화면 전환 후 [data-screen-title] 이 있으면 그 요소, 없으면 첫 제목(h1~h6)으로 포커스가 간다
 *
 *  ── 동작 속성 (화면·시트·다이얼로그 안 어디서나) ────────────────────
 *    data-go="id"           id 화면으로 이동 (뒤로 가기 스택에 쌓임. 이미 스택에 있는 화면이면 그 화면까지 되돌아간다)
 *    data-go-replace="id"   현재 화면을 id 로 바꿈 (스택에 쌓지 않음)
 *    data-back              뒤로 (스택이 비면 아무 일 없음)
 *    data-tab="id"          탭 이동: 스택을 [id] 로 초기화
 *    data-sheet-open="id"   바텀 시트 열기       data-dialog-open="id"  다이얼로그 열기
 *    data-close             열린 시트·다이얼로그 닫기 (Esc 키, 바깥 어두운 영역 클릭도 닫힘)
 *    data-toast="문구"      토스트 띄우기 (다른 동작 속성과 함께 써도 된다)
 *    <form data-go="id">    제출하면(필수 입력 검사 통과 후) id 로 이동. data-toast 도 함께 쓸 수 있다
 *
 *  ── 색 (앱마다 루트에 CSS 변수로 지정, 사이트 라이트/다크 테마와 무관) ──
 *    --app-bg, --app-surface, --app-surface-2, --app-text, --app-muted, --app-border,
 *    --app-primary, --app-on-primary, --app-danger,
 *    --app-statusbar-bg, --app-statusbar-text, --app-font
 *    어두운 앱이면 --app-scheme: dark 도 함께 지정한다(폼 컨트롤 색).
 *
 *  ── 스타일 헬퍼 클래스 (proto.css) ──────────────────────────────────
 *    .proto-appbar / .proto-appbar-title / .proto-appbar-actions / .proto-icon-btn
 *    .proto-body(스크롤 영역) / .proto-footer(하단 고정 버튼 영역)
 *    .proto-btn / .proto-btn-primary / .proto-btn-ghost / .proto-btn-block
 *    .proto-field / .proto-label / .proto-input / .proto-select / .proto-textarea / .proto-hint
 *    .proto-list / .proto-list-item / .proto-card / .proto-chip / .proto-avatar / .proto-muted
 *    .proto-sheet-title / .proto-dialog-title / .proto-dialog-actions
 *
 *  ── 스크립트 API ────────────────────────────────────────────────────
 *    data-proto 요소는 페이지가 열리면 자동으로 초기화된다.
 *    var app = Proto.get('#my-proto');   // 요소 또는 선택자. 초기화 전이면 그 자리에서 초기화
 *    app.go('detail')                    // 이동. 옵션: { replace: true } 현재 화면 교체, { reset: true } 스택을 [id] 로,
 *                                        //       { push: true } 스택에 이미 있어도 새로 쌓기, { direction: 'forward'|'back'|'none' } 애니메이션 방향
 *    app.back()                          // 뒤로. 되돌아갈 화면이 없으면 false
 *    app.reset()                         // 처음 화면으로, 스택 비움
 *    app.current()                       // 현재 화면 id
 *    app.stack()                         // 뒤로 가기 스택 복사본 (마지막이 현재 화면)
 *    app.openSheet('filter') / app.openDialog('confirm') / app.close()
 *    app.toast('저장했어요', { duration: 2000 })
 *    app.onEnter('detail', function (screenEl, detail) { ... })   // 그 화면에 들어올 때마다 호출
 *    app.root                            // .proto 요소
 *    Proto.init(el) / Proto.all()
 *    이벤트: 루트에서 'proto:change' (detail: { id, from, direction: 'forward'|'back'|'none' })
 *
 *  ── 접근성 ──────────────────────────────────────────────────────────
 *    - 화면 전환 시 새 화면 제목으로 포커스를 옮기고, aria-live 로 화면 이름을 알린다
 *    - 보이지 않는 화면은 hidden + inert 라 Tab 으로 들어가지 않는다
 *    - 시트·다이얼로그는 role=dialog, aria-modal. 열려 있는 동안 포커스가 그 안에서만 돈다. 닫으면 연 버튼으로 돌아간다
 *    - 버튼은 <button type="button"> 으로 쓴다(키보드로 조작 가능해야 한다)
 *    - prefers-reduced-motion 이면 전환 애니메이션 없이 바로 바뀐다
 * ===================================================================== */
(function () {
  'use strict';

  var OWNER_LABEL = { me: '내가 구현한 화면', team: '팀원 구현 화면' };
  var OWNER_SHORT = { me: '내 구현', team: '팀원' };
  var ANIM_MS = 280;
  var instances = [];
  var uid = 0;

  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function setInert(node, on) {
    if (!node) return;
    if (on) { node.setAttribute('inert', ''); node.inert = true; }
    else { node.removeAttribute('inert'); node.inert = false; }
  }
  function focusables(container) {
    var sel = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.prototype.filter.call(container.querySelectorAll(sel), function (n) {
      return !n.closest('[hidden]') && !n.closest('[inert]') && n.getClientRects().length > 0;
    });
  }
  function ownerOf(screen) {
    var key = screen.getAttribute('data-owner');
    if (!key) return null;
    var label = screen.getAttribute('data-owner-label') || OWNER_LABEL[key] || key;
    var short = screen.getAttribute('data-owner-label') || OWNER_SHORT[key] || key;
    return { key: key, label: label, short: short };
  }
  function ownerBadge(owner, short) {
    var b = el('span', 'proto-owner proto-owner-' + (owner.key === 'me' ? 'me' : owner.key === 'team' ? 'team' : 'other'), short ? owner.short : owner.label);
    if (short) b.title = owner.label;
    return b;
  }

  var ICONS =
    '<svg viewBox="0 0 18 12" width="18" height="12" aria-hidden="true" focusable="false"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>' +
    '<svg viewBox="0 0 16 12" width="16" height="12" aria-hidden="true" focusable="false"><path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0Z"/><path d="M3.4 6.8a6.5 6.5 0 0 1 9.2 0l-1.4 1.4a4.5 4.5 0 0 0-6.4 0Z"/><path d="M1.1 4.5a9.8 9.8 0 0 1 13.8 0l-1.4 1.4a7.8 7.8 0 0 0-11 0Z"/></svg>' +
    '<svg viewBox="0 0 27 12" width="27" height="12" aria-hidden="true" focusable="false"><rect x=".5" y=".5" width="22" height="11" rx="3" fill="none" stroke="currentColor" opacity=".45"/><rect x="2" y="2" width="17" height="8" rx="1.6"/><rect x="24" y="4" width="2" height="4" rx="1" opacity=".45"/></svg>';

  function Proto(root) {
    this.root = root;
    this._stack = [];
    this._enter = {};
    this._overlay = null;     // 열린 시트/다이얼로그 요소
    this._opener = null;
    this._pending = null;     // 진행 중인 전환 정리 함수
    this._id = 'proto' + (++uid);
    this._build();
  }

  Proto.prototype._build = function () {
    var self = this;
    var root = this.root;
    var screens = Array.prototype.slice.call(root.querySelectorAll(':scope > [data-screen]'));
    this.screens = {};
    this.order = [];
    screens.forEach(function (s) {
      var id = s.getAttribute('data-screen');
      self.screens[id] = s;
      self.order.push(id);
      s.classList.add('proto-screen');
      s.hidden = true;
      setInert(s, true);
    });
    this.tabbar = root.querySelector(':scope > [data-proto-tabbar]');
    this.tabIds = this.tabbar
      ? Array.prototype.map.call(this.tabbar.querySelectorAll('[data-tab]'), function (b) { return b.getAttribute('data-tab'); })
      : [];
    var sheets = root.querySelectorAll(':scope > [data-sheet], :scope > [data-dialog]');

    // 폰 프레임
    var appName = root.getAttribute('data-app-name');
    var device = el('div', 'proto-device');
    device.setAttribute('role', 'group');
    device.setAttribute('aria-label', (appName ? appName + ' ' : '') + '앱 프로토타입');
    var bezel = el('div', 'proto-bezel');
    var vp = el('div', 'proto-viewport');
    var status = el('div', 'proto-statusbar');
    status.setAttribute('aria-hidden', 'true');
    status.appendChild(el('span', 'proto-status-time', root.getAttribute('data-status-time') || '9:41'));
    status.appendChild(el('span', 'proto-notch'));
    var icons = el('span', 'proto-status-icons');
    icons.innerHTML = ICONS;
    status.appendChild(icons);
    var stage = el('div', 'proto-screens');
    screens.forEach(function (s) { stage.appendChild(s); });
    vp.appendChild(status);
    vp.appendChild(stage);
    if (this.tabbar) { this.tabbar.classList.add('proto-tabbar'); vp.appendChild(this.tabbar); }
    var home = el('div', 'proto-homebar');
    home.setAttribute('aria-hidden', 'true');
    home.appendChild(el('span'));
    vp.appendChild(home);

    // 시트·다이얼로그 층
    var layer = el('div', 'proto-layer');
    layer.hidden = true;
    var scrim = el('div', 'proto-scrim');
    scrim.addEventListener('click', function () { self.close(); });
    layer.appendChild(scrim);
    Array.prototype.forEach.call(sheets, function (d) {
      var isSheet = d.hasAttribute('data-sheet');
      d.classList.add(isSheet ? 'proto-sheet' : 'proto-dialog');
      d.setAttribute('role', 'dialog');
      d.setAttribute('aria-modal', 'true');
      d.hidden = true;
      if (!d.hasAttribute('aria-label') && !d.hasAttribute('aria-labelledby')) {
        var h = d.querySelector('h1,h2,h3,h4,h5,h6');
        if (h) { if (!h.id) h.id = self._id + '-dlg-' + (++uid); d.setAttribute('aria-labelledby', h.id); }
      }
      if (!d.hasAttribute('tabindex')) d.tabIndex = -1;
      layer.appendChild(d);
    });
    vp.appendChild(layer);
    this.layer = layer;

    var toasts = el('div', 'proto-toasts');
    toasts.setAttribute('role', 'status');
    toasts.setAttribute('aria-live', 'polite');
    vp.appendChild(toasts);
    this.toastBox = toasts;

    bezel.appendChild(vp);
    device.appendChild(bezel);
    this.device = device;
    this.stage = stage;

    var wrap = el('div', 'proto-device-wrap');
    wrap.appendChild(device);
    root.insertBefore(wrap, root.firstChild);

    // 프레임 밖 보조 UI
    this.live = el('p', 'proto-sr-only');
    this.live.setAttribute('aria-live', 'polite');
    this.live.setAttribute('aria-atomic', 'true');
    root.appendChild(this.live);
    if (root.getAttribute('data-panel') !== 'off') this._buildPanel();

    root.addEventListener('click', function (e) { self._onClick(e); });
    root.addEventListener('submit', function (e) { self._onSubmit(e); });
    root.addEventListener('keydown', function (e) { self._onKey(e); });

    var start = root.getAttribute('data-start');
    this.start = this.screens[start] ? start : this.order[0];
    root.classList.add('proto-ready');
    if (this.start) this._show(this.start, null, 'none', false);
    this._stack = this.start ? [this.start] : [];
    this._sync();
  };

  Proto.prototype._buildPanel = function () {
    var self = this;
    var panel = el('div', 'proto-panel');
    var now = el('div', 'proto-now');
    now.appendChild(el('span', 'proto-now-label', '현재 화면'));
    this.nowName = el('strong', 'proto-now-name');
    now.appendChild(this.nowName);
    this.nowOwner = el('span', 'proto-now-owner');
    now.appendChild(this.nowOwner);
    panel.appendChild(now);

    var ctrls = el('div', 'proto-controls');
    this.backBtn = el('button', 'proto-ctrl', '‹ 뒤로');
    this.backBtn.type = 'button';
    this.backBtn.addEventListener('click', function () { self.back(); });
    var resetBtn = el('button', 'proto-ctrl', '처음으로');
    resetBtn.type = 'button';
    resetBtn.addEventListener('click', function () { self.reset(); });
    ctrls.appendChild(this.backBtn);
    ctrls.appendChild(resetBtn);
    panel.appendChild(ctrls);

    var listId = this._id + '-list';
    var head = el('p', 'proto-list-head', '화면 목록');
    head.id = listId;
    panel.appendChild(head);
    var ul = el('ul', 'proto-jump');
    ul.setAttribute('aria-labelledby', listId);
    this.chips = {};
    var owners = {};
    this.order.forEach(function (id) {
      var s = self.screens[id];
      if (s.getAttribute('data-in-list') === 'false') return;
      var li = el('li');
      var b = el('button', 'proto-jump-btn');
      b.type = 'button';
      b.appendChild(el('span', null, s.getAttribute('data-title') || id));
      var o = ownerOf(s);
      if (o) { b.appendChild(ownerBadge(o, true)); owners[o.key] = o; }
      b.addEventListener('click', function () { self.jump(id); });
      li.appendChild(b);
      ul.appendChild(li);
      self.chips[id] = b;
    });
    panel.appendChild(ul);
    var keys = Object.keys(owners);
    if (keys.length) {
      var legend = el('p', 'proto-legend');
      keys.forEach(function (k) {
        var item = el('span', 'proto-legend-item');
        item.appendChild(ownerBadge(owners[k], true));
        item.appendChild(document.createTextNode(' ' + owners[k].label));
        legend.appendChild(item);
      });
      panel.appendChild(legend);
    }
    this.root.appendChild(panel);
    this.panel = panel;
  };

  Proto.prototype._onClick = function (e) {
    var t = e.target.closest('[data-go],[data-go-replace],[data-back],[data-tab],[data-sheet-open],[data-dialog-open],[data-close],[data-toast]');
    if (!t || !this.root.contains(t) || (this.panel && this.panel.contains(t))) return;
    if (t.tagName === 'FORM') return;
    if (t.type === 'submit' && t.form && t.form.hasAttribute('data-go')) return; // 제출로 처리
    if (t.tagName === 'A') e.preventDefault();
    var toast = t.getAttribute('data-toast');
    if (t.hasAttribute('data-close')) this.close();
    if (t.hasAttribute('data-go')) this.go(t.getAttribute('data-go'));
    else if (t.hasAttribute('data-go-replace')) this.go(t.getAttribute('data-go-replace'), { replace: true });
    else if (t.hasAttribute('data-back')) this.back();
    else if (t.hasAttribute('data-tab')) this.go(t.getAttribute('data-tab'), { reset: true });
    else if (t.hasAttribute('data-sheet-open')) this.openSheet(t.getAttribute('data-sheet-open'), t);
    else if (t.hasAttribute('data-dialog-open')) this.openDialog(t.getAttribute('data-dialog-open'), t);
    if (toast) this.toast(toast);
  };

  Proto.prototype._onSubmit = function (e) {
    var f = e.target;
    if (!this.root.contains(f)) return;
    e.preventDefault();
    var toast = f.getAttribute('data-toast');
    if (this._overlay && this._overlay.contains(f)) this.close();
    if (f.hasAttribute('data-go')) this.go(f.getAttribute('data-go'));
    if (toast) this.toast(toast);
  };

  Proto.prototype._onKey = function (e) {
    if (!this._overlay) return;
    if (e.key === 'Escape') { e.preventDefault(); this.close(); return; }
    if (e.key !== 'Tab') return;
    var list = focusables(this._overlay);
    if (!list.length) { e.preventDefault(); this._overlay.focus(); return; }
    var first = list[0], last = list[list.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === this._overlay)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  // 화면 표시 (전환 애니메이션 포함)
  Proto.prototype._show = function (id, fromId, direction, announce) {
    var self = this;
    if (this._pending) this._pending();
    var next = this.screens[id];
    var prev = fromId ? this.screens[fromId] : null;
    if (!next) return;
    next.hidden = false;
    setInert(next, false);
    next.classList.add('is-active');
    if (prev && prev !== next) {
      prev.classList.remove('is-active');
      setInert(prev, true);
      var animate = direction !== 'none' && !reducedMotion();
      var done = function () {
        if (self._pending !== done) return;
        self._pending = null;
        clearTimeout(timer);
        next.classList.remove('proto-in-forward', 'proto-in-back');
        prev.classList.remove('proto-out-forward', 'proto-out-back');
        if (!prev.classList.contains('is-active')) prev.hidden = true;
      };
      var timer = null;
      this._pending = done;
      if (animate) {
        next.classList.add('proto-in-' + direction);
        prev.classList.add('proto-out-' + direction);
        timer = setTimeout(done, ANIM_MS + 80);
      } else {
        done();
      }
    }
    this._updateTabbar(id);
    if (announce) {
      var heading = next.querySelector('[data-screen-title]') || next.querySelector('h1,h2,h3,h4,h5,h6');
      if (heading) {
        if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
        try { heading.focus({ preventScroll: true }); } catch (err) { heading.focus(); }
      }
      var name = next.getAttribute('data-title') || id;
      this.live.textContent = '';
      var live = this.live;
      setTimeout(function () { live.textContent = name + ' 화면'; }, 30);
    }
  };

  Proto.prototype._updateTabbar = function (id) {
    if (!this.tabbar) return;
    var s = this.screens[id];
    var tab = s.getAttribute('data-tab-of') || (this.tabIds.indexOf(id) >= 0 ? id : null);
    this.tabbar.hidden = !tab;
    Array.prototype.forEach.call(this.tabbar.querySelectorAll('[data-tab]'), function (b) {
      if (b.getAttribute('data-tab') === tab) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
  };

  Proto.prototype._sync = function () {
    var id = this.current();
    if (!this.panel || !id) return;
    var s = this.screens[id];
    this.nowName.textContent = s.getAttribute('data-title') || id;
    this.nowOwner.textContent = '';
    var o = ownerOf(s);
    if (o) this.nowOwner.appendChild(ownerBadge(o, false));
    var canBack = this._stack.length > 1;
    this.backBtn.disabled = !canBack;
    var chips = this.chips;
    Object.keys(chips).forEach(function (k) {
      if (k === id) chips[k].setAttribute('aria-current', 'true');
      else chips[k].removeAttribute('aria-current');
    });
  };

  Proto.prototype._emit = function (id, from, direction) {
    var detail = { id: id, from: from, direction: direction };
    (this._enter[id] || []).forEach(function (fn) { fn(this.screens[id], detail); }, this);
    var ev;
    try { ev = new CustomEvent('proto:change', { detail: detail }); }
    catch (err) { ev = document.createEvent('CustomEvent'); ev.initCustomEvent('proto:change', false, false, detail); }
    this.root.dispatchEvent(ev);
  };

  /* ---------- 공개 메서드 ---------- */
  Proto.prototype.current = function () { return this._stack[this._stack.length - 1] || null; };
  Proto.prototype.stack = function () { return this._stack.slice(); };

  Proto.prototype.go = function (id, opts) {
    opts = opts || {};
    if (!this.screens[id]) { if (window.console) console.warn('[proto] 없는 화면 id:', id); return false; }
    if (this._overlay) this.close(true);
    var from = this.current();
    var dir = 'forward';
    var at = this._stack.indexOf(id);
    if (opts.reset) { this._stack = [id]; dir = 'none'; }
    else if (opts.replace) { this._stack[this._stack.length - 1] = id; dir = 'none'; }
    else if (at >= 0 && !opts.push) { this._stack = this._stack.slice(0, at + 1); dir = 'back'; }
    else this._stack.push(id);
    if (from === id) dir = 'none';
    if (opts.direction) dir = opts.direction;
    this._show(id, from, dir, true);
    this._sync();
    this._emit(id, from, dir);
    return true;
  };

  Proto.prototype.back = function () {
    if (this._overlay) { this.close(); return true; }
    if (this._stack.length < 2) return false;
    var from = this._stack.pop();
    var id = this.current();
    this._show(id, from, 'back', true);
    this._sync();
    this._emit(id, from, 'back');
    return true;
  };

  Proto.prototype.reset = function () {
    if (this._overlay) this.close(true);
    var from = this.current();
    this._stack = [this.start];
    this._show(this.start, from, from === this.start ? 'none' : 'back', true);
    this._sync();
    this._emit(this.start, from, 'back');
  };

  // 화면 목록에서 바로 이동: 처음 화면 위에 쌓아서 "뒤로"가 처음 화면으로 가게 한다
  Proto.prototype.jump = function (id) {
    if (id === this.start) return this.reset();
    if (this._overlay) this.close(true);
    var from = this.current();
    this._stack = [this.start, id];
    this._show(id, from, from === id ? 'none' : 'forward', true);
    this._sync();
    this._emit(id, from, 'forward');
  };

  Proto.prototype._open = function (attr, id, opener) {
    var d = this.layer.querySelector('[' + attr + '="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
    if (!d) { if (window.console) console.warn('[proto] 없는 ' + attr + ':', id); return false; }
    if (this._overlay) this.close(true);
    this._opener = opener || document.activeElement;
    this._overlay = d;
    this.layer.hidden = false;
    this.layer.classList.toggle('is-sheet', attr === 'data-sheet');
    d.hidden = false;
    setInert(this.stage, true);
    setInert(this.tabbar, true);
    var target = d.querySelector('[autofocus]') || d.querySelector('h1,h2,h3,h4,h5,h6');
    if (target && !target.hasAttribute('tabindex') && !target.matches('input,select,textarea,button')) target.setAttribute('tabindex', '-1');
    try { (target || d).focus({ preventScroll: true }); } catch (err) { (target || d).focus(); }
    return true;
  };
  Proto.prototype.openSheet = function (id, opener) { return this._open('data-sheet', id, opener); };
  Proto.prototype.openDialog = function (id, opener) { return this._open('data-dialog', id, opener); };

  Proto.prototype.close = function (silent) {
    if (!this._overlay) return false;
    this._overlay.hidden = true;
    this._overlay = null;
    this.layer.hidden = true;
    setInert(this.stage, false);
    setInert(this.tabbar, false);
    var op = this._opener;
    this._opener = null;
    if (!silent && op && document.contains(op) && !op.closest('[hidden]')) {
      try { op.focus({ preventScroll: true }); } catch (err) { op.focus(); }
    }
    return true;
  };

  Proto.prototype.toast = function (msg, opts) {
    var box = this.toastBox;
    var t = el('div', 'proto-toast', msg);
    box.appendChild(t);
    while (box.children.length > 2) box.removeChild(box.firstChild);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, (opts && opts.duration) || 2200);
  };

  Proto.prototype.onEnter = function (id, fn) {
    (this._enter[id] = this._enter[id] || []).push(fn);
    return this;
  };

  /* ---------- 전역 ---------- */
  function resolve(target) {
    return typeof target === 'string' ? document.querySelector(target) : target;
  }
  function init(target) {
    var root = resolve(target);
    if (!root) return null;
    if (root.__proto_instance) return root.__proto_instance;
    var inst = new Proto(root);
    root.__proto_instance = inst;
    instances.push(inst);
    return inst;
  }

  window.Proto = {
    init: init,
    get: init,
    all: function () { return instances.slice(); },
  };

  function auto() { document.querySelectorAll('[data-proto]').forEach(function (r) { init(r); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
  else auto();
})();
