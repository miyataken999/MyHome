// v2.6: DuckDB CSV Import, GenAI Cleansed Data Export & Local SQL Engine
(function () {
  const KEY = "myhome_ext_csv_tables_v25";
  const SITE_LINKS_BACKUP_KEY = "myhome_ext_site_links_backup_v1";
  const SITE_LINKS_LS_KEY = "myhome_ext_site_links_local_v1";
  let storageLoaded = false;
  state.csvTables = {};

  try {
    const lsRaw = window.localStorage ? window.localStorage.getItem(SITE_LINKS_LS_KEY) : null;
    if (lsRaw) {
      const parsed = JSON.parse(lsRaw);
      if (parsed && Array.isArray(parsed.rows) && parsed.rows.length > 0) {
        state.csvTables["site_links"] = parsed;
      }
    }
  } catch (_) {}

  function saveSiteLinksBackup() {
    const siteTbl = state.csvTables && state.csvTables["site_links"];
    if (siteTbl && Array.isArray(siteTbl.rows)) {
      try {
        if (window.localStorage) {
          window.localStorage.setItem(SITE_LINKS_LS_KEY, JSON.stringify(siteTbl));
        }
      } catch (_) {}
      try {
        chrome.storage.local.set({ [SITE_LINKS_BACKUP_KEY]: siteTbl }, () => {
          if (chrome.runtime && chrome.runtime.lastError) {
            console.warn("site_links backup save error:", chrome.runtime.lastError.message);
          }
        });
      } catch (_) {}
    }
  }

  function saveTables() {
    saveSiteLinksBackup();
    if (!storageLoaded && Object.keys(state.csvTables || {}).length === 0) return;
    chrome.storage.local.set({ [KEY]: state.csvTables }, () => {
      if (chrome.runtime && chrome.runtime.lastError) {
        console.warn("csvTables save error:", chrome.runtime.lastError.message);
      }
    });
  }

  function renderTables() {
    const listEl = document.getElementById("csvTableList");
    const badgeEl = document.getElementById("csvCountBadge");
    const pillEl = document.getElementById("pillCsv");
    const names = Object.keys(state.csvTables || {});
    if (badgeEl) badgeEl.textContent = `${names.length}テーブル`;
    if (pillEl) {
      pillEl.textContent = `CSV: ${names.length}件`;
      pillEl.classList.toggle("ok", names.length > 0);
    }
    if (!listEl) return;
    listEl.textContent = "";
    names.forEach((tName) => {
      const tbl = state.csvTables[tName];
      const item = document.createElement("div");
      item.className = "csv-table-item";
      const info = document.createElement("div");
      info.style.flex = "1";
      const st = document.createElement("strong");
      st.textContent = `🦆 ${tName} `;
      const sp = document.createElement("span");
      sp.style.color = "var(--muted)";
      sp.textContent = `(${tbl.rows.length}行 / ${tbl.columns.length}列)`;
      info.appendChild(st);
      info.appendChild(sp);

      const acts = document.createElement("div");
      acts.style.display = "flex";
      acts.style.gap = "3px";

      const selBtn = document.createElement("button");
      selBtn.type = "button";
      selBtn.className = "btn btn-sub btn-xs";
      selBtn.textContent = "SELECT";
      selBtn.addEventListener("click", () => {
        const sql = `SELECT * FROM ${tName} LIMIT 20;`;
        document.getElementById("sqlInput").value = sql;
        const res = window.myhomeCsvEngine.tryExecuteLocalCsvSql(state.csvTables, sql);
        if (res) {
          state.lastSqlText = sql;
          state.lastSqlResult = res;
          document.getElementById("sqlMetaBadge").textContent = `DuckCSV ${res.rows.length}件 / ${res.elapsedMs}ms`;
          renderSqlResult();
          switchTab("sql");
        }
      });

      const expBtn = document.createElement("button");
      expBtn.type = "button";
      expBtn.className = "btn btn-sub btn-xs";
      expBtn.textContent = "💾 CSV";
      expBtn.title = "このテーブルをUTF-8 BOM付きCSVでエクスポート";
      expBtn.addEventListener("click", () => {
        const csvText = window.myhomeCsvEngine.toCsv(tbl.rows, tbl.columns);
        const fname = window.myhomeCsvEngine.downloadCsv(tName, csvText);
        appendChatBubble("system", `💾 CSVエクスポート完了: \`${fname}\` (${tbl.rows.length}行)`);
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-sub btn-xs";
      delBtn.textContent = "✕";
      delBtn.addEventListener("click", () => {
        delete state.csvTables[tName];
        saveTables();
        renderTables();
      });

      acts.appendChild(selBtn);
      acts.appendChild(expBtn);
      acts.appendChild(delBtn);
      item.appendChild(info);
      item.appendChild(acts);
      listEl.appendChild(item);
    });
  }

  function registerTable(rawName, csvText, source) {
    const { columns, rows } = window.myhomeCsvEngine.parseCsv(csvText);
    if (!columns.length) throw new Error("CSVのヘッダー行を読み取れませんでした。");
    const name = window.myhomeCsvEngine.cleanName(rawName);
    state.csvTables[name] = { name, columns, rows: rows.slice(0, 5000), source };
    saveTables();
    renderTables();
    return state.csvTables[name];
  }

  async function importCsvFile(file) {
    const buf = await file.arrayBuffer();
    let text = new TextDecoder("utf-8").decode(buf);
    if (text.includes("\uFFFD")) {
      try { text = new TextDecoder("shift_jis").decode(buf); } catch (_) {}
    }
    const tbl = registerTable(file.name, text, `file:${file.name}`);
    appendChatBubble("system", `🦆 CSVインポート完了！テーブル: ${tbl.name} (${tbl.rows.length}行)\n\`\`\`sql\nSELECT * FROM ${tbl.name} LIMIT 10;\n\`\`\``);
  }

  async function importCsvFromUrl(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const rawName = url.split("?")[0].split("/").pop() || "gss_csv_knowledge";
    const tbl = registerTable(rawName, text, url);
    appendChatBubble("system", `🦆 CSV URLインポート完了！テーブル: ${tbl.name} (${tbl.rows.length}行)\n\`\`\`sql\nSELECT * FROM ${tbl.name} LIMIT 10;\n\`\`\``);
  }

  function exportSqlResultCsv(customName = "") {
    if (!state.lastSqlResult || !Array.isArray(state.lastSqlResult.rows) || state.lastSqlResult.rows.length === 0) {
      showStatusBar("sqlStatus", "⚠️ エクスポートできるSQL結果がまだありません。", false);
      return false;
    }
    const csvText = window.myhomeCsvEngine.toCsv(state.lastSqlResult.rows);
    const fname = window.myhomeCsvEngine.downloadCsv(
      customName || `sql_export_${new Date().toISOString().slice(0, 10)}`,
      csvText
    );
    showStatusBar("sqlStatus", `💾 CSV保存完了: ${fname} (${state.lastSqlResult.rows.length}行)`, true);
    return true;
  }

  function exportLatestAiCleansedCsv(customName = "") {
    const history = Array.isArray(state.chatHistory) ? state.chatHistory : [];
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].role === "assistant" && history[i].text) {
        const extracted = window.myhomeCsvEngine.extractStructuredFromAiText(history[i].text);
        if (extracted && extracted.rows.length > 0) {
          const csvText = window.myhomeCsvEngine.toCsv(extracted.rows, extracted.columns);
          const fname = window.myhomeCsvEngine.downloadCsv(
            customName || `gemi_cleansed_${new Date().toISOString().slice(0, 10)}`,
            csvText
          );
          appendChatBubble("system", `💾 GenAI推論・クレンジング結果をCSV出力したよ！\nファイル: \`${fname}\` (${extracted.rows.length}行 / 形式: ${extracted.kind})`);
          return true;
        }
      }
    }
    if (state.lastSqlResult && Array.isArray(state.lastSqlResult.rows) && state.lastSqlResult.rows.length > 0) {
      const csvText = window.myhomeCsvEngine.toCsv(state.lastSqlResult.rows);
      const fname = window.myhomeCsvEngine.downloadCsv(
        customName || `sql_export_${new Date().toISOString().slice(0, 10)}`,
        csvText
      );
      appendChatBubble("system", `💾 直近のSQL実行結果をCSV出力したよ！\nファイル: \`${fname}\` (${state.lastSqlResult.rows.length}行)`);
      return true;
    }
    appendChatBubble("system", "⚠️ 出力できる表・CSV・JSONデータがまだ見つからないよ。先にGemiにクレンジングや表形式での出力をお願いしてね！");
    return false;
  }

  function attachExportButtonsToChatBubbles() {
    const stream = document.getElementById("chatStream");
    if (!stream) return;
    const bubbles = stream.querySelectorAll(".msg.assistant");
    const assistantMsgs = (state.chatHistory || []).filter((m) => m.role === "assistant");

    bubbles.forEach((bubbleEl, idx) => {
      if (bubbleEl.dataset.csvExportChecked === "1") return;
      bubbleEl.dataset.csvExportChecked = "1";

      const msgObj = assistantMsgs[idx];
      const text = msgObj ? msgObj.text : bubbleEl.textContent;
      const extracted = window.myhomeCsvEngine.extractStructuredFromAiText(text);
      if (!extracted || !extracted.rows.length) return;

      const bar = document.createElement("div");
      bar.style.display = "flex";
      bar.style.gap = "4px";
      bar.style.marginTop = "6px";
      bar.style.flexWrap = "wrap";

      const expBtn = document.createElement("button");
      expBtn.type = "button";
      expBtn.className = "btn btn-teal btn-xs";
      expBtn.textContent = `💾 推論結果をCSV出力 (${extracted.rows.length}行)`;
      expBtn.addEventListener("click", () => {
        const csvText = window.myhomeCsvEngine.toCsv(extracted.rows, extracted.columns);
        const fname = window.myhomeCsvEngine.downloadCsv(`gemi_cleansed_${Date.now()}`, csvText);
        appendChatBubble("system", `💾 CSVダウンロード完了: \`${fname}\` (${extracted.rows.length}行)`);
      });

      const loadBtn = document.createElement("button");
      loadBtn.type = "button";
      loadBtn.className = "btn btn-sub btn-xs";
      loadBtn.textContent = "🦆 DuckCSVへ登録";
      loadBtn.title = "この推論・クレンジング結果をそのままローカルCSVテーブルとして登録します";
      loadBtn.addEventListener("click", () => {
        const csvText = window.myhomeCsvEngine.toCsv(extracted.rows, extracted.columns);
        const tbl = registerTable(`cleansed_${new Date().toISOString().slice(11, 19).replace(/:/g, "")}`, csvText, "genai_cleansed");
        appendChatBubble("system", `🦆 推論結果をローカルテーブル \`${tbl.name}\` (${tbl.rows.length}行) として登録したよ！`);
      });

      bar.appendChild(expBtn);
      bar.appendChild(loadBtn);
      bubbleEl.appendChild(bar);
    });
  }


  async function openOrFocusUrl(url) {
    const target = String(url || "").trim();
    if (!/^https?:\/\//i.test(target)) return { action: "invalid" };
    if (window.chrome && chrome.tabs && chrome.tabs.query) {
      try {
        const allTabs = await chrome.tabs.query({});
        const norm = (u) => String(u || "").replace(/\/+$/, "");
        const found = allTabs.find((t) => norm(t.url) === norm(target));
        if (found && found.id) {
          await chrome.tabs.update(found.id, { active: true });
          if (chrome.windows && chrome.windows.update && found.windowId) {
            await chrome.windows.update(found.windowId, { focused: true });
          }
          return { action: "focused", tabId: found.id };
        }
        const created = await chrome.tabs.create({ url: target });
        return { action: "created", tabId: created && created.id };
      } catch (_) {}
    }
    window.open(target, "_blank", "noopener");
    return { action: "window_open" };
  }

  function upsertSiteLink({ name, category, url, memo }) {
    const cleanUrl = String(url || "").trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      throw new Error("有効な http(s) URL ではありません");
    }
    if (!state.csvTables["site_links"]) {
      state.csvTables["site_links"] = {
        name: "site_links",
        columns: ["id", "name", "category", "url", "memo"],
        rows: [],
        source: "local_crud"
      };
    }
    const tbl = state.csvTables["site_links"];
    const existing = tbl.rows.find((r) => String(r.url || "").trim() === cleanUrl);
    if (existing) {
      if (name) existing.name = name;
      if (category) existing.category = category;
      if (memo !== undefined) existing.memo = memo;
      saveTables();
      renderTables();
      return { mode: "updated", row: existing, table: tbl };
    }
    const maxId = tbl.rows.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0);
    const row = {
      id: String(maxId + 1),
      name: name || cleanUrl,
      category: category || "ブックマーク",
      url: cleanUrl,
      memo: memo || ""
    };
    tbl.rows.push(row);
    saveTables();
    renderTables();
    return { mode: "inserted", row, table: tbl };
  }

  function updateTableRow(tableName, rowIdx, patchObj) {
    const tbl = state.csvTables[tableName];
    if (!tbl || !tbl.rows[rowIdx]) return false;
    Object.assign(tbl.rows[rowIdx], patchObj || {});
    saveTables();
    renderTables();
    return true;
  }

  function deleteTableRow(tableName, rowIdx) {
    const tbl = state.csvTables[tableName];
    if (!tbl || !tbl.rows[rowIdx]) return false;
    tbl.rows.splice(rowIdx, 1);
    saveTables();
    renderTables();
    return true;
  }

  function getTableColumns(tableName) {
    const tbl = state.csvTables[tableName];
    if (!tbl) return [];
    const cols = Array.isArray(tbl.columns) ? [...tbl.columns] : [];
    (tbl.rows || []).forEach((r) => {
      if (r && typeof r === "object") {
        Object.keys(r).forEach((k) => {
          if (k !== "__rowIdx" && !cols.includes(k)) cols.push(k);
        });
      }
    });
    return cols;
  }

  function insertTableRow(tableName, rowObj) {
    const tbl = state.csvTables[tableName];
    if (!tbl) return null;
    const cols = getTableColumns(tableName);
    const newRow = {};
    cols.forEach((c) => {
      const v = rowObj && rowObj[c] !== undefined && rowObj[c] !== null ? String(rowObj[c]) : "";
      newRow[c] = v;
    });
    if (rowObj && typeof rowObj === "object") {
      Object.keys(rowObj).forEach((k) => {
        if (!cols.includes(k)) {
          cols.push(k);
          newRow[k] = rowObj[k] !== undefined && rowObj[k] !== null ? String(rowObj[k]) : "";
        }
      });
    }
    if (cols.includes("id") && !String(newRow.id || "").trim()) {
      const maxId = (tbl.rows || []).reduce((m, r) => Math.max(m, Number(r.id) || 0), 0);
      newRow.id = String(maxId + 1);
    }
    tbl.columns = cols;
    tbl.rows.push(newRow);
    saveTables();
    renderTables();
    return newRow;
  }

  window.myhomeCsvPlugin = {
    tryExecuteLocalCsvSql(sqlText) {
      const res = window.myhomeCsvEngine.tryExecuteLocalCsvSql(state.csvTables, sqlText);
      if (res && res.mutated) {
        saveTables();
        renderTables();
      }
      return res;
    },
    openOrFocusUrl,
    upsertSiteLink,
    saveTables,
    getTableColumns,
    insertTableRow,
    updateTableRow,
    deleteTableRow,
    registerCsvText: registerTable,
    listTables() {
      return Object.keys(state.csvTables || {}).map((name) => {
        const t = state.csvTables[name] || {};
        return {
          name,
          rowCount: Array.isArray(t.rows) ? t.rows.length : 0,
          columns: Array.isArray(t.columns) ? [...t.columns] : [],
          source: t.source || "local"
        };
      });
    },
    getTableData(name) {
      const t = (state.csvTables || {})[name];
      if (!t) return null;
      return {
        name: t.name || name,
        columns: Array.isArray(t.columns) ? [...t.columns] : [],
        rows: Array.isArray(t.rows) ? t.rows.map((r) => ({ ...r })) : []
      };
    },
    importCsvFromUrl,
    exportLatestAiCleansedCsv,
    exportSqlResultCsv,
    searchKnowledge(q, opts = {}) {
      const names = Object.keys(state.csvTables || {});
      if (!names.length) return "";
      const maxTotalChars = Number(opts.maxChars || 3500);
      const maxRowsPerTable = Number(opts.maxRows || 5);
      const maxCellChars = Number(opts.maxCellChars || 140);

      const catalogLines = names.map((n) => {
        const tbl = state.csvTables[n] || {};
        const rows = Array.isArray(tbl.rows) ? tbl.rows : [];
        const cols = Array.isArray(tbl.columns) ? tbl.columns.slice(0, 12).join(", ") : "";
        return `- ${n} (${rows.length}行${cols ? ` / 列: ${cols}` : ""})`;
      });

      const tokens = String(q || "")
        .toLowerCase()
        .split(/[\s、。,.!?！？]+/)
        .filter((t) => t.length >= 2)
        .slice(0, 6);

      const sections = [
        `【登録テーブル目次 (${names.length}件)】\n${catalogLines.join("\n")}`
      ];
      let usedChars = sections[0].length;

      if (tokens.length) {
        const shrinkRow = (row) => {
          const out = {};
          Object.keys(row || {}).forEach((k) => {
            const v = row[k];
            const s = v === null || v === undefined ? "" : String(v);
            out[k] = s.length > maxCellChars ? s.slice(0, maxCellChars) + "…" : s;
          });
          return out;
        };

        for (const n of names) {
          if (usedChars >= maxTotalChars) break;
          const tbl = state.csvTables[n] || {};
          const rows = Array.isArray(tbl.rows) ? tbl.rows : [];
          const hit = rows.filter((r) =>
            tokens.some((tk) => Object.values(r).join(" ").toLowerCase().includes(tk))
          );
          if (!hit.length) continue;

          const compactRows = hit.slice(0, maxRowsPerTable).map(shrinkRow);
          const snippet = `■ ${n} (一致${hit.length}件中 ${compactRows.length}件):\n${JSON.stringify(compactRows)}`;
          if (usedChars + snippet.length + 2 > maxTotalChars) {
            const remain = maxTotalChars - usedChars - 40;
            if (remain > 120) {
              sections.push(snippet.slice(0, remain) + "…(省略)");
              usedChars = maxTotalChars;
            }
            break;
          }
          sections.push(snippet);
          usedChars += snippet.length + 2;
        }
      }

      sections.push("※各テーブルの詳細行や全件検索は run_local_duckdb_sql で SELECT / SHOW TABLES を実行して取得してください。");
      return sections.join("\n\n");
    }
  };

  document.addEventListener("DOMContentLoaded", () => {
    chrome.storage.local.get([KEY, SITE_LINKS_BACKUP_KEY], (res) => {
      const lastErr = chrome.runtime && chrome.runtime.lastError;
      if (lastErr) console.warn("csvTables load error:", lastErr.message);
      const localFallback = state.csvTables["site_links"];
      if (res && res[KEY] && typeof res[KEY] === "object") {
        state.csvTables = res[KEY];
      }
      const curSite = state.csvTables["site_links"];
      const hasCurSite = curSite && Array.isArray(curSite.rows) && curSite.rows.length > 0;
      if (!hasCurSite) {
        const bkp = res && res[SITE_LINKS_BACKUP_KEY];
        if (bkp && Array.isArray(bkp.rows) && bkp.rows.length > 0) {
          state.csvTables["site_links"] = bkp;
        } else if (localFallback && Array.isArray(localFallback.rows) && localFallback.rows.length > 0) {
          state.csvTables["site_links"] = localFallback;
        }
      }
      storageLoaded = true;
      saveSiteLinksBackup();
      renderTables();
      if (window.myhomeSitesTab && typeof window.myhomeSitesTab.refresh === "function") {
        window.myhomeSitesTab.refresh();
      }
      if (window.myhomeProtocolPlugin && typeof window.myhomeProtocolPlugin.ensureSeeded === "function") {
        window.myhomeProtocolPlugin.ensureSeeded(false);
      }
    });

    const openBtn = document.getElementById("openCsvBoxBtn");
    const box = document.getElementById("csvBox");
    const dz = document.getElementById("csvDropzone");
    const fi = document.getElementById("csvFileInput");
    const urlBtn = document.getElementById("importCsvUrlBtn");
    const urlInp = document.getElementById("csvUrlInput");
    const chatInput = document.getElementById("chatInput");

    if (openBtn && box) openBtn.addEventListener("click", () => box.classList.toggle("open"));

    async function loadBundledSampleCsv(fileNames) {
      const loaded = [];
      for (const fname of fileNames) {
        const url = chrome.runtime.getURL(`sample_csv/${fname}`);
        const res = await fetch(url);
        if (!res.ok) throw new Error(`${fname}: HTTP ${res.status}`);
        const text = await res.text();
        const tbl = registerTable(fname, text, `bundled:${fname}`);
        loaded.push(`${tbl.name}(${tbl.rows.length}行)`);
      }
      appendChatBubble("system", `🧪 同梱サンプルCSVを読み込んだよ！\nテーブル: ${loaded.join(", ")}\nそのまま「SELECT * FROM ...」や「この表をクレンジングして表で返して」が試せるよ✨`);
    }

    const dirtyBtn = document.getElementById("loadSampleDirtyCsvBtn");
    const setBtn = document.getElementById("loadSampleSetCsvBtn");
    if (dirtyBtn) {
      dirtyBtn.addEventListener("click", async () => {
        try { await loadBundledSampleCsv(["dirty_tasks_sample.csv"]); }
        catch (err) { appendChatBubble("system", `❌ サンプル読込エラー: ${err.message}`); }
      });
    }
    if (setBtn) {
      setBtn.addEventListener("click", async () => {
        try {
          await loadBundledSampleCsv([
            "agent_roles.csv",
            "myhome_tasks.csv",
            "gemi_enterprise_memories.csv",
            "dirty_tasks_sample.csv",
            "site_links.csv"
          ]);
        } catch (err) {
          appendChatBubble("system", `❌ サンプルセット読込エラー: ${err.message}`);
        }
      });
    }

    if (dz && fi) {
      dz.addEventListener("click", () => fi.click());
      fi.addEventListener("change", async (e) => {
        if (e.target.files && e.target.files[0]) {
          try { await importCsvFile(e.target.files[0]); } catch (err) { appendChatBubble("system", `❌ ${err.message}`); }
          e.target.value = "";
        }
      });
      dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("dragover"); });
      dz.addEventListener("dragleave", () => dz.classList.remove("dragover"));
      dz.addEventListener("drop", async (e) => {
        e.preventDefault(); dz.classList.remove("dragover");
        const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) {
          try { await importCsvFile(f); } catch (err) { appendChatBubble("system", `❌ ${err.message}`); }
        }
      });
    }
    if (urlBtn && urlInp) {
      urlBtn.addEventListener("click", async () => {
        try { await importCsvFromUrl(urlInp.value.trim()); urlInp.value = ""; }
        catch (err) { appendChatBubble("system", `❌ ${err.message}`); }
      });
    }

    // Add CSV Export button to SQL tab
    const toggleJsonBtn = document.getElementById("toggleSqlViewBtn");
    if (toggleJsonBtn && toggleJsonBtn.parentElement && !document.getElementById("exportSqlCsvBtn")) {
      const sqlExpBtn = document.createElement("button");
      sqlExpBtn.id = "exportSqlCsvBtn";
      sqlExpBtn.type = "button";
      sqlExpBtn.className = "btn btn-sub";
      sqlExpBtn.textContent = "💾 CSV保存";
      sqlExpBtn.addEventListener("click", () => exportSqlResultCsv());
      toggleJsonBtn.parentElement.insertBefore(sqlExpBtn, toggleJsonBtn.nextSibling);
    }

    // Add quick Export button to chat preset row
    const presetRow = document.querySelector("#panel-chat .preset-row");
    if (presetRow && !document.getElementById("exportLastAiCsvBtn")) {
      const chatExpBtn = document.createElement("button");
      chatExpBtn.id = "exportLastAiCsvBtn";
      chatExpBtn.type = "button";
      chatExpBtn.className = "btn btn-sub btn-xs";
      chatExpBtn.textContent = "💾 推論をCSV出力";
      chatExpBtn.title = "直前のGemi推論・クレンジング結果（またはSQL結果）をCSVでダウンロード";
      chatExpBtn.addEventListener("click", () => exportLatestAiCleansedCsv());
      presetRow.appendChild(chatExpBtn);
    }

    // Observe chatStream so every new Gemi bubble with table/csv/json gets export buttons
    const chatStream = document.getElementById("chatStream");
    if (chatStream) {
      const obs = new MutationObserver(() => attachExportButtonsToChatBubbles());
      obs.observe(chatStream, { childList: true });
      setTimeout(attachExportButtonsToChatBubbles, 100);
    }

    // Live command preview for `export:`
    window.myhomeDuckAdminApi = {
      refresh: () => {
        storageLoaded = true;
        saveTables();
        renderTables();
      }
    };

    if (chatInput) {
      chatInput.addEventListener("input", () => {
        const expM = chatInput.value.trim().match(/^export[:：]\s*(.*)$/i);
        if (expM) {
          const badge = document.getElementById("liveCmdBadge");
          const hint = document.getElementById("liveCmdHint");
          const preview = document.getElementById("liveCmdPreview");
          if (badge && hint && preview) {
            badge.className = "live-cmd-badge";
            badge.textContent = "💾 CSVエクスポートモード";
            hint.textContent = "直前のGenAI推論/SQL結果をUTF-8 BOM付CSVで保存";
            preview.textContent = expM[1].trim()
              ? `保存ファイル名: ${expM[1].trim()}.csv`
              : "ファイル名省略時は自動命名でCSVダウンロードします";
          }
        }
      });
    }
  });
})();
