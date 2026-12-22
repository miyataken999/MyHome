/* ==================== v4.0.38: チャット連動 RPA自動入力（クリックでセレクター取得→GenAIが内容生成して自動入力） ==================== */
(function () {
  let isChatRpaAutoFillOn = false;
  let isGeneratingAndFilling = false;
  let lastHandledKey = "";
  let lastHandledAt = 0;
  let initialized = false;
  let isPickSelectionMode = false;
  let activePickTabId = null;

  function getStatusEl() {
    return document.getElementById("chatRpaAutoFillStatus");
  }

  function setAutoFillStatus(msg, color = "#78716c") {
    const el = getStatusEl();
    if (!el) return;
    el.textContent = msg;
    el.style.color = color;
  }

  async function getActiveNormalTabSafe() {
    if (window.myhomePanelApi && typeof window.myhomePanelApi.getActiveTab === "function") {
      return await window.myhomePanelApi.getActiveTab();
    }
    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return tabs && tabs[0] ? tabs[0] : null;
  }

  function isRestrictedUrl(url) {
    return /^(chrome|edge|about|chrome-extension|devtools|view-source):/i.test(url || "") ||
      /^https:\/\/(chrome\.google\.com\/webstore|chromewebstore\.google\.com)/i.test(url || "");
  }

  async function injectClickWatcherIntoTab(tabId) {
    if (!tabId) return { ok: false, reason: "no_tab" };
    try {
      const tab = await chrome.tabs.get(tabId);
      if (!tab || isRestrictedUrl(tab.url)) {
        return { ok: false, reason: "restricted_url" };
      }
      await chrome.scripting.executeScript({
        target: { tabId },
        func: () => {
          if (window.__myhomeChatRpaClickFillActive) return;
          window.__myhomeChatRpaClickFillActive = true;

          // バッジ表示
          let badge = document.getElementById("__myhome_chat_rpa_badge");
          if (!badge) {
            badge = document.createElement("div");
            badge.id = "__myhome_chat_rpa_badge";
            badge.style.cssText =
              "position:fixed;top:12px;right:12px;z-index:2147483647;background:#d97706;color:#fff;font-family:sans-serif;font-size:12px;font-weight:700;padding:6px 12px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,0.28);pointer-events:none;transition:all 0.2s;";
            document.body.appendChild(badge);
          }
          badge.textContent = "🎯 Gemi自動入力ON（入力欄をクリックしてね）";
          badge.style.background = "#d97706";

          const isTargetInput = (el) => {
            if (!el || el.nodeType !== 1) return false;
            const tag = el.tagName.toLowerCase();
            if (tag === "textarea" || tag === "select") return !el.disabled && !el.readOnly;
            if (tag === "input") {
              const t = (el.getAttribute("type") || "text").toLowerCase();
              if (["hidden", "submit", "button", "reset", "image", "file", "password"].includes(t)) return false;
              return !el.disabled && !el.readOnly;
            }
            if (el.isContentEditable || el.getAttribute("contenteditable") === "true" || el.getAttribute("role") === "textbox") {
              return true;
            }
            return false;
          };

          const buildUniqueSelector = (el) => {
            if (el.id) {
              const idSel = `#${CSS.escape(el.id)}`;
              try {
                if (document.querySelectorAll(idSel).length === 1) return idSel;
              } catch (_) {}
            }
            const tag = el.tagName.toLowerCase();
            const attrs = ["name", "data-testid", "aria-label", "placeholder"];
            for (const attr of attrs) {
              const val = el.getAttribute(attr);
              if (val) {
                const attrSel = `${tag}[${attr}="${val.replace(/"/g, '\\"')}"]`;
                try {
                  if (document.querySelectorAll(attrSel).length === 1) return attrSel;
                } catch (_) {}
              }
            }
            // 階層パスで一意セレクターを生成
            const parts = [];
            let cur = el;
            while (cur && cur.nodeType === 1 && cur !== document.body && parts.length < 6) {
              const cTag = cur.tagName.toLowerCase();
              if (cur.id) {
                parts.unshift(`#${CSS.escape(cur.id)}`);
                break;
              }
              let nth = 1;
              let sib = cur.previousElementSibling;
              while (sib) {
                if (sib.tagName === cur.tagName) nth++;
                sib = sib.previousElementSibling;
              }
              parts.unshift(`${cTag}:nth-of-type(${nth})`);
              const testSel = parts.join(" > ");
              try {
                if (document.querySelectorAll(testSel).length === 1) return testSel;
              } catch (_) {}
              cur = cur.parentElement;
            }
            return parts.join(" > ") || tag;
          };

          const collectNearbyText = (el) => {
            const texts = [];
            if (el.id) {
              try {
                const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
                if (lbl && lbl.innerText) texts.push(lbl.innerText.trim());
              } catch (_) {}
            }
            const parentLbl = el.closest("label");
            if (parentLbl && parentLbl.innerText) {
              texts.push(parentLbl.innerText.trim());
            }
            // 親コンテナ（行・グループ）から見出しや説明文を取得
            const container = el.closest("tr, .form-group, .field, .input-group, section, li, dd, div");
            if (container) {
              const clone = container.cloneNode(true);
              clone.querySelectorAll("input, textarea, select, button, script, style").forEach((n) => n.remove());
              const raw = (clone.innerText || clone.textContent || "").replace(/\s+/g, " ").trim();
              if (raw) texts.push(raw.slice(0, 140));
            }
            // 直前の兄弟テキスト/見出し
            let prev = el.previousElementSibling;
            if (prev && prev.innerText) {
              texts.push(prev.innerText.replace(/\s+/g, " ").trim().slice(0, 80));
            }
            return [...new Set(texts.filter(Boolean))].join(" / ").slice(0, 220);
          };

          window.__myhomeChatRpaClickHandler = (e) => {
            if (!window.__myhomeChatRpaClickFillActive) return;
            const el = e.target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""], [role="textbox"]') || e.target;
            if (!isTargetInput(el)) return;

            const selector = buildUniqueSelector(el);
            const tag = el.tagName.toLowerCase();
            const isEditable = Boolean(el.isContentEditable) || el.getAttribute("contenteditable") === "true" || el.getAttribute("role") === "textbox";
            const type = isEditable ? "contenteditable" : (el.getAttribute("type") || tag).toLowerCase();
            const label = collectNearbyText(el);
            const placeholder = el.getAttribute("placeholder") || el.getAttribute("data-placeholder") || "";
            const ariaLabel = el.getAttribute("aria-label") || "";
            const maxLength = el.getAttribute("maxlength") || "";
            const currentValue = isEditable ? (el.innerText || el.textContent || "") : (el.value || "");
            const options = tag === "select"
              ? Array.from(el.options || []).slice(0, 30).map((o) => ({
                  value: o.value,
                  text: (o.text || "").trim()
                }))
              : [];

            // 一時ハイライト
            const prevOutline = el.style.outline;
            const prevOffset = el.style.outlineOffset;
            el.dataset.__myhomePrevOutline = prevOutline || "";
            el.dataset.__myhomePrevOffset = prevOffset || "";
            el.style.outline = "3px solid #f97316";
            el.style.outlineOffset = "2px";

            const b = document.getElementById("__myhome_chat_rpa_badge");
            if (b) {
              b.style.background = "#0284c7";
              b.textContent = `⏳ GenAIが考え中: ${(label || placeholder || selector).slice(0, 22)}...`;
            }

            chrome.runtime.sendMessage({
              type: "MYHOME_CHAT_RPA_CLICKED_INPUT",
              fieldInfo: {
                pageTitle: document.title || "",
                pageUrl: location.href || "",
                selector,
                tag: isEditable ? "contenteditable" : tag,
                type,
                id: el.id || "",
                name: el.getAttribute("name") || "",
                label,
                placeholder,
                ariaLabel,
                maxLength,
                currentValue: String(currentValue).slice(0, 200),
                options
              }
            });
          };

          document.addEventListener("click", window.__myhomeChatRpaClickHandler, true);
        }
      });
      return { ok: true };
    } catch (err) {
      console.warn("injectClickWatcherIntoTab error:", err);
      return { ok: false, reason: err?.message || "inject_error" };
    }
  }

  async function removeClickWatcherFromTab(tabId) {
    if (!tabId) return;
    try {
      const tab = await chrome.tabs.get(tabId);
      if (!tab || isRestrictedUrl(tab.url)) return;
      await chrome.scripting.executeScript({
        target: { tabId },
        func: () => {
          window.__myhomeChatRpaClickFillActive = false;
          if (window.__myhomeChatRpaClickHandler) {
            document.removeEventListener("click", window.__myhomeChatRpaClickHandler, true);
            window.__myhomeChatRpaClickHandler = null;
          }
          const badge = document.getElementById("__myhome_chat_rpa_badge");
          if (badge) badge.remove();
        }
      });
    } catch (_) {}
  }

  async function fillGeneratedTextIntoTab(tabId, selector, valueText) {
    const res = await chrome.scripting.executeScript({
      target: { tabId },
      args: [selector, valueText],
      func: (sel, val) => {
        const el = document.querySelector(sel);
        if (!el) return { ok: false, reason: `要素が見つかりません: ${sel}` };

        const isEditable =
          Boolean(el.isContentEditable) ||
          el.getAttribute("contenteditable") === "true" ||
          el.getAttribute("role") === "textbox";

        el.focus();

        if (isEditable) {
          try {
            document.execCommand("selectAll", false, null);
            const ok = document.execCommand("insertText", false, val);
            if (!ok) el.innerText = val;
          } catch (_) {
            el.innerText = val;
          }
          try {
            el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: val }));
          } catch (_) {
            el.dispatchEvent(new Event("input", { bubbles: true }));
          }
          el.dispatchEvent(new Event("change", { bubbles: true }));
        } else if (el.tagName === "SELECT") {
          const opts = Array.from(el.options || []);
          const exactVal = opts.find((o) => o.value === val);
          const exactTxt = opts.find((o) => (o.text || "").trim() === val.trim());
          const partialTxt = opts.find((o) => (o.text || "").includes(val.trim()) || val.includes((o.text || "").trim()));
          const chosen = exactVal || exactTxt || partialTxt;
          if (chosen) {
            el.value = chosen.value;
          } else {
            el.value = val;
          }
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
        } else if (el.tagName === "INPUT" && ["checkbox", "radio"].includes((el.type || "").toLowerCase())) {
          const wantChecked = /^(true|1|yes|on|はい|チェック)$/i.test(String(val).trim());
          if (el.checked !== wantChecked) {
            el.click();
          }
        } else {
          const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
          const desc = Object.getOwnPropertyDescriptor(proto, "value");
          if (desc && desc.set) desc.set.call(el, val);
          else el.value = val;
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
        }

        // 完了ハイライト（緑）
        el.style.outline = "3px solid #10b981";
        el.style.outlineOffset = "2px";
        setTimeout(() => {
          el.style.outline = el.dataset.__myhomePrevOutline || "";
          el.style.outlineOffset = el.dataset.__myhomePrevOffset || "";
        }, 1600);

        const badge = document.getElementById("__myhome_chat_rpa_badge");
        if (badge) {
          badge.style.background = "#059669";
          badge.textContent = "✅ 入力完了！（次の入力欄をクリックしてね）";
          setTimeout(() => {
            if (window.__myhomeChatRpaClickFillActive && badge) {
              badge.style.background = "#d97706";
              badge.textContent = "🎯 Gemi自動入力ON（入力欄をクリックしてね）";
            }
          }, 2200);
        }

        return { ok: true, mode: isEditable ? "contenteditable" : el.tagName.toLowerCase() };
      }
    });
    return res && res[0] ? res[0].result : { ok: false, reason: "実行結果が空です" };
  }

  function cleanGeneratedFieldText(rawText) {
    let s = String(rawText || "").trim();
    // コードブロックで囲まれてしまった場合は中身だけ取り出す
    const fenced = s.match(/^```(?:\w+)?\s*\n?([\s\S]*?)\n?```$/);
    if (fenced) {
      s = fenced[1].trim();
    }
    // 前後の不要なダブルクォートのみ外す
    if (s.length >= 2 && s.startsWith('"') && s.endsWith('"') && !s.slice(1, -1).includes('"')) {
      s = s.slice(1, -1).trim();
    }
    return s;
  }

  async function handleClickedInputField(fieldInfo, senderTabId) {
    if (!isChatRpaAutoFillOn || !fieldInfo) return;

    const dedupKey = `${senderTabId}:${fieldInfo.selector}`;
    const now = Date.now();
    if (dedupKey === lastHandledKey && now - lastHandledAt < 900) return;
    if (isGeneratingAndFilling) {
      setAutoFillStatus("⏳ 前の入力欄を処理中だよ…", "#0284c7");
      return;
    }

    lastHandledKey = dedupKey;
    lastHandledAt = now;
    isGeneratingAndFilling = true;

    const api = window.myhomePanelApi;
    if (!api || typeof api.generateRpaFieldText !== "function") {
      isGeneratingAndFilling = false;
      return;
    }

    const labelDisplay = fieldInfo.label || fieldInfo.ariaLabel || fieldInfo.placeholder || fieldInfo.name || fieldInfo.selector;
    setAutoFillStatus(`⏳ 「${labelDisplay.slice(0, 18)}」の入力内容を生成中…`, "#0284c7");

    try {
      const userHint = (document.getElementById("chatInput")?.value || "").trim();
      const optionsText =
        fieldInfo.options && fieldInfo.options.length > 0
          ? `\n- 選択肢一覧: ${fieldInfo.options.map((o) => `${o.text}(value=${o.value})`).join(", ")}`
          : "";

      const prompt = [
        "【RPA自動入力専用モード】",
        "ユーザーが現在開いている画面の入力ボックスをクリックしました。",
        "この入力欄の説明・周辺テキスト・確定記憶・ユーザー指示をもとに、この欄にそのまま入力する最適な内容だけを1つ出力してください。",
        "",
        "【厳守ルール】",
        "- 挨拶、前置き、解説、Markdown装飾やコードブロック（```）は一切出力せず、入力欄に入れるテキスト本体のみを出力すること。",
        "- maxlength が指定されている場合はその文字数以内に収めること。",
        "- select（選択肢）の場合は、選択肢一覧から最も適切な option の value（または表示テキスト）のみを1つ出力すること。",
        "",
        "【対象ページ】",
        `- タイトル: ${fieldInfo.pageTitle}`,
        `- URL: ${fieldInfo.pageUrl}`,
        "",
        userHint ? `【ユーザーの指示・テーマ（チャット入力欄）】\n${userHint}\n` : "",
        "【クリックされた入力欄】",
        `- セレクター: ${fieldInfo.selector}`,
        `- タグ/種別: ${fieldInfo.tag} (${fieldInfo.type})`,
        `- 項目ラベル/周辺説明: ${fieldInfo.label || "(なし)"}`,
        `- placeholder: ${fieldInfo.placeholder || "(なし)"}`,
        `- aria-label: ${fieldInfo.ariaLabel || "(なし)"}`,
        `- maxlength: ${fieldInfo.maxLength || "(指定なし)"}`,
        `- 現在の値: ${fieldInfo.currentValue || "(空)"}` + optionsText
      ]
        .filter(Boolean)
        .join("\n");

      const rawReply = await api.generateRpaFieldText(prompt);
      const cleanVal = cleanGeneratedFieldText(rawReply);

      if (!cleanVal) {
        throw new Error("GenAIの生成結果が空でした");
      }

      const targetTabId = senderTabId || (await getActiveNormalTabSafe())?.id;
      if (!targetTabId) throw new Error("対象タブが見つかりません");

      const fillRes = await fillGeneratedTextIntoTab(targetTabId, fieldInfo.selector, cleanVal);
      if (!fillRes || !fillRes.ok) {
        throw new Error(fillRes?.reason || "要素への入力に失敗しました");
      }

      setAutoFillStatus(`✅ 入力完了: ${fieldInfo.selector.slice(0, 22)}`, "#059669");
      if (typeof api.recordAuditLog === "function") {
        api.recordAuditLog("RPAクリック自動入力", `${fieldInfo.selector} (${labelDisplay.slice(0, 24)})`, "SAFE");
      }
      if (typeof api.appendChatBubble === "function") {
        api.appendChatBubble(
          "system",
          `🎯 【RPA自動入力】 \`${fieldInfo.selector}\` （${labelDisplay.slice(0, 30)}）に入力したよ！\n\n${cleanVal}`,
          "🎯 RPA自動入力"
        );
      }
    } catch (err) {
      setAutoFillStatus(`❌ エラー: ${err.message}`, "#dc2626");
      if (typeof api.appendChatBubble === "function") {
        api.appendChatBubble("system", `❌ 【RPA自動入力エラー】 ${err.message}`, "⚠️ RPA入力失敗");
      }
    } finally {
      isGeneratingAndFilling = false;
    }
  }

  async function syncWatcherForTab(tabId) {
    if (!isChatRpaAutoFillOn || !tabId) return;
    const res = await injectClickWatcherIntoTab(tabId);
    if (res.ok) {
      setAutoFillStatus("🎯 待機中（画面の入力欄をクリックしてね）", "#b45309");
    } else {
      setAutoFillStatus("⏳ 通常ページを開くと自動で有効になります", "#0284c7");
    }
  }

  // ページ側からのクリック通知を受け取る
  chrome.runtime.onMessage.addListener((msg, sender) => {
    if (msg && msg.type === "MYHOME_CHAT_RPA_CLICKED_INPUT" && msg.fieldInfo) {
      handleClickedInputField(msg.fieldInfo, sender?.tab?.id || null);
    } else if (msg && msg.type === "MYHOME_CHAT_RPA_PICKED_SECTION" && msg.picked) {
      handlePickedSectionForChat(msg.picked, sender?.tab?.id || null);
    } else if (msg && msg.type === "MYHOME_CHAT_RPA_PICK_CANCELLED") {
      isPickSelectionMode = false;
      updatePickSelectionBtnUi(false);
      setAutoFillStatus(isChatRpaAutoFillOn ? "🎯 待機中（画面の入力欄をクリックしてね）" : "OFF", isChatRpaAutoFillOn ? "#b45309" : "#78716c");
    }
  });

  // タブ切り替え・更新時にONなら自動追従
  if (chrome.tabs && chrome.tabs.onActivated) {
    chrome.tabs.onActivated.addListener((activeInfo) => {
      if (isChatRpaAutoFillOn && activeInfo?.tabId) {
        syncWatcherForTab(activeInfo.tabId);
      }
    });
  }
  if (chrome.tabs && chrome.tabs.onUpdated) {
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      if (isChatRpaAutoFillOn && changeInfo.status === "complete" && tab?.active) {
        syncWatcherForTab(tabId);
      }
    });
  }

  function initChatRpaAutoFill() {
    if (initialized) return;
    const chk = document.getElementById("chatRpaAutoFillCheck");
    if (!chk) return;
    initialized = true;

    chk.addEventListener("change", async () => {
      const wantOn = Boolean(chk.checked);
      const api = window.myhomePanelApi;
      if (wantOn && api && typeof api.isAiConfigured === "function" && !api.isAiConfigured()) {
        chk.checked = false;
        isChatRpaAutoFillOn = false;
        setAutoFillStatus("⚠️ 先に⚙️設定でAIキーを登録してね", "#dc2626");
        if (typeof api.appendChatBubble === "function") {
          api.appendChatBubble("assistant", "⚠️ RPA自動入力を使うには、「⚙️ 設定 / n8n」タブで Gemini API Key（またはローカルLLM URL）を設定してね！");
        }
        return;
      }

      isChatRpaAutoFillOn = wantOn;
      const tab = await getActiveNormalTabSafe();
      if (wantOn) {
        if (!tab || !tab.id) {
          setAutoFillStatus("⏳ 通常ページを開くと自動で有効になります", "#0284c7");
          return;
        }
        const res = await injectClickWatcherIntoTab(tab.id);
        if (res.ok) {
          setAutoFillStatus("🎯 待機中（画面の入力欄をクリックしてね）", "#b45309");
        } else {
          // チェック自体はONのまま保持し、通常ページへ移ったタイミングで自動注入する
          setAutoFillStatus("⏳ 通常ページを開くと自動で有効になります", "#0284c7");
        }
      } else {
        if (tab && tab.id) {
          await removeClickWatcherFromTab(tab.id);
        }
        setAutoFillStatus("OFF", "#78716c");
      }
    });

    // チャットタブ内「⏺️ 操作を記録」「🆕 新規」「💾 保存」「▶️ 実行」
    const recBtn = document.getElementById("chatRpaRecordBtn");
    const newBtn = document.getElementById("chatRpaNewFlowBtn");
    const saveBtn = document.getElementById("chatRpaSaveFlowBtn");
    const runBtn = document.getElementById("chatRpaRunFlowBtn");

    if (recBtn) {
      recBtn.addEventListener("click", async () => {
        const rpaApi = window.myhomeRpaApi;
        if (!rpaApi || typeof rpaApi.toggleRecording !== "function") {
          setAutoFillStatus("⚠️ RPAエンジン読み込み中...", "#dc2626");
          return;
        }
        const st = rpaApi.getState ? rpaApi.getState() : null;
        const wasRecording = Boolean(st && st.isRecording);
        // 初期デモレシピのまま未編集なら、そのまま上乗せせず白紙から記録を開始
        if (!wasRecording && st && st.currentRecipeId === "recipe_demo_7tabs" && typeof rpaApi.startNewEmptyFlow === "function") {
          rpaApi.startNewEmptyFlow("");
        }
        await rpaApi.toggleRecording();
        const afterSt = rpaApi.getState ? rpaApi.getState() : null;
        if (afterSt && afterSt.isRecording) {
          setAutoFillStatus(`⏺️ 操作記録中 (${(afterSt.steps || []).length}手)`, "#dc2626");
        } else {
          const cnt = (afterSt && afterSt.steps) ? afterSt.steps.length : 0;
          setAutoFillStatus(cnt > 0 ? `⏹ 記録停止 (${cnt}手保存待ち)` : (isChatRpaAutoFillOn ? "🎯 待機中" : "OFF"), "#0f766e");
        }
      });
    }

    if (newBtn) {
      newBtn.addEventListener("click", async () => {
        const rpaApi = window.myhomeRpaApi;
        if (!rpaApi) return;
        const st = rpaApi.getState ? rpaApi.getState() : null;
        if (st && st.isRecording && typeof rpaApi.toggleRecording === "function") {
          await rpaApi.toggleRecording();
        }
        if (typeof rpaApi.startNewEmptyFlow === "function") {
          rpaApi.startNewEmptyFlow("");
        }
        setAutoFillStatus("🆕 新規フロー(0手) — ⏺️ 操作を記録で開始してね", "#0f766e");
      });
    }

    if (saveBtn) {
      saveBtn.addEventListener("click", async () => {
        const rpaApi = window.myhomeRpaApi;
        const panelApi = window.myhomePanelApi;
        if (!rpaApi || typeof rpaApi.saveRecipeWithName !== "function") return;
        const st = rpaApi.getState ? rpaApi.getState() : { steps: [], currentRecipeName: "" };
        if (st.isRecording && typeof rpaApi.toggleRecording === "function") {
          await rpaApi.toggleRecording();
        }
        const steps = Array.isArray(st.steps) ? st.steps : [];
        if (steps.length === 0) {
          setAutoFillStatus("⚠️ まだ記録されたステップがありません", "#dc2626");
          return;
        }
        const tab = await getActiveNormalTabSafe();
        const defaultName = (st.currentRecipeName && st.currentRecipeId !== "recipe_demo_7tabs")
          ? st.currentRecipeName
          : `${(tab?.title || "Web操作フロー").slice(0, 22)}_${new Date().toISOString().slice(5, 16).replace("T", " ")}`;

        if (typeof openMyhomeModal === "function") {
          openMyhomeModal({
            title: "💾 記録した操作をRPAフローに保存",
            bodyHtml: `
              <div style="font-size:11.5px; line-height:1.5;">
                <p style="margin:0 0 6px;">記録された <strong>${steps.length}ステップ</strong> を保存して、いつでも <strong>▶️ 実行</strong> できるようにするよ！</p>
                <label style="display:block; font-weight:700; margin-bottom:3px;">フロー名</label>
                <input id="chatRpaSaveNameInp" type="text" value="${defaultName.replace(/"/g, "&quot;")}" style="width:100%; font-size:11.5px;" />
              </div>
            `,
            confirmText: "💾 保存する",
            onConfirm: () => {
              const inpName = document.getElementById("chatRpaSaveNameInp")?.value || defaultName;
              const saved = rpaApi.saveRecipeWithName(inpName);
              setAutoFillStatus(`💾 保存完了: ${saved.name} (${saved.stepsCount}手)`, "#0f766e");
              if (panelApi && typeof panelApi.appendChatBubble === "function") {
                panelApi.appendChatBubble("system", `💾 RPAフロー「${saved.name}」（${saved.stepsCount}ステップ）を保存したよ！チャット横の「▶️ 実行」や🎬RPAタブからいつでも動かせるよ✨`);
              }
            }
          });
        } else {
          const saved = rpaApi.saveRecipeWithName(defaultName);
          setAutoFillStatus(`💾 保存完了: ${saved.name} (${saved.stepsCount}手)`, "#0f766e");
        }
      });
    }

    const pickSelBtn = document.getElementById("chatPickSelectionToChatBtn");
    if (pickSelBtn) {
      pickSelBtn.addEventListener("click", () => {
        startPickSelectionToChat();
      });
    }

    if (runBtn) {
      runBtn.addEventListener("click", async () => {
        const rpaApi = window.myhomeRpaApi;
        if (!rpaApi || typeof rpaApi.runAllRpaSteps !== "function") return;
        const st = rpaApi.getState ? rpaApi.getState() : { steps: [] };
        if (st.isRecording && typeof rpaApi.toggleRecording === "function") {
          await rpaApi.toggleRecording();
        }
        if (!st.steps || st.steps.length === 0) {
          setAutoFillStatus("⚠️ 実行するステップがありません（先に⏺️ 操作を記録してね）", "#dc2626");
          return;
        }
        setAutoFillStatus(`▶️ ${st.steps.length}ステップ実行中...`, "#0f766e");
        await rpaApi.runAllRpaSteps(false);
      });
    }
  }


  /* ==================== v4.0.87: 選択した部分（テキスト選択 / クリック要素）を自動取得してGenAIチャットへ送る ==================== */
  function updatePickSelectionBtnUi(active) {
    const btn = document.getElementById("chatPickSelectionToChatBtn");
    if (!btn) return;
    if (active) {
      btn.textContent = "🎯 画面をクリックで取得 (Esc中止)";
      btn.classList.remove("btn-primary");
      btn.classList.add("btn-sub");
    } else {
      btn.textContent = "✂️ 選択部分→チャット";
      btn.classList.remove("btn-sub");
      btn.classList.add("btn-primary");
    }
  }

  function appendPickedTextToChatInput(formattedText, summaryLabel) {
    const chatInput = document.getElementById("chatInput");
    if (!chatInput) return;
    const prev = chatInput.value.trim();
    chatInput.value = prev ? `${prev}\n\n${formattedText}` : formattedText;
    chatInput.focus();
    const api = window.myhomePanelApi;
    if (api && typeof api.appendChatBubble === "function") {
      api.appendChatBubble("system", `✂️ Web画面の「${summaryLabel}」を取得してチャット入力欄にセットしたよ！そのまま質問や指示を添えて送信してね💕`);
    }
  }

  function formatPickedPayloadForChat(picked) {
    const title = String(picked?.pageTitle || "Webページ").trim();
    const url = String(picked?.pageUrl || "").trim();
    const mode = picked?.mode === "text_selection" ? "ドラッグ選択テキスト" : `クリック選択要素 (${picked?.tag || "element"}${picked?.selector ? ` / ${picked.selector}` : ""})`;
    const lines = [
      `【Web画面の選択部分（${mode}）】`,
      `ページ: ${title}`,
    ];
    if (url) lines.push(`URL: ${url}`);
    if (picked?.tableText) {
      lines.push("", "▼ 表データ:", picked.tableText);
    }
    if (picked?.text) {
      lines.push("", "▼ 選択内容:", picked.text);
    }
    if (Array.isArray(picked?.fields) && picked.fields.length > 0) {
      lines.push("", "▼ この範囲内の入力欄:");
      picked.fields.forEach((f, idx) => {
        const lbl = f.label || f.placeholder || f.name || f.selector || `項目${idx + 1}`;
        const val = f.value ? ` = "${f.value}"` : "";
        lines.push(`- ${lbl} (${f.selector || f.tag})${val}`);
      });
    }
    return lines.join("\n");
  }

  async function stopElementPickerInTab(tabId) {
    isPickSelectionMode = false;
    activePickTabId = null;
    updatePickSelectionBtnUi(false);
    if (!tabId) return;
    try {
      const tab = await chrome.tabs.get(tabId);
      if (!tab || isRestrictedUrl(tab.url)) return;
      await chrome.scripting.executeScript({
        target: { tabId },
        func: () => {
          if (typeof window.__myhomeCleanupSectionPicker === "function") {
            window.__myhomeCleanupSectionPicker();
          }
        }
      });
    } catch (_) {}
  }

  async function handlePickedSectionForChat(picked, tabId) {
    await stopElementPickerInTab(tabId || activePickTabId);
    setAutoFillStatus("✅ 選択部分をチャット欄へセットしたよ", "#0f766e");
    const formatted = formatPickedPayloadForChat(picked);
    const label = picked?.selector || (picked?.pageTitle || "選択部分").slice(0, 24);
    appendPickedTextToChatInput(formatted, label);
    const api = window.myhomePanelApi;
    if (api && typeof api.recordAuditLog === "function") {
      api.recordAuditLog("選択部分取得→チャット", `${(picked?.pageTitle || "").slice(0, 28)} (${picked?.mode || "element"})`, "SAFE");
    }
  }

  async function startPickSelectionToChat() {
    if (isPickSelectionMode) {
      await stopElementPickerInTab(activePickTabId);
      setAutoFillStatus(isChatRpaAutoFillOn ? "🎯 待機中（画面の入力欄をクリックしてね）" : "OFF", isChatRpaAutoFillOn ? "#b45309" : "#78716c");
      return;
    }

    const tab = await getActiveNormalTabSafe();
    if (!tab || !tab.id || isRestrictedUrl(tab.url)) {
      setAutoFillStatus("⚠️ 通常のWebページを開いて試してね", "#dc2626");
      return;
    }

    // 1. まず現在のドラッグ選択テキストがあるかチェック
    try {
      const selRes = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const sel = window.getSelection ? String(window.getSelection()).trim() : "";
          return {
            selection: sel.slice(0, 6000),
            pageTitle: document.title || "",
            pageUrl: location.href || ""
          };
        }
      });
      const selData = selRes?.[0]?.result;
      if (selData && selData.selection) {
        const formatted = formatPickedPayloadForChat({
          mode: "text_selection",
          pageTitle: selData.pageTitle,
          pageUrl: selData.pageUrl,
          text: selData.selection
        });
        appendPickedTextToChatInput(formatted, "ドラッグ選択テキスト");
        setAutoFillStatus("✅ 選択テキストをチャット欄へセットしたよ", "#0f766e");
        const api = window.myhomePanelApi;
        if (api && typeof api.recordAuditLog === "function") {
          api.recordAuditLog("選択テキスト取得→チャット", selData.pageTitle.slice(0, 28), "SAFE");
        }
        return;
      }
    } catch (err) {
      setAutoFillStatus(`⚠️ 取得エラー: ${err.message}`, "#dc2626");
      return;
    }

    // 2. 選択テキストがなければ、クリックで要素/範囲を選ぶピッカーを注入
    isPickSelectionMode = true;
    activePickTabId = tab.id;
    updatePickSelectionBtnUi(true);
    setAutoFillStatus("✂️ 画面の取りたい部分をクリックしてね（Escで中止）", "#0284c7");

    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          if (typeof window.__myhomeCleanupSectionPicker === "function") {
            window.__myhomeCleanupSectionPicker();
          }

          const overlay = document.createElement("div");
          overlay.id = "__myhome_section_picker_box";
          overlay.style.cssText =
            "position:fixed;z-index:2147483646;pointer-events:none;border:2px solid #0284c7;background:rgba(14,165,233,0.14);border-radius:4px;display:none;box-sizing:border-box;";
          document.body.appendChild(overlay);

          const badge = document.createElement("div");
          badge.id = "__myhome_section_picker_badge";
          badge.style.cssText =
            "position:fixed;top:12px;left:12px;z-index:2147483647;background:#0284c7;color:#fff;font-family:sans-serif;font-size:12px;font-weight:700;padding:7px 13px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,0.28);pointer-events:none;";
          badge.textContent = "✂️ 取得したい部分をクリックしてね（Escでキャンセル）";
          document.body.appendChild(badge);

          const buildSel = (el) => {
            if (!el || el.nodeType !== 1) return "";
            if (el.id) {
              try {
                const s = `#${CSS.escape(el.id)}`;
                if (document.querySelectorAll(s).length === 1) return s;
              } catch (_) {}
            }
            const tag = el.tagName.toLowerCase();
            for (const attr of ["data-testid", "name", "aria-label"]) {
              const v = el.getAttribute(attr);
              if (v) {
                const s = `${tag}[${attr}="${v.replace(/"/g, '\\"')}"]`;
                try {
                  if (document.querySelectorAll(s).length === 1) return s;
                } catch (_) {}
              }
            }
            const parts = [];
            let cur = el;
            while (cur && cur.nodeType === 1 && cur !== document.body && parts.length < 5) {
              const ct = cur.tagName.toLowerCase();
              if (cur.id) {
                parts.unshift(`#${CSS.escape(cur.id)}`);
                break;
              }
              let nth = 1;
              let sib = cur.previousElementSibling;
              while (sib) {
                if (sib.tagName === cur.tagName) nth++;
                sib = sib.previousElementSibling;
              }
              parts.unshift(`${ct}:nth-of-type(${nth})`);
              cur = cur.parentElement;
            }
            return parts.join(" > ") || tag;
          };

          const extractTableText = (rootEl) => {
            const tbl = rootEl.tagName?.toLowerCase() === "table" ? rootEl : rootEl.querySelector("table");
            if (!tbl) return "";
            const rows = Array.from(tbl.querySelectorAll("tr")).slice(0, 40);
            return rows
              .map((tr) =>
                Array.from(tr.querySelectorAll("th,td"))
                  .map((cell) => (cell.innerText || cell.textContent || "").replace(/\s+/g, " ").trim())
                  .join("\t")
              )
              .filter(Boolean)
              .join("\n")
              .slice(0, 3500);
          };

          const extractFields = (rootEl) => {
            const inputs = Array.from(
              rootEl.matches?.('input, textarea, select, [contenteditable="true"], [role="textbox"]')
                ? [rootEl]
                : rootEl.querySelectorAll('input, textarea, select, [contenteditable="true"], [role="textbox"]')
            ).slice(0, 25);
            return inputs
              .filter((el) => {
                const t = (el.getAttribute("type") || "").toLowerCase();
                return !["hidden", "password"].includes(t);
              })
              .map((el) => {
                const tag = el.tagName.toLowerCase();
                const isEd = Boolean(el.isContentEditable) || el.getAttribute("role") === "textbox";
                const val = isEd ? (el.innerText || el.textContent || "") : (el.value || "");
                let lbl = el.getAttribute("aria-label") || el.getAttribute("placeholder") || "";
                if (!lbl && el.id) {
                  try {
                    const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
                    if (l) lbl = l.innerText.trim();
                  } catch (_) {}
                }
                return {
                  tag: isEd ? "contenteditable" : tag,
                  selector: buildSel(el),
                  name: el.getAttribute("name") || "",
                  placeholder: el.getAttribute("placeholder") || "",
                  label: lbl.replace(/\s+/g, " ").trim().slice(0, 60),
                  value: String(val).replace(/\s+/g, " ").trim().slice(0, 120)
                };
              });
          };

          const onMove = (e) => {
            const el = e.target;
            if (!el || el === document.body || el === document.documentElement || el.id?.startsWith("__myhome_section_picker")) {
              overlay.style.display = "none";
              return;
            }
            const rect = el.getBoundingClientRect();
            overlay.style.display = "block";
            overlay.style.left = `${rect.left}px`;
            overlay.style.top = `${rect.top}px`;
            overlay.style.width = `${rect.width}px`;
            overlay.style.height = `${rect.height}px`;
            const tag = el.tagName.toLowerCase();
            const len = (el.innerText || "").trim().length;
            badge.textContent = `✂️ <${tag}> (${len}文字) — クリックで取得 / Esc中止`;
          };

          const onClick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            const el = e.target;
            window.__myhomeCleanupSectionPicker();
            if (!el) return;
            const text = (el.innerText || el.textContent || "").replace(/\n{3,}/g, "\n\n").trim().slice(0, 5000);
            const tableText = extractTableText(el);
            const fields = extractFields(el);
            chrome.runtime.sendMessage({
              type: "MYHOME_CHAT_RPA_PICKED_SECTION",
              picked: {
                mode: "element_pick",
                pageTitle: document.title || "",
                pageUrl: location.href || "",
                tag: el.tagName.toLowerCase(),
                selector: buildSel(el),
                text,
                tableText,
                fields
              }
            });
          };

          const onKeyDown = (e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              window.__myhomeCleanupSectionPicker();
              chrome.runtime.sendMessage({ type: "MYHOME_CHAT_RPA_PICK_CANCELLED" });
            }
          };

          window.__myhomeCleanupSectionPicker = () => {
            document.removeEventListener("mousemove", onMove, true);
            document.removeEventListener("click", onClick, true);
            document.removeEventListener("keydown", onKeyDown, true);
            document.getElementById("__myhome_section_picker_box")?.remove();
            document.getElementById("__myhome_section_picker_badge")?.remove();
            window.__myhomeCleanupSectionPicker = null;
          };

          document.addEventListener("mousemove", onMove, true);
          document.addEventListener("click", onClick, true);
          document.addEventListener("keydown", onKeyDown, true);
        }
      });
    } catch (err) {
      await stopElementPickerInTab(tab.id);
      setAutoFillStatus(`⚠️ ピッカー起動失敗: ${err.message}`, "#dc2626");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initChatRpaAutoFill);
  } else {
    initChatRpaAutoFill();
  }
})();
