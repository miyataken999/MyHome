/* ==================== MyHome 関連サイト・タブ管理専用タブ (v4.0.0) ==================== */
(function () {
  let selectedCategory = "ALL";
  function $(id) { return document.getElementById(id); }
  function escapeHtml(raw) {
    return String(raw || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function setSitesStatus(msg, isOk = null) {
    const el = $("sitesTabStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.style.color = isOk === true ? "var(--teal-dark, #0f766e)" : (isOk === false ? "#c0392b" : "var(--muted, #64748b)");
  }
  function getSiteRowsWithIndex() {
    const tbl = typeof state !== "undefined" && state.csvTables ? state.csvTables["site_links"] : null;
    if (!tbl || !Array.isArray(tbl.rows)) return [];
    return tbl.rows.map((row, idx) => ({ row, idx })).filter((item) => item.row && item.row.url);
  }
  function getCategoryIcon(cat) {
    const c = String(cat || "").toLowerCase();
    if (c.includes("ai") || c.includes("gemi") || c.includes("llm")) return "🤖";
    if (c.includes("開発") || c.includes("dev") || c.includes("git") || c.includes("gas") || c.includes("sql")) return "💻";
    if (c.includes("案件") || c.includes("仕事") || c.includes("業務") || c.includes("bpms")) return "💼";
    if (c.includes("お気に入り") || c.includes("重要") || c.includes("マイホーム")) return "⭐";
    return "🔗";
  }
  function renderCategoryChips(allItems) {
    const wrap = $("sitesCategoryChips");
    if (!wrap) return;
    const counts = new Map();
    allItems.forEach(({ row }) => {
      const cat = String(row.category || "未分類").trim() || "未分類";
      counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    if (selectedCategory !== "ALL" && !counts.has(selectedCategory)) selectedCategory = "ALL";
    wrap.innerHTML = "";
    const makeChip = (label, value, count) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `site-chip ${selectedCategory === value ? "active" : ""}`;
      btn.textContent = `${label} (${count})`;
      btn.addEventListener("click", () => { selectedCategory = value; renderSitesList(); });
      return btn;
    };
    wrap.appendChild(makeChip("すべて", "ALL", allItems.length));
    Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).forEach(([cat, cnt]) => {
      wrap.appendChild(makeChip(`${getCategoryIcon(cat)} ${cat}`, cat, cnt));
    });
  }
  async function openOrFocusUrl(url) {
    const cleanUrl = String(url || "").trim();
    if (!cleanUrl) return;
    try {
      const allTabs = await chrome.tabs.query({ windowType: "normal" });
      const existing = allTabs.find((t) => t.url && (t.url === cleanUrl || t.url.startsWith(cleanUrl)));
      let targetTab = null;
      if (existing) {
        await chrome.tabs.update(existing.id, { active: true });
        if (existing.windowId) await chrome.windows.update(existing.windowId, { focused: true });
        targetTab = existing;
        setSitesStatus(`✨ 開いていたタブへジャンプしたよ: ${existing.title || cleanUrl}`, true);
      } else {
        targetTab = await chrome.tabs.create({ url: cleanUrl });
        setSitesStatus(`🚀 新しいタブで開いたよ: ${cleanUrl}`, true);
      }
      if (typeof refreshActiveTab === "function") await refreshActiveTab();
      setTimeout(() => renderOpenTabsForSites(), 250);

      if (window.myhomeSiteOverlay && typeof window.myhomeSiteOverlay.findMatchingForUrl === "function") {
        const matched = window.myhomeSiteOverlay.findMatchingForUrl(cleanUrl);
        if (matched.length > 0 && targetTab && targetTab.id) {
          setTimeout(() => {
            window.myhomeSiteOverlay.requestInjectionWithApproval(matched[0], targetTab.id);
          }, 550);
        }
      }
    } catch (err) {
      setSitesStatus(`❌ 開くのに失敗しました: ${err.message}`, false);
    }
  }

  function renderSitesList() {
    const listEl = $("sitesLinkList");
    const countBadge = $("sitesCountBadge");
    if (!listEl) return;
    const allItems = getSiteRowsWithIndex();
    renderCategoryChips(allItems);
    const q = String($("sitesSearchInput")?.value || "").trim().toLowerCase();
    const filtered = allItems.filter(({ row }) => {
      const cat = String(row.category || "未分類").trim() || "未分類";
      if (selectedCategory !== "ALL" && cat !== selectedCategory) return false;
      if (!q) return true;
      const hay = `${row.name || ""} ${row.url || ""} ${row.category || ""} ${row.memo || ""}`.toLowerCase();
      return hay.includes(q);
    });
    if (countBadge) countBadge.textContent = filtered.length === allItems.length ? `${allItems.length}件` : `${filtered.length} / ${allItems.length}件`;
    listEl.innerHTML = "";
    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.style.cssText = "font-size:11.5px; color:var(--muted); padding:14px 8px; text-align:center; border:1px dashed var(--line); border-radius:8px; background:#fff;";
      empty.innerHTML = allItems.length === 0 ? "まだ関連サイトが登録されていないよ。<br>上の「➕ サイト追加」や「📑 全タブ一括登録」、または「📦 同梱読込」で追加できるよ✨" : "検索条件に一致するサイトが見つかりませんでした。";
      listEl.appendChild(empty);
      return;
    }
    filtered.forEach(({ row, idx }) => {
      const card = document.createElement("div");
      card.className = "site-card";
      const cat = String(row.category || "お気に入り").trim();
      const icon = getCategoryIcon(cat);
      const shortUrl = String(row.url || "").replace(/^https?:\/\//i, "").slice(0, 58);
      const matchedOverlays = (window.myhomeSiteOverlay && typeof window.myhomeSiteOverlay.findMatchingForUrl === "function")
        ? window.myhomeSiteOverlay.findMatchingForUrl(row.url)
        : [];
      const ovlBadgeHtml = matchedOverlays.length
        ? `<span style="font-size:10px;background:#f0fdfa;color:#0f766e;padding:1px 5px;border-radius:99px;border:1px solid #99f6e4;margin-left:4px;">🧩 ${matchedOverlays.length}</span>`
        : "";
      card.innerHTML = `
        <div class="site-card-main">
          <div class="site-card-title-row">
            <span class="site-card-title" title="${escapeHtml(row.name || row.url)}">${icon} ${escapeHtml(row.name || row.url)}${ovlBadgeHtml}</span>
            <span class="site-cat-badge">${escapeHtml(cat)}</span>
          </div>
          <div class="site-card-url" title="${escapeHtml(row.url)}">${escapeHtml(shortUrl)}${String(row.url || "").length > 65 ? "…" : ""}</div>
          ${row.memo ? `<div class="site-card-memo">${escapeHtml(row.memo)}</div>` : ""}
        </div>
        <div class="site-card-actions">
          <button type="button" class="btn btn-teal btn-xs site-act-open">🚀 開く</button>
          <button type="button" class="btn btn-sub btn-xs site-act-overlay" title="独自ボタン定義を作成・編集">🧩</button>
          <button type="button" class="btn btn-sub btn-xs site-act-copy" title="URLコピー">📋</button>
          <button type="button" class="btn btn-sub btn-xs site-act-chat" title="チャットへ添付">📎</button>
          <button type="button" class="btn btn-sub btn-xs site-act-edit" title="編集">✏️</button>
          <button type="button" class="btn btn-sub btn-xs site-act-del" title="削除">🗑️</button>
        </div>`;
      card.querySelector(".site-card-main")?.addEventListener("click", () => openOrFocusUrl(row.url));
      card.querySelector(".site-act-open")?.addEventListener("click", (e) => { e.stopPropagation(); openOrFocusUrl(row.url); });
      card.querySelector(".site-act-overlay")?.addEventListener("click", (e) => {
        e.stopPropagation();
        if (window.myhomeSiteOverlay && typeof window.myhomeSiteOverlay.openEditorForUrl === "function") {
          window.myhomeSiteOverlay.openEditorForUrl(row.name || "", row.url || "");
        }
      });
      card.querySelector(".site-act-copy")?.addEventListener("click", async (e) => {
        e.stopPropagation();
        try { await navigator.clipboard.writeText(row.url); setSitesStatus(`📋 URLをコピーしたよ: ${row.name || row.url}`, true); }
        catch (err) { setSitesStatus(`❌ コピーに失敗: ${err.message}`, false); }
      });
      card.querySelector(".site-act-chat")?.addEventListener("click", (e) => {
        e.stopPropagation();
        const chatInp = $("chatInput");
        if (chatInp) {
          const line = `🔗 ${row.name || "関連サイト"}\n${row.url}`;
          chatInp.value = chatInp.value.trim() ? `${chatInp.value.trim()}\n\n${line}` : line;
          chatInp.focus();
          chatInp.dispatchEvent(new Event("input", { bubbles: true }));
        }
        if (typeof switchTab === "function") switchTab("chat");
      });
      card.querySelector(".site-act-edit")?.addEventListener("click", (e) => {
        e.stopPropagation();
        const formWrap = $("siteAddFormWrap");
        if (formWrap) formWrap.style.display = "block";
        if ($("siteAddNameInput")) $("siteAddNameInput").value = row.name || "";
        if ($("siteAddCategoryInput")) $("siteAddCategoryInput").value = row.category || "お気に入り";
        if ($("siteAddUrlInput")) $("siteAddUrlInput").value = row.url || "";
        if ($("siteAddMemoInput")) $("siteAddMemoInput").value = row.memo || "";
        $("siteAddNameInput")?.focus();
        setSitesStatus("✏️ 編集フォームにセットしたよ", null);
      });
      card.querySelector(".site-act-del")?.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!window.confirm(`「${row.name || row.url}」を関連サイト一覧から削除する？`)) return;
        if (window.myhomeCsvPlugin?.deleteTableRow) {
          window.myhomeCsvPlugin.deleteTableRow("site_links", idx);
          setSitesStatus(`🗑️ 削除したよ: ${row.name || row.url}`, true);
          renderSitesList();
        }
      });
      listEl.appendChild(card);
    });
  }

  async function renderOpenTabsForSites() {
    const wrap = $("sitesOpenTabsList");
    const badge = $("sitesOpenTabsBadge");
    if (!wrap) return;
    wrap.textContent = "読み込み中...";
    try {
      const tabs = await chrome.tabs.query({ windowType: "normal" });
      const filtered = tabs.filter((t) => t.url && /^https?:\/\//i.test(t.url));
      if (badge) badge.textContent = filtered.length + "タブ";
      wrap.textContent = "";
      if (!filtered.length) {
        wrap.textContent = "開いているWebタブがありません。";
        return;
      }
      const registeredUrls = new Set(getSiteRowsWithIndex().map(({ row }) => String(row.url || "").trim()));
      filtered.forEach((t) => {
        const row = document.createElement("div");
        row.className = "tab-item-row" + (t.active ? " active-tab" : "");

        const titleSpan = document.createElement("span");
        titleSpan.className = "tab-item-title";
        titleSpan.title = t.url;
        titleSpan.textContent = "🌐 " + (t.title || t.url);

        const rightSpan = document.createElement("span");
        rightSpan.style.cssText = "display:flex; gap:4px; align-items:center; flex-shrink:0;";

        if (t.active) {
          const curSpan = document.createElement("span");
          curSpan.style.cssText = "font-size:10px; color:var(--teal-dark); font-weight:700;";
          curSpan.textContent = "現在地";
          rightSpan.appendChild(curSpan);
        }

        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "btn btn-sub btn-xs open-tab-add-btn";
        const isReg = registeredUrls.has(String(t.url || "").trim());
        addBtn.textContent = isReg ? "✅ 済" : "➕ 登録";
        addBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (!window.myhomeCsvPlugin || !window.myhomeCsvPlugin.upsertSiteLink) return;
          try {
            const res = window.myhomeCsvPlugin.upsertSiteLink({
              name: t.title || t.url,
              category: "お気に入り",
              url: t.url,
              memo: "サイトタブから登録"
            });
            setSitesStatus("➕ 登録したよ: " + res.row.name, true);
            refreshSitesTab();
          } catch (err) {
            setSitesStatus("❌ 登録エラー: " + err.message, false);
          }
        });
        rightSpan.appendChild(addBtn);

        row.appendChild(titleSpan);
        row.appendChild(rightSpan);
        row.addEventListener("click", async () => {
          await chrome.tabs.update(t.id, { active: true });
          if (t.windowId) await chrome.windows.update(t.windowId, { focused: true });
          if (typeof refreshActiveTab === "function") await refreshActiveTab();
          renderOpenTabsForSites();
        });
        wrap.appendChild(row);
      });
    } catch (err) {
      wrap.textContent = "取得エラー: " + err.message;
    }
  }

  function refreshSitesTab() {
    renderSitesList();
    renderOpenTabsForSites();
  }

  /* ==================== 🎭 顧客案内・3大デモ入口 (AppSheet / PHPRunner HF / GSS) (v4.0.26) ==================== */
  const DEMO_HUB_STORAGE_KEY = "myhome_ext_demo_hub_urls_v1";
  const DEFAULT_DEMO_ENTRIES = [
    {
      id: "appsheet",
      icon: "📱",
      title: "AppSheet デモ（現場・スマホ入力）",
      desc: "現場のスマホ入力・写真登録・ボタン操作（裏はGSS/Supabase）",
      url: "https://www.appsheet.com/home/apps"
    },
    {
      id: "phprunner",
      icon: "🖥️",
      title: "PHPRunner (HF Space)（普通のWeb業務画面）",
      desc: "「普通のシステムではダメ？」と言われたときの即席Web画面（一覧・検索・API連動）",
      url: "https://huggingface.co/spaces/kenken999/laravalmypage-poc-demo2"
    },
    {
      id: "gss",
      icon: "📊",
      title: "GSS（スプレッドシート母艦）",
      desc: "維持費ゼロ・1タスク=1シートの台帳（GASプラグイン＆サイドバー連動）",
      url: "https://docs.google.com/spreadsheets/u/0/"
    }
  ];

  let demoEntriesState = DEFAULT_DEMO_ENTRIES.map((d) => ({ ...d }));
  let editingDemoId = "";

  function setDemoHubStatus(msg, isOk = true) {
    const el = $("sitesDemoHubStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.style.color = isOk ? "#0f766e" : "#b91c1c";
  }

  function loadDemoHubUrls(cb) {
    chrome.storage.local.get([DEMO_HUB_STORAGE_KEY], (res) => {
      const saved = res && res[DEMO_HUB_STORAGE_KEY];
      if (saved && typeof saved === "object") {
        demoEntriesState = DEFAULT_DEMO_ENTRIES.map((def) => ({
          ...def,
          url: typeof saved[def.id] === "string" && saved[def.id].trim() ? saved[def.id].trim() : def.url
        }));
      } else {
        demoEntriesState = DEFAULT_DEMO_ENTRIES.map((d) => ({ ...d }));
      }
      renderDemoHub();
      if (typeof cb === "function") cb();
    });
  }

  function saveDemoHubUrls(cb) {
    const payload = {};
    demoEntriesState.forEach((d) => { payload[d.id] = d.url; });
    chrome.storage.local.set({ [DEMO_HUB_STORAGE_KEY]: payload }, () => {
      if (typeof cb === "function") cb();
    });
  }

  function openUrlInPreviewTab(url, title) {
    const cleanUrl = String(url || "").trim();
    if (!cleanUrl) return;
    const urlInp = $("previewUrlInput");
    const titleInp = $("previewTitleInput");
    const addBtn = $("previewAddBtn");
    if (urlInp) urlInp.value = cleanUrl;
    if (titleInp) titleInp.value = title || "";
    if (typeof switchTab === "function") switchTab("preview");
    else document.querySelector('.tab-btn[data-tab="preview"]')?.click();
    if (addBtn) addBtn.click();
  }

  function renderDemoHub() {
    const wrap = $("sitesDemoHubList");
    if (!wrap) return;
    wrap.innerHTML = "";
    demoEntriesState.forEach((item) => {
      const box = document.createElement("div");
      box.style.cssText = "border:1px solid #cbd5e1; border-radius:8px; background:#fff; padding:7px 8px; display:flex; flex-direction:column; gap:4px;";
      const isEditing = editingDemoId === item.id;
      const shortUrl = item.url.replace(/^https?:\/\//i, "").slice(0, 56);

      if (isEditing) {
        box.innerHTML = `
          <div style="font-size:11.5px; font-weight:700; color:#0f172a;">${item.icon} ${escapeHtml(item.title)}</div>
          <input type="url" class="demo-hub-url-inp" value="${escapeHtml(item.url)}" placeholder="https://..." style="font-size:11px; font-family:monospace; width:100%;" />
          <div style="display:flex; gap:4px; justify-content:flex-end;">
            <button type="button" class="btn btn-sub btn-xs demo-hub-cancel">キャンセル</button>
            <button type="button" class="btn btn-primary btn-xs demo-hub-save">💾 保存</button>
          </div>
        `;
        box.querySelector(".demo-hub-cancel").addEventListener("click", () => {
          editingDemoId = "";
          renderDemoHub();
        });
        box.querySelector(".demo-hub-save").addEventListener("click", () => {
          const val = String(box.querySelector(".demo-hub-url-inp")?.value || "").trim();
          if (!/^https?:\/\//i.test(val)) {
            setDemoHubStatus("⚠️ http(s):// から始まるURLを入力してね", false);
            return;
          }
          item.url = val;
          editingDemoId = "";
          saveDemoHubUrls(() => {
            renderDemoHub();
            setDemoHubStatus(`✅ 「${item.title}」のURLを保存したよ！`, true);
          });
        });
      } else {
        box.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px; flex-wrap:wrap;">
            <div style="min-width:0; flex:1;">
              <div style="font-size:11.5px; font-weight:700; color:#0f172a;">${item.icon} ${escapeHtml(item.title)}</div>
              <div style="font-size:10px; color:#475569; line-height:1.35;">${escapeHtml(item.desc)}</div>
              <div style="font-size:10px; color:#64748b; font-family:monospace; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHtml(item.url)}">${escapeHtml(shortUrl)}</div>
            </div>
            <div style="display:flex; gap:3px; flex-shrink:0; align-items:center;">
              <button type="button" class="btn btn-primary btn-xs demo-hub-open" title="別タブで開く（開いていれば移動）">🚀 開く</button>
              <button type="button" class="btn btn-teal btn-xs demo-hub-preview" title="プレビュータブで開く">📺</button>
              <button type="button" class="btn btn-sub btn-xs demo-hub-edit" title="URLを自分の環境用に編集">✏️</button>
            </div>
          </div>
        `;
        box.querySelector(".demo-hub-open").addEventListener("click", () => openOrFocusUrl(item.url));
        box.querySelector(".demo-hub-preview").addEventListener("click", () => openUrlInPreviewTab(item.url, item.title));
        box.querySelector(".demo-hub-edit").addEventListener("click", () => {
          editingDemoId = item.id;
          renderDemoHub();
        });
      }
      wrap.appendChild(box);
    });
  }

  function initDemoHubEvents() {
    $("demoHubOpenAllBtn")?.addEventListener("click", async () => {
      for (const item of demoEntriesState) {
        await openOrFocusUrl(item.url);
      }
      setDemoHubStatus("🚀 3つのデモ入口（AppSheet / PHPRunner / GSS）を開いたよ！", true);
    });
    $("demoHubTalkBtn")?.addEventListener("click", () => {
      const prompt = [
        "お客様へ次の3つのデモ入口を切り替えて案内するための分かりやすい説明トーク（30秒版＋Q&A）を作って：",
        ...demoEntriesState.map((d) => `- ${d.icon} ${d.title}: ${d.desc} (${d.url})`),
        "",
        "ポイント：見た目（GSS / AppSheet / PHPRunner）は好みに合わせて選べるが、裏側のデータ（Supabase / SQL）とGASプラグイン・RPAは共通で繋がっていること。"
      ].join("\n");
      const chatInput = $("chatInput");
      if (chatInput) {
        chatInput.value = prompt;
        if (typeof switchTab === "function") switchTab("chat");
        else document.querySelector('.tab-btn[data-tab="chat"]')?.click();
        chatInput.focus();
      }
    });
    $("demoHubResetBtn")?.addEventListener("click", () => {
      demoEntriesState = DEFAULT_DEMO_ENTRIES.map((d) => ({ ...d }));
      editingDemoId = "";
      saveDemoHubUrls(() => {
        renderDemoHub();
        setDemoHubStatus("↺ 3大デモ入口のURLを初期値に戻したよ！", true);
      });
    });
    loadDemoHubUrls();
  }

  function initSitesTab() {
    $("sitesSearchInput")?.addEventListener("input", () => renderSitesList());
    $("sitesRefreshBtn")?.addEventListener("click", () => { refreshSitesTab(); setSitesStatus("🔄 一覧を更新したよ！", true); });
    $("sitesToggleAddFormBtn")?.addEventListener("click", () => {
      const wrap = $("siteAddFormWrap");
      if (wrap) wrap.style.display = wrap.style.display !== "none" ? "none" : "block";
    });
    $("sitesFillCurrentTabBtn")?.addEventListener("click", async () => {
      try {
        const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
        const tab = tabs && tabs[0];
        if (!tab || !/^https?:\/\//i.test(tab.url || "")) {
          setSitesStatus("⚠️ http(s) のページを開いた状態で押してね", false);
          return;
        }
        const wrap = $("siteAddFormWrap");
        if (wrap) wrap.style.display = "block";
        if ($("siteAddNameInput")) $("siteAddNameInput").value = tab.title || "";
        if ($("siteAddUrlInput")) $("siteAddUrlInput").value = tab.url || "";
        if ($("siteAddCategoryInput") && !$("siteAddCategoryInput").value) $("siteAddCategoryInput").value = "お気に入り";
        setSitesStatus("📥 今のタブのタイトルとURLをセットしたよ！", true);
      } catch (err) {
        setSitesStatus(`❌ 取得エラー: ${err.message}`, false);
      }
    });
    $("sitesSaveEntryBtn")?.addEventListener("click", () => {
      const name = String($("siteAddNameInput")?.value || "").trim();
      const category = String($("siteAddCategoryInput")?.value || "").trim() || "お気に入り";
      const url = String($("siteAddUrlInput")?.value || "").trim();
      const memo = String($("siteAddMemoInput")?.value || "").trim();
      if (!url) { setSitesStatus("⚠️ URLを入力してね", false); return; }
      try {
        const res = window.myhomeCsvPlugin.upsertSiteLink({ name: name || url, category, url, memo });
        setSitesStatus(`✅ ${res.mode === "updated" ? "更新" : "登録"}したよ: ${res.row.name}`, true);
        if ($("siteAddNameInput")) $("siteAddNameInput").value = "";
        if ($("siteAddUrlInput")) $("siteAddUrlInput").value = "";
        if ($("siteAddMemoInput")) $("siteAddMemoInput").value = "";
        refreshSitesTab();
      } catch (err) {
        setSitesStatus(`❌ 保存エラー: ${err.message}`, false);
      }
    });
    $("sitesAddAllTabsBtn")?.addEventListener("click", async () => {
      if (typeof copyAndAddAllTabsToSiteLinks === "function") { await copyAndAddAllTabsToSiteLinks(); refreshSitesTab(); }
    });
    $("sitesExportCsvBtn")?.addEventListener("click", () => {
      const items = getSiteRowsWithIndex().map(({ row }) => row);
      if (!items.length) {
        setSitesStatus("⚠️ エクスポートできるサイトがまだありません。", false);
        return;
      }
      if (!window.myhomeCsvEngine || !window.myhomeCsvEngine.toCsv || !window.myhomeCsvEngine.downloadCsv) {
        setSitesStatus("❌ CSVエンジンが見つかりません。", false);
        return;
      }
      const csvText = window.myhomeCsvEngine.toCsv(items, ["id", "name", "category", "url", "memo"]);
      const fname = window.myhomeCsvEngine.downloadCsv("site_links_" + new Date().toISOString().slice(0, 10), csvText);
      setSitesStatus("📤 CSVエクスポート完了: " + fname + " (" + items.length + "件)", true);
    });
    $("sitesImportCsvBtn")?.addEventListener("click", () => {
      $("sitesCsvFileInput")?.click();
    });
    $("sitesCsvFileInput")?.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const buf = await file.arrayBuffer();
        let text = new TextDecoder("utf-8").decode(buf);
        if (text.includes("�")) {
          try { text = new TextDecoder("shift_jis").decode(buf); } catch (_) {}
        }
        const parsed = window.myhomeCsvEngine.parseCsv(text);
        if (!parsed || !parsed.rows || !parsed.rows.length) {
          setSitesStatus("⚠️ CSVにデータ行が見つかりませんでした。", false);
          e.target.value = "";
          return;
        }
        const pickField = (row, candidates) => {
          const keys = Object.keys(row || {});
          for (const cand of candidates) {
            const found = keys.find((k) => k.trim().toLowerCase() === cand.toLowerCase());
            if (found && String(row[found] || "").trim() !== "") return String(row[found]).trim();
          }
          return "";
        };
        let inserted = 0;
        let updated = 0;
        let skipped = 0;
        parsed.rows.forEach((rawRow) => {
          const url = pickField(rawRow, ["url", "link", "href", "サイトurl"]);
          if (!/^https?:\/\//i.test(url)) {
            skipped++;
            return;
          }
          const name = pickField(rawRow, ["name", "title", "サイト名", "タイトル"]) || url;
          const category = pickField(rawRow, ["category", "カテゴリ", "分類"]) || "お気に入り";
          const memo = pickField(rawRow, ["memo", "note", "description", "メモ", "備考"]);
          const res = window.myhomeCsvPlugin.upsertSiteLink({ name, category, url, memo });
          if (res.mode === "updated") updated++;
          else inserted++;
        });
        refreshSitesTab();
        setSitesStatus(
          "📥 CSV取込完了: 新規 " + inserted + "件 / 更新 " + updated + "件" + (skipped ? "（URL無効スキップ " + skipped + "件）" : ""),
          inserted + updated > 0
        );
      } catch (err) {
        setSitesStatus("❌ CSV取込エラー: " + err.message, false);
      }
      e.target.value = "";
    });
    $("sitesLoadSampleBtn")?.addEventListener("click", () => {
      $("loadSampleCsvBtn")?.click();
      setTimeout(() => { refreshSitesTab(); setSitesStatus("📦 同梱サンプル（site_links）を読み込んだよ！", true); }, 400);
    });
    $("sitesOpenSqlBtn")?.addEventListener("click", () => {
      const sqlInp = $("sqlInput");
      if (sqlInp) sqlInp.value = "SELECT * FROM site_links ORDER BY id ASC;";
      if (typeof switchTab === "function") switchTab("sql");
      if (typeof runSqlFromTab === "function") runSqlFromTab();
    });
    initDemoHubEvents();
    setTimeout(() => refreshSitesTab(), 350);
  }
  window.myhomeSitesTab = { refresh: refreshSitesTab, renderList: renderSitesList };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initSitesTab);
  else initSitesTab();
})();
