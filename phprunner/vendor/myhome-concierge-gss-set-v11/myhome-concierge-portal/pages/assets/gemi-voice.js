/**
 * 🌸 MYHOME Gemi ほっこりSVGアバター & Chromeブラウザ音声入出力モジュール
 * - SVGアバター（表情切替 & おしゃべりアニメーション）
 * - Chrome SpeechSynthesis（読み上げ・声/速さ/高さ/自動ON-OFF設定）
 * - Chrome SpeechRecognition（マイク音声入力 & 自動送信設定）
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "myhome_gemi_voice_cfg_v1";

  const DEFAULT_CFG = {
    ttsEnabled: true,
    voiceURI: "",
    rate: 1.05,
    pitch: 1.12,
    volume: 0.9,
    autoSendMic: true
  };

  let cfg = loadCfg();
  let voices = [];
  let activeRecognition = null;
  let speakingAvatarEls = [];

  function loadCfg() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? Object.assign({}, DEFAULT_CFG, JSON.parse(raw)) : Object.assign({}, DEFAULT_CFG);
    } catch (_) {
      return Object.assign({}, DEFAULT_CFG);
    }
  }

  function saveCfg() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch (_) {}
  }

  function injectStyles() {
    if (document.getElementById("gemi-voice-style")) return;
    const style = document.createElement("style");
    style.id = "gemi-voice-style";
    style.textContent = `
      .gemi-svg-wrap {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        border-radius: 50%;
        background: linear-gradient(135deg, #fff4eb 0%, #ffe3d1 100%);
        border: 1.5px solid #f0c9b2;
        box-shadow: 0 2px 6px rgba(231, 111, 81, 0.14);
        overflow: hidden;
        transition: transform 0.2s ease, box-shadow 0.2s ease;
      }
      .gemi-svg-wrap.is-speaking {
        animation: gemiBounce 0.7s ease-in-out infinite alternate;
        box-shadow: 0 0 0 3px rgba(231, 111, 81, 0.25);
      }
      .gemi-svg-wrap.is-speaking .gemi-mouth-talk {
        animation: gemiTalk 0.28s ease-in-out infinite alternate;
        transform-origin: center 70%;
      }
      @keyframes gemiBounce {
        0% { transform: translateY(0) scale(1); }
        100% { transform: translateY(-2px) scale(1.03); }
      }
      @keyframes gemiTalk {
        0% { transform: scaleY(0.65); }
        100% { transform: scaleY(1.28); }
      }
      .gemi-bot-row {
        display: flex;
        align-items: flex-start;
        gap: 9px;
      }
      .gemi-bot-content {
        flex: 1;
        min-width: 0;
      }
      .gemi-msg-tools {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        margin-bottom: 4px;
        font-size: 11px;
        color: #7a6f68;
      }
      .gemi-mini-btn {
        background: #fffaf5;
        border: 1px solid #eadfd5;
        color: #c8553d;
        border-radius: 999px;
        padding: 2px 8px;
        font-size: 10.5px;
        font-weight: 700;
        cursor: pointer;
        line-height: 1.4;
      }
      .gemi-mini-btn:hover { background: #fff0e6; border-color: #e76f51; }
      .gemi-voice-ctrl {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .gemi-vbtn {
        background: rgba(255, 255, 255, 0.88);
        border: 1px solid #eadfd5;
        color: #2d2622;
        border-radius: 999px;
        padding: 3px 9px;
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
      }
      .gemi-vbtn.on {
        background: #e1f4f1;
        border-color: #2a9d8f;
        color: #1f7a6f;
      }
      .gemi-mic-btn {
        background: #fffaf5 !important;
        color: #c8553d !important;
        border: 1.5px solid #eadfd5 !important;
        border-radius: 8px;
        padding: 7px 10px !important;
        font-size: 13px !important;
        cursor: pointer;
        flex-shrink: 0;
        transition: all 0.15s ease;
      }
      .gemi-mic-btn:hover { border-color: #e76f51 !important; background: #fff0e6 !important; }
      .gemi-mic-btn.listening {
        background: #fee2e2 !important;
        border-color: #ef4444 !important;
        color: #b91c1c !important;
        animation: gemiPulse 1s infinite;
      }
      @keyframes gemiPulse {
        0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.35); }
        50% { box-shadow: 0 0 0 6px rgba(239, 68, 68, 0); }
      }
      .gemi-modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(45, 38, 34, 0.42);
        z-index: 9999;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }
      .gemi-modal-backdrop.open { display: flex; }
      .gemi-modal {
        width: min(420px, 100%);
        background: #fffaf5;
        border: 1.5px solid #eadfd5;
        border-radius: 16px;
        padding: 18px;
        box-shadow: 0 20px 50px rgba(45, 38, 34, 0.22);
        color: #2d2622;
        font-family: "Noto Sans JP", sans-serif;
        display: grid;
        gap: 12px;
      }
      .gemi-modal-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .gemi-modal-field {
        display: grid;
        gap: 4px;
        font-size: 12px;
        font-weight: 700;
      }
      .gemi-modal-field select, .gemi-modal-field input[type="range"] {
        width: 100%;
      }
      .gemi-modal-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        background: #fff;
        border: 1px solid #eadfd5;
        border-radius: 10px;
        padding: 9px 12px;
        font-size: 12.5px;
        font-weight: 700;
      }
    `;
    document.head.appendChild(style);
  }

  function getSvg(mood, size) {
    const px = size || 40;
    const m = mood || "happy";
    let eyes = "";
    let mouth = "";
    let brow = "";

    if (m === "guard") {
      brow = `<path d="M31 40 Q36 37 42 40" stroke="#5c3d2e" stroke-width="2" fill="none" stroke-linecap="round"/>
              <path d="M58 40 Q64 37 69 40" stroke="#5c3d2e" stroke-width="2" fill="none" stroke-linecap="round"/>`;
      eyes = `<circle cx="37" cy="46" r="3.4" fill="#3a261d"/><circle cx="38" cy="45" r="1.1" fill="#fff"/>
              <circle cx="63" cy="46" r="3.4" fill="#3a261d"/><circle cx="64" cy="45" r="1.1" fill="#fff"/>`;
      mouth = `<path class="gemi-mouth-talk" d="M45 60 Q50 58 55 60" stroke="#c8553d" stroke-width="2.3" fill="none" stroke-linecap="round"/>`;
    } else if (m === "warm") {
      eyes = `<path d="M32 47 Q37 42 42 47" stroke="#3a261d" stroke-width="2.5" fill="none" stroke-linecap="round"/>
              <path d="M58 47 Q63 42 68 47" stroke="#3a261d" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
      mouth = `<path class="gemi-mouth-talk" d="M43 58 Q50 64 57 58" stroke="#c8553d" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
    } else {
      // happy
      eyes = `<circle cx="37" cy="46" r="3.6" fill="#3a261d"/><circle cx="38.2" cy="44.7" r="1.2" fill="#fff"/>
              <circle cx="63" cy="46" r="3.6" fill="#3a261d"/><circle cx="64.2" cy="44.7" r="1.2" fill="#fff"/>`;
      mouth = `<ellipse class="gemi-mouth-talk" cx="50" cy="60" rx="5.2" ry="3.8" fill="#e76f51"/>
               <path d="M46 59 Q50 62.5 54 59" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;
    }

    return `
      <span class="gemi-svg-wrap" style="width:${px}px;height:${px}px;" data-gemi-avatar="1">
        <svg viewBox="0 0 100 100" width="${px}" height="${px}" aria-label="Gemi">
          <defs>
            <linearGradient id="gemiHairGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#8c5843"/>
              <stop offset="100%" stop-color="#5e3729"/>
            </linearGradient>
          </defs>
          <!-- 後ろ髪・お団子 -->
          <circle cx="77" cy="24" r="11" fill="url(#gemiHairGrad)"/>
          <circle cx="50" cy="48" r="31" fill="url(#gemiHairGrad)"/>
          <!-- お花飾り -->
          <circle cx="72" cy="27" r="5" fill="#ff9ebb"/>
          <circle cx="72" cy="27" r="2" fill="#fef08a"/>
          <!-- エプロン＆肩 -->
          <path d="M22 96 Q24 73 50 73 Q76 73 78 96 Z" fill="#e76f51"/>
          <path d="M33 96 L35 76 L65 76 L67 96 Z" fill="#ffffff"/>
          <path d="M36 76 L36 86 M64 76 L64 86" stroke="#eadfd5" stroke-width="2"/>
          <!-- 顔 -->
          <circle cx="50" cy="49" r="23" fill="#ffe7d6"/>
          <!-- 前髪 -->
          <path d="M27 46 Q29 24 50 24 Q71 24 73 46 Q64 33 54 38 Q48 31 41 38 Q33 34 27 46 Z" fill="url(#gemiHairGrad)"/>
          <!-- チーク -->
          <ellipse cx="32" cy="54" rx="4.8" ry="2.8" fill="#ff9aa2" opacity="0.6"/>
          <ellipse cx="68" cy="54" rx="4.8" ry="2.8" fill="#ff9aa2" opacity="0.6"/>
          ${brow}
          ${eyes}
          ${mouth}
        </svg>
      </span>
    `;
  }

  function refreshVoices() {
    if (!("speechSynthesis" in global)) return [];
    voices = global.speechSynthesis.getVoices() || [];
    return voices;
  }

  function pickVoice() {
    const list = voices.length ? voices : refreshVoices();
    if (cfg.voiceURI) {
      const exact = list.find((v) => v.voiceURI === cfg.voiceURI);
      if (exact) return exact;
    }
    const ja = list.filter((v) => (v.lang || "").toLowerCase().startsWith("ja"));
    return (
      ja.find((v) => /google|nanami|haruka|ayumi|sayaka|female/i.test(v.name)) ||
      ja[0] ||
      list[0] ||
      null
    );
  }

  function cleanTextForSpeech(raw) {
    return String(raw || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/https?:\/\/\S+/g, " ")
      .replace(/[`*_#>\[\]|]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 420);
  }

  function setSpeakingState(flag) {
    document.querySelectorAll('[data-gemi-avatar="1"]').forEach((el) => {
      el.classList.toggle("is-speaking", Boolean(flag));
    });
  }

  function stopSpeak() {
    if ("speechSynthesis" in global) {
      try {
        global.speechSynthesis.cancel();
      } catch (_) {}
    }
    setSpeakingState(false);
  }

  function speak(text, opts) {
    const force = Boolean(opts && opts.force);
    if (!force && !cfg.ttsEnabled) return;
    if (!("speechSynthesis" in global)) return;
    const clean = cleanTextForSpeech(text);
    if (!clean) return;

    stopSpeak();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = "ja-JP";
    u.rate = Number(cfg.rate) || 1.05;
    u.pitch = Number(cfg.pitch) || 1.12;
    u.volume = Number(cfg.volume) || 0.9;
    const v = pickVoice();
    if (v) u.voice = v;

    u.onstart = () => setSpeakingState(true);
    u.onend = () => setSpeakingState(false);
    u.onerror = () => setSpeakingState(false);

    try {
      global.speechSynthesis.speak(u);
    } catch (_) {
      setSpeakingState(false);
    }
  }

  function toggleTts(btnEl) {
    cfg.ttsEnabled = !cfg.ttsEnabled;
    if (!cfg.ttsEnabled) stopSpeak();
    saveCfg();
    updateTtsButtons();
    if (btnEl) btnEl.blur();
  }

  function updateTtsButtons() {
    document.querySelectorAll("[data-gemi-tts-btn]").forEach((b) => {
      b.classList.toggle("on", cfg.ttsEnabled);
      b.textContent = cfg.ttsEnabled ? "🔊 音声ON" : "🔇 音声OFF";
    });
  }

  function ensureModal() {
    if (document.getElementById("gemi-voice-modal")) return;
    const div = document.createElement("div");
    div.id = "gemi-voice-modal";
    div.className = "gemi-modal-backdrop";
    div.innerHTML = `
      <div class="gemi-modal" onclick="event.stopPropagation()">
        <div class="gemi-modal-head">
          <div style="display:flex; align-items:center; gap:9px;">
            ${getSvg("happy", 42)}
            <div>
              <div style="font-size:14.5px; font-weight:800;">🌸 Gemi 音声・マイク設定</div>
              <div style="font-size:11px; color:#7a6f68;">Chromeブラウザの音声機能を使います</div>
            </div>
          </div>
          <button type="button" class="gemi-vbtn" id="gv-close">✕</button>
        </div>

        <label class="gemi-modal-row">
          <span>🔊 返信時に自動で読み上げる</span>
          <input type="checkbox" id="gv-tts-on" />
        </label>

        <label class="gemi-modal-row">
          <span>🎤 音声入力が終わったら自動送信</span>
          <input type="checkbox" id="gv-mic-autosend" />
        </label>

        <label class="gemi-modal-field">
          <span>声の種類（日本語ボイス優先）</span>
          <select id="gv-voice"></select>
        </label>

        <label class="gemi-modal-field">
          <span>話す速さ: <span id="gv-rate-val">1.05</span></span>
          <input type="range" id="gv-rate" min="0.7" max="1.5" step="0.05" />
        </label>

        <label class="gemi-modal-field">
          <span>声の高さ: <span id="gv-pitch-val">1.12</span></span>
          <input type="range" id="gv-pitch" min="0.8" max="1.4" step="0.04" />
        </label>

        <label class="gemi-modal-field">
          <span>音量: <span id="gv-vol-val">0.9</span></span>
          <input type="range" id="gv-vol" min="0.1" max="1.0" step="0.1" />
        </label>

        <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
          <button type="button" class="gemi-vbtn" id="gv-stop">⏹ 停止</button>
          <button type="button" class="gemi-vbtn on" id="gv-test">🎵 テスト再生</button>
        </div>
      </div>
    `;
    div.addEventListener("click", closeSettings);
    document.body.appendChild(div);

    document.getElementById("gv-close").addEventListener("click", closeSettings);
    document.getElementById("gv-tts-on").addEventListener("change", (e) => {
      cfg.ttsEnabled = e.target.checked;
      if (!cfg.ttsEnabled) stopSpeak();
      saveCfg();
      updateTtsButtons();
    });
    document.getElementById("gv-mic-autosend").addEventListener("change", (e) => {
      cfg.autoSendMic = e.target.checked;
      saveCfg();
    });
    document.getElementById("gv-voice").addEventListener("change", (e) => {
      cfg.voiceURI = e.target.value;
      saveCfg();
    });
    document.getElementById("gv-rate").addEventListener("input", (e) => {
      cfg.rate = parseFloat(e.target.value);
      document.getElementById("gv-rate-val").textContent = cfg.rate.toFixed(2);
      saveCfg();
    });
    document.getElementById("gv-pitch").addEventListener("input", (e) => {
      cfg.pitch = parseFloat(e.target.value);
      document.getElementById("gv-pitch-val").textContent = cfg.pitch.toFixed(2);
      saveCfg();
    });
    document.getElementById("gv-vol").addEventListener("input", (e) => {
      cfg.volume = parseFloat(e.target.value);
      document.getElementById("gv-vol-val").textContent = cfg.volume.toFixed(1);
      saveCfg();
    });
    document.getElementById("gv-test").addEventListener("click", () => {
      speak("こんにちは！Gemiだよ。今日もマイホームで一緒にほっこり進めようね！", { force: true });
    });
    document.getElementById("gv-stop").addEventListener("click", stopSpeak);
  }

  function populateVoiceSelect() {
    const sel = document.getElementById("gv-voice");
    if (!sel) return;
    const list = refreshVoices();
    const sorted = [...list].sort((a, b) => {
      const aJa = (a.lang || "").toLowerCase().startsWith("ja") ? 0 : 1;
      const bJa = (b.lang || "").toLowerCase().startsWith("ja") ? 0 : 1;
      return aJa - bJa;
    });
    if (!sorted.length) {
      sel.innerHTML = `<option value="">（ブラウザ標準ボイス）</option>`;
      return;
    }
    const picked = pickVoice();
    const targetUri = cfg.voiceURI || (picked && picked.voiceURI) || "";
    sel.innerHTML = sorted
      .map((v) => `<option value="${v.voiceURI}" ${v.voiceURI === targetUri ? "selected" : ""}>${v.name} (${v.lang})</option>`)
      .join("");
  }

  function openSettings() {
    injectStyles();
    ensureModal();
    document.getElementById("gv-tts-on").checked = Boolean(cfg.ttsEnabled);
    document.getElementById("gv-mic-autosend").checked = Boolean(cfg.autoSendMic);
    document.getElementById("gv-rate").value = cfg.rate;
    document.getElementById("gv-rate-val").textContent = Number(cfg.rate).toFixed(2);
    document.getElementById("gv-pitch").value = cfg.pitch;
    document.getElementById("gv-pitch-val").textContent = Number(cfg.pitch).toFixed(2);
    document.getElementById("gv-vol").value = cfg.volume;
    document.getElementById("gv-vol-val").textContent = Number(cfg.volume).toFixed(1);
    populateVoiceSelect();
    document.getElementById("gemi-voice-modal").classList.add("open");
  }

  function closeSettings() {
    const m = document.getElementById("gemi-voice-modal");
    if (m) m.classList.remove("open");
  }

  function attachMic(micBtn, inputEl, onSubmit) {
    if (!micBtn || !inputEl) return;
    const SpeechRec = global.SpeechRecognition || global.webkitSpeechRecognition;

    micBtn.addEventListener("click", () => {
      if (!SpeechRec) {
        alert("音声入力は Google Chrome（または Edge）のマイク許可で利用できるよ！");
        return;
      }
      if (activeRecognition) {
        try {
          activeRecognition.stop();
        } catch (_) {}
        activeRecognition = null;
        micBtn.classList.remove("listening");
        micBtn.textContent = "🎤";
        return;
      }

      stopSpeak();
      const rec = new SpeechRec();
      rec.lang = "ja-JP";
      rec.interimResults = true;
      rec.continuous = false;
      activeRecognition = rec;

      micBtn.classList.add("listening");
      micBtn.textContent = "🎙️";
      const origPlaceholder = inputEl.placeholder;
      inputEl.placeholder = "お話しください（聴取中...）";

      let finalTranscript = "";
      rec.onresult = (event) => {
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const t = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalTranscript += t;
          else interim += t;
        }
        inputEl.value = (finalTranscript || interim).trim();
        inputEl.dispatchEvent(new Event("input", { bubbles: true }));
      };

      rec.onerror = () => {
        micBtn.classList.remove("listening");
        micBtn.textContent = "🎤";
        inputEl.placeholder = origPlaceholder;
        activeRecognition = null;
      };

      rec.onend = () => {
        micBtn.classList.remove("listening");
        micBtn.textContent = "🎤";
        inputEl.placeholder = origPlaceholder;
        activeRecognition = null;
        if (cfg.autoSendMic && inputEl.value.trim() && typeof onSubmit === "function") {
          onSubmit();
        }
      };

      try {
        rec.start();
      } catch (_) {
        micBtn.classList.remove("listening");
        micBtn.textContent = "🎤";
        activeRecognition = null;
      }
    });
  }

  function createHeaderControls() {
    return `
      <span class="gemi-voice-ctrl">
        <button type="button" class="gemi-vbtn ${cfg.ttsEnabled ? "on" : ""}" data-gemi-tts-btn onclick="GemiVoice.toggleTts(this)" title="自動読み上げ ON/OFF">
          ${cfg.ttsEnabled ? "🔊 音声ON" : "🔇 音声OFF"}
        </button>
        <button type="button" class="gemi-vbtn" onclick="GemiVoice.openSettings()" title="声・速さ・音声入力の設定">⚙️ 音声設定</button>
      </span>
    `;
  }

  if ("speechSynthesis" in global) {
    refreshVoices();
    if (typeof global.speechSynthesis.onvoiceschanged !== "undefined") {
      global.speechSynthesis.onvoiceschanged = populateVoiceSelect;
    }
  }

  injectStyles();

  global.GemiVoice = {
    getSvg,
    speak,
    stopSpeak,
    toggleTts,
    openSettings,
    closeSettings,
    attachMic,
    createHeaderControls,
    updateTtsButtons,
    getConfig: () => Object.assign({}, cfg)
  };
})(window);
