/* ==================== 🌐 一般サイト Chrome閲覧履歴検索 ＆ 家族/仕事保存・HTML分析/クロール連携 (v4.3.6) ==================== */
(function initSitesHistoryPlugin() {
  const TABLE_NAME = "browser_history";
  const ANALYSIS_TABLE_NAME = "history_html_analysis";
  const CRAWL_LINKS_TABLE_NAME = "history_crawled_links";

  const DOMAIN_PRESETS = [
    { label: "🌐 すべて", domain: "" },
    { label: "💼 案件(ココナラ/他)", domain: "__jobs__" },
    { label: "📄 Google Sites", domain: "sites.google.com" },
    { label: "🐙 GitHub", domain: "github.com" },
    { label: "⚡ GAS", domain: "script.google.com" },
    { label: "📱 AppSheet", domain: "appsheet.com" },
    { label: "🗄️ Supabase", domain: "supabase.com" },
    { label: "📊 GSS", domain: "docs.google.com/spreadsheets" },
    { label: "🤖 Gemini", domain: "gemini.google.com" }
  ];

  let rawHistoryItems = [];
  let activeDomainFilter = "";
  let initialLoaded = false;
  const scannedCache = new Map(); // url -> analysis object
  const crawledLinksList = []; // extracted links from crawled pages

  function $(id) {
    return document.getElementById(id);
  }

  function escHtml(raw) {
    return String(raw || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function setStatus(msg, isOk = null) {
    const el = $("sitesHistoryStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.style.color = isOk === true ? "var(--teal-dark, #0f766e)" : isOk === false ? "#c0392b" : "var(--muted, #64748b)";
  }

  function guessCategory(url) {
    const u = String(url || "").toLowerCase();
    if (u.includes("coconala.com") || u.includes("lancers.jp") || u.includes("crowdworks.jp") || u.includes("indeed.com")) return "案件";
    if (u.includes("gemini.google.com") || (u.includes("notebooklm.google.com") || u.includes("notebook.google.com")) || u.includes("huggingface.co")) return "AI";
    if (u.includes("github.com") || u.includes("script.google.com") || u.includes("supabase.com")) return "開発";
    if (u.includes("appsheet.com") || u.includes("sites.google.com") || u.includes("docs.google.com")) return "業務";
    return "履歴";
  }

  function detectJobPlatform(url) {
    const u = String(url || "").toLowerCase();
    if (u.includes("tech.coconala.com")) return "ココナラテック";
    if (u.includes("coconala.com")) return "ココナラ";
    if (u.includes("lancers.jp")) return "ランサーズ";
    if (u.includes("crowdworks.jp")) return "クラウドワークス";
    if (u.includes("indeed.com")) return "Indeed";
    return "Web案件";
  }

  function extractHost(url) {
    try {
      return new URL(url).hostname;
    } catch (_) {
      return "";
    }
  }

  function formatVisitTime(ms) {
    if (!ms) return "-";
    try {
      return new Date(ms).toLocaleString("ja-JP", {
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch (_) {
      return "-";
    }
  }

  function matchesDomainFilter(url, dom) {
    if (!dom) return true;
    const u = String(url || "").toLowerCase();
    if (dom === "__jobs__") {
      return (
        u.includes("coconala.com") ||
        u.includes("lancers.jp") ||
        u.includes("crowdworks.jp") ||
        u.includes("indeed.com") ||
        u.includes("freelance")
      );
    }
    return u.includes(dom.toLowerCase());
  }

  function renderDomainChips() {
    const wrap = $("sitesHistoryDomainChips");
    if (!wrap) return;
    wrap.innerHTML = "";
    DOMAIN_PRESETS.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `site-chip ${activeDomainFilter === p.domain ? "active" : ""}`;
      btn.textContent = p.label;
      btn.addEventListener("click", () => {
        activeDomainFilter = p.domain;
        renderDomainChips();
        renderList();
      });
      wrap.appendChild(btn);
    });
  }

  function getFilteredItems() {
    const q = String($("sitesHistoryQueryInput")?.value || "").trim().toLowerCase();
    const dom = String(activeDomainFilter || "");
    return rawHistoryItems.filter((item) => {
      const url = String(item.url || "");
      const title = String(item.title || "");
      if (!/^https?:\/\//i.test(url)) return false;
      if (!matchesDomainFilter(url, dom)) return false;
      if (q && !title.toLowerCase().includes(q) && !url.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  async function openUrlInTab(url) {
    if (!url) return;
    try {
      if (typeof chrome !== "undefined" && chrome.tabs && typeof chrome.tabs.query === "function") {
        const allTabs = await chrome.tabs.query({ windowType: "normal" });
        const existing = allTabs.find((t) => t.url && (t.url === url || t.url.startsWith(url)));
        if (existing) {
          await chrome.tabs.update(existing.id, { active: true });
          if (existing.windowId) await chrome.windows.update(existing.windowId, { focused: true });
          setStatus(`✨ 開いていたタブへジャンプ: ${existing.title || url}`, true);
          return;
        }
        await chrome.tabs.create({ url });
        setStatus(`🚀 新しいタブで開いたよ: ${url}`, true);
        return;
      }
    } catch (_) {}
    window.open(url, "_blank", "noopener");
  }

  function registerOneSiteLink(item) {
    if (!window.myhomeCsvPlugin || typeof window.myhomeCsvPlugin.upsertSiteLink !== "function") {
      setStatus("❌ site_links プラグインが見つかりません。", false);
      return false;
    }
    const title = String(item.title || "").trim() || extractHost(item.url) || item.url;
    window.myhomeCsvPlugin.upsertSiteLink({
      name: title.slice(0, 80),
      category: guessCategory(item.url),
      url: item.url,
      memo: `閲覧履歴 (${formatVisitTime(item.lastVisitTime)})`
    });
    if (window.myhomeSitesTab && typeof window.myhomeSitesTab.refresh === "function") {
      window.myhomeSitesTab.refresh();
    }
    return true;
  }

  async function saveToJobs(item) {
    if (!window.myhomeJobsPlugin || typeof window.myhomeJobsPlugin.addJob !== "function") {
      setStatus("❌ 仕事管理プラグイン (myhomeJobsPlugin) が見つかりません。", false);
      return;
    }
    const scanned = scannedCache.get(item.url);
    const title = String((scanned && scanned.h1) || item.title || "").trim() || extractHost(item.url) || item.url;
    const price = scanned && scanned.detectedPrice ? scanned.detectedPrice : "";
    const memo = scanned
      ? `履歴から登録 (${formatVisitTime(item.lastVisitTime)}) / ${scanned.textSnippet.slice(0, 90)}`
      : `履歴から登録 (${formatVisitTime(item.lastVisitTime)})`;
    await window.myhomeJobsPlugin.addJob({
      title: title.slice(0, 100),
      platform: detectJobPlatform(item.url),
      price,
      url: item.url,
      memo
    });
    setStatus(`💼 「${title.slice(0, 26)}」を仕事タブ（ごはん防衛ボード）に保存したよ！`, true);
  }

  async function saveToFamily(item) {
    if (!window.myhomeFamilyPlugin || typeof window.myhomeFamilyPlugin.upsertFamilyMember !== "function") {
      setStatus("❌ 家族プラグイン (myhomeFamilyPlugin) が見つかりません。", false);
      return;
    }
    const host = extractHost(item.url);
    const title = String(item.title || "").trim() || host || item.url;
    const slug = (host.replace(/[^a-zA-Z0-9]/g, "_").slice(0, 18) || "site") + "_" + Math.abs(hashStr(item.url)).toString(36).slice(0, 5);
    await window.myhomeFamilyPlugin.upsertFamilyMember(
      {
        family_id: slug,
        name: title.slice(0, 32),
        role: `${guessCategory(item.url)}サイト窓口`,
        capabilities: `閲覧履歴から登録 (${host})`,
        channel_type: "web_url",
        target_ref: item.url,
        url: item.url,
        assigned_tab: "sites",
        story_title: title.slice(0, 40),
        story_summary: `履歴 (${formatVisitTime(item.lastVisitTime)}) から家族URLとして保存`
      },
      true
    );
    setStatus(`👨‍👩‍👧 「${title.slice(0, 26)}」を家族名簿（家族URL）に保存したよ！`, true);
  }

  function hashStr(s) {
    let h = 0;
    const str = String(s || "");
    for (let i = 0; i < str.length; i++) {
      h = (h * 31 + str.charCodeAt(i)) | 0;
    }
    return h;
  }

  function analyzeHtmlDocument(doc, pageUrl) {
    const title = (doc.querySelector("title")?.textContent || "").trim();
    const h1 = (doc.querySelector("h1")?.textContent || "").trim();
    const h2s = Array.from(doc.querySelectorAll("h2"))
      .slice(0, 5)
      .map((el) => (el.textContent || "").trim())
      .filter(Boolean);

    const bodyClone = doc.body ? doc.body.cloneNode(true) : null;
    if (bodyClone) {
      bodyClone.querySelectorAll("script,style,noscript,svg").forEach((n) => n.remove());
    }
    const rawText = (bodyClone ? bodyClone.textContent : doc.documentElement?.textContent || "")
      .replace(/\s+/g, " ")
      .trim();

    const priceMatches = rawText.match(/(?:〜|約)?\d[\d,\.]*\s*(?:万円|円)(?:\/[月件時間h])?/g) || [];
    const detectedPrice = priceMatches.slice(0, 2).join(" / ");

    // 繰り返し要素（カード・リスト候補）をスコアリング
    const selectorCounts = new Map();
    const candidates = doc.querySelectorAll("article, li, tr, section, div[class]");
    for (let i = 0; i < Math.min(candidates.length, 600); i++) {
      const el = candidates[i];
      const cls = String(el.className || "")
        .trim()
        .split(/\s+/)
        .filter((c) => c && /^[a-zA-Z_-][a-zA-Z0-9_-]{1,36}$/.test(c))
        .slice(0, 2);
      if (!cls.length) continue;
      const sel = `${el.tagName.toLowerCase()}.${cls.join(".")}`;
      selectorCounts.set(sel, (selectorCounts.get(sel) || 0) + 1);
    }

    const topSelectors = Array.from(selectorCounts.entries())
      .filter(([, cnt]) => cnt >= 3 && cnt <= 120)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([sel, cnt]) => `${sel} (${cnt})`);

    const links = [];
    const seenHref = new Set();
    doc.querySelectorAll("a[href]").forEach((a) => {
      if (links.length >= 25) return;
      const hrefRaw = a.getAttribute("href") || "";
      if (!hrefRaw || hrefRaw.startsWith("#") || hrefRaw.startsWith("javascript:")) return;
      let absUrl = "";
      try {
        absUrl = new URL(hrefRaw, pageUrl).toString();
      } catch (_) {
        return;
      }
      if (!/^https?:\/\//i.test(absUrl) || seenHref.has(absUrl)) return;
      const txt = (a.textContent || "").replace(/\s+/g, " ").trim();
      if (txt.length < 4) return;
      seenHref.add(absUrl);
      links.push({ text: txt.slice(0, 90), url: absUrl });
    });

    return {
      url: pageUrl,
      host: extractHost(pageUrl),
      title: title.slice(0, 120),
      h1: h1.slice(0, 120),
      h2s,
      detectedPrice,
      topSelectors,
      tableCount: doc.querySelectorAll("table").length,
      formCount: doc.querySelectorAll("form, input, textarea, select").length,
      linkCount: doc.querySelectorAll("a[href]").length,
      links,
      textSnippet: rawText.slice(0, 420),
      scannedAt: new Date().toISOString()
    };
  }

  async function fetchAndAnalyzeUrl(item) {
    const pageUrl = item.url;
    // 1. まず fetch でHTML取得を試す（認証済みCookie付き）
    try {
      const resp = await fetch(pageUrl, { credentials: "include" });
      if (resp.ok) {
        const html = await resp.text();
        if (html && html.length > 80) {
          const parser = new DOMParser();
          const doc = parser.parseFromString(html, "text/html");
          return analyzeHtmlDocument(doc, pageUrl);
        }
      }
    } catch (_) {
      // fall through to open tab scripting
    }

    // 2. SPA や CORS 制限時は開いているタブから DOM を直接取得
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.scripting) {
      try {
        const tabs = await chrome.tabs.query({ windowType: "normal" });
        const matched = tabs.find((t) => t.url && (t.url === pageUrl || t.url.startsWith(pageUrl)));
        if (matched && matched.id) {
          const execRes = await chrome.scripting.executeScript({
            target: { tabId: matched.id },
            func: () => document.documentElement ? document.documentElement.outerHTML : ""
          });
          const html = execRes && execRes[0] && execRes[0].result;
          if (html) {
            const parser = new DOMParser();
            const doc = parser.parseFromString(html, "text/html");
            return analyzeHtmlDocument(doc, pageUrl);
          }
        }
      } catch (_) {}
    }

    throw new Error("HTMLを取得できませんでした（先にタブで開いてログインすると取得できる場合があるよ）");
  }

  function syncAnalysisToDuckDb() {
    if (typeof state === "undefined") return;
    if (!state.csvTables || typeof state.csvTables !== "object") state.csvTables = {};

    const analysisRows = Array.from(scannedCache.values()).map((a) => ({
      url: a.url,
      host: a.host,
      title: a.title,
      h1: a.h1,
      detected_price: a.detectedPrice,
      top_selectors: (a.topSelectors || []).join(" | "),
      table_count: a.tableCount,
      form_count: a.formCount,
      link_count: a.linkCount,
      text_snippet: a.textSnippet,
      scanned_at: a.scannedAt
    }));

    state.csvTables[ANALYSIS_TABLE_NAME] = {
      name: ANALYSIS_TABLE_NAME,
      columns: ["url", "host", "title", "h1", "detected_price", "top_selectors", "table_count", "form_count", "link_count", "text_snippet", "scanned_at"],
      rows: analysisRows,
      source: "history_html_scan"
    };

    if (crawledLinksList.length > 0) {
      state.csvTables[CRAWL_LINKS_TABLE_NAME] = {
        name: CRAWL_LINKS_TABLE_NAME,
        columns: ["source_url", "link_text", "link_url", "scanned_at"],
        rows: crawledLinksList.slice(-300),
        source: "history_html_crawl"
      };
    }

    if (window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.saveTables === "function") {
      window.myhomeCsvPlugin.saveTables();
    }
    if (typeof refreshLocalTableChips === "function") {
      refreshLocalTableChips();
    }
  }

  function renderAnalysisBox(analysis) {
    const box = $("sitesHistoryAnalysisBox");
    if (!box || !analysis) return;
    box.style.display = "block";

    const selStr = analysis.topSelectors.length
      ? analysis.topSelectors.map((s) => `<code>${escHtml(s)}</code>`).join(" ")
      : "<span style='color:#64748b;'>繰り返しカード候補なし</span>";

    const linksPreview = (analysis.links || []).slice(0, 6).map((lk) =>
      `<div style="font-size:10px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">• <a href="${escHtml(lk.url)}" target="_blank" rel="noopener" style="color:#0369a1;">${escHtml(lk.text)}</a></div>`
    ).join("");

    box.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
        <strong style="font-size:11px; color:#0f766e;">🕷️ HTML構造分析: ${escHtml(analysis.title || analysis.host)}</strong>
        <button id="sitesHistoryCloseAnalysisBtn" type="button" class="btn btn-sub btn-xs">✕</button>
      </div>
      <div style="font-size:10px; color:#334155; line-height:1.45; margin-bottom:5px;">
        <div><strong>H1:</strong> ${escHtml(analysis.h1 || "-")} ${analysis.detectedPrice ? `| <strong>単価/金額候補:</strong> <span style="color:#b45309; font-weight:700;">${escHtml(analysis.detectedPrice)}</span>` : ""}</div>
        <div><strong>要素数:</strong> table=${analysis.tableCount}, form/input=${analysis.formCount}, link=${analysis.linkCount}</div>
        <div style="margin-top:2px;"><strong>繰り返しCSSセレクター候補:</strong><br/>${selStr}</div>
        ${linksPreview ? `<div style="margin-top:4px; padding:4px 6px; background:#f8fafc; border-radius:6px; border:1px solid #e2e8f0;"><strong>抽出リンク例 (${analysis.links.length}件取得):</strong>${linksPreview}</div>` : ""}
      </div>
      <div style="display:flex; gap:4px; flex-wrap:wrap;">
        <button id="sitesHistorySaveJobFromScanBtn" type="button" class="btn btn-primary btn-xs">💼 この内容で仕事に保存</button>
        <button id="sitesHistoryAskGemiCrawlerBtn" type="button" class="btn btn-teal btn-xs">💬 Gemiにクローラー設計を相談</button>
        <button id="sitesHistoryCopyCrawlerJsonBtn" type="button" class="btn btn-sub btn-xs">📋 セレクターJSONコピー</button>
      </div>
    `;

    $("sitesHistoryCloseAnalysisBtn")?.addEventListener("click", () => {
      box.style.display = "none";
    });
    $("sitesHistorySaveJobFromScanBtn")?.addEventListener("click", () => {
      saveToJobs({ url: analysis.url, title: analysis.title, lastVisitTime: Date.now() });
    });
    $("sitesHistoryCopyCrawlerJsonBtn")?.addEventListener("click", async () => {
      const recipe = {
        targetUrl: analysis.url,
        host: analysis.host,
        cardSelectorCandidates: analysis.topSelectors.map((s) => s.replace(/\s*\(\d+\)$/, "")),
        sampleLinks: (analysis.links || []).slice(0, 5),
        detectedPrice: analysis.detectedPrice
      };
      try {
        await navigator.clipboard.writeText(JSON.stringify(recipe, null, 2));
        setStatus("📋 クローラー用セレクター雛形JSONをコピーしたよ！", true);
      } catch (e) {
        setStatus(`❌ コピー失敗: ${e.message}`, false);
      }
    });
    $("sitesHistoryAskGemiCrawlerBtn")?.addEventListener("click", () => {
      const msg = [
        `以下のサイトを履歴からHTML分析したよ！今日の案件取得や業務自動化に使えるクローラー（CSSセレクター抽出）を作りたいから、抽出レシピを提案して👇`,
        `- URL: ${analysis.url}`,
        `- タイトル/H1: ${analysis.title} / ${analysis.h1}`,
        `- 金額候補: ${analysis.detectedPrice || "なし"}`,
        `- 繰り返しセレクター候補: ${(analysis.topSelectors || []).join(", ") || "なし"}`,
        `- 抽出リンク例: ${(analysis.links || []).slice(0, 3).map((l) => `${l.text} (${l.url})`).join(" / ")}`,
        `- 本文抜粋: ${analysis.textSnippet.slice(0, 220)}`
      ].join("\n");
      const inp = $("chatInput");
      if (inp) {
        inp.value = msg;
        inp.focus();
      }
      if (window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
        window.myhomePanelApi.switchTab("chat");
      }
      setStatus("💬 Gemiチャットの入力欄にクローラー設計相談をセットしたよ！", true);
    });
  }

  async function scanSingleItem(item) {
    setStatus(`⏳ HTML構造を分析中: ${extractHost(item.url)}...`, null);
    try {
      const analysis = await fetchAndAnalyzeUrl(item);
      scannedCache.set(item.url, analysis);
      (analysis.links || []).forEach((lk) => {
        crawledLinksList.push({
          source_url: item.url,
          link_text: lk.text,
          link_url: lk.url,
          scanned_at: analysis.scannedAt
        });
      });
      syncAnalysisToDuckDb();
      renderAnalysisBox(analysis);
      renderList();
      setStatus(`✅ HTML分析完了！DuckDB (${ANALYSIS_TABLE_NAME} / ${CRAWL_LINKS_TABLE_NAME}) にも保存したよ✨`, true);
    } catch (err) {
      setStatus(`⚠️ HTML分析失敗: ${err.message}`, false);
    }
  }

  async function crawlFilteredHistory() {
    const targets = getFilteredItems().slice(0, 8);
    if (targets.length === 0) {
      setStatus("⚠️ クロール・分析対象の履歴がありません。", false);
      return;
    }
    setStatus(`🕷️ 上位 ${targets.length}件 のHTML分析・リンク抽出を開始するよ...`, null);
    let okCount = 0;
    let lastAnalysis = null;
    for (let i = 0; i < targets.length; i++) {
      const item = targets[i];
      setStatus(`🕷️ クロール中 (${i + 1}/${targets.length}): ${extractHost(item.url)}...`, null);
      try {
        const analysis = await fetchAndAnalyzeUrl(item);
        scannedCache.set(item.url, analysis);
        (analysis.links || []).forEach((lk) => {
          crawledLinksList.push({
            source_url: item.url,
            link_text: lk.text,
            link_url: lk.url,
            scanned_at: analysis.scannedAt
          });
        });
        lastAnalysis = analysis;
        okCount++;
      } catch (_) {}
    }
    syncAnalysisToDuckDb();
    if (lastAnalysis) renderAnalysisBox(lastAnalysis);
    renderList();
    setStatus(
      `🕷️ 一括HTML分析・クロール完了！ ${okCount}/${targets.length}件成功 · DuckDB (${ANALYSIS_TABLE_NAME} & ${CRAWL_LINKS_TABLE_NAME}) へ保存済み✨`,
      okCount > 0
    );
  }

  function renderList() {
    const listEl = $("sitesHistoryList");
    const badgeEl = $("sitesHistoryCountBadge");
    if (!listEl) return;

    const filtered = getFilteredItems();
    if (badgeEl) badgeEl.textContent = `${filtered.length}件`;

    if (filtered.length === 0) {
      listEl.innerHTML = `<div style="font-size:11px; color:#64748b; padding:12px; text-align:center; background:#f8fafc; border-radius:8px; border:1px dashed #cbd5e1;">
        ${rawHistoryItems.length === 0
          ? "「🔍 履歴を取得」を押すと、Chromeの一般サイト閲覧履歴を検索できるよ！"
          : "条件に一致する閲覧履歴が見つかりませんでした。キーワードやドメイン絞り込みを変えてみてね。"}
      </div>`;
      return;
    }

    listEl.innerHTML = "";
    filtered.slice(0, 100).forEach((item) => {
      const host = extractHost(item.url);
      const title = String(item.title || "").trim() || host || item.url;
      const scanned = scannedCache.get(item.url);

      const row = document.createElement("div");
      row.style.cssText = `display:flex; flex-direction:column; gap:4px; padding:6px 8px; background:${scanned ? "#f0fdfa" : "#fff"}; border:1px solid ${scanned ? "#5eead4" : "#e2e8f0"}; border-radius:8px;`;

      const top = document.createElement("div");
      top.style.cssText = "display:flex; align-items:center; justify-content:space-between; gap:6px;";

      const left = document.createElement("div");
      left.style.cssText = "min-width:0; flex:1; cursor:pointer;";
      left.title = `クリックで開く: ${item.url}`;
      left.innerHTML = `
        <div style="font-size:11.5px; font-weight:700; color:#1e293b; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escHtml(title)}</div>
        <div style="font-size:10px; color:#64748b; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
          <span style="color:#0f766e; font-weight:600;">${escHtml(host)}</span> · ${escHtml(formatVisitTime(item.lastVisitTime))}${item.visitCount ? ` · ${item.visitCount}回` : ""}${scanned ? ` · 🕷️ 分析済(${scanned.links.length}リンク)` : ""}
        </div>
      `;
      left.addEventListener("click", () => openUrlInTab(item.url));

      const actions = document.createElement("div");
      actions.style.cssText = "display:flex; gap:3px; flex-wrap:wrap; align-items:center;";

      const jobBtn = document.createElement("button");
      jobBtn.type = "button";
      jobBtn.className = "btn btn-primary btn-xs";
      jobBtn.textContent = "💼 仕事";
      jobBtn.title = "仕事タブ（ごはん防衛ボード）へ保存";
      jobBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        saveToJobs(item).catch(() => {});
      });

      const famBtn = document.createElement("button");
      famBtn.type = "button";
      famBtn.className = "btn btn-sub btn-xs";
      famBtn.textContent = "👨‍👩‍👧 家族";
      famBtn.title = "家族名簿（家族URL）へ保存";
      famBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        saveToFamily(item).catch(() => {});
      });

      const scanBtn = document.createElement("button");
      scanBtn.type = "button";
      scanBtn.className = "btn btn-teal btn-xs";
      scanBtn.textContent = "🔍 分析";
      scanBtn.title = "このページのHTML構造・リンク・CSSセレクターを抽出";
      scanBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        scanSingleItem(item).catch(() => {});
      });

      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "btn btn-sub btn-xs";
      addBtn.textContent = "➕ サイト";
      addBtn.title = "関連サイト一覧(site_links)へ登録";
      addBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (registerOneSiteLink(item)) {
          setStatus(`🌐 「${title.slice(0, 28)}」を関連サイト一覧に登録したよ！`, true);
        }
      });

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn btn-sub btn-xs";
      copyBtn.textContent = "📋";
      copyBtn.title = "URLをコピー";
      copyBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        try {
          await navigator.clipboard.writeText(item.url);
          setStatus("📋 URLをコピーしたよ！", true);
        } catch (err) {
          setStatus(`❌ コピー失敗: ${err.message}`, false);
        }
      });

      actions.appendChild(jobBtn);
      actions.appendChild(famBtn);
      actions.appendChild(scanBtn);
      actions.appendChild(addBtn);
      actions.appendChild(copyBtn);

      top.appendChild(left);
      row.appendChild(top);
      row.appendChild(actions);
      listEl.appendChild(row);
    });
  }

  async function fetchChromeHistory(silent = false) {
    if (typeof chrome === "undefined" || !chrome.history || typeof chrome.history.search !== "function") {
      if (!silent) {
        setStatus("⚠️ Chrome拡張環境でのみ閲覧履歴を取得できます（HTML単体モードでは非対応）。", false);
      }
      return;
    }
    const daysVal = Number($("sitesHistoryDaysSelect")?.value || "7");
    const q = String($("sitesHistoryQueryInput")?.value || "").trim();
    const startTime = daysVal > 0 ? Date.now() - daysVal * 24 * 60 * 60 * 1000 : 0;

    if (!silent) setStatus("⏳ Chrome閲覧履歴を検索中...", null);
    try {
      const items = await chrome.history.search({
        text: q,
        startTime,
        maxResults: 300
      });
      rawHistoryItems = Array.isArray(items)
        ? items.filter((it) => it && it.url && /^https?:\/\//i.test(it.url))
            .sort((a, b) => (b.lastVisitTime || 0) - (a.lastVisitTime || 0))
        : [];
      initialLoaded = true;
      renderList();
      if (!silent) {
        setStatus(`✅ 一般サイトの閲覧履歴 ${rawHistoryItems.length}件 を取得したよ！`, true);
      }
    } catch (err) {
      if (!silent) {
        setStatus(`❌ 履歴取得エラー: ${err.message}`, false);
      }
    }
  }

  function registerFilteredToSites() {
    const filtered = getFilteredItems().slice(0, 30);
    if (filtered.length === 0) {
      setStatus("⚠️ 登録対象の履歴がありません。", false);
      return;
    }
    let count = 0;
    filtered.forEach((item) => {
      if (registerOneSiteLink(item)) count++;
    });
    setStatus(`🌐 表示中の上位 ${count}件 を関連サイト一覧へ登録したよ！`, true);
  }

  function registerToDuckDb() {
    const filtered = getFilteredItems();
    if (filtered.length === 0) {
      setStatus("⚠️ DuckDBへ登録する履歴がありません。", false);
      return;
    }
    if (typeof state === "undefined") {
      setStatus("❌ state が見つかりません。", false);
      return;
    }
    if (!state.csvTables || typeof state.csvTables !== "object") {
      state.csvTables = {};
    }
    const columns = ["title", "host", "url", "category", "visit_count", "last_visit_at"];
    const rows = filtered.map((item) => ({
      title: String(item.title || "").trim() || extractHost(item.url),
      host: extractHost(item.url),
      url: item.url,
      category: guessCategory(item.url),
      visit_count: Number(item.visitCount) || 1,
      last_visit_at: item.lastVisitTime ? new Date(item.lastVisitTime).toISOString() : ""
    }));
    state.csvTables[TABLE_NAME] = {
      name: TABLE_NAME,
      columns,
      rows,
      source: "chrome_history"
    };
    syncAnalysisToDuckDb();
    if (window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.saveTables === "function") {
      window.myhomeCsvPlugin.saveTables();
    }
    if (typeof refreshLocalTableChips === "function") {
      refreshLocalTableChips();
    }
    setStatus(`🦆 ${rows.length}件 を DuckDB (${TABLE_NAME}) へ登録したよ！SQLタブで検索できるよ✨`, true);
  }

  function exportCsv() {
    const filtered = getFilteredItems();
    if (filtered.length === 0) {
      setStatus("⚠️ 出力対象の履歴がありません。", false);
      return;
    }
    const escCsv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = ["title", "host", "url", "category", "visit_count", "last_visit_at"].join(",");
    const lines = filtered.map((item) =>
      [
        escCsv(String(item.title || "").trim() || extractHost(item.url)),
        escCsv(extractHost(item.url)),
        escCsv(item.url),
        escCsv(guessCategory(item.url)),
        Number(item.visitCount) || 1,
        escCsv(item.lastVisitTime ? new Date(item.lastVisitTime).toISOString() : "")
      ].join(",")
    );
    const bom = "\uFEFF";
    const blob = new Blob([bom + [header, ...lines].join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `myhome-site-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(`📤 ${filtered.length}件 をCSV出力したよ！`, true);
  }

  function bindEvents() {
    renderDomainChips();
    $("sitesHistoryFetchBtn")?.addEventListener("click", () => fetchChromeHistory(false));
    $("sitesHistoryQueryInput")?.addEventListener("input", () => renderList());
    $("sitesHistoryQueryInput")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") fetchChromeHistory(false);
    });
    $("sitesHistoryDaysSelect")?.addEventListener("change", () => fetchChromeHistory(false));
    $("sitesHistoryCrawlAllBtn")?.addEventListener("click", () => crawlFilteredHistory().catch(() => {}));
    $("sitesHistoryRegisterAllBtn")?.addEventListener("click", registerFilteredToSites);
    $("sitesHistoryDuckBtn")?.addEventListener("click", registerToDuckDb);
    $("sitesHistoryCsvBtn")?.addEventListener("click", exportCsv);

    window.addEventListener("myhome:tab-switched", (ev) => {
      const d = (ev && ev.detail) || {};
      if (d.toTab === "sites" && !initialLoaded) {
        fetchChromeHistory(true);
      }
    });
  }

  window.myhomeSitesHistoryPlugin = {
    TABLE_NAME,
    ANALYSIS_TABLE_NAME,
    CRAWL_LINKS_TABLE_NAME,
    fetchChromeHistory,
    crawlFilteredHistory,
    renderList
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindEvents);
  } else {
    bindEvents();
  }
})();
