// 畫面上的文字介面（大廳、等候室、HUD、結帳、結算），用 HTML 做比較清楚好讀
import { DIFFICULTY, BALANCE, CHARACTERS } from './config.js';

const $ = (root, sel) => root.querySelector(sel);
const hex = n => '#' + n.toString(16).padStart(6, '0');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const NAME_KEY = 'nightMarket.name';
const BAD_WORDS = ['笨蛋', '白癡', '白痴', '智障', '幹', '靠北', '去死', '垃圾', '低能'];
export const cleanName = raw => {
  let name = String(raw || '').trim().slice(0, 8);
  BAD_WORDS.forEach(w => { name = name.split(w).join('＊'.repeat(w.length)); });
  return name;
};
const medal = i => ['🥇', '🥈', '🥉'][i] ?? `${i + 1}`;
const STICK_DEADZONE = 0.2;
// 平板、手機等觸控裝置才顯示搖桿；網址加 ?touch 可在電腦上強制顯示
const detectTouch = () => navigator.maxTouchPoints > 0
  || window.matchMedia('(any-pointer: coarse)').matches
  || new URLSearchParams(location.search).has('touch');

export class UI {
  constructor(root) {
    this.root = root;
    this.isTouch = detectTouch();
    document.body.classList.toggle('touch', this.isTouch);
    this.stick = { x: 0, y: 0 };
    const howto = this.isTouch
      ? `<li>用左下角的搖桿移動</li>
         <li>走到頭上有餐點泡泡的客人旁，按右下角的 <kbd>接單</kbd></li>
         <li>到攤位按 <kbd>拿餐</kbd>（有些要站著等一下）</li>
         <li>回到客人身邊按 <kbd>送餐</kbd>，再算出要找多少錢</li>
         <li>拿錯了按 <kbd>丟掉</kbd></li>`
      : `<li>方向鍵 / WASD 移動</li>
         <li>走到頭上有餐點泡泡的客人旁，按 <kbd>空白鍵</kbd> 接單</li>
         <li>到攤位按 <kbd>空白鍵</kbd> 拿餐點（有些要站著等一下）</li>
         <li>回到客人身邊按 <kbd>空白鍵</kbd> 送餐，再算出要找多少錢</li>
         <li>拿錯了按 <kbd>Q</kbd> 丟掉</li>`;
    root.innerHTML = `
      <section id="loading" class="screen"><div class="panel"><h1>🏮 夜市跑腿王</h1><p class="sub" id="loadingText">連線中…</p></div></section>

      <section id="home" class="screen" hidden>
        <aside id="homeQr" class="home-qr" role="button" tabindex="0" title="點擊放大 QR Code" aria-label="學生掃碼加入遊戲（點擊放大）">
          <div id="qrcode"></div><b>學生掃碼加入</b><small>🔍 點擊放大</small><small class="qr-close">點一下關閉</small>
        </aside>
        <div class="panel">
          <h1>🏮 夜市跑腿王</h1>
          <p class="sub">接單、取餐、送餐、算找零，看誰賺最多！</p>
          <p id="roomLinkHint" class="room-link-hint" hidden></p>
          <label class="field"><span>你的名字</span><input id="nameInput" maxlength="8" placeholder="最多 8 個字" autocomplete="off"></label>
          <button id="createBtn" class="big">建立房間</button>
          <div class="divider">或是輸入房號加入</div>
          <div class="row">
            <input id="codeInput" class="code-input" inputmode="numeric" maxlength="4" placeholder="房號" autocomplete="off">
            <button id="joinBtn" class="big secondary">加入</button>
          </div>
          <p id="homeError" class="error"></p>
          <ol class="howto">${howto}</ol>
        </div>
      </section>

      <section id="lobby" class="screen" hidden>
        <div class="panel wide">
          <div class="room-code">房號 <b id="roomCode"></b></div>
          <p class="sub">把房號告訴同學，最多 ${CHARACTERS.length} 人</p>
          <div id="charPickerField" class="field"><span>選角色</span><div id="charPicker" class="chars-grid"></div></div>
          <div class="field"><span>玩家（<i id="playerCount"></i>）</span><ul id="playerList" class="player-list"></ul></div>
          <div id="settingsBox"></div>
          <button id="startGameBtn" class="big">開始遊戲</button>
          <p id="waitHint" class="sub"></p>
          <button id="leaveBtn" class="link">離開房間</button>
        </div>
      </section>

      <section id="hud" hidden>
        <div class="topbar">
          <span id="time">⏱ 0:00</span>
          <span id="money">💰 $0</span>
          <span id="combo"></span>
          <div id="roomControls" class="room-controls" hidden>
            <span>房號 <b id="roomHudCode"></b></span>
            <button id="qrBtn" type="button">📱 QR</button>
            <button id="manageRoomBtn" type="button">房間管理</button>
          </div>
        </div>
        <div id="board"></div>
        <ol id="rank"></ol>
        <div id="carry"></div>
        <div id="prompt"></div>
        <div id="toasts"></div>
        <div id="touch">
          <div id="stick"><div id="stickKnob"></div></div>
          <button id="dropBtn">丟掉</button>
          <button id="actionBtn">互動</button>
        </div>
      </section>

      <div id="countdown" hidden></div>

      <aside id="roomQr" class="room-qr" role="button" tabindex="0" title="點擊放大 QR Code" aria-label="掃描加入目前房間（點擊放大）" hidden>
        <div id="roomQrcode"></div><b>掃碼加入這間房</b><small>房號 <span id="roomQrCode"></span>・點擊放大</small>
        <small class="qr-close">點一下關閉</small>
      </aside>

      <section id="checkout" class="screen dim" hidden>
        <div class="panel checkout">
          <h2>🧾 結帳</h2>
          <div id="bill"></div>
          <div id="paid"></div>
          <div class="question">要找多少錢？選一個答案</div>
          <div id="choices" class="answer-choices"></div>
          <div id="feedback"></div>
          <button id="wrongOk" class="big" hidden>知道了，重新去拿餐</button>
        </div>
      </section>

      <section id="results" class="screen dim" hidden>
        <div class="panel wide">
          <h1>⏰ 收攤囉！</h1>
          <ol id="podium" class="podium"></ol>
          <div id="resultActions"></div>
        </div>
      </section>

      <section id="roomAdmin" class="room-admin" hidden>
        <div class="room-admin-card">
          <h2>房間管理</h2><p id="adminRoomCode" class="sub"></p>
          <ul id="gamePlayerList" class="player-list"></ul>
          <button id="closeRoomAdmin" class="link" type="button">關閉</button>
        </div>
      </section>
    `;

    this.el = {};
    ['loading', 'loadingText', 'home', 'lobby', 'hud', 'countdown', 'checkout', 'results',
      'nameInput', 'createBtn', 'codeInput', 'joinBtn', 'homeError', 'homeQr', 'qrcode', 'roomLinkHint',
      'roomQr', 'roomQrcode', 'roomQrCode',
      'roomCode', 'charPickerField', 'charPicker', 'playerCount', 'playerList', 'settingsBox', 'startGameBtn', 'waitHint', 'leaveBtn',
      'time', 'money', 'combo', 'board', 'rank', 'carry', 'prompt', 'toasts',
      'stick', 'stickKnob', 'dropBtn', 'actionBtn', 'roomControls', 'roomHudCode',
      'manageRoomBtn', 'roomAdmin', 'adminRoomCode', 'gamePlayerList', 'closeRoomAdmin',
      'bill', 'paid', 'choices', 'feedback', 'wrongOk', 'qrBtn', 'podium', 'resultActions']
      .forEach(id => { this.el[id] = $(root, '#' + id); });

    // 教師可在第一個畫面讓學生掃描後直接開啟遊戲。
    if (globalThis.QRCode) {
      new QRCode(this.el.qrcode, {
        text: 'https://ai9550.github.io/teacher/night-market/index.html',
        width: 136, height: 136, colorDark: '#241a12', colorLight: '#fff',
        correctLevel: QRCode.CorrectLevel.M,
      });
    } else {
      this.el.qrcode.textContent = 'QR 載入中…';
    }

    // ---------- 首頁 ----------
    try { this.el.nameInput.value = localStorage.getItem(NAME_KEY) || ''; } catch { /* 無法使用 localStorage 就算了 */ }
    const linkedRoom = new URLSearchParams(location.search).get('room') || '';
    if (/^\d{4}$/.test(linkedRoom)) {
      this.el.codeInput.value = linkedRoom;
      this.el.roomLinkHint.hidden = false;
      this.el.roomLinkHint.textContent = `已帶入房號 ${linkedRoom}，輸入姓名後按「加入」即可進房。`;
    }
    const readName = () => {
      const name = cleanName(this.el.nameInput.value);
      if (!name) { this.showError('請先輸入你的名字'); this.el.nameInput.focus(); return null; }
      try { localStorage.setItem(NAME_KEY, name); } catch { /* 略過 */ }
      return name;
    };
    this.el.createBtn.addEventListener('click', () => {
      const name = readName();
      if (name) this.busy(() => this.onCreate?.(name));
    });
    const join = () => {
      const name = readName();
      if (!name) return;
      const code = this.el.codeInput.value.trim();
      if (!/^\d{4}$/.test(code)) { this.showError('房號是 4 位數字'); return; }
      this.busy(() => this.onJoin?.(code, name));
    };
    this.el.joinBtn.addEventListener('click', join);
    this.el.codeInput.addEventListener('keydown', e => { if (e.key === 'Enter') join(); });
    this.el.codeInput.addEventListener('input', () => { this.el.codeInput.value = this.el.codeInput.value.replace(/\D/g, ''); });

    // ---------- 等候室 ----------
    this.el.charPicker.addEventListener('click', e => {
      const btn = e.target.closest('button');
      if (btn && !btn.disabled) this.onPickChar?.(Number(btn.dataset.i));
    });
    this.el.settingsBox.addEventListener('click', e => {
      const btn = e.target.closest('button[data-key]');
      if (!btn) return;
      const key = btn.dataset.key;
      this.onSettings?.({ [key]: key === 'difficulty' ? btn.dataset.value : Number(btn.dataset.value) });
    });
    this.el.settingsBox.addEventListener('change', e => {
      const toggle = e.target.closest('[data-host-plays]');
      if (toggle) this.onHostPlayChange?.(toggle.checked);
    });
    this.el.playerList.addEventListener('click', e => {
      const button = e.target.closest('button[data-kick]');
      if (button) this.onKick?.(button.dataset.kick);
    });
    this.el.gamePlayerList.addEventListener('click', e => {
      const button = e.target.closest('button[data-kick]');
      if (button) this.onKick?.(button.dataset.kick);
    });
    this.el.manageRoomBtn.addEventListener('click', () => {
      this.el.roomAdmin.hidden = false;
      this.updateRoomControls(this.currentRoom);
    });
    this.el.closeRoomAdmin.addEventListener('click', () => { this.el.roomAdmin.hidden = true; });
    this.el.startGameBtn.addEventListener('click', () => this.onStartGame?.());
    this.el.leaveBtn.addEventListener('click', () => this.onLeave?.());

    // ---------- 結帳四選一 ----------
    this.el.choices.addEventListener('pointerdown', e => {
      const btn = e.target.closest('button[data-v]');
      if (btn) { e.preventDefault(); this.pickChoice(btn); }
    });
    window.addEventListener('keydown', e => {
      if (!this.checkoutState) return;
      if (/^[1-4]$/.test(e.key)) this.pickChoice(this.el.choices.children[Number(e.key) - 1]);
      else if (e.key === 'Enter' && !this.el.wrongOk.hidden) this.closeCheckout();
      else return;
      e.preventDefault();
    });
    this.el.wrongOk.addEventListener('click', () => this.closeCheckout());

    // ---------- 首頁與房間 QR：點擊放大／再點關閉 ----------
    const toggleHomeQr = () => this.el.homeQr.classList.toggle('zoom');
    this.el.homeQr.addEventListener('click', toggleHomeQr);
    this.el.homeQr.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleHomeQr(); } });
    this.el.qrBtn.addEventListener('click', () => {
      this.qrZoom = true;
      this.updateRoomControls(this.currentRoom);
    });
    const toggleRoomQr = () => {
      this.qrZoom = !this.qrZoom;
      this.updateRoomControls(this.currentRoom);
    };
    this.el.roomQr.addEventListener('click', toggleRoomQr);
    this.el.roomQr.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleRoomQr(); } });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      this.el.homeQr.classList.remove('zoom');
      if (this.qrZoom) { this.qrZoom = false; this.updateRoomControls(this.currentRoom); }
    });

    // ---------- 觸控操作 ----------
    this.initStick();
    const press = (btn, fn) => btn.addEventListener('pointerdown', e => { e.preventDefault(); fn(); });
    press(this.el.actionBtn, () => this.onAction?.());
    press(this.el.dropBtn, () => this.onDrop?.());

    this.lastPrompt = null;
    this.lastAction = null;
  }

  // 搖桿用 window 監聽手指，手指滑出底盤也不會斷，另一隻手同時按按鈕也互不影響
  initStick() {
    const { stick, stickKnob } = this.el;
    let active = null;
    const move = e => {
      const r = stick.getBoundingClientRect();
      const reach = r.width / 2;
      let x = (e.clientX - (r.left + reach)) / reach;
      let y = (e.clientY - (r.top + reach)) / reach;
      const len = Math.hypot(x, y);
      if (len > 1) { x /= len; y /= len; }
      this.stick = len < STICK_DEADZONE ? { x: 0, y: 0 } : { x, y };
      stickKnob.style.transform = `translate(${x * reach * 0.6}px, ${y * reach * 0.6}px)`;
    };
    this.resetStick = () => {
      active = null;
      this.stick = { x: 0, y: 0 };
      stickKnob.style.transform = '';
    };
    stick.addEventListener('pointerdown', e => {
      e.preventDefault();
      active = e.pointerId;
      move(e);
    });
    window.addEventListener('pointermove', e => { if (e.pointerId === active) move(e); });
    const end = e => { if (e.pointerId === active) this.resetStick(); };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  async busy(fn) {
    this.root.querySelectorAll('#home button').forEach(b => { b.disabled = true; });
    this.showError('');
    try { await fn(); } catch (err) { this.showError(err.message || String(err)); }
    this.root.querySelectorAll('#home button').forEach(b => { b.disabled = false; });
  }

  showError(text) { this.el.homeError.textContent = text; }

  hideAll() {
    ['loading', 'home', 'lobby', 'hud', 'countdown', 'checkout', 'results'].forEach(k => { this.el[k].hidden = true; });
    this.el.roomAdmin.hidden = true;
    this.el.roomQr.hidden = true;
    this.checkoutState = null;
    clearInterval(this.countdownTimer);
  }

  showLoading(text) {
    this.hideAll();
    this.el.loadingText.textContent = text;
    this.el.loading.hidden = false;
  }

  showHome(error = '') {
    this.hideAll();
    this.el.home.hidden = false;
    this.showError(error);
  }

  // ---------- 等候室 ----------
  showLobby(room) {
    if (this.el.lobby.hidden) { this.hideAll(); this.el.lobby.hidden = false; }
    const { meta } = room.state;
    const members = room.members();
    const mine = room.myChar();
    const isHost = room.isHost();
    const hostSpectating = isHost && meta.settings.hostPlays === false;

    this.el.roomCode.textContent = room.code;
    this.el.charPickerField.hidden = hostSpectating;
    this.el.charPicker.innerHTML = CHARACTERS.map((c, i) => {
      const owner = room.state.chars[i];
      const taken = owner && owner !== room.uid;
      return `<button data-i="${i}" class="${i === mine ? 'on' : ''}" ${taken ? 'disabled' : ''} style="--c:${hex(c.color)}">
        <span class="swatch"></span>${c.name}${taken ? `<small>${esc(room.state.players[owner]?.name ?? '')}</small>` : ''}</button>`;
    }).join('');

    this.el.playerCount.textContent = `${members.filter(m => m.char >= 0).length} / ${CHARACTERS.length}`;
    this.el.playerList.innerHTML = members.map(m => {
      const c = CHARACTERS[m.char];
      return `<li class="${m.online ? '' : 'offline'}"><span class="swatch" style="--c:${c ? hex(c.color) : '#555'}"></span>
        ${esc(m.name)}${m.uid === room.uid ? '（你）' : ''}${m.uid === meta.host ? `<em>房主${m.char < 0 ? '旁觀' : ''}</em>` : ''}${m.online ? '' : '<small>離線</small>'}
        ${isHost && m.uid !== room.uid ? `<button class="kick-player" type="button" data-kick="${esc(m.uid)}">踢出</button>` : ''}</li>`;
    }).join('');

    const s = meta.settings;
    const choice = (key, value, label) =>
      `<button data-key="${key}" data-value="${value}" class="${String(s[key]) === String(value) ? 'on' : ''}" ${isHost ? '' : 'disabled'}>${label}</button>`;
    this.el.settingsBox.innerHTML = `
      <div class="field"><span>找零難度</span><div class="choices">
        ${Object.entries(DIFFICULTY).map(([k, d]) => choice('difficulty', k, d.label)).join('')}</div></div>
      <div class="field"><span>遊戲時間</span><div class="choices">
        ${BALANCE.durationOptionsMin.map(m => choice('durationMin', m, `${m} 分鐘`)).join('')}</div></div>
      <div class="host-play-setting">${isHost
        ? `<label><input type="checkbox" data-host-plays ${s.hostPlays === false ? '' : 'checked'}> 房主參與遊戲（不勾選即可旁觀管理）</label>`
        : `<span>房主${s.hostPlays === false ? '旁觀管理' : '也會一起遊戲'}</span>`}</div>`;

    this.el.startGameBtn.hidden = !isHost;
    this.el.waitHint.textContent = isHost ? (s.hostPlays === false ? '你將以房主身分旁觀管理，不會佔用玩家位置。' : '人到齊了就按開始（1 個人也能玩）') : '等房主設定難度並按開始…';
    this.updateRoomControls(room);
  }

  // ---------- HUD ----------
  showHud(room) {
    this.hideAll();
    this.el.hud.hidden = false;
    this.el.toasts.innerHTML = '';
    this.lastPrompt = null;
    this.lastAction = null;
    this.qrZoom = false;
    this.resetStick();
    this.updateRoomControls(room);
  }

  updateRoomControls(room) {
    if (!room) return;
    this.currentRoom = room;
    this.el.roomControls.hidden = !['playing', 'ended'].includes(room.meta?.status);
    this.el.roomHudCode.textContent = room.code;
    this.el.manageRoomBtn.hidden = !room.isHost();
    this.el.qrBtn.hidden = !room.isHost();
    this.el.adminRoomCode.textContent = `房號 ${room.code}`;
    this.el.roomQrCode.textContent = room.code;
    // 等候室照常顯示；遊戲中只在房主點了 QR 鈕時放大顯示在畫面中央，不擋排行榜
    const inGame = !this.el.hud.hidden;
    if (inGame && !room.isHost()) this.qrZoom = false;
    this.el.roomQr.hidden = inGame ? !this.qrZoom : this.el.lobby.hidden;
    this.el.roomQr.classList.toggle('zoom', !!this.qrZoom);
    const roomUrl = new URL('https://ai9550.github.io/teacher/night-market/index.html');
    roomUrl.searchParams.set('room', room.code);
    if (this.roomQrUrl !== roomUrl.href && globalThis.QRCode) {
      this.el.roomQrcode.innerHTML = '';
      new QRCode(this.el.roomQrcode, {
        text: roomUrl.href,
        width: 256, height: 256, colorDark: '#241a12', colorLight: '#fff',
        correctLevel: QRCode.CorrectLevel.M,
      });
      this.roomQrUrl = roomUrl.href;
    }
    if (this.el.roomAdmin.hidden) return;
    const members = room.members();
    this.el.gamePlayerList.innerHTML = members.map(m => {
      const c = CHARACTERS[m.char];
      return `<li class="${m.online ? '' : 'offline'}"><span class="swatch" style="--c:${c ? hex(c.color) : '#555'}"></span>
        ${esc(m.name)}${m.uid === room.uid ? '（你）' : ''}${m.uid === room.meta.host ? '<em>房主</em>' : ''}${m.char < 0 ? '<small>旁觀</small>' : ''}
        ${room.isHost() && m.uid !== room.uid ? `<button class="kick-player" type="button" data-kick="${esc(m.uid)}">踢出</button>` : ''}</li>`;
    }).join('');
  }

  startCountdown(startAt, now) {
    const el = this.el.countdown;
    el.hidden = false;
    clearInterval(this.countdownTimer);
    const tick = () => {
      const left = startAt - now();
      if (left <= -500) { el.hidden = true; clearInterval(this.countdownTimer); return; }
      el.textContent = left > 0 ? Math.ceil(left / 1000) : '開始！';
    };
    tick();
    this.countdownTimer = setInterval(tick, 100);
  }

  setRankTop(px) { this.el.rank.style.top = `${px}px`; }

  updateHud(d) {
    this.el.time.textContent = `⏱ ${fmtTime(d.timeLeft)}`;
    this.el.time.classList.toggle('hurry', d.timeLeft < 30000);
    this.el.money.textContent = `💰 $${d.money}`;
    this.el.combo.textContent = d.combo > 1 ? `🔥 連擊 ×${d.combo}` : '';
    this.el.combo.hidden = d.combo <= 1;

    this.el.board.innerHTML = d.orders.map(o => `
      <div class="order ${o.mine ? 'mine' : ''}" style="--c:${d.color}">
        <div class="head"><b>${o.table}號桌</b> ${o.customer}<span class="tag">${o.mine ? '你的單' : '可接'}</span></div>
        <div class="items">${o.items}${!o.mine ? '' : o.paying ? '<small>🧾 結帳中</small>' : o.missing ? `<small>還缺 ${o.missing}</small>` : '<small>✅ 可以送了</small>'}</div>
        <div class="bar"><i style="width:${(o.frac * 100).toFixed(1)}%;background:${o.frac > 0.5 ? '#2ecc71' : o.frac > 0.25 ? '#f1c40f' : '#e74c3c'}"></i></div>
      </div>`).join('') || '<div class="order empty">等待客人上門…</div>';

    this.el.rank.innerHTML = d.ranking.map((r, i) => {
      const c = CHARACTERS[r.char];
      return `<li class="${r.uid === d.me ? 'me' : ''} ${r.online ? '' : 'offline'}">
        <span class="pos">${medal(i)}</span><span class="swatch" style="--c:${c ? hex(c.color) : '#555'}"></span>
        <span class="nm">${esc(r.name)}</span><b>$${r.money}</b></li>`;
    }).join('');

    const slots = Array.from({ length: d.maxCarry }, (_, i) => `<span class="slot">${d.carrying[i] ?? ''}</span>`).join('');
    this.el.carry.innerHTML = `<div class="label">手上</div>${slots}<div class="hint">Q 丟掉</div>`;
  }

  setPrompt(text) {
    if (text === this.lastPrompt) return;
    this.lastPrompt = text;
    this.el.prompt.textContent = text;
    this.el.prompt.hidden = !text;
  }

  // 動作鈕顯示現在能做的事（接單／拿餐／送餐），沒有可做的事就變暗
  setAction(label) {
    if (label === this.lastAction) return;
    this.lastAction = label;
    this.el.actionBtn.textContent = label || '互動';
    this.el.actionBtn.classList.toggle('ready', !!label);
  }

  toast(text) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = text;
    this.el.toasts.appendChild(t);
    setTimeout(() => t.remove(), 2200);
  }

  // ---------- 結帳 ----------
  openCheckout({ order, items, choices, onSubmit, onClose }) {
    this.checkoutState = { order, items, onSubmit, onClose, done: false };
    this.el.bill.innerHTML = items.map(s => `<div class="line"><span>${s.emoji} ${s.food}</span><b>$${s.price}</b></div>`).join('');
    this.el.paid.innerHTML = `${order.customer}付給你 <b class="cash">💵 $${order.paid}</b>`;
    this.el.choices.innerHTML = choices.map((v, i) => `<button data-v="${v}"><small>${i + 1}</small>$${v}</button>`).join('');
    this.el.choices.classList.remove('disabled');
    this.el.feedback.textContent = '';
    this.el.feedback.className = '';
    this.el.wrongOk.hidden = true;
    this.el.checkout.hidden = false;
  }

  pickChoice(btn) {
    const s = this.checkoutState;
    if (!s || s.done || !btn) return;
    const r = s.onSubmit(Number(btn.dataset.v));
    if (!r) return;
    s.done = true;
    this.el.choices.classList.add('disabled');
    btn.classList.add(r.result === 'correct' ? 'right' : 'wrong');
    const fb = this.el.feedback;
    if (r.result === 'wrong') {
      fb.className = 'wrong';
      fb.innerHTML = `答錯了！扣 <b>$${r.penalty}</b><br>客人不要這份餐了，請重新去拿 ${r.missing} 再送一次`;
      this.el.wrongOk.hidden = false;
      return;
    }
    const p = r.pay;
    const parts = [`基本 $${p.base}`];
    if (p.speedTip) parts.push(`小費 $${p.speedTip}`);
    if (p.comboBonus) parts.push(`連擊 $${p.comboBonus}`);
    fb.className = 'right';
    fb.innerHTML = `答對了！🎉 <b>+$${p.total}</b><br><small>${parts.join('＋')}</small>`;
    setTimeout(() => { if (this.checkoutState === s) this.closeCheckout(); }, 1500);
  }

  closeCheckout() {
    const s = this.checkoutState;
    this.el.checkout.hidden = true;
    this.checkoutState = null;
    s?.onClose?.();
  }

  // ---------- 結算 ----------
  showResults(room, { onAgain, onLobby, onLeave }) {
    if (this.el.results.hidden) {
      this.el.checkout.hidden = true;
      this.checkoutState = null;
      this.el.countdown.hidden = true;
      this.setPrompt('');
      this.el.results.hidden = false;
    }
    this.el.podium.innerHTML = room.ranking().map((r, i) => {
      const c = CHARACTERS[r.char];
      const rate = r.delivered ? Math.round((r.firstTry / r.delivered) * 100) : 0;
      return `<li class="${r.uid === room.uid ? 'me' : ''}">
        <span class="pos">${medal(i)}</span><span class="swatch" style="--c:${c ? hex(c.color) : '#555'}"></span>
        <span class="nm">${esc(r.name)}${r.uid === room.uid ? '（你）' : ''}</span>
        <span class="detail">送 ${r.delivered} 單・一次答對 ${rate}%</span><b>$${r.money}</b></li>`;
    }).join('');
    const host = room.isHost();
    this.el.resultActions.innerHTML = host
      ? `<div class="row"><button class="big" data-act="again">再玩一局</button><button class="big secondary" data-act="lobby">回等候室</button></div>`
      : `<p class="sub">等房主決定要不要再玩一局…</p>`;
    this.el.resultActions.innerHTML += `<button class="link" data-act="leave">離開房間</button>`;
    this.el.resultActions.onclick = e => {
      const act = e.target.closest('button')?.dataset.act;
      if (act === 'again') onAgain();
      else if (act === 'lobby') onLobby();
      else if (act === 'leave') onLeave();
    };
  }
}
