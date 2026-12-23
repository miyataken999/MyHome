/* ==================== MyHome タブ内容全文 Google Drive 保存プラグイン (v3.9.8) ==================== */
(function () {
  function $(id) { return document.getElementById(id); }

  function notifyChat(msg) {
    if (typeof window.appendChatBubble === "function") {
      window.appendChatBubble("system", msg);
    }
  }

  async function getActiveNormalTab() {
    if (!chrome.tabs || !chrome.tabs.query) return null;
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    return tabs && tabs[0] ? tabs[0] : null;
  }

  async function extractFullTabSnapshot(maxBodyChars = 200000) {
    if (!chrome.scripting || !chrome.scripting.executeScript) {
      throw new Error("scripting権限が有効になっていません。chrome://extensions で更新してね。");
    }
    const tab = await getActiveNormalTab();
    if (!tab || !tab.id || /^(chrome|edge|about):/i.test(tab.url || "")) {
      throw new Error("通常のWebページ（https://...）を開いた状態で実行してね。");
    }

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      args: [maxBodyChars],
      func: (limitChars) => {
        const title = document.title || "";
        const url = location.href || "";
        const selection = window.getSelection ? String(window.getSelection()).trim() : "";
        const rawBody = document.body && document.body.innerText ? document.body.innerText : "";
        const normalized = rawBody.replace(/\n{3,}/g, "\n\n").trim();
        const fullText = normalized.slice(0, limitChars);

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
          selection: selection.slice(0, 10000),
          fullText,
          totalLength: normalized.length,
          fields: fields.slice(0, 40)
        };
      }
    });

    const data = results && results[0] ? results[0].result : null;
    if (!data) throw new Error("ページ内容を読み取れませんでした。");
    data.capturedAt = new Date().toISOString();
    return data;
  }

  async function saveTabContentToDrive() {
    const btn = $("chatSaveTabDriveBtn");
    const origText = btn ? btn.textContent : "";
    if (btn) {
      btn.disabled = true;
      btn.textContent = "⏳ 保存中...";
    }

    try {
      if (!window.myhomeDriveImagePlugin || typeof window.myhomeDriveImagePlugin.uploadTextToDrive !== "function") {
        throw new Error("Google Drive保存プラグイン（drive_image_plugin）が準備できていません。");
      }

      const data = await extractFullTabSnapshot(200000);
      const mdLines = [
        `# ${data.title || "Untitled Page"}`,
        "",
        `- **URL**: ${data.url}`,
        `- **取得日時**: ${data.capturedAt}`,
        `- **文字数**: ${data.totalLength.toLocaleString()}文字`,
        "",
        "---",
        ""
      ];
      if (data.selection) {
        mdLines.push("## 選択テキスト", "", data.selection, "");
      }
      mdLines.push("## ページ本文（全文）", "", data.fullText || "(本文なし)", "");
      if (data.fields && data.fields.length > 0) {
        mdLines.push(`## 検出入力欄 (${data.fields.length}件)`, "");
        data.fields.forEach((f) => {
          mdLines.push(`- ${f.label} (${f.type}: \`${f.selector}\`)`);
        });
        mdLines.push("");
      }

      const safeTitle = String(data.title || "tab_content")
        .replace(/[\\/:*?"<>|\r\n]+/g, "_")
        .replace(/\s+/g, "_")
        .slice(0, 40)
        .replace(/^_+|_+$/g, "") || "tab_content";
      const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      const fileName = `tab_${safeTitle}_${ts}.md`;

      const res = await window.myhomeDriveImagePlugin.uploadTextToDrive(
        mdLines.join("\n"),
        fileName,
        "text/markdown; charset=utf-8"
      );

      const driveLink = res && res.webViewLink
        ? res.webViewLink
        : (res && res.id ? `https://drive.google.com/file/d/${res.id}/view` : "");

      const chatInput = $("chatInput");
      if (chatInput && !chatInput.value.trim() && driveLink) {
        chatInput.value = `📄 Drive保存済みタブ内容: ${data.title}\n元URL: ${data.url}\nDrive: ${driveLink}`;
        chatInput.dispatchEvent(new Event("input", { bubbles: true }));
      }

      notifyChat(
        `☁️ **タブ内容の全文を Google ドライブへ保存したよ！**\n` +
        `- ファイル名: \`${res.name || fileName}\`\n` +
        `- 保存文字数: ${data.fullText.length.toLocaleString()}文字（全体 ${data.totalLength.toLocaleString()}文字）` +
        (driveLink ? `\n- Driveリンク: ${driveLink}` : "") +
        `\n（設定タブの「保存先フォルダID」に保存されたよ✨）`
      );
    } catch (err) {
      notifyChat(`❌ タブ内容のDrive保存エラー: ${err.message}`);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText || "☁️ タブDrive保存";
      }
    }
  }

  function bindTabDriveSaveUI() {
    $("chatSaveTabDriveBtn")?.addEventListener("click", saveTabContentToDrive);
  }

  window.myhomeTabDriveSave = {
    saveTabContentToDrive,
    extractFullTabSnapshot
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindTabDriveSaveUI);
  } else {
    bindTabDriveSaveUI();
  }
})();
