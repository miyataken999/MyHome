/* ==================== MyHome ココナラ案件クローラー & 子ページ巡回・Drive/Supabase 連携プラグイン (v4.0.14) ==================== */
(function () {
  const CRAWL_STORAGE_KEY = "myhome_coconala_crawler_v1";

  let crawlerState = {
    targetUrl: "https://coconala.com/requests",
    maxItems: 20,
    maxDepth: 2,
    delayMs: 1500,
    fetchDetails: true,
    followPagination: true,
    followGeneralChildren: true,
    useRealTab: false,
    driveFolderId: "",
    saveFormat: "csv_md",
    sbTable: "freelance_projects",
    autoSaveDrive: false,
    autoSaveSupabase: false,
    items: []
  };

  let isCrawling = false;
  let stopRequested = false;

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

  function setCrawlerStatus(msg, isOk = null) {
    const el = $("coconalaCrawlerStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.style.color =
      isOk === true
        ? "var(--teal-dark, #0f766e)"
        : isOk === false
        ? "#c0392b"
        : "var(--muted, #64748b)";
  }

  function loadCrawlerState() {
    try {
      chrome.storage.local.get([CRAWL_STORAGE_KEY], (res) => {
        if (res && res[CRAWL_STORAGE_KEY]) {
          crawlerState = { ...crawlerState, ...res[CRAWL_STORAGE_KEY] };
        }
        syncFormFromState();
        renderCrawlerResults();
      });
    } catch (_) {
      syncFormFromState();
    }
  }

  function saveCrawlerState() {
    try {
      const toSave = {
        ...crawlerState,
        items: (crawlerState.items || []).slice(0, 150)
      };
      chrome.storage.local.set({ [CRAWL_STORAGE_KEY]: toSave });
    } catch (_) {}
  }

  function syncFormFromState() {
    if ($("ccTargetUrlInput")) $("ccTargetUrlInput").value = crawlerState.targetUrl || "https://coconala.com/requests";
    if ($("ccMaxItemsInput")) $("ccMaxItemsInput").value = String(crawlerState.maxItems || 20);
    if ($("ccMaxDepthInput")) $("ccMaxDepthInput").value = String(crawlerState.maxDepth || 2);
    if ($("ccDelaySecInput")) $("ccDelaySecInput").value = String((crawlerState.delayMs || 1500) / 1000);
    if ($("ccFetchDetailsCheck")) $("ccFetchDetailsCheck").checked = Boolean(crawlerState.fetchDetails);
    if ($("ccFollowPaginationCheck")) $("ccFollowPaginationCheck").checked = crawlerState.followPagination !== false;
    if ($("ccFollowGeneralCheck")) $("ccFollowGeneralCheck").checked = crawlerState.followGeneralChildren !== false;
    if ($("ccUseRealTabCheck")) $("ccUseRealTabCheck").checked = Boolean(crawlerState.useRealTab);
    if ($("ccDriveFolderIdInput")) {
      const fallbackFolder = $("cfgDriveImageFolderId")?.value?.trim() || "";
      $("ccDriveFolderIdInput").value = crawlerState.driveFolderId || fallbackFolder;
    }
    if ($("ccSaveFormatSelect")) $("ccSaveFormatSelect").value = crawlerState.saveFormat || "csv_md";
    if ($("ccSbTableInput")) $("ccSbTableInput").value = crawlerState.sbTable || "freelance_projects";
    if ($("ccAutoDriveCheck")) $("ccAutoDriveCheck").checked = Boolean(crawlerState.autoSaveDrive);
    if ($("ccAutoSbCheck")) $("ccAutoSbCheck").checked = Boolean(crawlerState.autoSaveSupabase);
  }

  function syncStateFromForm() {
    if ($("ccTargetUrlInput")) crawlerState.targetUrl = $("ccTargetUrlInput").value.trim() || "https://coconala.com/requests";
    if ($("ccMaxItemsInput")) crawlerState.maxItems = Math.max(1, Math.min(150, parseInt($("ccMaxItemsInput").value, 10) || 20));
    if ($("ccMaxDepthInput")) crawlerState.maxDepth = Math.max(1, Math.min(4, parseInt($("ccMaxDepthInput").value, 10) || 2));
    if ($("ccDelaySecInput")) crawlerState.delayMs = Math.max(500, Math.min(15000, Math.round((parseFloat($("ccDelaySecInput").value) || 1.5) * 1000)));
    if ($("ccFetchDetailsCheck")) crawlerState.fetchDetails = Boolean($("ccFetchDetailsCheck").checked);
    if ($("ccFollowPaginationCheck")) crawlerState.followPagination = Boolean($("ccFollowPaginationCheck").checked);
    if ($("ccFollowGeneralCheck")) crawlerState.followGeneralChildren = Boolean($("ccFollowGeneralCheck").checked);
    if ($("ccUseRealTabCheck")) crawlerState.useRealTab = Boolean($("ccUseRealTabCheck").checked);
    if ($("ccDriveFolderIdInput")) crawlerState.driveFolderId = $("ccDriveFolderIdInput").value.trim();
    if ($("ccSaveFormatSelect")) crawlerState.saveFormat = $("ccSaveFormatSelect").value || "csv_md";
    if ($("ccSbTableInput")) crawlerState.sbTable = $("ccSbTableInput").value.trim() || "freelance_projects";
    if ($("ccAutoDriveCheck")) crawlerState.autoSaveDrive = Boolean($("ccAutoDriveCheck").checked);
    if ($("ccAutoSbCheck")) crawlerState.autoSaveSupabase = Boolean($("ccAutoSbCheck").checked);
    saveCrawlerState();
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function normalizeRequestUrl(href, baseUrl = "https://coconala.com") {
    try {
      const u = new URL(href, baseUrl);
      u.hash = "";
      return u.toString();
    } catch (_) {
      return String(href || "").trim();
    }
  }

  function extractRequestIdFromUrl(url) {
    const m = String(url || "").match(/\/requests\/(\d+)/);
    return m ? m[1] : "";
  }

  function isIgnoredLinkUrl(urlStr) {
    if (!/^https?:\/\//i.test(urlStr)) return true;
    const lower = urlStr.toLowerCase();
    if (/\.(png|jpg|jpeg|gif|webp|svg|ico|css|js|woff2?|ttf|pdf|zip|mp4|mp3)(\?|$)/i.test(lower)) return true;
    if (/(\/login|\/signup|\/register|\/logout|\/auth|\/oauth|javascript:|mailto:|tel:)/i.test(lower)) return true;
    return false;
  }

  function parseCoconalaDocument(doc, pageUrl, meta = {}) {
    const cleanText = (s) => String(s || "").replace(/\s+/g, " ").trim();
    const results = [];
    const seenUrls = new Set();
    const depth = Number(meta.depth || 0);
    const parentUrl = String(meta.parentUrl || "");

    // 1. 案件詳細ページ判定 (/requests/123456)
    const detailId = extractRequestIdFromUrl(pageUrl);
    if (detailId && !/\/requests\/?$/.test(pageUrl.split("?")[0])) {
      const h1 = doc.querySelector("h1") || doc.querySelector("[class*='title']");
      const title = cleanText(h1 ? h1.textContent : doc.title) || `ココナラ案件 #${detailId}`;
      const bodyText = cleanText(
        (doc.querySelector("main") || doc.body)?.innerText ||
        (doc.querySelector("main") || doc.body)?.textContent ||
        ""
      );

      const budgetMatch = bodyText.match(/(?:予算|希望予算|報酬)[^\d円万]*([\d,]+(?:\s*万)?円(?:\s*[〜～-]\s*[\d,]+(?:\s*万)?円)?)/);
      const deadlineMatch = bodyText.match(/(?:募集期限|応募期限|納品希望日|希望納期)[^\d]*(\d{4}[\/年-]\d{1,2}[\/月-]\d{1,2}日?)/);
      const clientEl = doc.querySelector("a[href*='/users/']");
      const clientName = cleanText(clientEl ? clientEl.textContent : "") || "ココナラ依頼者";

      results.push({
        id: detailId,
        url: normalizeRequestUrl(pageUrl),
        title,
        client_name: clientName,
        budget: budgetMatch ? budgetMatch[1] : "要相談/記載確認",
        deadline: deadlineMatch ? deadlineMatch[1] : "",
        category: "coconala",
        depth,
        parent_url: parentUrl,
        description: bodyText.slice(0, 2500),
        selected: true,
        crawled_at: new Date().toISOString()
      });
      return results;
    }

    // 2. 一覧ページから /requests/{id} リンクを収集
    const anchors = Array.from(doc.querySelectorAll("a[href*='/requests/']"));
    anchors.forEach((a) => {
      const href = a.getAttribute("href") || "";
      const fullUrl = normalizeRequestUrl(href, pageUrl);
      const reqId = extractRequestIdFromUrl(fullUrl);
      if (!reqId) return;
      if (seenUrls.has(fullUrl)) return;

      const card = a.closest("article, li, [class*='Request'], [class*='card'], [class*='Card'], div") || a;
      const cardText = cleanText(card.textContent || a.textContent || "");
      const linkText = cleanText(a.textContent || "");
      const title = linkText.length >= 4 && linkText.length <= 140
        ? linkText
        : (cardText.slice(0, 80) || `ココナラ案件 #${reqId}`);

      if (title.length < 3 || /^(詳細|もっと見る|応募する|ログイン)/.test(title)) return;

      seenUrls.add(fullUrl);

      const budgetMatch = cardText.match(/([\d,]+(?:\s*万)?円(?:\s*[〜～-]\s*[\d,]+(?:\s*万)?円)?)/);
      const deadlineMatch = cardText.match(/(\d{4}[\/年-]\d{1,2}[\/月-]\d{1,2}日?|あと\d+[日時間]+)/);
      const clientEl = card.querySelector("a[href*='/users/']");
      const clientName = cleanText(clientEl ? clientEl.textContent : "") || "ココナラ依頼者";

      results.push({
        id: reqId,
        url: fullUrl,
        title: title.slice(0, 160),
        client_name: clientName.slice(0, 60),
        budget: budgetMatch ? budgetMatch[1] : "未取得",
        deadline: deadlineMatch ? deadlineMatch[1] : "",
        category: "coconala",
        depth,
        parent_url: parentUrl,
        description: cardText.slice(0, 1000),
        selected: true,
        crawled_at: new Date().toISOString()
      });
    });

    // 3. 汎用子ページ・ページ取得フォールバック（案件リンクが無いページでも子ページとして記録可能にする）
    if (results.length === 0 && meta.allowGeneralFallback) {
      const h1 = doc.querySelector("h1");
      const title = cleanText((h1 ? h1.textContent : "") || doc.title) || pageUrl;
      const bodyText = cleanText(
        (doc.querySelector("main") || doc.body)?.innerText ||
        (doc.querySelector("main") || doc.body)?.textContent ||
        ""
      );
      if (bodyText.length >= 20) {
        const normUrl = normalizeRequestUrl(pageUrl);
        results.push({
          id: `page_${Date.now().toString(36).slice(-4)}_${Math.abs(normUrl.length)}`,
          url: normUrl,
          title: title.slice(0, 160),
          client_name: (() => { try { return new URL(normUrl).hostname; } catch (_) { return "web"; } })(),
          budget: "-",
          deadline: "",
          category: "child_page",
          depth,
          parent_url: parentUrl,
          description: bodyText.slice(0, 2000),
          selected: true,
          crawled_at: new Date().toISOString()
        });
      }
    }

    return results;
  }

  function extractChildLinksFromDoc(doc, pageUrl, options = {}) {
    const {
      followDetails = true,
      followPagination = true,
      followGeneralChildren = true
    } = options;

    let baseObj = null;
    try {
      baseObj = new URL(pageUrl);
    } catch (_) {
      return [];
    }

    const childUrls = [];
    const seen = new Set();
    const cleanText = (s) => String(s || "").replace(/\s+/g, " ").trim();

    const addCandidate = (rawHref, priority = 2) => {
      if (!rawHref) return;
      const full = normalizeRequestUrl(rawHref, pageUrl);
      if (!full || full === normalizeRequestUrl(pageUrl)) return;
      if (isIgnoredLinkUrl(full)) return;
      if (seen.has(full)) return;
      try {
        const u = new URL(full);
        if (u.hostname !== baseObj.hostname) return;
      } catch (_) {
        return;
      }
      seen.add(full);
      childUrls.push({ url: full, priority });
    };

    const allAnchors = Array.from(doc.querySelectorAll("a[href]"));

    // 1. ココナラ案件詳細リンク (/requests/{id})
    if (followDetails) {
      allAnchors.forEach((a) => {
        const href = a.getAttribute("href") || "";
        const full = normalizeRequestUrl(href, pageUrl);
        if (extractRequestIdFromUrl(full)) {
          addCandidate(full, 1);
        }
      });
    }

    // 2. ページ送り（次へ / ?page=2）
    if (followPagination) {
      allAnchors.forEach((a) => {
        const href = a.getAttribute("href") || "";
        const txt = cleanText(a.textContent || "");
        const rel = (a.getAttribute("rel") || "").toLowerCase();
        const aria = (a.getAttribute("aria-label") || "").toLowerCase();
        if (
          rel.includes("next") ||
          /next|次へ|次のページ|>|›|»/.test(txt) ||
          /next|次/.test(aria) ||
          /[?&]page=\d+/i.test(href)
        ) {
          addCandidate(href, 2);
        }
      });
    }

    // 3. 同一サイト内の汎用子リンク
    if (followGeneralChildren) {
      allAnchors.forEach((a) => {
        const href = a.getAttribute("href") || "";
        const full = normalizeRequestUrl(href, pageUrl);
        try {
          const u = new URL(full);
          if (u.hostname !== baseObj.hostname) return;
          // 親パス配下、またはココナラ関連パスを優先
          const isSubPath = baseObj.pathname === "/" || u.pathname.startsWith(baseObj.pathname.replace(/\/$/, ""));
          const isCoconalaInteresting = /\/(requests|categories|services|job_matching)/i.test(u.pathname);
          if (isSubPath || isCoconalaInteresting) {
            addCandidate(full, 3);
          }
        } catch (_) {}
      });
    }

    childUrls.sort((a, b) => a.priority - b.priority);
    return childUrls.map((x) => x.url);
  }

  async function fetchDocumentViaFetch(url) {
    const resp = await fetch(url, {
      method: "GET",
      credentials: "include"
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} (${url})`);
    }
    const html = await resp.text();
    const parser = new DOMParser();
    return parser.parseFromString(html, "text/html");
  }

  async function fetchDocumentViaBackgroundTab(url) {
    if (!chrome.tabs || !chrome.tabs.create || !chrome.scripting || !chrome.scripting.executeScript) {
      throw new Error("tabs / scripting 権限がありません。");
    }
    const tab = await chrome.tabs.create({ url, active: false });
    try {
      // 読み込み完了を待機 (最大12秒)
      await new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          try { chrome.tabs.onUpdated.removeListener(onUpd); } catch (_) {}
          clearTimeout(timer);
          resolve();
        };
        const onUpd = (tabId, info) => {
          if (tabId === tab.id && info.status === "complete") {
            setTimeout(finish, 900); // SPA描画待ち
          }
        };
        const timer = setTimeout(finish, 12000);
        chrome.tabs.onUpdated.addListener(onUpd);
      });

      const execRes = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => ({
          url: location.href,
          html: document.documentElement ? document.documentElement.outerHTML : ""
        })
      });
      const payload = execRes && execRes[0] ? execRes[0].result : null;
      if (!payload || !payload.html) {
        throw new Error("タブからHTMLを取得できませんでした。");
      }
      const parser = new DOMParser();
      return parser.parseFromString(payload.html, "text/html");
    } finally {
      try {
        await chrome.tabs.remove(tab.id);
      } catch (_) {}
    }
  }

  async function fetchDocumentSmart(url, useRealTab = false) {
    if (useRealTab) {
      return await fetchDocumentViaBackgroundTab(url);
    }
    return await fetchDocumentViaFetch(url);
  }

  async function getActiveTabDocumentSnapshot() {
    if (!chrome.tabs || !chrome.scripting) {
      throw new Error("tabs / scripting 権限がありません。");
    }
    let tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true, windowType: "normal" });
    if (!tabs || !tabs.length) {
      tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    }
    const tab = tabs && tabs[0];
    if (!tab || !tab.id || !/^https?:\/\//i.test(tab.url || "")) {
      throw new Error("通常のWebページ（ココナラ等）を開いた状態で実行してね。");
    }

    const execRes = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => ({
        url: location.href,
        title: document.title,
        html: document.documentElement ? document.documentElement.outerHTML : ""
      })
    });

    const payload = execRes && execRes[0] ? execRes[0].result : null;
    if (!payload || !payload.html) {
      throw new Error("ページのHTMLを取得できませんでした。");
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(payload.html, "text/html");
    return { url: payload.url, doc };
  }

  async function crawlFromActiveTab() {
    setCrawlerStatus("🔍 いま開いているタブからココナラ案件を抽出中...", null);
    try {
      const { url, doc } = await getActiveTabDocumentSnapshot();
      const found = parseCoconalaDocument(doc, url, { depth: 0, parentUrl: "", allowGeneralFallback: true });
      if (found.length === 0) {
        setCrawlerStatus("⚠️ このページからは案件や本文を抽出できませんでした。", false);
        return;
      }

      mergeCrawledItems(found);
      if ($("ccTargetUrlInput")) $("ccTargetUrlInput").value = url;
      syncStateFromForm();
      renderCrawlerResults();
      setCrawlerStatus(`✅ タブから ${found.length} 件抽出したよ！（累計 ${crawlerState.items.length} 件）`, true);
    } catch (err) {
      setCrawlerStatus(`❌ タブ抽出エラー: ${err.message}`, false);
    }
  }

  async function crawlFromActiveTabWithChildren() {
    if (isCrawling) return;
    syncStateFromForm();
    setCrawlerStatus("🕸️ 現タブを解析して子ページのクロールを開始します...", null);
    try {
      const { url, doc } = await getActiveTabDocumentSnapshot();
      if ($("ccTargetUrlInput")) $("ccTargetUrlInput").value = url;
      syncStateFromForm();
      await runBfsCrawl([{ url, depth: 0, parentUrl: "", preloadedDoc: doc }]);
    } catch (err) {
      setCrawlerStatus(`❌ 現タブ＋子ページ巡回エラー: ${err.message}`, false);
    }
  }

  function mergeCrawledItems(newItems) {
    const map = new Map();
    (crawlerState.items || []).forEach((it) => {
      if (it && it.url) map.set(it.url, it);
    });
    newItems.forEach((it) => {
      if (!it || !it.url) return;
      const prev = map.get(it.url);
      if (prev) {
        map.set(it.url, {
          ...prev,
          ...it,
          description: (it.description && it.description.length > (prev.description || "").length) ? it.description : prev.description,
          depth: prev.depth !== undefined && prev.depth < (it.depth ?? 99) ? prev.depth : (it.depth ?? 0),
          selected: prev.selected !== undefined ? prev.selected : true
        });
      } else {
        map.set(it.url, it);
      }
    });
    crawlerState.items = Array.from(map.values());
    saveCrawlerState();
  }

  async function runBfsCrawl(initialSeeds) {
    if (isCrawling) return;
    isCrawling = true;
    stopRequested = false;
    updateCrawlButtons();

    const maxItems = crawlerState.maxItems || 20;
    const maxDepth = Math.max(0, (crawlerState.maxDepth || 2) - 1); // UIの「深さ2」= Lv.0(親) + Lv.1(子)
    const delayMs = crawlerState.delayMs || 1500;

    try {
      const queue = [...initialSeeds];
      const queuedOrVisited = new Set(queue.map((q) => normalizeRequestUrl(q.url)));
      const collectedMap = new Map();
      let pagesProcessed = 0;

      while (queue.length > 0 && !stopRequested) {
        if (collectedMap.size >= maxItems && queue[0].depth > 0) {
          // 上限到達時は残りの新規子ページをスキップ
          break;
        }

        const current = queue.shift();
        const normUrl = normalizeRequestUrl(current.url);
        pagesProcessed++;

        setCrawlerStatus(
          `🕷️ 巡回中 [Lv.${current.depth}] (${pagesProcessed}ページ目 / 残キュー:${queue.length} / 取得:${collectedMap.size}件): ${normUrl.slice(0, 52)}...`,
          null
        );

        let doc = current.preloadedDoc || null;
        if (!doc) {
          try {
            doc = await fetchDocumentSmart(normUrl, crawlerState.useRealTab);
          } catch (fetchErr) {
            setCrawlerStatus(`⚠️ 取得スキップ (${normUrl}): ${fetchErr.message}`, null);
            await sleep(Math.min(delayMs, 800));
            continue;
          }
        }

        const parsed = parseCoconalaDocument(doc, normUrl, {
          depth: current.depth,
          parentUrl: current.parentUrl,
          allowGeneralFallback: current.depth > 0 || crawlerState.followGeneralChildren
        });

        parsed.forEach((p) => {
          if (!p || !p.url) return;
          const prev = collectedMap.get(p.url);
          if (prev) {
            if ((p.description || "").length > (prev.description || "").length) {
              collectedMap.set(p.url, { ...prev, ...p, depth: Math.min(prev.depth ?? 0, p.depth ?? 0) });
            }
          } else if (collectedMap.size < maxItems) {
            collectedMap.set(p.url, p);
          }
        });

        // 子リンクの展開（最大深さまで）
        if (current.depth < maxDepth && !stopRequested && collectedMap.size < maxItems) {
          const childLinks = extractChildLinksFromDoc(doc, normUrl, {
            followDetails: crawlerState.fetchDetails,
            followPagination: crawlerState.followPagination !== false,
            followGeneralChildren: crawlerState.followGeneralChildren !== false
          });

          childLinks.forEach((childUrl) => {
            if (!queuedOrVisited.has(childUrl) && queue.length < maxItems * 3) {
              queuedOrVisited.add(childUrl);
              queue.push({
                url: childUrl,
                depth: current.depth + 1,
                parentUrl: normUrl
              });
            }
          });
        }

        if (queue.length > 0 && !stopRequested) {
          await sleep(delayMs);
        }
      }

      const collected = Array.from(collectedMap.values());
      mergeCrawledItems(collected);
      renderCrawlerResults();

      if (collected.length === 0) {
        setCrawlerStatus("⚠️ URLから案件・ページを抽出できませんでした（JS描画ページは「🌐 実タブで取得」をONにするか「🕸️ 現タブ＋子巡回」を試してね）。", false);
      } else {
        setCrawlerStatus(`✅ クロール完了！ ${collected.length} 件取得 / ${pagesProcessed} ページ巡回（累計 ${crawlerState.items.length} 件）`, true);
        if (crawlerState.autoSaveDrive) {
          await saveCrawledToDrive();
        }
        if (crawlerState.autoSaveSupabase) {
          await saveCrawledToSupabase();
        }
      }
    } catch (err) {
      setCrawlerStatus(`❌ クロールエラー: ${err.message}`, false);
    } finally {
      isCrawling = false;
      stopRequested = false;
      updateCrawlButtons();
    }
  }

  async function startCrawl() {
    if (isCrawling) return;
    syncStateFromForm();

    const rawInput = crawlerState.targetUrl || "";
    const urls = rawInput
      .split(/[\r\n]+/)
      .map((s) => s.trim())
      .filter((s) => /^https?:\/\//i.test(s));

    if (urls.length === 0) {
      setCrawlerStatus("⚠️ クロールするURL（https://coconala.com/requests...）を入力してね。", false);
      return;
    }

    const seeds = urls.map((u) => ({ url: u, depth: 0, parentUrl: "" }));
    await runBfsCrawl(seeds);
  }

  function stopCrawl() {
    if (!isCrawling) return;
    stopRequested = true;
    setCrawlerStatus("⏹ 停止リクエストを送信しました...", null);
  }

  function updateCrawlButtons() {
    const startBtn = $("ccStartCrawlBtn");
    const tabChildrenBtn = $("ccCrawlTabChildrenBtn");
    const stopBtn = $("ccStopCrawlBtn");
    if (startBtn) startBtn.disabled = isCrawling;
    if (tabChildrenBtn) tabChildrenBtn.disabled = isCrawling;
    if (stopBtn) stopBtn.disabled = !isCrawling;
  }

  function getSelectedItems() {
    return (crawlerState.items || []).filter((it) => it && it.selected !== false);
  }

  function buildCsvText(items) {
    const cols = ["id", "depth", "title", "client_name", "budget", "deadline", "url", "parent_url", "description", "crawled_at"];
    const esc = (v) => {
      const s = v === null || v === undefined ? "" : String(v);
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [cols.join(",")];
    items.forEach((it) => {
      lines.push(cols.map((c) => esc(it[c] !== undefined ? it[c] : "")).join(","));
    });
    return "\uFEFF" + lines.join("\r\n");
  }

  function buildMarkdownText(items) {
    const lines = [
      `# ココナラ案件・子ページクロール結果 (${new Date().toLocaleString("ja-JP")})`,
      "",
      `- 件数: ${items.length}件`,
      ""
    ];
    items.forEach((it, idx) => {
      lines.push(`## ${idx + 1}. [Lv.${it.depth ?? 0}] ${it.title || "(無題)"}`);
      lines.push(`- **URL**: ${it.url}`);
      if (it.parent_url) lines.push(`- **親URL**: ${it.parent_url}`);
      lines.push(`- **依頼者/サイト**: ${it.client_name || "-"}`);
      lines.push(`- **予算**: ${it.budget || "-"}`);
      if (it.deadline) lines.push(`- **期限**: ${it.deadline}`);
      lines.push(`- **取得日時**: ${it.crawled_at || ""}`);
      lines.push("", "### 内容", "", it.description || "(内容なし)", "", "---", "");
    });
    return lines.join("\n");
  }

  function exportCsvLocal() {
    const items = getSelectedItems();
    if (!items.length) {
      setCrawlerStatus("⚠️ 出力する案件が選択されていません。", false);
      return;
    }
    const csv = buildCsvText(items);
    const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const filename = `coconala_requests_${ts}.csv`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
    setCrawlerStatus(`📤 CSVをダウンロードしたよ: ${filename} (${items.length}件)`, true);
  }

  function syncToLocalDuckDbTable() {
    const items = getSelectedItems();
    if (!items.length) {
      setCrawlerStatus("⚠️ 反映する案件がありません。", false);
      return;
    }
    if (typeof state === "undefined" || !state.csvTables) {
      setCrawlerStatus("⚠️ ローカルCSVテーブル基盤が見つかりません。", false);
      return;
    }
    const cols = ["id", "depth", "title", "client_name", "budget", "deadline", "url", "parent_url", "description", "crawled_at"];
    state.csvTables["coconala_requests"] = {
      name: "coconala_requests",
      columns: cols,
      rows: items.map((it) => {
        const row = {};
        cols.forEach((c) => { row[c] = String(it[c] !== undefined ? it[c] : ""); });
        return row;
      })
    };
    if (typeof renderCsvTables === "function") renderCsvTables();
    if (typeof renderPills === "function") renderPills();
    setCrawlerStatus(`⚡ ローカルテーブル "coconala_requests" に ${items.length} 件登録したよ！SQLタブで検索できるよ✨`, true);
  }

  async function saveCrawledToDrive() {
    syncStateFromForm();
    const items = getSelectedItems();
    if (!items.length) {
      setCrawlerStatus("⚠️ Drive保存する案件を選択してね。", false);
      return;
    }
    if (!window.myhomeDriveImagePlugin || typeof window.myhomeDriveImagePlugin.uploadTextToDrive !== "function") {
      setCrawlerStatus("❌ Google Drive保存プラグイン（drive_image_plugin）が利用できません。", false);
      return;
    }

    const folderId = crawlerState.driveFolderId || $("cfgDriveImageFolderId")?.value?.trim() || "";
    const fmt = crawlerState.saveFormat || "csv_md";
    const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const savedFiles = [];

    setCrawlerStatus(`☁️ Google Driveへ保存中... (${items.length}件)`, null);
    try {
      if (fmt === "csv_md" || fmt === "csv") {
        const resCsv = await window.myhomeDriveImagePlugin.uploadTextToDrive(
          buildCsvText(items),
          `coconala_requests_${ts}.csv`,
          "text/csv; charset=utf-8",
          folderId
        );
        savedFiles.push(resCsv.name || `coconala_requests_${ts}.csv`);
      }
      if (fmt === "csv_md" || fmt === "md") {
        const resMd = await window.myhomeDriveImagePlugin.uploadTextToDrive(
          buildMarkdownText(items),
          `coconala_requests_${ts}.md`,
          "text/markdown; charset=utf-8",
          folderId
        );
        savedFiles.push(resMd.name || `coconala_requests_${ts}.md`);
      }
      if (fmt === "json") {
        const resJson = await window.myhomeDriveImagePlugin.uploadTextToDrive(
          JSON.stringify(items, null, 2),
          `coconala_requests_${ts}.json`,
          "application/json; charset=utf-8",
          folderId
        );
        savedFiles.push(resJson.name || `coconala_requests_${ts}.json`);
      }

      setCrawlerStatus(`✅ Drive保存完了！ (${savedFiles.join(", ")})`, true);
    } catch (err) {
      setCrawlerStatus(`❌ Drive保存エラー: ${err.message}`, false);
    }
  }

  async function createNewDriveFolderForCrawl() {
    if (!window.myhomeDriveImagePlugin || typeof window.myhomeDriveImagePlugin.createDriveFolder !== "function") {
      setCrawlerStatus("❌ Driveフォルダ作成機能が利用できません。", false);
      return;
    }
    const name = window.prompt("Googleドライブに作成するフォルダ名:", "coconala_crawl_logs");
    if (!name || !name.trim()) return;
    const parentId = ($("ccDriveFolderIdInput")?.value || "").trim();
    setCrawlerStatus(`📁 フォルダ作成中: ${name.trim()}...`, null);
    try {
      const created = await window.myhomeDriveImagePlugin.createDriveFolder(name.trim(), parentId);
      if (created && created.id) {
        if ($("ccDriveFolderIdInput")) $("ccDriveFolderIdInput").value = created.id;
        syncStateFromForm();
        setCrawlerStatus(`✅ フォルダ作成＆セット完了: ${created.name} (ID: ${created.id})`, true);
      }
    } catch (err) {
      setCrawlerStatus(`❌ フォルダ作成エラー: ${err.message}`, false);
    }
  }

  async function saveCrawledToSupabase() {
    syncStateFromForm();
    const items = getSelectedItems();
    if (!items.length) {
      setCrawlerStatus("⚠️ Supabaseに登録する案件を選択してね。", false);
      return;
    }

    const sbUrl = (typeof state !== "undefined" && state.config?.sbUrl ? state.config.sbUrl : "").trim().replace(/\/+$/, "");
    const sbKey = (typeof state !== "undefined" && state.config?.sbKey ? state.config.sbKey : "").trim();
    if (!sbUrl || !sbKey) {
      setCrawlerStatus("⚠️ 設定タブで Supabase URL と API Key を設定してね。", false);
      return;
    }

    const table = crawlerState.sbTable || "freelance_projects";
    setCrawlerStatus(`⚡ Supabase (${table}) へ重複チェック＆登録中...`, null);

    try {
      const existResp = await fetch(`${sbUrl}/rest/v1/${encodeURIComponent(table)}?select=project_name,description&order=created_at.desc&limit=200`, {
        headers: {
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`
        }
      });
      const existingRows = existResp.ok ? await existResp.json().catch(() => []) : [];
      const existingSet = new Set();
      if (Array.isArray(existingRows)) {
        existingRows.forEach((r) => {
          if (r.project_name) existingSet.add(String(r.project_name).trim());
          const m = String(r.description || "").match(/URL:\s*(https?:\/\/\S+)/);
          if (m) existingSet.add(m[1].trim());
        });
      }

      const toInsert = [];
      let skipped = 0;
      items.forEach((it) => {
        if (existingSet.has(it.url) || existingSet.has(it.title)) {
          skipped++;
          return;
        }
        toInsert.push({
          project_name: it.title || `ココナラ案件 #${it.id || ""}`,
          client_name: it.client_name || "ココナラ依頼者",
          description: `URL: ${it.url}\n${it.parent_url ? `親URL: ${it.parent_url}\n` : ""}\n${it.description || ""}`.slice(0, 4000),
          budget: it.budget || "",
          tech_stack: it.category || "coconala",
          deadline: it.deadline || "",
          status: "registered"
        });
      });

      if (toInsert.length === 0) {
        setCrawlerStatus(`ℹ️ 全 ${skipped} 件がすでに Supabase (${table}) に登録済みだったよ（重複スキップ）。`, true);
        return;
      }

      const postResp = await fetch(`${sbUrl}/rest/v1/${encodeURIComponent(table)}`, {
        method: "POST",
        headers: {
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
          "Content-Type": "application/json",
          Prefer: "return=representation"
        },
        body: JSON.stringify(toInsert)
      });

      if (!postResp.ok) {
        const errText = await postResp.text();
        throw new Error(`HTTP ${postResp.status}: ${errText.slice(0, 240)}`);
      }

      const inserted = await postResp.json().catch(() => []);
      setCrawlerStatus(
        `✅ Supabase (${table}) へ ${Array.isArray(inserted) ? inserted.length : toInsert.length} 件登録完了！（重複スキップ: ${skipped}件）`,
        true
      );
    } catch (err) {
      setCrawlerStatus(`❌ Supabase登録エラー: ${err.message}`, false);
    }
  }

  function renderCrawlerResults() {
    const listEl = $("coconalaCrawlerList");
    const badge = $("ccCountBadge");
    if (!listEl) return;

    const items = crawlerState.items || [];
    const selectedCount = items.filter((it) => it.selected !== false).length;
    if (badge) badge.textContent = `${selectedCount} / ${items.length}件選択`;

    listEl.innerHTML = "";
    if (!items.length) {
      listEl.innerHTML = `<div style="font-size:11px; color:var(--muted); text-align:center; padding:10px;">まだ取得した案件はありません。「🔍 現タブ抽出」「🕸️ 現タブ＋子巡回」または「🕷️ クロール開始」を試してね。</div>`;
      return;
    }

    items.forEach((it, idx) => {
      const lv = Number(it.depth || 0);
      const lvLabel = lv === 0 ? "親 Lv.0" : (lv === 1 ? "子 Lv.1" : `孫 Lv.${lv}`);
      const lvBg = lv === 0 ? "#e0f2fe" : (lv === 1 ? "#dcfce7" : "#fef3c7");
      const lvColor = lv === 0 ? "#0369a1" : (lv === 1 ? "#15803d" : "#b45309");

      const row = document.createElement("div");
      row.style.cssText = "border:1px solid var(--border); border-radius:7px; padding:6px 8px; background:#fff; display:flex; flex-direction:column; gap:4px;";
      row.innerHTML = `
        <div style="display:flex; align-items:flex-start; gap:6px;">
          <input type="checkbox" class="cc-item-check" ${it.selected !== false ? "checked" : ""} style="margin-top:2px;" />
          <div style="flex:1; min-width:0;">
            <div style="font-weight:700; font-size:11.5px; color:var(--text);">
              <span style="display:inline-block; font-size:9.5px; padding:1px 5px; border-radius:99px; background:${lvBg}; color:${lvColor}; margin-right:4px; vertical-align:middle;">${lvLabel}</span>
              ${escapeHtml(it.title || "(無題)")}
            </div>
            <div style="font-size:10px; color:var(--muted); display:flex; gap:8px; flex-wrap:wrap; margin-top:2px;">
              <span>💰 ${escapeHtml(it.budget || "-")}</span>
              <span>👤 ${escapeHtml(it.client_name || "-")}</span>
              ${it.deadline ? `<span>⏰ ${escapeHtml(it.deadline)}</span>` : ""}
            </div>
          </div>
          <button type="button" class="btn btn-sub btn-xs cc-item-open" title="別タブで開く">↗</button>
          <button type="button" class="btn btn-sub btn-xs cc-item-chat" title="チャットへ相談送付">💬</button>
        </div>
      `;
      row.querySelector(".cc-item-check")?.addEventListener("change", (e) => {
        crawlerState.items[idx].selected = Boolean(e.target.checked);
        saveCrawlerState();
        const b = $("ccCountBadge");
        if (b) b.textContent = `${getSelectedItems().length} / ${crawlerState.items.length}件選択`;
      });
      row.querySelector(".cc-item-open")?.addEventListener("click", () => {
        if (chrome.tabs && chrome.tabs.create) {
          chrome.tabs.create({ url: it.url });
        } else {
          window.open(it.url, "_blank", "noopener,noreferrer");
        }
      });
      row.querySelector(".cc-item-chat")?.addEventListener("click", () => {
        const chatInp = $("chatInput");
        if (chatInp) {
          chatInp.value = `以下のココナラ案件への応募提案文を作成して:\nタイトル: ${it.title}\n予算: ${it.budget}\nURL: ${it.url}\n\n内容:\n${(it.description || "").slice(0, 1200)}`;
          chatInp.dispatchEvent(new Event("input", { bubbles: true }));
        }
        if (typeof switchTab === "function") switchTab("chat");
      });
      listEl.appendChild(row);
    });
  }

  function bindCoconalaCrawlerEvents() {
    $("ccExtractTabBtn")?.addEventListener("click", crawlFromActiveTab);
    $("ccCrawlTabChildrenBtn")?.addEventListener("click", crawlFromActiveTabWithChildren);
    $("ccStartCrawlBtn")?.addEventListener("click", startCrawl);
    $("ccStopCrawlBtn")?.addEventListener("click", stopCrawl);
    $("ccSaveDriveBtn")?.addEventListener("click", saveCrawledToDrive);
    $("ccSaveSbBtn")?.addEventListener("click", saveCrawledToSupabase);
    $("ccSyncSqlBtn")?.addEventListener("click", syncToLocalDuckDbTable);
    $("ccExportCsvBtn")?.addEventListener("click", exportCsvLocal);
    $("ccCreateFolderBtn")?.addEventListener("click", createNewDriveFolderForCrawl);
    $("ccSyncFolderBtn")?.addEventListener("click", () => {
      const cfgFolder = $("cfgDriveImageFolderId")?.value?.trim() || "";
      if ($("ccDriveFolderIdInput")) $("ccDriveFolderIdInput").value = cfgFolder;
      syncStateFromForm();
      setCrawlerStatus(cfgFolder ? `📂 設定タブのフォルダID (${cfgFolder}) を反映したよ` : "⚠️ 設定タブのフォルダIDが空欄です", Boolean(cfgFolder));
    });
    $("ccSelectAllBtn")?.addEventListener("click", () => {
      const allSelected = crawlerState.items.length > 0 && crawlerState.items.every((it) => it.selected !== false);
      crawlerState.items.forEach((it) => { it.selected = !allSelected; });
      saveCrawlerState();
      renderCrawlerResults();
    });
    $("ccClearBtn")?.addEventListener("click", () => {
      crawlerState.items = [];
      saveCrawlerState();
      renderCrawlerResults();
      setCrawlerStatus("🗑 クローラー結果をクリアしました。", null);
    });

    [
      "ccTargetUrlInput",
      "ccMaxItemsInput",
      "ccMaxDepthInput",
      "ccDelaySecInput",
      "ccFetchDetailsCheck",
      "ccFollowPaginationCheck",
      "ccFollowGeneralCheck",
      "ccUseRealTabCheck",
      "ccDriveFolderIdInput",
      "ccSaveFormatSelect",
      "ccSbTableInput",
      "ccAutoDriveCheck",
      "ccAutoSbCheck"
    ].forEach((id) => {
      $(id)?.addEventListener("change", syncStateFromForm);
    });
  }

  window.myhomeCoconalaCrawler = {
    crawlFromActiveTab,
    crawlFromActiveTabWithChildren,
    startCrawl,
    stopCrawl,
    saveCrawledToDrive,
    saveCrawledToSupabase,
    syncToLocalDuckDbTable,
    getItems: () => crawlerState.items
  };

  function init() {
    loadCrawlerState();
    bindCoconalaCrawlerEvents();
    updateCrawlButtons();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
