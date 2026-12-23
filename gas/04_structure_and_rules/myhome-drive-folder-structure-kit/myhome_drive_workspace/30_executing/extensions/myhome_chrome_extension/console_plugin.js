/* ==================== MyHome 統合コンソール (GAS / Python / SQL 関数一覧貼付＆即実行) (v4.0.31) ==================== */
(function () {
  const CONSOLE_HISTORY_KEY = "myhome_console_cmd_history_v1";
  let parsedItems = []; // { id, kind: 'gas'|'python'|'sql', name, paramsText, argsList, summary, code, scriptId }
  let cmdHistory = [];
  let historyCursor = -1;
  let logLines = [];

  function $(id) {
    return document.getElementById(id);
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(CONSOLE_HISTORY_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.slice(-50) : [];
    } catch (_) {
      return [];
    }
  }

  function saveHistory(arr) {
    try {
      localStorage.setItem(CONSOLE_HISTORY_KEY, JSON.stringify((arr || []).slice(-50)));
    } catch (_) {}
  }

  function nowTimeStr() {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");
    return `${hh}:${mm}:${ss}`;
  }

  function appendConsoleLog(kind, text) {
    const line = `[${nowTimeStr()}] ${text}`;
    logLines.push({ kind, line });
    if (logLines.length > 200) logLines = logLines.slice(-200);

    const box = $("consoleLogOutput");
    if (!box) return;
    const div = document.createElement("div");
    div.style.whiteSpace = "pre-wrap";
    div.style.wordBreak = "break-word";
    div.style.marginBottom = "4px";
    div.style.paddingBottom = "4px";
    div.style.borderBottom = "1px dashed rgba(148,163,184,0.22)";
    if (kind === "cmd") {
      div.style.color = "#38bdf8";
      div.style.fontWeight = "700";
    } else if (kind === "err") {
      div.style.color = "#f87171";
    } else if (kind === "ok") {
      div.style.color = "#4ade80";
    } else {
      div.style.color = "#e2e8f0";
    }
    div.textContent = line;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  function clearConsoleLog() {
    logLines = [];
    const box = $("consoleLogOutput");
    if (box) box.innerHTML = "";
  }

  function parseCallArgsText(argsStr) {
    const raw = String(argsStr || "").trim();
    if (!raw) return [];
    // Try JSON array wrap first
    try {
      const parsed = JSON.parse(`[${raw}]`);
      if (Array.isArray(parsed)) return parsed;
    } catch (_) {}
    // Fallback: split by comma respecting quotes
    const out = [];
    let cur = "";
    let quote = null;
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      if (quote) {
        if (ch === "\\" && i + 1 < raw.length) {
          cur += raw[i + 1];
          i++;
          continue;
        }
        if (ch === quote) {
          quote = null;
          continue;
        }
        cur += ch;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === ",") {
        out.push(coerceScalar(cur.trim()));
        cur = "";
      } else {
        cur += ch;
      }
    }
    if (cur.trim() !== "") out.push(coerceScalar(cur.trim()));
    return out;
  }

  function coerceScalar(v) {
    if (v === "true") return true;
    if (v === "false") return false;
    if (v === "null") return null;
    if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    if ((v.startsWith("{") && v.endsWith("}")) || (v.startsWith("[") && v.endsWith("]"))) {
      try { return JSON.parse(v); } catch (_) {}
    }
    return v;
  }

  function splitCsvLine(line) {
    const out = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cur += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        out.push(cur);
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur);
    return out;
  }

  function parseFunctionListText(rawText, hintKind = "auto") {
    const text = String(rawText || "").trim();
    if (!text) return [];
    const items = [];
    const seen = new Set();

    const pushItem = (item) => {
      const key = `${item.kind}:${item.name}:${item.paramsText || ""}`;
      if (seen.has(key)) return;
      seen.add(key);
      items.push({
        id: `fn_${items.length + 1}`,
        kind: item.kind || "gas",
        name: String(item.name || "").trim(),
        paramsText: String(item.paramsText || "").trim(),
        argsList: Array.isArray(item.argsList) ? item.argsList : [],
        summary: String(item.summary || "").trim(),
        code: String(item.code || "").trim(),
        scriptId: String(item.scriptId || "").trim()
      });
    };

    // 1. JSON array?
    if (text.startsWith("[") || text.startsWith("{")) {
      try {
        const parsed = JSON.parse(text);
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        arr.forEach((obj) => {
          if (!obj || typeof obj !== "object") return;
          const fnName = obj.functionName || obj.func_name || obj.function_name || obj.name || obj.title;
          if (!fnName) return;
          const args = Array.isArray(obj.parameters)
            ? obj.parameters
            : (Array.isArray(obj.args) ? obj.args : []);
          pushItem({
            kind: obj.kind || (String(obj.lang || "").toLowerCase().includes("py") ? "python" : "gas"),
            name: fnName,
            paramsText: obj.params || args.map((a) => JSON.stringify(a)).join(", "),
            argsList: args,
            summary: obj.summary || obj.description || "",
            code: obj.code || "",
            scriptId: obj.scriptId || obj.script_id || ""
          });
        });
        if (items.length > 0) return items;
      } catch (_) {}
    }

    // 2. CSV with header?
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length >= 2 && lines[0].includes(",")) {
      const headers = splitCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
      const fnIdx = headers.findIndex((h) => ["func_name", "function_name", "function", "name", "fn"].includes(h));
      if (fnIdx >= 0) {
        const sumIdx = headers.findIndex((h) => ["summary", "description", "desc", "title"].includes(h));
        const payIdx = headers.findIndex((h) => ["sample_payload_json", "parameters", "args", "params"].includes(h));
        const sidIdx = headers.findIndex((h) => ["script_id", "scriptid"].includes(h));
        for (let i = 1; i < lines.length; i++) {
          const cols = splitCsvLine(lines[i]);
          const fnName = (cols[fnIdx] || "").trim();
          if (!fnName) continue;
          let argsList = [];
          let paramsText = "";
          if (payIdx >= 0 && cols[payIdx]) {
            try {
              const p = JSON.parse(cols[payIdx]);
              if (Array.isArray(p)) {
                argsList = p;
                paramsText = p.map((x) => JSON.stringify(x)).join(", ");
              } else if (p && Array.isArray(p.parameters)) {
                argsList = p.parameters;
                paramsText = p.parameters.map((x) => JSON.stringify(x)).join(", ");
              }
            } catch (_) {
              paramsText = cols[payIdx];
              argsList = parseCallArgsText(cols[payIdx]);
            }
          }
          pushItem({
            kind: hintKind === "python" ? "python" : "gas",
            name: fnName,
            paramsText,
            argsList,
            summary: sumIdx >= 0 ? (cols[sumIdx] || "") : "",
            scriptId: sidIdx >= 0 ? (cols[sidIdx] || "") : ""
          });
        }
        if (items.length > 0) return items;
      }
    }

    // 3. Python def extraction
    const pyDefRe = /(?:^|\n)\s*(?:async\s+)?def\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]*)\)\s*:/g;
    let m;
    while ((m = pyDefRe.exec(text)) !== null) {
      const fnName = m[1];
      const rawParams = (m[2] || "").trim();
      pushItem({
        kind: "python",
        name: fnName,
        paramsText: rawParams,
        summary: "Python関数",
        code: text
      });
    }

    // 4. GAS / JS function extraction
    if (window.myhomeGasApi && typeof window.myhomeGasApi.parseFunctions === "function") {
      const gasFns = window.myhomeGasApi.parseFunctions(text);
      gasFns.forEach((f) => {
        pushItem({
          kind: "gas",
          name: f.name,
          paramsText: f.rawParams || "",
          summary: f.summary || ""
        });
      });
    } else {
      const jsFnRe = /(?:^|\n)\s*(?:async\s+)?function\s+([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(([^)]*)\)/g;
      while ((m = jsFnRe.exec(text)) !== null) {
        pushItem({ kind: "gas", name: m[1], paramsText: (m[2] || "").trim() });
      }
    }

    if (items.length > 0) return items;

    // 5. Line-by-line callable list: e.g. `funcName(1, "a") # summary` or `funcName` or `SELECT ...`
    lines.forEach((line) => {
      if (line.startsWith("//") || line.startsWith("#") || line.startsWith("```")) return;
      const cleanLine = line.replace(/^[-*•\d.)\s]+/, "").trim();
      if (!cleanLine) return;

      if (/^(SELECT|WITH|SHOW|DESCRIBE|EXPLAIN)\b/i.test(cleanLine)) {
        pushItem({ kind: "sql", name: cleanLine, summary: "DuckDB SQL", code: cleanLine });
        return;
      }

      const callMatch = cleanLine.match(/^(?:(gas|py|python)[:：]\s*)?([a-zA-Z_$][a-zA-Z0-9_$]*)\s*\(([^)]*)\)\s*(?:(?:#|\/\/|-)\s*(.*))?$/i);
      if (callMatch) {
        const prefix = (callMatch[1] || "").toLowerCase();
        const kind = prefix.startsWith("py") ? "python" : (hintKind === "python" ? "python" : "gas");
        const argsStr = (callMatch[3] || "").trim();
        pushItem({
          kind,
          name: callMatch[2],
          paramsText: argsStr,
          argsList: parseCallArgsText(argsStr),
          summary: (callMatch[4] || "").trim()
        });
        return;
      }

      const simpleMatch = cleanLine.match(/^(?:(gas|py|python)[:：]\s*)?([a-zA-Z_$][a-zA-Z0-9_$]*)(?:\s+(?:#|\/\/|-)\s*(.*))?$/i);
      if (simpleMatch) {
        const prefix = (simpleMatch[1] || "").toLowerCase();
        const kind = prefix.startsWith("py") ? "python" : (hintKind === "python" ? "python" : "gas");
        pushItem({
          kind,
          name: simpleMatch[2],
          summary: (simpleMatch[3] || "").trim()
        });
      }
    });

    return items;
  }

  function renderConsoleFuncList() {
    const listEl = $("consoleFuncList");
    const countEl = $("consoleFuncCountBadge");
    const filter = ($("consoleFuncFilter")?.value || "").trim().toLowerCase();
    if (!listEl) return;

    const filtered = parsedItems.filter((it) => {
      if (!filter) return true;
      return (
        it.name.toLowerCase().includes(filter) ||
        it.summary.toLowerCase().includes(filter) ||
        it.kind.toLowerCase().includes(filter)
      );
    });

    if (countEl) countEl.textContent = `${filtered.length}件`;
    listEl.innerHTML = "";

    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.style.cssText = "font-size:11px; color:var(--muted); padding:6px;";
      empty.textContent = "関数一覧を貼り付けて「🔍 一覧パース」を押すか、「📥 GAS読込」「🐍 Python読込」「🦆 DuckDB読込」から取り込んでね！";
      listEl.appendChild(empty);
      return;
    }

    filtered.forEach((item) => {
      const row = document.createElement("div");
      row.style.cssText =
        "display:flex; align-items:center; gap:6px; padding:4px 6px; border:1px solid #e2e8f0; border-radius:6px; background:#ffffff;";

      const badge = document.createElement("span");
      badge.style.cssText =
        "font-size:10px; font-weight:700; padding:1px 5px; border-radius:4px; white-space:nowrap;" +
        (item.kind === "python"
          ? "background:#fef3c7; color:#92400e;"
          : item.kind === "sql"
          ? "background:#e0f2fe; color:#0369a1;"
          : "background:#ccfbf1; color:#0f766e;");
      badge.textContent = item.kind === "python" ? "🐍 PY" : item.kind === "sql" ? "🦆 SQL" : "⚡ GAS";

      const info = document.createElement("div");
      info.style.cssText = "flex:1; min-width:0;";
      const sig = document.createElement("div");
      sig.style.cssText = "font-family:monospace; font-size:11px; font-weight:700; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;";
      sig.textContent = item.kind === "sql" ? item.name : `${item.name}(${item.paramsText})`;
      info.appendChild(sig);

      if (item.summary) {
        const sum = document.createElement("div");
        sum.style.cssText = "font-size:10px; color:#64748b; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;";
        sum.textContent = item.summary;
        info.appendChild(sum);
      }

      const setBtn = document.createElement("button");
      setBtn.type = "button";
      setBtn.className = "btn btn-sub btn-xs";
      setBtn.textContent = "✍️";
      setBtn.title = "コンソール入力欄にセット";
      setBtn.addEventListener("click", () => setItemToConsoleInput(item));

      const runBtn = document.createElement("button");
      runBtn.type = "button";
      runBtn.className = "btn btn-teal btn-xs";
      runBtn.textContent = "▶";
      runBtn.title = "この関数を今すぐ実行";
      runBtn.addEventListener("click", () => executeParsedItem(item).catch(() => {}));

      row.appendChild(badge);
      row.appendChild(info);
      row.appendChild(setBtn);
      row.appendChild(runBtn);
      listEl.appendChild(row);
    });
  }

  function formatCommandForItem(item) {
    if (item.kind === "sql") return item.name;
    if (item.kind === "python") {
      if (item.code && !item.code.includes(`def ${item.name}`)) {
        return `py: ${item.code}`;
      }
      const argsPreview = item.argsList && item.argsList.length > 0
        ? item.argsList.map((a) => JSON.stringify(a)).join(", ")
        : "";
      return `py: ${item.name}(${argsPreview})`;
    }
    const argsPreview = item.argsList && item.argsList.length > 0
      ? item.argsList.map((a) => JSON.stringify(a)).join(", ")
      : "";
    return `gas: ${item.name}(${argsPreview})`;
  }

  function setItemToConsoleInput(item) {
    const inp = $("consoleCmdInput");
    if (!inp) return;
    inp.value = formatCommandForItem(item);
    inp.focus();
  }

  function resolveGasScriptId(preferredId = "") {
    return String(
      preferredId ||
      $("consoleGasScriptIdInput")?.value ||
      $("cfgGasScriptId")?.value ||
      ""
    ).trim();
  }

  async function executeGasCall(funcName, params = [], scriptIdOverride = "") {
    const scriptId = resolveGasScriptId(scriptIdOverride);
    if (!scriptId) {
      throw new Error("GAS Script ID が未設定です（コンソール上部の Script ID 欄または母艦タブで指定してね）");
    }
    if (!window.myhomeGasApi || typeof window.myhomeGasApi.runFunctionDirect !== "function") {
      throw new Error("GAS APIプラグインが読み込まれていません");
    }
    const devMode = $("cfgGasRunDevMode") ? Boolean($("cfgGasRunDevMode").checked) : true;
    appendConsoleLog("cmd", `⚡ GAS scripts.run: ${funcName}(${params.map((p) => JSON.stringify(p)).join(", ")})`);
    const result = await window.myhomeGasApi.runFunctionDirect({
      scriptId,
      functionName: funcName,
      parameters: params,
      devMode
    });
    const outText = typeof result === "string" ? result : JSON.stringify(result, null, 2);
    appendConsoleLog("ok", outText || "(完了 / 戻り値なし)");
    return result;
  }

  async function executePythonCode(pyCode) {
    if (!window.myhomeColabPython) {
      throw new Error("Colab Pythonプラグインが読み込まれていません");
    }
    const modeSel = $("colabExecModeSelect")?.value || "mcp_direct";
    appendConsoleLog("cmd", `🐍 Python実行 (${modeSel}):\n${pyCode.slice(0, 220)}${pyCode.length > 220 ? "..." : ""}`);

    let res;
    if (modeSel === "gas_bridge" && typeof window.myhomeColabPython.runPythonViaGasBridge === "function") {
      res = await window.myhomeColabPython.runPythonViaGasBridge(pyCode);
    } else if (typeof window.myhomeColabPython.runPythonViaColabMcpDirect === "function") {
      res = await window.myhomeColabPython.runPythonViaColabMcpDirect(pyCode);
    } else {
      throw new Error("Python実行関数が見つかりません");
    }

    const stdout = String(res?.stdout || "").trim();
    if (res?.isError) {
      appendConsoleLog("err", stdout || JSON.stringify(res, null, 2));
    } else {
      appendConsoleLog("ok", stdout || JSON.stringify(res, null, 2));
    }
    return res;
  }

  async function executeDuckSql(sql) {
    if (!window.myhomeCsvPlugin || typeof window.myhomeCsvPlugin.tryExecuteLocalCsvSql !== "function") {
      throw new Error("ローカルDuckDBエンジンが利用できません");
    }
    appendConsoleLog("cmd", `🦆 DuckDB SQL: ${sql}`);
    const res = window.myhomeCsvPlugin.tryExecuteLocalCsvSql(sql);
    if (!res) {
      throw new Error("ローカルDuckDBで解析できないSQLです");
    }
    appendConsoleLog("ok", `(${(res.rows || []).length}件 / ${res.elapsedMs || 0}ms)\n${JSON.stringify((res.rows || []).slice(0, 20), null, 2)}`);
    return res;
  }

  async function executeParsedItem(item) {
    try {
      if (item.kind === "sql") {
        return await executeDuckSql(item.code || item.name);
      }
      if (item.kind === "python") {
        // If item has full code & active file has matching def, include active cell or item code
        const activeFile = window.myhomeColabPython?.getActiveFile ? window.myhomeColabPython.getActiveFile() : null;
        let pyToRun = "";
        if (item.code && item.code.includes(`def ${item.name}`)) {
          const argsStr = (item.argsList || []).map((a) => JSON.stringify(a)).join(", ");
          pyToRun = `${item.code}\n\nprint(${item.name}(${argsStr}))`;
        } else if (activeFile && activeFile.cells) {
          const allPy = window.myhomeColabPython.extractAllCodeCellsAsPython(activeFile.cells);
          const argsStr = (item.argsList || []).map((a) => JSON.stringify(a)).join(", ");
          pyToRun = allPy ? `${allPy}\n\nprint(${item.name}(${argsStr}))` : `${item.name}(${argsStr})`;
        } else if (item.code) {
          pyToRun = item.code;
        } else {
          const argsStr = (item.argsList || []).map((a) => JSON.stringify(a)).join(", ");
          pyToRun = `${item.name}(${argsStr})`;
        }
        return await executePythonCode(pyToRun);
      }
      // GAS
      return await executeGasCall(item.name, item.argsList || [], item.scriptId);
    } catch (err) {
      appendConsoleLog("err", `❌ ${err.message}`);
      throw err;
    }
  }

  async function runConsoleCommand(rawCmdText) {
    const _cmdStr = String(rawCmdText || ($("consoleCmdInput")?.value || "")).trim();
    const _mode = $("consoleModeSelect")?.value || "auto";
    const _t0 = Date.now();
    try {
      const _res = await _runConsoleCommandInner(rawCmdText);
      if (_cmdStr && window.myhomeExecHistoryPlugin && typeof window.myhomeExecHistoryPlugin.record === "function") {
        window.myhomeExecHistoryPlugin.record({
          category: "console",
          title: _cmdStr.slice(0, 100),
          detail: `[mode:${_mode}] 実行完了`,
          payload: { command: _cmdStr, mode: _mode },
          status: "ok",
          elapsedMs: Date.now() - _t0,
          source: "console"
        });
      }
      return _res;
    } catch (_err) {
      if (_cmdStr && window.myhomeExecHistoryPlugin && typeof window.myhomeExecHistoryPlugin.record === "function") {
        window.myhomeExecHistoryPlugin.record({
          category: "console",
          title: _cmdStr.slice(0, 100),
          detail: `[mode:${_mode}] ❌ ${_err.message}`,
          payload: { command: _cmdStr, mode: _mode },
          status: "error",
          elapsedMs: Date.now() - _t0,
          source: "console"
        });
      }
      throw _err;
    }
  }

  async function _runConsoleCommandInner(rawCmdText) {
    const raw = String(rawCmdText || ($("consoleCmdInput")?.value || "")).trim();
    if (!raw) return;

    cmdHistory.push(raw);
    if (cmdHistory.length > 50) cmdHistory = cmdHistory.slice(-50);
    saveHistory(cmdHistory);
    historyCursor = cmdHistory.length;

    const mode = $("consoleModeSelect")?.value || "auto";

    try {
      // Explicit prefixes
      if (/^gas[:：]\s*/i.test(raw) || mode === "gas") {
        const body = raw.replace(/^gas[:：]\s*/i, "").trim();
        const m = body.match(/^([a-zA-Z_$][a-zA-Z0-9_$]*)\s*(?:\(([\s\S]*)\))?$/);
        if (!m) {
          throw new Error("GAS実行の書式は `関数名` または `関数名(引数1, 引数2)` にしてね！");
        }
        const args = m[2] ? parseCallArgsText(m[2]) : [];
        return await executeGasCall(m[1], args);
      }

      if (/^(?:py|python)[:：]\s*/i.test(raw) || mode === "python") {
        const body = raw.replace(/^(?:py|python)[:：]\s*/i, "").trim();
        return await executePythonCode(body);
      }

      if (/^sql[:：]\s*/i.test(raw) || mode === "duckdb" || /^(SELECT|WITH|SHOW|DESCRIBE|EXPLAIN)\b/i.test(raw)) {
        const body = raw.replace(/^sql[:：]\s*/i, "").trim();
        return await executeDuckSql(body);
      }

      if (mode === "supabase" || /^sb[:：]\s*/i.test(raw)) {
        const body = raw.replace(/^sb[:：]\s*/i, "").trim();
        if (typeof executeSupabaseExecSql !== "function") {
          throw new Error("Supabase SQL実行関数が利用できません");
        }
        appendConsoleLog("cmd", `⚡ Supabase SQL: ${body}`);
        const res = await executeSupabaseExecSql(body);
        appendConsoleLog("ok", `(${(res.rows || []).length}件)\n${JSON.stringify((res.rows || []).slice(0, 20), null, 2)}`);
        return res;
      }

      // Auto mode heuristics
      if (/\b(print|import|from|def|for|while|class)\b/.test(raw) || raw.includes("\n")) {
        return await executePythonCode(raw);
      }

      const fnCall = raw.match(/^([a-zA-Z_$][a-zA-Z0-9_$]*)\s*(?:\(([\s\S]*)\))?$/);
      if (fnCall) {
        const matched = parsedItems.find((p) => p.name === fnCall[1]);
        if (matched && matched.kind === "python") {
          const args = fnCall[2] ? parseCallArgsText(fnCall[2]) : (matched.argsList || []);
          return await executeParsedItem({ ...matched, argsList: args });
        }
        const args = fnCall[2] ? parseCallArgsText(fnCall[2]) : [];
        return await executeGasCall(fnCall[1], args);
      }

      // Fallback to Python execution for arbitrary expressions
      return await executePythonCode(raw);
    } catch (err) {
      appendConsoleLog("err", `❌ ${err.message}`);
    }
  }

  function loadFromLoadedGasProject() {
    const files = window.myhomeGasApi?.getCurrentFiles ? window.myhomeGasApi.getCurrentFiles() : [];
    const sid = ($("cfgGasScriptId")?.value || "").trim();
    if (sid && $("consoleGasScriptIdInput") && !$("consoleGasScriptIdInput").value.trim()) {
      $("consoleGasScriptIdInput").value = sid;
    }
    if (!files || files.length === 0) {
      appendConsoleLog("err", "⚠️ 母艦タブで先に GAS プロジェクトの「📥 コード取得」を実行してね！");
      return;
    }
    const loaded = [];
    files.forEach((f) => {
      if (f.type && f.type !== "SERVER_JS") return;
      const fns = window.myhomeGasApi.parseFunctions(f.source || "");
      fns.forEach((fnMeta) => {
        loaded.push({
          id: `gas_${loaded.length + 1}`,
          kind: "gas",
          name: fnMeta.name,
          paramsText: fnMeta.rawParams || "",
          argsList: [],
          summary: `${f.name}.gs${fnMeta.summary ? ` — ${fnMeta.summary}` : ""}`,
          code: "",
          scriptId: sid
        });
      });
    });
    parsedItems = loaded;
    renderConsoleFuncList();
    appendConsoleLog("info", `📥 母艦GASプロジェクトから ${loaded.length} 個の関数を読み込みました。`);
  }

  function loadFromLoadedPythonNotebook() {
    const activeFile = window.myhomeColabPython?.getActiveFile ? window.myhomeColabPython.getActiveFile() : null;
    if (!activeFile) {
      appendConsoleLog("err", "⚠️ 母艦タブの Python/Colab パネルで先に .ipynb / .py を読み込んでね！");
      return;
    }
    const loaded = [];
    (activeFile.cells || []).forEach((cell) => {
      if (cell.cellType !== "code") return;
      const fns = parseFunctionListText(cell.source || "", "python").filter((x) => x.kind === "python");
      if (fns.length > 0) {
        fns.forEach((f) => {
          loaded.push({
            ...f,
            id: `py_${loaded.length + 1}`,
            summary: `[Cell ${cell.index + 1}] ${cell.title || ""}`,
            code: cell.source || ""
          });
        });
      } else {
        loaded.push({
          id: `py_${loaded.length + 1}`,
          kind: "python",
          name: cell.title || `cell_${cell.index + 1}`,
          paramsText: "",
          argsList: [],
          summary: `Colab Cell ${cell.index + 1}`,
          code: cell.source || "",
          scriptId: ""
        });
      }
    });
    parsedItems = loaded;
    renderConsoleFuncList();
    appendConsoleLog("info", `🐍 Python/Colab (${activeFile.name}) から ${loaded.length} 件を読み込みました。`);
  }

  function loadFromDuckDbCatalog() {
    const tables = (typeof state !== "undefined" && state.csvTables) ? state.csvTables : {};
    const loaded = [];
    Object.values(tables).forEach((tbl) => {
      if (!tbl || !Array.isArray(tbl.rows)) return;
      tbl.rows.forEach((row) => {
        if (!row || typeof row !== "object") return;
        const fnName = row.func_name || row.function_name || row.name;
        if (!fnName) return;
        const isPy = String(row.file_type || row.kind || "").toLowerCase().includes("py") ||
          String(tbl.name || "").includes("colab");
        let argsList = [];
        if (row.sample_payload_json) {
          try {
            const p = JSON.parse(row.sample_payload_json);
            if (Array.isArray(p)) argsList = p;
            else if (p && Array.isArray(p.parameters)) argsList = p.parameters;
          } catch (_) {}
        }
        if (row.cell_type === "markdown") return;
        loaded.push({
          id: `duck_${loaded.length + 1}`,
          kind: isPy ? "python" : "gas",
          name: String(fnName),
          paramsText: argsList.map((a) => JSON.stringify(a)).join(", "),
          argsList,
          summary: String(row.summary || row.title || tbl.name || ""),
          code: String(row.source_preview || row.code || ""),
          scriptId: String(row.script_id || "")
        });
      });
    });
    parsedItems = loaded;
    renderConsoleFuncList();
    appendConsoleLog("info", `🦆 DuckDBカタログから ${loaded.length} 件の関数・セルを読み込みました。`);
  }

  async function runBatchParsedItems() {
    if (parsedItems.length === 0) {
      appendConsoleLog("err", "⚠️ 連続実行する関数が一覧にありません。");
      return;
    }
    const ok = window.confirm(`一覧にある ${parsedItems.length} 件を上から順番に連続実行しますか？`);
    if (!ok) return;
    appendConsoleLog("info", `⏩ 連続実行開始 (${parsedItems.length}件)...`);
    for (let i = 0; i < parsedItems.length; i++) {
      try {
        await executeParsedItem(parsedItems[i]);
      } catch (_) {
        // Continue to next item after logging error
      }
    }
    appendConsoleLog("info", "🏁 連続実行が完了しました。");
  }

  function bindUI() {
    cmdHistory = loadHistory();
    historyCursor = cmdHistory.length;

    const mainSid = ($("cfgGasScriptId")?.value || "").trim();
    if (mainSid && $("consoleGasScriptIdInput") && !$("consoleGasScriptIdInput").value) {
      $("consoleGasScriptIdInput").value = mainSid;
    }

    $("consoleParseBtn")?.addEventListener("click", () => {
      const raw = $("consolePasteInput")?.value || "";
      const mode = $("consoleModeSelect")?.value || "auto";
      parsedItems = parseFunctionListText(raw, mode === "python" ? "python" : "auto");
      renderConsoleFuncList();
      appendConsoleLog("info", `🔍 貼り付けテキストから ${parsedItems.length} 件の関数を検出しました。`);
    });

    $("consoleLoadGasBtn")?.addEventListener("click", loadFromLoadedGasProject);
    $("consoleLoadPyBtn")?.addEventListener("click", loadFromLoadedPythonNotebook);
    $("consoleLoadDuckBtn")?.addEventListener("click", loadFromDuckDbCatalog);
    $("consoleBatchRunBtn")?.addEventListener("click", () => runBatchParsedItems().catch(() => {}));
    $("consoleFuncFilter")?.addEventListener("input", renderConsoleFuncList);

    $("consoleRunCmdBtn")?.addEventListener("click", () => {
      const inp = $("consoleCmdInput");
      const val = inp ? inp.value : "";
      if (inp && !val.includes("\n")) inp.value = "";
      runConsoleCommand(val).catch(() => {});
    });

    $("consoleCmdInput")?.addEventListener("keydown", (e) => {
      const inp = e.target;
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        const val = inp.value;
        inp.value = "";
        runConsoleCommand(val).catch(() => {});
      } else if (e.key === "ArrowUp" && !inp.value.includes("\n")) {
        if (cmdHistory.length > 0 && historyCursor > 0) {
          historyCursor--;
          inp.value = cmdHistory[historyCursor] || "";
        }
      } else if (e.key === "ArrowDown" && !inp.value.includes("\n")) {
        if (historyCursor < cmdHistory.length - 1) {
          historyCursor++;
          inp.value = cmdHistory[historyCursor] || "";
        } else {
          historyCursor = cmdHistory.length;
          inp.value = "";
        }
      }
    });

    $("consoleClearLogBtn")?.addEventListener("click", clearConsoleLog);
    $("consoleCopyLogBtn")?.addEventListener("click", async () => {
      const txt = logLines.map((l) => l.line).join("\n");
      if (!txt) return;
      try {
        await navigator.clipboard.writeText(txt);
        appendConsoleLog("info", "📋 実行ログをクリップボードへコピーしました。");
      } catch (_) {}
    });
    $("consoleSendLogToChatBtn")?.addEventListener("click", () => {
      const txt = logLines.slice(-15).map((l) => l.line).join("\n");
      const chatInput = $("chatInput");
      if (!txt || !chatInput) return;
      chatInput.value = `【コンソール実行ログ相談】\n\`\`\`text\n${txt}\n\`\`\`\nこの結果を見て次の改善や修正案を教えて！`;
      document.querySelector('.tab-btn[data-tab="chat"]')?.click();
      chatInput.focus();
    });

    renderConsoleFuncList();
  }

  window.myhomeConsole = {
    parseFunctionListText,
    parseCallArgsText,
    runConsoleCommand,
    loadFromLoadedGasProject,
    loadFromLoadedPythonNotebook,
    loadFromDuckDbCatalog
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindUI);
  } else {
    bindUI();
  }
})();
