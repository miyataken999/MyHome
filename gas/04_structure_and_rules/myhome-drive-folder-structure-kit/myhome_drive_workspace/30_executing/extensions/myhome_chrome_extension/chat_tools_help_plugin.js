/* ==================== MyHome チャット統合ツール（タブ内容取得・RPA即実行・機能一覧ガイド） (v3.9.5) ==================== */
(function () {
  const RPA_STORAGE_KEY = "myhome_ext_rpa_recipes_v1";

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(raw) {
    return String(raw || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function notifyChat(msg) {
    if (typeof appendChatBubble === "function") {
      appendChatBubble("system", msg);
    }
  }

  async function getActiveNormalTab() {
    if (!chrome || !chrome.tabs || !chrome.tabs.query) return null;
    try {
      const wins = await chrome.windows.getAll({ populate: false, windowTypes: ["normal"] });
      const targetWin = wins.find((w) => w.focused) || wins[0];
      const queryOpts = targetWin ? { active: true, windowId: targetWin.id } : { active: true, currentWindow: true };
      const tabs = await chrome.tabs.query(queryOpts);
      return tabs && tabs[0] ? tabs[0] : null;
    } catch (_) {
      return null;
    }
  }

  /* -------------------- 1. チャットからタブ内容取得 -------------------- */
  async function fetchActiveTabContentToChat() {
    const btn = $("chatFetchTabContentBtn");
    const origText = btn ? btn.textContent : "";
    if (btn) {
      btn.disabled = true;
      btn.textContent = "⏳ 取得中...";
    }

    try {
      if (!chrome.scripting || !chrome.scripting.executeScript) {
        throw new Error("scripting権限が有効になっていません。chrome://extensions で更新してね。");
      }
      const tab = await getActiveNormalTab();
      if (!tab || !tab.id || /^(chrome|edge|about):/i.test(tab.url || "")) {
        throw new Error("通常のWebページ（https://...）を開いた状態で実行してね。");
      }

      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const title = document.title || "";
          const url = location.href || "";
          const selection = window.getSelection ? String(window.getSelection()).trim() : "";
          const rawBody = document.body && document.body.innerText ? document.body.innerText : "";
          const text = rawBody.replace(/\n{3,}/g, "\n\n").trim().slice(0, 3500);

          const fields = [];
          const seen = new Set();
          document.querySelectorAll('input, textarea, select, [contenteditable="true"], [role="textbox"]').forEach((el) => {
            if (seen.has(el)) return;
            seen.add(el);
            const isEdit = Boolean(el.isContentEditable) || el.getAttribute("role") === "textbox";
            const tag = el.tagName.toLowerCase();
            const type = isEdit ? "contenteditable" : (el.getAttribute("type") || tag).toLowerCase();
            if (!isEdit && ["hidden", "submit", "button", "reset", "image", "file", "password"].includes(type)) return;
            if (el.disabled || el.readOnly) return;

            let label = "";
            if (el.id) {
              const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
              if (lbl) label = lbl.innerText.trim();
            }
            if (!label && el.closest("label")) label = el.closest("label").innerText.trim();
            const ph = el.getAttribute("placeholder") || el.getAttribute("data-placeholder") || "";
            const aria = el.getAttribute("aria-label") || "";
            const name = el.getAttribute("name") || "";
            const selectorHint = el.id
              ? `#${el.id}`
              : (name ? `${tag}[name="${name}"]` : (aria ? `[aria-label="${aria}"]` : tag));
            fields.push({
              label: (label || aria || ph || name || el.id || tag).slice(0, 40),
              type,
              selector: selectorHint
            });
          });

          return {
            title,
            url,
            selection: selection.slice(0, 1500),
            text,
            totalLength: rawBody.length,
            fields: fields.slice(0, 20)
          };
        }
      });

      const data = results && results[0] ? results[0].result : null;
      if (!data) throw new Error("ページ内容を読み取れませんでした。");

      const lines = [
        `【タブ内容取得】${data.title}`,
        `URL: ${data.url}`
      ];
      if (data.selection) {
        lines.push(`【選択テキスト】\n${data.selection}`);
      } else if (data.text) {
        lines.push(`【ページ本文抜粋】\n${data.text}`);
      }
      if (data.fields && data.fields.length > 0) {
        const fList = data.fields.slice(0, 10).map((f) => `- ${f.label} (${f.type}: \`${f.selector}\`)`).join("\n");
        lines.push(`【検出入力欄 (${data.fields.length}件)】\n${fList}`);
      }

      const payloadText = lines.join("\n\n");
      const chatInput = $("chatInput");
      if (chatInput) {
        chatInput.value = chatInput.value.trim()
          ? `${chatInput.value.trim()}\n\n${payloadText}`
          : payloadText;
        chatInput.focus();
        chatInput.dispatchEvent(new Event("input", { bubbles: true }));
      }

      notifyChat(
        `📄 **タブ内容を取得して入力欄へセットしたよ！**\n` +
        `- タイトル: ${data.title}\n` +
        `- 本文: ${data.selection ? "選択範囲" : `${data.text.length}文字取得`}\n` +
        `- 入力欄検出: ${data.fields.length}件\n` +
        `そのまま「送信」を押せばGemiに要約・EQ判定・RPA手順化を頼めるよ✨`
      );
    } catch (err) {
      notifyChat(`❌ タブ内容取得エラー: ${err.message}`);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText || "📄 タブ内容取得";
      }
    }
  }


  /* -------------------- 1B. チャットからタブの生HTMLそのまま取得 -------------------- */
  let lastCapturedTabHtml = null;

  function downloadRawHtmlFile(filename, text, mimeType = "text/html;charset=utf-8") {
    const blob = new Blob([String(text || "")], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function sanitizeHtmlFilename(title) {
    const cleaned = String(title || "page_capture")
      .replace(/[\\/:*?"<>|]/g, "_")
      .replace(/\s+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 60);
    return (cleaned || "page_capture") + ".html";
  }

  function openCapturedHtmlModal(data) {
    if (typeof openMyhomeModal !== "function") {
      downloadRawHtmlFile(sanitizeHtmlFilename(data.title), data.rawHtml);
      notifyChat(`🌐 生HTML (${data.rawLength.toLocaleString()}文字) を .html ファイルとしてダウンロードしたよ！`);
      return;
    }

    const filename = sanitizeHtmlFilename(data.title);
    const rawTxtFilename = filename.replace(/\.html$/i, ".txt");
    const cleanTxtFilename = filename.replace(/\.html$/i, "_structure.txt");
    const bodyHtml = `
      <div style="display:flex; flex-direction:column; gap:8px; font-size:11.5px;">
        <div style="padding:8px; background:#f0fdfa; border:1px solid #99f6e4; border-radius:6px;">
          <div style="font-weight:700; color:#0f766e;">🌐 ${escapeHtml(data.title || "Untitled")}</div>
          <div style="font-size:10px; color:#475569; word-break:break-all; margin-top:2px;">${escapeHtml(data.url)}</div>
          <div style="font-size:10.5px; color:#0f172a; margin-top:4px;">
            生HTML: <b>${data.rawLength.toLocaleString()}</b> 文字 /
            軽量構造HTML (script・style除去): <b>${data.cleanLength.toLocaleString()}</b> 文字
          </div>
        </div>

        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <button id="htmlCapDownloadCleanTxtBtn" type="button" class="btn btn-primary btn-xs" title="script/styleを除去した軽量構造HTMLを .txt として保存（Gemini Notebookのソース追加にそのまま使えます）">📝 ソース用 .txt保存 (軽量)</button>
          <button id="htmlCapDownloadRawTxtBtn" type="button" class="btn btn-teal btn-xs" title="生HTMLを拡張子 .txt として保存（Gemini Notebookのソース追加にそのまま使えます）">📝 生HTML .txt保存</button>
          <button id="htmlCapDownloadBtn" type="button" class="btn btn-sub btn-xs">📥 .html保存</button>
          <button id="htmlCapCopyRawBtn" type="button" class="btn btn-sub btn-xs">📋 生HTMLコピー</button>
          <button id="htmlCapToChatCleanBtn" type="button" class="btn btn-teal btn-xs">🧩 軽量構造→入力欄</button>
          <button id="htmlCapCopyCleanBtn" type="button" class="btn btn-sub btn-xs">📋 軽量構造コピー</button>
          <button id="htmlCapSaveDriveBtn" type="button" class="btn btn-sub btn-xs">☁️ Drive保存</button>
        </div>

        <div id="htmlCapModalStatus" style="font-size:11px; color:#0f766e; min-height:16px;">
          💡 Gemini Notebookのソースには「📝 ソース用 .txt保存 (軽量)」または「📝 生HTML .txt保存」でそのままアップできるよ！
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:10.5px; font-weight:700; color:#475569;">プレビュー切替:</span>
          <div style="display:flex; gap:4px;">
            <button id="htmlCapViewCleanBtn" type="button" class="btn btn-sub btn-xs">🧩 軽量構造</button>
            <button id="htmlCapViewRawBtn" type="button" class="btn btn-sub btn-xs">🌐 生HTML先頭</button>
          </div>
        </div>
        <textarea id="htmlCapPreviewArea" rows="10" readonly style="width:100%; font-family:monospace; font-size:10.5px; background:#0f172a; color:#e2e8f0; border:1px solid #334155; border-radius:6px; padding:6px;"></textarea>
      </div>
    `;

    openMyhomeModal({
      title: "🌐 タブの生HTML取得完了",
      bodyHtml,
      showConfirm: false
    });

    setTimeout(() => {
      const previewEl = $("htmlCapPreviewArea");
      const statusEl = $("htmlCapModalStatus");
      if (previewEl) previewEl.value = data.cleanHtml.slice(0, 15000);

      $("htmlCapViewCleanBtn")?.addEventListener("click", () => {
        if (previewEl) previewEl.value = data.cleanHtml.slice(0, 15000);
      });
      $("htmlCapViewRawBtn")?.addEventListener("click", () => {
        if (previewEl) previewEl.value = data.rawHtml.slice(0, 15000);
      });

      $("htmlCapDownloadCleanTxtBtn")?.addEventListener("click", () => {
        const header = `<!-- Source URL: ${data.url} | Title: ${data.title} | Captured: ${data.capturedAt} -->\n`;
        downloadRawHtmlFile(cleanTxtFilename, header + data.cleanHtml, "text/plain;charset=utf-8");
        if (statusEl) statusEl.textContent = `✅ ソース用 .txt (${cleanTxtFilename} / ${data.cleanLength.toLocaleString()}文字) を保存したよ！そのままソースに追加してね✨`;
      });

      $("htmlCapDownloadRawTxtBtn")?.addEventListener("click", () => {
        downloadRawHtmlFile(rawTxtFilename, data.rawHtml, "text/plain;charset=utf-8");
        if (statusEl) statusEl.textContent = `✅ 生HTML .txt (${rawTxtFilename} / ${data.rawLength.toLocaleString()}文字) を保存したよ！そのままソースに追加してね✨`;
      });

      $("htmlCapDownloadBtn")?.addEventListener("click", () => {
        downloadRawHtmlFile(filename, data.rawHtml, "text/html;charset=utf-8");
        if (statusEl) statusEl.textContent = `✅ ${filename} (${data.rawLength.toLocaleString()}文字) をダウンロードしました！`;
      });

      $("htmlCapCopyRawBtn")?.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(data.rawHtml);
          if (statusEl) statusEl.textContent = `✅ 生HTML (${data.rawLength.toLocaleString()}文字) をクリップボードにコピーしました！`;
        } catch (e) {
          if (statusEl) statusEl.textContent = `❌ コピー失敗: ${e.message}`;
        }
      });

      $("htmlCapCopyCleanBtn")?.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(data.cleanHtml);
          if (statusEl) statusEl.textContent = `✅ 軽量構造HTML (${data.cleanLength.toLocaleString()}文字) をコピーしました！`;
        } catch (e) {
          if (statusEl) statusEl.textContent = `❌ コピー失敗: ${e.message}`;
        }
      });

      $("htmlCapToChatCleanBtn")?.addEventListener("click", () => {
        const chatInput = $("chatInput");
        const limit = 25000;
        const snippet = data.cleanHtml.slice(0, limit);
        const note = data.cleanHtml.length > limit ? `\n... (先頭${limit.toLocaleString()}文字を抜粋)` : "";
        const payload = `【タブHTML構造】${data.title}\nURL: ${data.url}\n\`\`\`html\n${snippet}${note}\n\`\`\``;
        if (chatInput) {
          chatInput.value = chatInput.value.trim()
            ? `${chatInput.value.trim()}\n\n${payload}`
            : payload;
          chatInput.focus();
          chatInput.dispatchEvent(new Event("input", { bubbles: true }));
        }
        $("myhomeModalCloseBtn")?.click();
        notifyChat(`🧩 軽量構造HTML（${snippet.length.toLocaleString()}文字）をチャット入力欄へセットしたよ！`);
      });

      $("htmlCapSaveDriveBtn")?.addEventListener("click", async () => {
        if (!window.myhomeDriveImagePlugin || typeof window.myhomeDriveImagePlugin.uploadTextToDrive !== "function") {
          if (statusEl) statusEl.textContent = "⚠️ Drive保存プラグインが利用できません。";
          return;
        }
        try {
          if (statusEl) statusEl.textContent = "⏳ Google Driveへ .html を保存中...";
          const res = await window.myhomeDriveImagePlugin.uploadTextToDrive(filename, data.rawHtml, "text/html");
          if (statusEl) statusEl.textContent = `☁️ Google Driveに保存しました！ (${res?.name || filename})`;
        } catch (e) {
          if (statusEl) statusEl.textContent = `❌ Drive保存エラー: ${e.message}`;
        }
      });
    }, 30);
  }

  async function fetchActiveTabRawHtml() {
    const btn = $("chatFetchTabHtmlBtn");
    const origText = btn ? btn.textContent : "";
    if (btn) {
      btn.disabled = true;
      btn.textContent = "⏳ HTML取得中...";
    }

    try {
      if (!chrome.scripting || !chrome.scripting.executeScript) {
        throw new Error("scripting権限が有効になっていません。chrome://extensions で更新してね。");
      }
      const tab = await getActiveNormalTab();
      if (!tab || !tab.id || /^(chrome|edge|about):/i.test(tab.url || "")) {
        throw new Error("通常のWebページ（https://...）を開いた状態で実行してね。");
      }

      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const title = document.title || "";
          const url = location.href || "";
          const doctype = document.doctype
            ? `<!DOCTYPE ${document.doctype.name}${document.doctype.publicId ? ` PUBLIC "${document.doctype.publicId}"` : ""}${document.doctype.systemId ? ` "${document.doctype.systemId}"` : ""}>`
            : "<!DOCTYPE html>";
          const rawHtml = doctype + "\n" + (document.documentElement ? document.documentElement.outerHTML : "");

          // script / style / svg / comment を取り除いた軽量DOM構造を作成
          let cleanHtml = "";
          try {
            const clone = document.body ? document.body.cloneNode(true) : document.documentElement.cloneNode(true);
            clone.querySelectorAll("script, style, noscript, iframe, link[rel='stylesheet']").forEach((el) => el.remove());
            clone.querySelectorAll("svg").forEach((svg) => {
              const ph = document.createElement("span");
              ph.setAttribute("data-svg-stripped", "1");
              svg.replaceWith(ph);
            });
            const walker = document.createTreeWalker(clone, NodeFilter.SHOW_COMMENT);
            const comments = [];
            while (walker.nextNode()) comments.push(walker.currentNode);
            comments.forEach((c) => c.remove());

            clone.querySelectorAll("*").forEach((el) => {
              el.removeAttribute("style");
              for (const attr of Array.from(el.attributes)) {
                if (attr.name.startsWith("on")) {
                  el.removeAttribute(attr.name);
                } else if (attr.value && attr.value.startsWith("data:") && attr.value.length > 120) {
                  el.setAttribute(attr.name, "data:[stripped]");
                }
              }
            });
            cleanHtml = clone.outerHTML.replace(/\n\s*\n/g, "\n").replace(/[ \t]{2,}/g, " ");
          } catch (_) {
            cleanHtml = rawHtml.slice(0, 25000);
          }

          return {
            title,
            url,
            rawHtml,
            cleanHtml,
            rawLength: rawHtml.length,
            cleanLength: cleanHtml.length
          };
        }
      });

      const data = results && results[0] ? results[0].result : null;
      if (!data || !data.rawHtml) throw new Error("HTMLを読み取れませんでした。");
      data.capturedAt = new Date().toISOString();
      lastCapturedTabHtml = data;

      openCapturedHtmlModal(data);
      notifyChat(
        `🌐 **タブのHTMLをそのまま取得したよ！**\n` +
        `- タイトル: ${data.title}\n` +
        `- 生HTML: ${data.rawLength.toLocaleString()}文字 / 軽量構造: ${data.cleanLength.toLocaleString()}文字\n` +
        `開いた画面から「📝 ソース用 .txt保存 (軽量)」「📝 生HTML .txt保存」「🧩 軽量構造→入力欄」が選べるよ✨`
      );
      return data;
    } catch (err) {
      notifyChat(`❌ HTML取得エラー: ${err.message}`);
      return null;
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText || "🌐 HTMLそのまま取得";
      }
    }
  }

  /* -------------------- 2. チャットからRPAクイック実行 -------------------- */
  function extractLatestMermaidFromChat() {
    const chatInput = $("chatInput");
    const inputVal = chatInput ? chatInput.value : "";
    const m1 = inputVal.match(/```(?:mermaid)?\s*([\s\S]*?(?:flowchart|graph)\s+[\s\S]*?)```/i);
    if (m1 && m1[1]) return m1[1].trim();
    if (/^\s*(?:flowchart|graph)\s+(?:TD|TB|LR|RL|BT)/im.test(inputVal)) return inputVal.trim();

    const stream = $("chatStream");
    if (!stream) return "";
    const bubbles = Array.from(stream.querySelectorAll(".bubble.assistant, .chat-msg.assistant, .msg-assistant, .bubble"));
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const txt = bubbles[i].innerText || bubbles[i].textContent || "";
      const match = txt.match(/(?:flowchart|graph)\s+(?:TD|TB|LR|RL|BT)[\s\S]{10,1500}/i);
      if (match) return match[0].trim();
    }
    return "";
  }

  function loadStoredRpaRecipes() {
    return new Promise((resolve) => {
      if (!chrome || !chrome.storage || !chrome.storage.local) {
        resolve([]);
        return;
      }
      chrome.storage.local.get([RPA_STORAGE_KEY], (res) => {
        const list = Array.isArray(res && res[RPA_STORAGE_KEY]) ? res[RPA_STORAGE_KEY] : [];
        resolve(list);
      });
    });
  }

  async function openChatRpaLauncherModal() {
    if (typeof openMyhomeModal !== "function") {
      if (typeof switchTab === "function") switchTab("rpa");
      return;
    }

    const recipes = await loadStoredRpaRecipes();
    const sel = $("rpaRecipeSelect");
    const currentStepBadge = $("rpaStepCountBadge")?.textContent || "0ステップ";
    const mmdCandidate = extractLatestMermaidFromChat();

    let optionsHtml = "";
    if (sel && sel.options.length > 0) {
      Array.from(sel.options).forEach((opt) => {
        if (opt.value) {
          optionsHtml += `<option value="${escapeHtml(opt.value)}" ${opt.selected ? "selected" : ""}>${escapeHtml(opt.textContent)}</option>`;
        }
      });
    } else {
      recipes.forEach((r) => {
        optionsHtml += `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)} (${(r.steps || []).length}手)</option>`;
      });
    }

    const bodyHtml = `
      <div style="display:flex; flex-direction:column; gap:10px; font-size:11.5px;">
        <div style="padding:8px; background:#f0fdfa; border:1px solid #99f6e4; border-radius:8px;">
          <div style="font-weight:700; color:#0f766e; margin-bottom:4px;">⚡ いま読み込まれているRPA（${escapeHtml(currentStepBadge)}）</div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button id="chatRpaPracticeNowBtn" type="button" class="btn btn-sub btn-xs">🧪 練習モードで試す</button>
            <button id="chatRpaRunNowBtn" type="button" class="btn btn-primary btn-xs">▶️ 安全再生（本番実行）</button>
            <button id="chatRpaStopNowBtn" type="button" class="btn btn-sub btn-xs">⏹ 停止</button>
          </div>
          <div id="chatRpaLiveStatus" style="font-size:10.5px; color:#475569; margin-top:5px;">${escapeHtml($("rpaStatusBar")?.textContent || "準備OK")}</div>
        </div>

        <div style="padding:8px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px;">
          <div style="font-weight:700; color:#334155; margin-bottom:4px;">💾 保存済みレシピを選んで復元＆実行</div>
          <div style="display:flex; gap:6px; align-items:center;">
            <select id="chatRpaRecipePicker" style="flex:1; font-size:11px; padding:4px 6px;">
              ${optionsHtml || '<option value="">（保存済みレシピはまだありません）</option>'}
            </select>
            <button id="chatRpaLoadAndPracticeBtn" type="button" class="btn btn-teal btn-xs" ${optionsHtml ? "" : "disabled"}>📂 読込＆練習</button>
          </div>
        </div>

        ${mmdCandidate ? `
        <div style="padding:8px; background:#fff7ed; border:1px solid #fed7aa; border-radius:8px;">
          <div style="font-weight:700; color:#9a3412; margin-bottom:4px;">📊 チャット内のMermaidフローを検出！</div>
          <pre style="margin:0 0 6px; padding:6px; background:#fff; border:1px solid #fdba74; border-radius:4px; font-size:10px; max-height:80px; overflow:auto;">${escapeHtml(mmdCandidate)}</pre>
          <button id="chatRpaImportMermaidBtn" type="button" class="btn btn-primary btn-xs">📥 この図をRPAステップに取り込む</button>
        </div>` : ""}

        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding-top:2px;">
          <span style="font-size:10.5px; color:#64748b;">※ 練習モードならクリックせず対象をハイライト確認だけするよ</span>
          <button id="chatRpaOpenTabBtn" type="button" class="btn btn-sub btn-xs">🎬 RPAタブで詳しく編集</button>
        </div>
      </div>
    `;

    openMyhomeModal({
      title: "🎬 チャットからRPAクイック実行",
      bodyHtml,
      showConfirm: false
    });

    setTimeout(() => {
      const syncStatus = () => {
        const st = $("chatRpaLiveStatus");
        const bar = $("rpaStatusBar");
        if (st && bar) st.textContent = bar.textContent;
      };

      $("chatRpaPracticeNowBtn")?.addEventListener("click", () => {
        $("rpaPracticeAllBtn")?.click();
        setTimeout(syncStatus, 250);
      });

      $("chatRpaRunNowBtn")?.addEventListener("click", () => {
        $("rpaRunAllBtn")?.click();
        setTimeout(syncStatus, 250);
      });

      $("chatRpaStopNowBtn")?.addEventListener("click", () => {
        $("rpaStopBtn")?.click();
        setTimeout(syncStatus, 150);
      });

      $("chatRpaLoadAndPracticeBtn")?.addEventListener("click", () => {
        const picker = $("chatRpaRecipePicker");
        const mainSel = $("rpaRecipeSelect");
        if (picker && mainSel && picker.value) {
          mainSel.value = picker.value;
          $("rpaRestoreRecipeBtn")?.click();
          setTimeout(() => {
            $("rpaPracticeAllBtn")?.click();
            syncStatus();
          }, 150);
        }
      });

      $("chatRpaImportMermaidBtn")?.addEventListener("click", () => {
        if (typeof window.openMermaidInRpaTab === "function" && mmdCandidate) {
          $("myhomeModalCloseBtn")?.click();
          window.openMermaidInRpaTab(mmdCandidate);
          notifyChat("📊 チャット内のMermaid図をRPAステップに取り込んだよ！");
        }
      });

      $("chatRpaOpenTabBtn")?.addEventListener("click", () => {
        $("myhomeModalCloseBtn")?.click();
        if (typeof switchTab === "function") switchTab("rpa");
      });
    }, 30);
  }

  /* -------------------- 3. 機能一覧・説明ガイド -------------------- */
  const FEATURE_CATALOG = [
    {
      cat: "chat",
      icon: "📄",
      name: "タブ内容取得",
      where: "💬 チャット下「📄 タブ内容取得」 / ヘッダー「📄 取込」",
      desc: "今開いているWebページのタイトル・URL・選択文字・本文・入力フォーム一覧を読み取り、チャット入力欄へセットします。",
      tip: "求人ページや登録画面で押してからEnter送信すると、そのまま要約・EQ判定・RPA手順化ができるよ！"
    },
    {
      cat: "chat",
      icon: "✍️",
      name: "今の画面/Canvas・Notebookへ入力",
      where: "💬 チャット下「✍️ 今の画面/Canvasへ入力」「📒 Notebookへ入力」",
      desc: "直前のGemi返信や入力文を、開いているGemini・Canvas・Googleチャット・NotebookLM等の入力欄へ安全に自動入力します（送信ボタンは押さない安全設計）。",
      tip: "Google ChatやNotebookとの往復リレーにぴったり！"
    },
    {
      cat: "rpa",
      icon: "🎬",
      name: "WebRPA（記録・練習・安全再生・Mermaid連携）",
      where: "💬 チャット「🎬 RPA実行」 / 🎬 RPAタブ",
      desc: "ブラウザ操作の自動記録、ステップ編集、保存/復元、Mermaid図からの変換実行ができます。練習モードなら本番クリックせずハイライト確認だけ行います。",
      tip: "チャットで作ったMermaid図も「RPA実行」から1クリックでステップ化できるよ！"
    },
    {
      cat: "media",
      icon: "📸",
      name: "画面キャプチャ・カメラ・Gemini Vision EQ判定",
      where: "💬 チャット「📸 画面撮る」「📸 画面/カメラ」",
      desc: "表示中のタブ撮影・WebRTC画面共有・カメラ撮影・画像ファイル読込を行い、そのままGemiに見せて内容分析やEQ判定（いい/わるい）を行います。",
      tip: "chrome:// 設定ページは撮れないので通常のWebページで使うか、🖥️ 画面共有を使ってね。"
    },
    {
      cat: "media",
      icon: "🌳",
      name: "Google Drive ツリー保存・画像一覧・再取込",
      where: "画像プレビュー「☁️ Drive保存」 / ⚙️ 設定「🖼️ Drive画像保存・一覧」",
      desc: "撮った画像をDrive APIで直接保存！フォルダツリー表示・検索・サブフォルダ作成・画像一覧取得・URLコピー・チャット再取込ができます。",
      tip: "保存先フォルダをGoogle Workspace Studio（Workflow）のイベント監視にしておくと自動分析につながるよ！"
    },
    {
      cat: "sql",
      icon: "🦆",
      name: "SQLWEB（ローカルDuckDB / CSV / Supabase）",
      where: "⚡ SQLタブ / チャット「📄 CSV読込」",
      desc: "CSV/GSSをブラウザ内だけでSQL分析・クレンジングできます。「⚡ Supabase を使う」をONにするとSupabaseへのSQL実行やテーブル監視にも対応。",
      tip: "チャットの入力欄に「SELECT ...」と直接打ってそのままSQL実行もできるよ！"
    },
    {
      cat: "hub",
      icon: "⚡",
      name: "GAS API 連携・Live Preview・JSDoc書き出し",
      where: "⚙️ 設定「⚡ GAS API 連携」 / 🧩 母艦タブ",
      desc: "OAuth2自動更新でGASプロジェクト一覧取得、コード取得/編集/更新、Preview表示、scripts.run実行、JSDoc辞書の書き出しまで完結します。",
      tip: "HTML母艦タブでは単一HTMLファイルを登録してその場でライブ実行できるよ！"
    },
    {
      cat: "flow",
      icon: "🛡️",
      name: "BPMSフロー・EQゲート・2つの記憶・設定引越し",
      where: "🧭 フロータブ / 📌 記憶管理 / ⚙️ 設定「📦 設定の引越し」",
      desc: "作業の4段階管理・作業監査ログ・確定記憶の管理・全設定のJSONバックアップ/復元が行えます。",
      tip: "拡張機能を新しいバージョンに差し替える前は「📤 JSON書き出し」しておくと安心だよ！"
    }
  ];

  function openFeatureGuideModal() {
    if (typeof openMyhomeModal !== "function") return;

    const bodyHtml = `
      <div style="display:flex; flex-direction:column; gap:8px; font-size:11.5px;">
        <div style="display:flex; gap:6px; align-items:center;">
          <input id="featureGuideSearchInput" type="text" placeholder="🔍 機能名やキーワードで検索 (例: RPA, Drive, SQL)" style="flex:1; font-size:11px; padding:5px 8px;" />
        </div>
        <div id="featureGuideCatChips" style="display:flex; gap:4px; flex-wrap:wrap;">
          <button type="button" class="toggle-chip on feature-cat-chip" data-cat="all">すべて</button>
          <button type="button" class="toggle-chip feature-cat-chip" data-cat="chat">💬 チャット</button>
          <button type="button" class="toggle-chip feature-cat-chip" data-cat="rpa">🎬 RPA</button>
          <button type="button" class="toggle-chip feature-cat-chip" data-cat="media">📸 画像/Drive</button>
          <button type="button" class="toggle-chip feature-cat-chip" data-cat="sql">🦆 SQL/CSV</button>
          <button type="button" class="toggle-chip feature-cat-chip" data-cat="hub">⚡ GAS/母艦</button>
          <button type="button" class="toggle-chip feature-cat-chip" data-cat="flow">🛡️ フロー/記憶</button>
        </div>
        <div id="featureGuideList" style="max-height:330px; overflow-y:auto; display:flex; flex-direction:column; gap:7px; padding-right:2px;"></div>
      </div>
    `;

    openMyhomeModal({
      title: "📖 Myホーム コンソール 機能一覧・使い方ガイド (v3.9.5)",
      bodyHtml,
      showConfirm: false
    });

    setTimeout(() => {
      let currentCat = "all";
      const searchEl = $("featureGuideSearchInput");
      const listEl = $("featureGuideList");

      const renderList = () => {
        if (!listEl) return;
        const kw = String((searchEl && searchEl.value) || "").trim().toLowerCase();
        const filtered = FEATURE_CATALOG.filter((item) => {
          if (currentCat !== "all" && item.cat !== currentCat) return false;
          if (!kw) return true;
          const hay = `${item.name} ${item.where} ${item.desc} ${item.tip}`.toLowerCase();
          return hay.includes(kw);
        });

        listEl.innerHTML = "";
        if (filtered.length === 0) {
          listEl.innerHTML = '<div style="padding:10px; color:#64748b;">一致する機能が見つかりませんでした。</div>';
          return;
        }

        filtered.forEach((item) => {
          const card = document.createElement("div");
          card.style.cssText = "padding:8px 10px; border:1px solid #cbd5e1; border-radius:8px; background:#f8fafc;";
          card.innerHTML =
            `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:3px;">` +
              `<strong style="font-size:12px; color:#0f172a;">${item.icon} ${escapeHtml(item.name)}</strong>` +
              `<button type="button" class="btn btn-teal btn-xs ask-feature-btn" data-name="${escapeHtml(item.name)}">💬 Gemiに聞く</button>` +
            `</div>` +
            `<div style="font-size:10px; color:#0f766e; font-weight:600; margin-bottom:3px;">📍 ${escapeHtml(item.where)}</div>` +
            `<div style="font-size:11px; color:#334155; line-height:1.45; margin-bottom:3px;">${escapeHtml(item.desc)}</div>` +
            `<div style="font-size:10px; color:#b45309;">💡 ${escapeHtml(item.tip)}</div>`;
          listEl.appendChild(card);
        });

        listEl.querySelectorAll(".ask-feature-btn").forEach((b) => {
          b.addEventListener("click", () => {
            const fname = b.getAttribute("data-name") || "";
            $("myhomeModalCloseBtn")?.click();
            const chatInput = $("chatInput");
            if (chatInput) {
              chatInput.value = `「${fname}」の具体的な使い方とおすすめの活用例を教えて！`;
              chatInput.focus();
            }
          });
        });
      };

      document.querySelectorAll(".feature-cat-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
          currentCat = chip.getAttribute("data-cat") || "all";
          document.querySelectorAll(".feature-cat-chip").forEach((c) => c.classList.toggle("on", c === chip));
          renderList();
        });
      });

      if (searchEl) searchEl.addEventListener("input", renderList);
      renderList();
    }, 30);
  }

  function initChatToolsHelpPlugin() {
    $("chatFetchTabContentBtn")?.addEventListener("click", fetchActiveTabContentToChat);
    $("chatFetchTabHtmlBtn")?.addEventListener("click", fetchActiveTabRawHtml);
    $("chatQuickRunRpaBtn")?.addEventListener("click", openChatRpaLauncherModal);
    $("chatOpenFeatureGuideBtn")?.addEventListener("click", openFeatureGuideModal);
  }

  window.myhomeChatToolsPlugin = {
    fetchActiveTabContentToChat,
    fetchActiveTabRawHtml,
    getLastCapturedHtml: () => lastCapturedTabHtml,
    openChatRpaLauncherModal,
    openFeatureGuideModal
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initChatToolsHelpPlugin);
  } else {
    initChatToolsHelpPlugin();
  }
})();
