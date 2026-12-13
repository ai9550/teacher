// Shared PILOT Game Shell:
// - Top-right QR Code (+ classroom zoom modal)
// - Start screen with configurable time limit
// - Every 10 game objects triggers a 4-option Multiple-Choice Knowledge Quiz (答對 +1 分, 答錯 -1 分, 答對答錯皆可繼續遊戲!)
// - Pauses game & timer during quiz, resumes cleanly afterward, saves scores to D1
(function () {
	let audioCtx = null;
	let soundEnabled = true;

	function ensureAudio() {
		if (!soundEnabled) return null;
		if (!audioCtx) {
			const Ctx = window.AudioContext || window.webkitAudioContext;
			if (Ctx) audioCtx = new Ctx();
		}
		if (audioCtx && audioCtx.state === "suspended") {
			audioCtx.resume().catch(() => {});
		}
		return audioCtx;
	}

	function playTone(freq, duration, type = "sine", volume = 0.12, delay = 0) {
		const ctx = ensureAudio();
		if (!ctx) return;
		const now = ctx.currentTime + delay;
		const osc = ctx.createOscillator();
		const gain = ctx.createGain();
		osc.type = type;
		osc.frequency.setValueAtTime(freq, now);
		gain.gain.setValueAtTime(volume, now);
		gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
		osc.connect(gain);
		gain.connect(ctx.destination);
		osc.start(now);
		osc.stop(now + duration);
	}

	const sfx = {
		good() {
			playTone(587.33, 0.09, "triangle", 0.13, 0);
			playTone(880, 0.14, "triangle", 0.13, 0.07);
		},
		bad() {
			playTone(230, 0.14, "sawtooth", 0.09, 0);
			playTone(160, 0.22, "sawtooth", 0.09, 0.1);
		},
		shoot() {
			playTone(540, 0.05, "square", 0.06, 0);
			playTone(340, 0.07, "square", 0.04, 0.03);
		},
		quizOpen() {
			[523.25, 659.25, 783.99].forEach((f, i) => playTone(f, 0.14, "sine", 0.14, i * 0.07));
		},
		levelUp() {
			[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, 0.18, "triangle", 0.16, i * 0.08));
		},
		finish() {
			[659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, 0.25, "sine", 0.14, i * 0.12));
		}
	};

	function makeQrDataUrl(text, cellSize = 4) {
		if (typeof window.qrcode !== "function") return "";
		const qr = window.qrcode(0, "M");
		qr.addData(text);
		qr.make();
		return qr.createDataURL(cellSize, 2);
	}

	function escapeHtml(str) {
		return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
	}

	function mountQrWidget(containerEl, titleText) {
		if (!containerEl) return;
		const initialUrl = window.location.href;
		const miniSrc = makeQrDataUrl(initialUrl, 3);

		containerEl.innerHTML = `
			<button type="button" class="qr-corner-btn" id="qrCornerBtn" title="點選放大 QR Code 讓學生用平板掃描">
				<div class="qr-mini-box"><img id="qrMiniImg" src="${miniSrc}" alt="平板掃描 QR Code" /></div>
				<div class="qr-corner-text">
					<strong>📱 平板掃碼</strong>
					<span>點此放大投影</span>
				</div>
			</button>
		`;

		let qrModal = document.getElementById("pilotQrModal");
		if (!qrModal) {
			qrModal = document.createElement("div");
			qrModal.id = "pilotQrModal";
			qrModal.className = "modal-backdrop hidden";
			qrModal.innerHTML = `
				<div class="modal-card qr-modal-content">
					<h2 style="margin:0 0 6px;font-size:22px;">📱 學生平板掃描 QR Code</h2>
					<p id="qrModalSubtitle" style="margin:0;color:#475569;font-size:14px;"></p>
					<div class="qr-big-frame">
						<img id="qrBigImg" alt="放大版 QR Code" />
					</div>
					<div style="text-align:left;">
						<label style="font-size:12px;font-weight:700;color:#475569;">目前連結（若用區網 IP 給平板掃描，可直接修改網址即時更新 QR Code）：</label>
						<input id="qrUrlInput" class="qr-url-input" type="text" />
					</div>
					<button type="button" class="btn-primary-lg" id="qrModalCloseBtn" style="margin-top:14px;">關閉視窗</button>
				</div>
			`;
			document.body.appendChild(qrModal);

			qrModal.querySelector("#qrModalCloseBtn").addEventListener("click", () => qrModal.classList.add("hidden"));
			qrModal.addEventListener("click", (e) => {
				if (e.target === qrModal) qrModal.classList.add("hidden");
			});

			const urlInput = qrModal.querySelector("#qrUrlInput");
			urlInput.addEventListener("input", () => {
				const val = urlInput.value.trim() || window.location.href;
				qrModal.querySelector("#qrBigImg").src = makeQrDataUrl(val, 8);
				const miniImg = document.getElementById("qrMiniImg");
				if (miniImg) miniImg.src = makeQrDataUrl(val, 3);
			});
		}

		containerEl.querySelector("#qrCornerBtn").addEventListener("click", () => {
			const current = qrModal.querySelector("#qrUrlInput").value.trim() || window.location.href;
			qrModal.querySelector("#qrModalSubtitle").textContent = titleText || document.title;
			qrModal.querySelector("#qrUrlInput").value = current;
			qrModal.querySelector("#qrBigImg").src = makeQrDataUrl(current, 8);
			qrModal.classList.remove("hidden");
		});
	}

	function formatTime(sec) {
		const s = Math.max(0, Math.ceil(sec));
		const m = Math.floor(s / 60);
		const r = s % 60;
		return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
	}

	function createGameShell(options) {
		const unitData = window.getPilotUnit(options.unit);
		const objectsPerQuiz = options.objectsPerQuiz || unitData.targetPerQuiz || 10;
		const objectLabel = options.objectLabel || "物件";

		document.documentElement.style.setProperty("--theme", unitData.themeColor);
		document.documentElement.style.setProperty("--theme-dark", unitData.accentColor);

		// Top Bar
		const topBar = document.getElementById("pilotTopBar");
		topBar.innerHTML = `
			<div class="top-left">
				<a class="btn-home" href="./index.html">🏠 豪老師教學網頁</a>
				<div class="unit-heading">
					<span class="unit-pill">${unitData.code}・${unitData.title}</span>
					<h1>${unitData.emoji} ${unitData.gameTitle}</h1>
				</div>
			</div>
			<div class="hud-stats">
				<div class="hud-chip level">⭐ 第 <span id="hudLevel">1</span> 關</div>
				<div class="hud-chip knowledge">✨ ${objectLabel} <span id="hudObjects">0</span>/${objectsPerQuiz}</div>
				<div class="hud-chip score">🏆 知識得分 <span id="hudScore">0</span> 分</div>
				<div class="hud-chip timer" id="hudTimerChip">⏱️ <span id="hudTimer">01:30</span></div>
				<button type="button" class="btn-sound" id="btnSoundToggle" title="音效開關">🔊</button>
				<div id="qrCornerMount"></div>
			</div>
		`;

		mountQrWidget(document.getElementById("qrCornerMount"), `${unitData.code} ${unitData.title} — ${unitData.gameTitle}`);

		const soundBtn = document.getElementById("btnSoundToggle");
		soundBtn.addEventListener("click", () => {
			soundEnabled = !soundEnabled;
			soundBtn.textContent = soundEnabled ? "🔊" : "🔇";
		});

		// Knowledge & Object Progress Banner
		const kbBanner = document.getElementById("pilotKnowledgeBanner");
		kbBanner.innerHTML = `
			<div class="kb-msg" id="kbMsg">✨ 每收集／完成 ${objectsPerQuiz} 個${objectLabel}，就會出現一題【${unitData.title}】四選一知識題（答對 +1 分、答錯 -1 分）！</div>
			<div class="level-progress-wrap">
				<span style="font-size:13px;font-weight:900;color:#fde68a;" id="kbProgressText">距離出題 0/${objectsPerQuiz}</span>
				<div class="level-progress-bar"><div class="level-progress-fill" id="kbProgressFill"></div></div>
			</div>
		`;

		// Toast
		const toast = document.createElement("div");
		toast.className = "level-toast";
		toast.id = "pilotLevelToast";
		document.body.appendChild(toast);

		// Start Modal
		const startModal = document.createElement("div");
		startModal.className = "modal-backdrop";
		startModal.id = "pilotStartModal";
		startModal.innerHTML = `
			<div class="modal-card">
				<div class="modal-header">
					<div class="modal-emoji" style="background:${unitData.bgGradient};">${unitData.emoji}</div>
					<div>
						<div style="font-size:13px;font-weight:900;color:${unitData.accentColor};">${unitData.code}・${unitData.title}（${unitData.gameName}）</div>
						<h2>${unitData.gameTitle}</h2>
						<p>${unitData.summary}</p>
					</div>
				</div>

				<div class="info-box">
					<h3>🎮 遊戲玩法與知識題規則</h3>
					<ul>
						${(options.rules || []).map((r) => `<li>${r}</li>`).join("")}
						<li>每完成 <strong>${objectsPerQuiz} 個${objectLabel}</strong>，畫面會彈出 1 題【${unitData.title}】<strong>四選一知識選擇題</strong>！</li>
						<li>選擇題 <strong>答對 +1 分、答錯 -1 分</strong>，不論答對或答錯皆可繼續遊玩並晉級加速！</li>
					</ul>
				</div>

				<div class="info-box">
					<h3>📖 本單元核心重點（PILOT 教材）</h3>
					<ul>
						${unitData.corePoints.map((p) => `<li>${p}</li>`).join("")}
					</ul>
				</div>

				<div class="time-setting-box">
					<label>⏱️ 設定本次遊戲時間限制：</label>
					<div class="time-presets">
						<button type="button" class="time-preset-btn" data-sec="60">60 秒</button>
						<button type="button" class="time-preset-btn active" data-sec="90">90 秒（推薦）</button>
						<button type="button" class="time-preset-btn" data-sec="120">120 秒</button>
						<button type="button" class="time-preset-btn" data-sec="180">180 秒</button>
						<span class="time-custom-wrap">自訂 <input type="number" id="customTimeInput" min="20" max="600" value="90" /> 秒</span>
					</div>
				</div>

				<button type="button" class="btn-primary-lg" id="btnStartGame">🚀 開始華麗挑戰！</button>
				<a href="./index.html" class="btn-secondary-lg" style="display:block;text-align:center;">← 返回豪小學老師教學網頁</a>
			</div>
		`;
		document.body.appendChild(startModal);

		// 4-Option Quiz Modal
		const quizModal = document.createElement("div");
		quizModal.className = "modal-backdrop hidden";
		quizModal.id = "pilotQuizModal";
		quizModal.innerHTML = `
			<div class="modal-card quiz-card">
				<div class="quiz-badge" id="quizBadge">🌟 知識挑戰時間！（第 1 題）</div>
				<h2 class="quiz-question" id="quizQuestion"></h2>
				<div class="quiz-options" id="quizOptions"></div>
				<div class="quiz-feedback-box hidden" id="quizFeedback"></div>
				<button type="button" class="quiz-continue-btn hidden" id="btnQuizContinue">▶ 繼續遊戲！</button>
			</div>
		`;
		document.body.appendChild(quizModal);

		// End Modal
		const endModal = document.createElement("div");
		endModal.className = "modal-backdrop hidden";
		endModal.id = "pilotEndModal";
		endModal.innerHTML = `
			<div class="modal-card">
				<div class="modal-header">
					<div class="modal-emoji" style="background:${unitData.bgGradient};">🏅</div>
					<div>
						<div style="font-size:13px;font-weight:900;color:${unitData.accentColor};">${unitData.code}・${unitData.title}</div>
						<h2 id="endModalTitle">⏱️ 時間到！挑戰完成！</h2>
						<p id="endModalSub">你已經完成本回合 PILOT 社會技巧知識挑戰！</p>
					</div>
				</div>

				<div class="summary-grid">
					<div class="summary-stat"><div class="val" id="endScore">0</div><div class="lbl">知識總得分</div></div>
					<div class="summary-stat"><div class="val" id="endQuizStat">0 / 0</div><div class="lbl">答對 / 總題數</div></div>
					<div class="summary-stat"><div class="val" id="endObjects">0</div><div class="lbl">完成${objectLabel}數</div></div>
				</div>

				<div class="info-box">
					<h3>🧠 本次知識題答題回顧</h3>
					<div class="learned-list" id="endLearnedList"></div>
				</div>

				<div class="info-box" style="margin-bottom:14px;">
					<h3>🏆 紀錄成績到本單元排行榜</h3>
					<div class="score-save-row">
						<input type="text" id="playerNameInput" maxlength="16" placeholder="輸入班級或暱稱（例：五甲小超人）" />
						<button type="button" id="btnSaveScore">儲存成績</button>
					</div>
					<div id="saveScoreStatus" style="font-size:12px;margin-top:6px;color:#059669;font-weight:700;"></div>
					<div class="leaderboard-list" id="leaderboardList"></div>
				</div>

				<button type="button" class="btn-primary-lg" id="btnReplayGame">🔄 再玩一次（可重設時間）</button>
				<a href="./index.html" class="btn-secondary-lg" style="display:block;text-align:center;">🏠 回豪小學老師教學網頁</a>
			</div>
		`;
		document.body.appendChild(endModal);

		// State
		let selectedDuration = 90;
		let remainingSeconds = 90;
		let timerInterval = null;
		let running = false;
		let pausedForQuiz = false;
		let score = 0; // +1 per right answer, -1 per wrong answer
		let level = 1;
		let objectProgress = 0; // 0 .. objectsPerQuiz-1
		let totalObjects = 0;
		let quizCount = 0;
		let quizCorrect = 0;
		let quizDeck = [];
		let quizHistory = [];
		let currentQuiz = null;
		let quizAnswered = false;

		const presetBtns = startModal.querySelectorAll(".time-preset-btn");
		const customInput = startModal.querySelector("#customTimeInput");

		function setDuration(sec) {
			const clamped = Math.max(20, Math.min(600, Math.floor(Number(sec) || 90)));
			selectedDuration = clamped;
			customInput.value = clamped;
			presetBtns.forEach((b) => b.classList.toggle("active", Number(b.dataset.sec) === clamped));
			document.getElementById("hudTimer").textContent = formatTime(clamped);
		}

		presetBtns.forEach((btn) => btn.addEventListener("click", () => setDuration(btn.dataset.sec)));
		customInput.addEventListener("change", () => setDuration(customInput.value));

		function updateHud() {
			document.getElementById("hudLevel").textContent = String(level);
			document.getElementById("hudObjects").textContent = String(objectProgress);
			document.getElementById("hudScore").textContent = String(score);
			document.getElementById("hudTimer").textContent = formatTime(remainingSeconds);
			document.getElementById("hudTimerChip").classList.toggle("danger", running && !pausedForQuiz && remainingSeconds <= 15);

			const pct = Math.min(100, Math.round((objectProgress / objectsPerQuiz) * 100));
			document.getElementById("kbProgressText").textContent = `距離出題 ${objectProgress}/${objectsPerQuiz}`;
			document.getElementById("kbProgressFill").style.width = `${pct}%`;
		}

		function showFeedback(text, kind = "neutral") {
			document.getElementById("kbMsg").textContent = text;
			kbBanner.classList.remove("good", "bad");
			if (kind === "good") kbBanner.classList.add("good");
			if (kind === "bad") kbBanner.classList.add("bad");
		}

		function showToast(text) {
			toast.textContent = text;
			toast.classList.add("show");
			setTimeout(() => toast.classList.remove("show"), 2000);
		}

		function nextQuizItem() {
			if (quizDeck.length === 0) {
				// Keep first quiz item of Unit 1 first on initial draw if desired, shuffle rest
				const list = [...(unitData.quizzes || [])];
				const first = list.shift();
				list.sort(() => Math.random() - 0.5);
				quizDeck = first ? [first, ...list] : list;
			}
			const raw = quizDeck.shift();
			// Preserve original order for Unit 1's iconic question, shuffle options for others
			const keepOrder = unitData.unit === 1 && raw.q.includes("不是") && raw.options.includes("粗心");
			if (keepOrder) {
				return { q: raw.q, options: [...raw.options], answer: raw.answer, explain: raw.explain };
			}
			const indexed = raw.options.map((text, idx) => ({ text, isCorrect: idx === raw.answer }));
			indexed.sort(() => Math.random() - 0.5);
			return {
				q: raw.q,
				options: indexed.map((i) => i.text),
				answer: indexed.findIndex((i) => i.isCorrect),
				explain: raw.explain
			};
		}

		function openQuizModal() {
			if (!running || pausedForQuiz) return;
			pausedForQuiz = true;
			quizAnswered = false;
			quizCount += 1;
			currentQuiz = nextQuizItem();

			sfx.quizOpen();
			document.getElementById("quizBadge").textContent = `🌟 ${unitData.code}・${unitData.title} 知識挑戰（已完成 ${totalObjects} 個${objectLabel}）`;
			document.getElementById("quizQuestion").textContent = `第 ${quizCount} 題：${currentQuiz.q}`;

			const optWrap = document.getElementById("quizOptions");
			optWrap.innerHTML = currentQuiz.options
				.map(
					(opt, i) => `
					<button type="button" class="quiz-opt-btn" data-idx="${i}">
						<span class="quiz-opt-num">${i + 1}</span>
						<span>${escapeHtml(opt)}</span>
					</button>
				`
				)
				.join("");

			const fb = document.getElementById("quizFeedback");
			fb.className = "quiz-feedback-box hidden";
			fb.textContent = "";

			const contBtn = document.getElementById("btnQuizContinue");
			contBtn.classList.add("hidden");

			optWrap.querySelectorAll(".quiz-opt-btn").forEach((btn) => {
				btn.addEventListener("click", () => handleQuizAnswer(Number(btn.dataset.idx)));
			});

			quizModal.classList.remove("hidden");
			updateHud();
		}

		function handleQuizAnswer(chosenIdx) {
			if (!pausedForQuiz || quizAnswered || !currentQuiz) return;
			quizAnswered = true;

			const isRight = chosenIdx === currentQuiz.answer;
			const buttons = quizModal.querySelectorAll(".quiz-opt-btn");
			buttons.forEach((b, idx) => {
				b.disabled = true;
				if (idx === currentQuiz.answer) b.classList.add("correct");
				else if (idx === chosenIdx && !isRight) b.classList.add("wrong");
			});

			const fb = document.getElementById("quizFeedback");
			if (isRight) {
				score += 1;
				quizCorrect += 1;
				sfx.levelUp();
				fb.className = "quiz-feedback-box correct";
				fb.innerHTML = `✅ <strong>答對了！知識得分 +1 分（目前 ${score} 分）</strong><br/>💡 ${escapeHtml(currentQuiz.explain)}`;
				showFeedback(`✅ 第 ${quizCount} 題答對（+1 分）！${currentQuiz.explain}`, "good");
			} else {
				score -= 1;
				sfx.bad();
				const rightNum = currentQuiz.answer + 1;
				const rightText = currentQuiz.options[currentQuiz.answer];
				fb.className = "quiz-feedback-box wrong";
				fb.innerHTML = `❌ <strong>答錯了！知識得分 -1 分（目前 ${score} 分）</strong><br/>正確答案是 <strong>${rightNum}. ${escapeHtml(rightText)}</strong><br/>💡 ${escapeHtml(currentQuiz.explain)}`;
				showFeedback(`❌ 第 ${quizCount} 題答錯（-1 分）！正確答案：${rightText}`, "bad");
			}

			quizHistory.push({
				q: currentQuiz.q,
				correct: isRight,
				rightText: currentQuiz.options[currentQuiz.answer],
				explain: currentQuiz.explain
			});

			const contBtn = document.getElementById("btnQuizContinue");
			contBtn.textContent = `▶ 繼續遊戲（晉級第 ${level + 1} 關！）`;
			contBtn.classList.remove("hidden");
			contBtn.scrollIntoView({ behavior: "smooth", block: "nearest" });
			updateHud();
		}

		function resumeAfterQuiz() {
			if (!pausedForQuiz || !quizAnswered) return;
			pausedForQuiz = false;
			quizModal.classList.add("hidden");
			level += 1;
			updateHud();
			showToast(`🚀 晉級第 ${level} 關！繼續收集 ${objectsPerQuiz} 個${objectLabel}挑戰下一題！`);
			if (typeof options.onLevelUp === "function") {
				options.onLevelUp(level);
			}
		}

		quizModal.querySelector("#btnQuizContinue").addEventListener("click", resumeAfterQuiz);

		window.addEventListener("keydown", (e) => {
			if (!pausedForQuiz) return;
			if (!quizAnswered && ["1", "2", "3", "4"].includes(e.key)) {
				e.preventDefault();
				handleQuizAnswer(Number(e.key) - 1);
			} else if (quizAnswered && (e.key === "Enter" || e.key === " ")) {
				e.preventDefault();
				resumeAfterQuiz();
			}
		});

		async function loadLeaderboard() {
			const lb = document.getElementById("leaderboardList");
			try {
				const res = await fetch(`https://pilot-social-skills-games.happy123456.workers.dev/api/scores?unit=${unitData.unit}`);
				if (!res.ok) throw new Error("fetch failed");
				const data = await res.json();
				if (!data.scores || data.scores.length === 0) {
					lb.innerHTML = `<div style="color:#64748b;">目前還沒有紀錄，快來當第一名！</div>`;
					return;
				}
				lb.innerHTML = data.scores
					.slice(0, 5)
					.map(
						(s, idx) =>
							`<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px dashed #e2e8f0;">
								<span><strong>#${idx + 1}</strong> ${escapeHtml(s.player_name)}（第${s.level_reached}關）</span>
								<strong>${s.score} 分</strong>
							</div>`
					)
					.join("");
			} catch {
				lb.innerHTML = `<div style="color:#64748b;">本機預覽模式（連線資料庫後將顯示排行榜）</div>`;
			}
		}

		function endGame(customTitle) {
			if (!running) return;
			running = false;
			pausedForQuiz = false;
			quizModal.classList.add("hidden");
			if (timerInterval) {
				clearInterval(timerInterval);
				timerInterval = null;
			}
			sfx.finish();
			if (typeof options.onStop === "function") options.onStop();

			document.getElementById("endModalTitle").textContent = customTitle || "⏱️ 時間到！挑戰完成！";
			document.getElementById("endScore").textContent = `${score} 分`;
			document.getElementById("endQuizStat").textContent = `${quizCorrect} / ${quizCount}`;
			document.getElementById("endObjects").textContent = String(totalObjects);

			const listEl = document.getElementById("endLearnedList");
			if (quizHistory.length === 0) {
				listEl.innerHTML = `<div class="learned-item">這次還沒觸發知識題，再玩一次收集滿 ${objectsPerQuiz} 個${objectLabel}就會出題喔！</div>`;
			} else {
				listEl.innerHTML = quizHistory
					.map(
						(h, i) =>
							`<div class="learned-item ${h.correct ? "" : "missed"}">
								<strong>${h.correct ? "✅ (+1)" : "❌ (-1)"} Q${i + 1}：${escapeHtml(h.q)}</strong><br/>
								正確答案：${escapeHtml(h.rightText)}（${escapeHtml(h.explain)}）
							</div>`
					)
					.join("");
			}

			document.getElementById("saveScoreStatus").textContent = "";
			document.getElementById("btnSaveScore").disabled = false;
			endModal.classList.remove("hidden");
			loadLeaderboard();
		}

		function startGame() {
			setDuration(customInput.value);
			remainingSeconds = selectedDuration;
			score = 0;
			level = 1;
			objectProgress = 0;
			totalObjects = 0;
			quizCount = 0;
			quizCorrect = 0;
			quizDeck = [];
			quizHistory = [];
			running = true;
			pausedForQuiz = false;

			startModal.classList.add("hidden");
			endModal.classList.add("hidden");
			quizModal.classList.add("hidden");
			showFeedback(`🚀 遊戲開始！每收集／完成 ${objectsPerQuiz} 個${objectLabel}就會出現一題【${unitData.title}】四選一知識題！`, "good");
			updateHud();

			if (timerInterval) clearInterval(timerInterval);
			timerInterval = setInterval(() => {
				if (!running || pausedForQuiz) return;
				remainingSeconds -= 1;
				updateHud();
				if (remainingSeconds <= 0) {
					endGame("⏱️ 時間到！挑戰完成！");
				}
			}, 1000);

			if (typeof options.onStart === "function") {
				options.onStart({ duration: selectedDuration, level: 1 });
			}
		}

		startModal.querySelector("#btnStartGame").addEventListener("click", () => {
			ensureAudio();
			startGame();
		});

		endModal.querySelector("#btnReplayGame").addEventListener("click", () => {
			endModal.classList.add("hidden");
			startModal.classList.remove("hidden");
		});

		endModal.querySelector("#btnSaveScore").addEventListener("click", async () => {
			const input = document.getElementById("playerNameInput");
			const status = document.getElementById("saveScoreStatus");
			const btn = document.getElementById("btnSaveScore");
			const name = input.value.trim() || "小小超人";
			btn.disabled = true;
			status.textContent = "儲存中...";
			try {
				const res = await fetch("https://pilot-social-skills-games.happy123456.workers.dev/api/scores", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						unit: unitData.unit,
						playerName: name,
						score: Math.max(0, score),
						levelReached: level,
						knowledgeCount: quizCorrect,
						durationSeconds: selectedDuration
					})
				});
				if (!res.ok) throw new Error("save failed");
				status.textContent = "✅ 成績已成功儲存到排行榜！";
				loadLeaderboard();
			} catch {
				status.textContent = "⚠️ 無法連線排行榜（本機預覽仍可正常遊玩）";
				btn.disabled = false;
			}
		});

		updateHud();

		return {
			unitData,
			sfx,
			isRunning: () => running,
			isActive: () => running && !pausedForQuiz,
			isPaused: () => pausedForQuiz,
			getLevel: () => level,
			getScore: () => score,
			getObjectProgress: () => objectProgress,
			addObject(count = 1, feedbackText) {
				if (!running || pausedForQuiz) return false;
				const n = Math.max(1, Math.floor(count));
				totalObjects += n;
				objectProgress += n;
				sfx.good();

				if (objectProgress >= objectsPerQuiz) {
					objectProgress = objectProgress % objectsPerQuiz;
					updateHud();
					openQuizModal();
					return true;
				}
				if (feedbackText) {
					showFeedback(feedbackText, "good");
				} else {
					const left = objectsPerQuiz - objectProgress;
					showFeedback(`✨ 太棒了！再完成 ${left} 個${objectLabel}就會出現【${unitData.title}】知識題喔！`, "good");
				}
				updateHud();
				return false;
			},
			showWarning(msg) {
				if (!running || pausedForQuiz) return;
				sfx.bad();
				showFeedback(msg, "bad");
			},
			endGame
		};
	}

	window.PilotShell = {
		createGameShell,
		mountQrWidget,
		makeQrDataUrl,
		sfx
	};
})();
