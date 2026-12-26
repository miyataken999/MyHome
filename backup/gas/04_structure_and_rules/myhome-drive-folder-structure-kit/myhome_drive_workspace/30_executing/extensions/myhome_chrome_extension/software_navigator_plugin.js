/* ==================== 🧭 MYHOME ソフトウェアナビゲーター & サイト使い方セット (v4.2.4) ==================== */
(function () {
  "use strict";

  const COLLAPSE_KEY = "myhome_sw_nav_collapsed_v1";
  const CUSTOM_ITEMS_KEY = "myhome_sw_nav_custom_items_v1";

  const DEFAULT_NAV_ITEMS = [
    {
      id: "nav_notebook_qa",
      category: "ai",
      icon: "📓",
      title: "設計ナレッジ & Q&A（司令塔）",
      desc: "迷ったらまずここ。過去の設計書・手順・構成をQ&Aで引いてナビゲートします。",
      howTo: "① 開くでNotebookを表示 → ② チャットで今の課題を聞く → ③ 返ってきた手順を拡張タブで実行",
      matchKeywords: ["notebook", "母艦ノート", "gemini"],
      tab: "chat",
      tabLabel: "💬 チャット",
      qaPrompt: "いまのMYHOME（純Google完結：GSS × GAS × Workspace Studio × Colab × Chrome拡張）の全体構成と、次にやるべき手順を3つに絞って案内して！"
    },
    {
      id: "nav_workflow_studio",
      category: "auto",
      icon: "⚙️",
      title: "Google Workspace Studio（自動フロー）",
      desc: "純Googleワークフロー。トリガー発火や承認ステップを管理します。",
      howTo: "① フロー画面でトリガーをON → ② GASのonManageTriggerでURL保存 → ③ 拡張のフロータブで流れを確認",
      matchKeywords: ["workspace studio", "workflow"],
      tab: "flow",
      tabLabel: "🧭 フロー",
      qaPrompt: "Google Workspace Studio のワークフローと GAS（onManageTrigger / Action）を繋ぐ手順やエラー確認ポイントを教えて！"
    },
    {
      id: "nav_gas_mothership",
      defaultUrl: "https://script.google.com/home",
      category: "auto",
      icon: "📜",
      title: "GAS 母艦プロジェクト（doGet・ブリッジ）",
      desc: "doGetフロント・スプレッドシート連携・Colab MCP呼び出しの中枢スクリプトです。",
      howTo: "① エディタでコード編集・保存 → ② テストデプロイ(dev)でdoGet表示確認 → ③ 拡張の母艦タブからAPI連携",
      matchKeywords: ["apps script", "gas", "doget"],
      tab: "hub",
      tabLabel: "🧩 母艦",
      qaPrompt: "GAS母艦プロジェクト（doGetフロントやGSS連携）のテスト・デプロイ手順と注意点を教えて！"
    },
    {
      id: "nav_gss_sheets",
      defaultUrl: "https://docs.google.com/spreadsheets/",
      category: "data",
      icon: "📊",
      title: "Google スプレッドシート（現場台帳・GSS）",
      desc: "1シート=1テーブルの現場入り口。受付データ・AI辞書ルール・実行ログを管理します。",
      howTo: "① シートを開く → ② 拡張の「📄 取込」またはCSV読込 → ③ SQLタブのDuckDB-Wasmで集計・整形",
      matchKeywords: ["gss", "スプレッドシート", "spreadsheets"],
      tab: "sql",
      tabLabel: "⚡ SQL",
      qaPrompt: "いま開いているGoogleスプレッドシート（GSS）のデータをDuckDB-Wasmで集計・クレンジングする手順を教えて！"
    },
    {
      id: "nav_appsheet",
      defaultUrl: "https://www.appsheet.com/",
      category: "data",
      icon: "📱",
      title: "AppSheet（スマホ・チャットログ画面）",
      desc: "現場のスマホ入力やチャットログ閲覧に使うノーコード画面です。",
      howTo: "① AppSheet設定画面でテーブル確認 → ② 拡張のAppSheetタブからAPIテスト・レコード確認",
      matchKeywords: ["appsheet"],
      tab: "appsheet",
      tabLabel: "📱 AppSheet",
      qaPrompt: "AppSheet と GAS / GSS を連携させて、重い同期を避けつつサクサク動かすベストプラクティスを教えて！"
    },
    {
      id: "nav_colab_python",
      defaultUrl: "https://colab.research.google.com/",
      category: "data",
      icon: "🐍",
      title: "Google Colab（Python 重処理エンジン）",
      desc: "GASからMCP経由で呼べるPython実行環境。pandasや重い集計・ML処理の担当です。",
      howTo: "① Drive内のipynb一覧を確認 → ② GASからMCP経由で実行 → ③ 拡張のコンソールタブで結果ログ確認",
      matchKeywords: ["colab", "colaboratory"],
      tab: "console",
      tabLabel: "🖥️ コンソール",
      qaPrompt: "GASからGoogle Colab（MCP / ipynb実行）へ重いPython処理を安全にバトンタッチする仕組みと手順を教えて！"
    },
    {
      id: "nav_aistudio_gemini",
      category: "ai",
      icon: "🤖",
      title: "Google AI Studio / Gemini チャット",
      desc: "1HTMLプロトタイプの試作や、普段の壁打ち・アイデア出しの窓口です。",
      howTo: "① AI Studioで1HTML試作 → ② コードを拡張のIDEタブまたはプレビュータブで確認 → ③ GitHub Pagesへ公開",
      matchKeywords: ["ai studio", "aistudio", "gemini チャット"],
      tab: "localide",
      tabLabel: "📁 IDE",
      qaPrompt: "AI Studioで作った1HTMLプロトタイプを、このChrome拡張のサイドパネルやGitHub Pagesへ組み込む流れを教えて！"
    },
    {
      id: "nav_gcp_console",
      category: "gcp",
      icon: "☁️",
      title: "GCP コンソール & Workspace API管理",
      desc: "API有効化・OAuth同意画面・Cloud Shell・Add-ons API管理を行います。",
      howTo: "① Cloud ConsoleでAPIメトリクス・認証情報を確認 → ② OAuthクライアントIDを拡張の設定タブへ反映",
      matchKeywords: ["gcp", "cloud shell", "marketplace", "add-ons"],
      tab: "config",
      tabLabel: "⚙️ 設定",
      qaPrompt: "GCP（OAuth同意画面・Add-ons API・Workspace Studio API）の設定でハマりやすいポイントと確認箇所を教えて！"
    },
    {
      id: "nav_github_myhome",
      category: "gcp",
      icon: "🐙",
      title: "GitHub（MyHome Issue / Pages公開）",
      desc: "課題管理（Issue）や、1HTML・画像アセットの公開置き場です。",
      howTo: "① Issueでタスク確認 → ② 拡張のIDEタブでファイル編集・Push → ③ GitHub Pages URLをサイト登録",
      matchKeywords: ["github", "myhome", "vs code"],
      tab: "localide",
      tabLabel: "📁 IDE",
      qaPrompt: "GitHub Pages（MyHomeStudio / MyHome）に1HTMLやアイコン画像を公開して、GASやサイトから参照する手順を教えて！"
    },
    {
      id: "nav_gchat_vids",
      category: "comm",
      icon: "💬",
      title: "Google Chat / Vids / YouTube Studio",
      desc: "チーム通知（Google Chat）や解説動画の編集・公開（Vids / YouTube）の窓口です。",
      howTo: "① Vidsやストーリータブで台本・動画を準備 → ② YouTube Studioで公開 → ③ Google Chatへ自動通知",
      matchKeywords: ["google chat", "vids", "youtube"],
      tab: "story",
      tabLabel: "💕 ストーリー",
      qaPrompt: "Google Chat への自動通知や、MYHOMEの解説動画（Vids / YouTube）を作るときの構成のコツを教えて！"
    }
  ];

  const CATEGORIES = [
    { id: "ALL", label: "すべて" },
    { id: "auto", label: "⚙️ 自動化・GAS" },
    { id: "data", label: "📊 データ・Python" },
    { id: "ai", label: "🤖 AI・記憶" },
    { id: "gcp", label: "☁️ GCP・GitHub" },
    { id: "comm", label: "💬 連絡・動画" },
    { id: "custom", label: "⭐ マイセット" }
  ];

  let activeCat = "ALL";
  let isCollapsed = false;
  let customItems = [];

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

  function loadCustomItems() {
    return new Promise((resolve) => {
      try {
        if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
          chrome.storage.local.get([CUSTOM_ITEMS_KEY], (res) => {
            const arr = res && Array.isArray(res[CUSTOM_ITEMS_KEY]) ? res[CUSTOM_ITEMS_KEY] : null;
            if (arr) return resolve(arr);
            try {
              const ls = JSON.parse(localStorage.getItem(CUSTOM_ITEMS_KEY) || "[]");
              return resolve(Array.isArray(ls) ? ls : []);
            } catch (_) {
              return resolve([]);
            }
          });
          return;
        }
      } catch (_) {}
      try {
        const ls = JSON.parse(localStorage.getItem(CUSTOM_ITEMS_KEY) || "[]");
        resolve(Array.isArray(ls) ? ls : []);
      } catch (_) {
        resolve([]);
      }
    });
  }

  function saveCustomItems(list) {
    customItems = Array.isArray(list) ? list : [];
    try {
      localStorage.setItem(CUSTOM_ITEMS_KEY, JSON.stringify(customItems));
    } catch (_) {}
    try {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ [CUSTOM_ITEMS_KEY]: customItems });
      }
    } catch (_) {}
  }

  function getAllNavItems() {
    return [...customItems, ...DEFAULT_NAV_ITEMS];
  }

  function findMatchedSiteUrls(keywords) {
    const tbl = typeof state !== "undefined" && state.csvTables ? state.csvTables["site_links"] : null;
    if (!tbl || !Array.isArray(tbl.rows) || !Array.isArray(keywords)) return [];
    const results = [];
    for (const row of tbl.rows) {
      if (!row || !row.url) continue;
      const hay = `${row.name || ""} ${row.category || ""} ${row.url || ""} ${row.memo || ""}`.toLowerCase();
      if (keywords.some((kw) => kw && hay.includes(kw.toLowerCase()))) {
        results.push(row);
      }
    }
    return results;
  }

  function registerSiteLinkIfMissing(name, category, url, memo) {
    if (!url || typeof state === "undefined" || !state.csvTables) return;
    if (!state.csvTables["site_links"]) {
      state.csvTables["site_links"] = {
        columns: ["id", "name", "category", "url", "memo"],
        rows: []
      };
    }
    const tbl = state.csvTables["site_links"];
    const exists = tbl.rows.some((r) => r && r.url === url);
    if (!exists) {
      tbl.rows.unshift({
        id: String(tbl.rows.length + 1),
        name: name || url,
        category: category || "マイセット",
        url: url,
        memo: memo || ""
      });
      if (typeof renderCsvSummary === "function") renderCsvSummary();
      const refreshBtn = $("sitesRefreshBtn");
      if (refreshBtn) refreshBtn.click();
    }
  }

  function switchSidePanelTab(tabName) {
    if (!tabName) return;
    const btn = document.querySelector(`.tab-btn[data-tab="${tabName}"]`);
    if (btn) btn.click();
  }

  function askGemiQa(promptText) {
    const chatInput = $("chatInput");
    switchSidePanelTab("chat");
    if (chatInput && promptText) {
      chatInput.value = promptText;
      chatInput.focus();
      chatInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  async function openUrlSafe(url) {
    const cleanUrl = String(url || "").trim();
    if (!cleanUrl) return;
    try {
      if (typeof chrome !== "undefined" && chrome.tabs) {
        const allTabs = await chrome.tabs.query({ windowType: "normal" });
        const existing = allTabs.find((t) => t.url && (t.url === cleanUrl || t.url.startsWith(cleanUrl)));
        if (existing) {
          await chrome.tabs.update(existing.id, { active: true });
          if (existing.windowId) await chrome.windows.update(existing.windowId, { focused: true });
          return;
        }
        await chrome.tabs.create({ url: cleanUrl });
        return;
      }
      window.open(cleanUrl, "_blank", "noopener");
    } catch (err) {
      console.warn("Navigator openUrl error:", err);
      window.open(cleanUrl, "_blank", "noopener");
    }
  }

  function renderChips() {
    const wrap = $("swNavCategoryChips");
    if (!wrap) return;
    wrap.innerHTML = "";
    CATEGORIES.forEach((c) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `site-chip ${activeCat === c.id ? "active" : ""}`;
      btn.textContent = c.label;
      btn.addEventListener("click", () => {
        activeCat = c.id;
        renderNavList();
      });
      wrap.appendChild(btn);
    });
  }

  function renderNavList() {
    const listEl = $("swNavList");
    const badgeEl = $("swNavCountBadge");
    if (!listEl) return;

    renderChips();

    const q = String($("swNavSearchInput")?.value || "").trim().toLowerCase();
    const allItems = getAllNavItems();
    const filtered = allItems.filter((item) => {
      if (activeCat !== "ALL" && item.category !== activeCat) return false;
      if (!q) return true;
      const hay = `${item.title} ${item.desc} ${item.howTo || ""} ${item.qaPrompt} ${(item.matchKeywords || []).join(" ")}`.toLowerCase();
      return hay.includes(q);
    });

    if (badgeEl) {
      badgeEl.textContent = `${filtered.length}件`;
    }

    listEl.innerHTML = "";
    if (!filtered.length) {
      listEl.innerHTML = `<div style="font-size:11px; color:#64748b; padding:10px; text-align:center; border:1px dashed #cbd5e1; border-radius:8px; background:#fff;">該当するナビ項目がありません。「➕ セット追加」から新しく登録もできるよ！</div>`;
      return;
    }

    filtered.forEach((item) => {
      const matchedSites = findMatchedSiteUrls(item.matchKeywords);
      const primaryUrl = (matchedSites[0] && matchedSites[0].url) || item.defaultUrl || "";
      const primaryLabel = (matchedSites[0] && matchedSites[0].name) || "開く";
      const isCustom = Boolean(item.isCustom);
      const row = document.createElement("div");
      row.style.cssText = `padding:7px 8px; border:1px solid ${isCustom ? "#fcd34d" : "#e2e8f0"}; border-radius:8px; background:${isCustom ? "#fffef2" : "#fff"}; display:flex; flex-direction:column; gap:4px;`;
      row.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px;">
          <div style="font-size:11.5px; font-weight:700; color:#0f172a; line-height:1.3;">${escapeHtml(item.icon || "⭐")} ${escapeHtml(item.title)}</div>
          <div style="display:flex; gap:3px; align-items:center;">
            ${matchedSites.length > 0 ? `<span style="font-size:10px; color:#0f766e; background:#ccfbf1; padding:1px 6px; border-radius:999px; white-space:nowrap;">${matchedSites.length}リンク</span>` : ""}
            ${isCustom ? `<button type="button" class="btn btn-sub btn-xs sw-nav-del-btn" title="このカスタムセットを削除" style="padding:1px 5px; font-size:10px;">🗑</button>` : ""}
          </div>
        </div>
        <div style="font-size:10.5px; color:#475569; line-height:1.35;">${escapeHtml(item.desc)}</div>
        ${item.howTo ? `<div style="font-size:10px; color:#92400e; background:#fef3c7; padding:3px 6px; border-radius:6px; line-height:1.35;"><strong>使い方:</strong> ${escapeHtml(item.howTo)}</div>` : ""}
        <div style="display:flex; gap:4px; flex-wrap:wrap; margin-top:2px;">
          ${primaryUrl ? `<button type="button" class="btn btn-primary btn-xs sw-nav-open-btn" title="${escapeHtml(primaryUrl)}">🌐 ${escapeHtml(primaryLabel.slice(0, 14))}</button>` : ""}
          ${item.tab ? `<button type="button" class="btn btn-teal btn-xs sw-nav-tab-btn">${escapeHtml(item.tabLabel || "🧩 タブへ")}</button>` : ""}
          <button type="button" class="btn btn-sub btn-xs sw-nav-qa-btn" title="この機能についてGemiに質問する">💬 QAで聞く</button>
          ${matchedSites.length > 1 ? `<button type="button" class="btn btn-sub btn-xs sw-nav-filter-sites-btn" title="下の関連サイト一覧をこのキーワードで絞り込む">🔎 一覧(${matchedSites.length})</button>` : ""}
        </div>
      `;
      if (primaryUrl) {
        row.querySelector(".sw-nav-open-btn")?.addEventListener("click", () => openUrlSafe(primaryUrl));
      }
      if (item.tab) {
        row.querySelector(".sw-nav-tab-btn")?.addEventListener("click", () => switchSidePanelTab(item.tab));
      }
      row.querySelector(".sw-nav-qa-btn")?.addEventListener("click", () => askGemiQa(item.qaPrompt));
      row.querySelector(".sw-nav-filter-sites-btn")?.addEventListener("click", () => {
        const searchEl = $("sitesSearchInput");
        if (searchEl) {
          searchEl.value = (item.matchKeywords && item.matchKeywords[0]) || "";
          searchEl.dispatchEvent(new Event("input", { bubbles: true }));
          searchEl.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
      if (isCustom) {
        row.querySelector(".sw-nav-del-btn")?.addEventListener("click", () => {
          const next = customItems.filter((c) => c.id !== item.id);
          saveCustomItems(next);
          renderNavList();
        });
      }
      listEl.appendChild(row);
    });
  }

  function applyCollapseState() {
    const body = $("swNavBody");
    const btn = $("swNavToggleBtn");
    if (body) body.style.display = isCollapsed ? "none" : "block";
    if (btn) btn.textContent = isCollapsed ? "▸ 開く" : "▾ 折りたたむ";
  }

  function bindAddForm() {
    const toggleBtn = $("swNavToggleAddBtn");
    const formWrap = $("swNavAddFormWrap");
    const fillTabBtn = $("swNavFillTabBtn");
    const saveBtn = $("swNavSaveSetBtn");

    toggleBtn?.addEventListener("click", () => {
      if (!formWrap) return;
      formWrap.style.display = formWrap.style.display === "none" ? "block" : "none";
    });

    fillTabBtn?.addEventListener("click", async () => {
      try {
        if (typeof chrome !== "undefined" && chrome.tabs) {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (tab) {
            if ($("swNavAddTitleInput") && !$("swNavAddTitleInput").value.trim()) {
              $("swNavAddTitleInput").value = tab.title || "";
            }
            if ($("swNavAddUrlInput")) {
              $("swNavAddUrlInput").value = tab.url || "";
            }
          }
        }
      } catch (err) {
        console.warn("fillTab error:", err);
      }
    });

    saveBtn?.addEventListener("click", () => {
      const title = String($("swNavAddTitleInput")?.value || "").trim();
      const url = String($("swNavAddUrlInput")?.value || "").trim();
      const howTo = String($("swNavAddHowToInput")?.value || "").trim();
      const tab = String($("swNavAddTabSelect")?.value || "chat").trim();
      if (!title && !url) return;

      const tabLabelMap = {
        chat: "💬 チャット",
        flow: "🧭 フロー",
        hub: "🧩 母艦",
        sql: "⚡ SQL",
        appsheet: "📱 AppSheet",
        localide: "📁 IDE",
        console: "🖥️ コンソール",
        story: "💕 ストーリー",
        config: "⚙️ 設定"
      };

      const newItem = {
        id: "nav_custom_" + Date.now(),
        category: "custom",
        icon: "⭐",
        title: title || url,
        desc: url ? `登録サイト: ${url}` : "カスタム登録された使い方セット",
        howTo: howTo || "① 🌐 開くでサイトを表示 → ② 対応タブで操作 → ③ 迷ったらQA",
        defaultUrl: url,
        matchKeywords: [title, url].filter(Boolean),
        tab: tab,
        tabLabel: tabLabelMap[tab] || "🧩 タブへ",
        qaPrompt: `「${title || url}」の使い方・連携手順（${howTo || "標準フロー"}）について確認したい！`,
        isCustom: true
      };

      saveCustomItems([newItem, ...customItems]);
      if (url) {
        registerSiteLinkIfMissing(title || url, "マイセット", url, howTo);
      }

      if ($("swNavAddTitleInput")) $("swNavAddTitleInput").value = "";
      if ($("swNavAddUrlInput")) $("swNavAddUrlInput").value = "";
      if ($("swNavAddHowToInput")) $("swNavAddHowToInput").value = "";
      if (formWrap) formWrap.style.display = "none";
      activeCat = "ALL";
      renderNavList();
    });
  }

  async function initSoftwareNavigator() {
    const card = $("softwareNavigatorCard");
    if (!card) return;

    customItems = await loadCustomItems();

    try {
      isCollapsed = localStorage.getItem(COLLAPSE_KEY) === "1";
    } catch (_) {
      isCollapsed = false;
    }
    applyCollapseState();

    $("swNavToggleBtn")?.addEventListener("click", () => {
      isCollapsed = !isCollapsed;
      try { localStorage.setItem(COLLAPSE_KEY, isCollapsed ? "1" : "0"); } catch (_) {}
      applyCollapseState();
    });

    $("swNavSearchInput")?.addEventListener("input", renderNavList);
    $("swNavAskAllBtn")?.addEventListener("click", () => {
      askGemiQa("今やりたい作業に一番合うMYHOMEの画面・ツールと、最短の手順をナビゲートして！");
    });

    bindAddForm();
    renderNavList();
    setTimeout(renderNavList, 800);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSoftwareNavigator);
  } else {
    initSoftwareNavigator();
  }
})();
