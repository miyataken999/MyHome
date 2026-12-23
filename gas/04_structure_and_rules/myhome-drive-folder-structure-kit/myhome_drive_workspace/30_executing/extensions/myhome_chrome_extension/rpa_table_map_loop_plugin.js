/* rpa_table_map_loop_plugin.js (v4.1.8): テーブル項目マップ ＆ 行ループ実行プラグイン */
(function () {
  const MAPPING_STORAGE_KEY = "myhome_html_rpa_mappings_v1";
  let loopStopRequested = false;
  let isLoopRunning = false;
  let currentMapRows = []; // [{ col, checked, selector, label }]

  function $(id) {
    return document.getElementById(id);
  }

  function escHtml(raw) {
    return String(raw == null ? "" : raw)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function setLoopStatus(msg, isOk = true) {
    const el = $("rpaLoopStatusBar");
    if (!el) return;
    el.textContent = msg;
    el.style.background = isOk ? "#f0fdfa" : "#fef2f2";
    el.style.borderColor = isOk ? "#99f6e4" : "#fecaca";
    el.style.color = isOk ? "#0f766e" : "#b91c1c";
  }

  function loadAllMappings() {
    return new Promise((resolve) => {
      if (typeof chrome === "undefined" || !chrome.storage || !chrome.storage.local) {
        resolve({});
        return;
      }
      chrome.storage.local.get([MAPPING_STORAGE_KEY], (res) => {
        const obj = res && res[MAPPING_STORAGE_KEY] && typeof res[MAPPING_STORAGE_KEY] === "object"
          ? res[MAPPING_STORAGE_KEY]
          : {};
        resolve(obj);
      });
    });
  }

  function saveAllMappings(obj) {
    return new Promise((resolve) => {
      if (typeof chrome === "undefined" || !chrome.storage || !chrome.storage.local) {
        resolve();
        return;
      }
      chrome.storage.local.set({ [MAPPING_STORAGE_KEY]: obj || {} }, () => resolve());
    });
  }

  async function getActiveHttpTabSafe() {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs && tabs[0];
    if (!tab || !tab.id) throw new Error("アクティブなタブが見つかりません");
    if (!/^https?:/i.test(tab.url || "")) {
      throw new Error("http / https のWebページを開いた状態で実行してね");
    }
    return tab;
  }

  function getDuckDbTables() {
    if (!window.myhomeCsvPlugin || typeof window.myhomeCsvPlugin.listTables !== "function") {
      return [];
    }
    return window.myhomeCsvPlugin.listTables() || [];
  }

  async function refreshMapTableSelect(preserveSelection = true) {
    const sel = $("rpaMapTableSelect");
    if (!sel) return;
    const prev = preserveSelection ? sel.value : "";
    const tables = getDuckDbTables();
    const mappings = await loadAllMappings();

    const options = [];
    const seen = new Set();
    tables.forEach((t) => {
      const name = String(t.name || "").trim();
      if (!name || name === "html_rpa_mappings") return;
      seen.add(name);
      const hasMap = Boolean(mappings[name]);
      const rowCnt = Number(t.rowCount ?? (t.rows ? t.rows.length : 0) ?? 0);
      const colCnt = Array.isArray(t.columns) ? t.columns.length : 0;
      options.push({
        name,
        label: `${hasMap ? "🗺️ " : "🦆 "}${name} (${rowCnt}行 / ${colCnt}列)`
      });
    });

    Object.keys(mappings).forEach((mName) => {
      if (!seen.has(mName)) {
        options.push({
          name: mName,
          label: `🗺️ ${mName} (マップ保存済 / データ未読込)`
        });
      }
    });

    if (options.length === 0) {
      sel.innerHTML = `<option value="">-- DuckDBにテーブルがありません --</option>`;
      currentMapRows = [];
      renderMappingTable();
      return;
    }

    sel.innerHTML = options
      .map((o) => `<option value="${escHtml(o.name)}">${escHtml(o.label)}</option>`)
      .join("");

    if (prev && options.some((o) => o.name === prev)) {
      sel.value = prev;
    }
    await loadSelectedTableMapping();
  }

  async function loadSelectedTableMapping() {
    const sel = $("rpaMapTableSelect");
    const tableName = sel ? sel.value : "";
    if (!tableName) {
      currentMapRows = [];
      renderMappingTable();
      return;
    }

    const mappings = await loadAllMappings();
    const saved = mappings[tableName];
    const savedFieldMap = new Map();
    if (saved && Array.isArray(saved.fields)) {
      saved.fields.forEach((f) => {
        if (f && f.col) savedFieldMap.set(f.col, f);
      });
    }

    // 既存のRPAステップから {{列名}} -> target の紐づけも拾う
    const rpaStepTargetMap = new Map();
    const rpaState = window.myhomeRpaApi && typeof window.myhomeRpaApi.getState === "function"
      ? window.myhomeRpaApi.getState()
      : null;
    if (rpaState && Array.isArray(rpaState.steps)) {
      rpaState.steps.forEach((st) => {
        const val = String(st.value || "");
        const m = val.match(/\{\{\s*([^}]+?)\s*\}\}/);
        if (m && st.target) {
          rpaStepTargetMap.set(m[1].trim(), st.target);
        }
      });
    }

    let cols = [];
    if (window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.getTableColumns === "function") {
      cols = window.myhomeCsvPlugin.getTableColumns(tableName) || [];
    }
    if (cols.length === 0 && saved && Array.isArray(saved.fields)) {
      cols = saved.fields.map((f) => f.col).filter(Boolean);
    }

    currentMapRows = cols.map((col) => {
      const sf = savedFieldMap.get(col);
      const stepTarget = rpaStepTargetMap.get(col) || "";
      const selector = (sf && sf.selector) || stepTarget || "";
      return {
        col,
        checked: Boolean(selector) || savedFieldMap.has(col) || cols.length <= 8,
        selector,
        label: (sf && sf.label) || col
      };
    });

    const tblData = window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.getTableData === "function"
      ? window.myhomeCsvPlugin.getTableData(tableName)
      : null;
    const rowCnt = tblData && Array.isArray(tblData.rows) ? tblData.rows.length : 0;
    const badge = $("rpaMapInfoBadge");
    if (badge) {
      badge.textContent = `${cols.length}列 / ${rowCnt}行`;
    }

    renderMappingTable();
  }

  function renderMappingTable() {
    const tbody = $("rpaMapColumnsBody");
    if (!tbody) return;
    if (!currentMapRows.length) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:#64748b; padding:10px;">テーブルを選択すると列と画面項目のマップが表示されます</td></tr>`;
      return;
    }

    tbody.innerHTML = currentMapRows.map((r, idx) => `
      <tr data-map-idx="${idx}" style="border-bottom:1px solid #e2e8f0;">
        <td style="padding:4px; text-align:center; width:26px;">
          <input type="checkbox" class="rpa-map-chk" data-idx="${idx}" ${r.checked ? "checked" : ""} />
        </td>
        <td style="padding:4px; white-space:nowrap;">
          <code style="font-size:10.5px; color:#0f766e; font-weight:700;">{{${escHtml(r.col)}}}</code>
        </td>
        <td style="padding:4px;">
          <input type="text" class="rpa-map-sel-inp" data-idx="${idx}" value="${escHtml(r.selector)}"
            placeholder="CSSセレクター (例: #name)" style="width:100%; font-size:10.5px; font-family:ui-monospace,monospace; padding:3px 5px;" />
        </td>
        <td style="padding:4px; width:46px; text-align:right;">
          <button type="button" class="btn btn-sub btn-xs rpa-map-pick-btn" data-idx="${idx}" title="画面の入力欄をクリックしてセレクター取得">🎯</button>
        </td>
      </tr>
    `).join("");

    tbody.querySelectorAll(".rpa-map-chk").forEach((chk) => {
      chk.addEventListener("change", () => {
        const i = Number(chk.dataset.idx);
        if (currentMapRows[i]) currentMapRows[i].checked = chk.checked;
      });
    });

    tbody.querySelectorAll(".rpa-map-sel-inp").forEach((inp) => {
      inp.addEventListener("input", () => {
        const i = Number(inp.dataset.idx);
        if (currentMapRows[i]) {
          currentMapRows[i].selector = inp.value.trim();
          if (inp.value.trim()) {
            currentMapRows[i].checked = true;
            const chk = tbody.querySelector(`.rpa-map-chk[data-idx="${i}"]`);
            if (chk) chk.checked = true;
          }
        }
      });
    });

    tbody.querySelectorAll(".rpa-map-pick-btn").forEach((btn) => {
      btn.addEventListener("click", () => pickSelectorForMapRow(Number(btn.dataset.idx)));
    });
  }

  async function pickSelectorForMapRow(idx) {
    const row = currentMapRows[idx];
    if (!row) return;
    try {
      const tab = await getActiveHttpTabSafe();
      setLoopStatus(`🎯 対象タブで「${row.col}」に対応する入力欄をクリックしてね...`, true);

      const pickRes = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => new Promise((resolve) => {
          const cssEscape = (v) => (window.CSS && typeof window.CSS.escape === "function")
            ? window.CSS.escape(v)
            : String(v).replace(/([^\w-])/g, "\\$1");
          const buildSelector = (el) => {
            if (!el || el.nodeType !== 1) return "";
            if (el.id) return `#${cssEscape(el.id)}`;
            const name = el.getAttribute("name");
            if (name) return `${el.tagName.toLowerCase()}[name="${name.replace(/"/g, '\\"')}"]`;
            if (el.isContentEditable || el.getAttribute("contenteditable") === "true") {
              return `div[contenteditable="true"]`;
            }
            const parts = [];
            let cur = el;
            for (let d = 0; d < 4 && cur && cur.nodeType === 1 && cur !== document.body; d++) {
              let seg = cur.tagName.toLowerCase();
              if (cur.parentElement) {
                const siblings = Array.from(cur.parentElement.children).filter((c) => c.tagName === cur.tagName);
                if (siblings.length > 1) {
                  seg += `:nth-of-type(${siblings.indexOf(cur) + 1})`;
                }
              }
              parts.unshift(seg);
              cur = cur.parentElement;
            }
            return parts.join(" > ");
          };

          const handler = (e) => {
            e.preventDefault();
            e.stopPropagation();
            cleanup();
            const target = e.target.closest("input, textarea, select, [contenteditable='true'], [role='textbox']") || e.target;
            resolve({ selector: buildSelector(target) });
          };
          const keyHandler = (e) => {
            if (e.key === "Escape") {
              cleanup();
              resolve({ cancelled: true });
            }
          };
          const cleanup = () => {
            document.removeEventListener("click", handler, true);
            document.removeEventListener("keydown", keyHandler, true);
            document.body.style.cursor = "";
          };
          document.body.style.cursor = "crosshair";
          document.addEventListener("click", handler, true);
          document.addEventListener("keydown", keyHandler, true);
        })
      });

      const out = pickRes && pickRes[0] && pickRes[0].result;
      if (out && out.selector) {
        row.selector = out.selector;
        row.checked = true;
        renderMappingTable();
        setLoopStatus(`✅ 「${row.col}」に ${out.selector} をセットしたよ！`, true);
      } else {
        setLoopStatus("キャンセルしたよ。", false);
      }
    } catch (err) {
      setLoopStatus(`❌ セレクター取得エラー: ${err.message}`, false);
    }
  }

  async function autoMatchColumnsWithActiveTab() {
    if (!currentMapRows.length) {
      setLoopStatus("⚠️ 先にテーブルを選択してね。", false);
      return;
    }
    try {
      const tab = await getActiveHttpTabSafe();
      const res = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const cssEscape = (v) => (window.CSS && typeof window.CSS.escape === "function")
            ? window.CSS.escape(v)
            : String(v).replace(/([^\w-])/g, "\\$1");
          const fields = [];
          const nodes = document.querySelectorAll("input, textarea, select, [contenteditable='true'], [role='textbox']");
          nodes.forEach((el) => {
            if (el.closest("#myhome-table-embed-rpa-host") || el.closest("#myhome-auto-form-popup-host")) return;
            const tag = el.tagName.toLowerCase();
            const type = (el.getAttribute("type") || tag).toLowerCase();
            if (["hidden", "submit", "button", "reset", "image", "file"].includes(type)) return;
            let selector = "";
            if (el.id) selector = `#${cssEscape(el.id)}`;
            else if (el.getAttribute("name")) selector = `${tag}[name="${el.getAttribute("name").replace(/"/g, '\\"')}"]`;
            else if (el.getAttribute("placeholder")) selector = `${tag}[placeholder="${el.getAttribute("placeholder").replace(/"/g, '\\"')}"]`;
            if (!selector) return;

            let labelText = "";
            if (el.id) {
              const lbl = document.querySelector(`label[for="${cssEscape(el.id)}"]`);
              if (lbl) labelText = lbl.textContent.trim();
            }
            if (!labelText) labelText = el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.getAttribute("name") || el.id || "";
            fields.push({
              selector,
              name: (el.getAttribute("name") || "").toLowerCase(),
              id: (el.id || "").toLowerCase(),
              placeholder: (el.getAttribute("placeholder") || "").toLowerCase(),
              label: labelText.toLowerCase()
            });
          });
          return fields;
        }
      });

      const pageFields = (res && res[0] && res[0].result) || [];
      let matchedCount = 0;
      currentMapRows.forEach((row) => {
        if (row.selector) return;
        const key = String(row.col || "").toLowerCase();
        if (!key) return;
        const found = pageFields.find((f) =>
          f.name === key || f.id === key || f.label === key ||
          f.name.includes(key) || f.id.includes(key) || f.placeholder.includes(key) || f.label.includes(key)
        );
        if (found) {
          row.selector = found.selector;
          row.checked = true;
          matchedCount++;
        }
      });
      renderMappingTable();
      setLoopStatus(`🔎 現画面の入力欄と自動照合して ${matchedCount}件 マッチしたよ！`, true);
    } catch (err) {
      setLoopStatus(`❌ 自動照合エラー: ${err.message}`, false);
    }
  }

  async function saveCurrentMapping() {
    const sel = $("rpaMapTableSelect");
    const tableName = sel ? sel.value : "";
    if (!tableName) {
      setLoopStatus("⚠️ 先にテーブルを選択してね。", false);
      return;
    }
    const all = await loadAllMappings();
    let pageUrl = "";
    try {
      const tab = await getActiveHttpTabSafe();
      pageUrl = tab.url || "";
    } catch (_) {}

    const activeFields = currentMapRows
      .filter((r) => r.selector)
      .map((r) => ({
        col: r.col,
        selector: r.selector,
        label: r.label || r.col
      }));

    all[tableName] = {
      tableName,
      pageUrl,
      updatedAt: new Date().toISOString(),
      fields: activeFields
    };
    await saveAllMappings(all);
    setLoopStatus(`💾 「${tableName}」の項目マップ (${activeFields.length}列) を保存したよ！`, true);
    await refreshMapTableSelect(true);
  }

  function applyMappingToRpaSteps() {
    if (!window.myhomeRpaApi || typeof window.myhomeRpaApi.getState !== "function" || typeof window.myhomeRpaApi.setFlow !== "function") {
      setLoopStatus("❌ RPAエンジンが未初期化です", false);
      return;
    }
    const sel = $("rpaMapTableSelect");
    const tableName = sel ? sel.value : "";
    const targetRows = currentMapRows.filter((r) => r.checked && r.selector);
    if (!targetRows.length) {
      setLoopStatus("⚠️ チェック＆セレクターが入力されている項目がないよ。", false);
      return;
    }

    const rpaState = window.myhomeRpaApi.getState();
    const existingNonFill = (rpaState.steps || []).filter((st) => {
      if (st.type !== "fill") return true;
      const v = String(st.value || "");
      return !/^\{\{.+\}\}$/.test(v.trim());
    });

    const newFillSteps = targetRows.map((r, i) => ({
      id: `map_${Date.now()}_${i}`,
      type: "fill",
      label: `${r.col} ← {{${r.col}}}`,
      target: r.selector,
      value: `{{${r.col}}}`,
      waitMs: 300
    }));

    // 既存のclick等がある場合は、入力ステップを先頭に並べてclickを後ろに回す
    const merged = [...newFillSteps, ...existingNonFill];
    window.myhomeRpaApi.setFlow({
      name: rpaState.currentRecipeName || `${tableName || "テーブル"}_マップ入力`,
      steps: merged
    });
    setLoopStatus(`🧩 ${newFillSteps.length}件のマップ項目をRPAステップへ反映したよ！（{{列名}} 形式）`, true);
  }

  async function runTableLoop() {
    if (isLoopRunning) return;
    if (!window.myhomeRpaApi || typeof window.myhomeRpaApi.runAllRpaSteps !== "function") {
      setLoopStatus("❌ RPAエンジンが未初期化です", false);
      return;
    }
    const sel = $("rpaMapTableSelect");
    const tableName = sel ? sel.value : "";
    if (!tableName) {
      setLoopStatus("⚠️ ループ対象のテーブルを選択してね。", false);
      return;
    }
    const tblData = window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.getTableData === "function"
      ? window.myhomeCsvPlugin.getTableData(tableName)
      : null;
    const rows = (tblData && Array.isArray(tblData.rows)) ? tblData.rows : [];
    if (!rows.length) {
      setLoopStatus(`⚠️ 「${tableName}」にデータ行がありません。`, false);
      return;
    }

    const rpaState = window.myhomeRpaApi.getState();
    if (!rpaState.steps || rpaState.steps.length === 0) {
      setLoopStatus("⚠️ 実行するRPAステップが空だよ。「🧩 RPAステップへ一括反映」か手順を追加してね。", false);
      return;
    }

    const startRow = Math.max(1, parseInt($("rpaLoopStartInput")?.value || "1", 10) || 1);
    const limit = Math.max(1, Math.min(200, parseInt($("rpaLoopLimitInput")?.value || "10", 10) || 10));
    const waitMs = Math.max(200, parseInt($("rpaLoopWaitInput")?.value || "1000", 10) || 1000);
    const practiceOnly = Boolean($("rpaLoopPracticeCheck")?.checked);

    const startIdx = startRow - 1;
    if (startIdx >= rows.length) {
      setLoopStatus(`⚠️ 開始行 (${startRow}) が総行数 (${rows.length}) を超えているよ。`, false);
      return;
    }
    const targetSlice = rows.slice(startIdx, startIdx + limit);

    const executeLoop = async () => {
      isLoopRunning = true;
      loopStopRequested = false;
      const runBtn = $("rpaLoopRunBtn");
      const stopBtn = $("rpaLoopStopBtn");
      if (runBtn) runBtn.disabled = true;
      if (stopBtn) stopBtn.disabled = false;

      let successCount = 0;
      let stopped = false;

      try {
        for (let i = 0; i < targetSlice.length; i++) {
          if (loopStopRequested) {
            stopped = true;
            setLoopStatus(`⏹ ループを ${i}/${targetSlice.length} 行目で停止したよ。`, false);
            break;
          }
          const rowObj = targetSlice[i];
          const rowNum = startRow + i;
          if ($("rpaLoopProgressText")) {
            $("rpaLoopProgressText").textContent = `${i + 1} / ${targetSlice.length} (行 #${rowNum})`;
          }
          setLoopStatus(`🔁 実行中: ${tableName} #${rowNum} (${i + 1}/${targetSlice.length})...`, true);

          window.myhomeRpaApi.setBoundRow(rowObj, `${tableName} #${rowNum}`);
          const res = await window.myhomeRpaApi.runAllRpaSteps(practiceOnly, true);
          if (res && res.stopped) {
            stopped = true;
            setLoopStatus(`⏹ ステップ停止に伴いループを中断したよ (#${rowNum})。`, false);
            break;
          }
          if (res && !res.ok && !practiceOnly) {
            setLoopStatus(`⚠️ 行 #${rowNum} でステップ #${res.failedStep || "?"} が失敗したため停止したよ。`, false);
            stopped = true;
            break;
          }
          successCount++;
          if (i < targetSlice.length - 1 && !loopStopRequested) {
            await new Promise((r) => setTimeout(r, waitMs));
          }
        }
        if (!stopped) {
          setLoopStatus(`🎉 ループ完了！ 「${tableName}」の ${successCount}行を処理したよ！`, true);
        }
      } finally {
        isLoopRunning = false;
        if (runBtn) runBtn.disabled = false;
        if (stopBtn) stopBtn.disabled = true;
        if (window.myhomeExecHistoryPlugin && typeof window.myhomeExecHistoryPlugin.record === "function") {
          window.myhomeExecHistoryPlugin.record({
            category: "loop",
            title: `テーブルループ: ${tableName} (${startRow}行〜 ${successCount}/${targetSlice.length}件)`,
            detail: `${practiceOnly ? "🧪 練習モード" : "▶️ 本番"} | 待機 ${waitMs}ms | ${stopped ? "中断" : "完了"}`,
            payload: {
              tableName,
              startRow,
              maxRows,
              waitMs,
              practiceOnly: Boolean(practiceOnly)
            },
            status: stopped ? "stopped" : "ok",
            source: "rpa_table_map_loop"
          });
        }
      }
    };

    if (!practiceOnly && typeof openMyhomeModal === "function") {
      openMyhomeModal({
        title: "🔁 テーブル行ループ実行の確認",
        bodyHtml: `
          <p style="margin-top:0;">テーブル <strong>${escHtml(tableName)}</strong> の <strong>${startRow}行目〜${startRow + targetSlice.length - 1}行目（計 ${targetSlice.length}件）</strong> に対して、RPA（${rpaState.steps.length}ステップ）を連続実行します。</p>
          <p style="font-size:11px; color:#b45309; margin-bottom:0;">※ 行間待機: ${waitMs}ms / 途中で止めたいときは「⏹ ループ停止」を押してね。</p>
        `,
        confirmText: `🔁 ${targetSlice.length}件を連続実行`,
        onConfirm: executeLoop
      });
    } else {
      await executeLoop();
    }
  }

  function init() {
    $("rpaMapRefreshBtn")?.addEventListener("click", () => refreshMapTableSelect(true));
    $("rpaMapTableSelect")?.addEventListener("change", loadSelectedTableMapping);
    $("rpaMapAutoMatchBtn")?.addEventListener("click", autoMatchColumnsWithActiveTab);
    $("rpaMapSaveBtn")?.addEventListener("click", saveCurrentMapping);
    $("rpaMapApplyStepsBtn")?.addEventListener("click", applyMappingToRpaSteps);
    $("rpaLoopRunBtn")?.addEventListener("click", runTableLoop);
    $("rpaLoopStopBtn")?.addEventListener("click", () => {
      loopStopRequested = true;
      const rpaState = window.myhomeRpaApi && window.myhomeRpaApi.getState ? window.myhomeRpaApi.getState() : null;
      if (rpaState) rpaState.stopRequested = true;
      setLoopStatus("⏹ 停止リクエストを送信したよ...", false);
    });

    // RPAタブを開いたときにもテーブル一覧を最新化
    document.querySelectorAll("[data-tab='rpa']").forEach((btn) => {
      btn.addEventListener("click", () => {
        setTimeout(() => refreshMapTableSelect(true), 80);
      });
    });

    setTimeout(() => refreshMapTableSelect(false), 400);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  async function runTableLoopWithConfig(cfg = {}) {
    await refreshMapTableSelect(false);
    const sel = $("rpaMapTableSelect");
    if (sel && cfg.tableName) {
      sel.value = cfg.tableName;
      loadSelectedTableMapping();
    }
    if ($("rpaLoopStartRow") && cfg.startRow !== undefined) $("rpaLoopStartRow").value = String(cfg.startRow);
    if ($("rpaLoopMaxRows") && cfg.maxRows !== undefined) $("rpaLoopMaxRows").value = String(cfg.maxRows);
    if ($("rpaLoopWaitMs") && cfg.waitMs !== undefined) $("rpaLoopWaitMs").value = String(cfg.waitMs);
    if ($("rpaLoopPracticeCheck") && cfg.practiceOnly !== undefined) $("rpaLoopPracticeCheck").checked = Boolean(cfg.practiceOnly);
    return await runTableLoop();
  }

  window.myhomeRpaTableMapLoopPlugin = {
    refreshMapTableSelect,
    loadSelectedTableMapping,
    runTableLoop,
    runTableLoopWithConfig
  };
})();
