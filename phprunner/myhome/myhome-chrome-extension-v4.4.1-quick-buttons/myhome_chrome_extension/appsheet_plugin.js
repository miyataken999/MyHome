/* appsheet_plugin.js — MyHome Chrome Extension v4.0.19
 * 複数 AppSheet アプリ & テーブル管理 + AppSheet API v2 CRUD (Find / Add / Edit / Delete)
 */
(function () {
  const STORAGE_KEY = "myhome_appsheet_profiles_v1";

  const DEFAULT_STORE = {
    activeAppId: "",
    apps: [],
    demoMode: false
  };

  let store = { ...DEFAULT_STORE };
  let currentRows = [];
  let inferredColumns = [];
  let lastRequestLog = null;
  let editingRowIndex = -1;

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function maskKey(key) {
    const s = String(key || "").trim();
    if (!s) return "(未設定)";
    if (s.length <= 8) return "****";
    return `${s.slice(0, 4)}****${s.slice(-4)}`;
  }

  function uid(prefix = "as") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }

  function setStatus(msg, isOk = true) {
    const el = $("asStatusBar");
    if (!el) return;
    el.textContent = msg;
    el.style.color = isOk ? "#047857" : "#b91c1c";
  }

  async function loadStore() {
    return new Promise((resolve) => {
      chrome.storage.local.get([STORAGE_KEY], (res) => {
        const saved = res?.[STORAGE_KEY];
        if (saved && typeof saved === "object") {
          store = {
            activeAppId: saved.activeAppId || "",
            apps: Array.isArray(saved.apps) ? saved.apps : [],
            demoMode: Boolean(saved.demoMode)
          };
        } else {
          store = { ...DEFAULT_STORE, apps: [] };
        }
        resolve(store);
      });
    });
  }

  async function saveStore() {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [STORAGE_KEY]: store }, () => resolve());
    });
  }

  function getActiveApp() {
    if (!store.apps.length) return null;
    return store.apps.find((a) => a.uid === store.activeAppId) || store.apps[0];
  }

  function getActiveTable(app) {
    if (!app || !Array.isArray(app.tables) || !app.tables.length) return null;
    return app.tables.find((t) => t.uid === app.activeTableUid) || app.tables[0];
  }

  function parseColumnsInput(raw) {
    return String(raw || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function getEffectiveColumns(table) {
    const defined = Array.isArray(table?.columns) ? table.columns : [];
    const merged = [...defined];
    inferredColumns.forEach((c) => {
      if (!merged.includes(c)) merged.push(c);
    });
    if (table?.keyColumn && !merged.includes(table.keyColumn)) {
      merged.unshift(table.keyColumn);
    }
    return merged;
  }

  function renderAppSelector() {
    const sel = $("asAppSelect");
    const badge = $("asAppCountBadge");
    if (!sel) return;

    if (badge) {
      badge.textContent = `${store.apps.length}アプリ`;
    }

    if (!store.apps.length) {
      sel.innerHTML = `<option value="">（アプリ未登録 — ➕ で追加してください）</option>`;
      renderAppMeta();
      renderTableSelector();
      return;
    }

    const active = getActiveApp();
    if (active && store.activeAppId !== active.uid) {
      store.activeAppId = active.uid;
    }

    sel.innerHTML = store.apps
      .map((app) => {
        const label = `${app.name || "無題アプリ"} (${app.tables?.length || 0}表)`;
        const selected = app.uid === active?.uid ? "selected" : "";
        return `<option value="${escapeHtml(app.uid)}" ${selected}>${escapeHtml(label)}</option>`;
      })
      .join("");

    renderAppMeta();
    renderTableSelector();
  }

  function renderAppMeta() {
    const meta = $("asActiveAppMeta");
    const demoChip = $("asDemoModeBtn");
    if (demoChip) {
      demoChip.classList.toggle("on", Boolean(store.demoMode));
      demoChip.textContent = store.demoMode ? "🧪 デモ: ON" : "🧪 デモ: OFF";
    }
    if (!meta) return;
    const app = getActiveApp();
    if (!app) {
      meta.textContent = "アプリを追加するか、「🧪 デモデータ読込」で動作を確認できます。";
      return;
    }
    const relay = app.gasRelayUrl ? " / GAS中継あり" : " / 直接API";
    meta.textContent = `AppID: ${app.appId || "(未設定)"} | Key: ${maskKey(app.accessKey)} | ${app.region || "www"}${relay}`;
  }

  function renderTableSelector() {
    const sel = $("asTableSelect");
    const meta = $("asActiveTableMeta");
    if (!sel) return;

    const app = getActiveApp();
    const tables = app && Array.isArray(app.tables) ? app.tables : [];
    if (!tables.length) {
      sel.innerHTML = `<option value="">（テーブル未登録 — ➕ で追加）</option>`;
      if (meta) meta.textContent = "テーブルを追加して Find / Add / Edit / Delete を実行できます。";
      renderRecordsTable();
      return;
    }

    const activeTable = getActiveTable(app);
    if (activeTable && app.activeTableUid !== activeTable.uid) {
      app.activeTableUid = activeTable.uid;
    }

    sel.innerHTML = tables
      .map((t) => {
        const selected = t.uid === activeTable?.uid ? "selected" : "";
        return `<option value="${escapeHtml(t.uid)}" ${selected}>${escapeHtml(t.tableName)} (Key: ${escapeHtml(t.keyColumn || "Id")})</option>`;
      })
      .join("");

    if (meta && activeTable) {
      const cols = getEffectiveColumns(activeTable);
      meta.textContent = `テーブル: ${activeTable.tableName} | 主キー: ${activeTable.keyColumn || "Id"} | 列(${cols.length}): ${cols.join(", ") || "Find取得後に自動認識"}`;
    }
    renderRecordsTable();
  }

  function openAppForm(editMode = false) {
    const wrap = $("asAppFormWrap");
    if (!wrap) return;
    const app = editMode ? getActiveApp() : null;
    wrap.dataset.editUid = app ? app.uid : "";
    $("asAppNameInput").value = app?.name || "";
    $("asAppIdInput").value = app?.appId || "";
    $("asAccessKeyInput").value = app?.accessKey || "";
    $("asRegionSelect").value = app?.region || "www";
    $("asGasRelayInput").value = app?.gasRelayUrl || "";
    wrap.style.display = "block";
  }

  function closeAppForm() {
    const wrap = $("asAppFormWrap");
    if (wrap) wrap.style.display = "none";
  }

  async function saveAppFromForm() {
    const wrap = $("asAppFormWrap");
    const editUid = wrap?.dataset.editUid || "";
    const name = ($("asAppNameInput")?.value || "").trim();
    const appId = ($("asAppIdInput")?.value || "").trim();
    const accessKey = ($("asAccessKeyInput")?.value || "").trim();
    const region = ($("asRegionSelect")?.value || "www").trim() || "www";
    const gasRelayUrl = ($("asGasRelayInput")?.value || "").trim();

    if (!name) {
      setStatus("⚠️ アプリ名を入力してください。", false);
      return;
    }
    if (!store.demoMode && (!appId || !accessKey)) {
      setStatus("⚠️ App ID と Application Access Key を入力してください（デモ時は仮値でも可）。", false);
      return;
    }

    if (editUid) {
      const target = store.apps.find((a) => a.uid === editUid);
      if (target) {
        target.name = name;
        target.appId = appId;
        target.accessKey = accessKey;
        target.region = region;
        target.gasRelayUrl = gasRelayUrl;
        store.activeAppId = target.uid;
      }
      setStatus(`✅ アプリ「${name}」を更新しました。`, true);
    } else {
      const newApp = {
        uid: uid("app"),
        name,
        appId,
        accessKey,
        region,
        gasRelayUrl,
        activeTableUid: "",
        tables: []
      };
      store.apps.push(newApp);
      store.activeAppId = newApp.uid;
      setStatus(`✅ アプリ「${name}」を追加しました。次にテーブルを追加してね！`, true);
    }

    await saveStore();
    closeAppForm();
    renderAppSelector();
  }

  async function deleteActiveApp() {
    const app = getActiveApp();
    if (!app) return;
    if (!window.confirm(`アプリ「${app.name}」と登録テーブル設定を削除しますか？`)) return;
    store.apps = store.apps.filter((a) => a.uid !== app.uid);
    store.activeAppId = store.apps[0]?.uid || "";
    currentRows = [];
    inferredColumns = [];
    await saveStore();
    renderAppSelector();
    setStatus(`🗑️ アプリ「${app.name}」を削除しました。`, true);
  }

  function openTableForm(editMode = false) {
    const app = getActiveApp();
    if (!app) {
      setStatus("⚠️ 先にアプリを追加してください。", false);
      return;
    }
    const wrap = $("asTableFormWrap");
    if (!wrap) return;
    const table = editMode ? getActiveTable(app) : null;
    wrap.dataset.editUid = table ? table.uid : "";
    $("asTableNameInput").value = table?.tableName || "";
    $("asKeyColumnInput").value = table?.keyColumn || "Id";
    $("asColumnsInput").value = Array.isArray(table?.columns) ? table.columns.join(", ") : "";
    wrap.style.display = "block";
  }

  function closeTableForm() {
    const wrap = $("asTableFormWrap");
    if (wrap) wrap.style.display = "none";
  }

  async function saveTableFromForm() {
    const app = getActiveApp();
    if (!app) {
      setStatus("⚠️ 先にアプリを選択してください。", false);
      return;
    }
    const wrap = $("asTableFormWrap");
    const editUid = wrap?.dataset.editUid || "";
    const tableName = ($("asTableNameInput")?.value || "").trim();
    const keyColumn = ($("asKeyColumnInput")?.value || "Id").trim() || "Id";
    const columns = parseColumnsInput($("asColumnsInput")?.value || "");

    if (!tableName) {
      setStatus("⚠️ AppSheet エディタ上のテーブル名を入力してください。", false);
      return;
    }

    if (!Array.isArray(app.tables)) app.tables = [];

    if (editUid) {
      const target = app.tables.find((t) => t.uid === editUid);
      if (target) {
        target.tableName = tableName;
        target.keyColumn = keyColumn;
        target.columns = columns;
        app.activeTableUid = target.uid;
      }
      setStatus(`✅ テーブル「${tableName}」を更新しました。`, true);
    } else {
      const newTable = {
        uid: uid("tbl"),
        tableName,
        keyColumn,
        columns,
        demoRows: []
      };
      app.tables.push(newTable);
      app.activeTableUid = newTable.uid;
      setStatus(`✅ テーブル「${tableName}」を追加しました。`, true);
    }

    currentRows = [];
    inferredColumns = [];
    await saveStore();
    closeTableForm();
    renderAppSelector();
  }

  async function deleteActiveTable() {
    const app = getActiveApp();
    const table = getActiveTable(app);
    if (!app || !table) return;
    if (!window.confirm(`テーブル「${table.tableName}」の設定を削除しますか？`)) return;
    app.tables = app.tables.filter((t) => t.uid !== table.uid);
    app.activeTableUid = app.tables[0]?.uid || "";
    currentRows = [];
    inferredColumns = [];
    await saveStore();
    renderAppSelector();
    setStatus(`🗑️ テーブル「${table.tableName}」を削除しました。`, true);
  }

  // AppSheet API v2 リクエスト実行（本番 or GAS中継 or デモ）
  async function callAppSheetApi(app, tableName, action, rows = [], customProps = {}) {
    const properties = {
      Locale: "ja-JP",
      Timezone: "Asia/Tokyo",
      ...customProps
    };

    const payload = {
      Action: action,
      Properties: properties,
      Rows: Array.isArray(rows) ? rows : []
    };

    const region = (app?.region || "www").trim() || "www";
    const directUrl = `https://${region}.appsheet.com/api/v2/apps/${encodeURIComponent(app.appId || "DEMO")}/tables/${encodeURIComponent(tableName)}/Action`;

    let responseData = null;
    let endpointUsed = directUrl;

    if (store.demoMode) {
      endpointUsed = `${directUrl} (DEMO)`;
      responseData = await executeDemoAction(app, tableName, action, payload.Rows);
    } else {
      if (!app.appId || !app.accessKey) {
        throw new Error("App ID と Application Access Key が未設定です（試用時は「🧪 デモ」をONにしてください）。");
      }

      if (app.gasRelayUrl) {
        endpointUsed = `${app.gasRelayUrl} (GAS中継)`;
        const res = await fetch(app.gasRelayUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            appId: app.appId,
            accessKey: app.accessKey,
            region,
            tableName,
            payload
          })
        });
        const text = await res.text();
        if (!res.ok) {
          throw new Error(`GAS中継 HTTP ${res.status}: ${text.slice(0, 240)}`);
        }
        const parsed = text ? JSON.parse(text) : null;
        if (parsed && parsed.error) {
          throw new Error(parsed.error);
        }
        responseData = parsed && "data" in parsed ? parsed.data : parsed;
      } else {
        const res = await fetch(directUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ApplicationAccessKey: app.accessKey
          },
          body: JSON.stringify(payload)
        });
        const text = await res.text();
        if (!res.ok) {
          throw new Error(`AppSheet API HTTP ${res.status}: ${text.slice(0, 260)}`);
        }
        responseData = text ? JSON.parse(text) : [];
      }
    }

    lastRequestLog = {
      timestamp: new Date().toISOString(),
      endpoint: endpointUsed,
      headers: {
        "Content-Type": "application/json",
        ApplicationAccessKey: maskKey(app?.accessKey)
      },
      request: payload,
      response: responseData
    };
    renderApiLog();
    refreshDuckSourcesSelect();

    return responseData;
  }

  async function executeDemoAction(app, tableName, action, rows) {
    const table = (app.tables || []).find((t) => t.tableName === tableName);
    const keyCol = table?.keyColumn || "Id";
    if (!table) return [];
    if (!Array.isArray(table.demoRows)) table.demoRows = [];

    if (action === "Find") {
      if (rows && rows.length > 0) {
        const keySet = new Set(rows.map((r) => String(r[keyCol] ?? "")));
        return table.demoRows.filter((r) => keySet.has(String(r[keyCol] ?? "")));
      }
      return [...table.demoRows];
    }

    if (action === "Add") {
      const added = rows.map((r) => {
        const copy = { ...r };
        if (!copy[keyCol]) {
          copy[keyCol] = `ID-${Date.now().toString(36).toUpperCase()}`;
        }
        table.demoRows.push(copy);
        return copy;
      });
      await saveStore();
      return { Rows: added };
    }

    if (action === "Edit") {
      const updated = [];
      rows.forEach((r) => {
        const keyVal = r[keyCol];
        const idx = table.demoRows.findIndex((item) => String(item[keyCol]) === String(keyVal));
        if (idx >= 0) {
          table.demoRows[idx] = { ...table.demoRows[idx], ...r };
          updated.push(table.demoRows[idx]);
        }
      });
      await saveStore();
      return { Rows: updated };
    }

    if (action === "Delete") {
      const delSet = new Set(rows.map((r) => String(r[keyCol] ?? "")));
      table.demoRows = table.demoRows.filter((item) => !delSet.has(String(item[keyCol] ?? "")));
      await saveStore();
      return { Rows: rows };
    }

    return { Rows: rows };
  }

  function normalizeRowsFromResponse(res) {
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.Rows)) return res.Rows;
    if (res && Array.isArray(res.rows)) return res.rows;
    return [];
  }

  function updateInferredColumns(rows) {
    const set = new Set(inferredColumns);
    rows.forEach((r) => {
      if (r && typeof r === "object") {
        Object.keys(r).forEach((k) => set.add(k));
      }
    });
    inferredColumns = Array.from(set);
  }

  async function runFind() {
    const app = getActiveApp();
    const table = getActiveTable(app);
    if (!app || !table) {
      setStatus("⚠️ アプリとテーブルを選択（または追加）してください。", false);
      return;
    }

    const selectorText = ($("asSelectorInput")?.value || "").trim();
    const customProps = selectorText ? { Selector: selectorText } : {};

    setStatus(`⏳ ${table.tableName} を Find 取得中...`, true);
    try {
      const res = await callAppSheetApi(app, table.tableName, "Find", [], customProps);
      const rows = normalizeRowsFromResponse(res);
      currentRows = rows;
      updateInferredColumns(rows);
      renderTableSelector();
      setStatus(`✅ ${table.tableName} から ${rows.length} 件取得しました。`, true);
    } catch (err) {
      setStatus(`❌ Find エラー: ${err.message}`, false);
    }
  }

  function openRowEditor(rowIdx = -1, prefillData = null) {
    const app = getActiveApp();
    const table = getActiveTable(app);
    if (!app || !table) {
      setStatus("⚠️ 先にアプリとテーブルを選択してください。", false);
      return;
    }

    editingRowIndex = rowIdx;
    const isEdit = rowIdx >= 0 && currentRows[rowIdx];
    const rowData = isEdit ? currentRows[rowIdx] : (prefillData && typeof prefillData === "object" ? prefillData : {});
    const cols = getEffectiveColumns(table);
    const fieldsWrap = $("asRowEditorFields");
    const titleEl = $("asRowEditorTitle");
    if (!fieldsWrap) return;

    if (titleEl) {
      titleEl.textContent = isEdit
        ? `✏️ レコード編集 (Edit) — ${table.tableName}`
        : `➕ 新規レコード追加 (Add) — ${table.tableName}`;
    }

    const effectiveCols = cols.length ? cols : [table.keyColumn || "Id", "Name", "Status", "Notes"];
    fieldsWrap.innerHTML = effectiveCols
      .map((col) => {
        const val = rowData[col] ?? "";
        const isKey = col === (table.keyColumn || "Id");
        const readonlyAttr = isEdit && isKey ? "readonly style='background:#f1f5f9;'" : "";
        return `
          <div class="as-form-row">
            <label>${escapeHtml(col)}${isKey ? " <span class='as-key-badge'>KEY</span>" : ""}</label>
            <input type="text" class="as-row-field-input" data-col="${escapeHtml(col)}" value="${escapeHtml(val)}" ${readonlyAttr} placeholder="${escapeHtml(col)}..." />
          </div>
        `;
      })
      .join("");

    $("asRowEditorWrap").style.display = "block";
  }

  function closeRowEditor() {
    editingRowIndex = -1;
    const wrap = $("asRowEditorWrap");
    if (wrap) wrap.style.display = "none";
  }

  async function submitRowEditor() {
    const app = getActiveApp();
    const table = getActiveTable(app);
    if (!app || !table) return;

    const inputs = document.querySelectorAll("#asRowEditorFields .as-row-field-input");
    const rowObj = {};
    inputs.forEach((inp) => {
      const col = inp.dataset.col;
      if (col) {
        const val = inp.value;
        if (val !== "" || editingRowIndex >= 0) {
          rowObj[col] = val;
        }
      }
    });

    const isEdit = editingRowIndex >= 0;
    const action = isEdit ? "Edit" : "Add";
    const keyCol = table.keyColumn || "Id";

    if (isEdit && !rowObj[keyCol]) {
      setStatus(`⚠️ Edit には主キー列「${keyCol}」の値が必須です。`, false);
      return;
    }

    setStatus(`⏳ ${action} 実行中...`, true);
    try {
      await callAppSheetApi(app, table.tableName, action, [rowObj]);
      closeRowEditor();
      setStatus(`✅ ${action} が完了しました。最新データを再取得します...`, true);
      await runFind();
    } catch (err) {
      setStatus(`❌ ${action} エラー: ${err.message}`, false);
    }
  }

  async function deleteRowByIndex(idx) {
    const app = getActiveApp();
    const table = getActiveTable(app);
    const row = currentRows[idx];
    if (!app || !table || !row) return;

    const keyCol = table.keyColumn || "Id";
    const keyVal = row[keyCol];
    if (keyVal === undefined || keyVal === null || keyVal === "") {
      setStatus(`⚠️ 主キー列「${keyCol}」の値が見つからないため Delete できません。`, false);
      return;
    }

    if (!window.confirm(`レコード [${keyCol}: ${keyVal}] を削除 (Delete) しますか？`)) return;

    setStatus(`⏳ Delete 実行中...`, true);
    try {
      await callAppSheetApi(app, table.tableName, "Delete", [{ [keyCol]: keyVal }]);
      setStatus(`🗑️ レコード [${keyVal}] を削除しました。`, true);
      await runFind();
    } catch (err) {
      setStatus(`❌ Delete エラー: ${err.message}`, false);
    }
  }

  function renderRecordsTable() {
    const wrap = $("asRecordsTableWrap");
    const countBadge = $("asRowCountBadge");
    if (!wrap) return;

    const app = getActiveApp();
    const table = getActiveTable(app);
    const q = ($("asQuickFilterInput")?.value || "").trim().toLowerCase();

    const indexed = currentRows.map((r, i) => ({ row: r, idx: i }));
    const filtered = q
      ? indexed.filter(({ row }) => JSON.stringify(row).toLowerCase().includes(q))
      : indexed;

    if (countBadge) {
      countBadge.textContent = `${filtered.length}件`;
    }

    if (!table) {
      wrap.innerHTML = `<div class="as-empty">アプリとテーブルを選択してください。</div>`;
      return;
    }

    if (!filtered.length) {
      wrap.innerHTML = `<div class="as-empty">レコードがありません。「🔍 Find 取得」または「➕ 新規追加」を実行してね。</div>`;
      return;
    }

    const cols = getEffectiveColumns(table);
    const displayCols = cols.length ? cols : Object.keys(filtered[0].row || {});

    const thead = `<thead><tr>${displayCols.map((c) => `<th>${escapeHtml(c)}</th>`).join("")}<th>操作</th></tr></thead>`;
    const tbody = `<tbody>${filtered
      .map(({ row, idx }) => {
        const tds = displayCols
          .map((c) => {
            const v = row?.[c] ?? "";
            const str = typeof v === "object" ? JSON.stringify(v) : String(v);
            const short = str.length > 60 ? `${str.slice(0, 60)}…` : str;
            return `<td title="${escapeHtml(str)}">${escapeHtml(short)}</td>`;
          })
          .join("");
        return `<tr>${tds}<td class="as-action-cell">
          <button type="button" class="btn btn-sub btn-xs as-edit-row-btn" data-idx="${idx}" title="この行を編集">✏️</button>
          <button type="button" class="btn btn-danger btn-xs as-del-row-btn" data-idx="${idx}" title="この行を削除">🗑️</button>
        </td></tr>`;
      })
      .join("")}</tbody>`;

    wrap.innerHTML = `<table class="as-data-table">${thead}${tbody}</table>`;

    wrap.querySelectorAll(".as-edit-row-btn").forEach((btn) => {
      btn.addEventListener("click", () => openRowEditor(Number(btn.dataset.idx)));
    });
    wrap.querySelectorAll(".as-del-row-btn").forEach((btn) => {
      btn.addEventListener("click", () => deleteRowByIndex(Number(btn.dataset.idx)));
    });
  }

  function fillJsonTemplate(action) {
    const app = getActiveApp();
    const table = getActiveTable(app);
    const tableName = table?.tableName || "Tasks";
    const keyCol = table?.keyColumn || "Id";
    const cols = table ? getEffectiveColumns(table) : [keyCol, "Title", "Status"];

    let sampleRow = {};
    if (action === "Find") {
      sampleRow = null;
    } else if (action === "Delete") {
      const firstVal = currentRows[0]?.[keyCol] || "001";
      sampleRow = { [keyCol]: firstVal };
    } else if (action === "Edit") {
      if (currentRows[0]) {
        sampleRow = { ...currentRows[0] };
      } else {
        cols.forEach((c) => {
          sampleRow[c] = c === keyCol ? "001" : `更新_${c}`;
        });
      }
    } else {
      cols.forEach((c) => {
        if (c !== keyCol) sampleRow[c] = `新規_${c}`;
      });
      if (!Object.keys(sampleRow).length) sampleRow[keyCol] = "001";
    }

    const template = {
      TableName: tableName,
      Action: action,
      Properties: {
        Locale: "ja-JP",
        Timezone: "Asia/Tokyo"
      },
      Rows: sampleRow ? [sampleRow] : []
    };

    const area = $("asJsonEditorInput");
    if (area) {
      area.value = JSON.stringify(template, null, 2);
    }
  }

  async function runJsonCrud() {
    const app = getActiveApp();
    if (!app) {
      setStatus("⚠️ 先にアプリを選択してください。", false);
      return;
    }
    const raw = ($("asJsonEditorInput")?.value || "").trim();
    if (!raw) {
      setStatus("⚠️ 実行する JSON を入力してください。", false);
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      setStatus(`❌ JSON 構文エラー: ${err.message}`, false);
      return;
    }

    const activeTable = getActiveTable(app);
    const tableName = parsed.TableName || parsed.tableName || activeTable?.tableName;
    const action = parsed.Action || parsed.action || "Find";
    const props = parsed.Properties || {};
    const rows = Array.isArray(parsed.Rows) ? parsed.Rows : [];

    if (!tableName) {
      setStatus("⚠️ JSON の TableName またはアクティブテーブルを指定してください。", false);
      return;
    }

    setStatus(`⏳ JSON CRUD (${action} / ${tableName}) 実行中...`, true);
    try {
      const res = await callAppSheetApi(app, tableName, action, rows, props);
      if (action === "Find") {
        const found = normalizeRowsFromResponse(res);
        currentRows = found;
        updateInferredColumns(found);
        renderTableSelector();
        setStatus(`✅ JSON Find 完了: ${found.length} 件取得`, true);
      } else {
        setStatus(`✅ JSON ${action} (${tableName}) が完了しました。`, true);
        if (activeTable && activeTable.tableName === tableName) {
          await runFind();
        }
      }
    } catch (err) {
      setStatus(`❌ JSON CRUD エラー: ${err.message}`, false);
    }
  }

  function renderApiLog() {
    const pre = $("asApiLogPre");
    if (!pre) return;
    if (!lastRequestLog) {
      pre.textContent = "（まだ通信ログはありません）";
      return;
    }
    pre.textContent = JSON.stringify(lastRequestLog, null, 2);
  }

  async function loadDemoApps() {
    const demoApps = [
      {
        uid: "app_demo_myhome",
        name: "MyHome タスク＆資産DB (デモ)",
        appId: "demo-myhome-app-001",
        accessKey: "",
        region: "www",
        gasRelayUrl: "",
        activeTableUid: "tbl_demo_tasks",
        tables: [
          {
            uid: "tbl_demo_tasks",
            tableName: "Tasks",
            keyColumn: "TaskID",
            columns: ["TaskID", "Title", "Status", "Priority", "Owner"],
            demoRows: [
              { TaskID: "TSK-101", Title: "AppSheet マルチアプリ統合タブ実装", Status: "進行中", Priority: "高", Owner: "Gemi" },
              { TaskID: "TSK-102", Title: "エンタープライズGSS 業務リレー検証", Status: "未着手", Priority: "中", Owner: "ダーリン" }
            ]
          },
          {
            uid: "tbl_demo_photos",
            tableName: "Kazukoku Photos",
            keyColumn: "Id",
            columns: ["Id", "Theme", "Generation Datetime", "Notes"],
            demoRows: [
              { Id: "KAZO-1001", Theme: "利根川の春風とジャンボこいのぼり", "Generation Datetime": "2026/12/05 02:30:00", Notes: "加須国象徴シーン" }
            ]
          }
        ]
      },
      {
        uid: "app_demo_enterprise",
        name: "エンタープライズGSS 案件管理 (デモ)",
        appId: "demo-enterprise-gss-002",
        accessKey: "",
        region: "www",
        gasRelayUrl: "",
        activeTableUid: "tbl_demo_deals",
        tables: [
          {
            uid: "tbl_demo_deals",
            tableName: "Deals",
            keyColumn: "DealID",
            columns: ["DealID", "Client", "Stage", "Amount", "UpdatedAt"],
            demoRows: [
              { DealID: "DL-201", Client: "BPMパートナーズ", Stage: "提案中", Amount: "450000", UpdatedAt: "2026-12-12" }
            ]
          }
        ]
      }
    ];

    store.apps = [...store.apps, ...demoApps.filter((d) => !store.apps.some((a) => a.uid === d.uid))];
    store.activeAppId = store.apps[0]?.uid || "";
    store.demoMode = true;
    await saveStore();
    renderAppSelector();
    await runFind();
    setStatus("🧪 デモ用2アプリ＆テーブルを読み込みました！切り替えて試してね♡", true);
  }


  /* ==================== v4.0.23: DuckDB ローディング ＆ 書き戻し連携 ==================== */
  function getSanitizedDuckTableName(tableName) {
    const clean = window.myhomeCsvEngine?.cleanName
      ? window.myhomeCsvEngine.cleanName(tableName || "table")
      : String(tableName || "table").replace(/[^a-zA-Z0-9_]/g, "_");
    return clean.startsWith("appsheet_") ? clean : `appsheet_${clean}`;
  }

  async function loadActiveTableToDuckDb(openSqlAfter = false) {
    const app = getActiveApp();
    const table = getActiveTable(app);
    if (!app || !table) {
      setStatus("⚠️ 先にアプリとテーブルを選択してください。", false);
      return null;
    }
    if (!window.myhomeCsvPlugin || !window.myhomeCsvEngine) {
      setStatus("⚠️ DuckDB/CSV プラグインがまだ読み込まれていません。", false);
      return null;
    }

    if (!currentRows.length) {
      await runFind();
    }
    if (!currentRows.length) {
      setStatus("⚠️ ロードできるレコードが 0 件です。Find で取得できるか確認してね。", false);
      return null;
    }

    const cols = getEffectiveColumns(table);
    const csvText = window.myhomeCsvEngine.toCsv(currentRows, cols.length ? cols : null);
    const duckName = getSanitizedDuckTableName(table.tableName);
    const tbl = window.myhomeCsvPlugin.registerCsvText(duckName, csvText, `appsheet:${app.name}`);
    refreshDuckSourcesSelect(duckName);
    setStatus(`🦆 「${table.tableName}」(${currentRows.length}件) をローカル DuckDB テーブル \`${tbl.name}\` にロードしたよ！`, true);

    if (openSqlAfter) {
      const sqlInp = document.getElementById("sqlInput");
      const sqlQuery = `SELECT * FROM ${tbl.name} LIMIT 50;`;
      if (sqlInp) sqlInp.value = sqlQuery;
      if (typeof window.switchTab === "function") {
        window.switchTab("sql");
      } else {
        document.querySelector('.tab-btn[data-tab="sql"]')?.click();
      }
      setTimeout(() => {
        document.getElementById("runSqlBtn")?.click();
      }, 120);
    }
    return tbl;
  }

  function getSelectedDuckSourcePayload() {
    const sel = $("asDuckSourceSelect");
    const val = sel ? sel.value : "";
    if (!val) return null;

    if (val === "__last_sql__") {
      const lastRes = typeof window.myhomeGetLastSqlResult === "function" ? window.myhomeGetLastSqlResult() : null;
      const rows = Array.isArray(lastRes?.rows) ? lastRes.rows : [];
      if (!rows.length) return null;
      const cols = Object.keys(rows[0] || {}).filter((k) => k !== "__rowIdx");
      return {
        label: "直前のSQL実行結果",
        rows: rows.map((r) => {
          const o = {};
          cols.forEach((c) => { o[c] = r[c]; });
          return o;
        }),
        columns: cols
      };
    }

    if (val.startsWith("tbl:")) {
      const tName = val.slice(4);
      const data = window.myhomeCsvPlugin?.getTableData ? window.myhomeCsvPlugin.getTableData(tName) : null;
      if (!data || !Array.isArray(data.rows)) return null;
      return {
        label: `DuckDBテーブル (${tName})`,
        rows: data.rows,
        columns: data.columns || []
      };
    }
    return null;
  }

  function updateDuckSourceMeta() {
    const meta = $("asDuckSourceMeta");
    if (!meta) return;
    const src = getSelectedDuckSourcePayload();
    if (!src) {
      meta.textContent = "ソースを選択すると件数とカラムを確認できます。";
      return;
    }
    const app = getActiveApp();
    const table = getActiveTable(app);
    const keyCol = table?.keyColumn || "Id";
    const hasKey = src.columns.includes(keyCol);
    const keyWarn = table
      ? (hasKey ? `✅ 主キー列「${keyCol}」あり` : `⚠️ 主キー列「${keyCol}」なし（Edit時は注意・Addは自動生成可）`)
      : "⚠️ 書き戻し先AppSheetテーブル未選択";
    meta.textContent = `${src.label}: ${src.rows.length}件 | 列: ${src.columns.slice(0, 6).join(", ")}${src.columns.length > 6 ? "..." : ""} | ${keyWarn}`;
  }

  function refreshDuckSourcesSelect(preferTableName = "") {
    const sel = $("asDuckSourceSelect");
    if (!sel) return;
    const prev = sel.value;
    const options = [];

    const lastSql = typeof window.myhomeGetLastSqlResult === "function" ? window.myhomeGetLastSqlResult() : null;
    if (lastSql && Array.isArray(lastSql.rows) && lastSql.rows.length > 0) {
      options.push({
        value: "__last_sql__",
        label: `⚡ 直前のSQL実行結果 (${lastSql.rows.length}件)`
      });
    }

    const tables = window.myhomeCsvPlugin?.listTables ? window.myhomeCsvPlugin.listTables() : [];
    const sorted = [...tables].sort((a, b) => {
      const aIsAs = a.name.startsWith("appsheet_") ? 0 : 1;
      const bIsAs = b.name.startsWith("appsheet_") ? 0 : 1;
      if (aIsAs !== bIsAs) return aIsAs - bIsAs;
      return a.name.localeCompare(b.name);
    });
    sorted.forEach((t) => {
      options.push({
        value: `tbl:${t.name}`,
        label: `🦆 ${t.name} (${t.rowCount}件)`
      });
    });

    if (!options.length) {
      sel.innerHTML = `<option value="">（DuckDB/SQLデータなし — 先にロードかSQL実行してね）</option>`;
    } else {
      sel.innerHTML = options.map((o) => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`).join("");
      if (preferTableName && options.some((o) => o.value === `tbl:${preferTableName}`)) {
        sel.value = `tbl:${preferTableName}`;
      } else if (prev && options.some((o) => o.value === prev)) {
        sel.value = prev;
      }
    }
    updateDuckSourceMeta();
  }

  async function writeBackDuckSourceToAppSheet() {
    const app = getActiveApp();
    const table = getActiveTable(app);
    if (!app || !table) {
      setStatus("⚠️ 先に書き戻し先の AppSheet アプリとテーブルを選択してください。", false);
      return;
    }
    const src = getSelectedDuckSourcePayload();
    if (!src || !src.rows.length) {
      setStatus("⚠️ 書き戻すデータ（DuckDBテーブルまたはSQL結果）が空です。", false);
      return;
    }

    const mode = $("asWriteBackModeSelect")?.value || "upsert";
    const keyCol = table.keyColumn || "Id";
    const cleanRows = src.rows.map((r) => {
      const o = {};
      Object.keys(r || {}).forEach((k) => {
        if (k !== "__rowIdx" && k !== "") o[k] = r[k];
      });
      return o;
    });

    let editRows = [];
    let addRows = [];
    if (mode === "edit") {
      editRows = cleanRows.filter((r) => r[keyCol] !== undefined && r[keyCol] !== null && String(r[keyCol]).trim() !== "");
      if (!editRows.length) {
        setStatus(`⚠️ Edit モードですが、主キー列「${keyCol}」の値を持つ行がありません。`, false);
        return;
      }
    } else if (mode === "add") {
      addRows = cleanRows;
    } else {
      const existingKeys = new Set(
        currentRows.map((r) => String(r[keyCol] ?? "").trim()).filter(Boolean)
      );
      cleanRows.forEach((r) => {
        const kv = String(r[keyCol] ?? "").trim();
        if (kv && existingKeys.has(kv)) {
          editRows.push(r);
        } else {
          addRows.push(r);
        }
      });
    }

    const summaryLines = [];
    if (editRows.length) summaryLines.push(`✏️ 更新 (Edit): ${editRows.length}件`);
    if (addRows.length) summaryLines.push(`➕ 新規追加 (Add): ${addRows.length}件`);

    const executeWriteBack = async () => {
      setStatus(`⏳ AppSheet「${table.tableName}」へ書き戻し実行中...`, true);
      try {
        if (editRows.length) {
          await callAppSheetApi(app, table.tableName, "Edit", editRows);
        }
        if (addRows.length) {
          await callAppSheetApi(app, table.tableName, "Add", addRows);
        }
        setStatus(`✅ AppSheet「${table.tableName}」へ書き戻し完了 (${summaryLines.join(" / ")})！最新状態を再取得するね。`, true);
        await runFind();
      } catch (err) {
        setStatus(`❌ AppSheet書き戻しエラー: ${err.message}`, false);
      }
    };

    if (typeof window.openMyhomeModal === "function") {
      window.openMyhomeModal({
        title: "📤 DuckDB → AppSheet 書き戻し確認",
        bodyHtml: `
          <div style="font-size:12px; line-height:1.5;">
            <p style="margin-top:0;">以下の内容で <strong>${escapeHtml(app.name)} / ${escapeHtml(table.tableName)}</strong> へ反映します。</p>
            <ul style="margin:6px 0; padding-left:18px;">
              <li>ソース: <strong>${escapeHtml(src.label)}</strong></li>
              <li>操作内訳: <strong>${escapeHtml(summaryLines.join(" / "))}</strong></li>
              <li>主キー列: <code>${escapeHtml(keyCol)}</code></li>
            </ul>
            <pre style="font-size:10px; background:#f8fafc; border:1px solid #cbd5e1; padding:6px; border-radius:6px; max-height:120px; overflow:auto;">${escapeHtml(JSON.stringify(cleanRows.slice(0, 2), null, 2))}</pre>
          </div>
        `,
        confirmText: "✅ 書き戻しを実行",
        onConfirm: executeWriteBack
      });
    } else if (window.confirm(`「${table.tableName}」へ書き戻しますか？\n${summaryLines.join("\n")}`)) {
      await executeWriteBack();
    }
  }

  function bindEvents() {
    $("asAppSelect")?.addEventListener("change", async (e) => {
      store.activeAppId = e.target.value;
      currentRows = [];
      inferredColumns = [];
      await saveStore();
      renderAppSelector();
    });

    $("asTableSelect")?.addEventListener("change", async (e) => {
      const app = getActiveApp();
      if (app) {
        app.activeTableUid = e.target.value;
        currentRows = [];
        inferredColumns = [];
        await saveStore();
        renderTableSelector();
      }
    });

    $("asAddAppBtn")?.addEventListener("click", () => openAppForm(false));
    $("asEditAppBtn")?.addEventListener("click", () => openAppForm(true));
    $("asDeleteAppBtn")?.addEventListener("click", deleteActiveApp);
    $("asSaveAppBtn")?.addEventListener("click", saveAppFromForm);
    $("asCancelAppBtn")?.addEventListener("click", closeAppForm);

    $("asAddTableBtn")?.addEventListener("click", () => openTableForm(false));
    $("asEditTableBtn")?.addEventListener("click", () => openTableForm(true));
    $("asDeleteTableBtn")?.addEventListener("click", deleteActiveTable);
    $("asSaveTableBtn")?.addEventListener("click", saveTableFromForm);
    $("asCancelTableBtn")?.addEventListener("click", closeTableForm);

    $("asDemoModeBtn")?.addEventListener("click", async () => {
      store.demoMode = !store.demoMode;
      await saveStore();
      renderAppMeta();
      setStatus(store.demoMode ? "🧪 デモモードを ON にしました。" : "🌐 本番APIモードに切り替えました。", true);
    });
    $("asLoadDemoAppsBtn")?.addEventListener("click", loadDemoApps);

    $("asFindBtn")?.addEventListener("click", runFind);
    $("asNewRowBtn")?.addEventListener("click", () => openRowEditor(-1));
    $("asSaveRowBtn")?.addEventListener("click", submitRowEditor);
    $("asCancelRowBtn")?.addEventListener("click", closeRowEditor);
    $("asQuickFilterInput")?.addEventListener("input", renderRecordsTable);

    $("asTplFindBtn")?.addEventListener("click", () => fillJsonTemplate("Find"));
    $("asTplAddBtn")?.addEventListener("click", () => fillJsonTemplate("Add"));
    $("asTplEditBtn")?.addEventListener("click", () => fillJsonTemplate("Edit"));
    $("asTplDeleteBtn")?.addEventListener("click", () => fillJsonTemplate("Delete"));
    $("asRunJsonBtn")?.addEventListener("click", runJsonCrud);

    $("asLoadToDuckDbBtn")?.addEventListener("click", () => loadActiveTableToDuckDb(false));
    $("asOpenInSqlBtn")?.addEventListener("click", () => loadActiveTableToDuckDb(true));
    $("asRefreshDuckSourcesBtn")?.addEventListener("click", () => refreshDuckSourcesSelect());
    $("asDuckSourceSelect")?.addEventListener("change", updateDuckSourceMeta);
    $("asWriteBackBtn")?.addEventListener("click", writeBackDuckSourceToAppSheet);
  }

  async function init() {
    if (!$("panel-appsheet")) return;
    await loadStore();
    bindEvents();
    renderAppSelector();
    renderApiLog();
  }

  async function applyFromImageStudio(payload) {
    await loadStore();
    renderAppSelector();

    const app = getActiveApp();
    const table = getActiveTable(app);
    if (!app || !table) {
      setStatus("⚠️ 先に AppSheet のアプリとテーブルを選択（または「📦 デモ読込」）してから転記してね！", false);
      return false;
    }

    const cols = getEffectiveColumns(table);
    const effectiveCols = cols.length ? cols : [table.keyColumn || "Id", "Title", "Status", "Notes"];
    const fields = payload?.parsedFields || {};
    const rawText = String(payload?.rawText || "").trim();
    const meta = payload?.imageMeta || {};

    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const keyCol = table.keyColumn || "Id";
    const prefill = {};
    let mappedNotes = false;

    effectiveCols.forEach((col) => {
      const lc = col.toLowerCase();
      if (col === keyCol) {
        prefill[col] = `IMG-${stamp}`;
      } else if (/^(title|name|itemname|productname|theme|subject)$/.test(lc) || /商品名|品名|タイトル|件名|テーマ/.test(col)) {
        prefill[col] = fields.title || meta.label || "";
      } else if (/^(price|amount|cost)$/.test(lc) || /価格|金額|単価/.test(col)) {
        prefill[col] = fields.price || "";
      } else if (/^(category|genre|type)$/.test(lc) || /カテゴリ|分類|種別/.test(col)) {
        prefill[col] = fields.category || "";
      } else if (/^(keywords?|tags?)$/.test(lc) || /キーワード|タグ/.test(col)) {
        prefill[col] = fields.keywords || "";
      } else if (/^(status|state)$/.test(lc) || /ステータス|状態/.test(col)) {
        prefill[col] = "下書き";
      } else if (/^(image|imageurl|photo|file|filename)$/.test(lc) || /画像|写真|ファイル/.test(col)) {
        prefill[col] = meta.label ? `${meta.label} (${meta.width}x${meta.height})` : "";
      } else if (/^(notes?|memo|description|detail|body|content|summary)$/.test(lc) || /メモ|備考|説明|特徴|内容|詳細/.test(col)) {
        prefill[col] = rawText || fields.features || "";
        mappedNotes = true;
      } else if (/^(updatedat|createdat|datetime|date)$/.test(lc) || /日時|更新日|作成日/.test(col)) {
        prefill[col] = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      }
    });

    if (!mappedNotes && rawText) {
      const fallbackCol = effectiveCols.find((c) => c !== keyCol && !prefill[c]) || effectiveCols[effectiveCols.length - 1];
      if (fallbackCol && fallbackCol !== keyCol) {
        prefill[fallbackCol] = rawText;
      }
    }

    openRowEditor(-1, prefill);
    const wrap = $("asRowEditorWrap");
    if (wrap) wrap.scrollIntoView({ behavior: "smooth", block: "nearest" });
    setStatus(`🖼️ 画像タブの認識結果を「${table.tableName}」の新規追加フォームにセットしたよ！内容を確認して「💾 保存実行」を押してね✨`, true);
    return true;
  }

  window.myhomeAppSheetTab = {
    refresh: async () => {
      await loadStore();
      renderAppSelector();
      refreshDuckSourcesSelect();
    },
    applyFromImageStudio,
    async getProfiles() {
      await loadStore();
      return {
        activeAppId: store.activeAppId || "",
        demoMode: Boolean(store.demoMode),
        apps: (store.apps || []).map((a) => ({
          uid: a.uid,
          name: a.name,
          appId: a.appId,
          region: a.region || "www.appsheet.com",
          hasKey: Boolean(a.accessKey),
          gasRelayUrl: a.gasRelayUrl || "",
          tables: (a.tables || []).map((t) => ({
            uid: t.uid,
            tableName: t.tableName,
            keyColumn: t.keyColumn || "Id",
            columns: Array.isArray(t.columns) ? t.columns : []
          }))
        }))
      };
    },
    async callApi(opts = {}) {
      await loadStore();
      const targetApp = opts.appUid
        ? (store.apps || []).find((a) => a.uid === opts.appUid)
        : (opts.appId ? {
            uid: "custom",
            name: opts.appName || "BPMS Custom App",
            appId: opts.appId,
            accessKey: opts.accessKey || "",
            region: opts.region || "www.appsheet.com",
            gasRelayUrl: opts.gasRelayUrl || ""
          } : getActiveApp());
      if (!targetApp) {
        throw new Error("AppSheetアプリが選択・登録されていません（📱 AppSheetタブでアプリを登録してね）");
      }
      const tableName = String(opts.tableName || "").trim();
      if (!tableName) {
        throw new Error("対象テーブル名が未指定です");
      }
      const action = opts.action || "Add";
      const rows = Array.isArray(opts.rows) ? opts.rows : [];
      const props = opts.properties && typeof opts.properties === "object" ? opts.properties : {};
      return await callAppSheetApi(targetApp, tableName, action, rows, props);
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
