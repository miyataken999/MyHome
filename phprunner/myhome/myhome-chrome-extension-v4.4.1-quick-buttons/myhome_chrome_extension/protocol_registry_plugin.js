/* ==================== 拡張プロトコル定義レジストリ (MCP / HTTP over SQL -> DuckDB & GenAI) (v4.0.27) ==================== */
(function initProtocolRegistryPlugin() {
  const TABLE_NAME = "extension_protocols";
  const COLUMNS = [
    "id",
    "protocol_name",
    "category",
    "transport",
    "endpoint_template",
    "method",
    "auth_type",
    "request_schema",
    "description",
    "enabled"
  ];

  let cachedDefaults = null;

  function $(id) {
    return document.getElementById(id);
  }

  async function loadBundledDefaults() {
    if (Array.isArray(cachedDefaults) && cachedDefaults.length > 0) {
      return cachedDefaults;
    }
    try {
      if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getURL) {
        const url = chrome.runtime.getURL("protocol_definitions.json");
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) {
            cachedDefaults = data.map(normalizeRecord);
            return cachedDefaults;
          }
        }
      }
    } catch (e) {
      console.warn("protocol_definitions.json load error:", e);
    }
    return [];
  }

  function normalizeRecord(raw) {
    if (!raw || typeof raw !== "object") {
      throw new Error("プロトコル定義はJSONオブジェクトである必要があります。");
    }
    const name = String(raw.protocol_name || raw.name || raw.title || raw.id || "custom_protocol").trim();
    const cleanId = String(
      raw.id ||
      name.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") ||
      `proto_${Date.now()}`
    ).trim();

    const schemaVal = raw.request_schema !== undefined
      ? (typeof raw.request_schema === "string" ? raw.request_schema : JSON.stringify(raw.request_schema))
      : (raw.schema !== undefined
          ? (typeof raw.schema === "string" ? raw.schema : JSON.stringify(raw.schema))
          : "{}");

    return {
      id: cleanId,
      protocol_name: name,
      category: String(raw.category || raw.type || "CUSTOM").trim(),
      transport: String(raw.transport || "HTTP POST (JSON)").trim(),
      endpoint_template: String(raw.endpoint_template || raw.endpoint || raw.url || "").trim(),
      method: String(raw.method || "POST").trim().toUpperCase(),
      auth_type: String(raw.auth_type || raw.auth || "None").trim(),
      request_schema: schemaVal,
      description: String(raw.description || raw.desc || "").trim(),
      enabled: raw.enabled === false || String(raw.enabled).toLowerCase() === "false" ? "false" : "true"
    };
  }

  async function ensureSeeded(forceReset = false) {
    if (typeof state === "undefined") return false;
    if (!state.csvTables || typeof state.csvTables !== "object") {
      state.csvTables = {};
    }

    const defaults = await loadBundledDefaults();
    let changed = false;
    let tbl = state.csvTables[TABLE_NAME];

    if (!tbl || forceReset) {
      tbl = {
        name: TABLE_NAME,
        columns: [...COLUMNS],
        rows: defaults.map((p) => ({ ...p })),
        source: "extension_builtin"
      };
      state.csvTables[TABLE_NAME] = tbl;
      changed = true;
    } else {
      if (!Array.isArray(tbl.columns) || !tbl.columns.length) {
        tbl.columns = [...COLUMNS];
        changed = true;
      }
      if (!Array.isArray(tbl.rows)) {
        tbl.rows = [];
        changed = true;
      }
      const existingIds = new Set(tbl.rows.map((r) => String((r && r.id) || "").trim()));
      defaults.forEach((def) => {
        if (!existingIds.has(def.id)) {
          tbl.rows.push({ ...def });
          changed = true;
        }
      });
    }

    if (changed) {
      if (window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.saveTables === "function") {
        window.myhomeCsvPlugin.saveTables();
      }
      if (typeof refreshLocalTableChips === "function") {
        refreshLocalTableChips();
      }
    }
    renderProtocolSummary();
    return changed;
  }

  async function upsertProtocolsFromJson(jsonText) {
    await ensureSeeded(false);
    const parsed = JSON.parse(String(jsonText || "").trim());
    const list = Array.isArray(parsed)
      ? parsed
      : (Array.isArray(parsed && parsed.protocols) ? parsed.protocols : [parsed]);

    if (!list.length) throw new Error("登録するプロトコル定義が見つかりません。");

    const tbl = state.csvTables[TABLE_NAME];
    let inserted = 0;
    let updated = 0;

    list.forEach((item) => {
      const rec = normalizeRecord(item);
      const idx = tbl.rows.findIndex((r) => String(r.id || "").trim() === rec.id);
      if (idx >= 0) {
        tbl.rows[idx] = { ...tbl.rows[idx], ...rec };
        updated++;
      } else {
        tbl.rows.push(rec);
        inserted++;
      }
    });

    if (window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.saveTables === "function") {
      window.myhomeCsvPlugin.saveTables();
    }
    if (typeof refreshLocalTableChips === "function") {
      refreshLocalTableChips();
    }
    renderProtocolSummary();
    return { inserted, updated, total: tbl.rows.length };
  }

  function getProtocols() {
    const tbl = (typeof state !== "undefined" && state.csvTables && state.csvTables[TABLE_NAME]) || null;
    return tbl && Array.isArray(tbl.rows) ? tbl.rows : (cachedDefaults || []);
  }

  function resolveEndpoint(template) {
    const cfg = (typeof state !== "undefined" && state.config) ? state.config : {};
    const mcpUrl = (cfg.mcpUrl || "").trim();
    const hfBase = (cfg.hfSpaceUrl || "").trim().replace(/\/+$/, "");
    const sbUrl = (cfg.sbUrl || "").trim().replace(/\/+$/, "");
    const n8nBase = (cfg.n8nBaseUrl || "").trim().replace(/\/+$/, "");

    let out = String(template || "").trim();
    if (out === "{hfSpaceUrl}/mcp" && mcpUrl) return mcpUrl;
    out = out
      .replace(/\{hfSpaceUrl\}/g, hfBase || "{hfSpaceUrl}")
      .replace(/\{sbUrl\}/g, sbUrl || "{sbUrl}")
      .replace(/\{n8nBaseUrl\}/g, n8nBase || "{n8nBaseUrl}");
    return out;
  }

  function buildGenAiProtocolContext() {
    const rows = getProtocols().filter((r) => String(r.enabled || "true").toLowerCase() !== "false");
    const tables = window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.listTables === "function"
      ? window.myhomeCsvPlugin.listTables()
      : [];

    const protoLines = rows.slice(0, 20).map((r) => {
      const ep = resolveEndpoint(r.endpoint_template);
      return `- [${r.id}] ${r.protocol_name} (${r.category} / ${r.transport}) endpoint=${ep || "(未設定)"} :: ${r.description}`;
    });

    const tableSummary = tables.length
      ? tables.map((t) => `${t.name}(${t.rowCount}行)`).join(", ")
      : "なし";

    return [
      "【拡張機能 搭載プロトコル＆機能カタログ (DuckDBテーブル: extension_protocols)】",
      "このChrome拡張は以下の外部連携・ローカル機能プロトコルを標準保持しています。詳細な定義やリクエスト例が必要な場合は `extension_protocols` テーブルを参照してください。",
      ...protoLines,
      `現在DuckDB(ローカルテーブル)に登録済みのテーブル: ${tableSummary}`
    ].join("\n");
  }

  function renderProtocolSummary() {
    const badge = $("protoRegCountBadge");
    const listEl = $("protoRegChipList");
    if (!badge && !listEl) return;

    const tbl = (typeof state !== "undefined" && state.csvTables && state.csvTables[TABLE_NAME]) || null;
    const rows = tbl && Array.isArray(tbl.rows) ? tbl.rows : [];
    if (badge) badge.textContent = `${rows.length}件登録`;

    if (listEl) {
      listEl.textContent = "";
      rows.forEach((r) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "sql-table-chip";
        chip.textContent = `${r.category || "PROTO"}: ${r.id}`;
        chip.title = `${r.protocol_name}\n${r.endpoint_template}\nクリックでJSON欄へ読込`;
        chip.addEventListener("click", () => {
          const inp = $("protoJsonInput");
          if (inp) inp.value = JSON.stringify(r, null, 2);
        });
        listEl.appendChild(chip);
      });
    }
  }

  function setStatus(msg, ok = true) {
    const el = $("protoRegStatus");
    if (!el) return;
    el.textContent = msg;
    el.style.color = ok ? "var(--teal-dark)" : "#b91c1c";
  }

  function bindUiEvents() {
    const upsertBtn = $("protoUpsertBtn");
    const openTableBtn = $("protoOpenDuckTableBtn");
    const tplSowBtn = $("protoTplSowBtn");
    const tplMcpBtn = $("protoTplMcpBtn");
    const resetBtn = $("protoResetDefaultsBtn");
    const jsonInput = $("protoJsonInput");

    if (upsertBtn && jsonInput) {
      upsertBtn.addEventListener("click", async () => {
        try {
          const res = await upsertProtocolsFromJson(jsonInput.value);
          setStatus(`✅ DuckDB (${TABLE_NAME}) へ反映完了！ (追加 ${res.inserted}件 / 更新 ${res.updated}件 / 計 ${res.total}件)`, true);
        } catch (err) {
          setStatus(`❌ JSON登録エラー: ${err.message}`, false);
        }
      });
    }

    if (openTableBtn) {
      openTableBtn.addEventListener("click", async () => {
        await ensureSeeded(false);
        if (typeof openTableInCrudView === "function") {
          openTableInCrudView("local", TABLE_NAME);
        } else {
          const sqlInp = $("sqlInput");
          if (sqlInp) sqlInp.value = `SELECT * FROM ${TABLE_NAME};`;
        }
      });
    }

    if (tplSowBtn && jsonInput) {
      tplSowBtn.addEventListener("click", () => {
        jsonInput.value = JSON.stringify({
          id: "http_over_sql_custom",
          protocol_name: "HTTP over SQL (カスタムSoW)",
          category: "HTTP_OVER_SQL",
          transport: "HTTP POST (JSON)",
          endpoint_template: "https://example.com/sow/exec",
          method: "POST",
          auth_type: "WebApp",
          request_schema: { action: "query", sql: "SELECT * FROM my_table LIMIT 50;" },
          description: "カスタムの HTTP over SQL エンドポイント定義",
          enabled: "true"
        }, null, 2);
      });
    }

    if (tplMcpBtn && jsonInput) {
      tplMcpBtn.addEventListener("click", () => {
        jsonInput.value = JSON.stringify({
          id: "mcp_custom_server",
          protocol_name: "カスタム MCP サーバー",
          category: "MCP",
          transport: "HTTP POST (JSON-RPC 2.0)",
          endpoint_template: "https://example.com/mcp",
          method: "POST",
          auth_type: "Token",
          request_schema: { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
          description: "外部 MCP ツールサーバー定義",
          enabled: "true"
        }, null, 2);
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener("click", async () => {
        await ensureSeeded(false);
        setStatus("🔄 標準プロトコル定義を DuckDB に同期・補完しました。", true);
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindUiEvents();
    setTimeout(() => { ensureSeeded(false); }, 350);
    setTimeout(() => { ensureSeeded(false); }, 1200);
  });

  window.myhomeProtocolPlugin = {
    TABLE_NAME,
    ensureSeeded,
    getProtocols,
    upsertProtocolsFromJson,
    buildGenAiProtocolContext,
    renderProtocolSummary
  };
})();
