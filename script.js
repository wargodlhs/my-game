/* 마감 청소: 게임 로직
 * 흐름: 시작 -> (튜토리얼) -> 카운트다운 -> 본게임 30초 -> 마무리 연출 -> 결과 / 점수 기록
 * 규칙: 쓰레기는 왼쪽, 비품과 분실물은 오른쪽. 카드당 1.5초, 정답 +1, 분실물 +10, 오답과 시간 초과 -1(0점 미만 없음) */
(function () {
  'use strict';

  /* ---------- 규칙과 카드 데이터 ---------- */
  var RULES = {
    totalTimeSec: 30,
    cardTimeSec: 1.5,
    penaltySec: 1,
    lostPoints: 10,
    lostRate: 0.08,        // 카드 약 12장에 한 장꼴로 분실물
    trashRatio: 0.65,      // 일반 카드 중 쓰레기 비율
    swipeThresholdPx: 58,
    flickMinPx: 28,
    flickVelocityPxMs: 0.45,
    countdownSteps: [3, 2, 1],
    countdownStepMs: 800,
    finishFxMs: 2500,
    finishFxReducedMs: 1000,
    recentMax: 10
  };
  var STORAGE_KEY = 'maegam-cleanup:v1';

  var TRASH_ITEMS = [
    ['trash-bag', '쓰레기봉투'], ['crumpled-tissue', '구겨진 휴지'], ['stained-napkin', '얼룩진 냅킨'],
    ['wet-wipe', '젖은 물티슈'], ['cigarette-butt', '담배꽁초'], ['crushed-can', '찌그러진 캔'],
    ['broken-bottle', '깨진 술병'], ['empty-paper-cup', '빈 종이컵'], ['bent-straw', '꺾인 빨대'],
    ['bottle-cap', '병뚜껑'], ['empty-cork', '빈 코르크'], ['torn-receipt', '찢어진 영수증'],
    ['leftover-snack', '남은 안주'], ['empty-pet-bottle', '빈 페트병'], ['empty-snack-bag', '빈 과자봉지'],
    ['lemon-peel', '레몬 껍질']
  ].map(function (x) { return { id: x[0], name: x[1] }; });

  var HAZARD_ITEMS = [
    ['ceramic-vase', '도자기 화병'], ['neon-signboard', '네온 입간판'], ['crystal-ashtray', '크리스탈 재떨이'],
    ['champagne-cooler', '샴페인 쿨러'], ['wine-glass', '와인잔'], ['whiskey-decanter', '위스키 디캔터'],
    ['mixing-glass', '믹싱 글라스'], ['candle-lamp', '유리 촛대'], ['mood-lamp', '크리스탈 무드등'],
    ['aroma-diffuser', '아로마 디퓨저']
  ].map(function (x) { return { id: x[0], name: x[1] }; });

  var LOST_ITEMS = [
    ['leather-watch', '가죽 손목시계', 'S'], ['gold-necklace', '골드 목걸이', 'S'], ['gem-ring', '보석 반지', 'S'], ['drop-earring', '물방울 귀걸이', 'S'],
    ['smart-phone', '스마트폰', 'A'], ['car-smartkey', '자동차 스마트키', 'A'], ['fountain-pen', '고급 만년필', 'A'], ['tinted-sunglasses', '틴트 선글라스', 'A'],
    ['metal-lighter', '금속 라이터', 'B'], ['leather-wallet', '가죽 지갑', 'B'], ['fedora-hat', '페도라 모자', 'B'], ['antique-perfume', '클래식 향수병', 'B'],
    ['silk-handkerchief', '실크 손수건', 'C'], ['silk-tie', '실크 넥타이', 'C'], ['money-clip', '실버 머니클립', 'C'], ['compact-mirror', '손거울', 'C'],
    ['classic-lipstick', '클래식 립스틱', 'D'], ['card-case', '가죽 명함집', 'D'], ['wireless-earbuds', '무선 이어폰', 'D'], ['cigarette-pack', '담뱃갑', 'D']
  ].map(function (x) { return { id: x[0], name: x[1], tier: x[2] }; });

  var TIER_WEIGHTS = [['S', 0.05], ['A', 0.15], ['B', 0.20], ['C', 0.25], ['D', 0.35]];

  var HINTS = {
    trash: '<strong class="hl is-trash">쓰레기</strong>는 <strong class="hl is-trash">왼쪽 쓰레기통</strong>으로 드래그하세요',
    hazard: '<strong class="hl is-storage">비품</strong>은 <strong class="hl is-storage">오른쪽 보관함</strong>으로 드래그하세요',
    lost: '<strong class="hl is-gold">분실물</strong>은 <strong class="hl is-storage">오른쪽 보관함</strong>으로 드래그하세요'
  };
  var DRAG_HINTS = {
    left: '가운데 카드를 <strong class="hl is-trash">왼쪽 쓰레기통</strong>으로 <strong class="hl is-gold">드래그</strong>해주세요!',
    right: '가운데 카드를 <strong class="hl is-storage">오른쪽 보관함</strong>으로 <strong class="hl is-gold">드래그</strong>해주세요!',
    both: '카드를 <strong class="hl is-gold">좌우로 드래그</strong>하세요!'
  };
  var PLAY_GUIDE = '카드를 좌우로 드래그하거나 <strong class="hl is-gold">← →</strong> 키를 누르세요';

  /* ---------- 요소 ---------- */
  function $(id) { return document.getElementById(id); }
  var el = {
    mute: $('mute-btn'),
    start: $('screen-start'), play: $('screen-play'), result: $('screen-result'), records: $('screen-records'),
    btnStart: $('btn-start'), btnTutorial: $('btn-tutorial'), btnRecords: $('btn-records'),
    btnRetry: $('btn-retry'), btnHome: $('btn-home'), btnRecordsBack: $('btn-records-back'),
    title: $('play-title'),
    scoreBox: $('score-box'), scoreText: $('score-text'), scorePop: $('score-pop'),
    timerBox: $('timer-box'), timerBar: $('timer-bar'), timerText: $('timer-text'),
    arena: $('arena'), stage: $('stage'), deck: $('deck'), flyLayer: $('fly-layer'), fxLayer: $('fx-layer'), slot: $('card-slot'),
    zoneLeft: $('zone-left'), zoneRight: $('zone-right'), feedback: $('feedback'),
    resultTitle: $('result-title'), resultBanner: $('result-banner'), resultScore: $('result-score'),
    resultCorrect: $('result-correct'), resultWrong: $('result-wrong'), resultBest: $('result-best'),
    recordsBest: $('records-best'), recordsList: $('records-list'), recordsEmpty: $('records-empty')
  };

  /* ---------- SVG 마크업 ---------- */
  function swipeIcon(dir) {
    if (dir === 'left') {
      return '<svg class="rail-svg" viewBox="0 0 88 64" fill="none" aria-hidden="true" focusable="false">' +
        '<path d="M64 18 Q40 8 17 16.5" stroke="#f09c9c" stroke-width="3.2" stroke-linecap="round"/>' +
        '<path d="M24 10.6 L14 17.2 L25.6 20.4" stroke="#f09c9c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<g class="rail-cursor"><circle cx="56" cy="25" r="6.2" stroke="#f09c9c" stroke-width="1.8" opacity="0.78"/>' +
        '<circle cx="56" cy="25" r="2.1" fill="#f09c9c"/>' +
        '<path d="M56 25 L56 50 L62.2 44.2 L66.5 53.8 L70.5 51.8 L66.3 42.2 L74.2 41.8 Z" fill="rgba(240,156,156,0.18)" stroke="#f09c9c" stroke-width="2.2" stroke-linejoin="round"/></g></svg>';
    }
    return '<svg class="rail-svg" viewBox="0 0 88 64" fill="none" aria-hidden="true" focusable="false">' +
      '<path d="M24 18 Q48 8 71 16.5" stroke="#72d5cb" stroke-width="3.2" stroke-linecap="round"/>' +
      '<path d="M64 10.6 L74 17.2 L62.4 20.4" stroke="#72d5cb" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<g class="rail-cursor"><circle cx="24" cy="25" r="6.2" stroke="#72d5cb" stroke-width="1.8" opacity="0.78"/>' +
      '<circle cx="24" cy="25" r="2.1" fill="#72d5cb"/>' +
      '<path d="M24 25 L24 50 L30.2 44.2 L34.5 53.8 L38.5 51.8 L34.3 42.2 L42.2 41.8 Z" fill="rgba(114,213,203,0.18)" stroke="#72d5cb" stroke-width="2.2" stroke-linejoin="round"/></g></svg>';
  }

  var BROOM_CLEAN =
    '<svg class="finish-broom-svg is-clean" viewBox="0 0 120 120" width="132" height="132" fill="none" aria-hidden="true">' +
    '<g class="broom-body">' +
    '<path d="M77 16 C81 12.5 87.5 13 90.5 17 C93.5 21 93 27 89 31 L76 47 L62 36 Z" fill="#f4d67e" stroke="#162126" stroke-width="5.5" stroke-linejoin="round"/>' +
    '<path d="M51 39 C59 33 70 34 77 41 C83 47 85 57 80 65 L69 78 L38 52 Z" fill="#e6b85c" stroke="#162126" stroke-width="5.5" stroke-linejoin="round"/>' +
    '<path d="M38 52 L70 78 C64 89 58 98 48 103 C37 101 25 93 17 81 C25 73 33 63 38 52 Z" fill="#fff2c2" stroke="#162126" stroke-width="5.5" stroke-linejoin="round"/>' +
    '<path d="M33 88 L40 79 M47 96 L53 86" stroke="#162126" stroke-width="5.5" stroke-linecap="round"/>' +
    '<line x1="42" y1="56" x2="66" y2="75" stroke="#c98e3a" stroke-width="4" stroke-linecap="round"/></g>' +
    '<g><path class="sparkle s1" d="M23 36 L26 43 L33 46 L26 49 L23 56 L20 49 L13 46 L20 43 Z" fill="#fff3b0"/>' +
    '<path class="sparkle s2" d="M39 20 L41 25 L46 27 L41 29 L39 34 L37 29 L32 27 L37 25 Z" fill="#9ed6af"/>' +
    '<path class="sparkle s3" d="M98 64 L100.5 70 L106.5 72.5 L100.5 75 L98 81 L95.5 75 L89.5 72.5 L95.5 70 Z" fill="#f4d67e"/></g></svg>';

  var BROOM_BROKEN =
    '<svg class="finish-broom-svg is-broken" viewBox="0 0 120 120" width="132" height="132" fill="none" aria-hidden="true">' +
    '<g transform="translate(8 -6) rotate(18 82 28)"><path d="M77 14 C81 10.5 87.5 11 90.5 15 C93.5 19 93 25 89 29 L80 40 L73 36 L68 41 L64 34 Z" fill="#8f7f84" stroke="#181519" stroke-width="5" stroke-linejoin="round"/></g>' +
    '<g transform="translate(-4 5) rotate(-7 54 74)">' +
    '<path d="M51 44 L61 46 L67 41 L74 47 C81 53 83 62 78 69 L68 81 L37 56 C41 50 46 46 51 44 Z" fill="#77686d" stroke="#181519" stroke-width="5" stroke-linejoin="round"/>' +
    '<path d="M37 56 L69 81 C63 91 57 100 47 105 C36 103 24 95 16 83 C24 75 32 66 37 56 Z" fill="#a89aa0" stroke="#181519" stroke-width="5" stroke-linejoin="round"/>' +
    '<path d="M32 90 L39 81 M46 98 L52 88" stroke="#181519" stroke-width="5" stroke-linecap="round"/></g>' +
    '<g stroke="#ff7a88" stroke-width="3.2" stroke-linecap="round"><line x1="60" y1="32" x2="53" y2="26"/><line x1="87" y1="44" x2="96" y2="41"/><line x1="69" y1="24" x2="67" y2="16"/></g></svg>';

  var STAMP_FINISH =
    '<svg class="finish-stamp-svg is-success" viewBox="0 0 236 144" width="236" height="144" aria-hidden="true"><g transform="rotate(-18 118 72)">' +
    '<rect x="18" y="40" width="200" height="64" rx="14" fill="rgba(10, 34, 20, 0.86)" stroke="#2ec468" stroke-width="6"/>' +
    '<rect x="27" y="48" width="182" height="48" rx="8" fill="none" stroke="#2ec468" stroke-width="2.5"/>' +
    '<text x="118" y="74" text-anchor="middle" dominant-baseline="central" fill="#3ee07a" font-family="system-ui, -apple-system, \'Segoe UI\', sans-serif" font-size="31" font-weight="900" letter-spacing="2.4">FINISH</text>' +
    '<g fill="rgba(10, 34, 20, 0.65)"><circle cx="40" cy="42" r="2.2"/><circle cx="86" cy="40" r="1.8"/><circle cx="172" cy="103" r="2.4"/><circle cx="203" cy="50" r="2"/><circle cx="56" cy="102" r="1.9"/><circle cx="138" cy="41" r="1.7"/></g></g></svg>';

  var STAMP_FAIL =
    '<svg class="finish-stamp-svg is-fail" viewBox="0 0 216 116" width="216" height="116" aria-hidden="true"><g transform="rotate(-8 108 58)">' +
    '<rect x="24" y="25" width="168" height="66" rx="3" fill="rgba(38, 10, 16, 0.88)" stroke="#eb3646" stroke-width="7.5"/>' +
    '<text x="108" y="60" text-anchor="middle" dominant-baseline="central" fill="#ff4d5e" font-family="system-ui, -apple-system, \'Segoe UI\', sans-serif" font-size="44" font-weight="900" letter-spacing="4">FAIL</text>' +
    '<g fill="rgba(38, 10, 16, 0.65)"><circle cx="42" cy="26" r="2.4"/><circle cx="124" cy="25" r="2"/><circle cx="178" cy="89" r="2.5"/><circle cx="32" cy="74" r="2.1"/><circle cx="96" cy="90" r="1.9"/><circle cx="160" cy="27" r="2.2"/></g></g></svg>';

  function finishFxMarkup(ok) {
    return '<div class="finish-fx" aria-live="assertive"><div class="finish-stage">' +
      (ok ? BROOM_CLEAN : BROOM_BROKEN) +
      '<div class="finish-stamp-wrap">' + (ok ? STAMP_FINISH : STAMP_FAIL) + '</div></div></div>';
  }

  /* ---------- 저장 (localStorage를 못 써도 플레이 가능) ---------- */
  var data = { best: null, recent: [] };
  var tutorialSeen = false; // 저장하지 않음: 페이지를 새로 열면 항상 튜토리얼부터

  function toScore(value) {
    var n = Number(value);
    return isFinite(n) ? Math.max(0, Math.floor(n)) : null;
  }
  function loadData() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      data.best = saved.best === null || saved.best === undefined ? null : toScore(saved.best);
      data.recent = (Array.isArray(saved.recent) ? saved.recent : [])
        .map(function (r) { return { score: toScore(r && r.score), at: Number(r && r.at) }; })
        .filter(function (r) { return r.score !== null && isFinite(r.at); })
        .slice(0, RULES.recentMax);
    } catch (e) { /* 읽을 수 없으면 기본값 */ }
  }
  function saveData() {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) { /* 메모리에만 유지 */ }
  }

  /* ---------- 상태 ---------- */
  var S = {
    phase: 'START',
    score: 0, correct: 0, wrong: 0,
    timeRemaining: RULES.totalTimeSec,
    cardTimeRemaining: RULES.cardTimeSec,
    card: null, nextUid: 1, lastItemId: null,
    bags: { trash: [], hazard: [] }, usedLost: {},
    tutorialDeck: [], tutorialIndex: 0,
    timerId: null, countdownTimer: null, finishTimer: null, transitionTimer: null, lastTickAt: 0,
    feedbackSeq: 0, lastFeedback: { html: '', kind: '' }, hintTimer: null,
    isNewBest: false
  };

  var PLAY_PHASES = { TUTORIAL: 1, COUNTDOWN: 1, PLAYING: 1, FINISH_FX: 1 };

  function setPhase(phase) {
    S.phase = phase;
    document.body.setAttribute('data-phase', phase);
    if (PLAY_PHASES[phase]) el.play.setAttribute('data-phase', phase);
  }
  function showScreen(name) {
    ['start', 'play', 'result', 'records'].forEach(function (key) { el[key].hidden = key !== name; });
    var target = el[name].querySelector('[data-autofocus]');
    if (target) target.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  function esc(text) {
    return String(text).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function flash(node, cls, ms) {
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
    node._timers = node._timers || {};
    clearTimeout(node._timers[cls]);
    node._timers[cls] = setTimeout(function () { node.classList.remove(cls); }, ms);
  }

  /* ---------- 카드 뽑기 ---------- */
  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function drawFromBag(kind) {
    var bag = S.bags[kind];
    if (bag.length === 0) {
      bag = shuffle(kind === 'trash' ? TRASH_ITEMS : HAZARD_ITEMS);
      // 다시 섞은 직후 같은 물건이 연달아 나오지 않게
      if (bag.length > 1 && bag[bag.length - 1].id === S.lastItemId) {
        var t = bag[0]; bag[0] = bag[bag.length - 1]; bag[bag.length - 1] = t;
      }
      S.bags[kind] = bag;
    }
    return bag.pop();
  }
  function drawLost() {
    var roll = Math.random();
    var acc = 0;
    var tier = 'D';
    for (var i = 0; i < TIER_WEIGHTS.length; i++) {
      acc += TIER_WEIGHTS[i][1];
      if (roll < acc) { tier = TIER_WEIGHTS[i][0]; break; }
    }
    var pool = LOST_ITEMS.filter(function (it) { return it.tier === tier && !S.usedLost[it.id]; });
    if (pool.length === 0) pool = LOST_ITEMS.filter(function (it) { return !S.usedLost[it.id]; });
    if (pool.length === 0) { S.usedLost = {}; pool = LOST_ITEMS; }
    var picked = pool[Math.floor(Math.random() * pool.length)];
    S.usedLost[picked.id] = true;
    return picked;
  }
  function makeCard(kind, item, isTutorial) {
    return {
      uid: S.nextUid++,
      kind: kind,
      expectedDir: kind === 'trash' ? 'left' : 'right',
      item: item,
      isTutorial: !!isTutorial
    };
  }
  function drawCard() {
    var kind;
    var item;
    if (Math.random() < RULES.lostRate) {
      kind = 'lost';
      item = drawLost();
    } else {
      kind = Math.random() < RULES.trashRatio ? 'trash' : 'hazard';
      item = drawFromBag(kind);
    }
    S.lastItemId = item.id;
    return makeCard(kind, item, false);
  }

  /* ---------- 카드 렌더링 ---------- */
  function cardMarkup(card, showTimer) {
    var isLost = card.kind === 'lost';
    return '<div id="active-card" class="sort-card' + (isLost ? ' is-lost' : '') + (card.isTutorial ? ' is-tutorial' : '') +
      '" data-card-uid="' + card.uid + '" data-card-kind="' + card.kind + '" role="img" aria-label="' + esc(card.item.name) + '">' +
      (isLost ? '<span class="card-badge">분실물</span>' : '') +
      '<span class="card-stamp is-trash" aria-hidden="true">◀ 버리기</span>' +
      '<span class="card-stamp is-keep" aria-hidden="true">보관 ▶</span>' +
      '<div class="card-art"><img class="card-svg" src="assets/icons/' + card.item.id + '.svg" alt="" draggable="false"></div>' +
      '<div class="card-name">' + esc(card.item.name) + '</div>' +
      '<div class="card-timer-track' + (showTimer ? '' : ' is-hidden') + '" aria-hidden="true"><div id="card-timer-bar" class="card-timer-bar" style="width:100%"></div></div>' +
      '</div>';
  }
  function renderCard() {
    el.slot.innerHTML = cardMarkup(S.card, S.phase === 'PLAYING');
  }
  function activeCard() { return $('active-card'); }

  function setFeedback(html, kind) {
    el.feedback.innerHTML = '<span>' + html + '</span>';
    el.feedback.className = 'sort-feedback' + (kind ? ' is-' + kind : '');
  }
  function recordFeedback(html, kind) {
    S.feedbackSeq++;
    S.lastFeedback = { html: html, kind: kind };
    setFeedback(html, kind);
  }

  function setGuides(hidden) {
    el.deck.classList.toggle('is-hidden', hidden);
    Array.prototype.forEach.call(el.stage.querySelectorAll('.swipe-rail'), function (rail) {
      rail.classList.toggle('is-hidden', hidden);
    });
  }
  function setGuideDir(dir) {
    el.arena.classList.toggle('is-guide-left', dir === 'left');
    el.arena.classList.toggle('is-guide-right', dir === 'right');
  }

  /* ---------- 점수와 시간 표시 ---------- */
  function renderScore() { el.scoreText.textContent = S.score; }
  function renderClock() {
    var pct = Math.max(0, Math.min(100, (S.timeRemaining / RULES.totalTimeSec) * 100));
    el.timerText.textContent = S.timeRemaining.toFixed(1) + '초';
    el.timerBar.style.width = pct.toFixed(1) + '%';
    el.timerBar.className = 'timer-bar' + (pct <= 25 ? ' danger' : pct <= 50 ? ' warning' : '');
    el.timerBox.classList.toggle('is-danger', pct <= 25 && S.phase === 'PLAYING');
    var bar = $('card-timer-bar');
    if (bar && S.phase === 'PLAYING') {
      var cp = Math.max(0, Math.min(100, (S.cardTimeRemaining / RULES.cardTimeSec) * 100));
      bar.style.width = cp.toFixed(1) + '%';
      bar.className = 'card-timer-bar' + (cp <= 25 ? ' danger' : cp <= 50 ? ' warning' : '');
    }
  }
  function popScore(text, cls) {
    el.scorePop.textContent = text;
    el.scorePop.className = 'score-pop ' + cls;
    void el.scorePop.offsetWidth;
    el.scorePop.classList.add('is-show');
  }

  /* ---------- 연출 ---------- */
  function spawnFly(outcome) {
    var ghost = document.createElement('div');
    var dirClass = outcome.direction === 'left' ? ' fly-left' : outcome.direction === 'right' ? ' fly-right' : ' fly-timeout';
    ghost.className = 'sort-card fly-card' + (outcome.card.kind === 'lost' ? ' is-lost' : '') + dirClass +
      (outcome.type === 'correct' ? ' is-correct' : ' is-wrong');
    ghost.setAttribute('data-card-kind', outcome.card.kind);
    ghost.innerHTML = '<div class="card-art"><img class="card-svg" src="assets/icons/' + outcome.card.item.id + '.svg" alt=""></div>' +
      '<div class="card-name">' + esc(outcome.card.item.name) + '</div>';
    el.flyLayer.appendChild(ghost);
    setTimeout(function () { if (ghost.parentNode) ghost.parentNode.removeChild(ghost); }, 280);
  }
  function spawnToast(outcome) {
    var isLost = outcome.card.kind === 'lost';
    var tail = '−' + RULES.penaltySec + '초';
    var text;
    var cls;
    var ttl = 620;
    if (outcome.type === 'correct' && isLost) {
      text = '★ ' + outcome.card.item.name + ' 획득! +' + RULES.lostPoints;
      cls = 'is-loot';
      ttl = 860;
    } else if (outcome.type === 'wrong') {
      text = isLost ? '✕ ' + outcome.card.item.name + ' 소멸! ' + tail : '✕ 오분류 ' + tail;
      cls = isLost ? 'is-error is-lost-broken' : 'is-error';
      ttl = isLost ? 760 : 620;
    } else if (outcome.type === 'timeout') {
      text = isLost ? '✕ ' + outcome.card.item.name + ' 소멸! ' + tail : '✕ 시간 초과 ' + tail;
      cls = isLost ? 'is-error is-lost-broken' : 'is-error';
      ttl = isLost ? 760 : 620;
    } else {
      return;
    }
    while (el.fxLayer.children.length >= 2) el.fxLayer.removeChild(el.fxLayer.firstElementChild);
    var toast = document.createElement('div');
    toast.className = 'fx-toast ' + cls;
    toast.textContent = text;
    el.fxLayer.appendChild(toast);
    setTimeout(function () { if (toast.parentNode) toast.parentNode.removeChild(toast); }, ttl);
  }
  function playOutcomeFx(outcome, scored) {
    var isErr = outcome.type === 'wrong' || outcome.type === 'timeout';
    var isLoot = outcome.type === 'correct' && outcome.card.kind === 'lost';
    spawnFly(outcome);
    if (!scored) return;
    spawnToast(outcome);
    if (outcome.direction) {
      var zoneClasses = ['is-hit-left', 'is-hit-right', 'is-wrong-left', 'is-wrong-right', 'is-loot-right'];
      var next = isErr ? (outcome.direction === 'left' ? 'is-wrong-left' : 'is-wrong-right')
        : isLoot ? 'is-loot-right'
        : (outcome.direction === 'left' ? 'is-hit-left' : 'is-hit-right');
      zoneClasses.forEach(function (c) { el.arena.classList.remove(c); });
      void el.arena.offsetWidth;
      el.arena.classList.add(next);
      clearTimeout(el.arena._hit);
      el.arena._hit = setTimeout(function () { el.arena.classList.remove(next); }, isLoot ? 380 : isErr ? 280 : 220);
    }
    if (isErr) {
      el.play.classList.remove('is-fx-loot');
      flash(el.play, 'is-fx-error', 280);
      flash(el.timerBox, 'is-penalty', 580);
    } else if (isLoot) {
      el.play.classList.remove('is-fx-error');
      flash(el.play, 'is-fx-loot', 380);
      flash(el.scoreBox, 'is-big-gain', 700);
      flash(el.scoreText, 'bump', 460);
      popScore('+' + RULES.lostPoints, 'is-big');
    } else {
      flash(el.scoreBox, 'is-gain', 320);
      flash(el.scoreText, 'bump', 320);
      popScore('+1', 'is-gain');
    }
  }

  /* ---------- 분류 처리 ---------- */
  function inputOpen() {
    return (S.phase === 'PLAYING' || S.phase === 'TUTORIAL') && !S.transitionTimer;
  }

  function wrongMessage(card, tail) {
    if (card.kind === 'lost') return card.item.name + ' 소멸! ' + tail;
    if (card.kind === 'hazard') return card.item.name + '을(를) 버렸습니다! ' + tail;
    return '쓰레기를 보관함에 넣었습니다! ' + tail;
  }

  function submit(direction) {
    if (!inputOpen() || (direction !== 'left' && direction !== 'right')) return;
    var card = S.card;
    if (!card) return;
    if (S.phase === 'TUTORIAL') { submitTutorial(card, direction); return; }

    var correct = direction === card.expectedDir;
    var outcome = { card: card, direction: direction, type: correct ? 'correct' : 'wrong' };
    var message;
    var kind;

    if (correct) {
      S.correct += 1;
      if (card.kind === 'lost') {
        S.score += RULES.lostPoints;
        message = '분실물 [' + esc(card.item.name) + '] 획득! +' + RULES.lostPoints;
        kind = 'item';
        window.Sfx.play('item');
      } else {
        S.score += 1;
        message = card.kind === 'trash' ? '정리 완료 +1' : '보관 완료 +1';
        kind = 'ok';
        window.Sfx.play('clear');
      }
    } else {
      S.wrong += 1;
      S.timeRemaining = Math.max(0, S.timeRemaining - RULES.penaltySec);
      message = esc(wrongMessage(card, '(-' + RULES.penaltySec + '초)'));
      kind = 'error';
      window.Sfx.play('hazard');
    }

    renderScore();
    recordFeedback(message, kind);
    nextCard();
    playOutcomeFx(outcome, true);
    if (S.timeRemaining <= 0) finishGame();
  }

  function handleCardTimeout() {
    var card = S.card;
    S.wrong += 1;
    S.timeRemaining = Math.max(0, S.timeRemaining - RULES.penaltySec);
    var tail = '(-' + RULES.penaltySec + '초)';
    var message = card.kind === 'lost'
      ? '시간 초과! ' + esc(card.item.name) + ' 소멸 ' + tail
      : '시간 초과! ' + tail;
    window.Sfx.play('hazard');
    renderScore();
    recordFeedback(message, 'error');
    nextCard();
    playOutcomeFx({ card: card, direction: null, type: 'timeout' }, true);
    if (S.timeRemaining <= 0) finishGame();
  }

  function nextCard() {
    S.card = drawCard();
    S.cardTimeRemaining = RULES.cardTimeSec;
    cancelDrag();
    renderCard();
    renderClock();
  }

  /* ---------- 튜토리얼 ---------- */
  function buildTutorialDeck() {
    S.bags = { trash: [], hazard: [] };
    S.usedLost = {};
    S.lastItemId = null;
    S.tutorialDeck = [
      makeCard('trash', drawFromBag('trash'), true),
      makeCard('hazard', drawFromBag('hazard'), true),
      makeCard('lost', drawLost(), true)
    ];
  }
  function showTutorialCard() {
    S.card = S.tutorialDeck[S.tutorialIndex];
    el.title.textContent = '청소 튜토리얼 · ' + (S.tutorialIndex + 1) + ' / ' + S.tutorialDeck.length;
    renderCard();
    setGuideDir(S.card.expectedDir);
    recordFeedback(HINTS[S.card.kind] + ' <span class="hint-sub">(← → 키, 구역 클릭도 가능)</span>', 'hint');
  }
  function startTutorial() {
    clearTimers();
    cancelDrag();
    buildTutorialDeck();
    S.tutorialIndex = 0;
    S.score = 0; S.timeRemaining = RULES.totalTimeSec;
    renderScore(); renderClock();
    el.flyLayer.textContent = '';
    el.fxLayer.textContent = '';
    setGuides(false);
    setPhase('TUTORIAL');
    showScreen('play');
    showTutorialCard();
  }
  function submitTutorial(card, direction) {
    if (direction !== card.expectedDir) {
      window.Sfx.play('hazard');
      recordFeedback(HINTS[card.kind], 'hint');
      var node = activeCard();
      if (node) flash(node, 'is-shake', 280);
      return;
    }
    var message;
    var kind = 'ok';
    if (card.kind === 'lost') {
      message = '분실물 [' + esc(card.item.name) + '] 보관! (본게임에서 +' + RULES.lostPoints + '점)';
      kind = 'item';
      window.Sfx.play('item');
    } else {
      message = card.kind === 'trash' ? '정리 완료!' : '보관 완료!';
      window.Sfx.play('clear');
    }
    recordFeedback(message, kind);
    playOutcomeFx({ card: card, direction: direction, type: 'correct' }, false);

    S.tutorialIndex += 1;
    if (S.tutorialIndex >= S.tutorialDeck.length) {
      tutorialSeen = true;
      setGuideDir(null);
      // 마지막 카드를 치우고 입력을 막은 채 잠시 대기한 뒤 시작
      S.card = null;
      cancelDrag();
      el.slot.textContent = '';
      setGuides(true);
      S.transitionTimer = setTimeout(function () {
        S.transitionTimer = null;
        startCountdown();
      }, 450);
    } else {
      showTutorialCard();
    }
  }

  /* ---------- 카운트다운 ---------- */
  function clearTimers() {
    clearInterval(S.timerId);
    clearTimeout(S.countdownTimer);
    clearTimeout(S.finishTimer);
    clearTimeout(S.transitionTimer);
    S.timerId = S.countdownTimer = S.finishTimer = S.transitionTimer = null;
  }
  function startCountdown() {
    clearTimers();
    cancelDrag();
    S.score = 0; S.correct = 0; S.wrong = 0;
    S.timeRemaining = RULES.totalTimeSec;
    renderScore(); renderClock();
    el.flyLayer.textContent = '';
    el.fxLayer.textContent = '';
    setGuideDir(null);
    setGuides(true);
    setPhase('COUNTDOWN');
    el.title.textContent = '실전 준비';
    setFeedback('곧 청소가 시작됩니다', '');
    showScreen('play');
    var steps = RULES.countdownSteps;
    var i = 0;
    function step() {
      el.slot.innerHTML = '<div class="countdown-display" aria-live="assertive"><span class="countdown-num">' + steps[i] +
        '</span><span class="countdown-label">' + RULES.totalTimeSec + '초 안에 최대한 많이 정리하세요!</span></div>';
      window.Sfx.play('scratch');
      i += 1;
      S.countdownTimer = setTimeout(i < steps.length ? step : beginPlay, RULES.countdownStepMs);
    }
    step();
  }

  /* ---------- 본게임 ---------- */
  function beginPlay() {
    clearTimers();
    S.score = 0; S.correct = 0; S.wrong = 0;
    S.bags = { trash: [], hazard: [] };
    S.usedLost = {};
    S.lastItemId = null;
    S.timeRemaining = RULES.totalTimeSec;
    S.cardTimeRemaining = RULES.cardTimeSec;
    setGuides(false);
    setPhase('PLAYING');
    el.title.textContent = '청소';
    renderScore();
    S.card = drawCard();
    renderCard();
    renderClock();
    recordFeedback(PLAY_GUIDE, '');
    S.lastTickAt = performance.now();
    S.timerId = setInterval(tick, 50);
  }
  function tick() {
    if (S.phase !== 'PLAYING') return;
    var now = performance.now();
    var delta = Math.max(0, Math.min(0.25, (now - S.lastTickAt) / 1000));
    S.lastTickAt = now;
    if (delta <= 0) return;
    S.timeRemaining = Math.max(0, S.timeRemaining - delta);
    S.cardTimeRemaining = Math.max(0, S.cardTimeRemaining - delta);
    if (S.timeRemaining <= 0) {
      renderClock();
      finishGame();
      return;
    }
    if (S.cardTimeRemaining <= 0) handleCardTimeout();
    renderClock();
  }

  function finishGame() {
    if (S.phase !== 'PLAYING') return;
    clearTimers();
    cancelDrag();

    // 결과는 한 번만 저장
    var prev = data.best;
    S.isNewBest = S.score > 0 && (prev === null || S.score > prev);
    if (prev === null || S.score > prev) data.best = S.score;
    data.recent.unshift({ score: S.score, at: Date.now() });
    data.recent = data.recent.slice(0, RULES.recentMax);
    saveData();

    window.Sfx.play(S.isNewBest ? 'fanfare' : 'clear');

    setPhase('FINISH_FX');
    setGuides(true);
    el.title.textContent = '시간 종료';
    el.slot.innerHTML = finishFxMarkup(true);
    recordFeedback('시간 종료! ' + S.score + '점', 'ok');
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    S.finishTimer = setTimeout(function () {
      S.finishTimer = null;
      showResult();
    }, reduced ? RULES.finishFxReducedMs : RULES.finishFxMs);
  }

  /* ---------- 결과와 기록 ---------- */
  function showResult() {
    setPhase('RESULT');
    el.resultTitle.textContent = '시간 종료!';
    el.resultBanner.hidden = !S.isNewBest;
    el.resultScore.textContent = S.score;
    el.resultCorrect.textContent = S.correct;
    el.resultWrong.textContent = S.wrong;
    el.resultBest.textContent = data.best === null ? S.score : data.best;
    showScreen('result');
  }
  function formatTime(ms) {
    return new Date(ms).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  }
  function renderRecords() {
    el.recordsBest.textContent = data.best === null ? '-' : data.best;
    el.recordsList.textContent = '';
    el.recordsEmpty.hidden = data.recent.length > 0;
    data.recent.forEach(function (rec) {
      var li = document.createElement('li');
      var score = document.createElement('span');
      score.className = 'rec-score';
      score.textContent = rec.score + '점';
      var time = document.createElement('span');
      time.className = 'rec-time';
      time.textContent = formatTime(rec.at);
      li.appendChild(score);
      li.appendChild(time);
      el.recordsList.appendChild(li);
    });
  }
  function goHome() {
    clearTimers();
    cancelDrag();
    setPhase('START');
    el.btnTutorial.hidden = true; // 튜토리얼은 처음 한 번만
    if (!tutorialSeen) el.btnStart.setAttribute('data-cue', ''); else el.btnStart.removeAttribute('data-cue');
    showScreen('start');
  }
  function goRecords() {
    setPhase('RECORDS');
    renderRecords();
    showScreen('records');
  }

  /* ---------- 드래그와 스와이프 ---------- */
  var drag = null;

  function setAim(dx) {
    el.arena.classList.toggle('is-aim-left', dx < -18);
    el.arena.classList.toggle('is-aim-right', dx > 18);
  }
  function cancelDrag() {
    drag = null;
    el.arena.classList.remove('is-aim-left', 'is-aim-right');
    var node = activeCard();
    if (node) { node.style.transform = ''; node.classList.remove('is-dragging'); }
  }
  function dragHint(preferred) {
    if (!inputOpen()) return;
    var html = DRAG_HINTS[preferred] || DRAG_HINTS.both;
    var seq = S.feedbackSeq;
    setFeedback(html, 'hint');
    clearTimeout(S.hintTimer);
    S.hintTimer = setTimeout(function () {
      if (S.feedbackSeq === seq) setFeedback(S.lastFeedback.html, S.lastFeedback.kind);
    }, 1800);
    var node = activeCard();
    if (node) {
      var cls = preferred === 'left' ? 'is-nudge-left' : preferred === 'right' ? 'is-nudge-right' : 'is-nudge-lr';
      node.classList.remove('is-nudge-left', 'is-nudge-right', 'is-nudge-lr');
      void node.offsetWidth;
      node.classList.add(cls);
      setTimeout(function () { node.classList.remove(cls); }, 520);
    }
    flash(el.arena, 'is-nudge-rails', 620);
  }

  el.stage.addEventListener('pointerdown', function (e) {
    if (!inputOpen()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var node = e.target.closest && e.target.closest('#active-card');
    if (!node) return;
    e.preventDefault();
    drag = { id: e.pointerId, startX: e.clientX, lastX: e.clientX, startTime: performance.now(), uid: node.getAttribute('data-card-uid') };
    node.classList.remove('is-nudge-left', 'is-nudge-right', 'is-nudge-lr');
    node.classList.add('is-dragging');
    try { el.stage.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
  });

  el.stage.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var node = activeCard();
    if (!inputOpen() || !node || node.getAttribute('data-card-uid') !== drag.uid) { cancelDrag(); return; }
    drag.lastX = e.clientX;
    var dx = e.clientX - drag.startX;
    var clamped = Math.max(-140, Math.min(140, dx));
    node.style.transform = 'translateX(' + clamped.toFixed(1) + 'px) rotate(' + (clamped * 0.14).toFixed(2) + 'deg)';
    setAim(dx);
    // 일정 거리 이상 움직이면 놓지 않아도 즉시 분류
    if (Math.abs(dx) >= RULES.swipeThresholdPx) {
      var dir = dx < 0 ? 'left' : 'right';
      try { el.stage.releasePointerCapture(drag.id); } catch (err) { /* 무시 */ }
      cancelDrag();
      submit(dir);
    }
  });

  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = (e.clientX === undefined ? drag.lastX : e.clientX) - drag.startX;
    var dt = Math.max(1, performance.now() - drag.startTime);
    var velocity = Math.abs(dx) / dt;
    try { el.stage.releasePointerCapture(drag.id); } catch (err) { /* 무시 */ }
    cancelDrag();
    if (e.type === 'pointercancel') return;
    if (Math.abs(dx) >= RULES.flickMinPx && velocity >= RULES.flickVelocityPxMs) submit(dx < 0 ? 'left' : 'right');
    else if (Math.abs(dx) < 10) dragHint('both');
  }
  el.stage.addEventListener('pointerup', endDrag);
  el.stage.addEventListener('pointercancel', endDrag);

  /* ---------- 버튼과 키보드 ---------- */
  el.zoneLeft.addEventListener('click', function () { submit('left'); });
  el.zoneRight.addEventListener('click', function () { submit('right'); });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (S.phase !== 'PLAYING' && S.phase !== 'TUTORIAL') return;
    e.preventDefault();
    if (e.repeat) return; // 키를 누르고 있어도 한 번에 한 장
    submit(e.key === 'ArrowLeft' ? 'left' : 'right');
  });

  el.btnStart.addEventListener('click', function () {
    window.Sfx.unlock(); // 오디오는 첫 시작 입력에서 활성화
    if (tutorialSeen) startCountdown(); else startTutorial();
  });
  el.btnTutorial.addEventListener('click', function () {
    window.Sfx.unlock();
    startTutorial();
  });
  el.btnRecords.addEventListener('click', goRecords);
  el.btnRecordsBack.addEventListener('click', goHome);
  el.btnRetry.addEventListener('click', goHome); // 다시 하기: 시작 화면으로
  el.btnHome.addEventListener('click', goHome);

  function renderMute() {
    var muted = window.Sfx.isMuted();
    el.mute.textContent = muted ? '🔇' : '🔊';
    el.mute.setAttribute('aria-pressed', muted ? 'true' : 'false');
    el.mute.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
  }
  el.mute.addEventListener('click', function () {
    window.Sfx.toggleMute();
    renderMute();
  });

  /* ---------- 시작 ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('[data-rail]'), function (node) {
    node.outerHTML = swipeIcon(node.getAttribute('data-rail'));
  });
  loadData();
  renderMute();
  // 오디오는 첫 입력에서 활성화
  ['pointerdown', 'keydown'].forEach(function (type) {
    document.addEventListener(type, function once() {
      document.removeEventListener(type, once, true);
      window.Sfx.unlock();
    }, true);
  });
  // 창을 처음 열면 시작 화면 없이 튜토리얼부터
  startTutorial();
})();
