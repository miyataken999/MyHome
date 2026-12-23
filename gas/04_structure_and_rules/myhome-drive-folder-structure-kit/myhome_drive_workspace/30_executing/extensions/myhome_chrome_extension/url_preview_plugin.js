/* ==================== URL指定・マルチタブ Preview ＆ CSV保存/復元 (v4.0.12) ==================== */
(function () {
  const STORAGE_KEY_TABS = "myhome_ext_preview_tabs_v1";
  const IS_POPOUT_WIN = new URLSearchParams(location.search).get("popout") === "1";
  const IS_SPLIT_PARAM = new URLSearchParams(location.search).get("split") === "1";

  const previewState = {
    tabs: [], // { id, title, url, createdAt } - デフォルトURLは無し
    activeTabId: null,
    splitMode: IS_SPLIT_PARAM
  };

  function $(id) {
    return document.getElementById(id);
  }

  function setStatus(msg, isOk = null) {
    const el = $("previewStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.style.color =
      isOk === true ? "var(--teal-dark, #1f7a6f)" : isOk === false ? "#c0392b" : "var(--muted, #7a6f68)";
  }

  function normalizeHttpUrl(raw) {
    let val = String(raw || "").trim();
    if (!val) return "";
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(val)) {
      val = "https://" + val;
    }
    try {
      const u = new URL(val);
      if (u.protocol !== "http:" && u.protocol !== "https:") return "";
      return u.toString();
    } catch (_) {
      return "";
    }
  }

  function deriveTitleFromUrl(urlStr) {
    try {
      const u = new URL(urlStr);
      const path = u.pathname && u.pathname !== "/" ? u.pathname.replace(/\/+$/, "").slice(0, 22) : "";
      return `${u.hostname}${path}`;
    } catch (_) {
      return urlStr.slice(0, 28);
    }
  }

  function genTabId() {
    return "ptab_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  }

  function saveTabsToStorage() {
    try {
      chrome.storage.local.set({
        [STORAGE_KEY_TABS]: {
          tabs: previewState.tabs,
          activeTabId: previewState.activeTabId
        }
      });
    } catch (_) {
      // ignore
    }
  }

  function loadTabsFromStorage() {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.get([STORAGE_KEY_TABS], (res) => {
          const saved = res && res[STORAGE_KEY_TABS];
          if (saved && Array.isArray(saved.tabs)) {
            previewState.tabs = saved.tabs.filter((t) => t && normalizeHttpUrl(t.url));
            previewState.activeTabId = saved.activeTabId || (previewState.tabs[0] ? previewState.tabs[0].id : null);
          }
          resolve();
        });
      } catch (_) {
        resolve();
      }
    });
  }

  function getActiveTab() {
    if (!previewState.tabs.length) return null;
    const found = previewState.tabs.find((t) => t.id === previewState.activeTabId);
    if (found) return found;
    previewState.activeTabId = previewState.tabs[0].id;
    return previewState.tabs[0];
  }

  function syncFramesDom() {
    const stage = $("previewFrameStage");
    const emptyEl = $("previewEmptyState");
    if (!stage) return;

    const existingFrames = new Map();
    stage.querySelectorAll("iframe.preview-iframe").forEach((fr) => {
      existingFrames.set(fr.dataset.tabId, fr);
    });

    const validIds = new Set(previewState.tabs.map((t) => t.id));
    existingFrames.forEach((fr, id) => {
      if (!validIds.has(id)) {
        fr.remove();
        existingFrames.delete(id);
      }
    });

    if (emptyEl) {
      emptyEl.style.display = previewState.tabs.length === 0 ? "flex" : "none";
    }

    const activeTab = getActiveTab();
    previewState.tabs.forEach((tab) => {
      let frame = existingFrames.get(tab.id);
      if (!frame) {
        frame = document.createElement("iframe");
        frame.className = "preview-iframe";
        frame.dataset.tabId = tab.id;
        frame.setAttribute(
          "sandbox",
          "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals"
        );
        frame.setAttribute("referrerpolicy", "no-referrer-when-downgrade");
        frame.src = tab.url;
        frame.addEventListener("error", () => {
          setStatus(`⚠️ 埋め込み表示に失敗した可能性があります。「🔗 別タブで開く」も使えるよ: ${tab.title}`, false);
        });
        stage.appendChild(frame);
      }
      frame.style.display = activeTab && activeTab.id === tab.id ? "block" : "none";
    });
  }

  function renderTabBar() {
    const bar = $("previewTabBar");
    const countBadge = $("previewCountBadge");
    if (countBadge) {
      countBadge.textContent = `${previewState.tabs.length}タブ`;
    }
    if (!bar) return;
    bar.innerHTML = "";

    previewState.tabs.forEach((tab) => {
      const item = document.createElement("div");
      item.className = "preview-tab-chip" + (tab.id === previewState.activeTabId ? " active" : "");
      item.title = `${tab.title}\n${tab.url}`;

      const labelBtn = document.createElement("button");
      labelBtn.type = "button";
      labelBtn.className = "preview-tab-label";
      labelBtn.textContent = tab.title || deriveTitleFromUrl(tab.url);
      labelBtn.addEventListener("click", () => activateTab(tab.id));

      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "preview-tab-close";
      closeBtn.title = "このタブを閉じる";
      closeBtn.textContent = "×";
      closeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeTab(tab.id);
      });

      item.appendChild(labelBtn);
      item.appendChild(closeBtn);
      bar.appendChild(item);
    });
  }

  function renderActiveBar() {
    const bar = $("previewActiveBar");
    const urlText = $("previewActiveUrlText");
    const active = getActiveTab();
    if (!bar || !urlText) return;
    if (!active) {
      bar.style.display = "none";
      urlText.textContent = "-";
      return;
    }
    bar.style.display = "flex";
    urlText.textContent = active.url;
    urlText.title = active.url;
  }

  function renderAll() {
    renderTabBar();
    renderActiveBar();
    syncFramesDom();
  }

  function activateTab(id) {
    if (!previewState.tabs.some((t) => t.id === id)) return;
    previewState.activeTabId = id;
    saveTabsToStorage();
    renderAll();
  }

  function closeTab(id) {
    const idx = previewState.tabs.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const removed = previewState.tabs[idx];
    previewState.tabs.splice(idx, 1);
    if (previewState.activeTabId === id) {
      const next = previewState.tabs[idx] || previewState.tabs[idx - 1] || null;
      previewState.activeTabId = next ? next.id : null;
    }
    saveTabsToStorage();
    renderAll();
    setStatus(`🗑️ タブを閉じたよ: ${removed.title}`, null);
  }

  function addTab(rawUrl, rawTitle = "", { activate = true, silent = false } = {}) {
    const url = normalizeHttpUrl(rawUrl);
    if (!url) {
      if (!silent) setStatus("❌ 有効な http:// または https:// のURLを入力してね", false);
      return null;
    }

    const existing = previewState.tabs.find((t) => t.url === url);
    if (existing) {
      if (rawTitle && rawTitle.trim() && existing.title !== rawTitle.trim()) {
        existing.title = rawTitle.trim();
      }
      if (activate) previewState.activeTabId = existing.id;
      saveTabsToStorage();
      renderAll();
      if (!silent) setStatus(`✨ 既存のタブに切り替えたよ: ${existing.title}`, true);
      return existing;
    }

    const tab = {
      id: genTabId(),
      title: (rawTitle && rawTitle.trim()) || deriveTitleFromUrl(url),
      url,
      createdAt: new Date().toISOString()
    };
    previewState.tabs.push(tab);
    if (activate || !previewState.activeTabId) {
      previewState.activeTabId = tab.id;
    }
    saveTabsToStorage();
    renderAll();
    if (!silent) setStatus(`📺 タブを追加したよ: ${tab.title}`, true);
    return tab;
  }

  function reloadActiveTab() {
    const active = getActiveTab();
    if (!active) return;
    const stage = $("previewFrameStage");
    if (!stage) return;
    const frame = Array.from(stage.querySelectorAll("iframe.preview-iframe")).find(
      (fr) => fr.dataset.tabId === active.id
    );
    if (frame) {
      frame.src = active.url;
      setStatus(`↻ 再読込したよ: ${active.title}`, true);
    }
  }

  function clearAllTabs() {
    if (!previewState.tabs.length) return;
    if (!window.confirm(`開いている ${previewState.tabs.length} 件のプレビュータブをすべて閉じる？`)) return;
    previewState.tabs = [];
    previewState.activeTabId = null;
    saveTabsToStorage();
    renderAll();
    setStatus("🧹 すべてのプレビュータブを閉じたよ", null);
  }

  // ==================== 2ペイン相談モード (左: プレビュー / 右: Gemiチャット) ====================
  function applySplitMode(enabled) {
    previewState.splitMode = Boolean(enabled);
    document.body.classList.toggle("split-consult-mode", previewState.splitMode);
    const btn = $("previewSplitBtn");
    if (btn) {
      if (IS_POPOUT_WIN) {
        btn.textContent = previewState.splitMode ? "◫ 2ペイン中 (解除)" : "◫ 2ペイン相談";
        btn.classList.toggle("btn-primary", previewState.splitMode);
        btn.classList.toggle("btn-teal", !previewState.splitMode);
      } else {
        btn.textContent = "◫ 2ペイン小窓で相談";
      }
    }
  }

  async function handleSplitButtonClick() {
    if (!IS_POPOUT_WIN && chrome.windows && chrome.windows.create) {
      await chrome.windows.create({
        url: chrome.runtime.getURL("sidepanel.html?popout=1&split=1"),
        type: "popup",
        width: 1120,
        height: 780
      });
      setStatus("🪟 左にプレビュー・右にGemiの2ペイン小窓を開いたよ！", true);
      return;
    }
    const next = !previewState.splitMode;
    applySplitMode(next);
    if (next && chrome.windows && chrome.windows.getCurrent && chrome.windows.update) {
      try {
        const win = await chrome.windows.getCurrent();
        if (win && win.width && win.width < 880) {
          await chrome.windows.update(win.id, { width: 1120 });
        }
      } catch (_) {
        // ignore
      }
    }
    setStatus(next ? "◫ 2ペイン相談モードON（左: プレビュー / 右: Gemi）" : "◫ 通常タブ表示に戻したよ", true);
  }

  // ==================== CSV 保存 (Export) & 復元 (Import) ====================
  function escapeCsvField(value) {
    const s = String(value == null ? "" : value);
    if (/[",\r\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function parseCsvRows(text) {
    const clean = String(text || "").replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"') {
          if (clean[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\r") {
        if (clean[i + 1] === "\n") i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else if (ch === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows.filter((r) => r.some((cell) => String(cell).trim() !== ""));
  }

  function exportTabsToCsv() {
    if (!previewState.tabs.length) {
      setStatus("❌ 保存するプレビュータブがまだありません", false);
      return;
    }
    const header = ["title", "url", "active", "created_at"];
    const lines = [header.join(",")];
    previewState.tabs.forEach((tab) => {
      const isAct = tab.id === previewState.activeTabId ? "1" : "0";
      lines.push(
        [
          escapeCsvField(tab.title || ""),
          escapeCsvField(tab.url || ""),
          escapeCsvField(isAct),
          escapeCsvField(tab.createdAt || "")
        ].join(",")
      );
    });
    const csvContent = "\uFEFF" + lines.join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const dlUrl = URL.createObjectURL(blob);
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const fname = `myhome_preview_urls_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(
      now.getHours()
    )}${pad(now.getMinutes())}${pad(now.getSeconds())}.csv`;

    const a = document.createElement("a");
    a.href = dlUrl;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);
    setStatus(`📤 ${previewState.tabs.length}件のURLをCSV保存したよ (${fname})`, true);
  }

  function importTabsFromCsvText(csvText) {
    const rows = parseCsvRows(csvText);
    if (!rows.length) {
      setStatus("❌ CSVが空か、読み取れる行がありません", false);
      return;
    }

    const firstLower = rows[0].map((c) => String(c || "").trim().toLowerCase());
    let urlIdx = firstLower.findIndex((h) => h === "url" || h === "link" || h === "リンク" || h === "href");
    let titleIdx = firstLower.findIndex((h) => h === "title" || h === "name" || h === "タイトル" || h === "サイト名");
    let activeIdx = firstLower.findIndex((h) => h === "active" || h === "is_active" || h === "選択");

    let startRow = 0;
    if (urlIdx !== -1) {
      startRow = 1; // ヘッダー行あり
    } else {
      // ヘッダー無しの場合は http(s):// を含む列を自動検出
      const sampleRow = rows[0];
      urlIdx = sampleRow.findIndex((c) => /^https?:\/\//i.test(String(c || "").trim()));
      if (urlIdx === -1) {
        setStatus("❌ CSV内に url 列（または http:// / https:// のURL）が見つかりませんでした", false);
        return;
      }
      titleIdx = urlIdx === 0 && sampleRow.length > 1 ? 1 : urlIdx > 0 ? 0 : -1;
    }

    let addedCount = 0;
    let skippedCount = 0;
    let firstAddedId = null;
    let requestedActiveId = null;

    for (let i = startRow; i < rows.length; i++) {
      const r = rows[i];
      const rawUrl = r[urlIdx];
      const url = normalizeHttpUrl(rawUrl);
      if (!url) continue;

      const rawTitle = titleIdx >= 0 && r[titleIdx] ? String(r[titleIdx]).trim() : "";
      const isActFlag =
        activeIdx >= 0 && ["1", "true", "yes", "on"].includes(String(r[activeIdx] || "").trim().toLowerCase());

      const existing = previewState.tabs.find((t) => t.url === url);
      if (existing) {
        skippedCount++;
        if (isActFlag) requestedActiveId = existing.id;
        continue;
      }

      const tab = {
        id: genTabId(),
        title: rawTitle || deriveTitleFromUrl(url),
        url,
        createdAt: new Date().toISOString()
      };
      previewState.tabs.push(tab);
      addedCount++;
      if (!firstAddedId) firstAddedId = tab.id;
      if (isActFlag) requestedActiveId = tab.id;
    }

    if (requestedActiveId) {
      previewState.activeTabId = requestedActiveId;
    } else if (!previewState.activeTabId && firstAddedId) {
      previewState.activeTabId = firstAddedId;
    } else if (firstAddedId && addedCount > 0) {
      previewState.activeTabId = firstAddedId;
    }

    saveTabsToStorage();
    renderAll();

    if (addedCount === 0 && skippedCount === 0) {
      setStatus("⚠️ 復元できる有効なURLが見つかりませんでした", false);
    } else {
      setStatus(
        `📥 CSVから ${addedCount}件復元したよ` + (skippedCount > 0 ? `（重複 ${skippedCount}件スキップ）` : ""),
        true
      );
    }
  }

  // ==================== ブラウザタブ連携 & Gemi相談 ====================
  async function addCurrentBrowserTab() {
    try {
      const queryOpts = IS_POPOUT_WIN
        ? { active: true, lastFocusedWindow: true, windowType: "normal" }
        : { active: true, currentWindow: true };
      let tabs = await chrome.tabs.query(queryOpts);
      if ((!tabs || !tabs.length) && IS_POPOUT_WIN) {
        tabs = await chrome.tabs.query({ active: true, windowType: "normal" });
      }
      const t = tabs && tabs[0];
      if (!t || !normalizeHttpUrl(t.url)) {
        setStatus("❌ 今開いているタブに http(s):// のURLがありません", false);
        return;
      }
      addTab(t.url, t.title || "");
    } catch (err) {
      setStatus(`❌ 今のタブ取得に失敗: ${err.message}`, false);
    }
  }

  async function importAllOpenBrowserTabs() {
    try {
      const tabs = await chrome.tabs.query({ windowType: "normal" });
      const webTabs = tabs.filter((t) => normalizeHttpUrl(t.url));
      if (!webTabs.length) {
        setStatus("❌ 取り込めるWebタブが開いていません", false);
        return;
      }
      let added = 0;
      webTabs.forEach((t) => {
        const before = previewState.tabs.length;
        addTab(t.url, t.title || "", { activate: false, silent: true });
        if (previewState.tabs.length > before) added++;
      });
      if (!previewState.activeTabId && previewState.tabs[0]) {
        previewState.activeTabId = previewState.tabs[0].id;
      }
      saveTabsToStorage();
      renderAll();
      setStatus(`📑 開いているWebタブから ${added}件取り込んだよ（全 ${previewState.tabs.length}タブ）`, true);
    } catch (err) {
      setStatus(`❌ タブ一括取込に失敗: ${err.message}`, false);
    }
  }

  function consultGemiWithActiveTab() {
    const active = getActiveTab();
    if (!active) return;
    const chatInp = $("chatInput");
    if (chatInp) {
      const snippet = `📺 プレビュー中のページについて相談したい:\nタイトル: ${active.title}\nURL: ${active.url}\n\n`;
      if (!chatInp.value.includes(active.url)) {
        chatInp.value = chatInp.value.trim() ? `${chatInp.value.trim()}\n\n${snippet}` : snippet;
      }
      chatInp.dispatchEvent(new Event("input", { bubbles: true }));
      chatInp.focus();
    }
    if (!previewState.splitMode && typeof switchTab === "function") {
      switchTab("chat");
    }
    setStatus("💬 GemiチャットにURLをセットしたよ！そのまま質問してね", true);
  }

  let gchatPopupWindowId = null;

  async function openGoogleChatPopupWindow() {
    const gchatUrl = "https://chat.google.com/";
    if (typeof chrome !== "undefined" && chrome.windows && chrome.windows.create) {
      try {
        if (gchatPopupWindowId !== null && chrome.windows.get && chrome.windows.update) {
          try {
            const existing = await chrome.windows.get(gchatPopupWindowId);
            if (existing && existing.id) {
              await chrome.windows.update(existing.id, { focused: true });
              setStatus("💬 開いている Google Chat 小窓を前面に出したよ！", true);
              return;
            }
          } catch (_) {
            gchatPopupWindowId = null;
          }
        }
        let left;
        let top = 40;
        const popupWidth = 460;
        const popupHeight = 820;
        if (chrome.windows.getCurrent) {
          try {
            const cur = await chrome.windows.getCurrent();
            if (cur && typeof cur.left === "number" && typeof cur.width === "number") {
              left = Math.max(0, cur.left + cur.width - popupWidth - 20);
              top = Math.max(0, (cur.top || 40) + 20);
            }
          } catch (_) {}
        }
        const createOpts = {
          url: gchatUrl,
          type: "popup",
          width: popupWidth,
          height: popupHeight,
          top
        };
        if (typeof left === "number") createOpts.left = left;
        const win = await chrome.windows.create(createOpts);
        if (win && win.id) gchatPopupWindowId = win.id;
        setStatus("💬 Google Chat を独立小窓で開いたよ！ブラウザ操作と並べて使えるよ✨", true);
        return;
      } catch (err) {
        console.warn("Google Chat popup error:", err);
      }
    }
    window.open(gchatUrl, "myhome_gchat_popup", "width=460,height=820,menubar=no,toolbar=no,location=yes,status=no");
    setStatus("💬 Google Chat を別ウィンドウで開いたよ！", true);
  }

  function bindPreviewEvents() {
    const urlInp = $("previewUrlInput");
    const titleInp = $("previewTitleInput");

    const submitUrl = () => {
      if (!urlInp) return;
      const tab = addTab(urlInp.value, titleInp ? titleInp.value : "");
      if (tab) {
        urlInp.value = "";
        if (titleInp) titleInp.value = "";
      }
    };

    $("previewAddBtn")?.addEventListener("click", submitUrl);
    urlInp?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submitUrl();
      }
    });
    titleInp?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submitUrl();
      }
    });

    $("previewOpenGchatBtn")?.addEventListener("click", openGoogleChatPopupWindow);
    $("previewAddCurrentTabBtn")?.addEventListener("click", addCurrentBrowserTab);
    $("previewImportOpenTabsBtn")?.addEventListener("click", importAllOpenBrowserTabs);
    $("previewSplitBtn")?.addEventListener("click", handleSplitButtonClick);
    $("previewClearAllBtn")?.addEventListener("click", clearAllTabs);

    $("previewExportCsvBtn")?.addEventListener("click", exportTabsToCsv);
    $("previewImportCsvBtn")?.addEventListener("click", () => $("previewCsvFileInput")?.click());
    $("previewCsvFileInput")?.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        importTabsFromCsvText(text);
      } catch (err) {
        setStatus(`❌ CSV読込エラー: ${err.message}`, false);
      } finally {
        e.target.value = "";
      }
    });

    $("previewReloadBtn")?.addEventListener("click", reloadActiveTab);
    $("previewOpenExternalBtn")?.addEventListener("click", () => {
      const active = getActiveTab();
      if (!active) return;
      if (chrome.tabs && chrome.tabs.create) {
        chrome.tabs.create({ url: active.url });
      } else {
        window.open(active.url, "_blank", "noopener");
      }
    });
    $("previewCopyUrlBtn")?.addEventListener("click", async () => {
      const active = getActiveTab();
      if (!active) return;
      try {
        await navigator.clipboard.writeText(active.url);
        setStatus(`📋 URLをコピーしたよ: ${active.title}`, true);
      } catch (err) {
        setStatus(`❌ コピー失敗: ${err.message}`, false);
      }
    });
    $("previewConsultGemiBtn")?.addEventListener("click", consultGemiWithActiveTab);
  }

  document.addEventListener("DOMContentLoaded", async () => {
    bindPreviewEvents();
    applySplitMode(IS_SPLIT_PARAM);
    await loadTabsFromStorage();
    renderAll();
  });

  window.myhomeUrlPreview = {
    openUrl: (url, title = "") => addTab(url, title, { activate: true }),
    exportCsv: exportTabsToCsv,
    importCsvText: importTabsFromCsvText,
    getTabs: () => [...previewState.tabs]
  };
})();
