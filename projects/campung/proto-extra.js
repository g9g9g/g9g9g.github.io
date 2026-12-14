/* 캠펑 프로토타입 동작. 공통 틀(assets/proto.js)의 Proto API 위에 앱 고유 상태만 더한다.
 * 모든 데이터는 가상 샘플이고 네트워크 요청은 없다. */
(function () {
  'use strict';
  var root = document.getElementById('campung-proto');
  if (!root || !window.Proto) return;
  var app = Proto.get(root);
  var $ = function (id) { return document.getElementById(id); };

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- 샘플 데이터 ---------- */
  var CAT = {
    HOT: { name: '인기', color: '#F44336' },
    PROMOTION: { name: '홍보', color: '#FF9800', board: '홍보게시판' },
    INFO: { name: '정보', color: '#2196F3', board: '정보게시판' },
    MARKET: { name: '장터', color: '#9C27B0', board: '장터게시판' },
    FREE: { name: '자유', color: '#4CAF50', board: '자유게시판' }
  };
  var posts = [
    { id: 1, cat: 'INFO', hot: true, x: 40, y: 22, title: '중앙도서관 3층 열람실 자리 많아요', body: '오늘 오후엔 창가 쪽 자리가 거의 비어 있어요. 콘센트도 넉넉해요.', nick: '익명', time: '12분 전', likes: 24, comments: [['익명', '정보 감사해요!'], ['익명', '지금 가는 중이에요']] },
    { id: 2, cat: 'FREE', x: 30, y: 30, title: '인문관 앞 고양이 봤어요', body: '벤치 밑에서 낮잠 자고 있었어요. 조용히 지나가 주세요.', nick: '익명', time: '35분 전', likes: 41, hot: true, comments: [['익명', '치즈냥이 맞나요?']] },
    { id: 3, cat: 'PROMOTION', x: 70, y: 66, title: '보드게임 동아리 신입 모집', body: '매주 목요일 학생회관 2층에서 모여요. 처음이어도 괜찮아요.', nick: '익명', time: '1시간 전', likes: 9, comments: [] },
    { id: 4, cat: 'MARKET', x: 74, y: 43, title: '공학수학 전공책 팝니다', body: '필기 거의 없어요. 공학관 1층에서 직거래 원해요.', nick: '익명', time: '2시간 전', likes: 3, comments: [['익명', '아직 있나요?']] },
    { id: 5, cat: 'FREE', x: 60, y: 74, title: '학생식당 오늘 메뉴 괜찮네요', body: '돈가스 나왔어요. 줄이 금방 줄어요.', nick: '익명', time: '3시간 전', likes: 17, comments: [] }
  ];
  var POIS = {
    lib: { name: '중앙도서관', cat: '도서관', color: '#1d7a46', glyph: 'book', summary: '열람실과 자료실이 있는 가상의 도서관이에요. 평일 9시부터 22시까지 열어요(샘플).' },
    cafe: { name: '북카페 담쟁이', cat: '카페', color: '#7a5230', glyph: 'cup', summary: '도서관 1층에 붙은 작은 카페예요. 도서관 마커와 겹쳐서 지도에서는 오른쪽 위로 옮겨 보여 줘요(샘플).' },
    food: { name: '학생식당 한솥마루', cat: '식당', color: '#b5541c', glyph: 'food', summary: '학생회관 1층 식당이에요. 점심에는 정식과 분식을 팔아요(샘플).' },
    dorm: { name: '별빛관', cat: '기숙사', color: '#2f5bd3', glyph: 'home', summary: '캠퍼스 북쪽 언덕 위 기숙사예요(샘플).' },
    truck: { name: '잔디광장 푸드트럭', cat: '푸드트럭', color: '#c2410c', glyph: 'truck', summary: '수요일과 금요일 점심에 오는 푸드트럭이에요(샘플).' },
    event: { name: '가을 동아리 박람회', cat: '행사', color: '#7b3fb0', glyph: 'flag', summary: '자연과학관 앞 광장에서 열리는 동아리 박람회예요(샘플).' },
    eng: { name: '공학관', cat: '대학건물', color: '#475569', glyph: 'bldg', summary: '공학 계열 강의실과 실습실이 모인 건물이에요(샘플).' }
  };
  var friends = [
    { id: 'sky01', name: '하늘', mail: 'sky01', x: 26, y: 40, shared: false, requested: false },
    { id: 'sea22', name: '바다', mail: 'sea22', x: 66, y: 57, shared: false, requested: false },
    { id: 'star7', name: '별', mail: 'star7', x: 80, y: 30, shared: false, requested: false },
    { id: 'moon5', name: '달빛', mail: 'moon5', x: 40, y: 70, shared: false, requested: false }
  ];
  var notis = [
    { id: 1, type: 'location_share_request', title: '위치 공유 요청', message: '노을 님이 위치를 요청했습니다: 도서관 앞에서 만나요', time: '방금 전' },
    { id: 2, type: 'friend_request', title: '친구 요청', message: '구름 님이 친구 요청을 보냈습니다.', time: '10분 전', who: '구름' },
    { id: 3, type: 'post_like', title: '좋아요', message: '내 게시글에 좋아요가 눌렸습니다.', time: '1시간 전' },
    { id: 4, type: 'post_comment', title: '새 댓글', message: '내 게시글에 댓글이 달렸습니다.', time: '어제' }
  ];
  var nid = 10;

  /* ---------- 로그인 · 로그아웃 · 회원가입 ---------- */
  $('cpp-login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var ok = $('cpp-login-id').value.trim() && $('cpp-login-pw').value;
    $('cpp-login-error').hidden = !!ok;
    if (!ok) return;
    var nick = $('cpp-login-id').value.trim().slice(0, 10);
    Array.prototype.forEach.call(root.querySelectorAll('.cpp-nick'), function (n) { n.textContent = nick; });
    app.go('home', { reset: true });
  });
  $('cpp-logout').addEventListener('click', function () {
    app.go('login', { reset: true });
    app.toast('로그아웃했어요');
  });
  $('cpp-dup-btn').addEventListener('click', function () {
    var v = $('cpp-su-id').value.trim();
    var msg = $('cpp-dup-msg');
    if (!v) { msg.className = 'cpp-dup-msg bad'; msg.textContent = '아이디를 입력해 주세요.'; return; }
    var taken = ['admin', 'campung', 'test'].indexOf(v.toLowerCase()) >= 0;
    msg.className = 'cpp-dup-msg ' + (taken ? 'bad' : 'ok');
    msg.textContent = taken ? '이미 사용 중인 아이디입니다.' : '사용 가능한 아이디입니다.';
  });
  $('cpp-su-id').addEventListener('input', function () { $('cpp-dup-msg').textContent = ''; });

  /* ---------- 달력 ---------- */
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var selDay = 20;
  function calHTML(pick) {
    var h = DAYS.map(function (d) { return '<b>' + d + '</b>'; }).join('');
    for (var i = 0; i < 5; i++) h += '<span></span>'; // 2025년 8월 1일은 금요일
    for (var d = 1; d <= 31; d++) {
      if (pick) h += '<button type="button" data-day="' + d + '" aria-pressed="' + (d === selDay) + '" aria-label="8월 ' + d + '일">' + d + '</button>';
      else h += '<span class="' + (d === 20 ? 'today' : '') + '">' + d + '</span>';
    }
    return h;
  }
  $('cpp-cal-grid').innerHTML = calHTML(false);
  function setDay(d) {
    selDay = Math.max(1, Math.min(31, d));
    $('cpp-date-label').textContent = '2025년 8월 ' + selDay + '일';
    $('cpp-date-grid').innerHTML = calHTML(true);
    renderContents();
  }
  $('cpp-date-grid').innerHTML = calHTML(true);
  $('cpp-date-grid').addEventListener('click', function (e) {
    var b = e.target.closest('[data-day]');
    if (!b) return;
    setDay(+b.getAttribute('data-day'));
    app.close();
  });
  $('cpp-date-prev').addEventListener('click', function () { setDay(selDay - 1); });
  $('cpp-date-next').addEventListener('click', function () { setDay(selDay + 1); });

  /* ---------- 지도: 게시글 마커 + 바텀시트 ---------- */
  var activeTags = {};
  function visiblePosts() {
    if (selDay !== 20) return selDay === 19 ? posts.slice(2, 4) : [];
    var keys = Object.keys(activeTags).filter(function (k) { return activeTags[k]; });
    if (!keys.length) return posts;
    return posts.filter(function (p) { return keys.some(function (k) { return k === 'HOT' ? p.hot : p.cat === k; }); });
  }
  function pinSVG(color) {
    return '<svg viewBox="0 0 30 38" aria-hidden="true"><path d="M15 37C15 37 2 22 2 14a13 13 0 0126 0c0 8-13 23-13 23z" fill="' + color + '" stroke="#fff" stroke-width="2"/><rect x="9" y="9" width="12" height="9" rx="2" fill="#fff"/></svg>';
  }
  function renderContents() {
    var list = visiblePosts();
    $('cpp-content-markers').innerHTML = list.map(function (p) {
      var c = CAT[p.cat];
      return '<button type="button" class="cpp-pin" style="left:' + p.x + '%;top:' + p.y + '%" data-post="' + p.id + '" aria-label="게시글 마커: ' + esc(p.title) + ' (' + c.name + ')">' + pinSVG(c.color) + '</button>';
    }).join('');
    $('cpp-content-list').innerHTML = list.map(function (p) {
      var c = CAT[p.cat];
      return '<li><button type="button" class="cpp-content-item" data-post="' + p.id + '" style="--c:' + c.color + '">' +
        '<span class="cpp-thumb" aria-hidden="true"></span><span class="cpp-ci"><strong><i aria-hidden="true"></i>' + esc(p.title) + '</strong>' +
        '<span class="cpp-ci-body">' + esc(p.body) + '</span>' +
        '<span class="cpp-ci-meta"><span>' + esc(p.nick) + ' · ' + esc(p.time) + '</span><span>좋아요 ' + p.likes + ' · 댓글 ' + p.comments.length + '</span></span></span></button></li>';
    }).join('');
    $('cpp-content-empty').hidden = list.length > 0;
  }
  renderContents();
  $('cpp-tags').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tag]');
    if (!b) return;
    var k = b.getAttribute('data-tag');
    activeTags[k] = !activeTags[k];
    b.setAttribute('aria-pressed', String(!!activeTags[k]));
    renderContents();
  });

  var curPost = null;
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-post]');
    if (!b || !root.contains(b)) return;
    var id = +b.getAttribute('data-post');
    curPost = posts.filter(function (p) { return p.id === id; })[0];
    app.go('detail');
  });
  function renderDetail() {
    var p = curPost || posts[0];
    $('cpp-detail-board').textContent = (CAT[p.cat].board || '자유게시판');
    $('cpp-detail-title').textContent = p.title;
    $('cpp-detail-body').textContent = p.body;
    $('cpp-detail-time').textContent = p.time;
    $('cpp-like-n').textContent = p.likes + (p.liked ? 1 : 0);
    $('cpp-like').setAttribute('aria-pressed', String(!!p.liked));
    $('cpp-cmt-n').textContent = p.comments.length;
    $('cpp-comments').innerHTML = p.comments.length ? p.comments.map(function (c) {
      return '<li><span class="cpp-avatar" aria-hidden="true"></span><span><strong>' + esc(c[0]) + '</strong><br>' + esc(c[1]) + '<br><small>답글 달기</small></span></li>';
    }).join('') : '<li class="cpp-muted-center" style="justify-content:center">첫 번째 댓글을 남겨보세요!</li>';
  }
  app.onEnter('detail', renderDetail);
  $('cpp-like').addEventListener('click', function () {
    var p = curPost || posts[0];
    p.liked = !p.liked;
    renderDetail();
  });
  $('cpp-comment-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('cpp-comment-input').value.trim();
    if (!v) return;
    var p = curPost || posts[0];
    p.comments.push(['익명', v]);
    $('cpp-comment-input').value = '';
    renderDetail();
    renderContents();
  });

  /* ---------- 지도: 내 위치 버튼, FAB ---------- */
  $('cpp-locate').addEventListener('click', function () {
    var on = this.getAttribute('aria-pressed') !== 'true';
    this.setAttribute('aria-pressed', String(on));
    this.setAttribute('aria-label', on ? '내 위치 모드' : '내 위치');
    if (on) app.toast('내 위치로 지도를 옮겼어요 (샘플 위치)');
  });
  var fab = $('cpp-fab'), fabMenu = $('cpp-fab-menu');
  function setFab(open) {
    fabMenu.hidden = !open;
    fab.setAttribute('aria-expanded', String(open));
    fab.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  }
  fab.addEventListener('click', function () { setFab(fabMenu.hidden); });
  fabMenu.addEventListener('click', function (e) { if (e.target.closest('button')) setFab(false); });

  /* ---------- 지도: 친구 위치 마커 ---------- */
  function friendPin() {
    return '<svg viewBox="0 0 34 40" aria-hidden="true"><path d="M17 39S3 24 3 15a14 14 0 0128 0c0 9-14 24-14 24z" fill="#788CF7" stroke="#fff" stroke-width="2"/><circle cx="17" cy="12" r="4.5" fill="#fff"/><path d="M9.5 23c1.2-4.4 13.8-4.4 15 0" fill="#fff"/></svg>';
  }
  function renderFriendMarkers() {
    $('cpp-friend-markers').innerHTML = friends.filter(function (f) { return f.shared; }).map(function (f) {
      return '<button type="button" class="cpp-friend-pin" style="left:' + f.x + '%;top:' + f.y + '%" data-toast="' + esc(f.name) + '님이 공유한 위치예요 (샘플)" aria-label="' + esc(f.name) + '님의 위치">' + friendPin() + '<span aria-hidden="true">' + esc(f.name) + '님의 위치</span></button>';
    }).join('');
  }

  /* ---------- POI 상세 ---------- */
  var poiTimer = null;
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-poi]');
    if (!b || !root.contains(b)) return;
    showPoi(b.getAttribute('data-poi'));
    app.go('poi');
  });
  function showPoi(key) {
    var p = POIS[key] || POIS.lib;
    $('cpp-poi-name').textContent = p.name;
    $('cpp-poi-cat').textContent = p.cat;
    var photo = $('cpp-poi-photo');
    photo.style.setProperty('--c', p.color);
    photo.innerHTML = '<svg><use href="#cpp-p-' + p.glyph + '"/></svg>';
    $('cpp-poi-loading').hidden = false;
    $('cpp-poi-summary').hidden = true;
    $('cpp-poi-summary').textContent = p.summary;
    clearTimeout(poiTimer);
    poiTimer = setTimeout(function () {
      $('cpp-poi-loading').hidden = true;
      $('cpp-poi-summary').hidden = false;
    }, 700);
  }
  showPoi('lib');

  /* ---------- 글쓰기 ---------- */
  var board = null;
  root.querySelector('[data-sheet="board"]').addEventListener('click', function (e) {
    var b = e.target.closest('[data-board]');
    if (!b) return;
    board = b.getAttribute('data-board');
    $('cpp-board-label').textContent = CAT[board].board;
    $('cpp-board-btn').classList.add('chosen');
    $('cpp-write-error').hidden = true;
    app.close();
  });
  $('cpp-anon').addEventListener('click', function () {
    var on = this.getAttribute('aria-pressed') !== 'true';
    this.setAttribute('aria-pressed', String(on));
    this.querySelector('span').textContent = on ? '익명게시' : '실명게시';
  });
  $('cpp-write-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var t = $('cpp-write-title').value.trim(), body = $('cpp-write-body').value.trim();
    var err = !board ? '게시판을 선택해 주세요.' : !t ? '제목을 입력해주세요.' : !body ? '내용을 입력해주세요.' : '';
    $('cpp-write-error').textContent = err;
    $('cpp-write-error').hidden = !err;
    if (err) return;
    var id = posts.length + 1;
    posts.unshift({ id: id, cat: board, x: 44, y: 56, title: t, body: body, nick: '익명', time: '방금 전', likes: 0, comments: [] });
    activeTags = {};
    Array.prototype.forEach.call(root.querySelectorAll('[data-tag]'), function (b) { b.setAttribute('aria-pressed', 'false'); });
    setDay(20);
    $('cpp-write-form').reset();
    board = null;
    $('cpp-board-label').textContent = '게시판을 선택해 주세요.';
    $('cpp-board-btn').classList.remove('chosen');
    app.go('map');
    app.toast('등록 완료! #' + id);
  });

  /* ---------- 녹음 등록 (가짜) ---------- */
  var recState = 'idle';
  function setRec(s) {
    recState = s;
    $('cpp-rec-btn').setAttribute('aria-pressed', String(s === 'rec'));
    $('cpp-rec-state').textContent = s === 'rec' ? '녹음 중...' : s === 'done' ? '녹음 완료' : '대기 중';
  }
  $('cpp-rec-btn').addEventListener('click', function () { setRec(recState === 'rec' ? 'done' : 'rec'); });
  $('cpp-rec-register').addEventListener('click', function () {
    if (recState !== 'done') { app.toast('녹음을 완료한 뒤 등록해주세요.'); return; }
    app.close();
    setRec('idle');
    app.toast('녹음을 등록했어요 (샘플)');
  });

  /* ---------- 친구 ---------- */
  function renderFriends() {
    var q = $('cpp-friend-search').value.trim();
    var list = friends.filter(function (f) { return !q || f.name.indexOf(q) >= 0; });
    $('cpp-friend-list').innerHTML = list.map(function (f) {
      var label = f.shared ? '공유 중' : f.requested ? '요청됨' : '위치공유요청';
      return '<li><span><strong>' + esc(f.name) + '</strong><small>' + esc(f.mail) + '</small></span>' +
        '<button type="button" class="proto-btn cpp-btn-purple" data-share="' + f.id + '"' + (f.requested || f.shared ? ' disabled' : '') + '>' + label + '</button></li>';
    }).join('');
    $('cpp-friend-empty').hidden = list.length > 0;
  }
  renderFriends();
  $('cpp-friend-search').addEventListener('input', renderFriends);
  $('cpp-friend-refresh').addEventListener('click', function () { renderFriends(); app.toast('친구 목록을 새로 불러왔어요'); });
  $('cpp-friend-list').addEventListener('click', function (e) {
    var b = e.target.closest('[data-share]');
    if (!b) return;
    var f = friends.filter(function (x) { return x.id === b.getAttribute('data-share'); })[0];
    f.requested = true;
    renderFriends();
    var next = $('cpp-friend-list').querySelector('button:not([disabled])') || $('cpp-friend-search');
    next.focus();
    app.toast('위치 공유 요청을 보냈습니다.');
    // 친구가 알림에서 수락했다고 가정: 잠시 뒤 지도에 친구 위치 마커가 생기고 알림이 온다
    setTimeout(function () {
      f.shared = true;
      renderFriends();
      renderFriendMarkers();
      notis.unshift({ id: ++nid, type: 'location_share_accepted', title: '위치가 공유되었습니다', message: f.name + ' 님이 위치 공유를 수락했습니다. 지도에서 확인해 보세요.', time: '방금 전' });
      renderNotis();
      app.toast(f.name + '님이 위치 공유를 수락했어요. 지도에서 확인해 보세요');
    }, 1600);
  });
  $('cpp-addfriend-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('cpp-addfriend-id').value.trim();
    if (!v) { $('cpp-addfriend-id').focus(); return; }
    $('cpp-addfriend-id').value = '';
    app.close();
    app.toast('친구 요청을 보냈습니다.');
  });

  /* ---------- 알림 ---------- */
  function renderNotis() {
    $('cpp-noti-list').innerHTML = notis.map(function (n) {
      var actions = (n.type === 'friend_request' || n.type === 'location_share_request')
        ? '<div class="cpp-noti-actions"><button type="button" class="proto-btn cpp-btn-gray" data-noti-reject="' + n.id + '">거절</button><button type="button" class="proto-btn cpp-btn-purple" data-noti-accept="' + n.id + '">수락</button></div>'
        : '';
      return '<li><strong>' + esc(n.title) + '</strong><p>' + esc(n.message) + '</p><small>' + esc(n.time) + '</small>' + actions + '</li>';
    }).join('');
    $('cpp-noti-empty').hidden = notis.length > 0;
    $('cpp-bell-dot').hidden = !notis.some(function (n) { return n.type === 'friend_request' || n.type === 'location_share_request' || n.type === 'location_share_accepted'; });
  }
  renderNotis();
  $('cpp-noti-list').addEventListener('click', function (e) {
    var b = e.target.closest('[data-noti-accept],[data-noti-reject]');
    if (!b) return;
    var accept = b.hasAttribute('data-noti-accept');
    var id = +(b.getAttribute('data-noti-accept') || b.getAttribute('data-noti-reject'));
    var n = notis.filter(function (x) { return x.id === id; })[0];
    notis = notis.filter(function (x) { return x.id !== id; });
    if (n.type === 'friend_request') {
      if (accept) friends.push({ id: 'cloud3', name: n.who, mail: 'cloud3', x: 56, y: 28, shared: false, requested: false });
      renderFriends();
      app.toast(accept ? '친구 요청을 수락했습니다.' : '친구 요청을 거절했습니다.');
    } else {
      app.toast(accept ? '위치 공유 요청을 수락했습니다.' : '위치 공유 요청을 거절했습니다.');
    }
    renderNotis();
    var next = $('cpp-noti-list').querySelector('button') || root.querySelector('[data-screen="notification"] [data-back]');
    next.focus();
  });
})();
