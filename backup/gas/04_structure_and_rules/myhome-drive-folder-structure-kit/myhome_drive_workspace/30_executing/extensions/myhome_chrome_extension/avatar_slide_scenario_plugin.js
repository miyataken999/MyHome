/* ==================== MyHome 音声×アバター×スライドシナリオEQ プラグイン (v3.8.0) ==================== */
(function () {
  const AVATAR_CFG_KEY = "myhome_ext_avatar_voice_cfg_v1";
  const SCENARIO_KEY = "myhome_ext_slide_scenario_v1";

  const DEFAULT_AVATAR_VOICE_CFG = {
    voiceName: "",
    voiceRate: 1.05,
    voicePitch: 1.1,
    waitSpeechEnd: true,
    micAutoSend: false,
    avatarMode: "svg", // "svg" | "3d" | "image"
    showStage: true,
    stageCollapsed: true,
    imgIdle: "",
    imgEqAlert: "",
    gasSlidesBridgeUrl: "",
    execMode: "manual" // "manual" | "semi_auto"
  };

  const LANCERS_MACHIAVELLI_PRESET = [
    {
      step_no: 1,
      slide_title: "① 導入：いい人擬態アプローチ",
      speaker: "マキャベリーさん / Gemi案内",
      avatar_state: "idle",
      speech_text: "スライド1番、導入フェーズだよ。最初はすごく丁寧で好意的な相談に見えるけれど、まずは開いている案件ページの文面を取り込んで事実を確認しようね。",
      action_type: "capture_tab",
      eq_pattern: "STEP1_POLITE_APPROACH",
      sample_text: "はじめまして！素敵な実績に惹かれました。新規サービスの立ち上げでぜひお知恵をお借りしたく、まずは軽くプロトタイプを無料でご相談できませんか？うまくいけば継続でたくさんお願いしたいです！"
    },
    {
      step_no: 2,
      slide_title: "② 検知：前提ぼかし＆データ軌道照合",
      speaker: "Gemi (データ軌道アナリスト)",
      avatar_state: "checking",
      speech_text: "スライド2番、データ軌道照合だよ。AIの曖昧な勘ではなく、予算のぼかし・お知恵拝借・継続の匂わせ・無償試作のステップ連鎖をローカルデータで照合するよ。",
      action_type: "trajectory_check",
      eq_pattern: "STEP2_SCOPE_BLUR_VECTOR",
      sample_text: ""
    },
    {
      step_no: 3,
      slide_title: "③ 発動：EQゲート「あなたのシナリオはこうですよね？」",
      speaker: "Gemi (EQゲート防衛)",
      avatar_state: "eq_alert",
      speech_text: "スライド3番、EQゲート発動だよ！相手を責めずに、先読みした流れを静かに鏡として差し出すね。「あなたのシナリオは、こうじゃないですか？」",
      action_type: "eq_gate",
      eq_pattern: "STEP3_EQ_MIRROR_PROMPT",
      sample_text: ""
    },
    {
      step_no: 4,
      slide_title: "④ 着地：3行整理パス＆監査ログ記録",
      speaker: "Gemi (CAOパートナー)",
      avatar_state: "done",
      speech_text: "スライド4番、穏やかな着地だよ。感情でぶつからずに、条件を整える3行整理パスを用意して、作業履歴へしっかり記録したよ！",
      action_type: "tea_pass",
      eq_pattern: "STEP4_CALM_BOUNDARY_LOG",
      sample_text: ""
    }
  ];

  // 狡猾シナリオ軌道パターン（決定論的データ照合用）
  const SCENARIO_VECTORS = [
    {
      id: "VEC_FREE_PROTOTYPE_TRAP",
      label: "段階的無償試作・丸投げ軌道",
      steps: [
        { key: "礼儀・賞賛導入", regex: /(はじめまして|素敵|実績|お知恵|ぜひ|相談)/i, weight: 15 },
        { key: "予算・対価の曖昧化", regex: /(まずは軽く|お試し|予算は相談|無償|無料|少額|検討中)/i, weight: 30 },
        { key: "継続・夢の匂わせ", regex: /(継続|今後たくさん|将来|パートナー|軌道に乗れば|レベニュー)/i, weight: 30 },
        { key: "仕様未確定・丸投げ", regex: /(お任せ|いい感じ|プロトタイプ|すぐ動く|まるっと|ざっくり)/i, weight: 25 }
      ],
      predictedScenario: "1) 丁寧な賞賛で距離を縮める → 2) 予算と仕様をぼかして『まず軽く試作』を依頼 → 3) 試作品が出た後に要件を追加・修正させて無償搾取するシナリオ"
    },
    {
      id: "VEC_BLAME_SHIFT_TRAP",
      label: "仕様すり替え・責任転嫁軌道",
      steps: [
        { key: "緊急・丸投げ圧力", regex: /(急ぎ|今日中|すぐ直して|動かない|どうなってる)/i, weight: 35 },
        { key: "合意無視・追加要求", regex: /(言われた通り|当然できる|追加料金なし|契約外|おまけ)/i, weight: 35 },
        { key: "感情的揺さぶり", regex: /(プロなら|信頼していたのに|チッ|責任)/i, weight: 30 }
      ],
      predictedScenario: "1) 合意範囲外の作業を緊急で要求 → 2) 相手の善意やプロ意識に訴えて無償対応を迫る → 3) 断られると責任転嫁するシナリオ"
    }
  ];

  let cfg = { ...DEFAULT_AVATAR_VOICE_CFG };
  let scenarios = [];
  let currentIndex = 0;
  let avatarState = "idle"; // idle | checking | eq_alert | done
  let isSpeaking = false;
  let isPlaying = false;
  let stopRequested = false;
  let lastCapturedText = "";
  let lastTrajectoryResult = null;
  let voicesCache = [];

  /* ==================== 初期化 ==================== */
  document.addEventListener("DOMContentLoaded", async () => {
    await loadPluginStorage();
    bindPluginEvents();
    initVoices();
    renderAllPluginUI();
    exposeGlobalBridge();
  });

  async function loadPluginStorage() {
    try {
      const res = await chrome.storage.local.get([AVATAR_CFG_KEY, SCENARIO_KEY]);
      if (res[AVATAR_CFG_KEY]) {
        cfg = { ...DEFAULT_AVATAR_VOICE_CFG, ...res[AVATAR_CFG_KEY] };
      }
      if (Array.isArray(res[SCENARIO_KEY]) && res[SCENARIO_KEY].length > 0) {
        scenarios = res[SCENARIO_KEY];
      } else {
        scenarios = JSON.parse(JSON.stringify(LANCERS_MACHIAVELLI_PRESET));
      }
    } catch (e) {
      scenarios = JSON.parse(JSON.stringify(LANCERS_MACHIAVELLI_PRESET));
    }
  }

  async function saveCfg() {
    try {
      await chrome.storage.local.set({ [AVATAR_CFG_KEY]: cfg });
    } catch (_) {}
  }

  async function saveScenarios() {
    try {
      await chrome.storage.local.set({ [SCENARIO_KEY]: scenarios });
    } catch (_) {}
  }

  function exposeGlobalBridge() {
    window.myhomeVoiceSettings = {
      get autoSend() {
        return !!cfg.micAutoSend;
      },
      get waitEnd() {
        return !!cfg.waitSpeechEnd;
      }
    };
    window.myhomeSpeakAsync = speakAsync;
    window.myhomeSetAvatarState = setAvatarState;
  }

  /* ==================== Chrome 音声エンジン ==================== */
  function initVoices() {
    if (!("speechSynthesis" in window)) return;
    const populate = () => {
      voicesCache = window.speechSynthesis.getVoices() || [];
      const sel = document.getElementById("cfgVoiceName");
      if (!sel) return;
      const sorted = [...voicesCache].sort((a, b) => {
        if (a.default !== b.default) return a.default ? -1 : 1;
        const aJa = /^ja/i.test(a.lang) ? 0 : 1;
        const bJa = /^ja/i.test(b.lang) ? 0 : 1;
        if (aJa !== bJa) return aJa - bJa;
        return (a.name || "").localeCompare(b.name || "");
      });
      const defVoice = voicesCache.find((v) => v.default);
      const defLabel = defVoice ? `🌐 Chrome標準 (${defVoice.name})` : "🌐 Chrome標準（ブラウザ既定の音声）";
      sel.innerHTML = `<option value="">${defLabel}</option>`;
      sorted.forEach((v) => {
        const opt = document.createElement("option");
        opt.value = v.name;
        const mark = v.default ? "⭐" : (/^ja/i.test(v.lang) ? "🇯🇵" : "🗣️");
        opt.textContent = `${mark} ${v.name} (${v.lang})`;
        if (cfg.voiceName && cfg.voiceName === v.name) opt.selected = true;
        sel.appendChild(opt);
      });
    };
    populate();
    window.speechSynthesis.onvoiceschanged = populate;
    setTimeout(populate, 300);
    setTimeout(populate, 1000);
    window.myhomeGetVoiceCfg = () => ({ ...cfg });
  }

  function speakAsync(text, opts = {}) {
    return new Promise((resolve) => {
      if (!("speechSynthesis" in window) || !text) {
        resolve(false);
        return;
      }
      const clean = String(text)
        .replace(/```[\s\S]*?```/g, "コードを表示しました。")
        .replace(/[#*`]/g, "")
        .trim();
      if (!clean) {
        resolve(false);
        return;
      }

      try {
        window.speechSynthesis.cancel();
      } catch (_) {}

      const uttr = new SpeechSynthesisUtterance(clean.slice(0, 400));
      uttr.lang = "ja-JP";
      uttr.rate = Number(cfg.voiceRate) || 1.05;
      uttr.pitch = Number(cfg.voicePitch) || 1.1;

      if (!voicesCache.length) {
        voicesCache = window.speechSynthesis.getVoices() || [];
      }
      if (cfg.voiceName) {
        const found = voicesCache.find((v) => v.name === cfg.voiceName);
        if (found) uttr.voice = found;
      } else {
        const defaultVoice = voicesCache.find((v) => v.default && /^ja/i.test(v.lang))
                          || voicesCache.find((v) => v.default);
        if (defaultVoice) uttr.voice = defaultVoice;
      }

      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        isSpeaking = false;
        updateAvatarSpeakingUI();
        resolve(ok);
      };

      uttr.onstart = () => {
        isSpeaking = true;
        updateAvatarSpeakingUI();
      };
      uttr.onend = () => done(true);
      uttr.onerror = () => done(false);

      // 安全タイムアウト（ChromeのspeechSynthesis無応答対策）
      const estMs = Math.max(4000, Math.min(25000, clean.length * 220));
      setTimeout(() => done(true), estMs);

      window.speechSynthesis.speak(uttr);
      if (!cfg.waitSpeechEnd && !opts.forceWait) {
        // 非直列時は即時解決も許可
        setTimeout(() => resolve(true), 80);
      }
    });
  }

  function stopSpeaking() {
    try {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    } catch (_) {}
    isSpeaking = false;
    updateAvatarSpeakingUI();
  }

  /* ==================== アバター描画 (SVG / 3D / 画像) ==================== */
  function setAvatarState(nextState) {
    avatarState = nextState || "idle";
    renderAvatarVisuals();
  }

  function updateAvatarSpeakingUI() {
    const hosts = [
      document.getElementById("chatAvatarHost"),
      document.getElementById("cfgAvatarPreviewHost")
    ];
    hosts.forEach((el) => {
      if (!el) return;
      el.classList.toggle("is-speaking", isSpeaking);
    });
  }

  function getStateMeta(st) {
    switch (st) {
      case "checking":
        return { label: "🔍 軌道照合中", color: "#0284c7", bg: "#e0f2fe", badgeClass: "checking" };
      case "eq_alert":
        return { label: "🛡️ EQゲート発動", color: "#e76f51", bg: "#fff1eb", badgeClass: "alert" };
      case "done":
        return { label: "✅ 安全着地", color: "#2a9d8f", bg: "#e1f4f1", badgeClass: "done" };
      default:
        return { label: "💕 通常待機", color: "#f4a261", bg: "#fff7ed", badgeClass: "idle" };
    }
  }

  function buildSvgAvatarMarkup(st) {
    const meta = getStateMeta(st);
    const blushOpacity = st === "eq_alert" ? "0.45" : "0.75";
    const eyeExpr =
      st === "eq_alert"
        ? `<path d="M28 42 L38 45 M58 45 L68 42" stroke="#1e293b" stroke-width="2.6" stroke-linecap="round"/>
           <circle cx="34" cy="48" r="3.4" fill="#1e293b"/><circle cx="62" cy="48" r="3.4" fill="#1e293b"/>`
        : st === "done"
        ? `<path d="M29 48 Q34 43 39 48 M57 48 Q62 43 67 48" fill="none" stroke="#1e293b" stroke-width="2.6" stroke-linecap="round"/>`
        : `<circle cx="34" cy="47" r="3.8" fill="#1e293b"/><circle cx="35.3" cy="45.6" r="1.2" fill="#fff"/>
           <circle cx="62" cy="47" r="3.8" fill="#1e293b"/><circle cx="63.3" cy="45.6" r="1.2" fill="#fff"/>`;

    const shieldBadge =
      st === "eq_alert"
        ? `<g transform="translate(66, 62)">
             <path d="M12 0 L24 5 V13 C24 20 18 25 12 27 C6 25 0 20 0 13 V5 Z" fill="#e76f51" stroke="#fff" stroke-width="1.8"/>
             <text x="12" y="17" text-anchor="middle" fill="#fff" font-size="11" font-weight="bold">!</text>
           </g>`
        : st === "done"
        ? `<g transform="translate(66, 62)">
             <circle cx="12" cy="12" r="11" fill="#2a9d8f" stroke="#fff" stroke-width="1.8"/>
             <path d="M7 12 L11 16 L17 8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
           </g>`
        : "";

    return `
      <svg viewBox="0 0 96 96" class="gemi-svg-avatar" aria-label="Gemi Avatar">
        <defs>
          <radialGradient id="gemiAura_${st}" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stop-color="${meta.bg}"/>
            <stop offset="100%" stop-color="${meta.color}" stop-opacity="0.28"/>
          </radialGradient>
        </defs>
        <circle cx="48" cy="48" r="45" fill="url(#gemiAura_${st})" stroke="${meta.color}" stroke-width="2.5"/>
        <!-- 髪（後ろ） -->
        <path d="M20 46 C18 22, 34 14, 48 14 C62 14, 78 22, 76 46 L78 74 C70 78, 26 78, 18 74 Z" fill="#4a3228"/>
        <!-- 顔 -->
        <ellipse cx="48" cy="50" rx="22" ry="21" fill="#ffe6d5"/>
        <!-- 前髪 -->
        <path d="M25 42 C28 24, 42 20, 48 20 C54 20, 68 24, 71 42 C64 34, 56 32, 48 36 C40 32, 32 34, 25 42 Z" fill="#5c3d31"/>
        <!-- リボン（Gemiエプロン色） -->
        <path d="M62 20 L74 16 L70 27 Z" fill="#e76f51"/>
        <circle cx="67" cy="22" r="3.5" fill="#f4a261"/>
        <!-- チーク -->
        <ellipse cx="30" cy="55" rx="4.5" ry="2.5" fill="#f43f5e" opacity="${blushOpacity}"/>
        <ellipse cx="66" cy="55" rx="4.5" ry="2.5" fill="#f43f5e" opacity="${blushOpacity}"/>
        <!-- 目 -->
        ${eyeExpr}
        <!-- 口（発話アニメ対象） -->
        <ellipse class="gemi-mouth" cx="48" cy="60" rx="4.5" ry="2.2" fill="#e11d48"/>
        <!-- エプロン襟 -->
        <path d="M30 72 Q48 80 66 72 L70 86 Q48 92 26 86 Z" fill="#ffffff" stroke="${meta.color}" stroke-width="1.6"/>
        ${shieldBadge}
      </svg>`;
  }

  function build3dAvatarMarkup(st) {
    const meta = getStateMeta(st);
    const icon = st === "eq_alert" ? "🛡️" : st === "checking" ? "📡" : st === "done" ? "✨" : "🏠";
    return `
      <div class="avatar-3d-scene" style="--av-color:${meta.color}; --av-bg:${meta.bg};">
        <div class="avatar-3d-card">
          <div class="avatar-3d-ring"></div>
          <div class="avatar-3d-core">
            <span class="avatar-3d-emoji">${icon}</span>
            <span class="avatar-3d-tag">GEMI 3D</span>
          </div>
        </div>
      </div>`;
  }

  function buildImageAvatarMarkup(st) {
    const meta = getStateMeta(st);
    const src = st === "eq_alert" && cfg.imgEqAlert ? cfg.imgEqAlert : cfg.imgIdle;
    if (!src) {
      return buildSvgAvatarMarkup(st);
    }
    return `
      <div class="avatar-img-frame" style="border-color:${meta.color};">
        <img src="${escapeAttr(src)}" alt="Gemi Avatar" />
      </div>`;
  }

  function renderAvatarInto(hostEl) {
    if (!hostEl) return;
    hostEl.dataset.state = avatarState;
    if (cfg.avatarMode === "3d") {
      hostEl.innerHTML = build3dAvatarMarkup(avatarState);
    } else if (cfg.avatarMode === "image") {
      hostEl.innerHTML = buildImageAvatarMarkup(avatarState);
    } else {
      hostEl.innerHTML = buildSvgAvatarMarkup(avatarState);
    }
    hostEl.classList.toggle("is-speaking", isSpeaking);
  }

  function renderAvatarVisuals() {
    renderAvatarInto(document.getElementById("chatAvatarHost"));
    renderAvatarInto(document.getElementById("cfgAvatarPreviewHost"));
    const meta = getStateMeta(avatarState);
    const badge = document.getElementById("chatAvatarStateBadge");
    if (badge) {
      badge.textContent = meta.label;
      badge.style.background = meta.bg;
      badge.style.color = meta.color;
    }
  }

  /* ==================== スライド連動シナリオ UI & 実行 ==================== */
  function renderAllPluginUI() {
    // 設定タブへの値反映
    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = v;
    };
    const setChk = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.checked = !!v;
    };

    setVal("cfgVoiceRate", cfg.voiceRate);
    setVal("cfgVoicePitch", cfg.voicePitch);
    const rateLbl = document.getElementById("cfgVoiceRateVal");
    if (rateLbl) rateLbl.textContent = Number(cfg.voiceRate).toFixed(2);
    const pitchLbl = document.getElementById("cfgVoicePitchVal");
    if (pitchLbl) pitchLbl.textContent = Number(cfg.voicePitch).toFixed(2);

    setChk("cfgVoiceWaitEnd", cfg.waitSpeechEnd);
    setChk("cfgMicAutoSend", cfg.micAutoSend);
    setVal("cfgAvatarMode", cfg.avatarMode);
    setChk("cfgShowAvatarStage", cfg.showStage);
    setVal("cfgImgIdle", cfg.imgIdle);
    setVal("cfgImgEqAlert", cfg.imgEqAlert);
    setVal("cfgGasSlidesBridgeUrl", cfg.gasSlidesBridgeUrl);
    setVal("scenarioExecMode", cfg.execMode);

    // チャット上部ミニステージ表示制御
    const stage = document.getElementById("chatAvatarStage");
    if (stage) {
      stage.style.display = cfg.showStage ? "flex" : "none";
      stage.classList.toggle("collapsed", !!cfg.stageCollapsed);
    }

    renderAvatarVisuals();
    renderCurrentSlideStage();
    renderScenarioStepsList();
  }

  function renderCurrentSlideStage() {
    const slide = scenarios[currentIndex] || scenarios[0];
    if (!slide) return;

    const total = scenarios.length;
    const labelText = `Slide ${slide.step_no || currentIndex + 1} / ${total}`;

    // チャットミニステージ
    const badge = document.getElementById("chatSlideNoBadge");
    const titleEl = document.getElementById("chatSlideTitle");
    const speechEl = document.getElementById("chatSlideSpeech");
    if (badge) badge.textContent = labelText;
    if (titleEl) titleEl.textContent = slide.slide_title || "-";
    if (speechEl) speechEl.textContent = slide.speech_text || "";

    // フロータブのスライドプレビュー
    const flowNo = document.getElementById("flowSlideNoBadge");
    const flowTitle = document.getElementById("flowSlideTitle");
    const flowAction = document.getElementById("flowSlideActionBadge");
    const flowSpeech = document.getElementById("flowSlideSpeech");
    const flowImgWrap = document.getElementById("flowSlideImageWrap");
    if (flowNo) flowNo.textContent = labelText;
    if (flowTitle) flowTitle.textContent = slide.slide_title || "-";
    if (flowAction) flowAction.textContent = `⚙️ ${slide.action_type || "none"}`;
    if (flowSpeech) flowSpeech.textContent = slide.speech_text || "";
    const vIn = document.getElementById("scenarioSlideVideoUrl");
    const aIn = document.getElementById("scenarioSlideAudioUrl");
    if (vIn) vIn.value = slide.video_url || "";
    if (aIn) aIn.value = slide.audio_url || "";
    if (flowImgWrap) {
      const vUrl = String(slide.video_url || "").trim();
      if (vUrl) {
        const em = toScenarioMediaEmbedUrl(vUrl);
        flowImgWrap.innerHTML = em
          ? `<iframe src="${escapeAttr(em)}" allowfullscreen style="width:100%;height:130px;border:0;border-radius:6px;"></iframe>`
          : `<video src="${escapeAttr(vUrl)}" controls playsinline style="max-width:100%;max-height:130px;border-radius:6px;"></video>`;
      } else if (slide.image_url) {
        flowImgWrap.innerHTML = `<img src="${escapeAttr(slide.image_url)}" alt="Slide" style="max-width:100%; max-height:110px; border-radius:6px; object-fit:cover;" />`;
      } else {
        flowImgWrap.innerHTML = buildSvgAvatarMarkup(slide.avatar_state || "idle");
      }
    }
  }

  function renderScenarioStepsList() {
    const listEl = document.getElementById("scenarioStepsList");
    if (!listEl) return;
    listEl.innerHTML = "";
    scenarios.forEach((s, idx) => {
      const item = document.createElement("div");
      item.className = `scenario-step-item ${idx === currentIndex ? "active" : ""}`;
      item.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
          <strong>#${s.step_no || idx + 1} ${escapeHtml(s.slide_title || "")}</strong>
          <span class="pill" style="font-size:9.5px;">${escapeHtml(s.action_type || "none")}</span>
        </div>
        <div style="font-size:10.5px; color:var(--muted); margin-top:2px;">${escapeHtml((s.speech_text || "").slice(0, 72))}...</div>
      `;
      item.addEventListener("click", () => {
        currentIndex = idx;
        setAvatarState(s.avatar_state || "idle");
        renderCurrentSlideStage();
        renderScenarioStepsList();
      });
      listEl.appendChild(item);
    });
  }

  /* ==================== ステップ実行ロジック ==================== */
  async function executeScenarioStep(index) {
    const slide = scenarios[index];
    if (!slide) return;
    currentIndex = index;
    setAvatarState(slide.avatar_state || "idle");
    renderCurrentSlideStage();
    renderScenarioStepsList();

    const api = window.myhomePanelApi || {};
    const appendChat = api.appendChatBubble || (() => {});

    // 1. まずスライドのセリフを音声再生（設定が直列なら完了待ち）
    setScenarioStatus(`🔊 Slide ${slide.step_no || index + 1} 再生中: ${slide.slide_title}`);
    if (slide.audio_url) {
      await playScenarioAudioUrlAsync(slide.audio_url, { forceWait: cfg.waitSpeechEnd });
    } else {
      await speakAsync(slide.speech_text, { forceWait: cfg.waitSpeechEnd });
    }

    // 2. ステップに紐づく実処理を実行
    const action = slide.action_type || "none";
    if (action === "capture_tab") {
      let captured = "";
      if (typeof api.captureCurrentTabText === "function") {
        const res = await api.captureCurrentTabText();
        if (res && res.text && res.text.length > 30) {
          captured = res.text;
        }
      }
      lastCapturedText = captured || slide.sample_text || "";
      const eqInput = document.getElementById("eqGateInput");
      if (eqInput && lastCapturedText) eqInput.value = lastCapturedText.slice(0, 600);
      appendChat(
        "system",
        `🎞️ [Slide ${slide.step_no}] 対象テキストを取り込んだよ (${lastCapturedText.length}文字)\n抜粋: 「${lastCapturedText.slice(0, 90)}...」`,
        "🎞️ スライド実行"
      );
    } else if (action === "trajectory_check") {
      const targetText =
        document.getElementById("eqGateInput")?.value.trim() ||
        lastCapturedText ||
        LANCERS_MACHIAVELLI_PRESET[0].sample_text;
      lastTrajectoryResult = evaluateScenarioTrajectory(targetText);
      const matchedLabels = lastTrajectoryResult.matchedSteps.join(" → ") || "明確な罠ステップなし";
      appendChat(
        "assistant",
        `📊 **[Slide ${slide.step_no}] データ軌道ベクトル照合結果**\n・一致軌道: **${lastTrajectoryResult.vectorLabel}**\n・リスクスコア: **${lastTrajectoryResult.score}%**\n・踏まれたステップ: ${matchedLabels}`,
        "🔍 軌道データ照合"
      );
    } else if (action === "eq_gate") {
      const targetText =
        document.getElementById("eqGateInput")?.value.trim() ||
        lastCapturedText ||
        LANCERS_MACHIAVELLI_PRESET[0].sample_text;
      if (!lastTrajectoryResult) {
        lastTrajectoryResult = evaluateScenarioTrajectory(targetText);
      }
      const mirrorMsg =
        lastTrajectoryResult.score >= 30
          ? `🛡️ **あなたのシナリオは、こうじゃないですか？**\n「${lastTrajectoryResult.predictedScenario}」\n\nもしそうであれば、着手前の要件・範囲・費用の合意から整えましょう。`
          : `✅ 現在のデータ軌道では、明確な搾取・丸投げパターンは検出されませんでした（スコア ${lastTrajectoryResult.score}%）。`;

      const verdictBox = document.getElementById("eqVerdictBox");
      if (verdictBox) verdictBox.textContent = mirrorMsg;
      appendChat("assistant", mirrorMsg, "🛡️ EQゲート先読み");
      if (cfg.waitSpeechEnd) {
        await speakAsync("あなたのシナリオは、こうじゃないですか？", { forceWait: true });
      }
    } else if (action === "tea_pass") {
      const teaPassText = [
        "ご連絡ありがとうございます！気持ちよく進めるため、以下3点だけ先に確認させてください。",
        "1. 【目的・範囲】今回まず形にしたい最小ゴール（1機能）",
        "2. 【ご予算・条件】調査・試作フェーズの費用枠と検収タイミング",
        "3. 【確認期限】上記合意後に着手したく、今週金曜までにお返事いただけますと幸いです。"
      ].join("\n");

      const eqInput = document.getElementById("eqGateInput");
      if (eqInput) eqInput.value = teaPassText;
      if (typeof api.recordAuditLog === "function") {
        api.recordAuditLog(
          "スライドEQシナリオ完了",
          `${slide.slide_title} (リスク:${lastTrajectoryResult?.score ?? 0}%)`,
          "SAFE"
        );
      }
      appendChat(
        "assistant",
        `🍵 **[Slide ${slide.step_no}] 3行整理パスを生成して監査ログへ記録したよ！**\n\n${teaPassText}`,
        "✅ 穏やかな防衛完了"
      );
    }

    setScenarioStatus(`✅ Slide ${slide.step_no || index + 1} 完了`);
  }

  function evaluateScenarioTrajectory(text) {
    let best = {
      vectorId: "SAFE",
      vectorLabel: "通常案件軌道",
      score: 0,
      matchedSteps: [],
      predictedScenario: "通常の業務依頼フロー"
    };
    for (const vec of SCENARIO_VECTORS) {
      let score = 0;
      const matched = [];
      for (const st of vec.steps) {
        if (st.regex.test(text)) {
          score += st.weight;
          matched.push(st.key);
        }
      }
      if (score > best.score) {
        best = {
          vectorId: vec.id,
          vectorLabel: vec.label,
          score: Math.min(100, score),
          matchedSteps: matched,
          predictedScenario: vec.predictedScenario
        };
      }
    }
    return best;
  }

  async function playScenarioFromCurrent() {
    if (isPlaying) return;
    isPlaying = true;
    stopRequested = false;

    for (let i = currentIndex; i < scenarios.length; i++) {
      if (stopRequested) break;
      await executeScenarioStep(i);
      if (stopRequested) break;

      const s = scenarios[i];
      if (cfg.execMode === "manual") {
        setScenarioStatus(`⏸ 手動モード：Slide ${s.step_no || i + 1} で停止中（「⏭ 次ステップ」で続行）`);
        break;
      }
      // 半自動モード：EQゲート発動ステップの直後で確認のためブレーキ
      if (s.action_type === "eq_gate" && i < scenarios.length - 1) {
        currentIndex = i + 1;
        setScenarioStatus("🛡️ 安全ブレーキ：EQゲート提示後に一時停止しました（「▶ 再生」で着地へ）");
        break;
      }
      if (i < scenarios.length - 1) {
        await new Promise((r) => setTimeout(r, 450));
      }
    }
    isPlaying = false;
  }

  /* ==================== Google スライド GASブリッジ取込 ==================== */
  function extractPresentationId(input) {
    const raw = (input || "").trim();
    if (!raw) return "";
    const m = raw.match(/\/presentation\/d\/([a-zA-Z0-9_-]+)/);
    return m ? m[1] : raw;
  }

  async function importFromGoogleSlides() {
    const idInput = document.getElementById("googleSlidesUrlInput");
    const presId = extractPresentationId(idInput?.value);
    if (!presId) {
      setScenarioStatus("⚠️ GoogleスライドのURLまたはIDを入力してね", true);
      return;
    }
    if (!cfg.gasSlidesBridgeUrl) {
      setScenarioStatus("⚠️ 設定タブで「GAS SlidesブリッジURL」を登録すると直接読込できるよ！（今はサンプル変換を案内中）", true);
      window.myhomePanelApi?.appendChatBubble?.(
        "system",
        `🎞️ GoogleスライドID \`${presId}\` を受け取ったよ！\n設定タブの「GAS SlidesブリッジURL」に \`SlidesApp.openById('${presId}')\` を返すGAS WebアプリURLを設定すると、全ページを自動シナリオ化できるよ✨`
      );
      return;
    }

    setScenarioStatus("⏳ Googleスライドからシナリオを取得中...");
    try {
      const sep = cfg.gasSlidesBridgeUrl.includes("?") ? "&" : "?";
      const url = `${cfg.gasSlidesBridgeUrl}${sep}action=exportSlides&id=${encodeURIComponent(presId)}`;
      const res = await fetch(url);
      const data = await res.json();
      const rows = Array.isArray(data) ? data : data.slides || data.rows || [];
      if (!rows.length) throw new Error("スライドデータが空でした");

      scenarios = rows.map((r, idx) => ({
        step_no: r.slide_index || r.step_no || idx + 1,
        slide_title: r.title || r.slide_title || `Slide ${idx + 1}`,
        speaker: r.speaker || "Gemi案内",
        avatar_state: r.avatar_state || (idx === rows.length - 2 ? "eq_alert" : idx === rows.length - 1 ? "done" : "idle"),
        speech_text: r.notes || r.speech_text || r.content || "",
        action_type: r.action_type || "none",
        image_url: r.image_url || ""
      }));
      currentIndex = 0;
      await saveScenarios();
      renderAllPluginUI();
      setScenarioStatus(`✅ Googleスライドから ${scenarios.length} 枚をシナリオとして取り込んだよ！`);
    } catch (err) {
      setScenarioStatus(`❌ Googleスライド取込エラー: ${err.message}`, true);
    }
  }

  /* ==================== 画像アップロード（軽量リサイズ） ==================== */
  function handleImageUpload(file, targetKey) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const maxSide = 240;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/webp", 0.82);
        cfg[targetKey] = dataUrl;
        await saveCfg();
        renderAllPluginUI();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  /* ==================== イベントバインド ==================== */
  function bindPluginEvents() {
    const on = (id, ev, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener(ev, fn);
    };

    // 音声設定
    on("cfgVoiceName", "change", async (e) => {
      cfg.voiceName = e.target.value;
      await saveCfg();
    });
    on("cfgVoiceRate", "input", async (e) => {
      cfg.voiceRate = Number(e.target.value);
      const lbl = document.getElementById("cfgVoiceRateVal");
      if (lbl) lbl.textContent = cfg.voiceRate.toFixed(2);
      await saveCfg();
    });
    on("cfgVoicePitch", "input", async (e) => {
      cfg.voicePitch = Number(e.target.value);
      const lbl = document.getElementById("cfgVoicePitchVal");
      if (lbl) lbl.textContent = cfg.voicePitch.toFixed(2);
      await saveCfg();
    });
    on("cfgVoiceWaitEnd", "change", async (e) => {
      cfg.waitSpeechEnd = e.target.checked;
      await saveCfg();
    });
    on("cfgMicAutoSend", "change", async (e) => {
      cfg.micAutoSend = e.target.checked;
      await saveCfg();
    });
    on("testVoiceBtn", "click", () => {
      speakAsync("おはようダーリン！この声の高さと速さでスライドを案内するね。", { forceWait: true });
    });
    on("stopVoiceBtn", "click", stopSpeaking);

    // アバター設定
    on("cfgAvatarMode", "change", async (e) => {
      cfg.avatarMode = e.target.value;
      await saveCfg();
      renderAvatarVisuals();
    });
    on("cfgShowAvatarStage", "change", async (e) => {
      cfg.showStage = e.target.checked;
      await saveCfg();
      renderAllPluginUI();
    });
    on("cfgImgIdle", "change", async (e) => {
      cfg.imgIdle = e.target.value.trim();
      await saveCfg();
      renderAvatarVisuals();
    });
    on("cfgImgEqAlert", "change", async (e) => {
      cfg.imgEqAlert = e.target.value.trim();
      await saveCfg();
      renderAvatarVisuals();
    });
    on("cfgImgIdleFile", "change", (e) => handleImageUpload(e.target.files?.[0], "imgIdle"));
    on("cfgImgEqAlertFile", "change", (e) => handleImageUpload(e.target.files?.[0], "imgEqAlert"));
    on("cfgGasSlidesBridgeUrl", "change", async (e) => {
      cfg.gasSlidesBridgeUrl = e.target.value.trim();
      await saveCfg();
    });

    document.querySelectorAll(".avatar-state-test-btn").forEach((btn) => {
      btn.addEventListener("click", () => setAvatarState(btn.dataset.state));
    });

    // チャットミニステージ
    on("toggleStageCollapseBtn", "click", async () => {
      cfg.stageCollapsed = !cfg.stageCollapsed;
      await saveCfg();
      renderAllPluginUI();
    });
    on("stageNextBtn", "click", async () => {
      const nextIdx = Math.min(scenarios.length - 1, currentIndex);
      await executeScenarioStep(nextIdx);
      if (currentIndex < scenarios.length - 1) {
        currentIndex += 1;
        renderCurrentSlideStage();
        renderScenarioStepsList();
      }
    });
    on("stageStopBtn", "click", () => {
      stopRequested = true;
      isPlaying = false;
      stopSpeaking();
    });

    // フロータブ：スライドシナリオ操作
    on("scenarioExecMode", "change", async (e) => {
      cfg.execMode = e.target.value;
      await saveCfg();
    });
    on("loadLancersPresetBtn", "click", async () => {
      scenarios = JSON.parse(JSON.stringify(LANCERS_MACHIAVELLI_PRESET));
      currentIndex = 0;
      setAvatarState("idle");
      await saveScenarios();
      renderAllPluginUI();
      setScenarioStatus("✅ ランサーズ実案件×マキャベリーさん迎撃EQ（4ステップ）を読み込んだよ！");
    });
    on("scenarioPlayBtn", "click", playScenarioFromCurrent);
    on("scenarioNextBtn", "click", async () => {
      await executeScenarioStep(currentIndex);
      if (currentIndex < scenarios.length - 1) {
        currentIndex += 1;
        renderCurrentSlideStage();
        renderScenarioStepsList();
      }
    });
    on("scenarioPauseBtn", "click", () => {
      stopRequested = true;
      isPlaying = false;
      stopSpeaking();
      setScenarioStatus("⏸ 一時停止しました");
    });
    on("scenarioResetBtn", "click", () => {
      stopRequested = true;
      isPlaying = false;
      stopSpeaking();
      currentIndex = 0;
      lastTrajectoryResult = null;
      setAvatarState("idle");
      renderCurrentSlideStage();
      renderScenarioStepsList();
      setScenarioStatus("🔄 最初のスライド（Slide 1）へリセットしたよ");
    });

    on("importGoogleSlidesBtn", "click", importFromGoogleSlides);
    on("scenarioAppendCaptureBtn", "click", async () => {
      try {
        if (!window.myhomeMediaCapture || typeof window.myhomeMediaCapture.captureBestFrame !== "function") {
          throw new Error("メディアキャプチャ機能が未読込です");
        }
        const cap = await window.myhomeMediaCapture.captureBestFrame("手動スライド追加");
        const noteVal = document.getElementById("chatInput")?.value.trim() || "";
        await appendScenarioSlide({
          slide_title: cap.label || "画面キャプチャ",
          speech_text: noteVal || `画面（${cap.source === "webrtc_screen" ? "WebRTCデスクトップ" : "タブ"}）を記録したよ！`,
          image_url: cap.dataUrl
        });
        if (typeof window.myhomeAppendCaptureToSlide === "function") {
          await window.myhomeAppendCaptureToSlide({ dataUrl: cap.dataUrl, title: cap.label, caption: noteVal, silent: true }).catch(() => {});
        }
      } catch (err) {
        setScenarioStatus(`❌ スライド追加失敗: ${err.message}`, true);
      }
    });
    on("scenarioAutoNarrateBtn", "click", () => {
      generateAutoScenarioNarratives({ useAi: true }).catch((err) => setScenarioStatus(`❌ シナリオ生成失敗: ${err.message}`, true));
    });
    on("saveScenarioMediaBtn", "click", async () => {
      const slide = scenarios[currentIndex];
      if (!slide) return;
      slide.video_url = (document.getElementById("scenarioSlideVideoUrl")?.value || "").trim();
      slide.audio_url = (document.getElementById("scenarioSlideAudioUrl")?.value || "").trim();
      await saveScenarios();
      renderCurrentSlideStage();
      renderScenarioStepsList();
      setScenarioStatus(`💾 Slide ${slide.step_no || currentIndex + 1} の動画・声URLを保存したよ！`);
    });
    on("exportScenarioJsonBtn", "click", () => {
      const blob = new Blob([JSON.stringify(scenarios, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "myhome_slide_scenario.json";
      a.click();
      URL.revokeObjectURL(url);
    });
    on("importScenarioJsonBtn", "click", () => {
      document.getElementById("importScenarioFileInput")?.click();
    });
    on("importScenarioFileInput", "change", (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!Array.isArray(parsed)) throw new Error("配列JSONではありません");
          scenarios = parsed;
          currentIndex = 0;
          await saveScenarios();
          renderAllPluginUI();
          setScenarioStatus(`✅ JSONから ${scenarios.length} ステップを読み込んだよ！`);
        } catch (err) {
          setScenarioStatus(`❌ JSON読込エラー: ${err.message}`, true);
        }
      };
      reader.readAsText(f);
    });
  }

  function toScenarioMediaEmbedUrl(url) {
    const u = String(url || "").trim();
    if (!u) return "";
    try {
      const parsed = new URL(u);
      const host = parsed.hostname.toLowerCase();
      const parts = parsed.pathname.split("/").filter(Boolean);
      const idx = parts.indexOf("d");
      if (host === "docs.google.com" && parts[0] === "videos" && idx !== -1 && parts[idx + 1]) {
        return `https://${host}/videos/d/${parts[idx + 1]}/preview`;
      }
      if (host === "drive.google.com" && idx !== -1 && parts[idx + 1]) {
        return `https://${host}/file/d/${parts[idx + 1]}/preview`;
      }
      if (host.includes("youtube.com") && parsed.searchParams.get("v")) {
        return `https://www.youtube.com/embed/${parsed.searchParams.get("v")}`;
      }
      if (host === "youtu.be" && parts[0]) {
        return `https://www.youtube.com/embed/${parts[0]}`;
      }
    } catch (_) {}
    return "";
  }

  function playScenarioAudioUrlAsync(url, opts) {
    const forceWait = !opts || opts.forceWait !== false;
    return new Promise((resolve) => {
      const u = String(url || "").trim();
      if (!u) return resolve();
      try {
        const audio = new Audio(u);
        let settled = false;
        const done = () => { if (!settled) { settled = true; resolve(); } };
        if (!forceWait) { audio.play().catch(() => {}); return resolve(); }
        audio.onended = done;
        audio.onerror = done;
        audio.play().catch(done);
        setTimeout(done, 45000);
      } catch (_) { resolve(); }
    });
  }

  async function appendScenarioSlide(slideData = {}) {
    const nextNo = scenarios.length + 1;
    const item = {
      step_no: slideData.step_no || nextNo,
      slide_title: String(slideData.slide_title || `ステップ ${nextNo}: 操作キャプチャ`).slice(0, 80),
      speaker: slideData.speaker || "Gemi案内",
      avatar_state: slideData.avatar_state || "idle",
      speech_text: String(slideData.speech_text || `ステップ${nextNo}の画面を確認しているよ。`),
      action_type: slideData.action_type || "none",
      image_url: slideData.image_url || "",
      video_url: slideData.video_url || "",
      audio_url: slideData.audio_url || "",
      captured_at: slideData.captured_at || new Date().toISOString()
    };
    scenarios.push(item);
    currentIndex = scenarios.length - 1;
    await saveScenarios();
    renderAllPluginUI();
    setScenarioStatus(`🎞️ Slide ${item.step_no}「${item.slide_title}」を自動追加したよ！（計${scenarios.length}枚）`);
    return item;
  }

  async function generateAutoScenarioNarratives({ useAi = true } = {}) {
    if (!scenarios.length) {
      setScenarioStatus("⚠️ 先にスライドを追加するか、自動キャプチャで画像を溜めてね", true);
      return { ok: false, reason: "スライドが空です" };
    }

    const api = window.myhomePanelApi || {};
    if (useAi && typeof api.isAiConfigured === "function" && api.isAiConfigured() && typeof api.generateRpaFieldText === "function") {
      setScenarioStatus(`✨ GenAI で全${scenarios.length}枚の説明シナリオを自動生成中...`);
      const summaryRows = scenarios.map((s, idx) => ({
        index: idx + 1,
        title: s.slide_title || `Slide ${idx + 1}`,
        current_speech: s.speech_text || "",
        action_type: s.action_type || "none",
        has_image: Boolean(s.image_url),
        has_video: Boolean(s.video_url)
      }));
      const prompt = [
        "あなたは分かりやすく親しみやすいプレゼン＆操作ガイドの脚本家（Gemi）です。",
        "以下のスライド一覧（画面キャプチャや操作ステップの連番）を見て、順番に読み上げるだけで操作手順と意図が伝わる『説明シナリオ』を作ってください。",
        '必ずJSON配列のみを返してください。各要素は { "index": 1, "slide_title": "短い見出し", "speech_text": "自然な読み上げセリフ（1〜2文）" } の形式にしてください。',
        "",
        JSON.stringify(summaryRows, null, 2)
      ].join("\n");
      try {
        const reply = await api.generateRpaFieldText(prompt);
        const jsonMatch = String(reply || "").match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (Array.isArray(parsed) && parsed.length > 0) {
            parsed.forEach((p, i) => {
              const target = scenarios[Number(p.index ? p.index - 1 : i)];
              if (!target) return;
              if (p.slide_title) target.slide_title = String(p.slide_title).trim();
              if (p.speech_text) target.speech_text = String(p.speech_text).trim();
            });
            await saveScenarios();
            renderAllPluginUI();
            setScenarioStatus(`✨ GenAIで全${scenarios.length}枚の説明シナリオを自動生成したよ！`);
            if (typeof api.appendChatBubble === "function") {
              const preview = scenarios.map((s) => `**#${s.step_no} ${s.slide_title}**\n${s.speech_text}`).join("\n\n");
              api.appendChatBubble("assistant", `🎞️ **スライド説明シナリオを自動生成したよ！**\n\n${preview}`, "✨ シナリオ生成");
            }
            return { ok: true, count: scenarios.length, mode: "ai" };
          }
        }
      } catch (err) {
        setScenarioStatus(`⚠️ AI生成フォールバック（ルール生成へ切替）: ${err.message}`);
      }
    }

    // ルールベースの自動補完フォールバック
    scenarios.forEach((s, idx) => {
      const no = idx + 1;
      s.step_no = no;
      const baseTitle = s.slide_title || `ステップ ${no}`;
      if (!s.speech_text || s.speech_text.includes("の画面を確認しているよ")) {
        if (no === 1) {
          s.speech_text = `まず1枚目の「${baseTitle}」から始めるよ。画面の状態を確認して次へ進もうね。`;
        } else if (no === scenarios.length) {
          s.speech_text = `最後の「${baseTitle}」だよ！ここまでの操作結果がしっかり反映されているか確認しようね。`;
        } else {
          s.speech_text = `続いて${no}枚目、「${baseTitle}」のステップだよ。手順に沿って順番に処理していくね。`;
        }
      }
    });
    await saveScenarios();
    renderAllPluginUI();
    setScenarioStatus(`✅ 全${scenarios.length}枚の説明シナリオを自動整形したよ！`);
    return { ok: true, count: scenarios.length, mode: "rule" };
  }

  window.myhomeSlideScenarioApi = {
    getScenarios: () => [...scenarios],
    appendSlide: appendScenarioSlide,
    generateNarratives: generateAutoScenarioNarratives,
    playFromCurrent: playScenarioFromCurrent
  };

  function setScenarioStatus(msg, isErr = false) {
    const el = document.getElementById("scenarioStatusBar");
    if (!el) return;
    el.textContent = msg;
    el.className = `status-bar ${isErr ? "err" : "ok"}`;
    el.style.display = "block";
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(s) {
    return escapeHtml(s).replace(/'/g, "&#39;");
  }
})();
