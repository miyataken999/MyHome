/* ==================== MyHome Python / Colab (.ipynb / .py) Drive一覧・セル編集・保存・実行プラグイン (v4.0.30) ==================== */
(function () {
  const COLAB_PREFS_KEY = "myhome_colab_python_prefs_v1";
  const COLAB_MCP_ENDPOINT = "https://colaboratory.googleapis.com/mcp";
  const DRIVE_FILES_API = "https://www.googleapis.com/drive/v3/files";
  const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3/files";

  let notebookFiles = [];
  let activeFile = null; // { id, name, mimeType, isIpynb, rawText, nbObj, cells: [{ index, cellType, title, source }] }
  let activeCellIndex = 0;

  function $(id) {
    return document.getElementById(id);
  }

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(COLAB_PREFS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        projectNumber: String(parsed.projectNumber || "338260604589").trim(),
        execMode: String(parsed.execMode || "mcp_direct"),
        gasFuncName: String(parsed.gasFuncName || "runPythonOnColabMcp")
      };
    } catch (_) {
      return { projectNumber: "338260604589", execMode: "mcp_direct", gasFuncName: "runPythonOnColabMcp" };
    }
  }

  function savePrefs(partial) {
    const cur = loadPrefs();
    const next = { ...cur, ...partial };
    try {
      localStorage.setItem(COLAB_PREFS_KEY, JSON.stringify(next));
    } catch (_) {}
    return next;
  }

  function setStatus(msg, isOk = null) {
    const el = $("colabPyStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.style.color = isOk === true ? "var(--teal-dark, #0f766e)" : isOk === false ? "#b91c1c" : "var(--muted, #64748b)";
  }

  function setOutput(msg, isError = false) {
    const el = $("colabPyOutput");
    if (!el) return;
    el.textContent = msg || "";
    el.style.color = isError ? "#fca5a5" : "#a7f3d0";
  }

  async function getAccessToken() {
    if (!window.myhomeGasApi || typeof window.myhomeGasApi.getAccessToken !== "function") {
      throw new Error("OAuth2認証プラグイン（gas_api_plugin）が準備できていません");
    }
    return await window.myhomeGasApi.getAccessToken(false);
  }

  function extractCellTitle(sourceText, cellType, idx) {
    const lines = String(sourceText || "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const first = lines[0] || "";
    const titleMatch = first.match(/^#\s*@title\s+(.+)$/i);
    if (titleMatch && titleMatch[1].trim()) return titleMatch[1].trim();
    const mdMatch = first.match(/^#+\s*(.+)$/);
    if (mdMatch && mdMatch[1].trim()) return mdMatch[1].trim().slice(0, 44);
    if (first) return first.slice(0, 44);
    return `Cell ${idx + 1} (${cellType})`;
  }

  function parseIpynbCells(ipynbText) {
    const nbObj = JSON.parse(ipynbText);
    const rawCells = Array.isArray(nbObj.cells) ? nbObj.cells : [];
    const cells = rawCells.map((cell, idx) => {
      const cellType = String(cell?.cell_type || "code");
      const src = Array.isArray(cell?.source) ? cell.source.join("") : String(cell?.source || "");
      return {
        index: idx,
        cellType,
        title: extractCellTitle(src, cellType, idx),
        source: src
      };
    });
    return { nbObj, cells };
  }

  function sourceToIpynbLines(sourceText) {
    const str = String(sourceText || "");
    if (!str) return [];
    const parts = str.split("\n");
    return parts.map((line, i) => (i < parts.length - 1 ? line + "\n" : line));
  }

  function buildUpdatedIpynbJson(nbObj, cells) {
    const clone = JSON.parse(JSON.stringify(nbObj || { nbformat: 4, nbformat_minor: 0, metadata: {}, cells: [] }));
    if (!Array.isArray(clone.cells)) clone.cells = [];
    cells.forEach((c, idx) => {
      if (clone.cells[idx]) {
        clone.cells[idx].source = sourceToIpynbLines(c.source);
      } else {
        clone.cells[idx] = {
          cell_type: c.cellType || "code",
          metadata: {},
          source: sourceToIpynbLines(c.source),
          ...(c.cellType === "code" ? { execution_count: null, outputs: [] } : {})
        };
      }
    });
    return JSON.stringify(clone, null, 2);
  }

  function convertCellSourceToExecutablePython(rawSource) {
    const lines = String(rawSource || "").split(/\r?\n/);
    const converted = lines.map((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith("!")) {
        const cmd = trimmed.slice(1).trim();
        return `import subprocess as _sp; print(_sp.run(${JSON.stringify(cmd)}, shell=True, text=True, capture_output=True).stdout)`;
      }
      if (trimmed.startsWith("%")) {
        return `# [skipped magic] ${line}`;
      }
      return line;
    });
    return converted.join("\n");
  }

  function extractAllCodeCellsAsPython(cells) {
    const blocks = [];
    (cells || []).forEach((c, idx) => {
      if (c.cellType !== "code") return;
      const body = convertCellSourceToExecutablePython(c.source);
      if (body.trim()) {
        blocks.push(`# --- Cell ${idx + 1}: ${c.title} ---\n${body}`);
      }
    });
    return blocks.join("\n\n");
  }

  async function listPythonNotebooks(keywordArg = "") {
    const kw = String(keywordArg || ($("colabSearchInput")?.value || "")).trim();
    setStatus("⏳ Driveから .ipynb / .py 一覧を取得中...", null);
    const token = await getAccessToken();
    let q = "trashed = false and 'me' in owners and (" +
      "mimeType = 'application/vnd.google.colaboratory' or " +
      "mimeType = 'application/vnd.google.colab' or " +
      "name contains '.ipynb' or " +
      "name contains '.py'" +
      ")";
    if (kw) {
      const safe = kw.replace(/'/g, "\\'");
      q += ` and name contains '${safe}'`;
    }
    const url = `${DRIVE_FILES_API}?q=${encodeURIComponent(q)}&orderBy=modifiedTime%20desc&pageSize=80&fields=files(id,name,mimeType,modifiedTime,webViewLink)&supportsAllDrives=true&includeItemsFromAllDrives=true`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const msg = data.error ? `${data.error.code}: ${data.error.message}` : `HTTP ${resp.status}`;
      setStatus(`❌ 一覧取得エラー: ${msg}`, false);
      throw new Error(msg);
    }
    notebookFiles = Array.isArray(data.files) ? data.files : [];
    renderFileSelect();
    setStatus(`✅ Colab / Python ファイル ${notebookFiles.length}件を取得したよ！`, true);
    return notebookFiles;
  }

  function renderFileSelect() {
    const sel = $("colabFileSelect");
    if (!sel) return;
    if (notebookFiles.length === 0) {
      sel.innerHTML = `<option value="">（該当ファイルなし）</option>`;
      return;
    }
    sel.innerHTML = notebookFiles
      .map((f, idx) => {
        const icon = /\.py$/i.test(f.name) ? "🐍" : "📓";
        return `<option value="${idx}">${icon} ${f.name} (${String(f.modifiedTime || "").slice(0, 10)})</option>`;
      })
      .join("");
  }

  function renderCellSelect() {
    const sel = $("colabCellSelect");
    const editor = $("colabCodeEditor");
    const metaEl = $("colabCellMeta");
    if (!sel || !activeFile) return;

    if (!activeFile.cells || activeFile.cells.length === 0) {
      sel.innerHTML = `<option value="0">（セルなし）</option>`;
      if (editor) editor.value = "";
      if (metaEl) metaEl.textContent = "0行";
      return;
    }

    sel.innerHTML = activeFile.cells
      .map((c, idx) => {
        const icon = c.cellType === "code" ? "⚡" : c.cellType === "markdown" ? "📝" : "🐍";
        return `<option value="${idx}">[${idx + 1}] ${icon} ${c.title}</option>`;
      })
      .join("");

    if (activeCellIndex < 0 || activeCellIndex >= activeFile.cells.length) {
      activeCellIndex = 0;
    }
    sel.value = String(activeCellIndex);
    const cur = activeFile.cells[activeCellIndex];
    if (editor) editor.value = cur.source || "";
    if (metaEl) {
      const lines = (cur.source || "").split("\n").length;
      metaEl.textContent = `${cur.cellType} / ${lines}行 / ${(cur.source || "").length}文字`;
    }
  }

  async function loadPythonFileByIndex(idx) {
    const file = notebookFiles[idx];
    if (!file) {
      setStatus("⚠️ ファイルを選択してね", false);
      return null;
    }
    setStatus(`⏳ 「${file.name}」を読み込み中...`, null);
    const token = await getAccessToken();
    const url = `${DRIVE_FILES_API}/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const rawText = await resp.text();
    if (!resp.ok) {
      setStatus(`❌ 読込エラー: HTTP ${resp.status}`, false);
      throw new Error(`HTTP ${resp.status}: ${rawText.slice(0, 150)}`);
    }

    const isPy = /\.py$/i.test(file.name);
    if (isPy) {
      activeFile = {
        id: file.id,
        name: file.name,
        mimeType: file.mimeType,
        isIpynb: false,
        rawText,
        nbObj: null,
        cells: [{ index: 0, cellType: "code", title: file.name, source: rawText }]
      };
    } else {
      const parsed = parseIpynbCells(rawText);
      activeFile = {
        id: file.id,
        name: file.name,
        mimeType: file.mimeType,
        isIpynb: true,
        rawText,
        nbObj: parsed.nbObj,
        cells: parsed.cells
      };
    }
    activeCellIndex = 0;
    renderCellSelect();
    setStatus(`✅ 「${file.name}」(${activeFile.cells.length}セル) を読み込んだよ！`, true);
    return activeFile;
  }

  function syncEditorToActiveCell() {
    const editor = $("colabCodeEditor");
    if (!activeFile || !editor) return;
    const cur = activeFile.cells[activeCellIndex];
    if (!cur) return;
    cur.source = editor.value;
    cur.title = extractCellTitle(cur.source, cur.cellType, activeCellIndex);
  }

  async function savePythonFileToDrive() {
    if (!activeFile) {
      setStatus("⚠️ 先にファイルを読み込んでね", false);
      return null;
    }
    syncEditorToActiveCell();
    const ok = window.confirm(`Googleドライブの「${activeFile.name}」を上書き保存しますか？`);
    if (!ok) return null;

    setStatus(`⏳ 「${activeFile.name}」をDriveへ保存中...`, null);
    const token = await getAccessToken();
    const bodyText = activeFile.isIpynb
      ? buildUpdatedIpynbJson(activeFile.nbObj, activeFile.cells)
      : (activeFile.cells[0]?.source || "");
    const contentType = activeFile.isIpynb ? "application/json; charset=utf-8" : "text/x-python; charset=utf-8";

    const url = `${DRIVE_UPLOAD_API}/${encodeURIComponent(activeFile.id)}?uploadType=media&supportsAllDrives=true`;
    const resp = await fetch(url, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": contentType
      },
      body: bodyText
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const msg = data.error ? `${data.error.code}: ${data.error.message}` : `HTTP ${resp.status}`;
      setStatus(`❌ 保存エラー: ${msg}`, false);
      throw new Error(msg);
    }
    renderCellSelect();
    setStatus(`💾 「${activeFile.name}」をDriveへ保存したよ！`, true);
    return data;
  }

  async function createNewPythonFileOnDrive(fileNameArg = "", asIpynb = true) {
    const defaultName = asIpynb ? "myhome_new_notebook.ipynb" : "myhome_new_script.py";
    const fileName = String(fileNameArg || window.prompt("Driveに新規作成するファイル名を入力してね:", defaultName) || "").trim();
    if (!fileName) return null;

    const initialCode = "# @title 🚀 MyHome New Python Script\nimport sys\nprint('Hello from MyHome Sidebar! Python:', sys.version.split()[0])\n";
    const content = asIpynb
      ? JSON.stringify({
          nbformat: 4,
          nbformat_minor: 0,
          metadata: { colab: { provenance: [] } },
          cells: [{ cell_type: "code", execution_count: null, metadata: {}, outputs: [], source: sourceToIpynbLines(initialCode) }]
        }, null, 2)
      : initialCode;

    const token = await getAccessToken();
    const metadata = {
      name: fileName,
      mimeType: asIpynb ? "application/vnd.google.colaboratory" : "text/x-python"
    };
    const boundary = "myhome_colab_boundary_" + Date.now();
    const body =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\nContent-Type: ${asIpynb ? "application/json" : "text/plain"}; charset=UTF-8\r\n\r\n` +
      `${content}\r\n` +
      `--${boundary}--`;

    const resp = await fetch(`${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name,mimeType,modifiedTime,webViewLink`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": `multipart/related; boundary=${boundary}`
      },
      body
    });
    const created = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(created.error ? created.error.message : `HTTP ${resp.status}`);
    }
    await listPythonNotebooks();
    const idx = notebookFiles.findIndex((f) => f.id === created.id);
    if (idx >= 0) {
      const sel = $("colabFileSelect");
      if (sel) sel.value = String(idx);
      await loadPythonFileByIndex(idx);
    }
    setStatus(`✨ 新規作成完了: ${created.name}`, true);
    return created;
  }

  function parseMcpSseResponse(rawText) {
    const trimmed = String(rawText || "").trim();
    if (trimmed.startsWith("{")) {
      const direct = JSON.parse(trimmed);
      if (direct.error) throw new Error(JSON.stringify(direct.error));
      const res = direct.result || direct;
      const st = res.structuredContent || res;
      return {
        stdout: st.stdout || "",
        isError: Boolean(res.isError),
        structuredContent: st,
        raw: direct
      };
    }
    let finalResult = null;
    let progressStdout = "";
    let rpcError = null;
    trimmed.split(/\r?\n/).forEach((line) => {
      const t = line.trim();
      if (!t.startsWith("data:")) return;
      const chunk = t.slice(5).trim();
      if (!chunk) return;
      try {
        const parsed = JSON.parse(chunk);
        if (parsed.method === "notifications/progress" && parsed.params?.message) {
          progressStdout += parsed.params.message;
        }
        if (parsed.error) rpcError = parsed.error;
        if (parsed.result) finalResult = parsed.result;
      } catch (_) {}
    });
    if (rpcError) throw new Error(JSON.stringify(rpcError));
    const st = finalResult?.structuredContent || {};
    let stdout = st.stdout || "";
    if (!stdout && Array.isArray(finalResult?.content) && finalResult.content[0]?.text) {
      const txt = finalResult.content[0].text;
      try {
        const inner = JSON.parse(txt);
        stdout = inner.stdout || inner.text || txt;
      } catch (_) {
        stdout = txt;
      }
    }
    if (!stdout && progressStdout) stdout = progressStdout;
    return {
      stdout: String(stdout || "").replace(/\r?\n$/, ""),
      isError: Boolean(finalResult?.isError),
      structuredContent: st
    };
  }

  async function callColabMcpRpc(token, projectNumber, rpcPayload) {
    const resp = await fetch(COLAB_MCP_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        "x-goog-user-project": String(projectNumber || "338260604589")
      },
      body: JSON.stringify(rpcPayload)
    });
    const rawText = await resp.text();
    if (!resp.ok) {
      throw new Error(`Colab MCP HTTP ${resp.status}: ${rawText.slice(0, 220)}`);
    }
    return parseMcpSseResponse(rawText);
  }

  function generateUuid4() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function extractRuntimeName(mcpRes) {
    if (!mcpRes) return "";
    if (mcpRes.structuredContent?.name) return mcpRes.structuredContent.name;
    if (mcpRes.stdout) {
      try {
        const parsed = JSON.parse(mcpRes.stdout);
        if (parsed && parsed.name) return parsed.name;
      } catch (_) {}
    }
    return "";
  }

  async function pickEligibleRuntimeSpec(token, projectNumber) {
    const defaultCpuSpec = { variant: "VARIANT_CPU", accelerator: "NONE", shape: "SHAPE_STANDARD" };
    try {
      const specsRes = await callColabMcpRpc(token, projectNumber, {
        jsonrpc: "2.0",
        id: 21,
        method: "tools/call",
        params: { name: "list_runtime_specs", arguments: {} }
      });
      const specs = specsRes?.structuredContent?.runtimeSpecs || [];
      const eligible = specs.filter((s) => s && s.eligible && s.key);
      const cpuStandard = eligible.find(
        (s) => s.key.variant === "VARIANT_CPU" && s.key.shape === "SHAPE_STANDARD"
      );
      if (cpuStandard) return cpuStandard.key;
      if (eligible.length > 0) return eligible[0].key;
    } catch (_) {}
    return defaultCpuSpec;
  }

  async function runPythonViaColabMcpDirect(pyCode) {
    const prefs = loadPrefs();
    const projectNumber = ($("colabProjectNumberInput")?.value || prefs.projectNumber || "338260604589").trim();
    savePrefs({ projectNumber });
    const token = await getAccessToken();

    setOutput("⏳ Colab MCP ランタイムを確認中...");
    const listRes = await callColabMcpRpc(token, projectNumber, {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "list_runtimes", arguments: {} }
    });
    const runtimes = listRes?.structuredContent?.runtimes || [];
    let runtimeName = runtimes[0]?.name || "";

    if (!runtimeName) {
      setOutput("⏳ 稼働中ランタイムがないため list_runtime_specs → create_runtime 中...");
      const runtimeSpec = await pickEligibleRuntimeSpec(token, projectNumber);
      const createRes = await callColabMcpRpc(token, projectNumber, {
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: "create_runtime",
          arguments: {
            runtime: { runtimeSpec },
            requestId: generateUuid4()
          }
        }
      });
      if (createRes.isError) {
        throw new Error(`create_runtime 失敗: ${createRes.stdout || JSON.stringify(createRes)}`);
      }
      runtimeName = extractRuntimeName(createRes);
      if (!runtimeName) throw new Error("ランタイム名を取得できませんでした");
    }

    setOutput(`⏳ [${runtimeName}] で Python 実行中...`);
    const execRes = await callColabMcpRpc(token, projectNumber, {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "execute_code",
        arguments: { runtime: runtimeName, code: String(pyCode || "") }
      }
    });
    if (execRes.isError) {
      setOutput(`❌ 実行エラー:\n${execRes.stdout}`, true);
    } else {
      setOutput(execRes.stdout || "（出力なし / 実行完了）", false);
    }
    return execRes;
  }

  async function runPythonViaGasBridge(pyCode) {
    if (!window.myhomeGasApi || typeof window.myhomeGasApi.runFunctionDirect !== "function") {
      throw new Error("GAS APIプラグインが準備できていません");
    }
    const scriptId = ($("cfgGasScriptId")?.value || "").trim();
    if (!scriptId) {
      throw new Error("GAS 経由実行には「⚡ GAS API」側の Script ID が必要だよ！");
    }
    const prefs = loadPrefs();
    const fnName = ($("colabGasFuncInput")?.value || prefs.gasFuncName || "runPythonOnColabMcp").trim();
    savePrefs({ gasFuncName: fnName });

    setOutput(`⏳ GAS (${fnName}) 経由で Colab Python 実行中...`);
    const res = await window.myhomeGasApi.runFunctionDirect({
      scriptId,
      functionName: fnName,
      parameters: [String(pyCode || "")],
      devMode: true
    });
    const outText = typeof res === "object" && res !== null && "stdout" in res
      ? res.stdout
      : (typeof res === "string" ? res : JSON.stringify(res, null, 2));
    setOutput(outText || "（出力なし / GAS経由実行完了）", false);
    return res;
  }

  async function runActivePythonCode(allCells = false) {
    if (activeFile) syncEditorToActiveCell();
    const editorVal = ($("colabCodeEditor")?.value || "").trim();
    let pyCode = "";
    if (allCells && activeFile) {
      pyCode = extractAllCodeCellsAsPython(activeFile.cells);
    } else {
      pyCode = convertCellSourceToExecutablePython(editorVal);
    }
    if (!pyCode.trim()) {
      setStatus("⚠️ 実行するPythonコードが空だよ", false);
      return null;
    }

    const mode = ($("colabExecModeSelect")?.value || loadPrefs().execMode || "mcp_direct");
    savePrefs({ execMode: mode });
    setStatus(`🚀 Python 実行中 (${mode === "gas_bridge" ? "GAS経由" : "Colab MCP直結"})...`, null);

    try {
      const res = mode === "gas_bridge"
        ? await runPythonViaGasBridge(pyCode)
        : await runPythonViaColabMcpDirect(pyCode);
      setStatus("✅ Python 実行完了！", true);
      return res;
    } catch (err) {
      setStatus(`❌ 実行エラー: ${err.message}`, false);
      setOutput(`❌ エラー:\n${err.message}\n\n💡 ヒント: Colab MCP直結で401が出る場合は、実行ルートを「GAS経由 (runPythonOnColabMcp)」に切り替えるとGAS側の認証ですぐ動くよ！`, true);
      throw err;
    }
  }

  function registerActiveNotebookToDuckDb() {
    if (!activeFile) {
      setStatus("⚠️ 先にファイルを読み込んでね", false);
      return 0;
    }
    syncEditorToActiveCell();
    if (!window.myhomeCsvPlugin || typeof window.myhomeCsvPlugin.upsertTableRows !== "function") {
      setStatus("⚠️ DuckDB CSVプラグインが見つかりません", false);
      return 0;
    }
    const rows = activeFile.cells.map((c, idx) => ({
      file_id: activeFile.id,
      file_name: activeFile.name,
      cell_index: String(idx + 1),
      cell_type: c.cellType,
      cell_title: c.title,
      code_preview: String(c.source || "").replace(/\s+/g, " ").slice(0, 220),
      updated_at: new Date().toISOString()
    }));
    const count = window.myhomeCsvPlugin.upsertTableRows(
      "colab_notebooks_catalog",
      ["file_id", "file_name", "cell_index", "cell_type", "cell_title", "code_preview", "updated_at"],
      rows,
      ["file_id", "cell_index"]
    );
    setStatus(`🦆 「${activeFile.name}」の ${rows.length}セルを DuckDB (colab_notebooks_catalog) へ登録したよ！`, true);
    return count;
  }

  function sendPythonCodeToChat() {
    if (activeFile) syncEditorToActiveCell();
    const code = ($("colabCodeEditor")?.value || "").trim();
    if (!code) {
      setStatus("⚠️ エディタが空だよ", false);
      return;
    }
    const chatInput = $("chatInput");
    if (chatInput) {
      const label = activeFile ? `${activeFile.name} [Cell ${activeCellIndex + 1}]` : "Pythonコード";
      chatInput.value = `【Colab Python 相談: ${label}】\n以下のPythonコードを改善・解説して！\n\n\`\`\`python\n${code}\n\`\`\``;
      document.querySelector('.tab-btn[data-tab="chat"]')?.click();
      chatInput.focus();
    }
  }

  function bindUI() {
    const prefs = loadPrefs();
    const projInp = $("colabProjectNumberInput");
    const modeSel = $("colabExecModeSelect");
    const gasFnInp = $("colabGasFuncInput");
    if (projInp) projInp.value = prefs.projectNumber;
    if (modeSel) modeSel.value = prefs.execMode;
    if (gasFnInp) gasFnInp.value = prefs.gasFuncName;

    $("colabListBtn")?.addEventListener("click", () => listPythonNotebooks().catch(() => {}));
    $("colabLoadBtn")?.addEventListener("click", () => {
      const idx = parseInt($("colabFileSelect")?.value || "-1", 10);
      if (idx >= 0) loadPythonFileByIndex(idx).catch(() => {});
    });
    $("colabFileSelect")?.addEventListener("change", () => {
      const idx = parseInt($("colabFileSelect")?.value || "-1", 10);
      if (idx >= 0) loadPythonFileByIndex(idx).catch(() => {});
    });
    $("colabCellSelect")?.addEventListener("change", () => {
      syncEditorToActiveCell();
      activeCellIndex = parseInt($("colabCellSelect")?.value || "0", 10);
      renderCellSelect();
    });
    $("colabSaveDriveBtn")?.addEventListener("click", () => savePythonFileToDrive().catch(() => {}));
    $("colabNewIpynbBtn")?.addEventListener("click", () => createNewPythonFileOnDrive("", true).catch(() => {}));
    $("colabRunCellBtn")?.addEventListener("click", () => runActivePythonCode(false).catch(() => {}));
    $("colabRunAllBtn")?.addEventListener("click", () => runActivePythonCode(true).catch(() => {}));
    $("colabRegisterDuckBtn")?.addEventListener("click", registerActiveNotebookToDuckDb);
    $("colabSendToChatBtn")?.addEventListener("click", sendPythonCodeToChat);
  }

  window.myhomeColabPython = {
    getActiveFile: () => activeFile,
    getNotebookFiles: () => [...notebookFiles],
    parseIpynbCells,
    buildUpdatedIpynbJson,
    convertCellSourceToExecutablePython,
    extractAllCodeCellsAsPython,
    listPythonNotebooks,
    loadPythonFileByIndex,
    savePythonFileToDrive,
    runActivePythonCode,
    runPythonViaColabMcpDirect,
    runPythonViaGasBridge
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindUI);
  } else {
    bindUI();
  }
})();
