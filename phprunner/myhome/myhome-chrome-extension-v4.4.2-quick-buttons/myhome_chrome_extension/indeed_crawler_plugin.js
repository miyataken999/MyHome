/* ==================== 🔍 Indeed 求人抽出 ＆ GenAIセレクター自己修復プラグイン (v4.0.89) ==================== */
(function initIndeedCrawlerPlugin() {
  const STORAGE_KEY = "myhome_indeed_crawler_v1";

  const DEFAULT_SELECTORS = {
    card: "div.job_seen_beacon",
    title: "h2.jobTitle a",
    company: '[data-testid="company-name"]',
    location: '[data-testid="text-location"]',
    salary: '[data-testid="attribute_snippet_testid"]',
    detailTitle: '[data-testid="jobsearch-JobInfoHeader-title"], h1',
    detailBody: "#jobDescriptionText"
  };

  let state = {
    selectors: { ...DEFAULT_SELECTORS },
    autoRepair: true,
    lastUrl: "",
    items: [],
    lastDomSummary: null,
    lastAiReason: ""
  };

  let isRunning = false;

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

  function setStatus(msg, ok = null) {
    const el = $("indeedCrawlerStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.style.color = ok === true ? "#047857" : ok === false ? "#b91c1c" : "#475569";
  }

  function loadState() {
    return new Promise((resolve) => {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get([STORAGE_KEY], (res) => {
          if (res && res[STORAGE_KEY]) {
            const saved = res[STORAGE_KEY];
            state = {
              ...state,
              ...saved,
              selectors: { ...DEFAULT_SELECTORS, ...(saved.selectors || {}) },
              items: Array.isArray(saved.items) ? saved.items : []
            };
          }
          syncInputsFromState();
          renderResults();
          resolve(state);
        });
      } else {
        syncInputsFromState();
        renderResults();
        resolve(state);
      }
    });
  }

  function saveState() {
    try {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({
          [STORAGE_KEY]: {
            selectors: state.selectors,
            autoRepair: state.autoRepair,
            lastUrl: state.lastUrl,
            items: (state.items || []).slice(0, 80),
            lastAiReason: state.lastAiReason || ""
          }
        });
      }
    } catch (_) {}
  }

  function syncInputsFromState() {
    const s = state.selectors || DEFAULT_SELECTORS;
    if ($("indeedSelCard")) $("indeedSelCard").value = s.card || "";
    if ($("indeedSelTitle")) $("indeedSelTitle").value = s.title || "";
    if ($("indeedSelCompany")) $("indeedSelCompany").value = s.company || "";
    if ($("indeedSelLocation")) $("indeedSelLocation").value = s.location || "";
    if ($("indeedSelSalary")) $("indeedSelSalary").value = s.salary || "";
    if ($("indeedSelDetailTitle")) $("indeedSelDetailTitle").value = s.detailTitle || "";
    if ($("indeedSelDetailBody")) $("indeedSelDetailBody").value = s.detailBody || "";
    if ($("indeedAutoRepairCheck")) $("indeedAutoRepairCheck").checked = state.autoRepair !== false;
  }

  function syncStateFromInputs() {
    state.selectors = {
      card: ($("indeedSelCard")?.value || "").trim() || DEFAULT_SELECTORS.card,
      title: ($("indeedSelTitle")?.value || "").trim() || DEFAULT_SELECTORS.title,
      company: ($("indeedSelCompany")?.value || "").trim() || DEFAULT_SELECTORS.company,
      location: ($("indeedSelLocation")?.value || "").trim() || DEFAULT_SELECTORS.location,
      salary: ($("indeedSelSalary")?.value || "").trim() || DEFAULT_SELECTORS.salary,
      detailTitle: ($("indeedSelDetailTitle")?.value || "").trim() || DEFAULT_SELECTORS.detailTitle,
      detailBody: ($("indeedSelDetailBody")?.value || "").trim() || DEFAULT_SELECTORS.detailBody
    };
    if ($("indeedAutoRepairCheck")) {
      state.autoRepair = Boolean($("indeedAutoRepairCheck").checked);
    }
    saveState();
  }

  function safeQueryInPage(selectors) {
    const pickText = (root, sel) => {
      if (!root || !sel) return "";
      try {
        const el = root.querySelector(sel);
        return el ? String(el.innerText || el.textContent || "").trim() : "";
      } catch (_) {
        return "";
      }
    };
    const pickEl = (root, sel) => {
      if (!root || !sel) return null;
      try {
        return root.querySelector(sel);
      } catch (_) {
        return null;
      }
    };
    const pickAll = (root, sel) => {
      if (!root || !sel) return [];
      try {
        return Array.from(root.querySelectorAll(sel));
      } catch (_) {
        return [];
      }
    };

    const cards = pickAll(document, selectors.card);
    if (cards.length > 0) {
      const jobs = cards
        .map((card) => {
          const titleEl = pickEl(card, selectors.title);
          const title = titleEl ? String(titleEl.innerText || titleEl.textContent || "").trim() : "";
          const href = titleEl && titleEl.href ? titleEl.href : "";
          return {
            mode: "list",
            title,
            company: pickText(card, selectors.company),
            location: pickText(card, selectors.location),
            salary: pickText(card, selectors.salary),
            url: href || location.href,
            description: ""
          };
        })
        .filter((j) => j.title || j.company);

      if (jobs.length > 0) {
        return { ok: true, mode: "list", items: jobs, domSummary: null };
      }
    }

    // 詳細ペイン／詳細ページ判定
    const detailTitle = pickText(document, selectors.detailTitle);
    const detailBody = pickText(document, selectors.detailBody);
    const detailCompany = pickText(document, selectors.company);
    const detailLocation = pickText(document, selectors.location);
    const detailSalary = pickText(document, selectors.salary);

    if (detailBody && detailTitle) {
      return {
        ok: true,
        mode: "detail",
        items: [
          {
            mode: "detail",
            title: detailTitle,
            company: detailCompany,
            location: detailLocation,
            salary: detailSalary,
            url: location.href,
            description: detailBody.slice(0, 4000)
          }
        ],
        domSummary: null
      };
    }

    // 抽出0件：GenAI自己修復用の軽量DOMサマリを作成
    const bodyText = String(document.body?.innerText || "").trim();
    const lowerText = bodyText.toLowerCase();
    const hasCaptcha =
      lowerText.includes("verify you are human") ||
      lowerText.includes("additional verification required") ||
      lowerText.includes("cloudflare") ||
      Boolean(document.querySelector('iframe[src*="captcha"], iframe[src*="turnstile"], #challenge-form'));

    const testIdMap = new Map();
    document.querySelectorAll("[data-testid]").forEach((el) => {
      const tid = el.getAttribute("data-testid");
      if (!tid) return;
      if (!testIdMap.has(tid)) {
        const sample = String(el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 40);
        testIdMap.set(tid, { testId: tid, tag: el.tagName.toLowerCase(), count: 1, sample });
      } else {
        testIdMap.get(tid).count += 1;
      }
    });

    const headings = Array.from(document.querySelectorAll("h1, h2, h3"))
      .slice(0, 18)
      .map((el) => ({
        tag: el.tagName.toLowerCase(),
        id: el.id || "",
        cls: typeof el.className === "string" ? el.className.split(/\s+/).filter(Boolean).slice(0, 4).join(".") : "",
        testId: el.getAttribute("data-testid") || "",
        hasLink: Boolean(el.querySelector("a")),
        text: String(el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 60)
      }));

    const cardCandidates = [];
    const seenSel = new Set();
    document.querySelectorAll("[data-jk], [class*='job'], [class*='card'], [data-testid*='job']").forEach((el) => {
      if (cardCandidates.length >= 15) return;
      const tag = el.tagName.toLowerCase();
      const cls = typeof el.className === "string" ? el.className.split(/\s+/).filter(Boolean).slice(0, 2).join(".") : "";
      const tid = el.getAttribute("data-testid") || "";
      const sel = tid ? `${tag}[data-testid="${tid}"]` : cls ? `${tag}.${cls}` : el.hasAttribute("data-jk") ? `${tag}[data-jk]` : "";
      if (!sel || seenSel.has(sel)) return;
      seenSel.add(sel);
      let count = 0;
      try {
        count = document.querySelectorAll(sel).length;
      } catch (_) {}
      if (count > 0) {
        cardCandidates.push({ selector: sel, count });
      }
    });

    const idCandidates = Array.from(document.querySelectorAll("[id*='job' i], [id*='description' i], main"))
      .slice(0, 10)
      .map((el) => ({
        tag: el.tagName.toLowerCase(),
        id: el.id || "",
        textLen: String(el.innerText || "").trim().length
      }));

    return {
      ok: false,
      mode: "empty",
      items: [],
      domSummary: {
        url: location.href,
        pageTitle: document.title || "",
        bodyTextLength: bodyText.length,
        hasCaptcha,
        dataTestIds: Array.from(testIdMap.values()).slice(0, 35),
        headings,
        cardCandidates,
        idCandidates
      }
    };
  }

  function extractJsonFromText(raw) {
    const str = String(raw || "").trim();
    const fence = str.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fence ? fence[1].trim() : str;
    const first = candidate.indexOf("{");
    const last = candidate.lastIndexOf("}");
    if (first >= 0 && last > first) {
      return JSON.parse(candidate.slice(first, last + 1));
    }
    return JSON.parse(candidate);
  }

  async function repairSelectorsWithGenAi(domSummary) {
    if (!domSummary) {
      setStatus("⚠️ ページ構造サマリが空のため診断できませんでした。", false);
      return null;
    }
    if (domSummary.hasCaptcha) {
      setStatus("🛡️ 人間確認（CAPTCHA）が表示されているため、画面上で認証を完了してから再実行してね。", false);
      return null;
    }
    if (domSummary.bodyTextLength < 120) {
      setStatus("⏳ ページの読み込みがまだ完了していないようです（文字数が少ないです）。表示後に再実行してね。", false);
      return null;
    }

    const prompt = [
      "Indeedの求人ページからデータ抽出が0件になりました。以下の軽量DOMサマリを解析し、現在の画面構造に合うCSSセレクターをJSONのみで提案してください。",
      "",
      "【現在のセレクター】",
      JSON.stringify(state.selectors, null, 2),
      "",
      "【軽量DOMサマリ】",
      JSON.stringify(domSummary, null, 2),
      "",
      "【出力形式（JSONのみ・余計な説明不要）】",
      "{",
      '  "card": "求人カード要素のCSSセレクター（一覧ページでない場合は現状維持）",',
      '  "title": "カード内の求人タイトルリンク(a)のCSSセレクター",',
      '  "company": "会社名のCSSセレクター",',
      '  "location": "勤務地のCSSセレクター",',
      '  "salary": "給与のCSSセレクター",',
      '  "detailTitle": "詳細ページの求人タイトルCSSセレクター",',
      '  "detailBody": "詳細ページの求人本文CSSセレクター",',
      '  "reason": "変更理由の短い一言"',
      "}"
    ].join("\n");

    const api = window.myhomePanelApi;
    if (!api || typeof api.isAiConfigured !== "function" || !api.isAiConfigured() || typeof api.callAiForIde !== "function") {
      // AI未設定時はチャット欄へ相談用プロンプトを渡せるように案内
      const chatInput = $("chatInput");
      if (chatInput) {
        chatInput.value = prompt;
      }
      setStatus("⚠️ AI設定が未完了のため自動修復できませんでした。チャット欄に診断用プロンプトを入れたよ！", false);
      return null;
    }

    setStatus(`🤖 ${api.getAiProviderLabel ? api.getAiProviderLabel() : "GenAI"} でセレクターを自己修復中...`, null);
    try {
      const reply = await api.callAiForIde(prompt);
      const parsed = extractJsonFromText(reply);
      if (!parsed || typeof parsed !== "object") {
        throw new Error("AIの応答からJSONを抽出できませんでした");
      }
      const nextSel = {
        card: String(parsed.card || state.selectors.card).trim(),
        title: String(parsed.title || state.selectors.title).trim(),
        company: String(parsed.company || state.selectors.company).trim(),
        location: String(parsed.location || state.selectors.location).trim(),
        salary: String(parsed.salary || state.selectors.salary).trim(),
        detailTitle: String(parsed.detailTitle || state.selectors.detailTitle).trim(),
        detailBody: String(parsed.detailBody || state.selectors.detailBody).trim()
      };
      state.selectors = nextSel;
      state.lastAiReason = String(parsed.reason || "GenAIによりセレクターを更新").trim();
      syncInputsFromState();
      saveState();
      setStatus(`✨ セレクターを修復したよ（${state.lastAiReason}）。再抽出します...`, true);
      return nextSel;
    } catch (err) {
      setStatus(`❌ GenAIセレクター診断エラー: ${err.message}`, false);
      return null;
    }
  }

  async function runIndeedExtract({ allowAiRepair = true, forceAiDiagnose = false } = {}) {
    if (isRunning) return;
    if (typeof chrome === "undefined" || !chrome.tabs || !chrome.scripting) {
      setStatus("⚠️ この機能は Chrome 拡張機能として実行している時のみ使えます。", false);
      return;
    }

    syncStateFromInputs();
    isRunning = true;
    setStatus("⏳ 開いているタブから Indeed 求人情報を抽出中...", null);

    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs && tabs[0];
      if (!tab || !tab.id || /^(chrome|edge|about):/i.test(tab.url || "")) {
        setStatus("⚠️ Indeed の求人ページを開いた状態で実行してね。", false);
        return;
      }

      if (!/indeed\./i.test(tab.url || "")) {
        setStatus("⚠️ 現在のタブは Indeed ではありません（Indeed のページで押してね）。", false);
        return;
      }

      const execRes = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: safeQueryInPage,
        args: [state.selectors]
      });

      const payload = execRes && execRes[0] && execRes[0].result;
      if (!payload) {
        setStatus("❌ ページから結果を取得できませんでした。", false);
        return;
      }

      state.lastUrl = tab.url || "";
      state.lastDomSummary = payload.domSummary || null;

      if (payload.ok && Array.isArray(payload.items) && payload.items.length > 0 && !forceAiDiagnose) {
        state.items = payload.items;
        saveState();
        renderResults();
        setStatus(
          `✅ ${payload.items.length}件の求人情報を抽出したよ！（${payload.mode === "list" ? "一覧" : "詳細"}モード）`,
          true
        );
        return;
      }

      // 0件または手動AI診断リクエスト時
      const shouldRepair = forceAiDiagnose || (allowAiRepair && state.autoRepair);
      if (!shouldRepair) {
        state.items = [];
        saveState();
        renderResults();
        setStatus("⚠️ 求人情報を0件しか取得できませんでした。「🤖 AI診断」でセレクターを確認できます。", false);
        return;
      }

      const domSummary = payload.domSummary || (await collectSummaryOnly(tab.id));
      const repaired = await repairSelectorsWithGenAi(domSummary);
      if (!repaired) {
        return;
      }

      // 修復したセレクターで1回だけリトライ
      const retryRes = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: safeQueryInPage,
        args: [state.selectors]
      });
      const retryPayload = retryRes && retryRes[0] && retryRes[0].result;
      if (retryPayload && retryPayload.ok && Array.isArray(retryPayload.items) && retryPayload.items.length > 0) {
        state.items = retryPayload.items;
        saveState();
        renderResults();
        setStatus(`🎉 AI自己修復成功！${retryPayload.items.length}件の求人を抽出したよ！`, true);
      } else {
        state.items = [];
        saveState();
        renderResults();
        setStatus("⚠️ セレクターを更新しましたが抽出0件でした。詳細設定からセレクターを手動調整してね。", false);
      }
    } catch (err) {
      setStatus(`❌ 抽出エラー: ${err.message}`, false);
    } finally {
      isRunning = false;
    }
  }

  async function collectSummaryOnly(tabId) {
    try {
      const res = await chrome.scripting.executeScript({
        target: { tabId },
        func: safeQueryInPage,
        args: [{ card: "__none__", title: "__none__", company: "__none__", location: "__none__", salary: "__none__", detailTitle: "__none__", detailBody: "__none__" }]
      });
      return res && res[0] && res[0].result ? res[0].result.domSummary : null;
    } catch (_) {
      return null;
    }
  }

  async function addItemToJobsBoard(idx) {
    const item = state.items[idx];
    if (!item) return;
    if (!window.myhomeJobsPlugin || typeof window.myhomeJobsPlugin.addJob !== "function") {
      setStatus("⚠️ 仕事管理プラグインが読み込まれていません。", false);
      return;
    }
    const existing = typeof window.myhomeJobsPlugin.getJobs === "function"
      ? window.myhomeJobsPlugin.getJobs()
      : [];
    if (item.url && existing.some((j) => j.url === item.url && j.title === item.title)) {
      setStatus(`ℹ️ 「${(item.title || "").slice(0, 20)}」はすでに仕事リストにあるよ！`, null);
      return;
    }
    const memoParts = [item.company, item.location, item.description ? item.description.slice(0, 120) : ""].filter(Boolean);
    await window.myhomeJobsPlugin.addJob({
      title: item.title || "Indeed求人",
      platform: "Indeed",
      price: item.salary || "",
      url: item.url || "",
      memo: memoParts.join(" / ")
    });
    setStatus(`💼 「${(item.title || "").slice(0, 22)}」を仕事リストに追加したよ！`, true);
  }

  function copyJsonToClipboard() {
    if (!state.items || state.items.length === 0) {
      setStatus("⚠️ コピーする抽出データがありません。", false);
      return;
    }
    const jsonText = JSON.stringify(state.items, null, 2);
    navigator.clipboard.writeText(jsonText).then(
      () => setStatus(`📋 ${state.items.length}件のJSONをクリップボードにコピーしたよ！`, true),
      (err) => setStatus(`❌ コピー失敗: ${err.message}`, false)
    );
  }

  function exportCsv() {
    if (!state.items || state.items.length === 0) {
      setStatus("⚠️ 出力する抽出データがありません。", false);
      return;
    }
    const headers = ["mode", "title", "company", "location", "salary", "url", "description"];
    const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      headers.join(","),
      ...state.items.map((it) => headers.map((h) => cell(it[h])).join(","))
    ];
    const blob = new Blob(["\uFEFF" + rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `indeed_jobs_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setStatus(`📥 ${state.items.length}件のCSVを出力したよ！`, true);
  }

  function renderResults() {
    const listEl = $("indeedCrawlerList");
    if (!listEl) return;
    if (!state.items || state.items.length === 0) {
      listEl.innerHTML = `<div style="font-size:11px; color:#64748b; padding:6px; text-align:center;">まだ抽出結果はありません。Indeed の画面を開いて「🔍 Indeed抽出」を押してね！</div>`;
      return;
    }

    listEl.innerHTML = state.items
      .map((item, idx) => {
        const meta = [item.company, item.location, item.salary].filter(Boolean).join(" ｜ ");
        const desc = item.description ? `<div style="font-size:10.5px; color:#475569; margin-top:3px; white-space:pre-wrap; max-height:60px; overflow:hidden;">${escapeHtml(item.description.slice(0, 180))}...</div>` : "";
        return `
          <div style="border:1px solid #e2e8f0; border-radius:8px; padding:7px 8px; background:#fff;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px;">
              <div style="min-width:0; flex:1;">
                <div style="font-size:11.5px; font-weight:700; color:#0f172a; word-break:break-word;">${escapeHtml(item.title || "(無題)")}</div>
                ${meta ? `<div style="font-size:10.5px; color:#0369a1; margin-top:2px;">${escapeHtml(meta)}</div>` : ""}
              </div>
              <button type="button" class="btn btn-teal btn-xs" data-indeed-add="${idx}" title="下の仕事管理ボードへ追加">💼 追加</button>
            </div>
            ${desc}
            ${item.url ? `<div style="margin-top:4px; font-size:10px;"><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener" style="color:#2563eb; text-decoration:none;">🔗 求人ページを開く</a></div>` : ""}
          </div>
        `;
      })
      .join("");
  }

  function bindEvents() {
    $("indeedExtractBtn")?.addEventListener("click", () => {
      runIndeedExtract({ allowAiRepair: true, forceAiDiagnose: false }).catch(() => {});
    });
    $("indeedAiRepairBtn")?.addEventListener("click", () => {
      runIndeedExtract({ allowAiRepair: true, forceAiDiagnose: true }).catch(() => {});
    });
    $("indeedCopyJsonBtn")?.addEventListener("click", copyJsonToClipboard);
    $("indeedExportCsvBtn")?.addEventListener("click", exportCsv);
    $("indeedResetSelBtn")?.addEventListener("click", () => {
      state.selectors = { ...DEFAULT_SELECTORS };
      state.lastAiReason = "";
      syncInputsFromState();
      saveState();
      setStatus("🔄 Indeedセレクターを初期値に戻したよ！", true);
    });
    $("indeedClearBtn")?.addEventListener("click", () => {
      state.items = [];
      saveState();
      renderResults();
      setStatus("🗑 抽出リストをクリアしたよ。", null);
    });
    $("indeedAutoRepairCheck")?.addEventListener("change", syncStateFromInputs);
    [
      "indeedSelCard",
      "indeedSelTitle",
      "indeedSelCompany",
      "indeedSelLocation",
      "indeedSelSalary",
      "indeedSelDetailTitle",
      "indeedSelDetailBody"
    ].forEach((id) => {
      $(id)?.addEventListener("change", syncStateFromInputs);
    });

    $("indeedCrawlerList")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-indeed-add]");
      if (!btn) return;
      const idx = Number(btn.getAttribute("data-indeed-add"));
      if (!Number.isNaN(idx)) {
        addItemToJobsBoard(idx).catch(() => {});
      }
    });
  }

  window.myhomeIndeedPlugin = {
    extract: () => runIndeedExtract({ allowAiRepair: true, forceAiDiagnose: false }),
    repairSelectors: () => runIndeedExtract({ allowAiRepair: true, forceAiDiagnose: true }),
    getItems: () => state.items.map((it) => ({ ...it })),
    getSelectors: () => ({ ...state.selectors })
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", async () => {
      bindEvents();
      await loadState();
    });
  } else {
    bindEvents();
    loadState();
  }
})();
