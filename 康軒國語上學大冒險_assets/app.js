import { BoardGame3D, PAWN_STYLES, PATH_POINTS, renderPawnPreviews } from './game3d.js';
import { KANGXUAN_GRADES } from './kangxuan_data.js';

const DEFAULT_NAMES = ['小宇', '小涵', '阿傑', '琪琪', '小樂', '米米'];
const GOAL_TILE = PATH_POINTS.length - 1; // 18
const STUDENT_START_TILE = 4;
const CHANCE_TOTAL = 6;

/** 簡易 Web Audio 音效合成器 */
class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }
  _ctx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }
  _tone(freq, dur, type = 'sine', vol = 0.14, delay = 0) {
    if (!this.enabled) return;
    const ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }
  flip() { this._tone(520, 0.08, 'triangle', 0.12); }
  draw() {
    this._tone(440, 0.09, 'triangle', 0.12, 0);
    this._tone(554, 0.09, 'triangle', 0.12, 0.08);
    this._tone(659, 0.14, 'triangle', 0.14, 0.16);
  }
  correct() {
    this._tone(587, 0.12, 'sine', 0.16, 0);
    this._tone(880, 0.22, 'sine', 0.18, 0.1);
  }
  wrong() {
    this._tone(260, 0.18, 'sawtooth', 0.11, 0);
    this._tone(195, 0.28, 'sawtooth', 0.11, 0.16);
  }
  chance() {
    this._tone(660, 0.1, 'sine', 0.15, 0);
    this._tone(880, 0.1, 'sine', 0.15, 0.09);
    this._tone(1174, 0.22, 'sine', 0.16, 0.18);
  }
  bark() {
    this._tone(380, 0.09, 'sawtooth', 0.12, 0);
    this._tone(520, 0.11, 'sawtooth', 0.12, 0.12);
  }
  win() {
    [523, 659, 784, 1046].forEach((f, i) => this._tone(f, 0.24, 'triangle', 0.16, i * 0.12));
  }
  lose() {
    [392, 349, 311, 261].forEach((f, i) => this._tone(f, 0.24, 'sawtooth', 0.11, i * 0.15));
  }
}

const sfx = new SoundFX();
let pawnPreviews = {};
let board3d = null;

// 設定狀態
const setupState = {
  playerCount: 2,
  cardCount: 12,
  grade: '一上',
  selectedLessonNums: new Set(), // 目前所選年級已勾選的課次編號
  players: DEFAULT_NAMES.map((name, i) => ({
    name,
    styleId: PAWN_STYLES[i % PAWN_STYLES.length].id,
  })),
};

// 遊戲狀態
let game = null;
let gameSessionId = 0;
let toastTimer = null;

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/** 取得目前所選年級、所勾選課文的所有不重複原圖語詞卡 */
function getSelectedWordCards() {
  const lessons = KANGXUAN_GRADES[setupState.grade] || [];
  const seen = new Set();
  const list = [];
  lessons.forEach((l) => {
    if (!setupState.selectedLessonNums.has(l.num)) return;
    l.cards.forEach((c) => {
      if (!seen.has(c.word)) {
        seen.add(c.word);
        list.push(c);
      }
    });
  });
  return list;
}

/** 切換年級時，自動預設勾選前幾課直到滿足目前難度（方便老師一鍵開玩，同時仍可自由複選調整） */
function autoSelectLessonsForGrade(grade) {
  setupState.selectedLessonNums.clear();
  const lessons = KANGXUAN_GRADES[grade] || [];
  let sum = 0;
  for (const l of lessons) {
    setupState.selectedLessonNums.add(l.num);
    sum += l.cards.length;
    if (sum >= setupState.cardCount) break;
  }
}

// ==================== 第一頁：設定畫面邏輯 ====================
function initSetupUI() {
  pawnPreviews = renderPawnPreviews();

  // 1. 人數按鈕
  const countBtns = document.querySelectorAll('#player-count-selector .count-btn');
  countBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      countBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      setupState.playerCount = Number(btn.dataset.count);
      renderPlayersConfigList();
    });
  });

  // 2. 難度滑桿與 8 / 12 / 16 / 18 張快捷鈕
  const slider = document.getElementById('card-count-slider');
  const label = document.getElementById('card-count-label');
  const miniPills = document.querySelectorAll('.quick-diff-btns .mini-pill');

  const updateCardCountUI = (val) => {
    setupState.cardCount = val;
    slider.value = String(val);
    const tier = val <= 9 ? '入門' : val <= 13 ? '標準' : val <= 16 ? '進階' : '挑戰';
    label.textContent = `${val} 張（${tier}）`;
    miniPills.forEach((p) => p.classList.toggle('active', Number(p.dataset.cards) === val));
    validateLessonSelection();
  };

  slider.addEventListener('input', () => updateCardCountUI(Number(slider.value)));
  miniPills.forEach((p) => {
    p.addEventListener('click', () => updateCardCountUI(Number(p.dataset.cards)));
  });

  // 3. 康軒國語年級按鈕（一上～六上）
  const gradeBtns = document.querySelectorAll('#grade-tabs .grade-tab-btn');
  gradeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      gradeBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      setupState.grade = btn.dataset.grade;
      autoSelectLessonsForGrade(setupState.grade);
      renderLessonsForGrade();
    });
  });

  document.getElementById('select-all-lessons-btn').addEventListener('click', () => {
    const lessons = KANGXUAN_GRADES[setupState.grade] || [];
    setupState.selectedLessonNums = new Set(lessons.map((l) => l.num));
    renderLessonsForGrade();
  });

  document.getElementById('clear-lessons-btn').addEventListener('click', () => {
    setupState.selectedLessonNums.clear();
    renderLessonsForGrade();
  });

  // 預設載入「一上」並自動勾選課次
  autoSelectLessonsForGrade(setupState.grade);
  renderLessonsForGrade();
  renderPlayersConfigList();

  // 開始遊戲
  document.getElementById('start-game-btn').addEventListener('click', () => {
    const pool = getSelectedWordCards();
    if (pool.length < setupState.cardCount) {
      validateLessonSelection();
      return;
    }
    startNewGame(pool);
  });
}

function renderLessonsForGrade() {
  const grid = document.getElementById('lesson-grid');
  grid.innerHTML = '';
  const lessons = KANGXUAN_GRADES[setupState.grade] || [];

  lessons.forEach((lesson) => {
    const isChecked = setupState.selectedLessonNums.has(lesson.num);
    const label = document.createElement('label');
    label.className = 'lesson-chip' + (isChecked ? ' checked' : '');
    label.title = `${lesson.label} ${lesson.title}（${lesson.cards.length} 張原圖語詞卡）`;

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = isChecked;
    cb.addEventListener('change', () => {
      if (cb.checked) {
        setupState.selectedLessonNums.add(lesson.num);
      } else {
        setupState.selectedLessonNums.delete(lesson.num);
      }
      label.classList.toggle('checked', cb.checked);
      validateLessonSelection();
    });

    const text = document.createElement('span');
    text.className = 'lesson-chip-text';
    text.textContent = `${lesson.label} ${lesson.title}`;

    const count = document.createElement('span');
    count.className = 'lesson-chip-count';
    count.textContent = `${lesson.cards.length}詞`;

    label.appendChild(cb);
    label.appendChild(text);
    label.appendChild(count);
    grid.appendChild(label);
  });

  validateLessonSelection();
}

function validateLessonSelection() {
  const pool = getSelectedWordCards();
  const selectedCount = setupState.selectedLessonNums.size;
  const need = setupState.cardCount;
  const summaryEl = document.getElementById('lesson-summary-text');
  const warnBox = document.getElementById('lesson-warning-box');
  const okBox = document.getElementById('lesson-ok-box');
  const startBtn = document.getElementById('start-game-btn');

  summaryEl.textContent = `【${setupState.grade}】已複選 ${selectedCount} 課，共 ${pool.length} 個語詞`;

  if (pool.length < need) {
    warnBox.classList.remove('hidden');
    okBox.classList.add('hidden');
    const short = need - pool.length;
    warnBox.textContent = `⚠️ 目前勾選的課文語詞只有 ${pool.length} 張，不足所選難易度 ${need} 張（還差 ${short} 張）！可以「複選更多課文」，或調低難易度張數喔。`;
    startBtn.disabled = true;
  } else {
    warnBox.classList.add('hidden');
    okBox.classList.remove('hidden');
    okBox.textContent = `✅ 已備齊 ${pool.length} 個原圖語詞卡，開局將隨機抽出 ${need} 張放到 3D 棋盤上！`;
    startBtn.disabled = false;
  }
}

function renderPlayersConfigList() {
  const container = document.getElementById('players-config-list');
  container.innerHTML = '';

  for (let i = 0; i < setupState.playerCount; i++) {
    const cfg = setupState.players[i];
    const row = document.createElement('div');
    row.className = 'player-row';

    const preview = document.createElement('img');
    preview.className = 'player-preview-img';
    preview.src = pawnPreviews[cfg.styleId];
    preview.alt = cfg.name;

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'player-name-input';
    input.value = cfg.name;
    input.maxLength = 8;
    input.placeholder = `玩家 ${i + 1}`;
    input.addEventListener('input', () => {
      cfg.name = input.value.trim() || `玩家${i + 1}`;
    });

    const picker = document.createElement('div');
    picker.className = 'pawn-picker';
    PAWN_STYLES.forEach((style) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pawn-opt-btn' + (cfg.styleId === style.id ? ' selected' : '');
      btn.title = style.name;
      const img = document.createElement('img');
      img.src = pawnPreviews[style.id];
      img.alt = style.name;
      btn.appendChild(img);
      btn.addEventListener('click', () => {
        cfg.styleId = style.id;
        preview.src = pawnPreviews[style.id];
        picker.querySelectorAll('.pawn-opt-btn').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
      });
      picker.appendChild(btn);
    });

    row.appendChild(preview);
    row.appendChild(input);
    row.appendChild(picker);
    container.appendChild(row);
  }
}

// ==================== 第二頁：遊戲流程邏輯 ====================
function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  document.getElementById(screenId).classList.add('active');
}

function showToast(text, icon = '✨', variant = 'info', durationMs = 2600) {
  const banner = document.getElementById('toast-banner');
  document.getElementById('toast-icon').textContent = icon;
  document.getElementById('toast-text').textContent = text;
  banner.className = `toast-banner ${variant}`;
  if (toastTimer) clearTimeout(toastTimer);
  if (durationMs > 0) {
    toastTimer = setTimeout(() => banner.classList.add('hidden'), durationMs);
  }
}

function startNewGame(poolOverride = null) {
  const pool = poolOverride || getSelectedWordCards();
  if (pool.length < setupState.cardCount) return;

  showScreen('game-screen');
  document.getElementById('gameover-modal').classList.add('hidden');
  document.getElementById('chance-modal').classList.add('hidden');

  if (!board3d) {
    board3d = new BoardGame3D(document.getElementById('canvas-container'), {
      onVocabCardClick: handleVocabCardClick,
      onChanceCardClick: handleChanceCardClick,
    });
  } else {
    board3d.resize();
  }

  const players = [];
  for (let i = 0; i < setupState.playerCount; i++) {
    const cfg = setupState.players[i];
    const style = PAWN_STYLES.find((s) => s.id === cfg.styleId) || PAWN_STYLES[0];
    players.push({
      id: i,
      name: cfg.name || DEFAULT_NAMES[i],
      styleId: cfg.styleId,
      color: style.color,
      tile: STUDENT_START_TILE,
      arrived: false,
    });
  }

  // 從所選課文的原圖語詞卡中隨機抽出指定張數（8~18 張）並洗牌
  const boardCards = shuffle(pool).slice(0, setupState.cardCount);

  gameSessionId += 1;
  const sessionId = gameSessionId;

  game = {
    sessionId,
    grade: setupState.grade,
    players,
    boardCards,
    puppyTile: 0,
    round: 1,
    currentPlayerIdx: 0,
    phase: 'openingPeek', // openingPeek | openingCountdown | awaitDraw | guessing | busy | over
    openingPeeked: [],
    targetCards: [],      // [{ word, src, fb, found }]
    flippedThisTurn: [],
    chanceRemaining: CHANCE_TOTAL,
    chanceUsedFlags: Array(CHANCE_TOTAL).fill(false),
    pendingChanceIndex: null,
  };

  board3d.setupBoard({
    players: game.players,
    boardCards: game.boardCards,
    chanceCount: CHANCE_TOTAL,
  });
  board3d.resetCamera();

  updateHUD();
  showToast('👀 開局記憶時間！請先任選 3 張國語語詞卡打開看（已選 0 / 3 張）', '🧠', 'info', 0);
}

function getDogStepsForRound(roundNum) {
  return roundNum > 3 ? 2 : 1;
}

function updateHUD() {
  if (!game) return;
  const cur = game.players[game.currentPlayerIdx];
  const dogSteps = getDogStepsForRound(game.round);

  document.getElementById('hud-round-text').textContent = `第 ${game.round} 輪`;
  const dogChip = document.getElementById('hud-dog-chip');
  dogChip.classList.toggle('accelerated', dogSteps >= 2);
  document.getElementById('hud-dog-speed-text').textContent =
    dogSteps >= 2 ? '🔥 加速中！本輪結束小狗 +2 格' : '本輪結束小狗 +1 格（第3輪後+2）';
  document.getElementById('hud-chance-text').textContent = `機會卡 ${game.chanceRemaining} / ${CHANCE_TOTAL}`;

  document.getElementById('current-grade-badge').textContent = `康軒國語 ${game.grade}｜目前輪到`;
  document.getElementById('current-player-avatar').src = pawnPreviews[cur.styleId];
  document.getElementById('current-player-name').textContent = cur.name;
  document.getElementById('current-player-pos').textContent = cur.arrived
    ? '🏫 已安全抵達學校！'
    : `目前位置：第 ${cur.tile} / ${GOAL_TILE} 格`;
  document.getElementById('helper-mode-note').classList.toggle('hidden', !cur.arrived);

  const drawBtn = document.getElementById('draw-cards-btn');
  drawBtn.disabled = game.phase !== 'awaitDraw';

  const grid = document.getElementById('target-cards-grid');
  const foundCount = game.targetCards.filter((t) => t.found).length;
  document.getElementById('target-progress-text').textContent = `${foundCount} / 3`;

  if (game.phase === 'openingPeek') {
    grid.innerHTML = `<div class="target-placeholder">👀 開局記憶階段<br />請先在棋盤上任選 <strong>3 張</strong> 打開看！<br />（已選 ${game.openingPeeked.length} / 3 張）</div>`;
  } else if (game.phase === 'openingCountdown') {
    grid.innerHTML = '<div class="target-placeholder">🧠 快記住這 3 張的位置！<br />10 秒後蓋牌正式開始遊戲</div>';
  } else if (game.targetCards.length === 0) {
    grid.innerHTML = '<div class="target-placeholder">請先按下上方按鈕<br />抽出 3 張語詞卡！</div>';
  } else {
    grid.innerHTML = '';
    game.targetCards.forEach((item) => {
      const div = document.createElement('div');
      div.className = 'target-card-item' + (item.found ? ' found' : '');
      const img = document.createElement('img');
      img.src = encodeURI(item.src);
      img.alt = item.word;
      img.onerror = () => {
        if (item.fb && !img.dataset.fbTried) {
          img.dataset.fbTried = '1';
          img.src = encodeURI(item.fb);
        }
      };
      div.appendChild(img);
      if (item.found) {
        const badge = document.createElement('div');
        badge.className = 'target-card-badge';
        badge.textContent = '✓';
        div.appendChild(badge);
      }
      grid.appendChild(div);
    });
  }

  const safeCount = game.players.filter((p) => p.arrived).length;
  document.getElementById('safe-count-text').textContent = `${safeCount}/${game.players.length} 到校`;

  const progList = document.getElementById('progress-list');
  progList.innerHTML = '';

  const dogRow = document.createElement('div');
  dogRow.className = 'prog-item';
  dogRow.innerHTML = `
    <span class="prog-name">🐶 小狗</span>
    <div class="prog-bar-wrap">
      <div class="prog-bar-fill" style="width:${(game.puppyTile / GOAL_TILE) * 100}%; background:#d97706;"></div>
    </div>
    <span class="prog-val">${game.puppyTile}/${GOAL_TILE}</span>
  `;
  progList.appendChild(dogRow);

  game.players.forEach((p, idx) => {
    const row = document.createElement('div');
    row.className = 'prog-item';
    const marker = idx === game.currentPlayerIdx ? '▶ ' : '';
    row.innerHTML = `
      <span class="prog-name" style="color:${p.color}">${marker}${p.name}</span>
      <div class="prog-bar-wrap">
        <div class="prog-bar-fill" style="width:${(p.tile / GOAL_TILE) * 100}%; background:${p.color};"></div>
      </div>
      <span class="prog-val">${p.arrived ? '🏫' : `${p.tile}/${GOAL_TILE}`}</span>
    `;
    progList.appendChild(row);
  });

  const hint = document.getElementById('bottom-hint-bar');
  if (hint) {
    if (game.phase === 'openingPeek') {
      hint.textContent = `👀 開局記憶時間：請先在棋盤上任選 3 張國語語詞卡打開記住位置（已選 ${game.openingPeeked.length} / 3 張），選滿後倒數 10 秒蓋牌！`;
    } else if (game.phase === 'openingCountdown') {
      hint.textContent = '🧠 記憶倒數中！請大家一起記住這 3 張語詞卡的位置，10 秒後將自動蓋起來開始遊戲！';
    } else if (game.phase === 'awaitDraw') {
      hint.textContent = `🎲 輪到「${cur.name}」：請按右側「隨機抽 3 張語詞卡」，或點擊左下方「⭐ 機會卡疊」幫助隊友前進！`;
    } else if (game.phase === 'guessing') {
      hint.textContent = '🃏 請憑記憶點擊棋盤上蓋起來的語詞卡，找出右側這 3 張目標卡！';
    }
  }
}

/** 按下「隨機抽 3 張不重複語詞卡」 */
function handleDrawTargetCards() {
  if (!game || game.phase !== 'awaitDraw') return;
  sfx.draw();
  const picked = shuffle(game.boardCards).slice(0, 3);
  game.targetCards = picked.map((c) => ({ ...c, found: false }));
  game.flippedThisTurn = [];
  game.phase = 'guessing';
  updateHUD();
  showToast(`抽出了：${picked.map((c) => c.word).join('、')}！請在棋盤上翻開它們！`, '🎲', 'info', 3000);
}

function getAdvancingPlayerIndex() {
  const cur = game.players[game.currentPlayerIdx];
  if (!cur.arrived) return game.currentPlayerIdx;
  const activePlayers = game.players.filter((p) => !p.arrived);
  if (activePlayers.length === 0) return -1;
  activePlayers.sort((a, b) => a.tile - b.tile);
  return activePlayers[0].id;
}

/** 點擊棋盤上的 3D 語詞卡 */
async function handleVocabCardClick(cardIndex) {
  if (!game || game.phase === 'over') return;

  // 開局任選 3 張打開記憶 → 10 秒倒數後蓋牌才開始遊戲
  if (game.phase === 'openingPeek') {
    if (game.openingPeeked.includes(cardIndex)) return;
    game.openingPeeked.push(cardIndex);
    sfx.flip();
    board3d.setCardFlipped(cardIndex, true, 'neutral');
    const count = game.openingPeeked.length;
    updateHUD();

    if (count < 3) {
      showToast(`👀 開局記憶時間！已打開 ${count} / 3 張，請再選 ${3 - count} 張！`, '🧠', 'info', 0);
      return;
    }

    const mySession = game.sessionId;
    game.phase = 'openingCountdown';
    updateHUD();
    sfx.draw();

    for (let sec = 10; sec >= 1; sec--) {
      showToast(`🧠 快記住這 3 張語詞卡的位置！${sec} 秒後蓋牌正式開始遊戲...`, '⏳', 'info', 0);
      await sleep(1000);
      if (!game || game.sessionId !== mySession || game.phase !== 'openingCountdown') return;
    }

    game.openingPeeked.forEach((idx) => board3d.setCardFlipped(idx, false));
    game.openingPeeked = [];
    game.phase = 'awaitDraw';
    sfx.flip();
    updateHUD();
    showToast(`🎒 記憶結束，遊戲正式開始！輪到「${game.players[0].name}」按下抽卡按鈕！`, '🎉', 'success', 3200);
    return;
  }

  if (game.phase === 'awaitDraw') {
    showToast('請先按右側「🎲 隨機抽 3 張語詞卡」按鈕喔！', '👆', 'info', 2200);
    return;
  }
  if (game.phase !== 'guessing') return;
  if (game.flippedThisTurn.includes(cardIndex)) return;

  const cardItem = game.boardCards[cardIndex];
  const word = cardItem.word;
  const targetMatch = game.targetCards.find((t) => t.word === word && !t.found);

  game.phase = 'busy';
  game.flippedThisTurn.push(cardIndex);
  sfx.flip();

  if (targetMatch) {
    targetMatch.found = true;
    board3d.setCardFlipped(cardIndex, true, 'correct');
    sfx.correct();

    const moverIdx = getAdvancingPlayerIndex();
    if (moverIdx >= 0) {
      const mover = game.players[moverIdx];
      mover.tile = Math.min(GOAL_TILE, mover.tile + 1);
      if (mover.tile >= GOAL_TILE) mover.arrived = true;
      updateHUD();
      showToast(`答對「${word}」！${mover.name} 前進 1 格！`, '✅', 'success', 2000);
      await board3d.animatePawnTo(moverIdx, game.players);
    }

    if (checkVictory()) return;

    const allFound = game.targetCards.every((t) => t.found);
    if (allFound) {
      showToast('🎉 太厲害了！3 張全部答對！準備換下一位玩家', '🌟', 'success', 1900);
      await sleep(1800);
      await endCurrentTurn();
    } else {
      game.phase = 'guessing';
      updateHUD();
    }
  } else {
    board3d.setCardFlipped(cardIndex, true, 'wrong');
    sfx.wrong();

    const mySession = game.sessionId;
    for (let sec = 5; sec >= 1; sec--) {
      showToast(`翻到「${word}」不在目標中！記住位置，${sec} 秒後換下一位...`, '⏳', 'warning', 0);
      await sleep(1000);
      if (!game || game.sessionId !== mySession || game.phase === 'over') return;
    }

    await endCurrentTurn();
  }
}

async function endCurrentTurn() {
  if (!game || game.phase === 'over') return;

  game.flippedThisTurn.forEach((idx) => board3d.setCardFlipped(idx, false));
  game.flippedThisTurn = [];
  game.targetCards = [];

  const isEndOfRound = game.currentPlayerIdx === game.players.length - 1;

  if (isEndOfRound) {
    const steps = getDogStepsForRound(game.round);
    const nextDogTile = Math.min(GOAL_TILE, game.puppyTile + steps);
    showToast(
      steps >= 2
        ? `🐶 第 ${game.round} 輪結束！小狗加速追趕，前進 ${steps} 格！`
        : `🐶 第 ${game.round} 輪結束！後面的小狗前進 ${steps} 格！`,
      '🐾',
      'warning',
      2400
    );
    sfx.bark();
    await sleep(350);
    await board3d.animatePuppySteps(nextDogTile);
    game.puppyTile = nextDogTile;
    updateHUD();

    if (checkDefeat()) return;

    game.round += 1;
    game.currentPlayerIdx = 0;

    if (game.round === 4) {
      showToast('⚠️ 進入第 4 輪！從這輪起小狗每次結束會加速前進 2 格喔！', '🔥', 'warning', 3200);
    } else {
      showToast(`🔔 第 ${game.round} 輪開始！輪到「${game.players[0].name}」`, '🎒', 'info', 2200);
    }
  } else {
    game.currentPlayerIdx += 1;
    const nextP = game.players[game.currentPlayerIdx];
    showToast(`換「${nextP.name}」的回合！請按右側按鈕抽 3 張語詞卡`, '👉', 'info', 2200);
  }

  game.phase = 'awaitDraw';
  updateHUD();
}

function handleChanceCardClick(chanceIndex) {
  if (!game || (game.phase !== 'awaitDraw' && game.phase !== 'guessing')) {
    if (game && (game.phase === 'openingPeek' || game.phase === 'openingCountdown')) {
      showToast('請先完成開局 3 張記憶，遊戲開始後才能使用機會卡喔！', '👀', 'info', 2200);
    }
    return;
  }
  if (game.chanceUsedFlags[chanceIndex]) return;

  const eligible = game.players.filter((p) => !p.arrived);
  if (eligible.length === 0) return;

  game.pendingChanceIndex = chanceIndex;
  const optionsEl = document.getElementById('chance-player-options');
  optionsEl.innerHTML = '';

  eligible.forEach((p) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chance-player-btn';
    btn.innerHTML = `
      <img src="${pawnPreviews[p.styleId]}" alt="${p.name}" />
      <div>
        <div>${p.name}</div>
        <div style="font-size:0.78rem; color:#64748b;">目前第 ${p.tile} 格 → +1</div>
      </div>
    `;
    btn.addEventListener('click', () => applyChanceCardToPlayer(p.id));
    optionsEl.appendChild(btn);
  });

  document.getElementById('chance-modal').classList.remove('hidden');
}

async function applyChanceCardToPlayer(playerId) {
  document.getElementById('chance-modal').classList.add('hidden');
  if (!game || game.pendingChanceIndex === null) return;

  const chanceIdx = game.pendingChanceIndex;
  game.pendingChanceIndex = null;

  const prevPhase = game.phase;
  game.phase = 'busy';
  game.chanceUsedFlags[chanceIdx] = true;
  game.chanceRemaining -= 1;
  board3d.markChanceCardUsed(chanceIdx);
  sfx.chance();

  const target = game.players[playerId];
  target.tile = Math.min(GOAL_TILE, target.tile + 1);
  if (target.tile >= GOAL_TILE) target.arrived = true;
  updateHUD();

  showToast(`⭐ 使用機會卡！「${target.name}」立刻前進 1 格！`, '✨', 'success', 2400);
  await board3d.animatePawnTo(playerId, game.players);

  if (checkVictory()) return;

  game.phase = prevPhase;
  updateHUD();
}

function checkVictory() {
  if (game.players.every((p) => p.arrived)) {
    finishGame(true);
    return true;
  }
  return false;
}

function checkDefeat() {
  const caught = game.players.find((p) => !p.arrived && game.puppyTile >= p.tile);
  if (caught) {
    finishGame(false, caught.name);
    return true;
  }
  return false;
}

function finishGame(isWin, caughtName = '') {
  game.phase = 'over';
  updateHUD();

  const modal = document.getElementById('gameover-modal');
  document.getElementById('gameover-emoji').textContent = isWin ? '🏫🎉' : '🐶💦';
  document.getElementById('gameover-title').textContent = isWin
    ? '太棒了！全體平安到校勝利！'
    : `哎呀！${caughtName} 被小狗追上囉！`;
  document.getElementById('gameover-desc').textContent = isWin
    ? '大家發揮超強的記憶力與團隊合作，成功甩開小狗一起走進學校大門！'
    : '小狗跑得太快啦！不過沒關係，大家已經記住很多語詞卡的位置，再挑戰一次一定能過關！';

  const chanceUsed = CHANCE_TOTAL - game.chanceRemaining;
  document.getElementById('gameover-stats').innerHTML = `
    <div class="stat-cell"><span>總輪數</span><strong>第 ${game.round} 輪</strong></div>
    <div class="stat-cell"><span>記憶卡數</span><strong>${game.boardCards.length} 張</strong></div>
    <div class="stat-cell"><span>使用機會卡</span><strong>${chanceUsed} / ${CHANCE_TOTAL}</strong></div>
  `;

  if (isWin) {
    sfx.win();
    board3d.launchConfetti();
  } else {
    sfx.lose();
  }

  modal.classList.remove('hidden');
}

function initGameControls() {
  document.getElementById('draw-cards-btn').addEventListener('click', handleDrawTargetCards);
  document.getElementById('reset-camera-btn').addEventListener('click', () => board3d?.resetCamera());

  const soundBtn = document.getElementById('toggle-sound-btn');
  soundBtn.addEventListener('click', () => {
    sfx.enabled = !sfx.enabled;
    soundBtn.textContent = sfx.enabled ? '🔊 音效開' : '🔇 靜音';
  });

  document.getElementById('back-setup-btn').addEventListener('click', () => {
    game = null;
    showScreen('setup-screen');
  });

  document.getElementById('show-rules-btn').addEventListener('click', () => {
    document.getElementById('rules-modal').classList.remove('hidden');
  });
  document.getElementById('close-rules-btn').addEventListener('click', () => {
    document.getElementById('rules-modal').classList.add('hidden');
  });

  document.getElementById('chance-cancel-btn').addEventListener('click', () => {
    if (game) game.pendingChanceIndex = null;
    document.getElementById('chance-modal').classList.add('hidden');
  });

  document.getElementById('play-again-btn').addEventListener('click', () => startNewGame());
  document.getElementById('gameover-setup-btn').addEventListener('click', () => {
    document.getElementById('gameover-modal').classList.add('hidden');
    game = null;
    showScreen('setup-screen');
  });
}

initSetupUI();
initGameControls();
