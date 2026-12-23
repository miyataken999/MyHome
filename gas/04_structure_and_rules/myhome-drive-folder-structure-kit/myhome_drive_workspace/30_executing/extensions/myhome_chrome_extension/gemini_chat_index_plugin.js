/* ==================== Gemini 番号付きチャット一覧まとめプラグイン (v4.0.50) ==================== */
(function () {
  const STORAGE_KEY = "myhome_gemini_chat_index_v1";
  const DUCK_TABLE_NAME = "gemini_chats";

  let chats = [];
  let onlyNumbered = true;
  let sortAsc = true;
  let searchQuery = "";
  let editingId = "";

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

  function setStatus(msg, isOk = null) {
    const el = $("gemChatIdxStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.style.color = isOk === true ? "#0f766e" : isOk === false ? "#b91c1c" : "#475569";
  }

  function parseChatNumber(title) {
    let clean = String(title || "").trim();
    clean = clean.replace(/^Gemini\s*(Chat)?\s*[:：\-]\s*/i, "").trim();
    const m = clean.match(/^(\d{1,4})(?:[_\-\s：:・]+(\d{1,4}))?(?:[_\-\s：:・]+(.*))?$/);
    if (!m) {
      return { hasNumber: false, numStr: "", numVal: 999999, subNum: 0, shortTitle: clean };
    }
    const primary = m[1];
    const secondary = m[2] || "";
    const rest = (m[3] || "").trim();
    const numStr = secondary ? `${primary}_${secondary}` : primary;
    return {
      hasNumber: true,
      numStr,
      numVal: parseInt(primary, 10),
      subNum: secondary ? parseInt(secondary, 10) : 0,
      shortTitle: rest || clean
    };
  }

  function normalizeEntry(raw) {
    const title = String((raw && raw.title) || "").trim() || "(無題チャット)";
    const url = String((raw && raw.url) || "").trim();
    const memo = String((raw && raw.memo) || "").trim();
    const parsed = parseChatNumber(title);
    const id =
      String((raw && raw.id) || "").trim() ||
      (url ? url.replace(/[^a-zA-Z0-9]/g, "_").slice(-32) : `gchat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    return {
      id,
      chat_no: raw && raw.chat_no !== undefined ? String(raw.chat_no) : parsed.numStr,
      num_val: parsed.hasNumber ? parsed.numVal : 999999,
      sub_num: parsed.subNum,
      has_number: raw && raw.has_number !== undefined ? Boolean(raw.has_number) : parsed.hasNumber,
      title,
      url,
      memo,
      updated_at: String((raw && raw.updated_at) || new Date().toISOString())
    };
  }

  function loadChats() {
    return new Promise((resolve) => {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get([STORAGE_KEY], (res) => {
          const arr = Array.isArray(res && res[STORAGE_KEY]) ? res[STORAGE_KEY] : [];
          chats = arr.map(normalizeEntry);
          resolve(chats);
        });
      } else {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          const arr = raw ? JSON.parse(raw) : [];
          chats = Array.isArray(arr) ? arr.map(normalizeEntry) : [];
        } catch (_) {
          chats = [];
        }
        resolve(chats);
      }
    });
  }

  function saveChats() {
    return new Promise((resolve) => {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ [STORAGE_KEY]: chats }, () => resolve());
      } else {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
        } catch (_) {}
        resolve();
      }
    });
  }

  function mergeEntries(incomingList) {
    let added = 0;
    let updated = 0;
    const byUrl = new Map();
    const byTitle = new Map();

    chats.forEach((c, idx) => {
      if (c.url) byUrl.set(c.url, idx);
      byTitle.set(c.title.toLowerCase(), idx);
    });

    (incomingList || []).forEach((raw) => {
      const norm = normalizeEntry(raw);
      if (!norm.title && !norm.url) return;
      let hitIdx = norm.url && byUrl.has(norm.url) ? byUrl.get(norm.url) : -1;
      if (hitIdx < 0 && norm.title) {
        const tIdx = byTitle.get(norm.title.toLowerCase());
        if (tIdx !== undefined && (!chats[tIdx].url || !norm.url || chats[tIdx].url === norm.url)) {
          hitIdx = tIdx;
        }
      }
      if (hitIdx >= 0) {
        const prev = chats[hitIdx];
        chats[hitIdx] = {
          ...prev,
          title: norm.title.length >= prev.title.length ? norm.title : prev.title,
          url: norm.url || prev.url,
          memo: norm.memo || prev.memo,
          chat_no: norm.chat_no || prev.chat_no,
          num_val: norm.has_number ? norm.num_val : prev.num_val,
          sub_num: norm.has_number ? norm.sub_num : prev.sub_num,
          has_number: norm.has_number || prev.has_number,
          updated_at: new Date().toISOString()
        };
        updated++;
      } else {
        chats.push(norm);
        const newIdx = chats.length - 1;
        if (norm.url) byUrl.set(norm.url, newIdx);
        byTitle.set(norm.title.toLowerCase(), newIdx);
        added++;
      }
    });

    return { added, updated };
  }

  function getFilteredAndSorted() {
    const q = searchQuery.trim().toLowerCase();
    const list = chats.filter((c) => {
      if (onlyNumbered && !c.has_number) return false;
      if (!q) return true;
      const hay = `${c.chat_no} ${c.title} ${c.url} ${c.memo}`.toLowerCase();
      return hay.includes(q);
    });

    list.sort((a, b) => {
      if (a.has_number !== b.has_number) return a.has_number ? -1 : 1;
      if (a.num_val !== b.num_val) return sortAsc ? a.num_val - b.num_val : b.num_val - a.num_val;
      if (a.sub_num !== b.sub_num) return sortAsc ? a.sub_num - b.sub_num : b.sub_num - a.sub_num;
      return sortAsc ? a.title.localeCompare(b.title, "ja") : b.title.localeCompare(a.title, "ja");
    });

    return list;
  }

  async function openOrFocusChatUrl(url, title) {
    const cleanUrl = String(url || "").trim();
    if (!cleanUrl) {
      setStatus("⚠️ このチャットにはURLがまだ登録されていないよ（編集ボタン✏️でURLを追加できるよ）", false);
      return;
    }
    try {
      const allTabs = await chrome.tabs.query({ windowType: "normal" });
      const existing = allTabs.find((t) => t.url && (t.url === cleanUrl || t.url.startsWith(cleanUrl)));
      if (existing) {
        await chrome.tabs.update(existing.id, { active: true });
        if (existing.windowId) await chrome.windows.update(existing.windowId, { focused: true });
        setStatus(`✨ 開いていたタブへ移動したよ: ${title || cleanUrl}`, true);
      } else {
        await chrome.tabs.create({ url: cleanUrl });
        setStatus(`🚀 新しいタブで開いたよ: ${title || cleanUrl}`, true);
      }
    } catch (err) {
      setStatus(`❌ タブを開けませんでした: ${err.message}`, false);
    }
  }
  function renderList() {
    const listEl = $("gemChatIdxList");
    const badgeEl = $("gemChatIdxBadge");
    if (!listEl) return;

    const numberedCount = chats.filter((c) => c.has_number).length;
    const viewList = getFilteredAndSorted();
    if (badgeEl) {
      badgeEl.textContent = `番号付き ${numberedCount}件 / 全${chats.length}件`;
    }

    listEl.innerHTML = "";
    if (viewList.length === 0) {
      listEl.innerHTML = `
        <div style="font-size:11px; color:#64748b; padding:10px 8px; text-align:center; border:1px dashed #cbd5e1; border-radius:8px; background:#fff;">
          ${chats.length === 0
            ? "まだチャット一覧が空だよ。<br>Geminiを開いた状態で <b>「🔍 Geminiタブから取込」</b> または <b>「📥 サイト一覧から抽出」</b> を押してみてね✨"
            : "条件に一致するチャットがありません（「番号付きのみ」をOFFにすると全件表示されるよ）。"}
        </div>`;
      return;
    }

    viewList.forEach((item) => {
      const card = document.createElement("div");
      card.className = "gem-chat-idx-item";

      if (editingId === item.id) {
        card.innerHTML = `
          <div style="display:flex; flex-direction:column; gap:4px; width:100%;">
            <input type="text" class="gci-edit-title" value="${escapeHtml(item.title)}" placeholder="チャット名 (例: 011_workadventuresupabse)" style="font-size:11px;" />
            <input type="url" class="gci-edit-url" value="${escapeHtml(item.url)}" placeholder="https://gemini.google.com/app/..." style="font-size:10.5px; font-family:monospace;" />
            <input type="text" class="gci-edit-memo" value="${escapeHtml(item.memo)}" placeholder="メモ（役割・内容など）" style="font-size:10.5px;" />
            <div style="display:flex; gap:4px; justify-content:flex-end;">
              <button type="button" class="btn btn-primary btn-xs gci-save-btn">💾 保存</button>
              <button type="button" class="btn btn-sub btn-xs gci-cancel-btn">✕ 取消</button>
            </div>
          </div>
        `;
        card.querySelector(".gci-save-btn").addEventListener("click", async () => {
          const newTitle = String(card.querySelector(".gci-edit-title")?.value || "").trim() || item.title;
          const newUrl = String(card.querySelector(".gci-edit-url")?.value || "").trim();
          const newMemo = String(card.querySelector(".gci-edit-memo")?.value || "").trim();
          const idx = chats.findIndex((c) => c.id === item.id);
          if (idx >= 0) {
            chats[idx] = normalizeEntry({ ...chats[idx], title: newTitle, url: newUrl, memo: newMemo });
            await saveChats();
          }
          editingId = "";
          renderList();
          setStatus(`✅ 「${newTitle}」を更新したよ！`, true);
        });
        card.querySelector(".gci-cancel-btn").addEventListener("click", () => {
          editingId = "";
          renderList();
        });
      } else {
        const noBadge = item.has_number
          ? `<span class="gem-chat-no-badge">${escapeHtml(item.chat_no)}</span>`
          : `<span class="gem-chat-no-badge none">無番</span>`;
        const shortUrl = item.url ? item.url.replace(/^https?:\/\//i, "").slice(0, 44) : "URL未設定";
        card.innerHTML = `
          <div class="gem-chat-idx-row">
            <div class="gem-chat-idx-main" title="${escapeHtml(item.url || item.title)}" style="cursor:${item.url ? "pointer" : "default"};">
              <div style="display:flex; align-items:center; gap:5px; min-width:0;">
                ${noBadge}
                <span class="gem-chat-idx-title">${escapeHtml(item.title)}</span>
              </div>
              <div class="gem-chat-idx-sub">
                ${item.memo ? `<span style="color:#0f766e;">${escapeHtml(item.memo)}</span> · ` : ""}
                <span style="font-family:monospace;">${escapeHtml(shortUrl)}</span>
              </div>
            </div>
            <div style="display:flex; gap:3px; flex-shrink:0; align-items:center;">
              <button type="button" class="btn btn-primary btn-xs gci-open-btn" ${item.url ? "" : "disabled"} title="このチャットを開く">🚀</button>
              <button type="button" class="btn btn-sub btn-xs gci-edit-btn" title="編集">✏️</button>
              <button type="button" class="btn btn-sub btn-xs gci-del-btn" title="削除">🗑️</button>
            </div>
          </div>
        `;
        card.querySelector(".gem-chat-idx-main").addEventListener("click", () => {
          if (item.url) openOrFocusChatUrl(item.url, item.title);
        });
        card.querySelector(".gci-open-btn").addEventListener("click", () => openOrFocusChatUrl(item.url, item.title));
        card.querySelector(".gci-edit-btn").addEventListener("click", () => {
          editingId = item.id;
          renderList();
        });
        card.querySelector(".gci-del-btn").addEventListener("click", async () => {
          chats = chats.filter((c) => c.id !== item.id);
          await saveChats();
          renderList();
          setStatus(`🗑️ 「${item.title}」を一覧から削除したよ`, true);
        });
      }

      listEl.appendChild(card);
    });
  }
  async function scanGeminiTabsAndSidebar() {
    setStatus("🔍 開いているGeminiタブをスキャン中...", null);
    const collected = [];
    try {
      const allTabs = await chrome.tabs.query({ windowType: "normal" });
      allTabs.forEach((t) => {
        const u = String(t.url || "");
        if (!u.includes("gemini.google.com/app/")) return;
        const cleanTitle = String(t.title || "")
          .replace(/\s*[-–|]\s*Google Gemini$/i, "")
          .replace(/^Gemini\s*[-–|:]\s*/i, "")
          .trim();
        if (cleanTitle) {
          collected.push({ title: cleanTitle, url: u.split("?")[0] });
        }
      });

      if (collected.length === 0) {
        setStatus("⚠️ 開いているGeminiチャットタブが見つからなかったよ（「➕ 現タブ追加」や「📋 貼付取込」も使えるよ）", false);
        return;
      }

      const { added, updated } = mergeEntries(collected);
      await saveChats();
      renderList();
      setStatus(`✅ スキャン完了！新規 ${added}件 / 更新 ${updated}件`, true);
    } catch (err) {
      setStatus(`❌ スキャンエラー: ${err.message}`, false);
    }
  }
  async function importFromChromeHistory() {
    if (typeof chrome === "undefined" || !chrome.history || typeof chrome.history.search !== "function") {
      setStatus("⚠️ Chrome履歴API (history権限) が利用できません。拡張を再読み込みしてね。", false);
      return;
    }
    setStatus("📜 Chrome履歴から Gemini チャットURLを一括検索中...", null);
    try {
      const items = await chrome.history.search({
        text: "gemini.google.com/app/",
        startTime: 0,
        maxResults: 5000
      });
      const byUrl = new Map();
      (items || []).forEach((it) => {
        const rawUrl = String(it && it.url ? it.url : "").trim();
        if (!rawUrl) return;
        const cleanUrl = rawUrl.split("?")[0].split("#")[0].replace(/\/+$/, "");
        const m = cleanUrl.match(/^https:\/\/gemini\.google\.com\/app\/([a-zA-Z0-9_-]+)$/i);
        if (!m) return;
        const chatId = m[1];
        let cleanTitle = String(it.title || "")
          .replace(/\s*[-–|]\s*Google Gemini$/i, "")
          .replace(/^Gemini\s*[-–|:]\s*/i, "")
          .trim();
        if (!cleanTitle || /^Google\s*Gemini$/i.test(cleanTitle) || /^Gemini$/i.test(cleanTitle)) {
          cleanTitle = `Gemini (${chatId.slice(0, 8)})`;
        }
        const prev = byUrl.get(cleanUrl);
        if (!prev || cleanTitle.length > prev.title.length) {
          byUrl.set(cleanUrl, { title: cleanTitle, url: cleanUrl });
        }
      });

      const collected = Array.from(byUrl.values());
      if (collected.length === 0) {
        setStatus("⚠️ Chrome履歴内に Gemini チャットURL (gemini.google.com/app/...) が見つかりませんでした。", false);
        return;
      }

      const { added, updated } = mergeEntries(collected);
      await saveChats();
      renderList();
      setStatus(`✅ Chrome履歴から ${collected.length}件 取得（新規 ${added}件 / 更新 ${updated}件）`, true);
    } catch (err) {
      setStatus(`❌ 履歴取込エラー: ${err.message}`, false);
    }
  }

  async function importFromSiteLinks() {
    const tbl = typeof state !== "undefined" && state.csvTables ? state.csvTables["site_links"] : null;
    if (!tbl || !Array.isArray(tbl.rows) || tbl.rows.length === 0) {
      setStatus("⚠️ 関連サイト一覧 (site_links) にデータがありません。", false);
      return;
    }
    const found = [];
    tbl.rows.forEach((r) => {
      const u = String(r.url || "").trim();
      const n = String(r.name || "").trim();
      if (/gemini\.google\.com\/app\//i.test(u) || /gemini\s*chat/i.test(n)) {
        found.push({
          title: n.replace(/^Gemini\s*Chat\s*[:：]\s*/i, "").trim() || u,
          url: u,
          memo: String(r.memo || "").trim()
        });
      }
    });
    if (found.length === 0) {
      setStatus("⚠️ 関連サイト一覧の中に Gemini チャットのリンクが見つかりませんでした。", false);
      return;
    }
    const { added, updated } = mergeEntries(found);
    await saveChats();
    renderList();
    setStatus(`📥 関連サイト一覧から ${found.length}件 抽出（新規 ${added} / 更新 ${updated}）`, true);
  }

  async function importFromPastedText() {
    const raw = String($("gemChatIdxPasteInput")?.value || "").trim();
    if (!raw) {
      setStatus("⚠️ 貼り付け欄にテキストを入れてね！", false);
      return;
    }
    const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const parsed = [];
    lines.forEach((line) => {
      const cleanLine = line.replace(/^\d+\.\s*/, "").replace(/\[GeminiChat\]/gi, "").replace(/^["「]|["」]$/g, "").trim();
      const urlMatch = cleanLine.match(/(https:\/\/gemini\.google\.com\/[^\s)\]]+)/i);
      const url = urlMatch ? urlMatch[1] : "";
      let title = cleanLine.replace(url, "").replace(/[\t,|]+/g, " ").trim();
      if (!title && url) title = url;
      if (title) parsed.push({ title, url });
    });

    if (parsed.length === 0) {
      setStatus("⚠️ 取り込める行が見つかりませんでした。", false);
      return;
    }
    const { added, updated } = mergeEntries(parsed);
    await saveChats();
    renderList();
    if ($("gemChatIdxPasteBox")) $("gemChatIdxPasteBox").style.display = "none";
    if ($("gemChatIdxPasteInput")) $("gemChatIdxPasteInput").value = "";
    setStatus(`📋 テキストから ${parsed.length}件 取り込み（新規 ${added} / 更新 ${updated}）`, true);
  }

  function exportMarkdownToClipboard() {
    const list = getFilteredAndSorted();
    if (list.length === 0) {
      setStatus("⚠️ まとめ出力するチャットがありません。", false);
      return;
    }
    const lines = [`# 🤖 Gemini チャット一覧 (${list.length}件)`, ""];
    list.forEach((c) => {
      const prefix = c.has_number ? `\`${c.chat_no}\` ` : "";
      const linkPart = c.url ? ` — ${c.url}` : "";
      const memoPart = c.memo ? ` (${c.memo})` : "";
      lines.push(`- ${prefix}**${c.title}**${memoPart}${linkPart}`);
    });
    navigator.clipboard.writeText(lines.join("\n")).then(
      () => setStatus(`📋 ${list.length}件のMarkdownまとめをクリップボードにコピーしたよ！`, true),
      (err) => setStatus(`❌ コピー失敗: ${err.message}`, false)
    );
  }

  function registerToDuckDb() {
    const list = getFilteredAndSorted();
    if (list.length === 0) {
      setStatus("⚠️ DuckDBに登録するチャットがありません。", false);
      return;
    }
    if (!window.myhomeCsvPlugin || typeof window.myhomeCsvPlugin.registerCsvText !== "function") {
      setStatus("❌ DuckDB CSVプラグインが見つかりません。", false);
      return;
    }
    const escCsv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = ["chat_no", "title", "url", "memo", "updated_at"].join(",");
    const body = list.map((c) => [c.chat_no, c.title, c.url, c.memo, c.updated_at].map(escCsv).join(",")).join("\n");
    const tbl = window.myhomeCsvPlugin.registerCsvText(DUCK_TABLE_NAME, `${header}\n${body}`, "gemini_chat_index");
    setStatus(`🦆 DuckDBテーブル「${tbl.name}」に ${tbl.rows.length}件 登録したよ！`, true);
  }

  function exportCsvFile() {
    const list = getFilteredAndSorted();
    if (list.length === 0) {
      setStatus("⚠️ CSV出力するチャットがありません。", false);
      return;
    }
    if (!window.myhomeCsvEngine || !window.myhomeCsvEngine.toCsv || !window.myhomeCsvEngine.downloadCsv) {
      setStatus("❌ CSVエンジンが見つかりません。", false);
      return;
    }
    const rows = list.map((c) => ({
      chat_no: c.chat_no,
      title: c.title,
      url: c.url,
      memo: c.memo,
      updated_at: c.updated_at
    }));
    const csvText = window.myhomeCsvEngine.toCsv(["chat_no", "title", "url", "memo", "updated_at"], rows);
    window.myhomeCsvEngine.downloadCsv(`gemini_chats_${new Date().toISOString().slice(0, 10)}.csv`, csvText);
    setStatus(`📤 ${list.length}件をCSVで書き出したよ！`, true);
  }

  function syncToSiteLinks() {
    const list = getFilteredAndSorted().filter((c) => c.url);
    if (list.length === 0) {
      setStatus("⚠️ URL付きのチャットがありません。", false);
      return;
    }
    if (!window.myhomeCsvPlugin || typeof window.myhomeCsvPlugin.upsertSiteLink !== "function") {
      setStatus("❌ site_links プラグインが見つかりません。", false);
      return;
    }
    let count = 0;
    list.forEach((c) => {
      window.myhomeCsvPlugin.upsertSiteLink({
        name: `Gemini Chat: ${c.title}`,
        category: "AI",
        url: c.url,
        memo: c.memo || (c.has_number ? `No.${c.chat_no}` : "Geminiチャット")
      });
      count++;
    });
    if (window.myhomeSitesTab && typeof window.myhomeSitesTab.refresh === "function") {
      window.myhomeSitesTab.refresh();
    }
    setStatus(`🌐 関連サイト一覧 (site_links) に ${count}件 反映したよ！`, true);
  }
  function init() {
    $("gemChatIdxScanBtn")?.addEventListener("click", () => scanGeminiTabsAndSidebar());
    $("gemChatIdxFromHistoryBtn")?.addEventListener("click", () => importFromChromeHistory());
    $("gemChatIdxFromSitesBtn")?.addEventListener("click", () => importFromSiteLinks());
    $("gemChatIdxTogglePasteBtn")?.addEventListener("click", () => {
      const box = $("gemChatIdxPasteBox");
      if (box) box.style.display = box.style.display === "none" ? "block" : "none";
    });
    $("gemChatIdxPasteRunBtn")?.addEventListener("click", () => importFromPastedText());
    $("gemChatIdxAddCurrentBtn")?.addEventListener("click", async () => {
      try {
        const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
        const tab = tabs && tabs[0];
        if (!tab || !tab.url) return;
        const cleanTitle = String(tab.title || tab.url).replace(/\s*[-–|]\s*Google Gemini$/i, "").trim();
        const { added, updated } = mergeEntries([{ title: cleanTitle, url: tab.url.split("?")[0] }]);
        await saveChats();
        renderList();
        setStatus(`➕ 今のタブを取り込んだよ（新規 ${added} / 更新 ${updated}）`, true);
      } catch (err) {
        setStatus(`❌ エラー: ${err.message}`, false);
      }
    });

    $("gemChatIdxOnlyNumChk")?.addEventListener("change", (e) => {
      onlyNumbered = Boolean(e.target.checked);
      renderList();
    });
    $("gemChatIdxSortBtn")?.addEventListener("click", () => {
      sortAsc = !sortAsc;
      const btn = $("gemChatIdxSortBtn");
      if (btn) btn.textContent = sortAsc ? "🔢 昇順 (000→)" : "🔢 降順 (999→)";
      renderList();
    });
    $("gemChatIdxSearchInput")?.addEventListener("input", (e) => {
      searchQuery = String(e.target.value || "");
      renderList();
    });

    $("gemChatIdxCopyMdBtn")?.addEventListener("click", exportMarkdownToClipboard);
    $("gemChatIdxDuckBtn")?.addEventListener("click", registerToDuckDb);
    $("gemChatIdxCsvBtn")?.addEventListener("click", exportCsvFile);
    $("gemChatIdxSyncSitesBtn")?.addEventListener("click", syncToSiteLinks);

    loadChats().then(() => renderList());
  }

  window.myhomeGeminiChatIndex = {
    getAll: () => [...chats],
    scanGeminiTabsAndSidebar,
    importFromChromeHistory,
    importFromSiteLinks,
    renderList
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
