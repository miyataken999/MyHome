/* ==================== MyHome Google Chat (Workflow経由Gemi) 直結ブリッジ (v4.0.28) ==================== */
(function () {
  const GCHAT_CFG_KEY = "myhome_gchat_bridge_v1";
  const GCHAT_AUTO_SEND_KEY = "myhome_gchat_auto_send_v1";
  const DEFAULT_CFG = {
    scriptId: "AKfycbxP_0BRHQ4RNT-mZU6LpeSkYeIBcwHL5YVZ4wAH4cc",
    functionName: "postToChatSpace",
    spaceId: "AAAAzcV4QOo",
    devMode: true
  };

  function $(id) { return document.getElementById(id); }

  function loadGchatConfig() {
    try {
      const raw = localStorage.getItem(GCHAT_CFG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return { ...DEFAULT_CFG, ...parsed };
      }
    } catch (_) {}
    return { ...DEFAULT_CFG };
  }

  function saveGchatConfig(cfg) {
    try {
      localStorage.setItem(GCHAT_CFG_KEY, JSON.stringify({ ...DEFAULT_CFG, ...cfg }));
    } catch (_) {}
  }

  function isAutoSendEnabled() {
    try {
      return localStorage.getItem(GCHAT_AUTO_SEND_KEY) === "true";
    } catch (_) {
      return false;
    }
  }

  function setAutoSendEnabled(enabled) {
    const val = Boolean(enabled);
    try {
      localStorage.setItem(GCHAT_AUTO_SEND_KEY, val ? "true" : "false");
    } catch (_) {}
    const toggle = $("gchatAutoSendToggle");
    if (toggle) toggle.checked = val;
    return val;
  }

  function readGchatConfigFromUi() {
    const base = loadGchatConfig();
    const sEl = $("cfgGchatScriptId");
    const fEl = $("cfgGchatFuncName");
    const spEl = $("cfgGchatSpaceId");
    const dEl = $("cfgGchatDevMode");
    const gasMainEl = $("cfgGasScriptId");

    const scriptId = String(
      (sEl ? sEl.value : "") || base.scriptId || (gasMainEl ? gasMainEl.value : "") || DEFAULT_CFG.scriptId
    ).trim();
    const functionName = String((fEl ? fEl.value : "") || base.functionName || DEFAULT_CFG.functionName).trim();
    const spaceId = String((spEl ? spEl.value : "") || base.spaceId || DEFAULT_CFG.spaceId).trim();
    const devMode = dEl ? Boolean(dEl.checked) : Boolean(base.devMode);
    return { scriptId, functionName, spaceId, devMode };
  }

  function applyGchatConfigToUi() {
    const cfg = loadGchatConfig();
    const sEl = $("cfgGchatScriptId");
    const fEl = $("cfgGchatFuncName");
    const spEl = $("cfgGchatSpaceId");
    const dEl = $("cfgGchatDevMode");
    if (sEl) sEl.value = cfg.scriptId;
    if (fEl) fEl.value = cfg.functionName;
    if (spEl) spEl.value = cfg.spaceId;
    if (dEl) dEl.checked = Boolean(cfg.devMode);

    const autoToggle = $("gchatAutoSendToggle");
    if (autoToggle) autoToggle.checked = isAutoSendEnabled();
  }

  function setGchatStatus(msg, isOk = null) {
    const el = $("gchatBridgeStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.style.color = isOk === true ? "#047857" : isOk === false ? "#b91c1c" : "var(--muted, #64748b)";
  }

  async function sendMessageToGoogleChat(messageText) {
    const text = String(messageText || "").trim();
    if (!text) throw new Error("送信するメッセージが空だよ");
    if (!window.myhomeGasApi || typeof window.myhomeGasApi.runFunctionDirect !== "function") {
      throw new Error("GAS APIプラグイン（gas_api_plugin）が準備できていません");
    }

    const cfg = readGchatConfigFromUi();
    saveGchatConfig(cfg);
    if (!cfg.scriptId || !cfg.spaceId || !cfg.functionName) {
      throw new Error("⚙️設定タブの Google Chat 連携設定（Script ID / 関数名 / Space ID）を確認してね");
    }

    setGchatStatus(`⏳ Google Chat (${cfg.spaceId}) へ送信中...`, null);
    try {
      const result = await window.myhomeGasApi.runFunctionDirect({
        scriptId: cfg.scriptId,
        functionName: cfg.functionName,
        parameters: [cfg.spaceId, text],
        devMode: cfg.devMode
      });
      setGchatStatus(`✅ Google Chat (${cfg.spaceId}) へ送信完了！`, true);
      return { ok: true, spaceId: cfg.spaceId, functionName: cfg.functionName, result };
    } catch (err) {
      setGchatStatus(`❌ Google Chat送信エラー: ${err.message}`, false);
      throw err;
    }
  }

  /**
   * ユーザーがチャットを送信した瞬間のみ、Google Chat経由Gemiへ1通自動ミラーリングする
   * （受信メッセージやSQL/内部コマンドには発火せず、無限ループを防止する）
   */
  async function autoMirrorUserChat(messageText, sourceLabel = "サイドバーチャット") {
    if (!isAutoSendEnabled()) return { skipped: true, reason: "auto-send OFF" };
    const cleanText = String(messageText || "").trim();
    if (!cleanText) return { skipped: true, reason: "empty" };
    try {
      const payload = `💬 [${sourceLabel}]\n${cleanText.slice(0, 3500)}`;
      return await sendMessageToGoogleChat(payload);
    } catch (err) {
      setGchatStatus(`⚠️ GChat自動送信スキップ: ${err.message}`, false);
      return { ok: false, error: err.message };
    }
  }

  function initGchatBridge() {
    applyGchatConfigToUi();

    const autoToggle = $("gchatAutoSendToggle");
    if (autoToggle) {
      autoToggle.addEventListener("change", () => {
        const on = setAutoSendEnabled(autoToggle.checked);
        setGchatStatus(on ? "⚡ チャット送信時のGChat自動送信をONにしたよ" : "GChat自動送信をOFFにしたよ", on);
      });
    }

    ["cfgGchatScriptId", "cfgGchatFuncName", "cfgGchatSpaceId", "cfgGchatDevMode"].forEach((id) => {
      const el = $(id);
      if (el) {
        el.addEventListener("change", () => {
          const cfg = readGchatConfigFromUi();
          saveGchatConfig(cfg);
          setGchatStatus("💾 Google Chat連携設定を保存したよ", true);
        });
      }
    });

    $("gchatTestSendBtn")?.addEventListener("click", async () => {
      try {
        const res = await sendMessageToGoogleChat("Chrome拡張 (v4.0.28) から Google Chat 経由Gemiへのテスト送信です！");
        if (typeof window.appendChatBubble === "function") {
          window.appendChatBubble("system", `✅ Google Chat (${res.spaceId}) へテスト送信したよ！`);
        }
      } catch (_) {}
    });

    $("askMainGemiViaGchatBtn")?.addEventListener("click", () => { openConsultMainGemiModal().catch(() => {}); });

    $("sendChatToGchatBtn")?.addEventListener("click", async () => {
      const chatInput = $("chatInput");
      let text = chatInput ? chatInput.value.trim() : "";
      let fromInput = true;
      if (!text && typeof window.myhomeGetLastReply === "function") {
        text = String(window.myhomeGetLastReply() || "").trim();
        fromInput = false;
      }
      if (!text) {
        if (typeof window.appendChatBubble === "function") {
          window.appendChatBubble("system", "⚠️ 送信するメッセージを入力欄に書いてね！");
        }
        return;
      }
      if (fromInput && chatInput) chatInput.value = "";
      if (typeof window.appendChatBubble === "function") {
        window.appendChatBubble("user", `💬 [Google Chat送信]\n${text}`);
      }
      try {
        const res = await sendMessageToGoogleChat(text);
        if (typeof window.appendChatBubble === "function") {
          window.appendChatBubble(
            "system",
            `✅ Google Chat スペース (${res.spaceId}) へ送信したよ！\n（Workflow 経由で Gemi に繋がるよ✨）`
          );
        }
      } catch (err) {
        if (typeof window.appendChatBubble === "function") {
          window.appendChatBubble("system", `❌ Google Chat送信エラー: ${err.message}`);
        }
      }
    });
  }


  async function collectActiveTabBrief() {
    try {
      if (!chrome?.tabs?.query) return { title: "不明", url: "" };
      let tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true, windowType: "normal" });
      if (!tabs || !tabs.length) {
        tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      }
      const tab = tabs && tabs[0];
      if (!tab) return { title: "タブ未取得", url: "" };
      const title = String(tab.title || "無題").replace(/\s+/g, " ").trim().slice(0, 60);
      const url = String(tab.url || "").trim();
      let sel = "";
      if (tab.id && /^https?:/i.test(url) && chrome?.scripting?.executeScript) {
        try {
          const res = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: () => (window.getSelection ? String(window.getSelection()).trim().slice(0, 120) : "")
          });
          sel = String(res?.[0]?.result || "").replace(/\s+/g, " ").trim();
        } catch (_) {}
      }
      return { title, url, sel };
    } catch (_) {
      return { title: "取得失敗", url: "" };
    }
  }

  function collectRecentErrorBrief() {
    const candidates = [];
    ["sqlStatus", "configStatus", "gchatBridgeStatus", "sbSyncStatus", "driveImageStatus"].forEach((id) => {
      const el = $(id);
      const txt = el ? String(el.textContent || "").trim() : "";
      if (txt && /(❌|エラー|error|失敗|exception|403|404|500)/i.test(txt)) {
        candidates.push(txt.replace(/\s+/g, " ").slice(0, 120));
      }
    });
    const stream = $("chatStream");
    if (stream) {
      const sysMsgs = Array.from(stream.querySelectorAll(".msg.system .msg-body, .msg.system")).slice(-6).reverse();
      for (const el of sysMsgs) {
        const txt = String(el.textContent || "").trim();
        if (txt && /(❌|エラー|error|失敗)/i.test(txt)) {
          candidates.push(txt.replace(/\s+/g, " ").slice(0, 120));
          break;
        }
      }
    }
    if (candidates.length > 0) return candidates[0];
    return "特になし（正常稼働中）";
  }

  async function buildMainGemiConsultPacket() {
    const tab = await collectActiveTabBrief();
    const errText = collectRecentErrorBrief();
    const chatInput = $("chatInput");
    const rawUserAsk = chatInput ? chatInput.value.trim() : "";
    const userAsk = rawUserAsk || "（ここに相談したい内容・やりたいことを書いてね）";
    const tabPart = tab.url ? `${tab.title} (${tab.url})` : tab.title;
    const selPart = tab.sel ? ` / 選択: "${tab.sel}"` : "";
    return [
      "【Extension Gemi → 本体Gemi 相談】",
      `1. 今の画面: ${tabPart}${selPart}`,
      `2. 直近の状況/エラー: ${errText}`,
      `3. やりたいこと/相談: ${userAsk}`
    ].join("\n");
  }

  function escapeModalHtml(raw) {
    return String(raw || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function openConsultMainGemiModal() {
    const packet = await buildMainGemiConsultPacket();
    if (typeof window.openMyhomeModal === "function") {
      window.openMyhomeModal({
        title: "📨 本体Gemiへ相談（Google Chat送信確認）",
        confirmText: "💬 Google Chatへ送信",
        bodyHtml: `
          <p style="font-size:11.5px; color:#334155; margin:0 0 6px; line-height:1.5;">
            今のタブ状況・直近のエラー・相談内容を3行にまとめたよ。内容を確認・調整してから送信してね✨
          </p>
          <textarea id="gchatConsultPacketInput" rows="7" style="width:100%; font-size:11.5px; font-family:inherit; padding:6px; border:1px solid #cbd5e1; border-radius:6px; box-sizing:border-box;">${escapeModalHtml(packet)}</textarea>
          <div style="display:flex; justify-content:flex-end; margin-top:6px;">
            <button id="gchatConsultSetInputBtn" type="button" class="btn btn-sub btn-xs">✍️ チャット欄へセットだけする</button>
          </div>
        `,
        onConfirm: async () => {
          const box = $("gchatConsultPacketInput");
          const finalText = box ? box.value.trim() : packet;
          if (!finalText) return;
          if (typeof window.appendChatBubble === "function") {
            window.appendChatBubble("user", `📨 [本体Gemiへ相談]\n${finalText}`);
          }
          try {
            const res = await sendMessageToGoogleChat(finalText);
            const chatInput = $("chatInput");
            if (chatInput && chatInput.value.trim()) chatInput.value = "";
            if (typeof window.appendChatBubble === "function") {
              window.appendChatBubble(
                "system",
                `✅ Google Chat (${res.spaceId}) 経由で本体Gemiへ相談を送信したよ！`
              );
            }
          } catch (err) {
            if (typeof window.appendChatBubble === "function") {
              window.appendChatBubble("system", `❌ Google Chat相談送信エラー: ${err.message}`);
            }
          }
        }
      });
      setTimeout(() => {
        $("gchatConsultSetInputBtn")?.addEventListener("click", () => {
          const box = $("gchatConsultPacketInput");
          const chatInput = $("chatInput");
          if (box && chatInput) {
            chatInput.value = box.value.trim();
            chatInput.focus();
          }
          document.getElementById("myhomeModalBackdrop")?.classList.remove("open");
        });
      }, 0);
    } else {
      const chatInput = $("chatInput");
      if (chatInput) {
        chatInput.value = packet;
        chatInput.focus();
      }
    }
  }

  window.myhomeGchatBridge = {
    loadConfig: loadGchatConfig,
    saveConfig: saveGchatConfig,
    isAutoSendEnabled,
    setAutoSendEnabled,
    sendMessageToGoogleChat,
    autoMirrorUserChat,
    buildMainGemiConsultPacket,
    openConsultMainGemiModal
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGchatBridge);
  } else {
    initGchatBridge();
  }
})();
