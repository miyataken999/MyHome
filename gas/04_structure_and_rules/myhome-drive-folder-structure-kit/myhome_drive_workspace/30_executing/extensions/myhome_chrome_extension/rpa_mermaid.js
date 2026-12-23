/* ==================== v3.6.7: WebRPA風 RPAモード（練習・記録・保存・復元）＋ Mermaid図から実行 ==================== */
(function () {
  const RPA_STORAGE_KEY = "myhome_ext_rpa_recipes_v1";

  const rpaState = {
    practiceMode: true, // 安全のため初期は練習モードON
    isRecording: false,
    recordingTabId: null,
    isRunning: false,
    stopRequested: false,
    activeStepIndex: -1,
    currentRecipeId: "recipe_demo_7tabs",
    currentRecipeName: "🧪 練習用: タブ移動＆Gemini/Canvas入力",
    steps: [
      {
        id: "st_1",
        type: "open_url",
        label: "Geminiを開く",
        target: "https://gemini.google.com/",
        value: "",
        waitMs: 1200
      },
      {
        id: "st_2",
        type: "fill",
        label: "チャット欄に入力",
        target: "div[contenteditable='true'], textarea",
        value: "今日の進捗を3行でまとめてください。",
        waitMs: 800
      },
      {
        id: "st_3",
        type: "wait",
        label: "目視確認待機",
        target: "",
        value: "1500",
        waitMs: 1500
      }
    ],
    savedRecipes: [],
    mermaidText: "",
    boundRow: null,
    boundRowLabel: ""
  };

  function uid(prefix = "st") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }

  function escHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  let lastRpaStatus = { message: "", ok: true };

  function setRpaStatus(msg, isOk = true) {
    lastRpaStatus = { message: String(msg || ""), ok: Boolean(isOk) };
    const el = document.getElementById("rpaStatusBar");
    if (el) {
      el.textContent = msg;
      el.style.color = isOk ? "#0f766e" : "#b91c1c";
      el.style.background = isOk ? "#f0fdfa" : "#fef2f2";
      el.style.borderColor = isOk ? "#99f6e4" : "#fecaca";
    }
    try {
      window.dispatchEvent(new CustomEvent("myhome:rpa-status", {
        detail: { message: String(msg || ""), ok: Boolean(isOk) }
      }));
    } catch (_) {}
  }

  function loadRpaRecipesFromStorage(cb) {
    chrome.storage.local.get([RPA_STORAGE_KEY], (res) => {
      const list = Array.isArray(res[RPA_STORAGE_KEY]) ? res[RPA_STORAGE_KEY] : [];
      rpaState.savedRecipes = list;
      renderRpaRecipeSelect();
      if (typeof cb === "function") cb(list);
    });
  }

  function persistRpaRecipesToStorage(cb) {
    chrome.storage.local.set({ [RPA_STORAGE_KEY]: rpaState.savedRecipes }, () => {
      renderRpaRecipeSelect();
      if (window.myhomeRpaGenAiStudio && typeof window.myhomeRpaGenAiStudio.renderSavedFlowCards === "function") {
        window.myhomeRpaGenAiStudio.renderSavedFlowCards();
      }
      if (typeof cb === "function") cb();
    });
  }

  function renderRpaRecipeSelect() {
    const sel = document.getElementById("rpaRecipeSelect");
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = `<option value="">-- 保存済みレシピ (${rpaState.savedRecipes.length}件) --</option>`;
    rpaState.savedRecipes.forEach((r) => {
      const opt = document.createElement("option");
      opt.value = r.id;
      opt.textContent = `${r.name} (${(r.steps || []).length}手)`;
      sel.appendChild(opt);
    });
    if (prev && rpaState.savedRecipes.some((r) => r.id === prev)) {
      sel.value = prev;
    }
  }

  function stepIcon(type) {
    switch (type) {
      case "open_url": return "🌐";
      case "fill": return "✍️";
      case "click": return "🖱️";
      case "wait": return "⏱️";
      case "send_n8n": return "🚀";
      case "send_supabase": return "📡";
      case "switch_tab": return "🗂️";
      case "image_ec": return "🖼️";
      case "image_recognize": return "🔍";
      case "image_to_appsheet": return "📱";
      case "ai_prompt": return "🤖";
      case "key_press": return "⌨️";
      case "run_command": return "⚡";
      case "capture_drive": return "📸";
      case "wait_sb_verdict": return "⏳";
      default: return "🔹";
    }
  }

  function stepTypeLabel(type) {
    switch (type) {
      case "open_url": return "タブ開く/切替";
      case "fill": return "入力 (Fill)";
      case "click": return "クリック (Click)";
      case "wait": return "待機 (Wait ms)";
      case "send_n8n": return "n8nへ送信";
      case "send_supabase": return "Supabase送信";
      case "switch_tab": return "拡張タブ切替";
      case "image_ec": return "画像EC加工";
      case "image_recognize": return "AI画像認識";
      case "image_to_appsheet": return "AppSheet転記";
      case "ai_prompt": return "GenAI実行";
      case "key_press": return "キー操作 (Tab/Enter)";
      case "run_command": return "コマンド実行 (/vids等)";
      case "capture_drive": return "画面撮ってDrive保存";
      case "wait_sb_verdict": return "SBでOK/NG判定待ち";
      default: return type;
    }
  }

  function renderRpaStepsList() {
    const wrap = document.getElementById("rpaStepsList");
    const countEl = document.getElementById("rpaStepCountBadge");
    if (countEl) countEl.textContent = `${rpaState.steps.length}ステップ`;
    if (!wrap) return;

    if (rpaState.steps.length === 0) {
      wrap.innerHTML = `<div style="font-size:11px; color:var(--muted); text-align:center; padding:14px;">ステップがありません。「⏺️ 操作を記録」または「➕ 追加」から作ってね。</div>`;
      return;
    }

    wrap.innerHTML = "";
    rpaState.steps.forEach((st, idx) => {
      const card = document.createElement("div");
      card.className = "rpa-step-card" + (idx === rpaState.activeStepIndex ? " active-step" : "");

      const head = document.createElement("div");
      head.className = "rpa-step-head";
      head.innerHTML = `
        <span class="rpa-step-num">#${idx + 1} ${stepIcon(st.type)} ${escHtml(stepTypeLabel(st.type))}</span>
        <div class="rpa-step-btns">
          <button type="button" class="btn btn-sub btn-xs" data-act="practice" title="この1歩を練習（要素ハイライトのみ）">🧪</button>
          <button type="button" class="btn btn-teal btn-xs" data-act="run" title="この1歩だけ実行">▶</button>
          <button type="button" class="btn btn-sub btn-xs" data-act="up" title="上へ">▲</button>
          <button type="button" class="btn btn-sub btn-xs" data-act="down" title="下へ">▼</button>
          <button type="button" class="btn btn-sub btn-xs" data-act="del" title="削除">✕</button>
        </div>
      `;
      card.appendChild(head);

      const fields = document.createElement("div");
      fields.className = "rpa-step-fields";
      fields.innerHTML = `
        <div style="display:flex; gap:4px;">
          <select class="rpa-inp-type" style="width:125px; font-size:10.5px;">
            <option value="open_url" ${st.type === "open_url" ? "selected" : ""}>🌐 タブ開く/切替</option>
            <option value="fill" ${st.type === "fill" ? "selected" : ""}>✍️ 入力 (Fill)</option>
            <option value="click" ${st.type === "click" ? "selected" : ""}>🖱️ クリック</option>
            <option value="wait" ${st.type === "wait" ? "selected" : ""}>⏱️ 待機 (ms)</option>
            <option value="send_n8n" ${st.type === "send_n8n" ? "selected" : ""}>🚀 n8n送信</option>
            <option value="send_supabase" ${st.type === "send_supabase" ? "selected" : ""}>📡 SB送信</option>
            <option value="switch_tab" ${st.type === "switch_tab" ? "selected" : ""}>🗂️ 拡張タブ切替</option>
            <option value="image_ec" ${st.type === "image_ec" ? "selected" : ""}>🖼️ 画像EC加工</option>
            <option value="image_recognize" ${st.type === "image_recognize" ? "selected" : ""}>🔍 AI画像認識</option>
            <option value="image_to_appsheet" ${st.type === "image_to_appsheet" ? "selected" : ""}>📱 AppSheet転記</option>
            <option value="ai_prompt" ${st.type === "ai_prompt" ? "selected" : ""}>🤖 GenAI実行</option>
            <option value="key_press" ${st.type === "key_press" ? "selected" : ""}>⌨️ キー操作 (Tab/Enter)</option>
            <option value="run_command" ${st.type === "run_command" ? "selected" : ""}>⚡ コマンド実行</option>
            <option value="capture_drive" ${st.type === "capture_drive" ? "selected" : ""}>📸 画面撮ってDrive保存</option>
            <option value="wait_sb_verdict" ${st.type === "wait_sb_verdict" ? "selected" : ""}>⏳ SBでOK/NG判定待ち</option>
          </select>
          <input type="text" class="rpa-inp-label" value="${escHtml(st.label || "")}" placeholder="ステップ名 (例: 検索欄に入力)" style="flex:1; font-size:10.5px;" />
        </div>
        <div style="display:flex; gap:4px; align-items:center;">
          <input type="text" class="rpa-inp-target" value="${escHtml(st.target || "")}" placeholder="${st.type === "open_url" ? "URL (例: https://gemini.google.com/)" : (st.type === "send_n8n" ? "Webhook URL (例: POST https://.../webhook/xxx)" : (st.type === "key_press" ? "対象セレクター（空欄なら今のフォーカス要素）" : (st.type === "run_command" ? "種別（空欄で自動判定 / mcp）" : "対象セレクター / 項目名 / テーブル名")))}" style="flex:1; font-size:10.5px;" />
          <button type="button" class="btn btn-sub btn-xs" data-act="pick-selector" title="🎯 画面上の要素をクリックしてこのステップのセレクターを取得">🎯 画面取得</button>
        </div>
        <div style="display:flex; gap:4px; align-items:center;">
          <input type="text" class="rpa-inp-value" value="${escHtml(st.value || "")}" placeholder="${st.type === "wait" ? "待機ミリ秒 (例: 1500)" : (st.type === "send_n8n" ? "送信JSON または メッセージ" : (st.type === "key_press" ? "キー列 (例: Tab, Tab, Enter / Shift+Enter / \"文字\")" : (st.type === "run_command" ? "コマンド (例: /vids 台本... / /mcp書出 / mcp:tab_get_current)" : "入力値 / 送信メッセージ")))}" style="flex:1; font-size:10.5px;" />
          <button type="button" class="btn btn-sub btn-xs" data-act="rebind-data" title="🗄️ 登録したテーブル・仕事データから値や {{列名}} を再設定">🗄️ データ再設定</button>
        </div>
      `;
      card.appendChild(fields);

      const selectThisStep = () => {
        if (rpaState.activeStepIndex === idx) return;
        rpaState.activeStepIndex = idx;
        wrap.querySelectorAll(".rpa-step-card").forEach((c, cIdx) => {
          c.classList.toggle("active-step", cIdx === idx);
        });
        renderMermaidInteractiveSvg();
      };
      card.addEventListener("click", (e) => {
        if (e.target && e.target.closest("button, select")) return;
        selectThisStep();
      });

      // Bind field changes
      fields.querySelector(".rpa-inp-type").addEventListener("change", (e) => {
        rpaState.activeStepIndex = idx;
        st.type = e.target.value;
        renderRpaStepsList();
        syncMermaidFromSteps(false);
      });
      fields.querySelector(".rpa-inp-label").addEventListener("focus", selectThisStep);
      fields.querySelector(".rpa-inp-label").addEventListener("input", (e) => {
        st.label = e.target.value;
        syncMermaidFromSteps(false);
      });
      fields.querySelector(".rpa-inp-target").addEventListener("focus", selectThisStep);
      fields.querySelector(".rpa-inp-target").addEventListener("input", (e) => {
        st.target = e.target.value;
        syncMermaidFromSteps(false);
      });
      fields.querySelector(".rpa-inp-value").addEventListener("focus", selectThisStep);
      fields.querySelector(".rpa-inp-value").addEventListener("input", (e) => {
        st.value = e.target.value;
        syncMermaidFromSteps(false);
      });
      fields.querySelector('[data-act="pick-selector"]')?.addEventListener("click", (e) => {
        e.stopPropagation();
        rpaState.activeStepIndex = idx;
        pickSelectorFromActiveTab(idx).catch((err) => setRpaStatus(`❌ セレクター取得エラー: ${err.message}`, false));
      });
      fields.querySelector('[data-act="rebind-data"]')?.addEventListener("click", (e) => {
        e.stopPropagation();
        rpaState.activeStepIndex = idx;
        openDataRebindModal(idx);
      });

      // Bind action buttons
      head.querySelector('[data-act="practice"]').addEventListener("click", () => executeSingleRpaStep(idx, true));
      head.querySelector('[data-act="run"]').addEventListener("click", () => executeSingleRpaStep(idx, false));
      head.querySelector('[data-act="up"]').addEventListener("click", () => {
        if (idx > 0) {
          const tmp = rpaState.steps[idx - 1];
          rpaState.steps[idx - 1] = rpaState.steps[idx];
          rpaState.steps[idx] = tmp;
          renderRpaStepsList();
          syncMermaidFromSteps(false);
        }
      });
      head.querySelector('[data-act="down"]').addEventListener("click", () => {
        if (idx < rpaState.steps.length - 1) {
          const tmp = rpaState.steps[idx + 1];
          rpaState.steps[idx + 1] = rpaState.steps[idx];
          rpaState.steps[idx] = tmp;
          renderRpaStepsList();
          syncMermaidFromSteps(false);
        }
      });
      head.querySelector('[data-act="del"]').addEventListener("click", () => {
        rpaState.steps.splice(idx, 1);
        renderRpaStepsList();
        syncMermaidFromSteps(false);
      });

      wrap.appendChild(card);
    });
  }

  /* ==================== 練習モード & 単一ステップ実行エンジン ==================== */
  async function getActiveNormalTabSafe() {
    if (typeof getActiveNormalTab === "function") {
      return await getActiveNormalTab();
    }
    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return tabs.find((t) => t.url && !t.url.startsWith("chrome-extension://")) || tabs[0] || null;
  }

  function isOwnTestAppUrl(url) {
    const testUrl = chrome.runtime.getURL("test_business_app.html");
    return Boolean(url && url.startsWith(testUrl));
  }

  function sendStepToTestAppTab(tabId, payload) {
    return new Promise((resolve) => {
      try {
        chrome.tabs.sendMessage(tabId, { type: "MYHOME_TEST_APP_RPA_STEP", ...payload }, (resp) => {
          if (chrome.runtime.lastError) {
            resolve({ ok: false, found: false, reason: chrome.runtime.lastError.message });
            return;
          }
          resolve(resp || { ok: false, found: false });
        });
      } catch (e) {
        resolve({ ok: false, found: false, reason: e.message });
      }
    });
  }

  function highlightStepInTab(tabId, selector, hintText, isPractice) {
    return chrome.scripting.executeScript({
      target: { tabId },
      args: [selector, hintText, isPractice],
      func: (sel, hint, practice) => {
        const prev = document.getElementById("__myhome_rpa_highlight_box");
        if (prev) prev.remove();
        const prevTip = document.getElementById("__myhome_rpa_tooltip");
        if (prevTip) prevTip.remove();

        let targetEl = null;
        if (sel) {
          try {
            targetEl = document.querySelector(sel);
          } catch (_) {}
          if (!targetEl) {
            const q = sel.toLowerCase();
            const candidates = Array.from(document.querySelectorAll("input, textarea, select, button, a, [contenteditable='true'], [role='textbox'], [role='button']"));
            targetEl = candidates.find((el) => {
              const txt = (el.innerText || el.value || el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.name || el.id || "").toLowerCase();
              return txt && txt.includes(q);
            }) || null;
          }
        }

        if (!targetEl) {
          return { found: false };
        }

        targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
        const rect = targetEl.getBoundingClientRect();
        const box = document.createElement("div");
        box.id = "__myhome_rpa_highlight_box";
        box.style.cssText = `
          position: fixed;
          left: ${Math.max(2, rect.left - 3)}px;
          top: ${Math.max(2, rect.top - 3)}px;
          width: ${Math.max(24, rect.width + 6)}px;
          height: ${Math.max(20, rect.height + 6)}px;
          border: 3px ${practice ? "dashed #f97316" : "solid #0d9488"};
          background: ${practice ? "rgba(249,115,22,0.12)" : "rgba(13,148,136,0.12)"};
          border-radius: 6px;
          z-index: 2147483646;
          pointer-events: none;
          box-shadow: 0 0 0 2px rgba(255,255,255,0.8);
        `;
        document.body.appendChild(box);

        const tip = document.createElement("div");
        tip.id = "__myhome_rpa_tooltip";
        tip.textContent = hint;
        tip.style.cssText = `
          position: fixed;
          left: ${Math.max(8, Math.min(window.innerWidth - 260, rect.left))}px;
          top: ${Math.max(8, rect.top - 32)}px;
          background: ${practice ? "#c2410c" : "#0f766e"};
          color: #fff;
          font-size: 11px;
          font-weight: 700;
          padding: 4px 8px;
          border-radius: 6px;
          z-index: 2147483647;
          pointer-events: none;
          box-shadow: 0 4px 10px rgba(0,0,0,0.25);
        `;
        document.body.appendChild(tip);
        setTimeout(() => {
          box.remove();
          tip.remove();
        }, practice ? 3200 : 1800);

        return { found: true, tag: targetEl.tagName };
      }
    });
  }


  function resolveRowValue(rowObj, keyName) {
    if (!rowObj || typeof rowObj !== "object") return undefined;
    if (Object.prototype.hasOwnProperty.call(rowObj, keyName)) return rowObj[keyName];
    const trimmed = String(keyName || "").trim();
    if (Object.prototype.hasOwnProperty.call(rowObj, trimmed)) return rowObj[trimmed];
    const low = trimmed.toLowerCase();
    for (const k of Object.keys(rowObj)) {
      if (k !== "__rowIdx" && k.toLowerCase() === low) return rowObj[k];
    }
    return undefined;
  }

  function applyRowTemplate(str, rowObj) {
    const src = String(str ?? "");
    if (!rowObj || typeof rowObj !== "object" || !src.includes("{{")) return src;
    return src.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (match, key) => {
      const val = resolveRowValue(rowObj, key);
      if (val === undefined || val === null) return "";
      return typeof val === "object" ? JSON.stringify(val) : String(val);
    });
  }

  function applyRowToStep(st, rowObj) {
    if (!st || !rowObj) return st;
    return {
      ...st,
      label: applyRowTemplate(st.label || "", rowObj),
      target: applyRowTemplate(st.target || "", rowObj),
      value: applyRowTemplate(st.value || "", rowObj)
    };
  }

  function renderBoundRowBanner() {
    const statusEl = document.getElementById("rpaStatusBar");
    if (!statusEl || !statusEl.parentNode) return;
    let banner = document.getElementById("rpaBoundRowBanner");
    if (!rpaState.boundRow) {
      if (banner) banner.remove();
      return;
    }
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "rpaBoundRowBanner";
      banner.style.cssText = "margin:4px 0 6px; padding:6px 8px; border-radius:8px; border:1px solid #99f6e4; background:#f0fdfa; font-size:11px; color:#0f766e; display:flex; align-items:center; justify-content:space-between; gap:6px; flex-wrap:wrap;";
      statusEl.parentNode.insertBefore(banner, statusEl.nextSibling);
    }
    const keys = Object.keys(rpaState.boundRow).filter((k) => k !== "__rowIdx").slice(0, 8);
    const keyTags = keys.map((k) => `<code>{{${escHtml(k)}}}</code>`).join(" ");
    banner.innerHTML = `<div style="min-width:0; flex:1;">🧩 <strong>差込データ適用中:</strong> ${escHtml(rpaState.boundRowLabel || "選択行")} <span style="color:#475569;">(${keyTags}${Object.keys(rpaState.boundRow).length > 8 ? " …" : ""})</span></div><button type="button" id="rpaClearBoundRowBtn" class="btn btn-sub btn-xs">✕ 解除</button>`;
    banner.querySelector("#rpaClearBoundRowBtn")?.addEventListener("click", () => {
      rpaState.boundRow = null;
      rpaState.boundRowLabel = "";
      renderBoundRowBanner();
      setRpaStatus("🧹 差込データを解除したよ", true);
    });
  }

  async function executeSingleRpaStep(idx, forcePractice = null) {
    const rawSt = rpaState.steps[idx];
    if (!rawSt) return false;
    const st = rpaState.boundRow ? applyRowToStep(rawSt, rpaState.boundRow) : rawSt;

    const practice = forcePractice !== null ? forcePractice : rpaState.practiceMode;
    rpaState.activeStepIndex = idx;
    renderRpaStepsList();
    renderMermaidInteractiveSvg();

    const stepDesc = `#${idx + 1} ${stepIcon(st.type)} ${st.label || stepTypeLabel(st.type)}`;

    try {
      if (st.type === "open_url") {
        const url = String(st.target || "").trim();
        if (!url) {
          setRpaStatus(`⚠️ ${stepDesc}: URLが空です`, false);
          return false;
        }
        if (practice) {
          const allTabs = await chrome.tabs.query({});
          const match = allTabs.find((t) => t.url && t.url.includes(url.replace(/^https?:\/\//, "").split("/")[0]));
          setRpaStatus(`🧪 [練習] ${stepDesc} → ${match ? "既存タブへ切替予定" : "新規タブで開く予定"} (${url})`, true);
          return true;
        }
        const allTabs = await chrome.tabs.query({});
        const normalized = url.replace(/^https?:\/\//, "").replace(/\/$/, "");
        const existing = allTabs.find((t) => t.url && t.url.includes(normalized));
        if (existing) {
          await chrome.tabs.update(existing.id, { active: true });
          await chrome.windows.update(existing.windowId, { focused: true });
          setRpaStatus(`🌐 既存タブへ切り替え完了: ${existing.title || url}`, true);
        } else {
          await chrome.tabs.create({ url, active: true });
          setRpaStatus(`🌐 新しいタブを開いたよ: ${url}`, true);
        }
        return true;
      }

      if (st.type === "wait") {
        const ms = Math.min(15000, Math.max(100, parseInt(st.value || st.waitMs || "1000", 10) || 1000));
        if (practice) {
          setRpaStatus(`🧪 [練習] ${stepDesc} → ${ms}ms 待機予定`, true);
          return true;
        }
        setRpaStatus(`⏱️ ${ms}ms 待機中...`, true);
        await new Promise((r) => setTimeout(r, ms));
        setRpaStatus(`✅ ${stepDesc} 完了`, true);
        return true;
      }

      if (st.type === "send_n8n") {
        const rawTarget = String(st.target || "").trim();
        const urlMatch = rawTarget.match(/^(?:(GET|POST|PUT|PATCH|DELETE|HEAD)\s+)?(https?:\/\/\S+)$/i);
        if (urlMatch) {
          const httpMethod = (urlMatch[1] || "POST").toUpperCase();
          let targetUrl = urlMatch[2];
          if (practice) {
            setRpaStatus(`🧪 [練習] ${stepDesc} → [${httpMethod}] ${targetUrl} へ送信予定`, true);
            return true;
          }
          let payloadObj;
          const rawVal = String(st.value || "").trim();
          if (rawVal) {
            try {
              const parsed = JSON.parse(rawVal);
              payloadObj = parsed && typeof parsed === "object" ? parsed : { value: parsed };
            } catch (_) {
              payloadObj = { source: "myhome_rpa", step: st.label, message: rawVal };
            }
          } else {
            payloadObj = { source: "myhome_rpa", step: st.label, timestamp: new Date().toISOString() };
          }
          const fetchOpts = { method: httpMethod, headers: { "Accept": "application/json" } };
          if (httpMethod === "GET" || httpMethod === "HEAD" || httpMethod === "DELETE") {
            const params = new URLSearchParams();
            for (const [k, v] of Object.entries(payloadObj)) {
              params.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
            }
            const qs = params.toString();
            if (qs) targetUrl += (targetUrl.includes("?") ? "&" : "?") + qs;
          } else {
            fetchOpts.headers["Content-Type"] = "application/json";
            fetchOpts.body = JSON.stringify(payloadObj);
          }
          const res = await fetch(targetUrl, fetchOpts);
          const respText = await res.text().catch(() => "");
          const respBox = document.getElementById("n8nResponseBox");
          if (respBox) {
            let formatted = respText;
            try { formatted = JSON.stringify(JSON.parse(respText), null, 2); } catch (_) {}
            respBox.textContent = `HTTP ${res.status} ${res.statusText} (RPA実行)\nURL: ${targetUrl}\n\n${formatted}`;
          }
          if (!res.ok) {
            setRpaStatus(`⚠️ ${stepDesc} 応答エラー: HTTP ${res.status}`, false);
            return false;
          }
          setRpaStatus(`🚀 ${stepDesc} [${httpMethod}] 送信完了 (HTTP ${res.status})`, true);
          return true;
        }

        if (practice) {
          setRpaStatus(`🧪 [練習] ${stepDesc} → n8n Webhookへ送信予定: "${(st.value || st.label || "").slice(0, 40)}"`, true);
          return true;
        }
        if (typeof sendPayloadToN8n === "function") {
          await sendPayloadToN8n({
            source: "myhome_rpa",
            step: st.label,
            message: st.value || st.target || ""
          });
          setRpaStatus(`🚀 ${stepDesc} 送信完了`, true);
          return true;
        }
        setRpaStatus("⚠️ n8n送信関数が見つかりません", false);
        return false;
      }

      if (st.type === "send_supabase") {
        const tbl = st.target || "chat_history";
        const msg = st.value || st.label || "RPAステップ通知";
        if (practice) {
          setRpaStatus(`🧪 [練習] ${stepDesc} → Supabase [${tbl}] へ "${msg.slice(0, 35)}" を投入予定`, true);
          return true;
        }
        if (typeof sendMessageToSupabaseTable === "function") {
          await sendMessageToSupabaseTable(tbl, msg);
          setRpaStatus(`📡 ${stepDesc} [${tbl}] へ送信完了`, true);
          return true;
        }
        setRpaStatus("⚠️ Supabase送信関数が見つかりません", false);
        return false;
      }

      if (st.type === "switch_tab") {
        const tabName = String(st.target || "chat").trim();
        if (practice) {
          setRpaStatus(`🧪 [練習] ${stepDesc} → 拡張タブ「${tabName}」へ切替予定`, true);
          return true;
        }
        if (typeof window.switchTab === "function") window.switchTab(tabName);
        else document.querySelector(`.tab-btn[data-tab="${tabName}"]`)?.click();
        setRpaStatus(`🗂️ ${stepDesc} → 「${tabName}」タブへ切り替えたよ`, true);
        return true;
      }

      if (st.type === "image_ec") {
        const rawSpec = String(st.target || "1000,1000,contain").trim();
        const parts = rawSpec.split(/[,x×]/).map((s) => s.trim()).filter(Boolean);
        const w = Math.max(16, parseInt(parts[0] || "1000", 10) || 1000);
        const h = Math.max(16, parseInt(parts[1] || String(w), 10) || w);
        const mode = parts[2] || "contain";
        if (practice) {
          setRpaStatus(`🧪 [練習] ${stepDesc} → 画像タブの画像を ${w}×${h} (${mode}) に加工予定`, true);
          return true;
        }
        if (!window.myhomeImageStudio || !window.myhomeImageStudio.hasImage()) {
          setRpaStatus("⚠️ 先に「🖼️ 画像」タブで画像を読み込んでね！", false);
          return false;
        }
        window.myhomeImageStudio.resizeWorkingCanvas(w, h, mode);
        setRpaStatus(`🖼️ ${stepDesc} (${w}×${h}) 完了！`, true);
        return true;
      }

      if (st.type === "image_recognize") {
        const provider = String(st.target || "gemini").toLowerCase().includes("hf") ? "hf" : "gemini";
        if (practice) {
          setRpaStatus(`🧪 [練習] ${stepDesc} → ${provider === "hf" ? "HF Gemma4" : "Gemini"} で画像認識予定`, true);
          return true;
        }
        if (!window.myhomeImageStudio || !window.myhomeImageStudio.hasImage()) {
          setRpaStatus("⚠️ 先に「🖼️ 画像」タブで画像を読み込んでね！", false);
          return false;
        }
        const promptEl = document.getElementById("imgRecognizePrompt");
        if (promptEl && st.value) promptEl.value = st.value;
        await window.myhomeImageStudio.runImageRecognition(provider);
        setRpaStatus(`🔍 ${stepDesc} 完了！`, true);
        return true;
      }

      if (st.type === "image_to_appsheet") {
        if (practice) {
          setRpaStatus(`🧪 [練習] ${stepDesc} → 認識結果をAppSheet追加フォームへ転記予定`, true);
          return true;
        }
        if (!window.myhomeImageStudio || typeof window.myhomeImageStudio.sendRecognizedDataToAppSheet !== "function") {
          setRpaStatus("⚠️ 画像スタジオプラグインが見つかりません", false);
          return false;
        }
        window.myhomeImageStudio.sendRecognizedDataToAppSheet();
        setRpaStatus(`📱 ${stepDesc} AppSheetへ転記したよ！`, true);
        return true;
      }

      if (st.type === "ai_prompt") {
        const promptText = String(st.value || st.label || "").trim();
        if (!promptText) {
          setRpaStatus("⚠️ GenAIへの指示文が空です", false);
          return false;
        }
        if (practice) {
          setRpaStatus(`🧪 [練習] ${stepDesc} → GenAIへ「${promptText.slice(0, 32)}」を送信予定`, true);
          return true;
        }
        if (!window.myhomePanelApi || !window.myhomePanelApi.isAiConfigured()) {
          setRpaStatus("⚠️ 先に「⚙️ 設定」で Gemini API Key またはローカルLLMを設定してね", false);
          return false;
        }
        let pageCtx = "";
        try {
          if (typeof window.myhomePanelApi.captureCurrentTabText === "function") {
            const cap = await window.myhomePanelApi.captureCurrentTabText();
            if (cap && cap.text) pageCtx = `\n\n【参考: 現在タブ内容抜粋】\n${String(cap.text).slice(0, 1500)}`;
          }
        } catch (_) {}
        setRpaStatus(`🤖 ${stepDesc} GenAI推論中...`, true);
        const reply = await window.myhomePanelApi.generateRpaFieldText(promptText + pageCtx);
        if (window.myhomeRpaGenAiStudio?.setGenAiLog) {
          window.myhomeRpaGenAiStudio.setGenAiLog(reply);
        }
        if (typeof window.myhomePanelApi.appendChatBubble === "function") {
          window.myhomePanelApi.appendChatBubble("assistant", `🤖 [RPA GenAI実行: ${st.label || "結果"}]\n${reply}`);
        }
        setRpaStatus(`🤖 ${stepDesc} 完了！ログとチャットに反映したよ`, true);
        return true;
      }

      if (st.type === "key_press") {
        const keySeqRaw = String(st.value || st.target || "").trim();
        if (!keySeqRaw) {
          setRpaStatus(`⚠️ ${stepDesc}: キー操作が空です（例: Tab, Tab, Enter / Shift+Enter）`, false);
          return false;
        }
        const tab = await getActiveNormalTabSafe();
        if (!tab || !tab.id || /^(chrome|edge|about):/i.test(tab.url || "")) {
          setRpaStatus("⚠️ 操作できる通常のWebページタブを開いてね", false);
          return false;
        }
        if (practice) {
          setRpaStatus(`🧪 [練習] ${stepDesc} → キー送信予定: ${keySeqRaw}`, true);
          return true;
        }
        const execRes = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          args: [String(st.target || "").trim(), keySeqRaw],
          func: async (selectorHint, seqStr) => {
            const wait = (ms) => new Promise((r) => setTimeout(r, ms));
            const tokenize = (s) => {
              const out = [];
              const re = /"([^"]*)"|'([^']*)'|([^\s,>→]+)/g;
              let m;
              while ((m = re.exec(s)) !== null) {
                if (m[1] !== undefined) out.push({ kind: "text", val: m[1] });
                else if (m[2] !== undefined) out.push({ kind: "text", val: m[2] });
                else if (m[3]) {
                  if (/^text:/i.test(m[3])) out.push({ kind: "text", val: m[3].slice(5) });
                  else out.push({ kind: "key", val: m[3] });
                }
              }
              return out;
            };
            const isVisibleFocusable = (el) => {
              if (!el || el.disabled) return false;
              if (el.tabIndex < 0 && !/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(el.tagName) && !el.isContentEditable) return false;
              const style = window.getComputedStyle(el);
              if (style.display === "none" || style.visibility === "hidden") return false;
              const r = el.getBoundingClientRect();
              return r.width > 0 && r.height > 0;
            };
            const getFocusables = () => {
              const all = Array.from(document.querySelectorAll(
                'a[href], button, input:not([type="hidden"]), select, textarea, [contenteditable="true"], [tabindex]:not([tabindex="-1"]), [role="button"], [role="textbox"]'
              ));
              return all.filter(isVisibleFocusable);
            };
            if (selectorHint) {
              try {
                const targetEl = document.querySelector(selectorHint);
                if (targetEl && typeof targetEl.focus === "function") targetEl.focus();
              } catch (_) {}
            }
            const tokens = tokenize(seqStr);
            const log = [];
            for (const tk of tokens) {
              let active = document.activeElement || document.body;
              if (tk.kind === "text") {
                if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) {
                  const proto = active.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
                  const desc = Object.getOwnPropertyDescriptor(proto, "value");
                  const nextVal = (active.value || "") + tk.val;
                  if (desc && desc.set) desc.set.call(active, nextVal);
                  else active.value = nextVal;
                  active.dispatchEvent(new Event("input", { bubbles: true }));
                  active.dispatchEvent(new Event("change", { bubbles: true }));
                } else if (active && (active.isContentEditable || active.getAttribute("contenteditable") === "true" || active.getAttribute("role") === "textbox")) {
                  try {
                    const ok = document.execCommand("insertText", false, tk.val);
                    if (!ok) active.textContent = (active.textContent || "") + tk.val;
                  } catch (_) {
                    active.textContent = (active.textContent || "") + tk.val;
                  }
                  active.dispatchEvent(new Event("input", { bubbles: true }));
                }
                log.push(`text(${tk.val.slice(0, 12)})`);
                await wait(120);
                continue;
              }
              const rawKey = tk.val;
              const lower = rawKey.toLowerCase();
              const shiftKey = /shift\+/.test(lower);
              const ctrlKey = /ctrl\+|control\+/.test(lower);
              const altKey = /alt\+/.test(lower);
              const metaKey = /meta\+|cmd\+/.test(lower);
              const base = lower.replace(/(shift|ctrl|control|alt|meta|cmd)\+/g, "");
              const keyMap = {
                tab: { key: "Tab", code: "Tab", keyCode: 9 },
                enter: { key: "Enter", code: "Enter", keyCode: 13 },
                return: { key: "Enter", code: "Enter", keyCode: 13 },
                esc: { key: "Escape", code: "Escape", keyCode: 27 },
                escape: { key: "Escape", code: "Escape", keyCode: 27 },
                space: { key: " ", code: "Space", keyCode: 32 },
                backspace: { key: "Backspace", code: "Backspace", keyCode: 8 },
                up: { key: "ArrowUp", code: "ArrowUp", keyCode: 38 },
                arrowup: { key: "ArrowUp", code: "ArrowUp", keyCode: 38 },
                down: { key: "ArrowDown", code: "ArrowDown", keyCode: 40 },
                arrowdown: { key: "ArrowDown", code: "ArrowDown", keyCode: 40 },
                left: { key: "ArrowLeft", code: "ArrowLeft", keyCode: 37 },
                arrowleft: { key: "ArrowLeft", code: "ArrowLeft", keyCode: 37 },
                right: { key: "ArrowRight", code: "ArrowRight", keyCode: 39 },
                arrowright: { key: "ArrowRight", code: "ArrowRight", keyCode: 39 },
                a: { key: "a", code: "KeyA", keyCode: 65 }
              };
              const spec = keyMap[base] || { key: rawKey, code: rawKey, keyCode: 0 };
              const evInit = {
                key: spec.key,
                code: spec.code,
                keyCode: spec.keyCode,
                which: spec.keyCode,
                shiftKey,
                ctrlKey,
                altKey,
                metaKey,
                bubbles: true,
                cancelable: true
              };
              active.dispatchEvent(new KeyboardEvent("keydown", evInit));
              if (base === "tab") {
                const list = getFocusables();
                if (list.length > 0) {
                  const curIdx = list.indexOf(active);
                  const nextIdx = shiftKey
                    ? (curIdx <= 0 ? list.length - 1 : curIdx - 1)
                    : (curIdx < 0 || curIdx >= list.length - 1 ? 0 : curIdx + 1);
                  const nextEl = list[nextIdx];
                  if (nextEl && typeof nextEl.focus === "function") {
                    nextEl.focus();
                    nextEl.scrollIntoView({ behavior: "smooth", block: "center" });
                  }
                }
              } else if ((base === "enter" || base === "return") && shiftKey) {
                if (active && (active.isContentEditable || active.getAttribute("contenteditable") === "true")) {
                  try { document.execCommand("insertLineBreak", false, null); } catch (_) {}
                } else if (active && active.tagName === "TEXTAREA") {
                  const start = active.selectionStart ?? active.value.length;
                  const end = active.selectionEnd ?? active.value.length;
                  active.value = active.value.slice(0, start) + "\n" + active.value.slice(end);
                  active.dispatchEvent(new Event("input", { bubbles: true }));
                }
              } else if (base === "enter" || base === "return") {
                if (active && /^(BUTTON|A)$/.test(active.tagName)) {
                  active.click();
                } else if (active && active.getAttribute && active.getAttribute("role") === "button") {
                  active.click();
                } else if (active && active.tagName === "INPUT" && /^(submit|button|checkbox|radio)$/i.test(active.type || "")) {
                  active.click();
                }
              } else if (base === "a" && (ctrlKey || metaKey)) {
                if (active && typeof active.select === "function") active.select();
                else try { document.execCommand("selectAll", false, null); } catch (_) {}
              }
              active.dispatchEvent(new KeyboardEvent("keypress", evInit));
              active.dispatchEvent(new KeyboardEvent("keyup", evInit));
              log.push(rawKey);
              await wait(140);
            }
            return { ok: true, executed: log, activeTag: document.activeElement?.tagName || "" };
          }
        });
        const r = execRes && execRes[0] && execRes[0].result;
        if (r && r.ok) {
          setRpaStatus(`⌨️ ${stepDesc} 完了 (${r.executed.join(" → ")})`, true);
          return true;
        }
        setRpaStatus(`⚠️ ${stepDesc} キー送信に失敗しました`, false);
        return false;
      }

      if (st.type === "capture_drive") {
        if (practice) {
          setRpaStatus(`🧪 [練習] ${stepDesc} → 画面キャプチャしてDrive保存予定`, true);
          return true;
        }
        if (!window.myhomePanelApi || typeof window.myhomePanelApi.captureAndSaveToDrive !== "function") {
          setRpaStatus("⚠️ Drive自動保存APIが未初期化です", false);
          return false;
        }
        setRpaStatus(`📸 ${stepDesc} 画面キャプチャ＆Drive保存中...`, true);
        const cap = await window.myhomePanelApi.captureAndSaveToDrive(st.value || st.label || "rpa_step", st.target || "");
        setRpaStatus(`📸 ${stepDesc} Drive保存完了: ${cap.name}`, true);
        return true;
      }

      if (st.type === "wait_sb_verdict") {
        if (practice) {
          setRpaStatus(`🧪 [練習] ${stepDesc} → Supabase OK/NG判定待ち予定`, true);
          return true;
        }
        if (!window.myhomePanelApi || typeof window.myhomePanelApi.waitForSupabaseWorkflowVerdict !== "function") {
          setRpaStatus("⚠️ Supabase判定待ちAPIが未初期化です", false);
          return false;
        }
        const timeoutMs = Math.min(180000, Math.max(5000, parseInt(st.value || "45000", 10) || 45000));
        setRpaStatus(`⏳ ${stepDesc} Supabase OK/NG判定待ち...`, true);
        const v = await window.myhomePanelApi.waitForSupabaseWorkflowVerdict({ timeoutMs });
        if (v.ok) {
          setRpaStatus(`✅ ${stepDesc} Workflow判定 OK！`, true);
          return true;
        }
        setRpaStatus(`⚠️ ${stepDesc} Workflow判定 ${v.verdict}: ${v.reason}`, false);
        return false;
      }

      if (st.type === "run_command") {
        const cmdText = String(st.value || st.label || "").trim();
        if (!cmdText) {
          setRpaStatus(`⚠️ ${stepDesc}: コマンドが空です（例: /vids 台本 / /mcp書出 / mcp:tab_get_current）`, false);
          return false;
        }
        if (practice) {
          setRpaStatus(`🧪 [練習] ${stepDesc} → コマンド実行予定: ${cmdText.slice(0, 48)}`, true);
          return true;
        }
        if (/^mcp[:：]/i.test(cmdText) || String(st.target || "").trim().toLowerCase() === "mcp") {
          const body = cmdText.replace(/^mcp[:：]\s*/i, "").trim();
          const spIdx = body.search(/\s/);
          const toolName = spIdx > 0 ? body.slice(0, spIdx).trim() : body;
          const argStr = spIdx > 0 ? body.slice(spIdx + 1).trim() : "{}";
          let argsObj = {};
          try { argsObj = argStr ? JSON.parse(argStr) : {}; } catch (_) { argsObj = { raw: argStr }; }
          if (!window.myhomeMcp || typeof window.myhomeMcp.callTool !== "function") {
            setRpaStatus("⚠️ MCP プラグインが読み込まれていません", false);
            return false;
          }
          const mcpRes = await window.myhomeMcp.callTool(toolName, argsObj);
          setRpaStatus(`⚡ ${stepDesc} MCP(${toolName}) 実行完了`, !mcpRes?.isError);
          return !mcpRes?.isError;
        }
        if (!window.myhomePanelApi || typeof window.myhomePanelApi.executeCommand !== "function") {
          setRpaStatus("⚠️ パネルコマンドAPIが未初期化です", false);
          return false;
        }
        setRpaStatus(`⚡ ${stepDesc} 実行中: ${cmdText.slice(0, 36)}`, true);
        await window.myhomePanelApi.executeCommand(cmdText);
        setRpaStatus(`⚡ ${stepDesc} コマンド完了！`, true);
        return true;
      }

      // DOM操作系 (fill / click)
      const tab = await getActiveNormalTabSafe();
      const onTestApp = Boolean(tab && isOwnTestAppUrl(tab.url));
      if (!tab || !tab.id || (!onTestApp && /^(chrome|edge|about):/i.test(tab.url || ""))) {
        setRpaStatus("⚠️ 操作できる通常のWebページ、またはテスト用業務HTMLタブを開いてね", false);
        return false;
      }

      if (onTestApp) {
        const res = await sendStepToTestAppTab(tab.id, {
          actionType: st.type,
          target: st.target,
          value: st.value || "",
          practice,
          hintText: practice
            ? `🧪 練習 #${idx + 1}: ${st.type === "fill" ? `「${String(st.value || "").slice(0, 20)}」を入力` : "ここをクリック"}`
            : `✅ 実行 #${idx + 1}`
        });
        if (res && res.ok) {
          setRpaStatus(
            practice
              ? `🧪 [練習・テスト画面] #${idx + 1} 要素 "${st.target}" をハイライト確認したよ！`
              : `✅ [テスト画面] ${stepDesc} 実行完了！`,
            true
          );
          return true;
        }
        setRpaStatus(`⚠️ [テスト画面] #${idx + 1} 失敗: ${res?.reason || "要素未検出"}`, false);
        return false;
      }

      if (practice) {
        const res = await highlightStepInTab(
          tab.id,
          st.target,
          `🧪 練習 #${idx + 1}: ${st.type === "fill" ? `「${String(st.value || "").slice(0, 20)}」を入力` : "ここをクリック"}`,
          true
        );
        const found = res && res[0] && res[0].result && res[0].result.found;
        setRpaStatus(
          found
            ? `🧪 [練習] #${idx + 1} 対象要素を発見・ハイライトしたよ！（実操作はしていません）`
            : `⚠️ [練習] #${idx + 1} 要素 "${st.target}" が今の画面に見つかりませんでした`,
          found
        );
        return found;
      }

      // 実実行: fill または click
      const execRes = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        args: [st.type, st.target, st.value || ""],
        func: (actionType, sel, val) => {
          let el = null;
          if (sel) {
            try { el = document.querySelector(sel); } catch (_) {}
            if (!el) {
              const q = sel.toLowerCase();
              const all = Array.from(document.querySelectorAll("input, textarea, select, button, a, [contenteditable='true'], [role='textbox'], [role='button']"));
              el = all.find((item) => {
                const txt = (item.innerText || item.value || item.getAttribute("aria-label") || item.getAttribute("placeholder") || item.name || item.id || "").toLowerCase();
                return txt && txt.includes(q);
              }) || null;
            }
          }
          if (!el) return { ok: false, reason: "要素が見つかりません" };

          el.scrollIntoView({ behavior: "smooth", block: "center" });

          if (actionType === "fill") {
            el.focus();
            if (el.isContentEditable || el.getAttribute("contenteditable") === "true" || el.getAttribute("role") === "textbox") {
              el.innerText = String(val);
              el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: String(val) }));
              el.dispatchEvent(new Event("change", { bubbles: true }));
              return { ok: true, mode: "contenteditable" };
            }
            const proto = el.tagName === "TEXTAREA"
              ? HTMLTextAreaElement.prototype
              : el.tagName === "SELECT"
                ? HTMLSelectElement.prototype
                : HTMLInputElement.prototype;
            const desc = Object.getOwnPropertyDescriptor(proto, "value");
            if (desc && desc.set) desc.set.call(el, String(val));
            else el.value = String(val);
            el.dispatchEvent(new Event("input", { bubbles: true }));
            el.dispatchEvent(new Event("change", { bubbles: true }));
            return { ok: true, mode: el.tagName };
          }

          if (actionType === "click") {
            el.click();
            return { ok: true, mode: "click" };
          }
          return { ok: false, reason: "不明な操作" };
        }
      });

      const r = execRes && execRes[0] ? execRes[0].result : { ok: false };
      if (r && r.ok) {
        await highlightStepInTab(tab.id, st.target, `✅ 実行完了 #${idx + 1}`, false);
        setRpaStatus(`✅ ${stepDesc} 実行完了！`, true);
        return true;
      } else {
        setRpaStatus(`⚠️ ${stepDesc} 失敗: ${r?.reason || "対象要素未検出"}`, false);
        return false;
      }
    } catch (err) {
      setRpaStatus(`❌ ${stepDesc} エラー: ${err.message}`, false);
      return false;
    }
  }

  async function runAllRpaSteps(forcePractice = false, skipConfirm = false) {
    if (rpaState.isRunning || rpaState.steps.length === 0) return;

    const hasClick = !forcePractice && rpaState.steps.some((s) => s.type === "click");
    const runBody = async () => {
      rpaState.isRunning = true;
      rpaState.stopRequested = false;
      let completedSteps = 0;
      let failedStep = null;
      let stopped = false;
      try {
        for (let i = 0; i < rpaState.steps.length; i++) {
          if (rpaState.stopRequested) {
            stopped = true;
            setRpaStatus("⏹ 連続実行を中断したよ。", false);
            break;
          }
          const ok = await executeSingleRpaStep(i, forcePractice);
          if (!ok && !forcePractice) {
            failedStep = i + 1;
            setRpaStatus(`⚠️ ステップ #${i + 1} で一時停止したよ（${lastRpaStatus.message || "画面を確認してね"}）`, false);
            break;
          }
          completedSteps++;
          await new Promise((r) => setTimeout(r, forcePractice ? 900 : 700));
        }
        if (!stopped && failedStep === null) {
          if (!forcePractice) {
            const rpaAutoChk = Boolean(document.getElementById("rpaAutoDriveCaptureCheck")?.checked);
            const globalAuto = Boolean(window.myhomePanelApi?.isAutoDriveCaptureEnabled?.());
            if ((rpaAutoChk || globalAuto) && window.myhomePanelApi?.captureAndSaveToDriveWithNotify) {
              await window.myhomePanelApi.captureAndSaveToDriveWithNotify("rpa_flow_done");
            }
          }
          setRpaStatus(`🎉 RPA全${rpaState.steps.length}ステップ完了したよ！`, true);
        }
      } finally {
        rpaState.isRunning = false;
        try {
          window.dispatchEvent(new CustomEvent("myhome:rpa-done", {
            detail: {
              ok: !stopped && failedStep === null,
              completedSteps,
              totalSteps: rpaState.steps.length,
              failedStep,
              stopped,
              message: lastRpaStatus.message,
              recipeName: rpaState.currentRecipeName || "",
              practiceMode: Boolean(forcePractice),
              boundRowLabel: rpaState.boundRowLabel || "",
              steps: rpaState.steps.map((s) => ({ ...s }))
            }
          }));
        } catch (_) {}
      }
      return {
        ok: !stopped && failedStep === null,
        completedSteps,
        totalSteps: rpaState.steps.length,
        failedStep,
        stopped,
        message: lastRpaStatus.message
      };
    };

    if (!forcePractice && !skipConfirm && typeof openMyhomeModal === "function") {
      openMyhomeModal({
        title: "▶️ RPA連続再生の確認",
        bodyHtml: `
          <p style="margin-top:0;">全 <strong>${rpaState.steps.length}ステップ</strong> を順番に実行します。${hasClick ? "<br><span style='color:#b45309;'>※ click 操作も含まれています。対象タブを確認してから実行してね。</span>" : ""}</p>
        `,
        confirmText: "✅ 順番に実行開始",
        onConfirm: runBody
      });
    } else {
      return await runBody();
    }
  }

  /* ==================== ⏺️ 操作の記録（WebRPA風レコーダー） ==================== */
  async function toggleRpaRecording() {
    const btn = document.getElementById("rpaRecordBtn");
    if (!rpaState.isRecording) {
      const tab = await getActiveNormalTabSafe();
      if (!tab || !tab.id || /^(chrome|edge|about):/i.test(tab.url || "")) {
        setRpaStatus("⚠️ 記録を開始する前に、通常のWebページタブを開いてね", false);
        return;
      }
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => {
            if (window.__myhomeRpaRecorderActive) return;
            window.__myhomeRpaRecorderActive = true;

            const buildSelector = (el) => {
              if (!el || el.nodeType !== 1) return "";
              if (el.id) return `#${CSS.escape(el.id)}`;
              const aria = el.getAttribute("aria-label");
              if (aria) return `[aria-label="${aria.replace(/"/g, '\\"')}"]`;
              const name = el.getAttribute("name");
              if (name) return `${el.tagName.toLowerCase()}[name="${name.replace(/"/g, '\\"')}"]`;
              const ph = el.getAttribute("placeholder");
              if (ph) return `${el.tagName.toLowerCase()}[placeholder="${ph.replace(/"/g, '\\"')}"]`;
              if (el.isContentEditable || el.getAttribute("contenteditable") === "true") {
                return `div[contenteditable="true"]`;
              }
              const txt = (el.innerText || "").trim().slice(0, 24);
              if (txt && ["BUTTON", "A"].includes(el.tagName)) {
                return txt;
              }
              return el.tagName.toLowerCase();
            };

            const badge = document.createElement("div");
            badge.id = "__myhome_rpa_rec_badge";
            badge.textContent = "⏺️ MyHome RPA 記録中...";
            badge.style.cssText = "position:fixed;top:10px;right:10px;z-index:2147483647;background:#dc2626;color:#fff;font-size:11px;font-weight:700;padding:5px 10px;border-radius:999px;box-shadow:0 4px 12px rgba(0,0,0,0.3);pointer-events:none;";
            document.body.appendChild(badge);

            window.__myhomeRpaClickHandler = (e) => {
              if (!window.__myhomeRpaRecorderActive) return;
              const target = e.target.closest("button, a, input, textarea, select, [contenteditable='true'], [role='button'], [role='textbox']") || e.target;
              if (!target) return;
              const tag = target.tagName;
              // 入力欄のクリック自体は次のchange/inputに任せる（ボタン/リンクのみclick記録）
              if (["INPUT", "TEXTAREA", "SELECT"].includes(tag) && !["submit", "button"].includes((target.type || "").toLowerCase())) {
                return;
              }
              if (target.isContentEditable || target.getAttribute("contenteditable") === "true") {
                return;
              }
              const sel = buildSelector(target);
              const label = (target.innerText || target.getAttribute("aria-label") || sel).trim().slice(0, 28);
              chrome.runtime.sendMessage({
                type: "MYHOME_RPA_RECORDED_STEP",
                step: { type: "click", label: `クリック: ${label}`, target: sel, value: "" }
              });
            };

            window.__myhomeRpaInputHandler = (e) => {
              if (!window.__myhomeRpaRecorderActive) return;
              const el = e.target;
              const val = el.isContentEditable ? el.innerText : el.value;
              const sel = buildSelector(el);
              const label = (el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.name || sel).trim().slice(0, 24);
              chrome.runtime.sendMessage({
                type: "MYHOME_RPA_RECORDED_STEP",
                step: { type: "fill", label: `入力: ${label}`, target: sel, value: String(val || "") }
              });
            };

            document.addEventListener("click", window.__myhomeRpaClickHandler, true);
            document.addEventListener("change", window.__myhomeRpaInputHandler, true);
            document.addEventListener("blur", (e) => {
              if (e.target && (e.target.isContentEditable || e.target.getAttribute?.("contenteditable") === "true")) {
                window.__myhomeRpaInputHandler(e);
              }
            }, true);
          }
        });
        rpaState.isRecording = true;
        rpaState.recordingTabId = tab.id;
        syncRecordButtonsUi();
        setRpaStatus(`⏺️ 「${(tab.title || "").slice(0, 24)}」の操作を記録中！画面をクリック/入力してみてね`, true);
      } catch (err) {
        setRpaStatus(`❌ 記録開始エラー: ${err.message}`, false);
      }
    } else {
      if (rpaState.recordingTabId) {
        try {
          await chrome.scripting.executeScript({
            target: { tabId: rpaState.recordingTabId },
            func: () => {
              window.__myhomeRpaRecorderActive = false;
              const b = document.getElementById("__myhome_rpa_rec_badge");
              if (b) b.remove();
            }
          });
        } catch (_) {}
      }
      rpaState.isRecording = false;
      rpaState.recordingTabId = null;
      syncRecordButtonsUi();
      setRpaStatus("⏹ 記録を停止したよ。ステップを編集・保存できるからね！", true);
    }
  }

  function syncRecordButtonsUi() {
    const count = rpaState.steps.length;
    const rpaBtn = document.getElementById("rpaRecordBtn");
    const chatBtn = document.getElementById("chatRpaRecordBtn");
    if (rpaBtn) {
      rpaBtn.textContent = rpaState.isRecording ? `⏹ 記録停止 (${count}手)` : "⏺️ 操作を記録";
      rpaBtn.classList.toggle("recording-on", Boolean(rpaState.isRecording));
    }
    if (chatBtn) {
      chatBtn.textContent = rpaState.isRecording ? `⏹ 記録停止 (${count}手)` : "⏺️ 操作を記録";
      chatBtn.classList.toggle("recording-on", Boolean(rpaState.isRecording));
    }
    const chatStatusEl = document.getElementById("chatRpaAutoFillStatus");
    if (chatStatusEl && rpaState.isRecording) {
      chatStatusEl.textContent = `⏺️ 操作記録中 (${count}手)`;
      chatStatusEl.style.color = "#dc2626";
    }
  }

  /* ==================== 🎯 ステップ単位：クリックでセレクター取得 ＆ 登録データ再設定 ==================== */
  async function pickSelectorFromActiveTab(stepIdx) {
    const st = rpaState.steps[stepIdx];
    if (!st) return;
    const tab = await getActiveNormalTabSafe();
    if (!tab || !tab.id || /^(chrome|edge|about):/i.test(tab.url || "")) {
      setRpaStatus("⚠️ 先に要素を選びたいWebページタブを開いてね", false);
      return;
    }
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      args: [stepIdx],
      func: (targetStepIdx) => {
        if (typeof window.__myhomeRpaPickerCleanup === "function") {
          window.__myhomeRpaPickerCleanup();
        }

        const buildRobustSelector = (el) => {
          if (!el || el.nodeType !== 1) return "";
          const testId = el.getAttribute("data-testid") || el.getAttribute("data-test");
          if (testId) return `[data-testid="${testId.replace(/"/g, '\"')}"]`;
          if (el.id) {
            const idSel = `#${CSS.escape(el.id)}`;
            try { if (document.querySelectorAll(idSel).length === 1) return idSel; } catch (_) {}
          }
          const tag = el.tagName.toLowerCase();
          const aria = el.getAttribute("aria-label");
          if (aria) {
            const s = `${tag}[aria-label="${aria.replace(/"/g, '\"')}"]`;
            try { if (document.querySelectorAll(s).length === 1) return s; } catch (_) {}
          }
          const name = el.getAttribute("name");
          if (name) {
            const s = `${tag}[name="${name.replace(/"/g, '\"')}"]`;
            try { if (document.querySelectorAll(s).length === 1) return s; } catch (_) {}
          }
          const ph = el.getAttribute("placeholder");
          if (ph) {
            const s = `${tag}[placeholder="${ph.replace(/"/g, '\"')}"]`;
            try { if (document.querySelectorAll(s).length === 1) return s; } catch (_) {}
          }
          if (el.isContentEditable || el.getAttribute("contenteditable") === "true") {
            return `div[contenteditable="true"]`;
          }
          const parts = [];
          let cur = el;
          for (let d = 0; d < 4 && cur && cur.nodeType === 1 && cur !== document.body; d++) {
            const cTag = cur.tagName.toLowerCase();
            if (cur.id) {
              parts.unshift(`#${CSS.escape(cur.id)}`);
              break;
            }
            let seg = cTag;
            if (cur.parentElement) {
              const siblings = Array.from(cur.parentElement.children).filter((c) => c.tagName === cur.tagName);
              if (siblings.length > 1) {
                seg += `:nth-of-type(${siblings.indexOf(cur) + 1})`;
              }
            }
            parts.unshift(seg);
            const candidate = parts.join(" > ");
            try { if (document.querySelectorAll(candidate).length === 1) return candidate; } catch (_) {}
            cur = cur.parentElement;
          }
          return parts.join(" > ") || tag;
        };

        const banner = document.createElement("div");
        banner.id = "__myhome_rpa_picker_banner";
        banner.textContent = `🎯 Step #${targetStepIdx + 1} の対象要素をクリックしてね（Escで中止）`;
        banner.style.cssText = "position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#ea580c;color:#fff;font-size:12px;font-weight:700;padding:7px 14px;border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,0.28);pointer-events:none;font-family:sans-serif;";
        document.body.appendChild(banner);

        const tip = document.createElement("div");
        tip.id = "__myhome_rpa_picker_tip";
        tip.style.cssText = "position:fixed;z-index:2147483647;background:#0f172a;color:#f8fafc;font-size:11px;font-family:monospace;padding:3px 8px;border-radius:6px;box-shadow:0 3px 10px rgba(0,0,0,0.3);pointer-events:none;display:none;max-width:340px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
        document.body.appendChild(tip);

        let hoveredEl = null;
        let prevOutline = "";
        let prevOutlineOffset = "";

        const clearHover = () => {
          if (hoveredEl) {
            hoveredEl.style.outline = prevOutline;
            hoveredEl.style.outlineOffset = prevOutlineOffset;
            hoveredEl = null;
          }
        };

        const cleanup = () => {
          clearHover();
          banner.remove();
          tip.remove();
          document.removeEventListener("mousemove", onMove, true);
          document.removeEventListener("click", onClick, true);
          document.removeEventListener("keydown", onKey, true);
          window.__myhomeRpaPickerCleanup = null;
        };
        window.__myhomeRpaPickerCleanup = cleanup;

        const onMove = (e) => {
          const el = e.target;
          if (!el || el === banner || el === tip) return;
          if (hoveredEl !== el) {
            clearHover();
            hoveredEl = el;
            prevOutline = el.style.outline || "";
            prevOutlineOffset = el.style.outlineOffset || "";
            el.style.outline = "3px solid #f97316";
            el.style.outlineOffset = "2px";
          }
          const sel = buildRobustSelector(el);
          tip.textContent = `🎯 ${sel}`;
          tip.style.display = "block";
          tip.style.left = `${Math.min(window.innerWidth - 220, e.clientX + 12)}px`;
          tip.style.top = `${Math.min(window.innerHeight - 36, e.clientY + 14)}px`;
        };

        const onClick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          const el = e.target;
          const sel = buildRobustSelector(el);
          const labelHint = (
            el.getAttribute("aria-label") ||
            el.getAttribute("placeholder") ||
            el.innerText ||
            el.name ||
            el.id ||
            sel
          ).replace(/\s+/g, " ").trim().slice(0, 28);
          const tagName = (el.tagName || "").toUpperCase();
          const inputType = (el.getAttribute("type") || "").toLowerCase();
          cleanup();
          chrome.runtime.sendMessage({
            type: "MYHOME_RPA_PICKED_SELECTOR",
            stepIdx: targetStepIdx,
            selector: sel,
            labelHint,
            tagName,
            inputType
          });
        };

        const onKey = (e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            cleanup();
            chrome.runtime.sendMessage({ type: "MYHOME_RPA_PICK_CANCELLED", stepIdx: targetStepIdx });
          }
        };

        document.addEventListener("mousemove", onMove, true);
        document.addEventListener("click", onClick, true);
        document.addEventListener("keydown", onKey, true);
      }
    });
    setRpaStatus(`🎯 表のタブで Step #${stepIdx + 1} の対象要素をクリックしてね（Escで中止）`, true);
  }

  let pendingRebindDraft = null;

  function openDataRebindModal(stepIdx, draftState = null) {
    const st = rpaState.steps[stepIdx];
    if (!st) return;
    if (typeof openMyhomeModal !== "function") {
      setRpaStatus("⚠️ モーダル機能が見つかりません", false);
      return;
    }

    const sources = [];
    const csvTables = (typeof state !== "undefined" && state.csvTables) ? state.csvTables : {};
    Object.keys(csvTables).forEach((tName) => {
      const tbl = csvTables[tName];
      if (!tbl) return;
      const rows = Array.isArray(tbl.rows) ? tbl.rows : [];
      const cols = Array.isArray(tbl.columns) && tbl.columns.length
        ? tbl.columns
        : (rows[0] ? Object.keys(rows[0]).filter((k) => k !== "__rowIdx") : []);
      if (cols.length > 0 || rows.length > 0) {
        sources.push({ id: `csv:${tName}`, label: `🦆 ${tName} (${rows.length}件)`, columns: cols, rows });
      }
    });

    if (window.myhomeJobsPlugin && typeof window.myhomeJobsPlugin.getJobs === "function") {
      const jobs = window.myhomeJobsPlugin.getJobs() || [];
      sources.push({
        id: "jobs:list",
        label: `💼 仕事管理 (${jobs.length}件)`,
        columns: ["title", "platform", "price", "url", "demoUrl", "memo", "status"],
        rows: jobs
      });
    }

    if (sources.length === 0) {
      setRpaStatus("⚠️ 登録済みのテーブルや仕事データがまだありません。SQLタブまたは仕事タブでデータを登録してね。", false);
      return;
    }

    const initTarget = draftState && typeof draftState.target === "string" ? draftState.target : (st.target || "");
    const initValue = draftState && typeof draftState.value === "string" ? draftState.value : (st.value || "");
    const initAppend = Boolean(draftState && draftState.append);
    const pickedBannerHtml = draftState && draftState.pickedNotice
      ? `<div style="margin-bottom:6px; padding:5px 8px; background:#ecfdf5; border:1px solid #10b981; color:#065f46; border-radius:6px; font-size:11px;">${escHtml(draftState.pickedNotice)}</div>`
      : "";

    const bodyHtml = `
      <div style="font-size:11.5px; line-height:1.5;">
        <div style="margin-bottom:6px; padding:6px 8px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px;">
          <strong>対象ステップ:</strong> #${stepIdx + 1} ${stepIcon(st.type)} ${escHtml(st.label || stepTypeLabel(st.type))}
        </div>
        ${pickedBannerHtml}
        <label style="display:block; font-weight:700; margin-bottom:3px;">1️⃣ 参照する登録データ</label>
        <select id="rpaRebindSourceSel" style="width:100%; font-size:11px; margin-bottom:6px;">
          ${sources.map((s) => `<option value="${escHtml(s.id)}">${escHtml(s.label)}</option>`).join("")}
        </select>

        <label style="display:block; font-weight:700; margin-bottom:3px;">2️⃣ プレースホルダー {{列名}} をセット（繰り返し実行用）</label>
        <div id="rpaRebindColChips" style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom:8px;"></div>

        <label style="display:block; font-weight:700; margin-bottom:3px;">3️⃣ 登録レコードの実値を直接セット</label>
        <select id="rpaRebindRowSel" style="width:100%; font-size:11px; margin-bottom:4px;"></select>
        <div id="rpaRebindRowFields" style="max-height:115px; overflow-y:auto; display:flex; flex-direction:column; gap:3px; padding:4px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; margin-bottom:8px;"></div>

        <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; flex-wrap:wrap; margin-bottom:3px;">
          <label style="font-weight:700; margin:0;">🎯 ターゲットセレクター (target)</label>
          <div style="display:flex; gap:4px;">
            <button id="rpaRebindPickBtn" type="button" class="btn btn-teal btn-xs" title="表の画面をクリックしてセレクターを取得し、この画面に戻ります">🎯 画面クリック取得</button>
            <button id="rpaRebindScanBtn" type="button" class="btn btn-sub btn-xs" title="今開いている画面の入力欄・ボタンを自動スキャンして候補から選びます">🔍 自動取得</button>
          </div>
        </div>
        <input id="rpaRebindTargetInp" type="text" value="${escHtml(initTarget)}" placeholder="例: #jobTitle, textarea[name='body']" style="width:100%; font-size:11px; font-family:monospace; margin-bottom:4px;" />
        <div id="rpaRebindScanResultWrap" style="display:none; max-height:115px; overflow-y:auto; padding:5px; background:#f0fdfa; border:1px solid #99f6e4; border-radius:6px; margin-bottom:6px;"></div>

        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:2px;">
          <label style="font-weight:700; margin:0;">✍️ 再設定する入力値 (value)</label>
          <label style="font-size:10.5px; cursor:pointer;"><input id="rpaRebindAppendCheck" type="checkbox" style="width:auto;" ${initAppend ? "checked" : ""} /> 末尾に追記する</label>
        </div>
        <textarea id="rpaRebindValueInp" rows="2" style="width:100%; font-size:11px;">${escHtml(initValue)}</textarea>
      </div>
    `;

    openMyhomeModal({
      title: `🗄️ Step #${stepIdx + 1} 登録データ再設定`,
      bodyHtml,
      confirmText: "✅ この内容でステップを更新",
      onConfirm: () => {
        pendingRebindDraft = null;
        const nextTarget = document.getElementById("rpaRebindTargetInp")?.value ?? st.target;
        const nextValue = document.getElementById("rpaRebindValueInp")?.value ?? st.value;
        st.target = nextTarget;
        st.value = nextValue;
        renderRpaStepsList();
        syncMermaidFromSteps(false);
        setRpaStatus(`🗄️ Step #${stepIdx + 1} のデータとセレクターを再設定したよ！`, true);
      }
    });

    setTimeout(() => {
      const srcSel = document.getElementById("rpaRebindSourceSel");
      const chipsWrap = document.getElementById("rpaRebindColChips");
      const rowSel = document.getElementById("rpaRebindRowSel");
      const rowFieldsWrap = document.getElementById("rpaRebindRowFields");
      const targetInp = document.getElementById("rpaRebindTargetInp");
      const valInp = document.getElementById("rpaRebindValueInp");
      const appendCb = document.getElementById("rpaRebindAppendCheck");
      const pickBtn = document.getElementById("rpaRebindPickBtn");
      const scanBtn = document.getElementById("rpaRebindScanBtn");
      const scanWrap = document.getElementById("rpaRebindScanResultWrap");
      if (!srcSel || !chipsWrap || !rowSel || !rowFieldsWrap || !valInp) return;

      if (draftState && draftState.sourceId && sources.some((s) => s.id === draftState.sourceId)) {
        srcSel.value = draftState.sourceId;
      }

      const applyVal = (text) => {
        if (appendCb && appendCb.checked && valInp.value) {
          valInp.value = `${valInp.value}${text}`;
        } else {
          valInp.value = text;
        }
      };

      const renderRowValues = (srcObj) => {
        rowFieldsWrap.innerHTML = "";
        const rIdx = Number(rowSel.value || 0);
        const row = srcObj.rows[rIdx];
        if (!row) {
          rowFieldsWrap.innerHTML = `<span style="color:#64748b; font-size:11px;">登録データがありません</span>`;
          return;
        }
        srcObj.columns.forEach((col) => {
          const v = row[col] ?? "";
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn btn-sub btn-xs";
          btn.style.cssText = "text-align:left; justify-content:flex-start; display:flex; gap:6px; font-weight:400;";
          const disp = String(v).replace(/\s+/g, " ").slice(0, 42);
          btn.innerHTML = `<strong style="color:#0f766e; flex-shrink:0;">${escHtml(col)}:</strong> <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(disp || "(空)")}</span>`;
          btn.addEventListener("click", () => applyVal(String(v)));
          rowFieldsWrap.appendChild(btn);
        });
      };

      const renderSource = (restoreRowIdx = null) => {
        const srcObj = sources.find((s) => s.id === srcSel.value) || sources[0];
        chipsWrap.innerHTML = "";
        srcObj.columns.forEach((col) => {
          const chip = document.createElement("button");
          chip.type = "button";
          chip.className = "cmd-chip";
          chip.textContent = `{{${col}}}`;
          chip.addEventListener("click", () => applyVal(`{{${col}}}`));
          chipsWrap.appendChild(chip);
        });

        rowSel.innerHTML = "";
        if (srcObj.rows.length === 0) {
          rowSel.innerHTML = `<option value="">（レコード0件）</option>`;
        } else {
          srcObj.rows.slice(0, 50).forEach((r, i) => {
            const firstCol = srcObj.columns[0];
            const preview = String(r.title || r.name || (firstCol ? r[firstCol] : "") || `行 #${i + 1}`).slice(0, 36);
            const opt = document.createElement("option");
            opt.value = String(i);
            opt.textContent = `#${i + 1}: ${preview}`;
            rowSel.appendChild(opt);
          });
          if (restoreRowIdx !== null && Number(restoreRowIdx) < srcObj.rows.length) {
            rowSel.value = String(restoreRowIdx);
          }
        }
        renderRowValues(srcObj);
      };

      srcSel.addEventListener("change", () => renderSource(null));
      rowSel.addEventListener("change", () => {
        const srcObj = sources.find((s) => s.id === srcSel.value) || sources[0];
        renderRowValues(srcObj);
      });
      renderSource(draftState && draftState.rowIdx !== undefined ? draftState.rowIdx : null);

      if (pickBtn) {
        pickBtn.addEventListener("click", () => {
          pendingRebindDraft = {
            stepIdx,
            sourceId: srcSel.value,
            rowIdx: rowSel.value,
            target: targetInp ? targetInp.value : "",
            value: valInp.value,
            append: Boolean(appendCb && appendCb.checked)
          };
          document.getElementById("myhomeModalBackdrop")?.classList.remove("open");
          pickSelectorFromActiveTab(stepIdx).catch((err) => {
            pendingRebindDraft = null;
            setRpaStatus(`❌ セレクター取得エラー: ${err.message}`, false);
          });
        });
      }

      if (scanBtn && scanWrap) {
        scanBtn.addEventListener("click", async () => {
          scanWrap.style.display = "block";
          scanWrap.innerHTML = `<div style="font-size:10.5px; color:#0f766e;">⏳ 表のタブの入力欄・ボタンを自動取得中...</div>`;
          try {
            const data = await scanCurrentTabFormControls();
            const isClickStep = st.type === "click";
            const items = isClickStep
              ? [
                  ...(data.buttons || []).map((b) => ({ kind: "🖱️", label: b.label, selector: b.selector })),
                  ...(data.inputs || []).map((inp) => ({ kind: "✍️", label: inp.label, selector: inp.selector }))
                ]
              : [
                  ...(data.inputs || []).map((inp) => ({ kind: "✍️", label: inp.label, selector: inp.selector })),
                  ...(data.buttons || []).map((b) => ({ kind: "🖱️", label: b.label, selector: b.selector }))
                ];
            if (items.length === 0) {
              scanWrap.innerHTML = `<div style="font-size:10.5px; color:#b45309;">⚠️ 操作可能な入力欄・ボタンが見つかりませんでした。</div>`;
              return;
            }
            scanWrap.innerHTML = `<div style="font-size:10px; font-weight:700; color:#0f766e; margin-bottom:4px;">🔍 「${escHtml((data.title || "").slice(0, 24))}」から ${items.length}件 取得（クリックでセット）:</div>`;
            const list = document.createElement("div");
            list.style.cssText = "display:flex; flex-wrap:wrap; gap:4px;";
            items.forEach((it) => {
              const btn = document.createElement("button");
              btn.type = "button";
              btn.className = "btn btn-sub btn-xs";
              btn.style.cssText = "font-size:10px; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;";
              btn.title = `${it.label} → ${it.selector}`;
              btn.textContent = `${it.kind} ${it.label} (${it.selector})`;
              btn.addEventListener("click", () => {
                if (targetInp) targetInp.value = it.selector;
              });
              list.appendChild(btn);
            });
            scanWrap.appendChild(list);
          } catch (err) {
            scanWrap.innerHTML = `<div style="font-size:10.5px; color:#b91c1c;">❌ 自動取得エラー: ${escHtml(err.message)}</div>`;
          }
        });
      }
    }, 30);
  }

  // Listen for recorded steps and picked selectors from page
  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg) return;
    if (msg.type === "MYHOME_RPA_RECORDED_STEP" && msg.step && rpaState.isRecording) {
      const s = msg.step;
      const last = rpaState.steps[rpaState.steps.length - 1];
      if (last && last.type === "fill" && s.type === "fill" && last.target === s.target) {
        last.value = s.value;
      } else {
        rpaState.steps.push({
          id: uid("st"),
          type: s.type,
          label: s.label || stepTypeLabel(s.type),
          target: s.target || "",
          value: s.value || "",
          waitMs: 800
        });
      }
      renderRpaStepsList();
      syncMermaidFromSteps(false);
      syncRecordButtonsUi();
      setRpaStatus(`⏺️ 記録 +1（全${rpaState.steps.length}手）: ${s.label || s.type}`, true);
    } else if (msg.type === "MYHOME_RPA_PICKED_SELECTOR" && typeof msg.stepIdx === "number") {
      const st = rpaState.steps[msg.stepIdx];
      if (!st) return;
      st.target = msg.selector || st.target;
      if (msg.labelHint && (!st.label || st.label === stepTypeLabel(st.type) || st.label === "新規ステップ")) {
        st.label = `${st.type === "click" ? "クリック" : "対象"}: ${msg.labelHint}`;
      }
      rpaState.activeStepIndex = msg.stepIdx;
      renderRpaStepsList();
      syncMermaidFromSteps(false);
      setRpaStatus(`🎯 Step #${msg.stepIdx + 1} のセレクターを取得したよ: ${msg.selector}`, true);
      if (pendingRebindDraft && pendingRebindDraft.stepIdx === msg.stepIdx) {
        const draft = {
          ...pendingRebindDraft,
          target: msg.selector || pendingRebindDraft.target,
          pickedNotice: `🎯 画面クリックからセレクターを取得したよ: ${msg.selector}`
        };
        pendingRebindDraft = null;
        setTimeout(() => openDataRebindModal(msg.stepIdx, draft), 60);
      }
    } else if (msg.type === "MYHOME_RPA_PICK_CANCELLED") {
      setRpaStatus("キャンセルしたよ（Escキー）。", true);
      if (pendingRebindDraft && typeof msg.stepIdx === "number" && pendingRebindDraft.stepIdx === msg.stepIdx) {
        const draft = { ...pendingRebindDraft };
        pendingRebindDraft = null;
        setTimeout(() => openDataRebindModal(msg.stepIdx, draft), 60);
      }
    }
  });

  /* ==================== 📊 Mermaid 相互変換 ＆ クリック実行 SVG 描画 ==================== */
  function stepsToMermaid(steps) {
    if (!Array.isArray(steps) || steps.length === 0) {
      return `flowchart TD\n  S1["🌐 開く: https://gemini.google.com/"] --> S2["✍️ 入力: 今日の予定を整理して"]`;
    }
    const lines = ["flowchart TD"];
    steps.forEach((st, i) => {
      const nid = `S${i + 1}`;
      const shortVal = st.value ? `: ${String(st.value).slice(0, 24)}` : (st.target ? `: ${String(st.target).slice(0, 24)}` : "");
      const lbl = `${stepIcon(st.type)} ${st.label || stepTypeLabel(st.type)}${shortVal}`.replace(/"/g, "'");
      lines.push(`  ${nid}["${lbl}"]`);
      if (i > 0) {
        lines.push(`  S${i} --> ${nid}`);
      }
    });
    return lines.join("\n");
  }

  function parseMermaidNodesAndEdges(code) {
    const lines = String(code || "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("%%"));
    const nodesMap = new Map();
    const edges = [];

    const ensureNode = (id, rawLabel = null, shape = "rect") => {
      const cleanId = id.trim();
      if (!cleanId) return;
      if (!nodesMap.has(cleanId)) {
        nodesMap.set(cleanId, { id: cleanId, label: rawLabel || cleanId, shape });
      } else if (rawLabel) {
        const cur = nodesMap.get(cleanId);
        cur.label = rawLabel;
        if (shape !== "rect") cur.shape = shape;
      }
    };

    const parseNodeToken = (tok) => {
      const t = tok.trim();
      let m;
      if ((m = t.match(/^([A-Za-z0-9_]+)\(\["([^"]*)"\]\)$/)) || (m = t.match(/^([A-Za-z0-9_]+)\(\[([^\]]*)\]\)$/))) {
        ensureNode(m[1], m[2], "stadium");
        return m[1];
      }
      if ((m = t.match(/^([A-Za-z0-9_]+)\["([^"]*)"\]$/)) || (m = t.match(/^([A-Za-z0-9_]+)\[([^\]]*)\]$/))) {
        ensureNode(m[1], m[2], "rect");
        return m[1];
      }
      if ((m = t.match(/^([A-Za-z0-9_]+)\{"([^"]*)"\}$/)) || (m = t.match(/^([A-Za-z0-9_]+)\{([^}]*)\}$/))) {
        ensureNode(m[1], m[2], "diamond");
        return m[1];
      }
      if ((m = t.match(/^([A-Za-z0-9_]+)\("([^"]*)"\)$/)) || (m = t.match(/^([A-Za-z0-9_]+)\(([^)]*)\)$/))) {
        ensureNode(m[1], m[2], "round");
        return m[1];
      }
      if ((m = t.match(/^([A-Za-z0-9_]+)$/))) {
        ensureNode(m[1], null, "rect");
        return m[1];
      }
      return null;
    };

    lines.forEach((line) => {
      if (/^(flowchart|graph|sequenceDiagram|subgraph|end|classDef|linkStyle|style)\b/i.test(line)) return;
      // Split by arrow patterns: -->, -.->, ==>, -- text -->
      const arrowMatch = line.match(/^(.*?)\s*(?:--+[^->]*--+>|-\.->|==+>|-->)\s*(.*)$/);
      if (arrowMatch) {
        const fromId = parseNodeToken(arrowMatch[1]);
        const toId = parseNodeToken(arrowMatch[2]);
        if (fromId && toId) {
          edges.push({ from: fromId, to: toId });
        }
      } else {
        parseNodeToken(line);
      }
    });

    return {
      nodes: Array.from(nodesMap.values()),
      edges
    };
  }

  function inferRpaStepFromMermaidNode(node, idx) {
    const label = String(node.label || node.id || "").replace(/<br\s*\/?>/gi, " ").trim();
    const existing = rpaState.steps[idx];
    // すでに同じ位置にステップがありラベルも近ければ target/value を維持
    if (existing && label.includes(existing.label || "__never__") && existing.target) {
      return { ...existing };
    }

    const urlMatch = label.match(/https?:\/\/[^\s"'<>]+/);
    const isTestAppRef = /test_business_app\.html|テスト用?業務/i.test(label);
    if (urlMatch || isTestAppRef || /🌐|開く|open|tab|タブ/i.test(label)) {
      const resolvedUrl = isTestAppRef
        ? chrome.runtime.getURL("test_business_app.html")
        : (urlMatch ? urlMatch[0] : "https://gemini.google.com/");
      return {
        id: uid("st"),
        type: "open_url",
        label: label.slice(0, 32),
        target: resolvedUrl,
        value: "",
        waitMs: 1000
      };
    }
    if (/🚀|n8n/i.test(label)) {
      return {
        id: uid("st"),
        type: "send_n8n",
        label: label.slice(0, 32),
        target: "n8n",
        value: label.replace(/^🚀\s*/, ""),
        waitMs: 800
      };
    }
    if (/📡|supabase|sb/i.test(label)) {
      return {
        id: uid("st"),
        type: "send_supabase",
        label: label.slice(0, 32),
        target: "chat_history",
        value: label.replace(/^📡\s*/, ""),
        waitMs: 800
      };
    }
    if (/⌨️|key|tab|enter|シフト|エンター|キー/i.test(label)) {
      const afterColon = label.split(/[:：]/).slice(1).join(":").trim();
      return {
        id: uid("st"),
        type: "key_press",
        label: label.slice(0, 32),
        target: "",
        value: afterColon || label.replace(/^⌨️\s*/, "").trim(),
        waitMs: 500
      };
    }
    if (/⚡|cmd|command|コマンド|\/(?:vids|canvas|mcp|受信|監視|nb|yt)/i.test(label)) {
      const afterColon = label.split(/[:：]/).slice(1).join(":").trim();
      return {
        id: uid("st"),
        type: "run_command",
        label: label.slice(0, 32),
        target: "",
        value: afterColon || label.replace(/^⚡\s*/, "").trim(),
        waitMs: 800
      };
    }
    if (/📸|drive保存|キャプチャ保存/i.test(label)) {
      return { id: uid("st"), type: "capture_drive", label: label.slice(0, 32), target: "", value: "rpa_mermaid", waitMs: 600 };
    }
    if (/⏳|判定待ち|verdict/i.test(label)) {
      return { id: uid("st"), type: "wait_sb_verdict", label: label.slice(0, 32), target: "", value: "45000", waitMs: 600 };
    }
    if (/⏱️|待機|wait/i.test(label)) {
      const ms = (label.match(/\d+/) || ["1500"])[0];
      return {
        id: uid("st"),
        type: "wait",
        label: label.slice(0, 32),
        target: "",
        value: ms,
        waitMs: parseInt(ms, 10) || 1500
      };
    }
    const selParenMatch = label.match(/\((#[^)]+|\.[^)]+|\[[^)]+)\)/);
    if (/🖱️|クリック|click|押す/i.test(label)) {
      const afterColon = label.split(/[:：]/).slice(1).join(":").trim();
      return {
        id: uid("st"),
        type: "click",
        label: label.slice(0, 32),
        target: (selParenMatch ? selParenMatch[1].trim() : "") || afterColon || label,
        value: "",
        waitMs: 800
      };
    }
    // Default: fill (入力)
    const parts = label.split(/[:：]/);
    const val = parts.length > 1 ? parts.slice(1).join(":").trim() : label;
    return {
      id: uid("st"),
      type: "fill",
      label: parts[0].replace(/^✍️\s*/, "").trim().slice(0, 32) || "画面入力",
      target: selParenMatch ? selParenMatch[1].trim() : "div[contenteditable='true'], textarea, input",
      value: val,
      waitMs: 800
    };
  }

  function importMermaidToRpaSteps(codeOverride = null) {
    const area = document.getElementById("rpaMermaidInput");
    const code = codeOverride !== null ? codeOverride : (area ? area.value : "");
    if (area && codeOverride !== null) area.value = codeOverride;

    const { nodes } = parseMermaidNodesAndEdges(code);
    if (!nodes.length) {
      setRpaStatus("⚠️ Mermaidノードが見つかりませんでした (`S1[\"...\"]` 形式で書いてみてね)", false);
      return;
    }

    rpaState.steps = nodes.map((n, idx) => inferRpaStepFromMermaidNode(n, idx));
    rpaState.activeStepIndex = 0;
    renderRpaStepsList();
    renderMermaidInteractiveSvg();
    setRpaStatus(`📥 Mermaidから ${rpaState.steps.length} ステップを取り込んだよ！図のノードをクリックして練習・実行できるよ`, true);
  }

  function syncMermaidFromSteps(forceUpdateInput = true) {
    const area = document.getElementById("rpaMermaidInput");
    const mmd = stepsToMermaid(rpaState.steps);
    rpaState.mermaidText = mmd;
    if (area && (forceUpdateInput || !area.dataset.userEdited)) {
      area.value = mmd;
    }
    renderMermaidInteractiveSvg();
  }

  function renderMermaidInteractiveSvg() {
    const canvas = document.getElementById("rpaMermaidSvgBox");
    const area = document.getElementById("rpaMermaidInput");
    if (!canvas) return;
    const code = (area ? area.value : rpaState.mermaidText) || stepsToMermaid(rpaState.steps);
    if (/^\s*erDiagram\b/im.test(code) && window.myhomeMermaidEr && typeof window.myhomeMermaidEr.renderMermaidErSvg === "function") {
      window.myhomeMermaidEr.renderMermaidErSvg(code, canvas, {
        onEntityClick: (entityName) => {
          const sqlInp = document.getElementById("sqlInput");
          if (sqlInp) {
            sqlInp.value = `SELECT * FROM ${entityName} LIMIT 20;`;
          }
          setRpaStatus(`📐 ERエンティティ「${entityName}」を選択したよ！`, true);
        }
      });
      return;
    }
    const { nodes, edges } = parseMermaidNodesAndEdges(code);

    if (!nodes.length) {
      canvas.innerHTML = `<div style="font-size:11px; color:var(--muted); padding:10px; text-align:center;">Mermaidコードを入力すると、ここにクリック実行できる図が出るよ</div>`;
      return;
    }

    const boxW = 248;
    const boxH = 38;
    const gapY = 20;
    const padX = 16;
    const padY = 12;
    const totalH = padY * 2 + nodes.length * boxH + Math.max(0, nodes.length - 1) * gapY;
    const svgW = boxW + padX * 2;

    const posMap = new Map();
    nodes.forEach((n, i) => {
      posMap.set(n.id, {
        idx: i,
        x: padX,
        y: padY + i * (boxH + gapY),
        cx: padX + boxW / 2,
        cy: padY + i * (boxH + gapY) + boxH / 2
      });
    });

    let arrowsSvg = "";
    edges.forEach((ed) => {
      const p1 = posMap.get(ed.from);
      const p2 = posMap.get(ed.to);
      if (!p1 || !p2) return;
      const x1 = p1.cx;
      const y1 = p1.y + boxH;
      const x2 = p2.cx;
      const y2 = p2.y;
      if (p2.idx === p1.idx + 1) {
        arrowsSvg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2 - 3}" stroke="#0d9488" stroke-width="2" marker-end="url(#mmdArrow)" />`;
      } else {
        const curveX = x1 + (boxW / 2) + 12;
        arrowsSvg += `<path d="M ${p1.x + boxW} ${p1.cy} Q ${curveX} ${(p1.cy + p2.cy) / 2} ${p2.x + boxW} ${p2.cy}" fill="none" stroke="#f97316" stroke-width="1.5" stroke-dasharray="4 3" marker-end="url(#mmdArrow)" />`;
      }
    });

    const nodesSvg = nodes.map((n, i) => {
      const p = posMap.get(n.id);
      const isActive = i === rpaState.activeStepIndex;
      const fill = isActive ? "#fff7ed" : "#ffffff";
      const stroke = isActive ? "#ea580c" : "#0f766e";
      const rx = n.shape === "stadium" ? 19 : (n.shape === "round" ? 10 : 6);
      const cleanLabel = String(n.label || n.id).replace(/<br\s*\/?>/gi, " ");
      const shortLbl = cleanLabel.length > 26 ? cleanLabel.slice(0, 25) + "…" : cleanLabel;
      return `
        <g class="mmd-node-clickable" data-node-idx="${i}" style="cursor:pointer;">
          <rect x="${p.x}" y="${p.y}" width="${boxW}" height="${boxH}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${isActive ? 2.5 : 1.5}" />
          <text x="${p.cx}" y="${p.cy + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">${escHtml(shortLbl)}</text>
        </g>
      `;
    }).join("");

    canvas.innerHTML = `
      <svg width="100%" viewBox="0 0 ${svgW} ${totalH}" style="display:block; max-width:300px; margin:0 auto;">
        <defs>
          <marker id="mmdArrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L0,6 L7,3 z" fill="#0d9488" />
          </marker>
        </defs>
        ${arrowsSvg}
        ${nodesSvg}
      </svg>
    `;

    canvas.querySelectorAll(".mmd-node-clickable").forEach((g) => {
      g.addEventListener("click", async () => {
        const idx = parseInt(g.getAttribute("data-node-idx"), 10);
        if (Number.isNaN(idx)) return;
        // ステップ数が足りなければ先に取り込む
        if (!rpaState.steps[idx]) {
          importMermaidToRpaSteps();
        }
        if (rpaState.steps[idx]) {
          await executeSingleRpaStep(idx, rpaState.practiceMode);
        }
      });
    });
  }

  /* ==================== 保存・復元（WebRPA互換 JSON） ==================== */
  function saveCurrentRpaRecipe() {
    const nameEl = document.getElementById("rpaRecipeNameInput");
    const name = (nameEl ? nameEl.value.trim() : "") || rpaState.currentRecipeName || "マイRPAレシピ";
    const existingIdx = rpaState.savedRecipes.findIndex((r) => r.name === name);
    const recipeObj = {
      id: existingIdx >= 0 ? rpaState.savedRecipes[existingIdx].id : uid("recipe"),
      name,
      steps: JSON.parse(JSON.stringify(rpaState.steps)),
      mermaid: document.getElementById("rpaMermaidInput")?.value || stepsToMermaid(rpaState.steps),
      updatedAt: new Date().toISOString()
    };
    if (existingIdx >= 0) {
      rpaState.savedRecipes[existingIdx] = recipeObj;
    } else {
      rpaState.savedRecipes.unshift(recipeObj);
    }
    rpaState.currentRecipeId = recipeObj.id;
    rpaState.currentRecipeName = recipeObj.name;
    persistRpaRecipesToStorage(() => {
      const sel = document.getElementById("rpaRecipeSelect");
      if (sel) sel.value = recipeObj.id;
      setRpaStatus(`💾 レシピ「${name}」(${recipeObj.steps.length}手) を保存したよ！`, true);
    });
  }

  function restoreSelectedRpaRecipe() {
    const sel = document.getElementById("rpaRecipeSelect");
    const id = sel ? sel.value : "";
    const found = rpaState.savedRecipes.find((r) => r.id === id);
    if (!found) {
      setRpaStatus("⚠️ 復元するレシピをプルダウンから選んでね", false);
      return;
    }
    rpaState.currentRecipeId = found.id;
    rpaState.currentRecipeName = found.name;
    rpaState.steps = JSON.parse(JSON.stringify(found.steps || []));
    const nameEl = document.getElementById("rpaRecipeNameInput");
    if (nameEl) nameEl.value = found.name;
    const area = document.getElementById("rpaMermaidInput");
    if (area) {
      delete area.dataset.userEdited;
      area.value = found.mermaid || stepsToMermaid(rpaState.steps);
    }
    renderRpaStepsList();
    renderMermaidInteractiveSvg();
    setRpaStatus(`📂 レシピ「${found.name}」を復元したよ！`, true);
  }

  function deleteSelectedRpaRecipe() {
    const sel = document.getElementById("rpaRecipeSelect");
    const id = sel ? sel.value : "";
    if (!id) return;
    rpaState.savedRecipes = rpaState.savedRecipes.filter((r) => r.id !== id);
    persistRpaRecipesToStorage(() => {
      setRpaStatus("🗑 保存済みレシピを削除したよ", true);
    });
  }

  function exportRpaRecipeJson() {
    const payload = {
      format: "myhome_rpa_recipe_v1",
      exportedAt: new Date().toISOString(),
      name: document.getElementById("rpaRecipeNameInput")?.value.trim() || rpaState.currentRecipeName,
      steps: rpaState.steps,
      mermaid: document.getElementById("rpaMermaidInput")?.value || stepsToMermaid(rpaState.steps),
      savedRecipes: rpaState.savedRecipes
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `myhome_rpa_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setRpaStatus("📤 操作レシピを JSON で書き出したよ！", true);
  }

  function importRpaRecipeFromObject(obj) {
    if (!obj || typeof obj !== "object") throw new Error("JSON形式が正しくありません");
    if (Array.isArray(obj.savedRecipes) && obj.savedRecipes.length > 0) {
      obj.savedRecipes.forEach((rec) => {
        if (!rpaState.savedRecipes.some((e) => e.id === rec.id)) {
          rpaState.savedRecipes.push(rec);
        }
      });
      persistRpaRecipesToStorage();
    }
    if (Array.isArray(obj.steps)) {
      rpaState.steps = obj.steps;
      if (obj.name) {
        rpaState.currentRecipeName = obj.name;
        const nameEl = document.getElementById("rpaRecipeNameInput");
        if (nameEl) nameEl.value = obj.name;
      }
      const area = document.getElementById("rpaMermaidInput");
      if (area) {
        delete area.dataset.userEdited;
        area.value = obj.mermaid || stepsToMermaid(rpaState.steps);
      }
      renderRpaStepsList();
      renderMermaidInteractiveSvg();
    }
    setRpaStatus(`📥 操作レシピを復元したよ！ (${rpaState.steps.length}ステップ)`, true);
  }


  /* ==================== ☁️ Supabase 業務ナレッジ保存・読込 (gemi_enterprise_memories) ==================== */
  function getSupabaseConfigFromStorage() {
    return new Promise((resolve) => {
      chrome.storage.local.get(["myhome_ext_config_v2"], (res) => {
        resolve((res && res.myhome_ext_config_v2) || {});
      });
    });
  }

  async function saveRpaRecipeToSupabaseKnowledge() {
    const cfg = await getSupabaseConfigFromStorage();
    if (!cfg.useSupabase || !cfg.sbUrl || !cfg.sbKey) {
      setRpaStatus("⚠️ ☁️保存には「⚡ Supabase を使う」ONと、設定タブのURL/Keyが必要だよ", false);
      return;
    }
    const nameEl = document.getElementById("rpaRecipeNameInput");
    const name = (nameEl ? nameEl.value.trim() : "") || rpaState.currentRecipeName || "マイRPA業務ナレッジ";
    const recipeId = rpaState.currentRecipeId || uid("recipe");
    const memoryKey = `RPA-${recipeId.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
    const mermaid = document.getElementById("rpaMermaidInput")?.value || stepsToMermaid(rpaState.steps);
    const payloadObj = {
      schema: "myhome_rpa_recipe_v1",
      id: recipeId,
      name,
      steps: rpaState.steps,
      mermaid,
      updatedAt: new Date().toISOString()
    };

    try {
      setRpaStatus("⏳ Supabase 業務ナレッジへ保存中...", true);
      const endpoint = `${cfg.sbUrl.replace(/\/+$/, "")}/rest/v1/gemi_enterprise_memories?on_conflict=memory_key`;
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: {
          apikey: cfg.sbKey,
          Authorization: `Bearer ${cfg.sbKey}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=representation"
        },
        body: JSON.stringify({
          memory_key: memoryKey,
          category: "rpa_knowledge",
          title: name,
          content: JSON.stringify(payloadObj),
          source_sheet: `chrome_ext_rpa:${cfg.sender || "darlin"}`
        })
      });
      if (!resp.ok) {
        const errTxt = await resp.text().catch(() => `HTTP ${resp.status}`);
        throw new Error(errTxt);
      }
      setRpaStatus(`☁️ 業務ナレッジ「${name}」(${rpaState.steps.length}手) を Supabase に保存したよ！`, true);
    } catch (err) {
      setRpaStatus(`❌ ☁️保存エラー: ${err.message}`, false);
    }
  }

  async function loadRpaRecipesFromSupabaseKnowledge() {
    const cfg = await getSupabaseConfigFromStorage();
    if (!cfg.useSupabase || !cfg.sbUrl || !cfg.sbKey) {
      setRpaStatus("⚠️ ☁️読込には「⚡ Supabase を使う」ONと、設定タブのURL/Keyが必要だよ", false);
      return;
    }
    try {
      setRpaStatus("⏳ Supabase 業務ナレッジから読込中...", true);
      const endpoint = `${cfg.sbUrl.replace(/\/+$/, "")}/rest/v1/gemi_enterprise_memories?category=eq.rpa_knowledge&order=updated_at.desc&limit=20`;
      const resp = await fetch(endpoint, {
        method: "GET",
        headers: {
          apikey: cfg.sbKey,
          Authorization: `Bearer ${cfg.sbKey}`,
          "Content-Type": "application/json"
        }
      });
      if (!resp.ok) {
        const errTxt = await resp.text().catch(() => `HTTP ${resp.status}`);
        throw new Error(errTxt);
      }
      const rows = await resp.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        setRpaStatus("ℹ️ Supabase に保存された RPA 業務ナレッジはまだないみたい", true);
        return;
      }

      let importedCount = 0;
      let latestRecipe = null;
      rows.forEach((row) => {
        try {
          const parsed = JSON.parse(row.content || "{}");
          if (Array.isArray(parsed.steps)) {
            const rec = {
              id: parsed.id || row.memory_key,
              name: parsed.name || row.title || row.memory_key,
              steps: parsed.steps,
              mermaid: parsed.mermaid || stepsToMermaid(parsed.steps),
              updatedAt: parsed.updatedAt || row.updated_at || new Date().toISOString()
            };
            const idx = rpaState.savedRecipes.findIndex((r) => r.id === rec.id || r.name === rec.name);
            if (idx >= 0) rpaState.savedRecipes[idx] = rec;
            else rpaState.savedRecipes.unshift(rec);
            if (!latestRecipe) latestRecipe = rec;
            importedCount += 1;
          }
        } catch (_) {}
      });

      persistRpaRecipesToStorage(() => {
        if (latestRecipe) {
          const sel = document.getElementById("rpaRecipeSelect");
          if (sel) sel.value = latestRecipe.id;
        }
        setRpaStatus(`☁️ Supabase から ${importedCount} 件の業務ナレッジを取り込んだよ！（📂 復元で開けます）`, true);
      });
    } catch (err) {
      setRpaStatus(`❌ ☁️読込エラー: ${err.message}`, false);
    }
  }

  // 外部（n8nプラグイン等）から RPA ステップを追加する窓口
  window.addRpaStep = function (stepDef = {}, opts = {}) {
    const newStep = {
      id: uid("st"),
      type: stepDef.type || "send_n8n",
      label: String(stepDef.label || "n8n Webhook送信"),
      target: String(stepDef.target || ""),
      value: String(stepDef.value || ""),
      waitMs: Number(stepDef.waitMs) || 800
    };
    rpaState.steps.push(newStep);
    rpaState.activeStepIndex = rpaState.steps.length - 1;
    const area = document.getElementById("rpaMermaidInput");
    if (area) delete area.dataset.userEdited;
    renderRpaStepsList();
    syncMermaidFromSteps(true);
    setRpaStatus(`➕ RPAステップ「${newStep.label}」を追加したよ！（全${rpaState.steps.length}手）`, true);
    if (opts && opts.scrollToSteps) {
      document.getElementById("rpaStepsList")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    return newStep;
  };

  // 外部（panel.js のチャット欄など）から Mermaid を RPA タブへ送り込む窓口
  window.openMermaidInRpaTab = function (mermaidCode) {
    if (typeof switchTab === "function") {
      switchTab("rpa");
    }
    const area = document.getElementById("rpaMermaidInput");
    if (area) {
      area.dataset.userEdited = "1";
      area.value = String(mermaidCode || "").trim();
    }
    importMermaidToRpaSteps(String(mermaidCode || "").trim());
  };

  /* ==================== 初期化 ==================== */
  document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
      const nameEl = document.getElementById("rpaRecipeNameInput");
      if (nameEl && !nameEl.value) nameEl.value = rpaState.currentRecipeName;

      const practiceBtn = document.getElementById("rpaPracticeToggleBtn");
      if (practiceBtn) {
        practiceBtn.addEventListener("click", () => {
          rpaState.practiceMode = !rpaState.practiceMode;
          practiceBtn.textContent = rpaState.practiceMode ? "🧪 練習モード: ON" : "⚡ 本番実行: ON";
          practiceBtn.classList.toggle("on", rpaState.practiceMode);
          practiceBtn.classList.toggle("warn", !rpaState.practiceMode);
          setRpaStatus(
            rpaState.practiceMode
              ? "🧪 練習モードON：図や▶を押してもクリック・入力送信はせず、対象要素のハイライト確認だけ行うよ"
              : "⚡ 本番実行モードON：各ステップや図のノードをクリックすると実際の画面に操作を実行するよ",
            true
          );
        });
      }

      document.getElementById("rpaRecordBtn")?.addEventListener("click", toggleRpaRecording);

      document.getElementById("rpaAddTabStepBtn")?.addEventListener("click", async () => {
        const tab = await getActiveNormalTabSafe();
        if (!tab || !tab.url) {
          setRpaStatus("⚠️ 今のタブURLを取得できませんでした", false);
          return;
        }
        rpaState.steps.push({
          id: uid("st"),
          type: "open_url",
          label: `開く: ${(tab.title || "タブ").slice(0, 20)}`,
          target: tab.url,
          value: "",
          waitMs: 1000
        });
        renderRpaStepsList();
        syncMermaidFromSteps(false);
        setRpaStatus(`➕ タブ「${(tab.title || "").slice(0, 22)}」を追加したよ`, true);
      });

      function startNewRpaFlow() {
        if (rpaState.isRunning) {
          setRpaStatus("⚠️ 実行中は新規フローに切り替えられません。先に停止してね。", false);
          return;
        }
        rpaState.currentRecipeId = "";
        rpaState.currentRecipeName = "";
        rpaState.activeStepIndex = 0;
        rpaState.steps = [
          {
            id: uid("st"),
            type: "fill",
            label: "ステップ1",
            target: "",
            value: "",
            waitMs: 800
          }
        ];
        const nameEl = document.getElementById("rpaRecipeNameInput");
        if (nameEl) {
          nameEl.value = "";
          nameEl.focus();
        }
        const selEl = document.getElementById("rpaRecipeSelect");
        if (selEl) selEl.value = "";
        const area = document.getElementById("rpaMermaidInput");
        if (area) delete area.dataset.userEdited;
        renderRpaStepsList();
        syncMermaidFromSteps(true);
        setRpaStatus("🆕 新規フローを作成したよ！「🎯 画面取得」や「🗄️ データ再設定」で組み立てて💾保存してね✨", true);
      }

      document.getElementById("rpaNewFlowBtn")?.addEventListener("click", startNewRpaFlow);
      document.getElementById("rpaNewFlowRecipeBtn")?.addEventListener("click", startNewRpaFlow);

      document.getElementById("rpaAddFillStepBtn")?.addEventListener("click", () => {
        rpaState.steps.push({
          id: uid("st"),
          type: "fill",
          label: "画面に入力",
          target: "div[contenteditable='true'], textarea",
          value: "",
          waitMs: 800
        });
        renderRpaStepsList();
        syncMermaidFromSteps(false);
      });

      document.getElementById("rpaPracticeAllBtn")?.addEventListener("click", () => runAllRpaSteps(true));
      document.getElementById("rpaRunAllBtn")?.addEventListener("click", () => runAllRpaSteps(false));
      document.getElementById("rpaStopBtn")?.addEventListener("click", () => {
        rpaState.stopRequested = true;
        if (window.myhomePanelApi?.stopAutonomousVerifyLoop) {
          window.myhomePanelApi.stopAutonomousVerifyLoop();
        }
      });
      document.getElementById("rpaAutoLoopOkBtn")?.addEventListener("click", () => {
        if (window.myhomePanelApi?.runAutonomousVerifyLoop) {
          window.myhomePanelApi.runAutonomousVerifyLoop("__CURRENT_RPA__");
        }
      });

      document.getElementById("rpaSaveRecipeBtn")?.addEventListener("click", saveCurrentRpaRecipe);
      document.getElementById("rpaRestoreRecipeBtn")?.addEventListener("click", restoreSelectedRpaRecipe);
      document.getElementById("rpaDeleteRecipeBtn")?.addEventListener("click", deleteSelectedRpaRecipe);
      document.getElementById("rpaExportRecipeBtn")?.addEventListener("click", exportRpaRecipeJson);
      document.getElementById("rpaSaveKnowledgeBtn")?.addEventListener("click", saveRpaRecipeToSupabaseKnowledge);
      document.getElementById("rpaLoadKnowledgeBtn")?.addEventListener("click", loadRpaRecipesFromSupabaseKnowledge);

      const fileInp = document.getElementById("rpaImportFileInput");
      document.getElementById("rpaImportRecipeBtn")?.addEventListener("click", () => fileInp?.click());
      fileInp?.addEventListener("change", (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            importRpaRecipeFromObject(JSON.parse(String(reader.result || "{}")));
          } catch (err) {
            setRpaStatus(`❌ 読込エラー: ${err.message}`, false);
          }
          fileInp.value = "";
        };
        reader.readAsText(f);
      });

      const mmdArea = document.getElementById("rpaMermaidInput");
      if (mmdArea) {
        mmdArea.addEventListener("input", () => {
          mmdArea.dataset.userEdited = "1";
          renderMermaidInteractiveSvg();
        });
      }
      document.getElementById("rpaStepsToMermaidBtn")?.addEventListener("click", () => {
        if (mmdArea) delete mmdArea.dataset.userEdited;
        syncMermaidFromSteps(true);
        setRpaStatus("🔄 今の操作ステップから Mermaid 図を更新したよ！", true);
      });
      document.getElementById("rpaMermaidToStepsBtn")?.addEventListener("click", () => importMermaidToRpaSteps());
      document.getElementById("rpaRunFromMermaidBtn")?.addEventListener("click", () => {
        importMermaidToRpaSteps();
        runAllRpaSteps(rpaState.practiceMode);
      });

      loadRpaRecipesFromStorage();
      renderRpaStepsList();
      syncMermaidFromSteps(true);
    }, 120);
  });

  /* ==================== v4.0.3: テスト用業務HTML ＆ 登録Mermaidサンプルセット ==================== */
  const RPA_SAMPLE_MERMAID_PRESETS = {
    sample_basic_register: {
      name: "📝 基本: 1件フォーム自動登録",
      mermaid: [
        "flowchart TD",
        '  S1["🌐 開く: test_business_app.html"] --> S2["✍️ 入力(#bizItemCode): ORD-2026-001"]',
        '  S2 --> S3["✍️ 入力(#bizItemName): 月次売上CSVクレンジング"]',
        '  S3 --> S4["✍️ 入力(#bizAmount): 50000"]',
        '  S4 --> S5["✍️ 入力(#bizOwner): Gemi"]',
        '  S5 --> S6["🖱️ クリック(#bizSubmitBtn)"]'
      ].join("\n")
    },
    sample_status_relay: {
      name: "🔁 業務リレー: 登録→処理中→完了",
      mermaid: [
        "flowchart TD",
        '  S1["🌐 開く: test_business_app.html"] --> S2["✍️ 入力(#bizItemCode): ORD-2026-002"]',
        '  S2 --> S3["✍️ 入力(#bizItemName): GAS自動連携スクリプト構築"]',
        '  S3 --> S4["✍️ 入力(#bizStatus): 処理中"]',
        '  S4 --> S5["🖱️ クリック(#bizSubmitBtn)"]',
        '  S5 --> S6["⏱️ 待機: 800"]',
        '  S6 --> S7["🖱️ クリック(#bizCompleteLatestBtn)"]'
      ].join("\n")
    },
    sample_safe_guard: {
      name: "🛡️ 安全ガード: 要確認チェック＆仮登録",
      mermaid: [
        "flowchart TD",
        '  S1["🌐 開く: test_business_app.html"] --> S2["✍️ 入力(#bizItemCode): CHK-2026-003"]',
        '  S2 --> S3["✍️ 入力(#bizItemName): 本番デプロイ前チェック"]',
        '  S3 --> S4["✍️ 入力(#bizStatus): 要確認"]',
        '  S4 --> S5["✍️ 入力(#bizMemo): 送信前に目視確認を実施"]',
        '  S5 --> S6["⏱️ 待機: 1500"]',
        '  S6 --> S7["🖱️ クリック(#bizSubmitBtn)"]'
      ].join("\n")
    }
  };

  async function openTestBusinessAppTab() {
    const testUrl = chrome.runtime.getURL("test_business_app.html");
    const allTabs = await chrome.tabs.query({});
    const existing = allTabs.find((t) => t.url && t.url.startsWith(testUrl));
    if (existing) {
      await chrome.tabs.update(existing.id, { active: true });
      await chrome.windows.update(existing.windowId, { focused: true });
      setRpaStatus("🧪 テスト用業務HTMLタブへ切り替えたよ！そのまま練習や安全再生ができるよ", true);
      return existing;
    }
    const created = await chrome.tabs.create({ url: testUrl, active: true });
    setRpaStatus("🧪 テスト用業務HTMLを新しいタブで開いたよ！", true);
    return created;
  }

  async function downloadTestBusinessAppHtml() {
    const testUrl = chrome.runtime.getURL("test_business_app.html");
    const resp = await fetch(testUrl);
    const html = await resp.text();
    const blob = new Blob([html], { type: "text/html;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "myhome_test_business_app.html";
    a.click();
    setRpaStatus("📥 テスト用業務HTMLを1HTMLファイルとして保存したよ（自分のサイトやGASにも貼れるよ！）", true);
  }

  function loadRpaSamplePreset(presetKey) {
    const preset = RPA_SAMPLE_MERMAID_PRESETS[presetKey];
    if (!preset) return;
    const nameEl = document.getElementById("rpaRecipeNameInput");
    if (nameEl) nameEl.value = preset.name;
    rpaState.currentRecipeName = preset.name;
    const area = document.getElementById("rpaMermaidInput");
    if (area) {
      area.dataset.userEdited = "1";
      area.value = preset.mermaid;
    }
    importMermaidToRpaSteps(preset.mermaid);
    setRpaStatus(`📥 サンプル「${preset.name}」を読み込んだよ！テスト用業務HTMLを開いて「🧪 最初から練習」や「▶️ 安全再生」を試してね`, true);
  }

  document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
      document.getElementById("rpaOpenTestAppBtn")?.addEventListener("click", () => {
        openTestBusinessAppTab().catch((e) => setRpaStatus(`❌ 起動エラー: ${e.message}`, false));
      });
      document.getElementById("rpaDownloadTestAppBtn")?.addEventListener("click", () => {
        downloadTestBusinessAppHtml().catch((e) => setRpaStatus(`❌ 保存エラー: ${e.message}`, false));
      });
      document.getElementById("rpaLoadSamplePresetBtn")?.addEventListener("click", () => {
        const sel = document.getElementById("rpaSamplePresetSelect");
        loadRpaSamplePreset(sel ? sel.value : "sample_basic_register");
      });
    }, 80);
  });


  /* ==================== v4.0.4: 画面の入力欄・ボタン自動スキャン ＆ Gemi打ち込み連携 ==================== */
  async function scanCurrentTabFormControls() {
    if (!chrome.scripting || !chrome.scripting.executeScript) {
      throw new Error("scripting 権限が有効になっていません");
    }
    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    let tab = tabs && tabs[0];
    if (!tab || /^(chrome|edge|about):/i.test(tab.url || "")) {
      const all = await chrome.tabs.query({ windowType: "normal" });
      tab = all.find((t) => t.active && !/^(chrome|edge|about):/i.test(t.url || "")) ||
            all.find((t) => !/^(chrome|edge|about):/i.test(t.url || ""));
    }
    if (!tab || !tab.id) {
      throw new Error("スキャンできるWebページタブが見つかりません");
    }

    const res = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const buildSelector = (el, fallbackIdx) => {
          if (el.id) {
            return "#" + el.id;
          }
          const name = el.getAttribute("name");
          const tag = el.tagName.toLowerCase();
          if (name) {
            const same = document.querySelectorAll(`${tag}[name="${name.replace(/"/g, '\\"')}"]`);
            if (same.length === 1) return `${tag}[name="${name}"]`;
          }
          const testId = el.getAttribute("data-testid") || el.getAttribute("data-test");
          if (testId) {
            return `[data-testid="${testId}"]`;
          }
          const aria = el.getAttribute("aria-label");
          if (aria && aria.length <= 40) {
            const sameAria = document.querySelectorAll(`${tag}[aria-label="${aria.replace(/"/g, '\\"')}"]`);
            if (sameAria.length === 1) return `${tag}[aria-label="${aria}"]`;
          }
          const parent = el.parentElement;
          if (parent) {
            const siblings = Array.from(parent.children).filter((c) => c.tagName === el.tagName);
            const pos = siblings.indexOf(el) + 1;
            if (parent.id) return `#${parent.id} > ${tag}:nth-of-type(${pos})`;
          }
          return `${tag}:nth-of-type(${fallbackIdx + 1})`;
        };

        const getLabel = (el) => {
          let lbl = "";
          if (el.id) {
            const labelEl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
            if (labelEl) lbl = labelEl.innerText.trim();
          }
          if (!lbl && el.closest("label")) {
            lbl = el.closest("label").innerText.trim();
          }
          if (!lbl) {
            const td = el.closest("td, th, .form-group, .field, div");
            if (td && td.previousElementSibling) {
              const prevTxt = (td.previousElementSibling.innerText || "").trim();
              if (prevTxt && prevTxt.length <= 40) lbl = prevTxt;
            }
          }
          return (
            lbl ||
            el.getAttribute("aria-label") ||
            el.getAttribute("placeholder") ||
            el.getAttribute("data-placeholder") ||
            el.innerText ||
            el.value ||
            el.getAttribute("name") ||
            el.id ||
            el.tagName.toLowerCase()
          ).replace(/\s+/g, " ").trim().slice(0, 60);
        };

        const isVisible = (el) => {
          const rect = el.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return false;
          const style = window.getComputedStyle(el);
          return style.display !== "none" && style.visibility !== "hidden";
        };

        const inputs = [];
        const buttons = [];
        const seen = new Set();

        document.querySelectorAll('input, textarea, select, [contenteditable="true"], [contenteditable=""], [role="textbox"]').forEach((el, idx) => {
          if (seen.has(el) || !isVisible(el)) return;
          seen.add(el);
          const isEditable = Boolean(el.isContentEditable) || el.getAttribute("contenteditable") === "true" || el.getAttribute("role") === "textbox";
          const tag = el.tagName.toLowerCase();
          const type = isEditable ? "contenteditable" : (el.getAttribute("type") || tag).toLowerCase();
          if (!isEditable && ["hidden", "submit", "button", "reset", "image", "file", "password"].includes(type)) {
            if (type === "submit" || type === "button") {
              buttons.push({
                tag,
                type,
                label: getLabel(el),
                selector: buildSelector(el, idx)
              });
            }
            return;
          }
          if (el.disabled || el.readOnly) return;
          const options = tag === "select"
            ? Array.from(el.options).slice(0, 15).map((o) => o.textContent.trim()).filter(Boolean)
            : [];
          inputs.push({
            tag: isEditable ? "contenteditable" : tag,
            type,
            label: getLabel(el),
            selector: buildSelector(el, idx),
            value: String(isEditable ? (el.innerText || "") : (el.value || "")).slice(0, 80),
            options
          });
        });

        document.querySelectorAll('button, [role="button"]').forEach((el, idx) => {
          if (seen.has(el) || !isVisible(el) || el.disabled) return;
          seen.add(el);
          const lbl = getLabel(el);
          if (!lbl) return;
          buttons.push({
            tag: el.tagName.toLowerCase(),
            type: "button",
            label: lbl,
            selector: buildSelector(el, idx)
          });
        });

        return {
          title: document.title || "",
          url: location.href || "",
          inputs: inputs.slice(0, 35),
          buttons: buttons.slice(0, 20)
        };
      }
    });

    const data = res && res[0] ? res[0].result : null;
    if (!data) throw new Error("画面の入力欄を取得できませんでした");
    return data;
  }

  function formatScannedControlsForGemiPrompt(data) {
    const lines = [
      "【この画面の入力欄へ自動入力したいよ】",
      `ページ: ${data.title || "(無題)"}`,
      `URL: ${data.url || "-"}`,
      "",
      `▼ 入力欄一覧 (${data.inputs.length}件):`
    ];
    if (data.inputs.length === 0) {
      lines.push("  (入力欄が見つかりませんでした)");
    } else {
      data.inputs.forEach((f, i) => {
        const optInfo = f.options && f.options.length ? ` / 選択肢:[${f.options.join(", ")}]` : "";
        const valInfo = f.value ? ` / 現在値:"${f.value}"` : "";
        lines.push(`  ${i + 1}. ${f.selector}  (${f.label} / ${f.type}${optInfo}${valInfo})`);
      });
    }
    if (data.buttons.length > 0) {
      lines.push("", `▼ ボタン一覧 (${data.buttons.length}件):`);
      data.buttons.slice(0, 10).forEach((b, i) => {
        lines.push(`  ${i + 1}. ${b.selector}  (${b.label})`);
      });
    }
    lines.push(
      "",
      "次の内容で自動入力用の Mermaid RPA (flowchart TD) を作って！",
      "（※送信ボタンは念のため最後にするか確認用にしてね）",
      "入れたい内容: "
    );
    return lines.join("\n");
  }

  async function importScannedFieldsToRpaSteps() {
    setRpaStatus("🔍 今の画面の入力欄をスキャンしているよ...", true);
    const data = await scanCurrentTabFormControls();
    if (!data.inputs.length && !data.buttons.length) {
      setRpaStatus("⚠️ この画面では入力欄やボタンが見つからなかったよ", false);
      return;
    }

    const newSteps = [];
    data.inputs.forEach((f) => {
      newSteps.push({
        id: uid("st"),
        type: "fill",
        label: `入力(${f.selector}): ${f.label}`,
        target: f.selector,
        value: f.value || "",
        waitMs: 500
      });
    });
    if (data.buttons.length > 0) {
      const mainBtn = data.buttons[0];
      newSteps.push({
        id: uid("st"),
        type: "click",
        label: `クリック(${mainBtn.selector}): ${mainBtn.label}`,
        target: mainBtn.selector,
        value: "",
        waitMs: 700
      });
    }

    rpaState.steps = newSteps;
    rpaState.activeStepIndex = 0;
    const area = document.getElementById("rpaMermaidInput");
    if (area) delete area.dataset.userEdited;
    renderRpaStepsList();
    syncMermaidFromSteps(true);
    setRpaStatus(`🔍 「${(data.title || "").slice(0, 20)}」から入力欄${data.inputs.length}件・ボタン${data.buttons.length}件を取り込んだよ！`, true);
  }

  async function sendScannedFieldsToGemiChat() {
    setRpaStatus("🔍 入力欄を取得してGemiチャットへ送っているよ...", true);
    const data = await scanCurrentTabFormControls();
    const promptText = formatScannedControlsForGemiPrompt(data);
    const chatInput = document.getElementById("chatInput");
    if (chatInput) {
      chatInput.value = promptText;
      if (typeof switchTab === "function") switchTab("chat");
      chatInput.focus();
      chatInput.setSelectionRange(promptText.length, promptText.length);
    }
    setRpaStatus(`💬 入力欄${data.inputs.length}件をGemiチャット欄へセットしたよ！入れたい内容を書いて送信してね`, true);
  }

  window.myhomeRpaApi = {
    getState: () => rpaState,
    setFlow: (flowObj) => {
      if (!flowObj || !Array.isArray(flowObj.steps)) return;
      rpaState.steps = flowObj.steps.map((s) => ({
        id: s.id || uid("st"),
        type: s.type || "wait",
        label: s.label || "",
        target: s.target || "",
        value: s.value || "",
        waitMs: Number(s.waitMs || 600)
      }));
      if (flowObj.name) {
        rpaState.currentRecipeName = flowObj.name;
        const nameEl = document.getElementById("rpaRecipeNameInput");
        if (nameEl) nameEl.value = flowObj.name;
      }
      if (flowObj.id && !String(flowObj.id).startsWith("builtin_")) {
        rpaState.currentRecipeId = flowObj.id;
      }
      rpaState.activeStepIndex = 0;
      const area = document.getElementById("rpaMermaidInput");
      if (area) delete area.dataset.userEdited;
      renderRpaStepsList();
      syncMermaidFromSteps(true);
    },
    saveCurrentRecipe: () => {
      const btn = document.getElementById("rpaSaveRecipeBtn");
      if (btn) btn.click();
    },
    deleteRecipeById: (id) => {
      if (!id) return;
      rpaState.savedRecipes = rpaState.savedRecipes.filter((r) => r.id !== id);
      persistRpaRecipesToStorage(() => {
        setRpaStatus("🗑 保存済み業務フローを削除したよ", true);
      });
    },
    startNewFlow: () => {
      document.getElementById("rpaNewFlowBtn")?.click();
    },
    startNewEmptyFlow: (name = "") => {
      rpaState.currentRecipeId = "";
      rpaState.currentRecipeName = name || "";
      rpaState.steps = [];
      rpaState.activeStepIndex = -1;
      const nameEl = document.getElementById("rpaRecipeNameInput");
      if (nameEl) nameEl.value = name || "";
      const selEl = document.getElementById("rpaRecipeSelect");
      if (selEl) selEl.value = "";
      const area = document.getElementById("rpaMermaidInput");
      if (area) delete area.dataset.userEdited;
      renderRpaStepsList();
      syncMermaidFromSteps(true);
      syncRecordButtonsUi();
    },
    toggleRecording: toggleRpaRecording,
    saveRecipeWithName: (name) => {
      const nameEl = document.getElementById("rpaRecipeNameInput");
      const cleanName = String(name || "").trim() || rpaState.currentRecipeName || `チャット記録フロー_${new Date().toISOString().slice(5, 16).replace("T", " ")}`;
      if (nameEl) nameEl.value = cleanName;
      rpaState.currentRecipeName = cleanName;
      saveCurrentRpaRecipe();
      return { name: cleanName, stepsCount: rpaState.steps.length, id: rpaState.currentRecipeId };
    },
    syncRecordButtonsUi,
    runAllRpaSteps,
    executeSingleRpaStep,
    runFlow: runAllRpaSteps,
    stop: () => { rpaState.stopRequested = true; },
    async executeStepObj(stepObj) {
      rpaState.steps.push({ id: uid("st"), waitMs: 500, ...stepObj });
      renderRpaStepsList();
      return await executeSingleRpaStep(rpaState.steps.length - 1, false);
    },
    loadStepsAndRun: async (steps, recipeName = "", practiceOnly = false) => {
      if (Array.isArray(steps) && steps.length > 0) {
        rpaState.steps = steps.map((s) => ({ ...s }));
        if (recipeName) {
          rpaState.currentRecipeName = recipeName;
          const nameEl = document.getElementById("rpaRecipeNameInput");
          if (nameEl) nameEl.value = recipeName;
        }
        renderRpaSteps();
      }
      return await runAllRpaSteps(Boolean(practiceOnly), false);
    },
    setStatus: setRpaStatus,
    setBoundRow: (rowObj, label = "") => {
      rpaState.boundRow = rowObj && typeof rowObj === "object" ? { ...rowObj } : null;
      rpaState.boundRowLabel = label || (rowObj && (rowObj.title || rowObj.name || rowObj.id)) || "テーブル行";
      renderBoundRowBanner();
      if (rpaState.boundRow) {
        setRpaStatus(`🧩 差込データをセットしたよ: ${rpaState.boundRowLabel} ({{列名}} で参照可能)`, true);
      }
    },
    clearBoundRow: () => {
      rpaState.boundRow = null;
      rpaState.boundRowLabel = "";
      renderBoundRowBanner();
    },
    getBoundRow: () => rpaState.boundRow,
    applyRowToSteps: (steps, rowObj) => (Array.isArray(steps) ? steps.map((s) => applyRowToStep(s, rowObj)) : []),
    openRowRpaRunnerModal: (rowObj, rowLabel = "") => {
      if (!rowObj || typeof rowObj !== "object") return;
      const cleanEntries = Object.entries(rowObj).filter(([k]) => k !== "__rowIdx");
      const label = rowLabel || rowObj.title || rowObj.name || rowObj.id || "選択データ";
      const candidates = [];

      if (window.myhomeLocalIdeApi && typeof window.myhomeLocalIdeApi.getActiveRpaCandidate === "function") {
        const ideCand = window.myhomeLocalIdeApi.getActiveRpaCandidate();
        if (ideCand) {
          candidates.push({
            id: "__ide_active__",
            label: `📁 IDE開中: ${ideCand.name}`,
            kind: ideCand.kind,
            steps: ideCand.steps || null,
            mermaidBody: ideCand.mermaidBody || ""
          });
        }
      }

      if (rpaState.steps && rpaState.steps.length > 0) {
        candidates.push({
          id: "__current_rpa__",
          label: `🎬 現在のRPAタブ: ${rpaState.currentRecipeName || "編集中の手順"} (${rpaState.steps.length}手)`,
          kind: "steps",
          steps: rpaState.steps
        });
      }

      (rpaState.savedRecipes || []).forEach((rec) => {
        if (rec && Array.isArray(rec.steps) && rec.steps.length > 0) {
          candidates.push({
            id: `recipe:${rec.id}`,
            label: `💾 保存済: ${rec.name} (${rec.steps.length}手)`,
            kind: "steps",
            steps: rec.steps
          });
        }
      });

      const previewRowsHtml = cleanEntries.slice(0, 10).map(([k, v]) => {
        const valStr = v === null || v === undefined ? "" : (typeof v === "object" ? JSON.stringify(v) : String(v));
        const shortVal = valStr.length > 48 ? valStr.slice(0, 48) + "…" : valStr;
        return `<div style="display:flex; gap:6px; font-size:11px; border-bottom:1px dashed #e2e8f0; padding:2px 0;"><code style="color:#0f766e; font-weight:700; white-space:nowrap;">{{${escHtml(k)}}}</code><span style="color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(shortVal)}</span></div>`;
      }).join("");

      const optionsHtml = candidates.map((c, idx) => `<option value="${idx}">${escHtml(c.label)}</option>`).join("");

      if (typeof openMyhomeModal !== "function") {
        window.myhomeRpaApi.setBoundRow(rowObj, label);
        return;
      }

      openMyhomeModal({
        title: "🧩 テーブル行 × RPA 差し込み実行",
        bodyHtml: `
          <p style="margin:0 0 6px; font-size:11.5px;">この行の値を <code>{{列名}}</code> に流し込んでブラウザへ入力・実行するよ！</p>
          <div style="max-height:150px; overflow-y:auto; background:#f8fafc; border:1px solid #cbd5e1; border-radius:6px; padding:6px 8px; margin-bottom:8px;">
            ${previewRowsHtml || "<div style='font-size:11px; color:#64748b;'>列データがありません</div>"}
          </div>
          <label style="display:block; font-size:11px; font-weight:700; margin-bottom:3px;">実行するRPAマクロを選択:</label>
          <select id="rpaRowBindCandidateSel" style="width:100%; font-size:11.5px; padding:5px; border-radius:6px; border:1px solid #cbd5e1; margin-bottom:8px;">
            ${optionsHtml || "<option value=''>（先にIDEやRPAタブでマクロを用意してね）</option>"}
          </select>
          <label style="display:flex; align-items:center; gap:6px; font-size:11px; cursor:pointer;">
            <input type="checkbox" id="rpaRowBindPracticeCheck" />
            <span>🧪 まずは練習ハイライトだけで確認する（入力・クリックしない）</span>
          </label>
        `,
        confirmText: "🎬 このデータで実行する",
        showConfirm: candidates.length > 0,
        onConfirm: () => {
          const selEl = document.getElementById("rpaRowBindCandidateSel");
          const pracEl = document.getElementById("rpaRowBindPracticeCheck");
          const candIdx = parseInt(selEl ? selEl.value : "0", 10);
          const cand = candidates[candIdx];
          if (!cand) return;
          const practiceOnly = Boolean(pracEl && pracEl.checked);
          window.myhomeRpaApi.setBoundRow(rowObj, label);
          if (cand.kind === "mermaid" && typeof window.runMermaidInRpa === "function") {
            window.runMermaidInRpa(cand.mermaidBody, practiceOnly, false);
          } else if (Array.isArray(cand.steps)) {
            if (cand.id !== "__current_rpa__") {
              window.myhomeRpaApi.setFlow({ name: `${cand.label.replace(/^[^:]+:\s*/, "")} [${label}]`, steps: cand.steps });
            }
            setTimeout(() => {
              runAllRpaSteps(practiceOnly);
            }, 80);
          }
        }
      });
    }
  };


  /* ==================== 📐 Mermaid ER図 (erDiagram) 軽量SVGパーサ & DuckDB連携 (v4.0.85) ==================== */
  function parseMermaidErDiagram(code) {
    const text = String(code || "");
    const entitiesMap = new Map();
    const relations = [];

    function ensureEntity(name) {
      const clean = String(name || "").trim().replace(/^["`]|["`]$/g, "");
      if (!clean) return null;
      if (!entitiesMap.has(clean)) {
        entitiesMap.set(clean, { name: clean, fields: [], isView: /^rel_/i.test(clean) });
      }
      return entitiesMap.get(clean);
    }

    const lines = text.split(/\r?\n/);
    let currentEntity = null;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || /^%%/.test(line) || /^erDiagram\b/i.test(line)) continue;

      if (currentEntity) {
        if (line === "}") {
          currentEntity = null;
          continue;
        }
        // type name [PK|FK|UK] ["comment"]
        const fm = line.match(/^([A-Za-z0-9_\-\[\]()]+)\s+([A-Za-z0-9_\-$]+)(?:\s+([A-Za-z,]+))?(?:\s+"([^"]*)")?/);
        if (fm) {
          const keyBadge = fm[3] ? fm[3].toUpperCase() : "";
          currentEntity.fields.push({
            type: fm[1],
            name: fm[2],
            key: /^(PK|FK|UK)/i.test(keyBadge) ? keyBadge : "",
            comment: fm[4] || ""
          });
        }
        continue;
      }

      // ENTITY {
      const blockStart = line.match(/^([A-Za-z0-9_\-"`]+)\s*\{$/);
      if (blockStart) {
        currentEntity = ensureEntity(blockStart[1]);
        continue;
      }

      // ENTITY1 ||--o{ ENTITY2 : "label"
      const relM = line.match(/^([A-Za-z0-9_\-"`]+)\s+([|o}]{1,2}(?:--|\.\.)[|o{]{1,2})\s+([A-Za-z0-9_\-"`]+)\s*(?::\s*"?([^"]*)"?)?$/);
      if (relM) {
        const left = ensureEntity(relM[1]);
        const right = ensureEntity(relM[3]);
        if (left && right) {
          relations.push({
            from: left.name,
            card: relM[2],
            to: right.name,
            label: (relM[4] || "").trim(),
            dashed: relM[2].includes("..")
          });
        }
      }
    }

    return {
      entities: Array.from(entitiesMap.values()),
      relations
    };
  }

  function buildErSvgMarkup(code, opts = {}) {
    const { entities, relations } = parseMermaidErDiagram(code);
    if (!entities.length) {
      return {
        svgHtml: `<div style="font-size:11px; color:#64748b; padding:10px; text-align:center;">erDiagram が見つからないか、エンティティが0件です</div>`,
        entityCount: 0,
        relationCount: 0
      };
    }

    const cols = Math.max(1, Number(opts.cols || (entities.length >= 5 ? 2 : 2)));
    const boxW = Number(opts.boxW || 195);
    const gapX = Number(opts.gapX || 52);
    const gapY = Number(opts.gapY || 34);
    const padX = 16;
    const padY = 16;
    const headerH = 26;
    const rowH = 17;
    const maxFields = Number(opts.maxFields || 8);

    // 各エンティティの高さ計算
    const boxMeta = entities.map((ent) => {
      const visibleFields = ent.fields.slice(0, maxFields);
      const hasMore = ent.fields.length > maxFields;
      const bodyRows = Math.max(1, visibleFields.length + (hasMore ? 1 : 0));
      const h = headerH + bodyRows * rowH + 6;
      return { ent, visibleFields, hasMore, h };
    });

    // 行ごとに最大高さを揃えて配置
    const rowHeights = [];
    for (let i = 0; i < boxMeta.length; i += cols) {
      let maxH = 0;
      for (let c = 0; c < cols && i + c < boxMeta.length; c++) {
        maxH = Math.max(maxH, boxMeta[i + c].h);
      }
      rowHeights.push(maxH);
    }

    const posMap = new Map();
    let curY = padY;
    for (let r = 0; r < rowHeights.length; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        if (idx >= boxMeta.length) break;
        const m = boxMeta[idx];
        const x = padX + c * (boxW + gapX);
        const y = curY;
        posMap.set(m.ent.name, {
          ...m,
          x,
          y,
          w: boxW,
          cx: x + boxW / 2,
          cy: y + m.h / 2
        });
      }
      curY += rowHeights[r] + gapY;
    }

    const svgW = padX * 2 + Math.min(cols, entities.length) * boxW + Math.max(0, Math.min(cols, entities.length) - 1) * gapX;
    const svgH = Math.max(120, curY - gapY + padY);

    // リレーション線描画
    let relSvg = "";
    relations.forEach((rel, rIdx) => {
      const p1 = posMap.get(rel.from);
      const p2 = posMap.get(rel.to);
      if (!p1 || !p2) return;

      let x1 = p1.cx, y1 = p1.cy, x2 = p2.cx, y2 = p2.cy;
      if (Math.abs(p1.y - p2.y) < 10) {
        // 同じ行: 左右の辺を結ぶ
        if (p1.x < p2.x) {
          x1 = p1.x + p1.w;
          x2 = p2.x;
        } else {
          x1 = p1.x;
          x2 = p2.x + p2.w;
        }
        y1 = p1.y + headerH / 2 + 10;
        y2 = p2.y + headerH / 2 + 10;
      } else {
        // 異なる行: 上下の辺または外周カーブ
        if (p1.y < p2.y) {
          y1 = p1.y + p1.h;
          y2 = p2.y;
        } else {
          y1 = p1.y;
          y2 = p2.y + p2.h;
        }
      }

      const midX = (x1 + x2) / 2;
      const midY = (y1 + y2) / 2;
      const curveOffset = (rIdx % 2 === 0 ? 1 : -1) * (x1 === x2 ? 26 : 0);
      const d = `M ${x1} ${y1} Q ${midX + curveOffset} ${midY} ${x2} ${y2}`;
      const strokeColor = rel.dashed ? "#6366f1" : "#0d9488";
      const dashAttr = rel.dashed ? `stroke-dasharray="4 3"` : "";

      relSvg += `<path d="${d}" fill="none" stroke="${strokeColor}" stroke-width="1.8" ${dashAttr} marker-start="url(#erOne)" marker-end="url(#erMany)" />`;

      if (rel.label) {
        const lbl = rel.label.length > 18 ? rel.label.slice(0, 17) + "…" : rel.label;
        const lblW = Math.max(40, lbl.length * 6.5 + 10);
        const lx = midX + curveOffset * 0.5;
        const ly = midY;
        relSvg += `
          <rect x="${lx - lblW / 2}" y="${ly - 9}" width="${lblW}" height="16" rx="8" fill="#ffffff" stroke="${strokeColor}" stroke-width="1" />
          <text x="${lx}" y="${ly + 2.5}" text-anchor="middle" font-size="9" font-weight="700" fill="#334155">${escHtml(lbl)}</text>
        `;
      }
    });

    // エンティティ箱描画
    let boxesSvg = "";
    posMap.forEach((m) => {
      const ent = m.ent;
      const headBg = ent.isView ? "#6366f1" : "#0f766e";
      const borderCol = ent.isView ? "#818cf8" : "#0d9488";
      const titleIcon = ent.isView ? "🔗 " : "🦆 ";
      const shortTitle = ent.name.length > 22 ? ent.name.slice(0, 21) + "…" : ent.name;

      let fieldsSvg = "";
      if (m.visibleFields.length === 0) {
        fieldsSvg = `<text x="${m.x + 8}" y="${m.y + headerH + 14}" font-size="9.5" fill="#94a3b8">(カラム定義なし)</text>`;
      } else {
        m.visibleFields.forEach((fld, fIdx) => {
          const fy = m.y + headerH + 14 + fIdx * rowH;
          const keyTag = fld.key ? `[${fld.key}] ` : "";
          const fldText = `${keyTag}${fld.name}`;
          const shortFld = fldText.length > 18 ? fldText.slice(0, 17) + "…" : fldText;
          const typeStr = fld.type.length > 9 ? fld.type.slice(0, 8) + "…" : fld.type;
          fieldsSvg += `
            <text x="${m.x + 8}" y="${fy}" font-size="9.5" font-weight="${fld.key ? "700" : "500"}" fill="${fld.key ? "#b45309" : "#1e293b"}">${escHtml(shortFld)}</text>
            <text x="${m.x + m.w - 8}" y="${fy}" text-anchor="end" font-size="8.5" fill="#64748b">${escHtml(typeStr)}</text>
          `;
        });
        if (m.hasMore) {
          const fy = m.y + headerH + 14 + m.visibleFields.length * rowH;
          fieldsSvg += `<text x="${m.x + 8}" y="${fy}" font-size="9" fill="#64748b">... 他 ${ent.fields.length - maxFields} 列</text>`;
        }
      }

      boxesSvg += `
        <g class="mmd-er-entity" data-entity="${escHtml(ent.name)}" style="cursor:pointer;">
          <rect x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" rx="7" fill="#ffffff" stroke="${borderCol}" stroke-width="1.6" />
          <path d="M ${m.x} ${m.y + 7} Q ${m.x} ${m.y} ${m.x + 7} ${m.y} L ${m.x + m.w - 7} ${m.y} Q ${m.x + m.w} ${m.y} ${m.x + m.w} ${m.y + 7} L ${m.x + m.w} ${m.y + headerH} L ${m.x} ${m.y + headerH} Z" fill="${headBg}" />
          <text x="${m.x + 8}" y="${m.y + 17}" font-size="10.5" font-weight="700" fill="#ffffff">${escHtml(titleIcon + shortTitle)}</text>
          ${fieldsSvg}
        </g>
      `;
    });

    const maxCssW = opts.maxCssWidth || "100%";
    const svgHtml = `
      <svg width="100%" viewBox="0 0 ${svgW} ${svgH}" style="display:block; max-width:${maxCssW}; margin:0 auto; background:#f8fafc; border-radius:8px; border:1px solid #e2e8f0;">
        <defs>
          <marker id="erOne" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto">
            <line x1="4" y1="1" x2="4" y2="7" stroke="#0d9488" stroke-width="1.6" />
          </marker>
          <marker id="erMany" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
            <path d="M0,1 L8,5 L0,9" fill="none" stroke="#0d9488" stroke-width="1.4" />
            <circle cx="2" cy="5" r="1.5" fill="#ffffff" stroke="#0d9488" stroke-width="1" />
          </marker>
        </defs>
        ${relSvg}
        ${boxesSvg}
      </svg>
    `;

    return {
      svgHtml,
      entityCount: entities.length,
      relationCount: relations.length
    };
  }

  function renderMermaidErSvg(code, containerEl, opts = {}) {
    if (!containerEl) return { entityCount: 0, relationCount: 0 };
    const res = buildErSvgMarkup(code, opts);
    containerEl.innerHTML = res.svgHtml;
    if (typeof opts.onEntityClick === "function") {
      containerEl.querySelectorAll(".mmd-er-entity").forEach((g) => {
        g.addEventListener("click", () => {
          const name = g.getAttribute("data-entity");
          if (name) opts.onEntityClick(name);
        });
      });
    }
    return res;
  }

  function buildErDiagramFromDuckDb() {
    const csvApi = window.myhomeCsvPlugin;
    if (!csvApi || typeof csvApi.listTables !== "function") {
      return "erDiagram\n  NO_TABLES {\n    string info \"DuckDBテーブル未登録\"\n  }";
    }
    const tables = csvApi.listTables() || [];
    if (!tables.length) {
      return "erDiagram\n  EMPTY_DUCKDB {\n    string info \"CSVやナレッジを登録してね\"\n  }";
    }

    const lines = ["erDiagram"];
    const tableSet = new Set();

    tables.forEach((t) => {
      const safeName = String(t.name || "table").replace(/[^A-Za-z0-9_]/g, "_");
      tableSet.add(safeName);
      lines.push(`  ${safeName} {`);
      const cols = Array.isArray(t.columns) ? t.columns : [];
      if (cols.length === 0) {
        lines.push(`    string data`);
      } else {
        cols.slice(0, 10).forEach((c, idx) => {
          const safeCol = String(c || `col_${idx}`).replace(/[^A-Za-z0-9_]/g, "_");
          const isPk = idx === 0 && /^(id|node_uid|relation_name|family_id)$/i.test(safeCol);
          const isFk = !isPk && /(_id|_uid|script_id|path_or_id)$/i.test(safeCol);
          const badge = isPk ? " PK" : (isFk ? " FK" : "");
          lines.push(`    varchar ${safeCol}${badge}`);
        });
      }
      lines.push("  }");
    });

    const relAdded = new Set();
    // 1. duckdb_relations メタテーブルから明示リレーションを取得
    const relTbl = typeof csvApi.getTableData === "function" ? csvApi.getTableData("duckdb_relations") : null;
    if (relTbl && Array.isArray(relTbl.rows)) {
      relTbl.rows.forEach((r) => {
        const l = String(r.left_table || "").replace(/[^A-Za-z0-9_]/g, "_");
        const rt = String(r.right_table || "").replace(/[^A-Za-z0-9_]/g, "_");
        const lbl = String(r.left_key || r.relation_name || "join").replace(/"/g, "'");
        if (l && rt && tableSet.has(l) && tableSet.has(rt)) {
          const sig = `${l}->${rt}:${lbl}`;
          if (!relAdded.has(sig)) {
            relAdded.add(sig);
            lines.push(`  ${l} ||--o{ ${rt} : "${lbl}"`);
          }
        }
      });
    }

    // 2. 共通キー列名によるリレーション推論（明示リレーションが少ない場合の補助）
    const keyOwners = new Map();
    tables.forEach((t) => {
      const safeName = String(t.name || "").replace(/[^A-Za-z0-9_]/g, "_");
      if (safeName === "duckdb_relations") return;
      (t.columns || []).forEach((c) => {
        const sc = String(c || "").replace(/[^A-Za-z0-9_]/g, "_");
        if (/^(script_id|path_or_id|family_id|root_id|project_id|agent_id)$/i.test(sc)) {
          if (!keyOwners.has(sc)) keyOwners.set(sc, []);
          keyOwners.get(sc).push(safeName);
        }
      });
    });
    keyOwners.forEach((owners, keyName) => {
      if (owners.length >= 2) {
        const base = owners[0];
        for (let i = 1; i < owners.length && i <= 3; i++) {
          const target = owners[i];
          const sig = `${base}->${target}:${keyName}`;
          const revSig = `${target}->${base}:${keyName}`;
          if (!relAdded.has(sig) && !relAdded.has(revSig)) {
            relAdded.add(sig);
            lines.push(`  ${base} ||..o{ ${target} : "${keyName}"`);
          }
        }
      }
    });

    return lines.join("\n");
  }

  window.myhomeMermaidEr = {
    parseMermaidErDiagram,
    buildErSvgMarkup,
    renderMermaidErSvg,
    buildErDiagramFromDuckDb
  };

  window.scanCurrentTabFormControls = scanCurrentTabFormControls;
  window.formatScannedControlsForGemiPrompt = formatScannedControlsForGemiPrompt;
  window.runMermaidInRpa = function (mermaidCode, practiceOnly = true, switchToRpaTab = true) {
    if (switchToRpaTab && typeof switchTab === "function") {
      switchTab("rpa");
    }
    const area = document.getElementById("rpaMermaidInput");
    if (area) {
      area.dataset.userEdited = "1";
      area.value = String(mermaidCode || "").trim();
    }
    importMermaidToRpaSteps(String(mermaidCode || "").trim());
    setTimeout(() => {
      runAllRpaSteps(Boolean(practiceOnly));
    }, 150);
  };

  document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
      document.getElementById("rpaScanPageFieldsBtn")?.addEventListener("click", () => {
        importScannedFieldsToRpaSteps().catch((e) => setRpaStatus(`❌ スキャンエラー: ${e.message}`, false));
      });
      document.getElementById("rpaSendFieldsToChatBtn")?.addEventListener("click", () => {
        sendScannedFieldsToGemiChat().catch((e) => setRpaStatus(`❌ スキャンエラー: ${e.message}`, false));
      });
    }, 100);
  });
})();
