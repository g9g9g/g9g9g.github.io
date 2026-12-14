/* =====================================================================
 *  공통 스크립트 (모든 페이지에서 <script src=".../assets/site.js" defer>)
 *  - 테마 전환: [data-theme-toggle] 버튼. 선택은 localStorage 'site-theme' 에 저장
 *    (깜빡임 방지용으로 각 페이지 <head> 에 짧은 인라인 스크립트가 먼저 data-theme 을 붙인다)
 *  - 사이트 정보 채우기: site.config.js 의 window.SITE 값을
 *      data-site="name|tagline"        → 글자 (name 이 있으면 <title> 의 '포트폴리오' 앞에도 붙임)
 *      data-site="email"               → mailto 링크 (값이 없으면 "입력 필요")
 *      data-site="github"              → 링크
 *      data-site-links                 → SITE.links 목록 (<ul>)
 *  - 탭: [data-tabs] 안의 role=tab/tabpanel 에 클릭·방향키 동작
 *  - 올해 연도: [data-year]
 * ===================================================================== */
(function () {
  'use strict';
  var root = document.documentElement;
  var KEY = 'site-theme';

  /* ---------- 테마 ---------- */
  function effectiveTheme() {
    var t = root.getAttribute('data-theme');
    if (t === 'light' || t === 'dark') return t;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function syncToggle(btn) {
    var dark = effectiveTheme() === 'dark';
    btn.setAttribute('aria-pressed', String(dark));
    btn.setAttribute('aria-label', dark ? '라이트 테마로 바꾸기' : '다크 테마로 바꾸기');
    btn.textContent = dark ? '☀️' : '🌙';
  }
  function initTheme() {
    var btns = document.querySelectorAll('[data-theme-toggle]');
    btns.forEach(function (btn) {
      syncToggle(btn);
      btn.addEventListener('click', function () {
        var next = effectiveTheme() === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        try { localStorage.setItem(KEY, next); } catch (e) { /* 저장 못 해도 화면은 바뀐다 */ }
        btns.forEach(syncToggle);
      });
    });
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var onChange = function () { btns.forEach(syncToggle); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
    }
  }

  /* ---------- 사이트 정보 ---------- */
  var SITE = window.SITE || {};
  function isPlaceholder(v) { return !v || /입력 필요/.test(String(v)); }
  function placeholder(el, text) {
    el.textContent = text || '입력 필요';
    el.classList.add('placeholder-value');
  }
  function isSafeUrl(u) { return /^https?:\/\//i.test(String(u || '')); }

  function fillSite() {
    document.querySelectorAll('[data-site]').forEach(function (el) {
      var key = el.getAttribute('data-site');
      var v = SITE[key];
      if (key === 'email') {
        if (isPlaceholder(v) || !/^[^\s@]+@[^\s@]+$/.test(v)) return placeholder(el, '이메일 입력 필요');
        var a = document.createElement('a');
        a.href = 'mailto:' + v;
        a.textContent = v;
        el.textContent = '';
        el.appendChild(a);
        return;
      }
      if (key === 'github') {
        if (!isSafeUrl(v)) return placeholder(el, 'GitHub 주소 입력 필요');
        if (el.tagName === 'A') { el.href = v; if (!el.textContent.trim()) el.textContent = v.replace(/^https?:\/\//, ''); }
        else { el.textContent = v.replace(/^https?:\/\//, ''); }
        return;
      }
      if (isPlaceholder(v)) return placeholder(el, v || '입력 필요');
      el.textContent = v;
    });
    document.querySelectorAll('[data-site-links]').forEach(function (ul) {
      (SITE.links || []).forEach(function (l) {
        if (!l || !isSafeUrl(l.url)) return;
        var li = document.createElement('li');
        var a = document.createElement('a');
        a.href = l.url; a.textContent = l.label || l.url; a.rel = 'noopener';
        li.appendChild(a); ul.appendChild(li);
      });
    });
    if (!isPlaceholder(SITE.name) && /포트폴리오$/.test(document.title) && document.title.indexOf(SITE.name) < 0) {
      document.title = document.title.replace(/포트폴리오$/, SITE.name + ' 포트폴리오');
    }
    document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = String(new Date().getFullYear()); });
  }

  /* ---------- 탭 (WAI-ARIA Tabs, 자동 활성화) ---------- */
  function initTabs() {
    document.querySelectorAll('[data-tabs]').forEach(function (box) {
      var tabs = Array.prototype.slice.call(box.querySelectorAll('[role="tab"]'));
      function select(tab, focus) {
        tabs.forEach(function (t) {
          var on = t === tab;
          t.setAttribute('aria-selected', String(on));
          t.tabIndex = on ? 0 : -1;
          var panel = document.getElementById(t.getAttribute('aria-controls'));
          if (panel) panel.hidden = !on;
        });
        if (focus) tab.focus();
      }
      tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { select(t, false); });
        t.addEventListener('keydown', function (e) {
          var n = null;
          if (e.key === 'ArrowRight') n = tabs[(i + 1) % tabs.length];
          else if (e.key === 'ArrowLeft') n = tabs[(i - 1 + tabs.length) % tabs.length];
          else if (e.key === 'Home') n = tabs[0];
          else if (e.key === 'End') n = tabs[tabs.length - 1];
          if (n) { e.preventDefault(); select(n, true); }
        });
      });
      var cur = tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] || tabs[0];
      if (cur) select(cur, false);
    });
  }

  function init() { initTheme(); fillSite(); initTabs(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
