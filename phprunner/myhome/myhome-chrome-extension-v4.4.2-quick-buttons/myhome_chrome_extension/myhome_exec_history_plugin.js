/* ==================== 📜 MYHOME 拡張機能 統合実行履歴 ＆ 再実行・QAテストセンター (v4.2.1) ==================== */
(function initMyhomeExecHistoryPlugin() {
  const STORAGE_KEY = "myhome_all_exec_history_v1";
  const TABLE_NAME = "myhome_exec_history";
  const MAX_ITEMS = 300;
  const COLUMNS = [
    "id",
    "category",
    "title",
    "status",
    "qa_pinned",
    "qa_verdict",
    "qa_expected",
    "detail",
    "elapsed_ms",
    "source",
    "payload_json",
    "executed_at"
  ];

  const CATEGORY_META = {
    gas: { icon: "⚡", label: "GAS", color: "#0f766e", bg: "#f0fdfa", border: "#99f6e4" },
    rpa: { icon: "🎬", label: "RPA", color: "#b45309", bg: "#fffbeb", border: "#fde68a" },
    loop: { icon: "🔁", label: "ループRPA", color: "#9a3412", bg: "#fff7ed", border: "#fdba74" },
    console: { icon: "🖥️", label: "コンソール", color: "#1d4ed8", bg: "#eff6ff", border: "#bfdbfe" },
    sql: { icon: "🦆", label: "SQL", color: "#0369a1", bg: "#f0f9ff", border: "#bae6fd" },
    family: { icon: "👨‍👩‍👧‍👦", label: "家族依頼", color: "#7e22ce", bg: "#faf5ff", border: "#e9d5ff" },
    nav: { icon: "🧭", label: "画面移動", color: "#4f46e5", bg: "#eef2ff", border: "#c7d2fe" },
    stuck: { icon: "🚧", label: "つまずき", color: "#dc2626", bg: "#fef2f2", border: "#fecaca" }
  };

  let historyList = [];
  let activeCategory = "all";
  let searchQuery = "";
  let qaRunning = false;
  let qaStopRequested = false;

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
    const el = $("execHistoryStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.className = "status-bar " + (isOk === true ? "ok" : isOk === false ? "err" : "");
  }

  function saveStorage() {
    try {
      const sliced = historyList.slice(-MAX_ITEMS);
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ [STORAGE_KEY]: sliced });
      } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sliced));
      }
    } catch (_) {}
  }

  function syncDuckDbTable() {
    if (typeof state === "undefined") return;
    if (!state.csvTables || typeof state.csvTables !== "object") {
      state.csvTables = {};
    }
    const rows = [...historyList].reverse().map((item) => ({
      id: item.id,
      category: item.category,
      title: item.title,
      status: item.status,
      qa_pinned: item.qaPinned ? "true" : "false",
      qa_verdict: item.qaLastVerdict || "",
      qa_expected: item.qaExpected || "",
      detail: item.detail,
      elapsed_ms: item.elapsedMs,
      source: item.source,
      payload_json: JSON.stringify(item.payload || {}),
      executed_at: item.executedAt
    }));
    state.csvTables[TABLE_NAME] = {
      name: TABLE_NAME,
      columns: [...COLUMNS],
      rows,
      source: "myhome_exec_history"
    };
    if (window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.saveTables === "function") {
      window.myhomeCsvPlugin.saveTables();
    }
    if (typeof refreshLocalTableChips === "function") {
      refreshLocalTableChips();
    }
  }

  function loadStorage() {
    try {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get([STORAGE_KEY], (res) => {
          const arr = res && Array.isArray(res[STORAGE_KEY]) ? res[STORAGE_KEY] : [];
          historyList = arr;
          syncDuckDbTable();
          renderList();
        });
      } else {
        const raw = localStorage.getItem(STORAGE_KEY);
        historyList = raw ? JSON.parse(raw) : [];
        syncDuckDbTable();
        renderList();
      }
    } catch (_) {
      historyList = [];
      renderList();
    }
  }

  function record({ category = "console", title = "", detail = "", payload = {}, status = "ok", elapsedMs = 0, source = "" } = {}) {
    const cleanCat = CATEGORY_META[category] ? category : "console";
    const entry = {
      id: `exec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      category: cleanCat,
      title: String(title || cleanCat).trim().slice(0, 140),
      detail: String(detail || "").trim().slice(0, 600),
      payload: payload && typeof payload === "object" ? payload : {},
      status: String(status || "ok"),
      elapsedMs: Number(elapsedMs) || 0,
      source: String(source || cleanCat),
      qaPinned: false,
      qaExpected: "",
      qaLastVerdict: "",
      qaLastCheckedAt: "",
      qaLastMs: 0,
      executedAt: new Date().toISOString()
    };
    historyList.push(entry);
    if (historyList.length > MAX_ITEMS) {
      // QAピン留めされたテストケースは上限圧縮時にも優先的に残す
      const pinned = historyList.filter((x) => x.qaPinned);
      const unpinned = historyList.filter((x) => !x.qaPinned);
      const keepUnpinned = Math.max(0, MAX_ITEMS - pinned.length);
      historyList = [...pinned, ...unpinned.slice(-keepUnpinned)];
    }
    saveStorage();
    syncDuckDbTable();
    renderList();
    return entry;
  }

  async function rerunEntry(entry, opts = {}) {
    if (!entry) return { ok: false, message: "対象が見つかりません", elapsedMs: 0 };
    const cat = entry.category;
    const p = entry.payload || {};
    const t0 = Date.now();
    if (!opts.silent) {
      setStatus(`⏳ 再実行中: ${entry.title}...`, null);
    }

    try {
      let res = null;
      if (cat === "gas") {
        if (!window.myhomeGasApi || typeof window.myhomeGasApi.runFunctionDirect !== "function") {
          throw new Error("GAS APIプラグインが利用できません。");
        }
        res = await window.myhomeGasApi.runFunctionDirect({
          scriptId: p.scriptId,
          functionName: p.functionName,
          parameters: Array.isArray(p.parameters) ? p.parameters : [],
          devMode: p.devMode !== undefined ? Boolean(p.devMode) : true
        });
        if (!opts.silent) setStatus(`✅ GAS「${p.functionName}」を再実行したよ！`, true);
      } else if (cat === "rpa") {
        if (!window.myhomeRpaApi || typeof window.myhomeRpaApi.loadStepsAndRun !== "function") {
          throw new Error("RPA APIが利用できません。");
        }
        const practiceOnly = opts.practiceOnly !== undefined ? Boolean(opts.practiceOnly) : Boolean(p.practiceMode);
        if (!opts.noTabSwitch && window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
          window.myhomePanelApi.switchTab("rpa");
        }
        res = await window.myhomeRpaApi.loadStepsAndRun(p.steps || [], p.recipeName || entry.title, practiceOnly);
        if (res && res.ok === false) {
          throw new Error(res.message || "RPA実行が途中で停止しました");
        }
        if (!opts.silent) setStatus(`✅ RPA「${entry.title}」を${practiceOnly ? "練習モードで" : ""}再実行したよ！`, true);
      } else if (cat === "loop") {
        if (!window.myhomeRpaTableMapLoopPlugin || typeof window.myhomeRpaTableMapLoopPlugin.runTableLoopWithConfig !== "function") {
          throw new Error("テーブルループRPAプラグインが利用できません。");
        }
        const practiceOnly = opts.practiceOnly !== undefined ? Boolean(opts.practiceOnly) : Boolean(p.practiceOnly);
        if (!opts.noTabSwitch && window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
          window.myhomePanelApi.switchTab("rpa");
        }
        res = await window.myhomeRpaTableMapLoopPlugin.runTableLoopWithConfig({
          tableName: p.tableName,
          startRow: p.startRow,
          maxRows: p.maxRows,
          waitMs: p.waitMs,
          practiceOnly
        });
        if (!opts.silent) setStatus(`✅ テーブルループ「${p.tableName}」を${practiceOnly ? "練習モードで" : ""}再実行したよ！`, true);
      } else if (cat === "console") {
        if (!window.myhomeConsolePlugin || typeof window.myhomeConsolePlugin.runConsoleCommand !== "function") {
          throw new Error("コンソールプラグインが利用できません。");
        }
        if (!opts.noTabSwitch && window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
          window.myhomePanelApi.switchTab("console");
        }
        const inputEl = $("consoleCmdInput");
        if (inputEl && p.command) inputEl.value = p.command;
        res = await window.myhomeConsolePlugin.runConsoleCommand(p.command || "");
        if (!opts.silent) setStatus(`✅ コンソールコマンドを再実行したよ！`, true);
      } else if (cat === "sql") {
        if (!window.myhomePanelApi || typeof window.myhomePanelApi.runSqlQueryText !== "function") {
          throw new Error("SQL実行APIが利用できません。");
        }
        if (!opts.noTabSwitch && window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
          window.myhomePanelApi.switchTab("sql");
        }
        res = await window.myhomePanelApi.runSqlQueryText(p.sqlText || "");
        if (!opts.silent) setStatus(`✅ SQLクエリを再実行したよ！`, true);
      } else if (cat === "family") {
        if (!window.myhomeFamilyPlugin || typeof window.myhomeFamilyPlugin.delegateToFamily !== "function") {
          throw new Error("家族プラグインが利用できません。");
        }
        res = await window.myhomeFamilyPlugin.delegateToFamily({
          family_id: p.familyId,
          task_title: p.taskTitle,
          task_detail: p.taskDetail,
          handoff_prompt: p.handoffPrompt || p.taskDetail
        });
        if (res && res.ok === false) {
          throw new Error(res.error || res.message || "家族依頼に失敗しました");
        }
        if (!opts.silent) setStatus(`✅ 「${p.familyName || p.familyId}」へ再依頼したよ！`, true);
      }
      return { ok: true, result: res, elapsedMs: Date.now() - t0 };
    } catch (err) {
      if (!opts.silent) setStatus(`❌ 再実行エラー: ${err.message}`, false);
      return { ok: false, error: err.message, elapsedMs: Date.now() - t0 };
    }
  }

  async function runAllQaTests() {
    if (qaRunning) return;
    const qaItems = historyList.filter((x) => x.qaPinned);
    if (qaItems.length === 0) {
      setStatus("⚠️ まず履歴の「📌 QA登録」を押してテストケースを1件以上登録してね！", false);
      return;
    }

    const safePractice = Boolean($("qaSafePracticeChk")?.checked);
    qaRunning = true;
    qaStopRequested = false;
    const runBtn = $("qaRunAllBtn");
    const stopBtn = $("qaStopBtn");
    if (runBtn) runBtn.disabled = true;
    if (stopBtn) stopBtn.disabled = false;

    let passCount = 0;
    let failCount = 0;
    let doneCount = 0;

    try {
      for (let i = 0; i < qaItems.length; i++) {
        if (qaStopRequested) {
          setStatus(`⏹ QA一括テストを ${i}/${qaItems.length} 件目で停止したよ（✅ ${passCount} / ❌ ${failCount}）`, false);
          break;
        }
        const item = qaItems[i];
        setStatus(`🧪 QAテスト実行中 (${i + 1}/${qaItems.length}): ${item.title}...`, null);

        const opts = { silent: true, noTabSwitch: true };
        if (safePractice && (item.category === "rpa" || item.category === "loop")) {
          opts.practiceOnly = true;
        }
        const res = await rerunEntry(item, opts);
        let ok = Boolean(res && res.ok);
        if (ok && item.qaExpected && res && res.result !== undefined) {
          const resStr = typeof res.result === "string" ? res.result : JSON.stringify(res.result || "");
          if (resStr && !resStr.toLowerCase().includes(item.qaExpected.toLowerCase())) {
            ok = false;
            res.error = `期待文字列「${item.qaExpected}」が結果に含まれませんでした`;
          }
        }

        item.qaLastVerdict = ok ? "pass" : "fail";
        item.qaLastCheckedAt = new Date().toISOString();
        item.qaLastMs = res ? res.elapsedMs : 0;
        if (ok) passCount++;
        else failCount++;
        doneCount++;

        saveStorage();
        syncDuckDbTable();
        renderList();
      }

      if (!qaStopRequested) {
        setStatus(`🎉 QA一括テスト完了！ ${doneCount}件中 ✅ PASS: ${passCount}件 / ❌ FAIL: ${failCount}件`, failCount === 0);
      }
    } finally {
      qaRunning = false;
      if (runBtn) runBtn.disabled = false;
      if (stopBtn) stopBtn.disabled = true;
    }
  }

  async function exportQaReportMarkdown() {
    const qaItems = historyList.filter((x) => x.qaPinned);
    const target = qaItems.length > 0 ? qaItems : historyList.slice(-20);
    if (target.length === 0) {
      setStatus("⚠️ レポートに出力する履歴・QAケースがまだありません。", false);
      return;
    }
    const passCount = target.filter((x) => x.qaLastVerdict === "pass").length;
    const failCount = target.filter((x) => x.qaLastVerdict === "fail").length;
    const untestedCount = target.length - passCount - failCount;
    const nowStr = new Date().toLocaleString("ja-JP");

    const lines = [
      "# 🧪 MYHOME 拡張機能 QAテスト＆ガバナンス証跡レポート",
      "",
      `- 出力日時: ${nowStr}`,
      `- 対象件数: ${target.length}件（${qaItems.length > 0 ? "QA登録済みスイート" : "直近実行履歴"}）`,
      `- 判定サマリー: ✅ PASS ${passCount}件 / ❌ FAIL ${failCount}件 / ⏳ 未検証 ${untestedCount}件`,
      "",
      "| # | カテゴリ | テスト項目 | QA判定 | 所要時間 | 最終検証日時 | 期待結果・メモ |",
      "|---|---|---|---|---|---|---|"
    ];

    target.forEach((item, idx) => {
      const meta = CATEGORY_META[item.category] || CATEGORY_META.console;
      const verdict = item.qaLastVerdict === "pass"
        ? "✅ PASS"
        : item.qaLastVerdict === "fail"
          ? "❌ FAIL"
          : (item.status === "ok" ? "⚪ 未再検証(初回成功)" : "⚠️ 未再検証");
      const ms = item.qaLastMs || item.elapsedMs || 0;
      const checkedAt = item.qaLastCheckedAt ? formatTime(item.qaLastCheckedAt) : formatTime(item.executedAt);
      const safeTitle = String(item.title || "").replace(/\|/g, "｜").replace(/\n/g, " ");
      const safeExp = String(item.qaExpected || "-").replace(/\|/g, "｜").replace(/\n/g, " ");
      lines.push(`| ${idx + 1} | ${meta.icon} ${meta.label} | ${safeTitle} | ${verdict} | ${ms}ms | ${checkedAt} | ${safeExp} |`);
    });

    const md = lines.join("\n");
    try {
      await navigator.clipboard.writeText(md);
    } catch (_) {}

    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `myhome-qa-evidence-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(`📋 QA証跡レポート（${target.length}件）をクリップボードにコピー＆Markdown保存したよ！`, true);
  }

  async function syncToSupabase() {
    const useSb = typeof state !== "undefined" && state.config && Boolean(state.config.useSupabase);
    const sbUrl = typeof state !== "undefined" && state.config ? String(state.config.sbUrl || "").trim().replace(/\/+$/, "") : "";
    const sbKey = typeof state !== "undefined" && state.config ? String(state.config.sbKey || "").trim() : "";
    if (!useSb || !sbUrl || !sbKey) {
      setStatus("⚠️ 「⚙️ 設定」タブで「⚡ Supabase を使う」をONにしてURLとKeyを設定してね！", false);
      return;
    }
    const recent = historyList.slice(-30);
    if (recent.length === 0) {
      setStatus("⚠️ 同期する実行履歴がまだないよ！", false);
      return;
    }
    setStatus(`⏳ 直近 ${recent.length}件の履歴（QA証跡含む）を Supabase (rpa_logs) へ保存中...`, null);
    try {
      const payload = recent.map((item) => ({
        log_type: `exec_${item.category}_${item.qaLastVerdict || item.status}`,
        message: `[${item.category.toUpperCase()}${item.qaPinned ? " / QA" : ""}] ${item.title}`,
        details: {
          id: item.id,
          category: item.category,
          status: item.status,
          qaPinned: Boolean(item.qaPinned),
          qaExpected: item.qaExpected || "",
          qaLastVerdict: item.qaLastVerdict || "",
          qaLastCheckedAt: item.qaLastCheckedAt || "",
          qaLastMs: item.qaLastMs || 0,
          detail: item.detail,
          elapsedMs: item.elapsedMs,
          source: item.source,
          payload: item.payload,
          executedAt: item.executedAt
        }
      }));
      const resp = await fetch(`${sbUrl}/rest/v1/rpa_logs`, {
        method: "POST",
        headers: {
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal"
        },
        body: JSON.stringify(payload)
      });
      if (!resp.ok) {
        const txt = await resp.text().catch(() => "");
        throw new Error(`HTTP ${resp.status} ${txt.slice(0, 140)}`);
      }
      setStatus(`✅ 直近 ${recent.length}件の履歴＆QA証跡を Supabase (rpa_logs) へ保存したよ！`, true);
    } catch (err) {
      setStatus(`❌ Supabase保存エラー: ${err.message}`, false);
    }
  }

  function maskSecrets(raw) {
    let s = String(raw || "");
    s = s.replace(/AIza[0-9A-Za-z_-]{20,}/g, "AIza***MASKED***");
    s = s.replace(/sk-[0-9A-Za-z_-]{16,}/g, "sk-***MASKED***");
    s = s.replace(/gh[pousr]_[0-9A-Za-z_]{16,}/g, "gh_***MASKED***");
    s = s.replace(/eyJ[0-9A-Za-z_-]{15,}\.[0-9A-Za-z_-]{10,}\.[0-9A-Za-z_-]{10,}/g, "jwt.***MASKED***");
    s = s.replace(/(Bearer\s+)[0-9A-Za-z._-]{12,}/gi, "$1***MASKED***");
    s = s.replace(/([?&](?:key|token|apikey|secret|password|auth)=)[^&\s"']+/gi, "$1***MASKED***");
    return s;
  }

  function buildConsultMarkdown() {
    const total = historyList.length;
    const stuckItems = historyList.filter((x) => x.category === "stuck" || x.status === "error" || x.status === "stopped");
    const navItems = historyList.filter((x) => x.category === "nav");

    const tabCounts = {};
    const routeCounts = {};
    navItems.forEach((n) => {
      const p = n.payload || {};
      if (p.toTab) tabCounts[p.toTab] = (tabCounts[p.toTab] || 0) + 1;
      if (p.fromTab && p.toTab && p.fromTab !== p.toTab) {
        const route = `${p.fromTab} -> ${p.toTab}`;
        routeCounts[route] = (routeCounts[route] || 0) + 1;
      }
    });

    const topTabs = Object.entries(tabCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const topRoutes = Object.entries(routeCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const recentStuck = stuckItems.slice(-12).reverse();

    const lines = [];
    lines.push("## 🧩 MYHOME 拡張機能 使い心地・作業ログ相談シート");
    lines.push(`- 記録日時: ${new Date().toLocaleString("ja-JP")}`);
    lines.push(`- 総アクション数: ${total}件（画面移動 ${navItems.length}件 / つまずき・エラー ${stuckItems.length}件）`);
    lines.push("");
    lines.push("### 🧭 よく使ったタブ TOP6");
    if (topTabs.length) {
      topTabs.forEach(([tab, cnt]) => lines.push(`- \`${tab}\`: ${cnt}回`));
    } else {
      lines.push("- （まだタブ遷移ログがありません）");
    }
    lines.push("");
    lines.push("### 🔁 よく行き来している動線 TOP6");
    if (topRoutes.length) {
      topRoutes.forEach(([r, cnt]) => lines.push(`- ${r}: ${cnt}回`));
    } else {
      lines.push("- （まだ往復ログがありません）");
    }
    lines.push("");
    lines.push("### 🚧 つまずき・エラー・中断（直近12件）");
    if (recentStuck.length) {
      recentStuck.forEach((s) => {
        const tab = (s.payload && (s.payload.activeTab || s.payload.toTab)) || s.source || "-";
        lines.push(`- [${formatTime(s.executedAt)}] (タブ: \`${tab}\`) **${maskSecrets(s.title)}**`);
        if (s.detail) lines.push(`  - 詳細: ${maskSecrets(s.detail).replace(/\n+/g, " ")}`);
      });
    } else {
      lines.push("- なし（順調に稼働中✨）");
    }
    lines.push("");
    lines.push("### 💡 MYHOMEチャットでの相談テーマ案");
    lines.push("1. このタブ往復を減らすためにワンクリック導線を置ける場所は？");
    lines.push("2. よく起きているつまずき・エラーを先回りガードする改善案は？");
    lines.push("3. この繰り返し作業を GSS ＋ GAS / RPA で自動化できそうなポイントは？");
    return lines.join("\n");
  }

  async function copyConsultLog() {
    const md = buildConsultMarkdown();
    try {
      await navigator.clipboard.writeText(md);
      setStatus("📤 相談用ログ（秘密情報マスク済）をクリップボードにコピーしたよ！そのままMYHOMEチャットに貼ってね💬", true);
    } catch (_) {
      const blob = new Blob([md], { type: "text/markdown" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `myhome-consult-log-${new Date().toISOString().slice(0, 10)}.md`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus("📥 相談用ログをMarkdownファイルとして保存したよ！", true);
    }
  }

  function exportJson() {
    const data = JSON.stringify(historyList, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `myhome-exec-history-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(`📥 ${historyList.length}件の実行履歴をJSONダウンロードしたよ！`, true);
  }

  function formatTime(iso) {
    try {
      return new Date(iso).toLocaleString("ja-JP", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    } catch (_) {
      return String(iso || "");
    }
  }

  function renderQaSummary() {
    const badge = $("qaSummaryBadge");
    if (!badge) return;
    const qaItems = historyList.filter((x) => x.qaPinned);
    const passCount = qaItems.filter((x) => x.qaLastVerdict === "pass").length;
    const failCount = qaItems.filter((x) => x.qaLastVerdict === "fail").length;
    const untested = qaItems.length - passCount - failCount;
    badge.textContent = `登録 ${qaItems.length}件 | ✅ ${passCount} | ❌ ${failCount} | ⏳ ${untested}`;
  }

  function renderFilterChips() {
    const wrap = $("execHistoryFilterChips");
    if (!wrap) return;
    const counts = { all: historyList.length, qa: historyList.filter((x) => x.qaPinned).length };
    historyList.forEach((item) => {
      counts[item.category] = (counts[item.category] || 0) + 1;
    });
    const defs = [
      { id: "all", label: `すべて (${counts.all || 0})` },
      { id: "qa", label: `🧪 QAケース (${counts.qa || 0})` },
      ...Object.entries(CATEGORY_META).map(([id, m]) => ({
        id,
        label: `${m.icon} ${m.label} (${counts[id] || 0})`
      }))
    ];
    wrap.innerHTML = "";
    defs.forEach((d) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isSel = activeCategory === d.id;
      btn.className = `btn btn-xs ${isSel ? "btn-primary" : "btn-sub"}`;
      btn.style.fontSize = "10.5px";
      btn.style.padding = "2px 7px";
      btn.textContent = d.label;
      btn.addEventListener("click", () => {
        activeCategory = d.id;
        renderFilterChips();
        renderList();
      });
      wrap.appendChild(btn);
    });
  }

  function renderList() {
    const badge = $("execHistoryCountBadge");
    if (badge) badge.textContent = `${historyList.length}件記録`;
    renderQaSummary();
    renderFilterChips();

    const listEl = $("execHistoryList");
    if (!listEl) return;

    const q = searchQuery.toLowerCase();
    const filtered = [...historyList].reverse().filter((item) => {
      if (activeCategory === "qa") {
        if (!item.qaPinned) return false;
      } else if (activeCategory !== "all" && item.category !== activeCategory) {
        return false;
      }
      if (q) {
        const hay = `${item.title} ${item.detail} ${item.qaExpected || ""} ${item.category} ${JSON.stringify(item.payload || {})}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `<div style="font-size:11.5px; color:#64748b; padding:14px; text-align:center; background:#f8fafc; border-radius:8px; border:1px dashed #cbd5e1;">
        ${activeCategory === "qa"
          ? "まだ QAケース に登録された履歴がないよ。履歴カードの「📌 QA登録」を押すと、ここに回帰テストケースとして固定されるよ！🧪"
          : "まだ該当する実行履歴がないよ。GAS・RPA・コンソール・SQL・家族依頼を動かすと自動でここに貯まって、ワンクリックで再実行できるようになるよ！✨"}
      </div>`;
      return;
    }

    listEl.innerHTML = "";
    filtered.slice(0, 120).forEach((item) => {
      const meta = CATEGORY_META[item.category] || CATEGORY_META.console;
      const isOk = item.status === "ok";
      const isStopped = item.status === "stopped";
      const statusBadge = isOk
        ? `<span style="font-size:9.5px; background:#dcfce7; color:#15803d; padding:1px 6px; border-radius:999px; font-weight:700;">✅ 成功</span>`
        : isStopped
          ? `<span style="font-size:9.5px; background:#fef3c7; color:#b45309; padding:1px 6px; border-radius:999px; font-weight:700;">⏹ 中断</span>`
          : `<span style="font-size:9.5px; background:#fee2e2; color:#b91c1c; padding:1px 6px; border-radius:999px; font-weight:700;">❌ エラー</span>`;

      const qaBadge = item.qaPinned
        ? (item.qaLastVerdict === "pass"
          ? `<span style="font-size:9.5px; background:#0f766e; color:#fff; padding:1px 6px; border-radius:999px; font-weight:700;">🧪 QA PASS</span>`
          : item.qaLastVerdict === "fail"
            ? `<span style="font-size:9.5px; background:#dc2626; color:#fff; padding:1px 6px; border-radius:999px; font-weight:700;">🧪 QA FAIL</span>`
            : `<span style="font-size:9.5px; background:#e2e8f0; color:#334155; padding:1px 6px; border-radius:999px; font-weight:700;">📌 QA登録済</span>`)
        : "";

      const row = document.createElement("div");
      row.style.cssText = `background:${item.qaPinned ? "#f0fdfa" : "#fff"}; border:1px solid ${item.qaPinned ? "#5eead4" : meta.border}; border-left:4px solid ${meta.color}; border-radius:8px; padding:8px 9px; display:flex; flex-direction:column; gap:5px;`;

      const top = document.createElement("div");
      top.style.cssText = "display:flex; justify-content:space-between; align-items:flex-start; gap:6px;";
      top.innerHTML = `
        <div style="min-width:0; flex:1;">
          <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap; margin-bottom:2px;">
            <span style="font-size:10px; font-weight:700; background:${meta.bg}; color:${meta.color}; border:1px solid ${meta.border}; padding:1px 6px; border-radius:999px;">${meta.icon} ${meta.label}</span>
            ${statusBadge}
            ${qaBadge}
            <span style="font-size:10px; color:#64748b;">${escHtml(formatTime(item.executedAt))}${item.elapsedMs ? ` · ${item.elapsedMs}ms` : ""}</span>
          </div>
          <div style="font-size:12px; font-weight:700; color:#1e293b; word-break:break-all;">${escHtml(item.title)}</div>
          ${item.detail ? `<div style="font-size:10.5px; color:#475569; margin-top:2px; white-space:pre-wrap; word-break:break-all; max-height:48px; overflow:hidden;">${escHtml(item.detail)}</div>` : ""}
          ${item.qaExpected ? `<div style="font-size:10px; color:#0f766e; margin-top:2px;">🎯 期待結果キーワード: <code>${escHtml(item.qaExpected)}</code></div>` : ""}
        </div>
      `;

      const actions = document.createElement("div");
      actions.style.cssText = "display:flex; gap:5px; flex-wrap:wrap; align-items:center;";

      const rerunBtn = document.createElement("button");
      rerunBtn.type = "button";
      rerunBtn.className = "btn btn-teal btn-xs";
      rerunBtn.textContent = "▶ 再実行";
      rerunBtn.addEventListener("click", async () => {
        const res = await rerunEntry(item);
        if (item.qaPinned && res) {
          item.qaLastVerdict = res.ok ? "pass" : "fail";
          item.qaLastCheckedAt = new Date().toISOString();
          item.qaLastMs = res.elapsedMs || 0;
          saveStorage();
          syncDuckDbTable();
          renderList();
        }
      });
      actions.appendChild(rerunBtn);

      if (item.category === "rpa" || item.category === "loop") {
        const pracBtn = document.createElement("button");
        pracBtn.type = "button";
        pracBtn.className = "btn btn-sub btn-xs";
        pracBtn.textContent = "🧪 練習再実行";
        pracBtn.addEventListener("click", () => rerunEntry(item, { practiceOnly: true }));
        actions.appendChild(pracBtn);
      }

      const qaPinBtn = document.createElement("button");
      qaPinBtn.type = "button";
      qaPinBtn.className = `btn btn-xs ${item.qaPinned ? "btn-primary" : "btn-sub"}`;
      qaPinBtn.textContent = item.qaPinned ? "📌 QA解除" : "📌 QA登録";
      qaPinBtn.title = "QAテストケースとして固定する（一括テスト＆証跡対象）";
      qaPinBtn.addEventListener("click", () => {
        item.qaPinned = !item.qaPinned;
        saveStorage();
        syncDuckDbTable();
        renderList();
        setStatus(item.qaPinned ? `🧪 「${item.title}」をQAテストケースに登録したよ！` : `📌 「${item.title}」のQA登録を解除したよ`, true);
      });
      actions.appendChild(qaPinBtn);

      if (item.qaPinned) {
        const expBtn = document.createElement("button");
        expBtn.type = "button";
        expBtn.className = "btn btn-sub btn-xs";
        expBtn.textContent = "🎯 期待値";
        expBtn.title = "結果に含まれるべき期待キーワードを設定（任意）";
        expBtn.addEventListener("click", () => {
          const val = window.prompt("QA成功とみなす期待キーワード（空欄ならエラー無しでPASS）:", item.qaExpected || "");
          if (val === null) return;
          item.qaExpected = String(val).trim();
          saveStorage();
          syncDuckDbTable();
          renderList();
        });
        actions.appendChild(expBtn);
      }

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn btn-sub btn-xs";
      copyBtn.textContent = "📋 条件";
      copyBtn.title = "実行条件をクリップボードにコピー";
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(JSON.stringify({ category: item.category, title: item.title, payload: item.payload }, null, 2));
          setStatus("📋 実行条件をコピーしたよ！", true);
        } catch (e) {
          setStatus(`❌ コピー失敗: ${e.message}`, false);
        }
      });
      actions.appendChild(copyBtn);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-sub btn-xs";
      delBtn.textContent = "🗑️";
      delBtn.style.marginLeft = "auto";
      delBtn.title = "この履歴を削除";
      delBtn.addEventListener("click", () => {
        historyList = historyList.filter((x) => x.id !== item.id);
        saveStorage();
        syncDuckDbTable();
        renderList();
      });
      actions.appendChild(delBtn);

      row.appendChild(top);
      row.appendChild(actions);
      listEl.appendChild(row);
    });
  }

  function bindEvents() {
    $("execHistorySearchInput")?.addEventListener("input", (e) => {
      searchQuery = String(e.target.value || "").trim();
      renderList();
    });

    $("execHistoryOpenTableBtn")?.addEventListener("click", () => {
      if (window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
        window.myhomePanelApi.switchTab("sql");
      }
      const sqlInput = $("sqlInput");
      if (sqlInput) {
        sqlInput.value = `SELECT category, qa_pinned, qa_verdict, status, title, elapsed_ms, executed_at FROM ${TABLE_NAME} ORDER BY executed_at DESC LIMIT 50;`;
      }
    });

    $("execHistorySyncSbBtn")?.addEventListener("click", () => {
      syncToSupabase().catch(() => {});
    });

    $("execHistoryExportBtn")?.addEventListener("click", exportJson);

    $("execHistoryClearBtn")?.addEventListener("click", () => {
      if (!window.confirm("QA登録済み以外の実行履歴をクリアする？（QAケースは保護されます）")) return;
      historyList = historyList.filter((x) => x.qaPinned);
      saveStorage();
      syncDuckDbTable();
      renderList();
      setStatus("🗑️ 通常履歴をクリアしたよ（📌 QA登録済みケースは保護したよ！）", true);
    });

    $("qaRunAllBtn")?.addEventListener("click", () => {
      runAllQaTests().catch(() => {});
    });
    $("qaStopBtn")?.addEventListener("click", () => {
      qaStopRequested = true;
      setStatus("⏹ QAテストの停止をリクエストしたよ...", false);
    });
    $("qaExportReportBtn")?.addEventListener("click", () => {
      exportQaReportMarkdown().catch(() => {});
    });

    // RPA完了イベントの自動記録
    window.addEventListener("myhome:rpa-done", (ev) => {
      const d = (ev && ev.detail) || {};
      if (d.fromLoop) return;
      if (qaRunning) return; // QA一括実行中の再記録重複を防止
      record({
        category: "rpa",
        title: `${d.recipeName || "RPAステップ実行"} (${d.totalSteps || 0}ステップ)`,
        detail: d.message || (d.ok ? `全${d.completedSteps || 0}ステップ完了` : `ステップ #${d.failedStep || "?"} で停止`),
        payload: {
          recipeName: d.recipeName || "",
          practiceMode: Boolean(d.practiceMode),
          boundRowLabel: d.boundRowLabel || "",
          steps: Array.isArray(d.steps) ? d.steps : []
        },
        status: d.stopped ? "stopped" : d.ok ? "ok" : "error",
        source: "rpa_mermaid"
      });
    });

    $("execHistoryConsultExportBtn")?.addEventListener("click", () => {
      copyConsultLog().catch(() => {});
    });

    $("execHistoryStuckNoteBtn")?.addEventListener("click", () => {
      const activeBtn = document.querySelector(".tab-btn.active");
      const curTab = (activeBtn && activeBtn.dataset && activeBtn.dataset.tab) || "unknown";
      const note = window.prompt("いま迷ったこと・使いにくい点・起きてほしい改善をメモしてね:", "");
      if (!note || !note.trim()) return;
      record({
        category: "stuck",
        title: `手動メモ (${curTab}タブ): ${note.trim().slice(0, 60)}`,
        detail: note.trim(),
        payload: { activeTab: curTab, manual: true },
        status: "error",
        source: "user_note"
      });
      setStatus("🚧 つまずきメモを記録したよ！相談用ログにも自動で入るよ✨", true);
    });

    $("execHistorySqlPresetBtn")?.addEventListener("click", () => {
      if (window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
        window.myhomePanelApi.switchTab("sql");
      }
      const sqlInput = $("sqlInput");
      if (sqlInput) {
        sqlInput.value = `-- 🦆 つまずき・画面遷移の分析プリセット\nSELECT category, status, title, COUNT(*) AS cnt, MAX(executed_at) AS last_seen\nFROM ${TABLE_NAME}\nWHERE category IN ('stuck', 'nav') OR status IN ('error', 'stopped')\nGROUP BY category, status, title\nORDER BY cnt DESC, last_seen DESC\nLIMIT 30;`;
      }
    });

    // タブ遷移の自動記録
    let lastNavSig = "";
    let lastNavAt = 0;
    window.addEventListener("myhome:tab-switched", (ev) => {
      const d = (ev && ev.detail) || {};
      const fromTab = d.fromTab || "";
      const toTab = d.toTab || "";
      if (!toTab || fromTab === toTab) return;
      const sig = `${fromTab}->${toTab}`;
      const now = Date.now();
      if (sig === lastNavSig && now - lastNavAt < 1200) return;
      lastNavSig = sig;
      lastNavAt = now;
      record({
        category: "nav",
        title: `タブ移動: ${fromTab || "start"} -> ${toTab}`,
        detail: `${fromTab || "start"} から ${toTab} タブへ移動`,
        payload: { fromTab, toTab },
        status: "ok",
        source: "tab_nav"
      });
    });

    // 画面内エラー・つまずきの自動検知（status-bar.err / JSエラー）
    let lastStuckMsg = "";
    let lastStuckAt = 0;
    function recordStuckAuto(msg, source) {
      const clean = maskSecrets(String(msg || "").trim()).slice(0, 260);
      if (!clean) return;
      const now = Date.now();
      if (clean === lastStuckMsg && now - lastStuckAt < 3500) return;
      lastStuckMsg = clean;
      lastStuckAt = now;
      const activeBtn = document.querySelector(".tab-btn.active");
      const curTab = (activeBtn && activeBtn.dataset && activeBtn.dataset.tab) || "unknown";
      record({
        category: "stuck",
        title: `つまずき検知 (${curTab}): ${clean.slice(0, 65)}`,
        detail: clean,
        payload: { activeTab: curTab },
        status: "error",
        source: source || "auto_guard"
      });
    }

    try {
      const obs = new MutationObserver((mutations) => {
        for (const m of mutations) {
          const el = m.target;
          if (!el || !el.classList) continue;
          if (el.id === "execHistoryStatus") continue;
          if (el.classList.contains("status-bar") && el.classList.contains("err")) {
            const txt = (el.textContent || "").trim();
            if (txt) recordStuckAuto(txt, "status_bar_err");
          }
        }
      });
      document.querySelectorAll(".status-bar").forEach((el) => {
        obs.observe(el, { attributes: true, attributeFilter: ["class"], childList: true, characterData: true, subtree: true });
      });
    } catch (_) {}

    window.addEventListener("error", (ev) => {
      if (ev && ev.message) recordStuckAuto(ev.message, "window_error");
    });

    document.querySelectorAll(".open-exec-history-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (window.myhomePanelApi && typeof window.myhomePanelApi.switchTab === "function") {
          window.myhomePanelApi.switchTab("history");
        }
      });
    });
  }

  window.myhomeExecHistoryPlugin = {
    TABLE_NAME,
    record,
    rerunEntry,
    runAllQaTests,
    exportQaReportMarkdown,
    buildConsultMarkdown,
    copyConsultLog,
    getHistory: () => [...historyList],
    renderList
  };

  function boot() {
    bindEvents();
    loadStorage();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
