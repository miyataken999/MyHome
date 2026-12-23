/* ==================== MyHome GAS API & OAuth2 自動更新プラグイン (v3.8.4) ==================== */
(function () {
  const CONFIG_STORAGE_KEY = "myhome_ext_config_v2";
  const FUNC_ARGS_HISTORY_KEY = "myhome_gas_func_args_history_v1";

  let cachedAccessToken = "";
  let cachedExpiresAt = 0;
  let currentProjectFiles = [];
  let currentSelectedFnMeta = null;
  let funcArgsHistory = {};
  let gasViewMode = "split";
  let gasSandboxReady = false;
  const openedGasPreviewWindows = new Set();
  let pendingGasPreviewHtml = "<p style='padding:12px;font-family:sans-serif;color:#64748b;'>GASファイルを取得するとここにプレビューが表示されます。</p>";

  function escapeHtmlForPreview(raw) {
    return String(raw || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function postHtmlToGasPreview(html) {
    pendingGasPreviewHtml = String(html || "");
    const frame = document.getElementById("gasPreviewFrame");
    if (frame && frame.contentWindow) {
      try {
        frame.contentWindow.postMessage({ type: "MYHOME_SANDBOX_RENDER", html: pendingGasPreviewHtml }, "*");
      } catch (_) {}
    }
    openedGasPreviewWindows.forEach((win) => {
      if (!win || win.closed) {
        openedGasPreviewWindows.delete(win);
        return;
      }
      try {
        win.postMessage({ type: "MYHOME_SANDBOX_RENDER", html: pendingGasPreviewHtml }, "*");
      } catch (_) {}
    });
  }

  window.addEventListener("message", async (event) => {
    const data = event && event.data;
    if (!data || typeof data !== "object") return;
    const gasFrame = document.getElementById("gasPreviewFrame");
    const hubFrame = document.getElementById("hubPreviewFrame");
    const isOpenedGasTab = openedGasPreviewWindows.has(event.source);
    const isKnownPreview =
      (gasFrame && event.source === gasFrame.contentWindow) ||
      (hubFrame && event.source === hubFrame.contentWindow) ||
      isOpenedGasTab;

    if (data.type === "MYHOME_SANDBOX_READY") {
      if (isOpenedGasTab && event.source && !event.source.closed) {
        try {
          event.source.postMessage({ type: "MYHOME_SANDBOX_RENDER", html: pendingGasPreviewHtml }, "*");
        } catch (_) {}
        return;
      }
      if (!gasFrame || event.source === gasFrame.contentWindow) {
        gasSandboxReady = true;
        if (pendingGasPreviewHtml) {
          postHtmlToGasPreview(pendingGasPreviewHtml);
        }
      }
      return;
    }

    if (!isKnownPreview || !event.source) return;

    if (data.type === "MYHOME_GAS_PREVIEW_CALL") {
      const idInput = document.getElementById("cfgGasScriptId");
      const scriptId = String((idInput && idInput.value) || "").trim();
      const fnName = String(data.fnName || "").trim();
      const args = Array.isArray(data.args) ? data.args : [];
      try {
        if (!scriptId) {
          throw new Error("GAS Script ID が未設定です（母艦のGASタブでプロジェクトを選択または入力してください）");
        }
        const res = await runGasFunction(scriptId, fnName, args);
        if (!res) {
          throw new Error("GAS 関数の呼び出しに失敗しました");
        }
        if (res.error) {
          const msg = res.error.message || JSON.stringify(res.error);
          throw new Error(msg);
        }
        const resultVal = res.response && "result" in res.response ? res.response.result : res;
        event.source.postMessage({
          type: "MYHOME_GAS_PREVIEW_RESULT",
          reqId: data.reqId,
          result: resultVal
        }, "*");
      } catch (err) {
        event.source.postMessage({
          type: "MYHOME_GAS_PREVIEW_RESULT",
          reqId: data.reqId,
          error: err && err.message ? err.message : String(err)
        }, "*");
      }
      return;
    }

    if (data.type === "MYHOME_BRIDGE_CALL") {
      const action = String(data.action || "");
      const payload = data.payload && typeof data.payload === "object" ? data.payload : {};
      try {
        let result = null;
        if (action === "ping") {
          result = { ok: true, version: "3.8.9" };
        } else if (action === "getActiveTab") {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          const t = tabs && tabs[0] ? tabs[0] : null;
          result = t ? { id: t.id, title: t.title || "", url: t.url || "" } : null;
        } else if (action === "captureTab") {
          result = await chrome.tabs.captureVisibleTab(null, { format: "png" });
        } else if (action === "callGas") {
          const idInput = document.getElementById("cfgGasScriptId");
          const scriptId = String(payload.scriptId || (idInput && idInput.value) || "").trim();
          const fnName = String(payload.fnName || "").trim();
          const args = Array.isArray(payload.args) ? payload.args : [];
          if (!scriptId || !fnName) {
            throw new Error("scriptId と fnName が必要です");
          }
          const res = await runGasFunction(scriptId, fnName, args);
          if (!res) throw new Error("GAS 呼び出しに失敗しました");
          if (res.error) throw new Error(res.error.message || JSON.stringify(res.error));
          result = res.response && "result" in res.response ? res.response.result : res;
        } else {
          throw new Error("未対応のブリッジアクションです: " + action);
        }
        event.source.postMessage({
          type: "MYHOME_BRIDGE_RESULT",
          reqId: data.reqId,
          result
        }, "*");
      } catch (err) {
        event.source.postMessage({
          type: "MYHOME_BRIDGE_RESULT",
          reqId: data.reqId,
          error: err && err.message ? err.message : String(err)
        }, "*");
      }
    }
  });

  function applyGasViewMode() {
    const workspace = document.getElementById("gasWorkspace");
    const codePane = document.getElementById("gasCodePane");
    const prevPane = document.getElementById("gasPreviewPane");
    if (!workspace || !codePane || !prevPane) return;

    workspace.dataset.mode = gasViewMode;
    codePane.style.display = gasViewMode === "preview" ? "none" : "flex";
    prevPane.style.display = gasViewMode === "code" ? "none" : "flex";

    document.querySelectorAll(".gas-mode-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-gas-mode") === gasViewMode);
    });
  }

  function renderGasFilePreview(fileObj) {
    const labelEl = document.getElementById("gasActiveFileLabel");
    const metaEl = document.getElementById("gasEditorMeta");
    const prevTitleEl = document.getElementById("gasPreviewTitle");

    if (!fileObj) {
      if (labelEl) labelEl.textContent = "未取得";
      if (metaEl) metaEl.textContent = "0行 / 0文字";
      if (prevTitleEl) prevTitleEl.textContent = "👁️ Preview（HTMLライブ描画 / GS・JSON安全表示）";
      postHtmlToGasPreview("<p style='padding:12px;font-family:sans-serif;color:#64748b;'>ファイルが選択されていません。</p>");
      return;
    }

    const source = String(fileObj.source || "");
    const lineCount = source ? source.split(/\r?\n/).length : 0;
    const charCount = source.length;
    const ext = fileObj.type === "HTML" ? ".html" : fileObj.type === "JSON" ? ".json" : ".gs";
    const dispName = `${fileObj.name}${String(fileObj.name || "").includes(".") ? "" : ext}`;

    if (labelEl) labelEl.textContent = `${dispName} [${fileObj.type || "GS"}]`;
    if (metaEl) metaEl.textContent = `${lineCount}行 / ${charCount}文字`;

    if (fileObj.type === "HTML") {
      if (prevTitleEl) prevTitleEl.textContent = `👁️ HTMLライブプレビュー (${dispName})`;
      postHtmlToGasPreview(source || "<p style='padding:12px;font-family:sans-serif;color:#64748b;'>HTMLが空です</p>");
      return;
    }

    const fnCount = fileObj.type === "SERVER_JS" ? parseGasFunctionsFromSource(source).length : 0;
    if (prevTitleEl) prevTitleEl.textContent = `👁️ 安全コードプレビュー (${dispName})`;

    const safeCodeHtml = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8" />
<style>
  body { margin: 0; padding: 10px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #0f172a; color: #e2e8f0; }
  .bar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 8px; padding-bottom: 6px; border-bottom: 1px solid #334155; font-size: 11px; }
  .badge { background: #1e293b; color: #7dd3fc; border: 1px solid #334155; border-radius: 999px; padding: 2px 8px; font-weight: 700; }
  .badge-fn { color: #6ee7b7; }
  pre { margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; line-height: 1.5; white-space: pre-wrap; word-break: break-word; color: #f8fafc; }
</style>
</head>
<body>
  <div class="bar">
    <span class="badge">${escapeHtmlForPreview(dispName)}</span>
    <span class="badge">${escapeHtmlForPreview(fileObj.type || "SERVER_JS")}</span>
    <span class="badge">${lineCount}行 / ${charCount}文字</span>
    ${fileObj.type === "SERVER_JS" ? `<span class="badge badge-fn">⚡ 関数 ${fnCount}個</span>` : ""}
  </div>
  <pre>${escapeHtmlForPreview(source)}</pre>
</body>
</html>`;
    postHtmlToGasPreview(safeCodeHtml);
  }

  function loadFuncArgsHistory() {
    try {
      chrome.storage.local.get([FUNC_ARGS_HISTORY_KEY], (res) => {
        if (res && res[FUNC_ARGS_HISTORY_KEY] && typeof res[FUNC_ARGS_HISTORY_KEY] === "object") {
          funcArgsHistory = res[FUNC_ARGS_HISTORY_KEY];
        }
      });
    } catch (_) {}
  }

  function saveFuncArgsHistory(scriptId, funcName, params) {
    if (!scriptId || !funcName) return;
    const key = `${scriptId}::${funcName}`;
    funcArgsHistory[key] = params;
    try {
      chrome.storage.local.set({ [FUNC_ARGS_HISTORY_KEY]: funcArgsHistory });
    } catch (_) {}
  }

  function getSavedFuncArgs(scriptId, funcName) {
    const key = `${scriptId}::${funcName}`;
    return Array.isArray(funcArgsHistory[key]) ? funcArgsHistory[key] : null;
  }

  function setGasAuthStatus(msg, ok) {
    const el = document.getElementById("gasAuthStatus");
    if (!el) return;
    el.textContent = msg;
    el.style.color = ok === true ? "#047857" : ok === false ? "#b91c1c" : "var(--muted)";
  }

  function setGasResultBox(text, isError) {
    const box = document.getElementById("gasApiResultBox");
    if (!box) return;
    box.textContent = text;
    box.style.borderColor = isError ? "#fca5a5" : "#cbd5e1";
    box.style.color = isError ? "#991b1b" : "#0f172a";
  }

  /* -------------------- 関数アウトライン抽出 & 動的引数UI -------------------- */
  function parseGasFunctionsFromSource(source) {
    const text = String(source || "");
    const results = [];
    const seen = new Set();
    const fnRegex = /(?:\/\*\*([\s\S]*?)\*\/\s*)?(?:async\s+)?function\s+([a-zA-Z0-9_$]+)\s*\(([^)]*)\)/g;
    let match;

    while ((match = fnRegex.exec(text)) !== null) {
      const jsdoc = match[1] || "";
      const fnName = match[2];
      const rawParams = (match[3] || "").trim();
      if (!fnName || seen.has(fnName)) continue;
      seen.add(fnName);

      const paramMetaMap = {};
      const paramDocRegex = /@param\s+\{([^}]+)\}\s+([a-zA-Z0-9_$]+)\s*(?:-?\s*(.*))?/g;
      let pm;
      while ((pm = paramDocRegex.exec(jsdoc)) !== null) {
        paramMetaMap[pm[2]] = {
          type: String(pm[1] || "string").trim().toLowerCase(),
          desc: String(pm[3] || "").trim()
        };
      }

      const params = rawParams
        ? rawParams
            .split(",")
            .map((part) => {
              const eqIdx = part.indexOf("=");
              const name = (eqIdx >= 0 ? part.slice(0, eqIdx) : part).trim();
              const defaultExpr = eqIdx >= 0 ? part.slice(eqIdx + 1).trim() : "";
              if (!name) return null;
              const docMeta = paramMetaMap[name] || {};
              let inferredType = docMeta.type || "string";
              if (!docMeta.type && defaultExpr) {
                if (/^-?\d+(\.\d+)?$/.test(defaultExpr)) inferredType = "number";
                else if (defaultExpr === "true" || defaultExpr === "false") inferredType = "boolean";
                else if (defaultExpr.startsWith("{") || defaultExpr.startsWith("[")) inferredType = "json";
              }
              return {
                name,
                type: inferredType,
                desc: docMeta.desc || "",
                defaultExpr
              };
            })
            .filter(Boolean)
        : [];

      results.push({
        name: fnName,
        rawParams,
        params
      });
    }
    return results;
  }

  function coerceArgValue(rawStr, typeHint) {
    const t = String(typeHint || "string").toLowerCase();
    if (t.includes("number") || t.includes("int") || t.includes("float")) {
      if (rawStr === "") return 0;
      const num = Number(rawStr);
      return Number.isNaN(num) ? rawStr : num;
    }
    if (t.includes("bool")) {
      return rawStr === true || rawStr === "true";
    }
    if (t.includes("object") || t.includes("array") || t.includes("json")) {
      const trimmed = String(rawStr || "").trim();
      if (!trimmed) return {};
      try {
        return JSON.parse(trimmed);
      } catch (_) {
        return rawStr;
      }
    }
    return rawStr;
  }

  function formatValueForInput(val, typeHint) {
    if (val === undefined || val === null) return "";
    if (typeof val === "object") {
      try {
        return JSON.stringify(val);
      } catch (_) {
        return String(val);
      }
    }
    return String(val);
  }

  function syncDynamicInputsToJson() {
    const container = document.getElementById("gasDynamicArgsBox");
    const prmInput = document.getElementById("cfgGasRunParams");
    if (!container || !prmInput || !currentSelectedFnMeta) return;

    const args = currentSelectedFnMeta.params.map((p) => {
      const el = container.querySelector(`[data-gas-arg="${p.name}"]`);
      if (!el) return "";
      if (el.type === "checkbox") return el.checked;
      return coerceArgValue(el.value, p.type);
    });
    prmInput.value = JSON.stringify(args);
  }

  function syncJsonToDynamicInputs() {
    const container = document.getElementById("gasDynamicArgsBox");
    const prmInput = document.getElementById("cfgGasRunParams");
    if (!container || !prmInput || !currentSelectedFnMeta) return;
    const raw = prmInput.value.trim();
    if (!raw) return;

    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      currentSelectedFnMeta.params.forEach((p, idx) => {
        const el = container.querySelector(`[data-gas-arg="${p.name}"]`);
        if (!el || idx >= parsed.length) return;
        if (el.type === "checkbox") {
          el.checked = Boolean(parsed[idx]);
        } else {
          el.value = formatValueForInput(parsed[idx], p.type);
        }
      });
    } catch (_) {
      // 編集中の一時的なJSON構文エラーは無視
    }
  }

  function renderDynamicGasArgInputs(fnMeta, initialArgs) {
    const wrap = document.getElementById("gasDynamicArgsWrap");
    const container = document.getElementById("gasDynamicArgsBox");
    const prmInput = document.getElementById("cfgGasRunParams");
    if (!wrap || !container) return;

    container.innerHTML = "";
    if (!fnMeta) {
      wrap.style.display = "none";
      return;
    }

    wrap.style.display = "block";
    if (!fnMeta.params || fnMeta.params.length === 0) {
      const emptyNote = document.createElement("div");
      emptyNote.style.cssText = "font-size:11px; color:var(--muted);";
      emptyNote.textContent = `✅ ${fnMeta.name}() は引数なしです。そのまま「▶️ 実行」できます。`;
      container.appendChild(emptyNote);
      if (prmInput) prmInput.value = "[]";
      return;
    }

    const initialValues = fnMeta.params.map((p, idx) => {
      if (Array.isArray(initialArgs) && idx < initialArgs.length) {
        return initialArgs[idx];
      }
      if (p.defaultExpr) {
        const cleaned = p.defaultExpr.replace(/^['"]|['"]$/g, "");
        return coerceArgValue(cleaned, p.type);
      }
      return coerceArgValue("", p.type);
    });

    fnMeta.params.forEach((p, idx) => {
      const fieldRow = document.createElement("div");
      fieldRow.style.cssText = "display:flex; flex-direction:column; gap:2px; margin-bottom:6px;";

      const lbl = document.createElement("label");
      lbl.style.cssText = "font-size:11px; font-weight:600; color:var(--text); margin:0;";
      lbl.textContent = `${p.name} (${p.type})${p.desc ? ` — ${p.desc}` : ""}`;
      fieldRow.appendChild(lbl);

      let inputEl;
      if (p.type.includes("bool")) {
        inputEl = document.createElement("input");
        inputEl.type = "checkbox";
        inputEl.checked = Boolean(initialValues[idx]);
        inputEl.style.cssText = "width:auto; align-self:flex-start;";
        inputEl.addEventListener("change", syncDynamicInputsToJson);
      } else {
        inputEl = document.createElement("input");
        inputEl.type = p.type.includes("number") || p.type.includes("int") ? "number" : "text";
        inputEl.value = formatValueForInput(initialValues[idx], p.type);
        inputEl.placeholder = p.type.includes("json") || p.type.includes("object") || p.type.includes("array")
          ? '{"key":"value"}'
          : `${p.name} の値を入力`;
        inputEl.style.cssText = "width:100%; font-size:11px; padding:4px 6px;";
        inputEl.addEventListener("input", syncDynamicInputsToJson);
      }
      inputEl.setAttribute("data-gas-arg", p.name);
      fieldRow.appendChild(inputEl);
      container.appendChild(fieldRow);
    });

    if (prmInput) {
      prmInput.value = JSON.stringify(initialValues);
    }
  }

  function selectGasFunctionForTest(fnMeta, autoRun = false) {
    currentSelectedFnMeta = fnMeta;

    const idInput = document.getElementById("cfgGasScriptId");
    const projSel = document.getElementById("cfgGasProjectSelect");
    const fnInput = document.getElementById("cfgGasRunFuncName");

    if (idInput && !idInput.value.trim() && projSel && projSel.value) {
      idInput.value = projSel.value;
    }
    const scriptId = idInput ? idInput.value.trim() : "";

    if (fnInput) {
      fnInput.value = fnMeta.name;
    }

    const listEl = document.getElementById("gasFuncOutlineList");
    if (listEl) {
      listEl.querySelectorAll("button[data-fn-name]").forEach((btn) => {
        const active = btn.getAttribute("data-fn-name") === fnMeta.name;
        btn.style.background = active ? "#2a9d8f" : "#ffffff";
        btn.style.color = active ? "#ffffff" : "#1e293b";
        btn.style.borderColor = active ? "#1f7a6f" : "#cbd5e1";
      });
    }

    const savedArgs = getSavedFuncArgs(scriptId, fnMeta.name);
    renderDynamicGasArgInputs(fnMeta, savedArgs);

    setGasResultBox(
      `⚡ 関数「${fnMeta.name}」を選択しました（Script ID: ${scriptId || "未設定"}）。\n引数を調整して「▶️ 実行」を押してね！`,
      false
    );

    if (autoRun && scriptId) {
      runGasFunction().catch(() => {});
    }
  }

  function renderGasFuncOutline(fileObj) {
    const wrap = document.getElementById("gasFuncOutlineWrap");
    const listEl = document.getElementById("gasFuncOutlineList");
    if (!wrap || !listEl) return;

    listEl.innerHTML = "";
    if (!fileObj || (fileObj.type && fileObj.type !== "SERVER_JS")) {
      wrap.style.display = "block";
      const msg = document.createElement("span");
      msg.style.cssText = "font-size:11px; color:var(--muted);";
      msg.textContent = "（このファイル種別には実行可能な GAS 関数はありません）";
      listEl.appendChild(msg);
      return;
    }

    const functions = parseGasFunctionsFromSource(fileObj.source || "");
    wrap.style.display = "block";
    if (functions.length === 0) {
      const msg = document.createElement("span");
      msg.style.cssText = "font-size:11px; color:var(--muted);";
      msg.textContent = "（関数が見つかりませんでした）";
      listEl.appendChild(msg);
      return;
    }

    functions.forEach((fnMeta) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-fn-name", fnMeta.name);
      btn.textContent = `⚡ ${fnMeta.name}(${fnMeta.rawParams})`;
      btn.title = "クリックで Script ID・関数名・引数入力欄を自動セット（Shift+クリックで即実行）";
      btn.style.cssText =
        "font-size:11px; padding:3px 8px; border-radius:999px; border:1px solid #cbd5e1; background:#ffffff; color:#1e293b; cursor:pointer; font-family:monospace;";
      btn.addEventListener("click", (ev) => {
        selectGasFunctionForTest(fnMeta, ev.shiftKey);
      });
      listEl.appendChild(btn);
    });
  }

  async function readOAuthCredentials() {
    const stored = await new Promise((resolve) => {
      chrome.storage.local.get([CONFIG_STORAGE_KEY], (res) => {
        resolve((res && res[CONFIG_STORAGE_KEY]) || {});
      });
    });
    const clientIdEl = document.getElementById("cfgOauthClientId");
    const clientSecretEl = document.getElementById("cfgOauthClientSecret");
    const refreshTokenEl = document.getElementById("cfgOauthRefreshToken");

    const clientId = (clientIdEl && clientIdEl.value.trim()) || String(stored.oauthClientId || "").trim();
    const clientSecret = (clientSecretEl && clientSecretEl.value.trim()) || String(stored.oauthClientSecret || "").trim();
    const refreshToken = (refreshTokenEl && refreshTokenEl.value.trim()) || String(stored.oauthRefreshToken || "").trim();

    return { clientId, clientSecret, refreshToken };
  }

  async function getGoogleAccessTokenAuto(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && cachedAccessToken && now < cachedExpiresAt - 60000) {
      return cachedAccessToken;
    }

    const { clientId, clientSecret, refreshToken } = await readOAuthCredentials();
    if (!clientId || !clientSecret || !refreshToken) {
      throw new Error("Client ID / Client Secret / Refresh Token の3つを入力・保存してください。");
    }

    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token"
    });

    const resp = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString()
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.access_token) {
      const errDetail = data.error_description || data.error || `HTTP ${resp.status}`;
      throw new Error(`トークン更新失敗: ${errDetail}`);
    }

    cachedAccessToken = data.access_token;
    const expiresInSec = Number(data.expires_in) || 3599;
    cachedExpiresAt = now + expiresInSec * 1000;
    return cachedAccessToken;
  }

  async function testOAuthToken() {
    setGasAuthStatus("⏳ Access Token を更新中...", null);
    try {
      const token = await getGoogleAccessTokenAuto(true);
      const mins = Math.max(1, Math.round((cachedExpiresAt - Date.now()) / 60000));
      setGasAuthStatus(`✅ Token取得成功（有効期限: 約${mins}分 / 末尾: ...${token.slice(-6)}）`, true);
      setGasResultBox("OAuth2 Access Token の取得と自動キャッシュに成功しました！このまま GAS API を利用できます。", false);
    } catch (err) {
      setGasAuthStatus(`❌ ${err.message}`, false);
      setGasResultBox(`❌ エラー:\n${err.message}`, true);
    }
  }


  const CUSTOM_GAS_PROJECTS_KEY = "myhome_custom_gas_projects_v1";

  function extractGasScriptId(rawInput) {
    const raw = String(rawInput || "").trim();
    if (!raw) return "";
    const m = raw.match(/\/d\/([a-zA-Z0-9_-]{20,})/) || raw.match(/projects\/([a-zA-Z0-9_-]{20,})/);
    if (m && m[1]) return m[1];
    return raw;
  }

  function loadCustomGasProjects() {
    try {
      const raw = localStorage.getItem(CUSTOM_GAS_PROJECTS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveCustomGasProject(proj) {
    if (!proj || !proj.id) return loadCustomGasProjects();
    const list = loadCustomGasProjects();
    const idx = list.findIndex((p) => p.id === proj.id);
    const entry = {
      id: proj.id,
      name: proj.name || `GAS (${proj.id.slice(0, 10)}...)`,
      parentId: proj.parentId || "",
      sourceType: proj.parentId ? "container" : (proj.sourceType || "direct"),
      modifiedTime: proj.modifiedTime || new Date().toISOString(),
      webViewLink: proj.webViewLink || `https://script.google.com/d/${encodeURIComponent(proj.id)}/edit`,
      fileCount: proj.fileCount || 0,
      filesSummary: proj.filesSummary || ""
    };
    if (idx >= 0) list[idx] = { ...list[idx], ...entry };
    else list.unshift(entry);
    try {
      localStorage.setItem(CUSTOM_GAS_PROJECTS_KEY, JSON.stringify(list.slice(0, 100)));
    } catch (_) {}
    return list;
  }

  function upsertGasProjectsToCsvTable(projectsList) {
    const plugin = window.myhomeCsvPlugin;
    if (!plugin || typeof plugin.registerCsvText !== "function") {
      throw new Error("テーブル管理プラグイン（duckdb_csv_plugin）が利用できません");
    }
    const tableName = "gas_projects";
    const cols = ["script_id", "name", "source_type", "parent_id", "file_count", "files_summary", "updated_at", "editor_url"];
    let existing = plugin.getTableData(tableName);
    if (!existing) {
      plugin.registerCsvText(tableName, cols.join(",") + "\n", "gas_api_registry");
      existing = plugin.getTableData(tableName);
    }
    const rows = existing && Array.isArray(existing.rows) ? existing.rows : [];
    let added = 0;
    let updated = 0;
    (projectsList || []).forEach((p) => {
      if (!p || !p.id) return;
      const rowObj = {
        script_id: p.id,
        name: p.name || "",
        source_type: p.parentId ? "container_direct" : (p.sourceType || "drive"),
        parent_id: p.parentId || "",
        file_count: String(p.fileCount || 0),
        files_summary: p.filesSummary || "",
        updated_at: p.modifiedTime || p.updateTime || new Date().toISOString(),
        editor_url: p.webViewLink || `https://script.google.com/d/${encodeURIComponent(p.id)}/edit`
      };
      const foundIdx = rows.findIndex((r) => String(r.script_id || "") === p.id);
      if (foundIdx >= 0 && typeof plugin.updateTableRow === "function") {
        plugin.updateTableRow(tableName, foundIdx, rowObj);
        updated++;
      } else if (typeof plugin.insertTableRow === "function") {
        plugin.insertTableRow(tableName, rowObj);
        rows.push(rowObj);
        added++;
      }
    });
    return { tableName, added, updated, total: rows.length };
  }

  async function registerGasScriptIdAndSaveTable(scriptIdArg) {
    const idInput = document.getElementById("cfgGasScriptId");
    const scriptId = extractGasScriptId(scriptIdArg || (idInput && idInput.value));
    if (!scriptId) {
      setGasResultBox("⚠️ Script ID（または Apps Script の URL）を入力してね。", true);
      return null;
    }
    if (idInput) idInput.value = scriptId;
    setGasResultBox(`⏳ Script ID からメタ情報とコードを取得中 (${scriptId})...`, false);
    try {
      const token = await getGoogleAccessTokenAuto(false);
      const [metaResp, contentResp] = await Promise.all([
        fetch(`https://script.googleapis.com/v1/projects/${encodeURIComponent(scriptId)}`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        fetch(`https://script.googleapis.com/v1/projects/${encodeURIComponent(scriptId)}/content`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);
      const meta = await metaResp.json().catch(() => ({}));
      const content = await contentResp.json().catch(() => ({}));
      if (!contentResp.ok) {
        throw new Error(content.error ? `${content.error.code}: ${content.error.message}` : `HTTP ${contentResp.status}`);
      }
      const files = Array.isArray(content.files) ? content.files : [];
      currentProjectFiles = files;
      renderGasFileSelect(currentProjectFiles);

      const proj = {
        id: scriptId,
        name: (meta && meta.title) || `コンテナGAS (${scriptId.slice(0, 8)}...)`,
        parentId: (meta && meta.parentId) || "",
        sourceType: (meta && meta.parentId) ? "container_direct" : "direct",
        modifiedTime: (meta && meta.updateTime) || new Date().toISOString(),
        webViewLink: `https://script.google.com/d/${encodeURIComponent(scriptId)}/edit`,
        fileCount: files.length,
        filesSummary: files.map((f) => f.name).join(", ")
      };
      saveCustomGasProject(proj);

      const sel = document.getElementById("cfgGasProjectSelect");
      if (sel) {
        let opt = Array.from(sel.options).find((o) => o.value === proj.id);
        if (!opt) {
          opt = document.createElement("option");
          opt.value = proj.id;
          sel.insertBefore(opt, sel.firstChild);
        }
        opt.textContent = `📌 ${proj.name}${proj.parentId ? " [コンテナ]" : ""}`;
        sel.value = proj.id;
      }

      const tblRes = upsertGasProjectsToCsvTable([proj]);
      const knowRes = syncProjectFilesToDuckDbKnowledge(proj, files);
      setGasResultBox(
        `✅ 取得＆ナレッジ保存完了！
・プロジェクト: ${proj.name}
・種別: ${proj.parentId ? "コンテナスクリプト (parentId: " + proj.parentId + ")" : "直接指定GAS"}
・ファイル数: ${files.length}件 (${proj.filesSummary})
・プロジェクト表: ${tblRes.tableName} (追加:${tblRes.added} / 更新:${tblRes.updated})
・DuckDBナレッジ (gas_knowledge_catalog): ${knowRes.inserted}件登録`,
        false
      );
      return { proj, files, tblRes, knowRes };
    } catch (err) {
      setGasResultBox(`❌ Script ID取得/保存エラー:
${err.message}`, true);
      throw err;
    }
  }

  async function fetchAllDriveGasProjects(token) {
    const q = encodeURIComponent("mimeType='application/vnd.google-apps.script' and trashed=false");
    const collected = [];
    let pageToken = "";
    for (let page = 0; page < 5; page++) {
      const pt = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "";
      const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=nextPageToken,files(id,name,modifiedTime,webViewLink)&orderBy=modifiedTime desc&pageSize=100${pt}`;
      const resp = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.error ? `${data.error.code}: ${data.error.message}` : `HTTP ${resp.status}`);
      }
      if (Array.isArray(data.files)) {
        collected.push(...data.files);
      }
      if (!data.nextPageToken) break;
      pageToken = data.nextPageToken;
    }
    return collected;
  }

  async function listGasProjects() {
    setGasResultBox("⏳ Drive API から GAS プロジェクト一覧を取得中...", false);
    try {
      const token = await getGoogleAccessTokenAuto(false);
      const driveFiles = await fetchAllDriveGasProjects(token);
      const customList = loadCustomGasProjects();
      const seenIds = new Set(driveFiles.map((f) => f.id));
      const files = [...customList.filter((c) => !seenIds.has(c.id)), ...driveFiles];
      const sel = document.getElementById("cfgGasProjectSelect");
      const idInput = document.getElementById("cfgGasScriptId");
      if (sel) {
        sel.innerHTML = "";
        if (files.length === 0) {
          const opt = document.createElement("option");
          opt.value = "";
          opt.textContent = "（GASプロジェクトが見つかりません）";
          sel.appendChild(opt);
        } else {
          files.forEach((f) => {
            const opt = document.createElement("option");
            opt.value = f.id;
            const dt = f.modifiedTime ? f.modifiedTime.slice(0, 10) : "";
            opt.textContent = `${f.name} (${dt})`;
            sel.appendChild(opt);
          });
          if (idInput && !idInput.value.trim() && files[0]) {
            idInput.value = files[0].id;
          }
        }
      }
      setGasAuthStatus(`✅ GAS一覧取得完了（${files.length}件）`, true);
      setGasResultBox(`📂 GASプロジェクトを ${files.length} 件取得しました。プルダウンから選んで「📥 コード取得」を押してね。`, false);
      return files;
    } catch (err) {
      setGasResultBox(`❌ GAS一覧取得エラー:\n${err.message}`, true);
      throw err;
    }
  }

  let gasRawEditorMode = false;

  function detectGasCodeMirrorMode(fileObj) {
    if (!fileObj) return "javascript";
    if (fileObj.type === "HTML") return "htmlmixed";
    if (fileObj.type === "JSON" || (fileObj.name && fileObj.name.endsWith(".json"))) return "application/json";
    return "javascript";
  }

  function syncCodeMirrorFromFile(fileObj) {
    const cmFrame = document.getElementById("gasCodeMirrorFrame");
    if (!cmFrame || !cmFrame.contentWindow) return;
    const ext = fileObj
      ? (fileObj.type === "HTML" ? ".html" : fileObj.type === "JSON" ? ".json" : ".gs")
      : "";
    const fname = fileObj ? `${fileObj.name}${fileObj.name.includes(".") ? "" : ext}` : "未選択";
    try {
      cmFrame.contentWindow.postMessage({
        type: "cm_set",
        code: fileObj ? String(fileObj.source || "") : "",
        mode: detectGasCodeMirrorMode(fileObj),
        filename: fname
      }, "*");
    } catch (_) {}
  }

  window.addEventListener("message", (event) => {
    const gasCmFrame = document.getElementById("gasCodeMirrorFrame");
    if (gasCmFrame && gasCmFrame.contentWindow && event.source !== gasCmFrame.contentWindow) return;
    const msg = event.data;
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "cm_change") {
      const fileSel = document.getElementById("gasFileSelect");
      const editor = document.getElementById("gasCodeEditor");
      const idx = fileSel ? parseInt(fileSel.value, 10) : 0;
      if (editor && editor.value !== msg.code) {
        editor.value = msg.code;
      }
      if (!Number.isNaN(idx) && currentProjectFiles[idx]) {
        currentProjectFiles[idx] = { ...currentProjectFiles[idx], source: msg.code };
        renderGasFuncOutline(currentProjectFiles[idx]);
        renderGasFilePreview(currentProjectFiles[idx]);
      }
    } else if (msg.type === "cm_save") {
      updateGasProjectContent().catch(() => {});
    } else if (msg.type === "cm_ready") {
      const fileSel = document.getElementById("gasFileSelect");
      const idx = fileSel ? parseInt(fileSel.value, 10) : 0;
      if (!Number.isNaN(idx) && currentProjectFiles[idx]) {
        syncCodeMirrorFromFile(currentProjectFiles[idx]);
      }
    }
  });

  function renderGasFileExplorer() {
    const listEl = document.getElementById("gasFileExplorerList");
    const countEl = document.getElementById("gasExplorerCount");
    const filterEl = document.getElementById("gasExplorerFilterInput");
    const fileSel = document.getElementById("gasFileSelect");
    const editor = document.getElementById("gasCodeEditor");
    if (!listEl) return;

    const files = Array.isArray(currentProjectFiles) ? currentProjectFiles : [];
    if (countEl) countEl.textContent = `${files.length}件`;
    if (files.length === 0) {
      listEl.innerHTML = '<div style="font-size:10.5px; color:var(--muted);">（上にある「📥 コード取得」またはD&amp;Dでファイル一覧が表示されます）</div>';
      return;
    }

    const q = String((filterEl && filterEl.value) || "").trim().toLowerCase();
    const activeIdx = fileSel ? parseInt(fileSel.value, 10) : 0;
    listEl.innerHTML = "";

    let shown = 0;
    files.forEach((f, idx) => {
      const ext = f.type === "HTML" ? ".html" : f.type === "JSON" ? ".json" : ".gs";
      const displayName = `${f.name}${f.name.includes(".") ? "" : ext}`;
      const funcs = f.type === "SERVER_JS" ? parseGasFunctionsFromSource(f.source || "") : [];
      const matchFile = !q || displayName.toLowerCase().includes(q) || funcs.some((fn) => fn.name.toLowerCase().includes(q));
      if (!matchFile) return;
      shown++;

      const isActive = idx === activeIdx;
      const icon = f.type === "HTML" ? "🌐" : f.type === "JSON" ? "⚙️" : "📜";
      const lineCount = String(f.source || "").split(/\r?\n/).length;

      const item = document.createElement("div");
      item.className = `gas-exp-item ${isActive ? "active" : ""}`;
      item.innerHTML = `
        <span class="gas-exp-name" title="${displayName}">${icon} ${displayName}</span>
        <span class="gas-exp-meta">${lineCount}行</span>
        <span class="gas-exp-actions">
          <button type="button" class="gas-exp-mini-btn" data-act="rename" title="ファイル名を変更">✏️</button>
          <button type="button" class="gas-exp-mini-btn" data-act="delete" title="一覧から削除">🗑️</button>
        </span>
      `;

      item.addEventListener("click", (ev) => {
        if (ev.target.closest(".gas-exp-mini-btn")) return;
        if (fileSel) fileSel.value = String(idx);
        if (editor) editor.value = f.source || "";
        renderGasFuncOutline(f);
        renderGasFilePreview(f);
        syncCodeMirrorFromFile(f);
        renderGasFileExplorer();
      });

      item.querySelector('[data-act="rename"]')?.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const nextName = window.prompt("新しいファイル名（拡張子なし）を入力してね:", f.name);
        if (!nextName || !nextName.trim()) return;
        const clean = nextName.trim().replace(/\.(gs|js|html|htm|json)$/i, "");
        if (!clean) return;
        currentProjectFiles[idx] = { ...f, name: clean };
        renderGasFileSelect(currentProjectFiles, idx);
        setGasResultBox(`✏️ ファイル名を「${clean}」に変更したよ。（反映するには「📤 コード更新」を押してね）`, false);
      });

      item.querySelector('[data-act="delete"]')?.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (f.name === "appsscript" && f.type === "JSON") {
          setGasResultBox("⚠️ appsscript.json はマニフェストのため削除できません。", true);
          return;
        }
        if (!window.confirm(`「${displayName}」をプロジェクト一覧から削除しますか？\n（GAS本体への反映は「📤 コード更新」で行います）`)) return;
        currentProjectFiles.splice(idx, 1);
        const nextIdx = Math.max(0, Math.min(idx, currentProjectFiles.length - 1));
        renderGasFileSelect(currentProjectFiles, nextIdx);
        setGasResultBox(`🗑️ 「${displayName}」を一覧から削除したよ。（反映するには「📤 コード更新」を押してね）`, false);
      });

      listEl.appendChild(item);

      if (isActive && funcs.length > 0) {
        const fnWrap = document.createElement("div");
        fnWrap.className = "gas-exp-funcs";
        funcs.slice(0, 15).forEach((fnMeta) => {
          const chip = document.createElement("button");
          chip.type = "button";
          chip.className = "gas-exp-fn-chip";
          chip.textContent = `⚡ ${fnMeta.name}()`;
          chip.title = "クリック: テスト設定 / Shift+クリック: 即実行";
          chip.addEventListener("click", (ev) => {
            ev.stopPropagation();
            selectGasFunctionForTest(fnMeta, ev.shiftKey);
          });
          fnWrap.appendChild(chip);
        });
        listEl.appendChild(fnWrap);
      }
    });

    if (shown === 0) {
      listEl.innerHTML = '<div style="font-size:10.5px; color:var(--muted);">一致するファイルがありません。</div>';
    }
  }

  function createNewGasFile(fileType) {
    const isHtml = fileType === "HTML";
    const defaultName = isHtml ? "NewPage" : "NewModule";
    const rawName = window.prompt(`新しく作る ${isHtml ? ".html" : ".gs"} ファイル名を入力してね:`, defaultName);
    if (!rawName || !rawName.trim()) return;
    const cleanName = rawName.trim().replace(/\.(gs|js|html|htm|json)$/i, "");
    if (!cleanName) return;

    if (!Array.isArray(currentProjectFiles)) currentProjectFiles = [];
    const exists = currentProjectFiles.some((f) => f.name === cleanName && f.type === fileType);
    if (exists) {
      setGasResultBox(`⚠️ 同名のファイル「${cleanName}」がすでに存在します。`, true);
      return;
    }

    const template = isHtml
      ? `<!DOCTYPE html>\n<html>\n<head>\n  <base target="_top">\n  <meta charset="UTF-8">\n</head>\n<body>\n  <h2>${cleanName}</h2>\n</body>\n</html>\n`
      : `/**\n * ${cleanName}\n */\nfunction ${cleanName.replace(/[^A-Za-z0-9_]/g, "_")}_hello() {\n  return { ok: true, file: "${cleanName}" };\n}\n`;

    currentProjectFiles.push({ name: cleanName, type: fileType, source: template });
    const newIdx = currentProjectFiles.length - 1;
    renderGasFileSelect(currentProjectFiles, newIdx);
    setGasResultBox(`➕ 新規ファイル「${cleanName}${isHtml ? ".html" : ".gs"}」を作成したよ！（GASへ保存するには「📤 コード更新」を押してね）`, false);
  }

  function renderGasFileSelect(files, selectedIdx = 0) {
    const fileSel = document.getElementById("gasFileSelect");
    const editor = document.getElementById("gasCodeEditor");
    if (!fileSel) return;
    fileSel.innerHTML = "";
    if (!files || files.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "（ファイルなし）";
      fileSel.appendChild(opt);
      if (editor) editor.value = "";
      renderGasFuncOutline(null);
      renderGasFilePreview(null);
      syncCodeMirrorFromFile(null);
      renderGasFileExplorer();
      return;
    }
    files.forEach((f, idx) => {
      const opt = document.createElement("option");
      opt.value = String(idx);
      const ext = f.type === "HTML" ? ".html" : f.type === "JSON" ? ".json" : ".gs";
      opt.textContent = `${f.name}${f.name.includes(".") ? "" : ext} [${f.type}]`;
      fileSel.appendChild(opt);
    });
    const safeIdx = Math.max(0, Math.min(selectedIdx, files.length - 1));
    fileSel.value = String(safeIdx);
    if (editor) {
      editor.value = files[safeIdx].source || "";
    }
    renderGasFuncOutline(files[safeIdx]);
    renderGasFilePreview(files[safeIdx]);
    syncCodeMirrorFromFile(files[safeIdx]);
    renderGasFileExplorer();
  }

  async function getGasProjectContent(scriptIdArg) {
    const idInput = document.getElementById("cfgGasScriptId");
    const scriptId = extractGasScriptId(scriptIdArg || (idInput && idInput.value) || "");
    if (!scriptId) {
      setGasResultBox("⚠️ Script ID（または Apps Script の URL）を入力するか、一覧からプロジェクトを選択してね。", true);
      return null;
    }
    if (idInput && idInput.value.trim() !== scriptId) {
      idInput.value = scriptId;
    }
    setGasResultBox(`⏳ projects.getContent 実行中 (${scriptId})...`, false);
    try {
      const token = await getGoogleAccessTokenAuto(false);
      const url = `https://script.googleapis.com/v1/projects/${encodeURIComponent(scriptId)}/content`;
      const resp = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.error ? `${data.error.code}: ${data.error.message}` : `HTTP ${resp.status}`);
      }
      currentProjectFiles = Array.isArray(data.files) ? data.files : [];
      renderGasFileSelect(currentProjectFiles);
      setGasResultBox(`📥 コード取得成功！全 ${currentProjectFiles.length} ファイルを取得しました。下の関数ボタンをクリックすると即テストできます。`, false);
      return currentProjectFiles;
    } catch (err) {
      setGasResultBox(`❌ コード取得エラー:\n${err.message}`, true);
      throw err;
    }
  }

  async function updateGasProjectContent(scriptIdArg) {
    const idInput = document.getElementById("cfgGasScriptId");
    const fileSel = document.getElementById("gasFileSelect");
    const editor = document.getElementById("gasCodeEditor");
    const scriptId = String(scriptIdArg || (idInput && idInput.value) || "").trim();
    if (!scriptId) {
      setGasResultBox("⚠️ Script ID が未指定です。", true);
      return null;
    }
    if (!currentProjectFiles || currentProjectFiles.length === 0) {
      setGasResultBox("⚠️ 先に「📥 コード取得」でプロジェクトのファイル構成を読み込んでね。", true);
      return null;
    }
    const idx = fileSel ? parseInt(fileSel.value, 10) : 0;
    const targetFile = currentProjectFiles[idx];
    if (!targetFile) {
      setGasResultBox("⚠️ 更新対象ファイルが見つかりません。", true);
      return null;
    }

    const ok = window.confirm(
      `GASプロジェクト (${scriptId}) のファイル「${targetFile.name}」を上書き更新しますか？`
    );
    if (!ok) return null;

    if (editor) {
      currentProjectFiles[idx] = { ...targetFile, source: editor.value };
      renderGasFuncOutline(currentProjectFiles[idx]);
    }

    setGasResultBox(`⏳ projects.updateContent 送信中 (${targetFile.name})...`, false);
    try {
      const token = await getGoogleAccessTokenAuto(false);
      const url = `https://script.googleapis.com/v1/projects/${encodeURIComponent(scriptId)}/content`;
      const resp = await fetch(url, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ files: currentProjectFiles })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.error ? `${data.error.code}: ${data.error.message}` : `HTTP ${resp.status}`);
      }
      setGasResultBox(`📤 「${targetFile.name}」のコード更新が完了しました！`, false);
      return data;
    } catch (err) {
      setGasResultBox(`❌ コード更新エラー:\n${err.message}`, true);
      throw err;
    }
  }

  async function saveFilesToProject(scriptIdArg, filesArray) {
    const idInput = document.getElementById("cfgGasScriptId");
    const scriptId = String(scriptIdArg || (idInput && idInput.value) || "").trim();
    if (!scriptId) throw new Error("GAS Script ID が未指定です");
    if (!Array.isArray(filesArray) || filesArray.length === 0) {
      throw new Error("保存するファイル配列が空です");
    }
    const token = await getGoogleAccessTokenAuto(false);
    const url = `https://script.googleapis.com/v1/projects/${encodeURIComponent(scriptId)}/content`;
    const resp = await fetch(url, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ files: filesArray })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.error ? `${data.error.code}: ${data.error.message}` : `HTTP ${resp.status}`);
    }
    currentProjectFiles = Array.isArray(data.files) ? data.files : filesArray;
    if (idInput && idInput.value.trim() === scriptId) {
      try {
        if (typeof renderGasFileSelect === "function") renderGasFileSelect();
      } catch (_) {}
    }
    setGasResultBox(`📤 GASプロジェクト (${scriptId}) へ ${filesArray.length} ファイルを保存しました！`, false);
    return data;
  }

  const GAS_RUN_HISTORY_KEY = "myhome_gas_run_history_v1";
  let gasRunHistoryList = [];

  function escapeCsvCellGas(v) {
    const s = String(v === undefined || v === null ? "" : v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function resolveGasProjectName(scriptId) {
    const sel = document.getElementById("cfgGasProjectSelect");
    if (sel) {
      const opt = Array.from(sel.options).find((o) => o.value === scriptId);
      if (opt && opt.textContent) {
        return opt.textContent.replace(/\s*\([^)]*\)\s*$/, "").trim();
      }
    }
    if (window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.getTableData === "function") {
      const tbl = window.myhomeCsvPlugin.getTableData("gas_projects");
      if (tbl && Array.isArray(tbl.rows)) {
        const hit = tbl.rows.find((r) => r.script_id === scriptId);
        if (hit && hit.name) return hit.name;
      }
    }
    return scriptId ? `GAS (${scriptId.slice(0, 8)}...)` : "Unknown";
  }

  function syncGasRunHistoryToCsvTable() {
    if (!window.myhomeCsvPlugin || typeof window.myhomeCsvPlugin.registerCsvText !== "function") return;
    const cols = ["step_no", "script_id", "project_name", "function_name", "args_json", "dev_mode", "status", "result", "elapsed_ms", "source", "executed_at"];
    const lines = [cols.join(",")];
    gasRunHistoryList.forEach((item, idx) => {
      const row = [
        idx + 1,
        item.scriptId || "",
        item.projectName || "",
        item.functionName || "",
        item.argsJson || "[]",
        item.devMode ? "true" : "false",
        item.status || "",
        String(item.result || "").slice(0, 400),
        item.elapsedMs ?? 0,
        item.source || "gas_api",
        item.executedAt || ""
      ];
      lines.push(row.map(escapeCsvCellGas).join(","));
    });
    window.myhomeCsvPlugin.registerCsvText("gas_run_history", lines.join("\n"), "gas_run_history:auto");
  }

  function saveGasRunHistoryStorage() {
    try {
      if (chrome && chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ [GAS_RUN_HISTORY_KEY]: gasRunHistoryList.slice(-100) });
      }
    } catch (_) {}
  }

  function loadGasRunHistoryStorage() {
    try {
      if (chrome && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get([GAS_RUN_HISTORY_KEY], (res) => {
          const arr = res && Array.isArray(res[GAS_RUN_HISTORY_KEY]) ? res[GAS_RUN_HISTORY_KEY] : [];
          if (arr.length > 0) {
            gasRunHistoryList = arr;
            syncGasRunHistoryToCsvTable();
          }
          renderGasRunHistoryList();
        });
      }
    } catch (_) {}
  }

  function recordGasExecution({ scriptId, projectName, functionName, parameters = [], devMode = false, status = "ok", resultText = "", elapsedMs = 0, source = "gas_api" } = {}) {
    if (!scriptId || !functionName) return null;
    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      scriptId: String(scriptId).trim(),
      projectName: String(projectName || resolveGasProjectName(scriptId)).trim(),
      functionName: String(functionName).trim(),
      argsJson: JSON.stringify(Array.isArray(parameters) ? parameters : [parameters]),
      devMode: Boolean(devMode),
      status: String(status),
      result: String(resultText || "").slice(0, 600),
      elapsedMs: Number(elapsedMs) || 0,
      source: String(source || "gas_api"),
      executedAt: new Date().toISOString()
    };
    gasRunHistoryList.push(entry);
    if (gasRunHistoryList.length > 100) {
      gasRunHistoryList = gasRunHistoryList.slice(-100);
    }
    saveGasRunHistoryStorage();
    syncGasRunHistoryToCsvTable();
    renderGasRunHistoryList();
    if (window.myhomeExecHistoryPlugin && typeof window.myhomeExecHistoryPlugin.record === "function") {
      window.myhomeExecHistoryPlugin.record({
        category: "gas",
        title: `${entry.functionName}(${entry.argsJson === "[]" ? "" : entry.argsJson})`,
        detail: `${entry.projectName || entry.scriptId} | ${entry.result || (entry.status === "ok" ? "成功" : "エラー")}`,
        payload: {
          scriptId: entry.scriptId,
          projectName: entry.projectName,
          functionName: entry.functionName,
          parameters: Array.isArray(parameters) ? parameters : [parameters],
          devMode: entry.devMode
        },
        status: entry.status === "ok" ? "ok" : "error",
        elapsedMs: entry.elapsedMs,
        source: entry.source
      });
    }
    return entry;
  }

  function applyGasHistoryEntryToInputs(entry) {
    if (!entry) return;
    const idInput = document.getElementById("cfgGasScriptId");
    const fnInput = document.getElementById("cfgGasRunFuncName");
    const prmInput = document.getElementById("cfgGasRunParams");
    const devModeEl = document.getElementById("cfgGasRunDevMode");
    if (idInput) idInput.value = entry.scriptId || "";
    if (fnInput) fnInput.value = entry.functionName || "";
    if (prmInput) prmInput.value = entry.argsJson || "[]";
    if (devModeEl) devModeEl.checked = Boolean(entry.devMode);
  }

  async function rerunGasHistoryEntry(entry) {
    if (!entry) return null;
    applyGasHistoryEntryToInputs(entry);
    let params = [];
    try {
      const parsed = JSON.parse(entry.argsJson || "[]");
      params = Array.isArray(parsed) ? parsed : [parsed];
    } catch (_) {
      params = [];
    }
    return await runGasFunction(entry.scriptId, entry.functionName, params, entry.devMode);
  }

  function buildGasWorkflowGuideMarkdown() {
    if (!gasRunHistoryList.length) {
      return "# 📖 拡張機能・GAS 実行フロー\n\nまだ実行履歴がありません。GAS関数を実行するとここに手順が自動生成されるよ！";
    }
    const lines = [
      "# 📖 MyHome 拡張機能 ＆ GAS 実行フロー（自動記録）",
      `- 記録件数: ${gasRunHistoryList.length} ステップ`,
      `- 出力日時: ${new Date().toLocaleString("ja-JP")}`,
      "",
      "## 🔄 実行ステップの流れ",
      ""
    ];
    gasRunHistoryList.forEach((item, idx) => {
      const icon = item.status === "ok" ? "✅" : "❌";
      lines.push(`### Step ${idx + 1}: ${item.functionName}() ${icon}`);
      lines.push(`- **プロジェクト**: ${item.projectName} (\`${item.scriptId}\`)`);
      lines.push(`- **引数**: \`${item.argsJson}\` (devMode: ${item.devMode ? "ON" : "OFF"})`);
      lines.push(`- **結果 (${item.elapsedMs}ms)**: ${String(item.result || "").replace(/\r?\n/g, " ").slice(0, 180)}`);
      lines.push("");
    });
    return lines.join("\n");
  }

  async function exportGasWorkflowGuide() {
    const md = buildGasWorkflowGuideMarkdown();
    setGasResultBox(md, false);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(md);
        setGasAuthStatus("📖 使い方フロー(Markdown)をクリップボードにコピーしたよ！", true);
      }
    } catch (_) {}
    return md;
  }

  function renderGasRunHistoryList() {
    const box = document.getElementById("gasRunHistoryList");
    if (!box) return;
    if (!gasRunHistoryList.length) {
      box.innerHTML = `<div style="font-size:11px; color:#64748b;">まだ実行履歴がありません。上の「▶️ 実行」や IDE の「▶ 実行」を動かすと自動で記録されるよ！</div>`;
      return;
    }
    box.innerHTML = "";
    const recent = [...gasRunHistoryList].reverse().slice(0, 20);
    recent.forEach((item, rIdx) => {
      const stepNo = gasRunHistoryList.length - rIdx;
      const row = document.createElement("div");
      row.style.cssText = "display:flex; justify-content:space-between; align-items:center; gap:6px; padding:5px 7px; background:#fff; border:1px solid #cbd5e1; border-radius:6px; font-size:11px;";

      const info = document.createElement("div");
      info.style.cssText = "min-width:0; flex:1;";
      const icon = item.status === "ok" ? "✅" : "❌";
      const timeStr = item.executedAt ? item.executedAt.slice(11, 19) : "";
      const titleDiv = document.createElement("div");
      titleDiv.style.cssText = "font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;";
      titleDiv.textContent = `#${stepNo} ${icon} ${item.functionName}(${item.argsJson})`;

      const subDiv = document.createElement("div");
      subDiv.style.cssText = "font-size:10px; color:#64748b; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;";
      subDiv.textContent = `${item.projectName} · ${item.elapsedMs}ms · ${timeStr}`;

      info.appendChild(titleDiv);
      info.appendChild(subDiv);

      const btns = document.createElement("div");
      btns.style.cssText = "display:flex; gap:4px; flex-shrink:0;";

      const setBtn = document.createElement("button");
      setBtn.type = "button";
      setBtn.className = "btn btn-sub btn-xs";
      setBtn.textContent = "📝 セット";
      setBtn.title = "入力欄にセット";
      setBtn.addEventListener("click", () => {
        applyGasHistoryEntryToInputs(item);
        setGasAuthStatus(`📝 #${stepNo} ${item.functionName}() を入力欄にセットしたよ`, true);
      });

      const rerunBtn = document.createElement("button");
      rerunBtn.type = "button";
      rerunBtn.className = "btn btn-teal btn-xs";
      rerunBtn.textContent = "▶ 再実行";
      rerunBtn.title = "この条件でワンクリック再実行";
      rerunBtn.addEventListener("click", () => {
        rerunGasHistoryEntry(item).catch(() => {});
      });

      btns.appendChild(setBtn);
      btns.appendChild(rerunBtn);
      row.appendChild(info);
      row.appendChild(btns);
      box.appendChild(row);
    });
  }

  async function runGasFunction(scriptIdArg, funcNameArg, paramsArg, devModeArg) {
    const idInput = document.getElementById("cfgGasScriptId");
    const fnInput = document.getElementById("cfgGasRunFuncName");
    const prmInput = document.getElementById("cfgGasRunParams");
    const devModeEl = document.getElementById("cfgGasRunDevMode");

    const scriptId = String(scriptIdArg || (idInput && idInput.value) || "").trim();
    const funcName = String(funcNameArg || (fnInput && fnInput.value) || "").trim();
    if (!scriptId || !funcName) {
      setGasResultBox("⚠️ Script ID と 実行する関数名 を入力してね。", true);
      return null;
    }

    let parameters = [];
    if (Array.isArray(paramsArg)) {
      parameters = paramsArg;
    } else if (prmInput && prmInput.value.trim()) {
      try {
        const parsed = JSON.parse(prmInput.value.trim());
        parameters = Array.isArray(parsed) ? parsed : [parsed];
      } catch (e) {
        setGasResultBox(`⚠️ 引数JSONの形式が正しくありません: ${e.message}`, true);
        return null;
      }
    }

    saveFuncArgsHistory(scriptId, funcName, parameters);
    const useDevMode = typeof devModeArg === "boolean" ? devModeArg : Boolean(devModeEl && devModeEl.checked);
    const t0 = performance.now();

    setGasResultBox(`⏳ scripts.run 実行中: ${funcName}(${JSON.stringify(parameters)})`, false);
    try {
      const token = await getGoogleAccessTokenAuto(false);
      const url = `https://script.googleapis.com/v1/scripts/${encodeURIComponent(scriptId)}:run`;
      const resp = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          function: funcName,
          parameters,
          devMode: useDevMode
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        const msg = data.error ? `${data.error.code || resp.status}: ${data.error.message}` : `HTTP ${resp.status}`;
        throw new Error(msg);
      }
      if (data.error) {
        const detail = data.error.details ? JSON.stringify(data.error.details, null, 2) : data.error.message;
        recordGasExecution({
          scriptId,
          functionName: funcName,
          parameters,
          devMode: useDevMode,
          status: "error",
          resultText: detail,
          elapsedMs: Math.round(performance.now() - t0),
          source: "gas_api"
        });
        setGasResultBox(`❌ GAS実行時エラー:\n${detail}`, true);
        return data;
      }
      const resultVal = data.response ? data.response.result : data;
      const pretty = typeof resultVal === "string" ? resultVal : JSON.stringify(resultVal, null, 2);
      recordGasExecution({
        scriptId,
        functionName: funcName,
        parameters,
        devMode: useDevMode,
        status: "ok",
        resultText: pretty,
        elapsedMs: Math.round(performance.now() - t0),
        source: "gas_api"
      });
      setGasResultBox(`✅ scripts.run 成功 (${funcName}):\n${pretty}`, false);
      return data;
    } catch (err) {
      recordGasExecution({
        scriptId,
        functionName: funcName,
        parameters,
        devMode: useDevMode,
        status: "error",
        resultText: err.message,
        elapsedMs: Math.round(performance.now() - t0),
        source: "gas_api"
      });
      setGasResultBox(`❌ scripts.run 通信/権限エラー:\n${err.message}`, true);
      throw err;
    }
  }



  async function runGasFunctionDirect({ scriptId, functionName, parameters = [], devMode = true } = {}) {
    const cleanScriptId = String(scriptId || "").trim();
    const cleanFunc = String(functionName || "").trim();
    if (!cleanScriptId || !cleanFunc) {
      throw new Error("Script ID と関数名を指定してね");
    }
    const token = await getGoogleAccessTokenAuto(false);
    const url = `https://script.googleapis.com/v1/scripts/${encodeURIComponent(cleanScriptId)}:run`;
    const resp = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        function: cleanFunc,
        parameters: Array.isArray(parameters) ? parameters : [parameters],
        devMode: Boolean(devMode)
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const msg = data.error ? `${data.error.code || resp.status}: ${data.error.message}` : `HTTP ${resp.status}`;
      throw new Error(msg);
    }
    if (data.error) {
      const detail = data.error.details ? JSON.stringify(data.error.details) : (data.error.message || "GAS実行エラー");
      throw new Error(detail);
    }
    return data.response ? data.response.result : data;
  }

  /* -------------------- 全 .gs 横断 JSDoc クレンジング & 4形式書き出し (v3.8.6) -------------------- */
  function cleanJsdocBody(rawJsdoc) {
    const lines = String(rawJsdoc || "")
      .split(/\r?\n/)
      .map((line) => line.replace(/^\s*\*\s?/, "").trimEnd());

    const descLines = [];
    const returnsList = [];
    let inTags = false;

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith("@")) {
        inTags = true;
        const retMatch = trimmed.match(/^@returns?\s*(?:\{([^}]+)\})?\s*(.*)$/);
        if (retMatch) {
          const rType = (retMatch[1] || "").trim();
          const rDesc = (retMatch[2] || "").trim();
          returnsList.push(rType ? `{${rType}} ${rDesc}`.trim() : rDesc);
        }
        continue;
      }
      if (!inTags) {
        descLines.push(trimmed);
      }
    }

    return {
      description: descLines.join("\n").trim(),
      returns: returnsList.join(" / ").trim()
    };
  }

  function buildSampleArgValue(p) {
    const t = String(p.type || "string").toLowerCase();
    if (p.defaultExpr) {
      const cleaned = p.defaultExpr.replace(/^['"]|['"]$/g, "");
      return coerceArgValue(cleaned, t);
    }
    if (t.includes("number") || t.includes("int") || t.includes("float")) return 0;
    if (t.includes("bool")) return false;
    if (t.includes("array")) return [];
    if (t.includes("object") || t.includes("json")) return {};
    return "";
  }

  function collectProjectJsdocCatalog(includeInternal = false) {
    if (!currentProjectFiles || currentProjectFiles.length === 0) {
      throw new Error("先に「📥 コード取得」でGASプロジェクトのファイルを取得してください。");
    }

    const idInput = document.getElementById("cfgGasScriptId");
    const projSel = document.getElementById("cfgGasProjectSelect");
    const scriptId = (idInput && idInput.value.trim()) || (projSel && projSel.value) || "unknown_script_id";
    let projectName = scriptId;
    if (projSel && projSel.selectedIndex >= 0) {
      const opt = projSel.options[projSel.selectedIndex];
      if (opt && opt.value) {
        projectName = opt.textContent.replace(/\s*\(\d{4}-\d{2}-\d{2}\)\s*$/, "").trim();
      }
    }

    const entries = [];
    const gsFiles = currentProjectFiles.filter(
      (f) => !f.type || f.type === "SERVER_JS" || String(f.name || "").endsWith(".gs")
    );

    gsFiles.forEach((fileObj) => {
      const fileName = `${fileObj.name}${String(fileObj.name || "").includes(".") ? "" : ".gs"}`;
      const text = String(fileObj.source || "");
      const fnRegex = /(?:\/\*\*([\s\S]*?)\*\/\s*)?(?:async\s+)?function\s+([a-zA-Z0-9_$]+)\s*\(([^)]*)\)/g;
      const seenInFile = new Set();
      let match;

      while ((match = fnRegex.exec(text)) !== null) {
        const rawJsdoc = match[1] || "";
        const fnName = match[2];
        const rawParams = (match[3] || "").trim();
        if (!fnName || seenInFile.has(fnName)) continue;
        seenInFile.add(fnName);

        const isInternal = fnName.endsWith("_");
        if (!includeInternal && isInternal) continue;

        const paramMetaMap = {};
        const paramDocRegex = /@param\s+\{([^}]+)\}\s+([a-zA-Z0-9_$]+)\s*(?:-?\s*(.*))?/g;
        let pm;
        while ((pm = paramDocRegex.exec(rawJsdoc)) !== null) {
          paramMetaMap[pm[2]] = {
            type: String(pm[1] || "string").trim().toLowerCase(),
            desc: String(pm[3] || "").trim()
          };
        }

        const params = rawParams
          ? rawParams
              .split(",")
              .map((part) => {
                const eqIdx = part.indexOf("=");
                const name = (eqIdx >= 0 ? part.slice(0, eqIdx) : part).trim();
                const defaultExpr = eqIdx >= 0 ? part.slice(eqIdx + 1).trim() : "";
                if (!name) return null;
                const docMeta = paramMetaMap[name] || {};
                let inferredType = docMeta.type || "string";
                if (!docMeta.type && defaultExpr) {
                  if (/^-?\d+(\.\d+)?$/.test(defaultExpr)) inferredType = "number";
                  else if (defaultExpr === "true" || defaultExpr === "false") inferredType = "boolean";
                  else if (defaultExpr.startsWith("{") || defaultExpr.startsWith("[")) inferredType = "json";
                }
                return {
                  name,
                  type: inferredType,
                  desc: docMeta.desc || "",
                  defaultExpr
                };
              })
              .filter(Boolean)
          : [];

        const docBody = cleanJsdocBody(rawJsdoc);
        const samplePayload = {
          function: fnName,
          parameters: params.map(buildSampleArgValue)
        };

        entries.push({
          script_id: scriptId,
          project_name: projectName,
          file_name: fileName,
          function_name: fnName,
          signature: `${fnName}(${rawParams})`,
          has_jsdoc: Boolean(rawJsdoc.trim()),
          is_internal: isInternal,
          description: docBody.description,
          params,
          returns: docBody.returns,
          sample_payload: samplePayload
        });
      }
    });

    return {
      scriptId,
      projectName,
      fileCount: gsFiles.length,
      entries,
      generatedAt: new Date().toISOString()
    };
  }

  function buildJsdocMarkdown(catalog) {
    const withDocCount = catalog.entries.filter((e) => e.has_jsdoc).length;
    const lines = [
      `# GAS 実行可能関数カタログ: ${catalog.projectName}`,
      "",
      `- **Script ID**: \`${catalog.scriptId}\``,
      `- **スキャン対象 (.gs)**: ${catalog.fileCount} ファイル`,
      `- **抽出関数数**: ${catalog.entries.length} 件（うち JSDoc 記載あり: ${withDocCount} 件）`,
      `- **生成日時**: ${catalog.generatedAt}`,
      "",
      "> 💡 このドキュメントは生の GAS コードからノイズを除去し、JSDoc・引数仕様・`scripts.run` 実行例だけを抽出した AI/人間共用のクリーン辞書です。",
      ""
    ];

    if (catalog.entries.length === 0) {
      lines.push("（該当する関数が見つかりませんでした）");
      return lines.join("\n");
    }

    const byFile = new Map();
    catalog.entries.forEach((e) => {
      if (!byFile.has(e.file_name)) byFile.set(e.file_name, []);
      byFile.get(e.file_name).push(e);
    });

    for (const [fileName, list] of byFile.entries()) {
      lines.push(`## 📄 ${fileName}`);
      lines.push("");
      list.forEach((item) => {
        lines.push(`### \`${item.signature}\``);
        if (item.description) {
          lines.push("");
          lines.push(item.description);
        } else {
          lines.push("");
          lines.push("_（JSDoc 説明未記載）_");
        }
        lines.push("");
        if (item.params.length > 0) {
          lines.push("| 引数 | 型 | 説明 |");
          lines.push("| :--- | :--- | :--- |");
          item.params.forEach((p) => {
            const safeDesc = (p.desc || "-").replace(/\|/g, "\\|");
            lines.push(`| \`${p.name}\` | \`${p.type}\` | ${safeDesc} |`);
          });
          lines.push("");
        } else {
          lines.push("- **引数**: なし");
        }
        if (item.returns) {
          lines.push(`- **戻り値**: ${item.returns}`);
        }
        lines.push(`- **scripts.run 実行例**: \`${JSON.stringify(item.sample_payload)}\``);
        lines.push("");
      });
    }

    return lines.join("\n");
  }

  function buildJsdocCsv(catalog) {
    const esc = (v) => {
      const s = String(v === undefined || v === null ? "" : v);
      return `"${s.replace(/"/g, '""')}"`;
    };
    const header = [
      "script_id",
      "project_name",
      "file_name",
      "function_name",
      "signature",
      "has_jsdoc",
      "is_internal",
      "description",
      "params_summary",
      "returns",
      "sample_payload_json"
    ];
    const rows = [header.join(",")];
    catalog.entries.forEach((item) => {
      const paramsSummary = item.params
        .map((p) => `${p.name}:${p.type}${p.desc ? ` (${p.desc})` : ""}`)
        .join("; ");
      rows.push(
        [
          esc(item.script_id),
          esc(item.project_name),
          esc(item.file_name),
          esc(item.function_name),
          esc(item.signature),
          esc(item.has_jsdoc ? "TRUE" : "FALSE"),
          esc(item.is_internal ? "TRUE" : "FALSE"),
          esc(item.description),
          esc(paramsSummary),
          esc(item.returns),
          esc(JSON.stringify(item.sample_payload))
        ].join(",")
      );
    });
    return "\uFEFF" + rows.join("\r\n");
  }

  function buildJsdocHtml(catalog) {
    const jsonData = JSON.stringify(catalog).replace(/</g, "\\u003c");
    const safeTitle = escapeHtmlForPreview(catalog.projectName);
    const safeScriptId = escapeHtmlForPreview(catalog.scriptId);
    return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>GAS JSDoc 仕様書 - ${safeTitle}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 0; background: #f8fafc; color: #0f172a; }
  header { background: #0f172a; color: #f8fafc; padding: 18px 24px; }
  header h1 { margin: 0 0 6px; font-size: 20px; }
  header .meta { font-size: 12px; color: #cbd5e1; display: flex; flex-wrap: wrap; gap: 12px; }
  .toolbar { position: sticky; top: 0; background: #ffffff; border-bottom: 1px solid #e2e8f0; padding: 10px 24px; display: flex; gap: 10px; align-items: center; flex-wrap: wrap; z-index: 10; }
  input[type="search"], select { padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 13px; }
  input[type="search"] { flex: 1; min-width: 220px; }
  main { max-width: 980px; margin: 18px auto; padding: 0 16px 40px; }
  .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; margin-bottom: 12px; box-shadow: 0 1px 2px rgba(15,23,42,0.04); }
  .card-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
  .sig { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14px; font-weight: 700; color: #0f766e; }
  .badges { display: flex; gap: 6px; flex-wrap: wrap; }
  .badge { font-size: 11px; padding: 2px 8px; border-radius: 999px; background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; }
  .badge.ok { background: #dcfce7; color: #166534; border-color: #86efac; }
  .badge.warn { background: #fef3c7; color: #92400e; border-color: #fde68a; }
  .desc { font-size: 13px; line-height: 1.55; white-space: pre-wrap; margin-bottom: 10px; color: #334155; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 10px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #e2e8f0; }
  th { background: #f8fafc; color: #475569; }
  .payload-row { display: flex; gap: 8px; align-items: center; background: #0f172a; color: #e2e8f0; padding: 8px 10px; border-radius: 6px; font-family: monospace; font-size: 11.5px; }
  .payload-row code { flex: 1; overflow-x: auto; white-space: nowrap; }
  button.copy { background: #14b8a6; color: #ffffff; border: none; border-radius: 5px; padding: 4px 10px; font-size: 11px; font-weight: 700; cursor: pointer; }
</style>
</head>
<body>
<header>
  <h1>📚 GAS JSDoc 仕様書: ${safeTitle}</h1>
  <div class="meta">
    <span>Script ID: <code>${safeScriptId}</code></span>
    <span id="summaryMeta"></span>
  </div>
</header>
<div class="toolbar">
  <input id="q" type="search" placeholder="関数名・説明・引数で検索..." />
  <select id="fileFilter"><option value="">すべてのファイル</option></select>
</div>
<main id="list"></main>
<script>
const CATALOG = ${jsonData};
const listEl = document.getElementById("list");
const qEl = document.getElementById("q");
const fileEl = document.getElementById("fileFilter");
const summaryEl = document.getElementById("summaryMeta");
const files = [...new Set(CATALOG.entries.map(e => e.file_name))];
files.forEach(f => { const o = document.createElement("option"); o.value = f; o.textContent = f; fileEl.appendChild(o); });
const docCount = CATALOG.entries.filter(e => e.has_jsdoc).length;
summaryEl.textContent = "関数: " + CATALOG.entries.length + "件 (JSDocあり: " + docCount + "件) / 生成: " + CATALOG.generatedAt;

function esc(s) { return String(s || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
function render() {
  const kw = qEl.value.trim().toLowerCase();
  const fFilter = fileEl.value;
  const filtered = CATALOG.entries.filter(item => {
    if (fFilter && item.file_name !== fFilter) return false;
    if (!kw) return true;
    const hay = [item.function_name, item.file_name, item.description, item.returns, ...(item.params || []).map(p => p.name + " " + p.desc)].join(" ").toLowerCase();
    return hay.includes(kw);
  });
  listEl.innerHTML = filtered.map((item, idx) => {
    const paramsHtml = item.params.length ? "<table><thead><tr><th>引数</th><th>型</th><th>説明</th></tr></thead><tbody>" + item.params.map(p => "<tr><td><code>" + esc(p.name) + "</code></td><td><code>" + esc(p.type) + "</code></td><td>" + esc(p.desc || "-") + "</td></tr>").join("") + "</tbody></table>" : "";
    const retHtml = item.returns ? "<div style='font-size:12px;margin-bottom:8px;'><strong>戻り値:</strong> " + esc(item.returns) + "</div>" : "";
    const payloadStr = JSON.stringify(item.sample_payload);
    return "<div class='card'><div class='card-head'><span class='sig'>" + esc(item.signature) + "</span><div class='badges'><span class='badge'>" + esc(item.file_name) + "</span><span class='badge " + (item.has_jsdoc ? "ok" : "warn") + "'>" + (item.has_jsdoc ? "JSDocあり" : "未記載") + "</span></div></div><div class='desc'>" + esc(item.description || "（JSDoc説明なし）") + "</div>" + paramsHtml + retHtml + "<div class='payload-row'><code>" + esc(payloadStr) + "</code><button class='copy' data-payload='" + esc(payloadStr) + "'>JSONコピー</button></div></div>";
  }).join("") || "<p style='color:#64748b;'>該当する関数がありません。</p>";
  listEl.querySelectorAll("button.copy").forEach(btn => {
    btn.onclick = () => { navigator.clipboard.writeText(btn.getAttribute("data-payload")); btn.textContent = "コピー済!"; setTimeout(() => btn.textContent = "JSONコピー", 1200); };
  });
}
qEl.addEventListener("input", render);
fileEl.addEventListener("change", render);
render();
</script>
</body>
</html>`;
  }

  function downloadTextFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function escapeSqlLit(val) {
    return String(val == null ? "" : val).replace(/'/g, "''");
  }

  function extractHtmlSummary(source, fileName) {
    const text = String(source || "");
    const commentMatch = text.match(/<!--\s*(?:業務内容|概要|説明)\s*[:：]\s*([\s\S]*?)-->/);
    if (commentMatch && commentMatch[1]) {
      return commentMatch[1].replace(/\s+/g, " ").trim().slice(0, 180);
    }
    const titleMatch = text.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleMatch && titleMatch[1]) {
      return ("HTML画面: " + titleMatch[1].replace(/\s+/g, " ").trim()).slice(0, 180);
    }
    return `HTML画面 (${fileName})`;
  }

  function extractFunctionBodySlice(sourceText, openBraceIndex) {
    const text = String(sourceText || "");
    if (openBraceIndex < 0 || openBraceIndex >= text.length) return "";
    let depth = 0;
    let inSingle = false;
    let inDouble = false;
    let inTpl = false;
    let escaped = false;
    const maxEnd = Math.min(text.length, openBraceIndex + 16000);
    for (let i = openBraceIndex; i < maxEnd; i++) {
      const ch = text[i];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === "\\" && (inSingle || inDouble || inTpl)) {
        escaped = true;
        continue;
      }
      if (!inDouble && !inTpl && ch === "'") {
        inSingle = !inSingle;
        continue;
      }
      if (!inSingle && !inTpl && ch === '"') {
        inDouble = !inDouble;
        continue;
      }
      if (!inSingle && !inDouble && ch === "`") {
        inTpl = !inTpl;
        continue;
      }
      if (inSingle || inDouble || inTpl) continue;
      if (ch === "{") depth++;
      else if (ch === "}") {
        depth--;
        if (depth === 0) {
          return text.slice(openBraceIndex, i + 1);
        }
      }
    }
    return text.slice(openBraceIndex, Math.min(text.length, openBraceIndex + 1200));
  }

  function detectGasApisInBody(bodyText) {
    const body = String(bodyText || "");
    const checks = [
      ["SpreadsheetApp", /\bSpreadsheetApp\b/],
      ["DriveApp", /\bDriveApp\b/],
      ["SlidesApp", /\bSlidesApp\b/],
      ["DocumentApp", /\bDocumentApp\b/],
      ["GmailApp", /\b(GmailApp|MailApp)\b/],
      ["UrlFetchApp", /\bUrlFetchApp\b/],
      ["HtmlService", /\bHtmlService\b/],
      ["PropertiesService", /\bPropertiesService\b/],
      ["ScriptApp", /\bScriptApp\b/],
      ["ContentService", /\bContentService\b/],
      ["Utilities", /\bUtilities\b/],
      ["CacheService", /\bCacheService\b/],
      ["LockService", /\bLockService\b/],
      ["Jdbc", /\bJdbc\b/],
      ["Supabase", /supabase/i],
      ["AppSheet", /appsheet/i],
      ["Gemini/AI", /(generativelanguage|gemini|openai|genai)/i]
    ];
    const found = [];
    checks.forEach(([label, rx]) => {
      if (rx.test(body)) found.push(label);
    });
    return found;
  }

  function classifyGasFunctionCategory(fnName, desc, apis, bodyText) {
    const name = String(fnName || "");
    const lowerName = name.toLowerCase();
    const apiSet = new Set(apis || []);
    const text = `${name} ${desc || ""} ${bodyText || ""}`.toLowerCase();

    if (/^(doget|dopost|onopen|showsidebar|openmodal|render)/.test(lowerName) || apiSet.has("HtmlService") || apiSet.has("ContentService") || text.includes("getui(")) {
      return "🎨 UI・WebApp";
    }
    if (/^(onedit|onformsubmit)/.test(lowerName) || apiSet.has("ScriptApp") && text.includes("newtrigger")) {
      return "⏰ トリガー・定時";
    }
    if (apiSet.has("UrlFetchApp") || apiSet.has("Gemini/AI") || apiSet.has("Supabase") || apiSet.has("AppSheet") || /(webhook|fetch|api|gemini|supabase|appsheet|n8n)/.test(lowerName)) {
      return "🌐 API・AI連携";
    }
    if (apiSet.has("GmailApp") || /(mail|gmail|notify|chat|slack|line)/.test(lowerName)) {
      return "📧 Gmail・通知";
    }
    if (apiSet.has("DriveApp") || apiSet.has("SlidesApp") || apiSet.has("DocumentApp") || /(drive|slide|pdf|folder|file|export)/.test(lowerName)) {
      return "📁 Drive・ドキュメント";
    }
    if (apiSet.has("SpreadsheetApp") || /(sheet|gss|row|col|range|upsert|table)/.test(lowerName)) {
      return "📊 GSS・シート操作";
    }
    return "⚙️ 設定・共通部品";
  }

  function extractCatalogEntriesFromFiles(scriptId, projectName, files, includeInternal = false) {
    const entries = [];
    const htmlItems = [];
    const gsFiles = (files || []).filter(
      (f) => !f.type || f.type === "SERVER_JS" || String(f.name || "").endsWith(".gs")
    );
    const htmlFiles = (files || []).filter(
      (f) => f.type === "HTML" || String(f.name || "").endsWith(".html") || String(f.name || "").endsWith(".htm")
    );

    htmlFiles.forEach((f) => {
      const fileName = `${f.name}${String(f.name || "").includes(".") ? "" : ".html"}`;
      htmlItems.push({
        script_id: scriptId,
        project_name: projectName,
        file_name: fileName,
        file_type: "HTML",
        item_name: fileName,
        category: "🎨 UI・WebApp",
        summary: extractHtmlSummary(f.source, fileName),
        params_info: `HTML (${String(f.source || "").length} chars)`
      });
    });

    gsFiles.forEach((fileObj) => {
      const fileName = `${fileObj.name}${String(fileObj.name || "").includes(".") ? "" : ".gs"}`;
      const text = String(fileObj.source || "");
      const fnRegex = /(?:\/\*\*([\s\S]*?)\*\/\s*)?(?:async\s+)?function\s+([a-zA-Z0-9_$]+)\s*\(([^)]*)\)\s*\{/g;
      const seenInFile = new Set();
      let match;

      while ((match = fnRegex.exec(text)) !== null) {
        const rawJsdoc = match[1] || "";
        const fnName = match[2];
        const rawParams = (match[3] || "").trim();
        if (!fnName || seenInFile.has(fnName)) continue;
        seenInFile.add(fnName);

        const isInternal = fnName.endsWith("_");
        if (!includeInternal && isInternal) continue;

        const braceIdx = match.index + match[0].lastIndexOf("{");
        const bodySlice = extractFunctionBodySlice(text, braceIdx);
        const lineCount = bodySlice ? bodySlice.split(/\r?\n/).length : 1;
        const usesApis = detectGasApisInBody(bodySlice);

        const paramMetaMap = {};
        const paramDocRegex = /@param\s+\{([^}]+)\}\s+([a-zA-Z0-9_$]+)\s*(?:-?\s*(.*))?/g;
        let pm;
        while ((pm = paramDocRegex.exec(rawJsdoc)) !== null) {
          paramMetaMap[pm[2]] = {
            type: String(pm[1] || "string").trim().toLowerCase(),
            desc: String(pm[3] || "").trim()
          };
        }

        const params = rawParams
          ? rawParams
              .split(",")
              .map((part) => {
                const eqIdx = part.indexOf("=");
                const name = (eqIdx >= 0 ? part.slice(0, eqIdx) : part).trim();
                const defaultExpr = eqIdx >= 0 ? part.slice(eqIdx + 1).trim() : "";
                if (!name) return null;
                const docMeta = paramMetaMap[name] || {};
                let inferredType = docMeta.type || "string";
                if (!docMeta.type && defaultExpr) {
                  if (/^-?\d+(\.\d+)?$/.test(defaultExpr)) inferredType = "number";
                  else if (defaultExpr === "true" || defaultExpr === "false") inferredType = "boolean";
                  else if (defaultExpr.startsWith("{") || defaultExpr.startsWith("[")) inferredType = "json";
                }
                return { name, type: inferredType, desc: docMeta.desc || "", defaultExpr };
              })
              .filter(Boolean)
          : [];

        const docBody = cleanJsdocBody(rawJsdoc);
        const category = classifyGasFunctionCategory(fnName, docBody.description, usesApis, bodySlice);

        entries.push({
          script_id: scriptId,
          project_name: projectName,
          file_name: fileName,
          file_type: "SERVER_JS",
          function_name: fnName,
          signature: `${fnName}(${rawParams})`,
          has_jsdoc: Boolean(rawJsdoc.trim()),
          is_internal: isInternal,
          category,
          uses_apis: usesApis,
          line_count: lineCount,
          duplicate_count: 1,
          file_mix_count: 1,
          description: docBody.description,
          params,
          returns: docBody.returns
        });
      }
    });

    return { entries, htmlItems, gsFileCount: gsFiles.length, htmlFileCount: htmlFiles.length };
  }

  function enrichBatchFunctionDiagnostics(projects) {
    const fnNameMap = new Map();
    const fileCatMap = new Map();

    (projects || []).forEach((p) => {
      (p.entries || []).forEach((fn) => {
        const fname = String(fn.function_name || "");
        if (!fnNameMap.has(fname)) fnNameMap.set(fname, []);
        fnNameMap.get(fname).push(`${p.name} > ${fn.file_name}`);

        const fKey = `${p.id}::${fn.file_name}`;
        if (!fileCatMap.has(fKey)) fileCatMap.set(fKey, new Set());
        fileCatMap.get(fKey).add(fn.category || "⚙️ 設定・共通部品");
      });
    });

    const mixedFiles = [];
    fileCatMap.forEach((catSet, fKey) => {
      if (catSet.size >= 2) {
        const [sid, fname] = fKey.split("::");
        const proj = (projects || []).find((x) => x.id === sid);
        mixedFiles.push({
          script_id: sid,
          project_name: proj ? proj.name : sid,
          file_name: fname,
          categories: Array.from(catSet),
          mix_count: catSet.size
        });
      }
    });
    mixedFiles.sort((a, b) => b.mix_count - a.mix_count);

    const duplicateFunctions = [];
    fnNameMap.forEach((locs, fname) => {
      if (locs.length >= 2) {
        duplicateFunctions.push({
          function_name: fname,
          count: locs.length,
          locations: locs
        });
      }
    });
    duplicateFunctions.sort((a, b) => b.count - a.count);

    (projects || []).forEach((p) => {
      (p.entries || []).forEach((fn) => {
        const fKey = `${p.id}::${fn.file_name}`;
        fn.duplicate_count = (fnNameMap.get(fn.function_name) || []).length || 1;
        fn.file_mix_count = (fileCatMap.get(fKey) || new Set()).size || 1;
      });
    });

    return { mixedFiles, duplicateFunctions };
  }

  function syncProjectFilesToDuckDbKnowledge(proj, files, includeInternal = false) {
    const plugin = window.myhomeCsvPlugin;
    if (!plugin || typeof plugin.tryExecuteLocalCsvSql !== "function") {
      return { ok: false, inserted: 0 };
    }
    const scriptId = String((proj && proj.id) || "").trim();
    const projectName = String((proj && proj.name) || scriptId).trim();
    if (!scriptId) return { ok: false, inserted: 0 };

    const nowIso = new Date().toISOString();
    const extracted = extractCatalogEntriesFromFiles(scriptId, projectName, files, includeInternal);
    let inserted = 0;

    try {
      plugin.tryExecuteLocalCsvSql(
        `CREATE TABLE IF NOT EXISTS gas_knowledge_catalog (script_id VARCHAR, file_name VARCHAR, file_type VARCHAR, item_name VARCHAR, summary VARCHAR, params_info VARCHAR, updated_at VARCHAR);`
      );
      plugin.tryExecuteLocalCsvSql(
        `DELETE FROM gas_knowledge_catalog WHERE script_id = '${escapeSqlLit(scriptId)}';`
      );

      extracted.htmlItems.forEach((h) => {
        plugin.tryExecuteLocalCsvSql(
          `INSERT INTO gas_knowledge_catalog (script_id, file_name, file_type, item_name, summary, params_info, updated_at) VALUES ('${escapeSqlLit(scriptId)}', '${escapeSqlLit(h.file_name)}', 'HTML', '${escapeSqlLit(h.item_name)}', '${escapeSqlLit(h.summary)}', '${escapeSqlLit(h.params_info)}', '${escapeSqlLit(nowIso)}');`
        );
        inserted++;
      });

      extracted.entries.forEach((fn) => {
        const apiTag = (fn.uses_apis && fn.uses_apis.length > 0) ? ` [API:${fn.uses_apis.join(",")}]` : "";
        const summaryText = `[${fn.category}] ${fn.description || `${projectName} / ${fn.file_name}`}${apiTag}`;
        const paramsInfo = (fn.params || []).map((p) => `${p.name}:${p.type}`).join(", ");
        plugin.tryExecuteLocalCsvSql(
          `INSERT INTO gas_knowledge_catalog (script_id, file_name, file_type, item_name, summary, params_info, updated_at) VALUES ('${escapeSqlLit(scriptId)}', '${escapeSqlLit(fn.file_name)}', 'SERVER_JS', '${escapeSqlLit(fn.function_name)}', '${escapeSqlLit(summaryText)}', '${escapeSqlLit(paramsInfo)}', '${escapeSqlLit(nowIso)}');`
        );
        inserted++;
      });

      return { ok: true, inserted, entries: extracted.entries, htmlItems: extracted.htmlItems };
    } catch (_) {
      return { ok: false, inserted };
    }
  }

  let lastBatchGasCatalog = null;

  function setBatchKnowledgeStatus(msg, isError = false) {
    const el = document.getElementById("gasBatchKnowledgeStatus");
    if (!el) return;
    el.textContent = msg;
    el.style.color = isError ? "#b91c1c" : "#1e40af";
  }

  function renderGasFuncOrganizerView() {
    const wrap = document.getElementById("gasFuncOrgWrap");
    const listEl = document.getElementById("gasFuncOrgList");
    const summaryEl = document.getElementById("gasFuncOrgSummary");
    const searchEl = document.getElementById("gasFuncOrgSearchInput");
    const filterEl = document.getElementById("gasFuncOrgFilterSelect");
    if (!wrap || !listEl || !lastBatchGasCatalog) return;

    wrap.style.display = "block";
    const projects = lastBatchGasCatalog.projects || [];
    const diag = lastBatchGasCatalog.diagnostics || { mixedFiles: [], duplicateFunctions: [] };

    const allRows = [];
    projects.forEach((p) => {
      (p.entries || []).forEach((fn) => {
        allRows.push({
          script_id: p.id,
          project_name: p.name,
          ...fn
        });
      });
    });

    if (summaryEl) {
      summaryEl.textContent = `関数:${allRows.length} / 混在ファイル:${diag.mixedFiles.length} / 重複関数:${diag.duplicateFunctions.length}`;
    }

    const q = String((searchEl && searchEl.value) || "").trim().toLowerCase();
    const filterVal = (filterEl && filterEl.value) || "all";

    const filtered = allRows.filter((r) => {
      if (filterVal === "mix" && (r.file_mix_count || 1) < 2) return false;
      if (filterVal === "dup" && (r.duplicate_count || 1) < 2) return false;
      if (filterVal !== "all" && filterVal !== "mix" && filterVal !== "dup" && r.category !== filterVal) return false;
      if (!q) return true;
      const hay = `${r.function_name} ${r.file_name} ${r.project_name} ${r.category} ${(r.uses_apis || []).join(" ")} ${r.description || ""}`.toLowerCase();
      return hay.includes(q);
    });

    listEl.innerHTML = "";
    if (filtered.length === 0) {
      listEl.innerHTML = '<div style="padding:8px; color:#64748b; text-align:center;">該当する関数はありません</div>';
      return;
    }

    filtered.slice(0, 100).forEach((r) => {
      const item = document.createElement("div");
      item.style.cssText = "padding:5px 6px; border-bottom:1px solid #e2e8f0; cursor:pointer; display:flex; flex-direction:column; gap:2px;";
      item.title = "クリックするとこのプロジェクト＆ファイルを開きます";

      const topRow = document.createElement("div");
      topRow.style.cssText = "display:flex; justify-content:space-between; align-items:center; gap:4px; flex-wrap:wrap;";

      const leftSpan = document.createElement("span");
      leftSpan.innerHTML = `<strong style="color:#0f172a; font-family:monospace;">${escapeHtmlForPreview(r.signature)}</strong>`;

      const badges = document.createElement("span");
      badges.style.cssText = "display:inline-flex; gap:3px; flex-wrap:wrap; font-size:9.5px;";
      let badgeHtml = `<span style="background:#e0f2fe; color:#0369a1; padding:1px 4px; border-radius:3px;">${escapeHtmlForPreview(r.category)}</span>`;
      if ((r.duplicate_count || 1) >= 2) {
        badgeHtml += `<span style="background:#fef3c7; color:#b45309; padding:1px 4px; border-radius:3px;">♻️重複×${r.duplicate_count}</span>`;
      }
      if ((r.file_mix_count || 1) >= 2) {
        badgeHtml += `<span style="background:#fce7f3; color:#be185d; padding:1px 4px; border-radius:3px;">🔀混在${r.file_mix_count}種</span>`;
      }
      badges.innerHTML = badgeHtml;

      topRow.appendChild(leftSpan);
      topRow.appendChild(badges);

      const metaRow = document.createElement("div");
      metaRow.style.cssText = "font-size:9.5px; color:#475569;";
      const apiStr = (r.uses_apis && r.uses_apis.length > 0) ? ` | API: ${r.uses_apis.join(", ")}` : "";
      metaRow.textContent = `📦 ${r.project_name} > 📄 ${r.file_name} (${r.line_count || 1}行)${apiStr}`;

      item.appendChild(topRow);
      item.appendChild(metaRow);

      if (r.description) {
        const descRow = document.createElement("div");
        descRow.style.cssText = "font-size:9.5px; color:#64748b; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;";
        descRow.textContent = r.description;
        item.appendChild(descRow);
      }

      item.addEventListener("click", async () => {
        const idInput = document.getElementById("cfgGasScriptId");
        const fnInput = document.getElementById("cfgGasRunFuncName");
        if (idInput) idInput.value = r.script_id;
        if (fnInput) fnInput.value = r.function_name;
        try {
          const files = await getGasProjectContent(r.script_id);
          if (Array.isArray(files)) {
            const targetIdx = files.findIndex((f) => {
              const fn = `${f.name}${String(f.name || "").includes(".") ? "" : ".gs"}`;
              return fn === r.file_name || f.name === r.file_name;
            });
            if (targetIdx >= 0) renderGasFileSelect(files, targetIdx);
          }
        } catch (_) {}
      });

      listEl.appendChild(item);
    });

    if (filtered.length > 100) {
      const more = document.createElement("div");
      more.style.cssText = "padding:4px; text-align:center; font-size:9.5px; color:#64748b;";
      more.textContent = `…ほか ${filtered.length - 100} 件（検索またはカテゴリで絞り込んでね）`;
      listEl.appendChild(more);
    }
  }

  function buildBatchKnowledgeMarkdown(batchResult) {
    const projects = (batchResult && batchResult.projects) || [];
    const diag = (batchResult && batchResult.diagnostics) || enrichBatchFunctionDiagnostics(projects);
    const totalFuncs = projects.reduce((acc, p) => acc + (p.entries ? p.entries.length : 0), 0);
    const totalHtmls = projects.reduce((acc, p) => acc + (p.htmlItems ? p.htmlItems.length : 0), 0);

    const lines = [
      "# GAS 関数ベース統合ナレッジ辞書 (プロジェクト × ファイル × 関数)",
      "",
      `- 生成日時: ${batchResult.generatedAt}`,
      `- 収録プロジェクト数: ${projects.length} 件`,
      `- 収録関数数: ${totalFuncs} 件 / HTML画面数: ${totalHtmls} 件`,
      `- 役割混在ファイル（2種以上の役割が混在）: ${diag.mixedFiles.length} 件`,
      `- 重複同名関数（複数箇所に存在）: ${diag.duplicateFunctions.length} 件`,
      "",
      "> 💡 関数ベース（役割カテゴリ別・混在診断・重複一覧・プロジェクト×ファイル×関数ツリー）で整理しているため、案件要件への引き当てだけでなく「どのファイルのどの関数を切り出して整理すべきか」も即座に推論できます。",
      ""
    ];

    // 1. 混在ファイル診断
    lines.push("## 1. 🔀 役割が混在しているファイル一覧（整理・分離候補）");
    if (diag.mixedFiles.length === 0) {
      lines.push("- 役割の混在ファイルはありません。");
    } else {
      diag.mixedFiles.slice(0, 60).forEach((mf) => {
        lines.push(`- **${mf.project_name} > \`${mf.file_name}\`** (${mf.mix_count}種混在): ${mf.categories.join(" / ")}`);
      });
    }
    lines.push("");

    // 2. 重複関数一覧
    lines.push("## 2. ♻️ 同名関数の重複・分散一覧（統合候補）");
    if (diag.duplicateFunctions.length === 0) {
      lines.push("- 重複している関数はありません。");
    } else {
      diag.duplicateFunctions.slice(0, 60).forEach((df) => {
        lines.push(`- \`${df.function_name}()\` (${df.count}箇所): ${df.locations.join(" / ")}`);
      });
    }
    lines.push("");

    // 3. 役割カテゴリ別 関数ベースカタログ
    lines.push("## 3. 🗂️ 役割カテゴリ別 関数カタログ（関数ベース索引）");
    const byCat = new Map();
    projects.forEach((p) => {
      (p.entries || []).forEach((fn) => {
        const cat = fn.category || "⚙️ 設定・共通部品";
        if (!byCat.has(cat)) byCat.set(cat, []);
        byCat.get(cat).push({ project: p.name, scriptId: p.id, ...fn });
      });
    });

    byCat.forEach((items, cat) => {
      lines.push(`### ${cat} (${items.length}件)`);
      items.forEach((fn) => {
        const apiTag = (fn.uses_apis && fn.uses_apis.length > 0) ? ` [API: ${fn.uses_apis.join(", ")}]` : "";
        const sum = fn.description ? ` — ${fn.description.replace(/\s+/g, " ").slice(0, 120)}` : "";
        const dupTag = (fn.duplicate_count || 1) >= 2 ? ` [♻️重複×${fn.duplicate_count}]` : "";
        lines.push(`- \`${fn.signature}\` — **${fn.project} > ${fn.file_name}** (${fn.line_count || 1}行)${apiTag}${dupTag}${sum}`);
      });
      lines.push("");
    });

    // 4. プロジェクト × ファイル × 関数 ツリー
    lines.push("## 4. 📦 プロジェクト × ファイル × 関数 一覧");
    projects.forEach((p, idx) => {
      lines.push(`### ${idx + 1}. ${p.name}`);
      lines.push(`- Script ID: \`${p.id}\` | 種別: ${p.parentId ? "コンテナスクリプト (" + p.parentId + ")" : (p.sourceType || "drive")} | 更新: ${p.modifiedTime || "-"} | ファイル数: ${p.fileCount || 0}`);
      if (p.error) lines.push(`- ⚠️ 取得エラー: ${p.error}`);
      if (p.htmlItems && p.htmlItems.length > 0) {
        lines.push("- HTML画面:");
        p.htmlItems.forEach((h) => {
          lines.push(`  - \`${h.file_name}\`: ${h.summary}`);
        });
      }
      if (p.entries && p.entries.length > 0) {
        const byFile = new Map();
        p.entries.forEach((fn) => {
          if (!byFile.has(fn.file_name)) byFile.set(fn.file_name, []);
          byFile.get(fn.file_name).push(fn);
        });
        byFile.forEach((fList, fName) => {
          const cats = Array.from(new Set(fList.map((x) => x.category)));
          lines.push(`- 📄 \`${fName}\` (${fList.length}関数 / 役割: ${cats.join(", ")})`);
          fList.forEach((fn) => {
            const sum = fn.description ? ` — ${fn.description.replace(/\s+/g, " ").slice(0, 120)}` : "";
            const apiTag = (fn.uses_apis && fn.uses_apis.length > 0) ? ` [API:${fn.uses_apis.join(",")}]` : "";
            lines.push(`  - [${fn.category}] \`${fn.signature}\` (${fn.line_count || 1}行)${apiTag}${sum}`);
          });
        });
      }
      lines.push("");
    });

    return lines.join("\n");
  }

  function buildBatchKnowledgeCsv(batchResult) {
    const esc = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
    const header = [
      "function_name", "category", "project_name", "file_name", "script_id",
      "source_type", "parent_id", "updated_at", "file_type", "signature",
      "params_info", "uses_apis", "line_count", "duplicate_count", "file_mix_count", "summary"
    ];
    const rows = [header.map(esc).join(",")];
    const projects = (batchResult && batchResult.projects) || [];
    projects.forEach((p) => {
      const sType = p.parentId ? "container_direct" : (p.sourceType || "drive");
      (p.htmlItems || []).forEach((h) => {
        rows.push([
          h.item_name, h.category || "🎨 UI・WebApp", p.name, h.file_name, p.id,
          sType, p.parentId || "", p.modifiedTime || "", "HTML", h.file_name,
          h.params_info, "HtmlService", "0", "1", "1", h.summary
        ].map(esc).join(","));
      });
      (p.entries || []).forEach((fn) => {
        const pInfo = (fn.params || []).map((x) => `${x.name}:${x.type}`).join(", ");
        const apis = (fn.uses_apis || []).join(" | ");
        rows.push([
          fn.function_name, fn.category || "⚙️ 設定・共通部品", p.name, fn.file_name, p.id,
          sType, p.parentId || "", p.modifiedTime || "", "SERVER_JS", fn.signature,
          pInfo, apis, String(fn.line_count || 1), String(fn.duplicate_count || 1), String(fn.file_mix_count || 1), fn.description || ""
        ].map(esc).join(","));
      });
      if ((!p.htmlItems || p.htmlItems.length === 0) && (!p.entries || p.entries.length === 0)) {
        rows.push([
          "", "", p.name, "", p.id,
          sType, p.parentId || "", p.modifiedTime || "", "", "",
          "", "", "0", "0", "0", p.error || "関数・HTMLなし"
        ].map(esc).join(","));
      }
    });
    return "\uFEFF" + rows.join("\n");
  }

  async function batchScanAllGasKnowledge(options = {}) {
    const includeCustomEl = document.getElementById("gasBatchIncludeCustom");
    const includeInternalEl = document.getElementById("gasBatchIncludeInternal");
    const includeCustom = options.includeCustom !== undefined ? Boolean(options.includeCustom) : (includeCustomEl ? includeCustomEl.checked : true);
    const includeInternal = options.includeInternal !== undefined ? Boolean(options.includeInternal) : (includeInternalEl ? includeInternalEl.checked : false);

    setBatchKnowledgeStatus("⏳ Drive API から全 GAS プロジェクト一覧を取得中...");
    setGasResultBox("⏳ GAS 関数ベース一括ナレッジスキャンを開始します...", false);

    try {
      const token = await getGoogleAccessTokenAuto(false);
      const driveFiles = await fetchAllDriveGasProjects(token);
      const customList = includeCustom ? loadCustomGasProjects() : [];
      const seenIds = new Set();
      const targets = [];

      customList.forEach((c) => {
        if (c && c.id && !seenIds.has(c.id)) {
          seenIds.add(c.id);
          targets.push({ ...c, sourceType: c.parentId ? "container_direct" : (c.sourceType || "direct") });
        }
      });
      driveFiles.forEach((f) => {
        if (f && f.id && !seenIds.has(f.id)) {
          seenIds.add(f.id);
          targets.push({ ...f, sourceType: "drive" });
        }
      });

      if (targets.length === 0) {
        setBatchKnowledgeStatus("⚠️ 対象の GAS プロジェクトが見つかりませんでした。", true);
        return null;
      }

      const scannedProjects = [];
      let totalKnowledgeRows = 0;

      for (let i = 0; i < targets.length; i++) {
        const proj = targets[i];
        setBatchKnowledgeStatus(`⏳ スキャン中 (${i + 1}/${targets.length}): ${proj.name}...`);
        let files = [];
        let errMsg = "";
        try {
          const url = `https://script.googleapis.com/v1/projects/${encodeURIComponent(proj.id)}/content`;
          const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok) {
            errMsg = data.error ? `${data.error.code}: ${data.error.message}` : `HTTP ${resp.status}`;
          } else {
            files = Array.isArray(data.files) ? data.files : [];
          }
        } catch (e) {
          errMsg = e.message;
        }

        const enrichedProj = {
          ...proj,
          fileCount: files.length,
          filesSummary: files.map((f) => f.name).join(", "),
          error: errMsg
        };

        const extracted = extractCatalogEntriesFromFiles(proj.id, proj.name, files, includeInternal);
        const knowRes = syncProjectFilesToDuckDbKnowledge(enrichedProj, files, includeInternal);
        totalKnowledgeRows += (knowRes.inserted || 0);

        scannedProjects.push({
          ...enrichedProj,
          entries: extracted.entries,
          htmlItems: extracted.htmlItems
        });

        if (i < targets.length - 1) {
          await new Promise((r) => setTimeout(r, 80));
        }
      }

      const diagnostics = enrichBatchFunctionDiagnostics(scannedProjects);

      const batchResult = {
        generatedAt: new Date().toISOString(),
        projectCount: scannedProjects.length,
        totalKnowledgeRows,
        diagnostics,
        projects: scannedProjects
      };
      lastBatchGasCatalog = batchResult;

      try {
        upsertGasProjectsToCsvTable(scannedProjects);
      } catch (_) {}
      try {
        const plugin = window.myhomeCsvPlugin;
        if (plugin && typeof plugin.registerCsvText === "function") {
          const csvNoBom = buildBatchKnowledgeCsv(batchResult).replace(/^\uFEFF/, "");
          plugin.registerCsvText("gas_functions_catalog", csvNoBom, "gas_batch_knowledge");
        }
      } catch (_) {}

      renderGasFuncOrganizerView();

      const msg = `✅ 関数ベース登録完了！ ${scannedProjects.length}プロジェクト / ${totalKnowledgeRows}件 (混在ファイル:${diagnostics.mixedFiles.length} / 重複関数:${diagnostics.duplicateFunctions.length})`;
      setBatchKnowledgeStatus(msg, false);
      setGasResultBox(
        `${msg}\n\n・DuckDBテーブル: gas_functions_catalog (1行=1関数) / gas_knowledge_catalog / gas_projects\n・「📝 関数ベースMD (Gemi用)」を押すと、役割カテゴリ別＋混在・重複診断付きの辞書を書き出せます！`,
        false
      );
      return batchResult;
    } catch (err) {
      const em = `❌ GAS一括スキャンエラー: ${err.message}`;
      setBatchKnowledgeStatus(em, true);
      setGasResultBox(em, true);
      throw err;
    }
  }

  async function scanSelectedGasKnowledge() {
    const sel = document.getElementById("cfgGasProjectSelect");
    const idInput = document.getElementById("cfgGasScriptId");
    const selectedId = (sel && sel.value) ? sel.value.trim() : extractScriptIdFromInput(idInput ? idInput.value : "");
    if (!selectedId) {
      const msg = "⚠️ 先に上のプルダウンからGASプロジェクトを選択するか、Script IDを入力してね。";
      setBatchKnowledgeStatus(msg, true);
      setGasResultBox(msg, true);
      return null;
    }

    const includeInternal = Boolean(document.getElementById("gasBatchIncludeInternal")?.checked);
    const selectedTitle = (sel && sel.selectedOptions && sel.selectedOptions[0])
      ? sel.selectedOptions[0].textContent.replace(/^[📌📂\s]+/, "").trim()
      : "";
    setBatchKnowledgeStatus(`⏳ 選択中プロジェクトをDuckDBへ登録中 (${selectedTitle || selectedId})...`);

    try {
      const token = await getGoogleAccessTokenAuto(false);
      const [metaResp, contentResp] = await Promise.all([
        fetch(`https://script.googleapis.com/v1/projects/${encodeURIComponent(selectedId)}`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        fetch(`https://script.googleapis.com/v1/projects/${encodeURIComponent(selectedId)}/content`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);
      const meta = await metaResp.json().catch(() => ({}));
      const content = await contentResp.json().catch(() => ({}));
      if (!contentResp.ok) {
        throw new Error(content.error ? `${content.error.code}: ${content.error.message}` : `HTTP ${contentResp.status}`);
      }

      const files = Array.isArray(content.files) ? content.files : [];
      currentProjectFiles = files;
      renderGasFileSelect(currentProjectFiles);

      const projName = (meta && meta.title) || selectedTitle || `GAS (${selectedId.slice(0, 8)}...)`;
      const enrichedProj = {
        id: selectedId,
        name: projName,
        parentId: (meta && meta.parentId) || "",
        sourceType: (meta && meta.parentId) ? "container_direct" : "selected",
        modifiedTime: (meta && meta.updateTime) || new Date().toISOString(),
        webViewLink: `https://script.google.com/d/${encodeURIComponent(selectedId)}/edit`,
        fileCount: files.length,
        filesSummary: files.map((f) => f.name).join(", "),
        error: ""
      };

      const extracted = extractCatalogEntriesFromFiles(selectedId, projName, files, includeInternal);
      const knowRes = syncProjectFilesToDuckDbKnowledge(enrichedProj, files, includeInternal);
      const projEntry = {
        ...enrichedProj,
        entries: extracted.entries,
        htmlItems: extracted.htmlItems
      };

      const existingProjects = (lastBatchGasCatalog && Array.isArray(lastBatchGasCatalog.projects))
        ? lastBatchGasCatalog.projects.filter((p) => p.id !== selectedId)
        : [];
      const mergedProjects = [projEntry, ...existingProjects];
      const diagnostics = enrichBatchFunctionDiagnostics(mergedProjects);
      const singleResult = {
        generatedAt: new Date().toISOString(),
        projectCount: mergedProjects.length,
        totalKnowledgeRows: mergedProjects.reduce((acc, p) => acc + (p.entries ? p.entries.length : 0), 0),
        diagnostics,
        projects: mergedProjects
      };
      lastBatchGasCatalog = singleResult;

      try {
        upsertGasProjectsToCsvTable([enrichedProj]);
      } catch (_) {}
      try {
        const plugin = window.myhomeCsvPlugin;
        if (plugin && typeof plugin.registerCsvText === "function") {
          const csvNoBom = buildBatchKnowledgeCsv(singleResult).replace(/^\uFEFF/, "");
          plugin.registerCsvText("gas_functions_catalog", csvNoBom, "gas_selected_knowledge");
        }
      } catch (_) {}

      renderGasFuncOrganizerView();

      const msg = `✅ 選択中GASをDuckDBへ登録完了！ 「${projName}」 (${files.length}ファイル / ${knowRes.inserted || 0}件登録)`;
      setBatchKnowledgeStatus(msg, false);
      setGasResultBox(
        `${msg}\n\n・登録先DuckDBテーブル: gas_projects / gas_knowledge_catalog / gas_functions_catalog\n・「⚡ SQL」タブで SELECT * FROM gas_knowledge_catalog WHERE project_id = '${selectedId}' のように確認できます！`,
        false
      );
      return singleResult;
    } catch (err) {
      const em = `❌ 選択中GAS DuckDB登録エラー: ${err.message}`;
      setBatchKnowledgeStatus(em, true);
      setGasResultBox(em, true);
      throw err;
    }
  }

  async function exportBatchGasKnowledge(format) {
    try {
      if (!lastBatchGasCatalog) {
        await batchScanAllGasKnowledge();
      }
      if (!lastBatchGasCatalog) return;
      if (format === "md") {
        downloadTextFile("GAS_Knowledge_By_Function.md", buildBatchKnowledgeMarkdown(lastBatchGasCatalog), "text/markdown;charset=utf-8");
      } else if (format === "csv") {
        downloadTextFile("GAS_Functions_Catalog.csv", buildBatchKnowledgeCsv(lastBatchGasCatalog), "text/csv;charset=utf-8");
      } else if (format === "json") {
        downloadTextFile("GAS_Knowledge_Catalog.json", JSON.stringify(lastBatchGasCatalog, null, 2), "application/json;charset=utf-8");
      }
      setBatchKnowledgeStatus(`📤 ${format.toUpperCase()} 書き出し完了！(${lastBatchGasCatalog.projectCount}プロジェクト)`);
    } catch (err) {
      setBatchKnowledgeStatus(`❌ 書き出しエラー: ${err.message}`, true);
    }
  }

  function sanitizeBaseFilename(name) {
    return String(name || "gas_project")
      .replace(/[\\/:*?"<>|]/g, "_")
      .replace(/\s+/g, "_")
      .slice(0, 60);
  }

  async function exportProjectJsdoc(format) {
    try {
      const includeEl = document.getElementById("gasJsdocIncludeInternal");
      const includeInternal = Boolean(includeEl && includeEl.checked);
      const catalog = collectProjectJsdocCatalog(includeInternal);
      const base = sanitizeBaseFilename(catalog.projectName) + "_jsdoc";
      const withDocCount = catalog.entries.filter((e) => e.has_jsdoc).length;

      if (format === "md_copy") {
        const md = buildJsdocMarkdown(catalog);
        await navigator.clipboard.writeText(md);
        setGasResultBox(
          `📋 JSDoc Markdown をクリップボードにコピーしました！\n対象: ${catalog.fileCount}ファイル / ${catalog.entries.length}関数（JSDocあり: ${withDocCount}件）`,
          false
        );
        return;
      }

      if (format === "md") {
        downloadTextFile(`${base}.md`, buildJsdocMarkdown(catalog), "text/markdown;charset=utf-8");
      } else if (format === "json") {
        downloadTextFile(`${base}.json`, JSON.stringify(catalog.entries, null, 2), "application/json;charset=utf-8");
      } else if (format === "csv") {
        downloadTextFile(`${base}.csv`, buildJsdocCsv(catalog), "text/csv;charset=utf-8");
      } else if (format === "html") {
        downloadTextFile(`${base}.html`, buildJsdocHtml(catalog), "text/html;charset=utf-8");
      }

      setGasResultBox(
        `📚 ${format.toUpperCase()} 書き出し完了！(${base}.${format})\n対象: ${catalog.fileCount}ファイル / ${catalog.entries.length}関数（JSDocあり: ${withDocCount}件）`,
        false
      );
    } catch (err) {
      setGasResultBox(`⚠️ JSDoc 書き出しエラー:\n${err.message}`, true);
    }
  }

  function classifyGasUploadFile(fileName) {
    const raw = String(fileName || "").trim();
    const dotIdx = raw.lastIndexOf(".");
    const ext = dotIdx >= 0 ? raw.slice(dotIdx + 1).toLowerCase() : "";
    const baseName = dotIdx >= 0 ? raw.slice(0, dotIdx) : raw;
    let type = "SERVER_JS";
    if (ext === "html" || ext === "htm") {
      type = "HTML";
    } else if (ext === "json") {
      type = "JSON";
    } else if (ext === "gs" || ext === "js" || ext === "ts") {
      type = "SERVER_JS";
    } else {
      throw new Error(`未対応の拡張子です: ${raw}（.html / .gs / .js / .json のみ対応）`);
    }
    const cleanName = baseName.replace(/[^a-zA-Z0-9_\-\.\u3040-\u30ff\u4e00-\u9faf]/g, "_") || "uploaded_file";
    return { name: cleanName, type, origName: raw };
  }

  async function uploadFilesToGasProject(fileList, scriptIdArg) {
    const filesArr = Array.from(fileList || []);
    if (filesArr.length === 0) return null;

    const idInput = document.getElementById("cfgGasScriptId");
    const projSel = document.getElementById("cfgGasProjectSelect");
    const scriptId = String(scriptIdArg || (idInput && idInput.value) || (projSel && projSel.value) || "").trim();
    if (!scriptId) {
      setGasResultBox("⚠️ 先に「📂 GAS一覧取得」から保存先プロジェクトを選ぶか、Script ID を入力してね。", true);
      return null;
    }

    let prepared = [];
    try {
      for (const f of filesArr) {
        const meta = classifyGasUploadFile(f.name);
        const source = await f.text();
        prepared.push({ name: meta.name, type: meta.type, source, origName: meta.origName });
      }
    } catch (err) {
      setGasResultBox(`⚠️ ファイル読込エラー: ${err.message}`, true);
      return null;
    }

    setGasResultBox(`⏳ 既存ファイル構成を確認中 (${scriptId})...`, false);
    try {
      const token = await getGoogleAccessTokenAuto(false);
      // 既存ファイルを壊さないため、常に最新構成を取得してからマージする
      const getUrl = `https://script.googleapis.com/v1/projects/${encodeURIComponent(scriptId)}/content`;
      const getResp = await fetch(getUrl, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const getData = await getResp.json().catch(() => ({}));
      if (!getResp.ok) {
        throw new Error(getData.error ? `${getData.error.code}: ${getData.error.message}` : `HTTP ${getResp.status}`);
      }
      const mergedFiles = Array.isArray(getData.files) ? [...getData.files] : [];

      let addedCount = 0;
      let updatedCount = 0;
      const summaryLines = [];
      let lastTouchedName = "";

      prepared.forEach((item) => {
        const idx = mergedFiles.findIndex((x) => x.name === item.name && x.type === item.type);
        if (idx >= 0) {
          mergedFiles[idx] = { ...mergedFiles[idx], source: item.source };
          updatedCount += 1;
          summaryLines.push(`・上書き: ${item.name} [${item.type}] ← ${item.origName}`);
        } else {
          mergedFiles.push({ name: item.name, type: item.type, source: item.source });
          addedCount += 1;
          summaryLines.push(`・新規追加: ${item.name} [${item.type}] ← ${item.origName}`);
        }
        lastTouchedName = item.name;
      });

      const ok = window.confirm(
        `GASプロジェクト (${scriptId}) へ保存しますか？\n新規追加: ${addedCount}件 / 上書き: ${updatedCount}件\n\n${summaryLines.join("\n")}`
      );
      if (!ok) {
        setGasResultBox("ℹ️ GAS保存をキャンセルしました。", false);
        return null;
      }

      setGasResultBox(`⏳ GASへアップロード保存中 (${prepared.length}件)...`, false);
      const putResp = await fetch(getUrl, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ files: mergedFiles })
      });
      const putData = await putResp.json().catch(() => ({}));
      if (!putResp.ok) {
        throw new Error(putData.error ? `${putData.error.code}: ${putData.error.message}` : `HTTP ${putResp.status}`);
      }

      currentProjectFiles = Array.isArray(putData.files) ? putData.files : mergedFiles;
      renderGasFileSelect(currentProjectFiles);

      // 保存したファイルを即エディタ＆Previewへ選択切替
      const fileSel = document.getElementById("gasFileSelect");
      const editor = document.getElementById("gasCodeEditor");
      const targetIdx = currentProjectFiles.findIndex((f) => f.name === lastTouchedName);
      if (targetIdx >= 0) {
        renderGasFileSelect(currentProjectFiles, targetIdx);
      }

      setGasResultBox(
        `✅ GAS保存完了！（新規 ${addedCount}件 / 上書き ${updatedCount}件）\n` +
        summaryLines.join("\n") +
        `\n\nエディタ＆Previewも最新ファイルに切り替えたよ！`,
        false
      );
      return putData;
    } catch (err) {
      setGasResultBox(`❌ GASドラッグ＆ドロップ保存エラー:\n${err.message}`, true);
      throw err;
    }
  }

  /* ==================== v4.5.9: GAS projects.getContent -> MCP JSON + SQL over Web + doGet セット生成 ==================== */
  let lastGeneratedMcpSowBundle = null;

  function setMcpSowStatus(msg, isError = false) {
    const el = document.getElementById("gasMcpSowStatus");
    if (!el) return;
    el.textContent = msg;
    el.style.color = isError ? "#b91c1c" : "#5b21b6";
  }

  function mapGasTypeToJsonSchema(rawType) {
    const t = String(rawType || "string").toLowerCase();
    if (/(number|int|float|double)/.test(t)) return "number";
    if (/bool/.test(t)) return "boolean";
    if (/(array|list)/.test(t)) return "array";
    if (/(object|json|map|dict)/.test(t)) return "object";
    return "string";
  }

  function buildMcpSowBundleFromCurrentProject(options = {}) {
    const includeInternalEl = document.getElementById("gasJsdocIncludeInternal");
    const includeInternal = options.includeInternal !== undefined
      ? Boolean(options.includeInternal)
      : Boolean(includeInternalEl && includeInternalEl.checked);

    let catalog = { scriptId: "starter_template", projectName: "MyHome_Starter", entries: [] };
    if (Array.isArray(currentProjectFiles) && currentProjectFiles.length > 0) {
      catalog = collectProjectJsdocCatalog(includeInternal);
    }

    const reservedNames = new Set([
      "doGet", "doPost", "sqlOverWeb", "onOpen", "onEdit", "onInstall",
      "sowSelectSheet_", "sowInsertSheet_", "sowEvalWhere_", "sowJsonOut_", "sowCallGasTool_"
    ]);
    const exposedEntries = (catalog.entries || []).filter((e) => !reservedNames.has(e.fnName));

    const tools = [
      {
        name: "sow_query",
        description: "SQL over Web (SoW v1.0): GAS内のテーブル(mcp_tools / gas_functions / バインド済みGSSシート)や登録関数をSQL形式で照会・登録・実行する",
        inputSchema: {
          type: "object",
          properties: {
            sql: { type: "string", description: "実行するSQL文 (例: SHOW TABLES / SELECT * FROM mcp_tools / SELECT * FROM sheet_Sheet1 LIMIT 20 / CALL funcName())" },
            spreadsheetId: { type: "string", description: "対象のGoogleスプレッドシートID（省略時はコンテナバインド先）" }
          },
          required: ["sql"]
        }
      }
    ];

    exposedEntries.forEach((fn) => {
      const properties = {};
      const required = [];
      (fn.params || []).forEach((p) => {
        properties[p.name] = {
          type: mapGasTypeToJsonSchema(p.type),
          description: p.desc || `${p.name} (${p.type || "string"})`
        };
        if (p.defaultExpr === undefined || p.defaultExpr === "") required.push(p.name);
      });
      tools.push({
        name: fn.fnName,
        description: fn.summary || `${fn.fileName} の GAS関数 ${fn.fnName}(${(fn.params || []).map((p) => p.name).join(", ")})`,
        inputSchema: { type: "object", properties, required },
        _gasMeta: { fileName: fn.fileName, paramsOrder: (fn.params || []).map((p) => p.name) }
      });
    });

    const mcpManifestObj = {
      protocolVersion: "2024-11-05",
      serverInfo: {
        name: `myhome-gas-mcp-${catalog.projectName || "starter"}`,
        version: "1.0.0",
        sourceScriptId: catalog.scriptId || "",
        generatedAt: new Date().toISOString()
      },
      tools
    };
    const mcpJsonText = JSON.stringify(mcpManifestObj, null, 2);

    const dispatchEntriesCode = exposedEntries.map((fn) => {
      const pOrder = (fn.params || []).map((p) => JSON.stringify(p.name)).join(", ");
      return `  ${JSON.stringify(fn.fnName)}: { params: [${pOrder}], invoke: function(args) { return ${fn.fnName}.apply(null, args); } }`;
    }).join(",\n");

    const codeGsLines = [
      `/**`,
      ` * MYHOME GAS MCP + SQL over Web (SoW v1.0) + doGet 統合ゲートウェイ`,
      ` * 元プロジェクト: ${catalog.projectName} (${catalog.scriptId})`,
      ` * 生成日時: ${new Date().toISOString()}`,
      ` */`,
      `var MYHOME_MCP_MANIFEST_ = ${mcpJsonText};`,
      `var MYHOME_MCP_TOOL_MAP_ = {\n${dispatchEntriesCode}\n};`,
      `function doGet(e) {`,
      `  var p = (e && e.parameter) || {};`,
      `  var mode = String(p.mode || p.format || "").toLowerCase();`,
      `  if (mode === "mcp" || mode === "tools") return sowJsonOut_({ ok: true, mcp: MYHOME_MCP_MANIFEST_ });`,
      `  if (mode === "sql" && p.sql) return sowJsonOut_(sqlOverWeb(String(p.sql), { spreadsheetId: p.spreadsheetId || "" }));`,
      `  if (mode === "call" && p.fn) {`,
      `    var args = []; try { if (p.args) args = JSON.parse(p.args); } catch (_) {}`,
      `    return sowJsonOut_(sowCallGasTool_(String(p.fn), args));`,
      `  }`,
      `  try {`,
      `    return HtmlService.createHtmlOutputFromFile("index")`,
      `      .setTitle(${JSON.stringify(String(catalog.projectName || "MYHOME MCP & SoW"))})`,
      `      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);`,
      `  } catch (err) {`,
      `    return sowJsonOut_({ ok: true, service: "MYHOME MCP + SoW", mcp: MYHOME_MCP_MANIFEST_, note: "index.html未配置のためJSON応答" });`,
      `  }`,
      `}`,
      `function doPost(e) {`,
      `  try {`,
      `    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";`,
      `    var body = JSON.parse(raw);`,
      `    if (body && body.jsonrpc === "2.0" && body.method) {`,
      `      var id = body.id !== undefined ? body.id : null;`,
      `      if (body.method === "initialize") return sowJsonOut_({ jsonrpc: "2.0", id: id, result: { protocolVersion: MYHOME_MCP_MANIFEST_.protocolVersion, serverInfo: MYHOME_MCP_MANIFEST_.serverInfo, capabilities: { tools: {} } } });`,
      `      if (body.method === "tools/list") return sowJsonOut_({ jsonrpc: "2.0", id: id, result: { tools: MYHOME_MCP_MANIFEST_.tools } });`,
      `      if (body.method === "tools/call") {`,
      `        var params = body.params || {}; var tName = String(params.name || ""); var tArgs = params.arguments || {};`,
      `        var out = (tName === "sow_query") ? sqlOverWeb(String(tArgs.sql || ""), tArgs) : sowCallGasTool_(tName, tArgs);`,
      `        return sowJsonOut_({ jsonrpc: "2.0", id: id, result: { content: [{ type: "text", text: JSON.stringify(out, null, 2) }], isError: !out.ok } });`,
      `      }`,
      `      return sowJsonOut_({ jsonrpc: "2.0", id: id, error: { code: -32601, message: "Method not found: " + body.method } });`,
      `    }`,
      `    var action = String((body && body.action) || "").toLowerCase();`,
      `    if (action === "mcp" || action === "tools") return sowJsonOut_({ ok: true, mcp: MYHOME_MCP_MANIFEST_ });`,
      `    if (action === "sql" || (body && body.sql)) return sowJsonOut_(sqlOverWeb(String(body.sql || ""), body || {}));`,
      `    if (action === "call" || (body && body.fn)) return sowJsonOut_(sowCallGasTool_(String(body.fn || ""), body.args || body.arguments || {}));`,
      `    return sowJsonOut_({ ok: false, error: "不明なリクエスト形式です。" });`,
      `  } catch (err) { return sowJsonOut_({ ok: false, error: err && err.message ? err.message : String(err) }); }`,
      `}`,
      `function sqlOverWeb(sql, options) {`,
      `  var q = String(sql || "").trim().replace(/;+$/, ""); var opts = options || {};`,
      `  if (!q) return { ok: false, error: "SQLが空です" };`,
      `  try {`,
      `    if (/^SHOW\\s+TABLES$/i.test(q)) {`,
      `      var tables = ["mcp_tools", "gas_functions"];`,
      `      try { var ss = opts.spreadsheetId ? SpreadsheetApp.openById(String(opts.spreadsheetId)) : SpreadsheetApp.getActiveSpreadsheet(); if (ss) ss.getSheets().forEach(function(sh){ tables.push("sheet_" + sh.getName()); }); } catch (_) {}`,
      `      return { ok: true, sql: q, rows: tables.map(function(t){ return { table_name: t }; }), count: tables.length };`,
      `    }`,
      `    if (/^SELECT\\b[\\s\\S]*\\bFROM\\s+(mcp_tools|gas_functions)\\b/i.test(q)) {`,
      `      var rows = MYHOME_MCP_MANIFEST_.tools.map(function(t){ return { name: t.name, description: t.description, required: (t.inputSchema && t.inputSchema.required) ? t.inputSchema.required.join(",") : "", file_name: (t._gasMeta && t._gasMeta.fileName) ? t._gasMeta.fileName : "Code_MCP_SoW.gs" }; });`,
      `      var lm = q.match(/\\bLIMIT\\s+(\\d+)/i); if (lm) rows = rows.slice(0, parseInt(lm[1], 10));`,
      `      return { ok: true, sql: q, rows: rows, count: rows.length };`,
      `    }`,
      `    var cm = q.match(/^(?:CALL|EXEC)\\s+([a-zA-Z0-9_$]+)\\s*(?:\\((.*)\\))?$/i);`,
      `    if (cm) {`,
      `      var rawArgStr = String(cm[2] || "").trim(); var parsedArgs = [];`,
      `      if (rawArgStr) { try { parsedArgs = JSON.parse("[" + rawArgStr.replace(/'/g, '"') + "]"); } catch (_) { parsedArgs = rawArgStr.split(",").map(function(s){ return s.trim().replace(/^['"]|['"]$/g, ""); }); } }`,
      `      return sowCallGasTool_(cm[1], parsedArgs);`,
      `    }`,
      `    var sm = q.match(/^SELECT\\s+([\\s\\S]+?)\\s+FROM\\s+(?:sheet_)?([a-zA-Z0-9_\\u3040-\\u30ff\\u4e00-\\u9faf-]+)(?:\\s+WHERE\\s+([\\s\\S]+?))?(?:\\s+LIMIT\\s+(\\d+))?$/i);`,
      `    if (sm) return sowSelectSheet_(sm[2], sm[3] || "", sm[4] ? parseInt(sm[4], 10) : 100, opts);`,
      `    var im = q.match(/^INSERT\\s+INTO\\s+(?:sheet_)?([a-zA-Z0-9_\\u3040-\\u30ff\\u4e00-\\u9faf-]+)\\s*(?:\\(([^)]+)\\))?\\s*VALUES\\s*\\(([^)]+)\\)$/i);`,
      `    if (im) return sowInsertSheet_(im[1], im[2] || "", im[3] || "", opts);`,
      `    return { ok: false, error: "未対応SQL: " + q };`,
      `  } catch (err) { return { ok: false, error: err && err.message ? err.message : String(err) }; }`,
      `}`,
      `function sowCallGasTool_(fnName, argsInput) {`,
      `  var entry = MYHOME_MCP_TOOL_MAP_[fnName]; if (!entry) return { ok: false, error: "未登録ツール: " + fnName };`,
      `  try {`,
      `    var arr = Array.isArray(argsInput) ? argsInput : (argsInput && typeof argsInput === "object" ? entry.params.map(function(n){ return argsInput[n]; }) : []);`,
      `    return { ok: true, tool: fnName, result: entry.invoke(arr) };`,
      `  } catch (err) { return { ok: false, tool: fnName, error: err && err.message ? err.message : String(err) }; }`,
      `}`,
      `function sowSelectSheet_(sheetName, whereClause, limitNum, opts) {`,
      `  var ss = opts.spreadsheetId ? SpreadsheetApp.openById(String(opts.spreadsheetId)) : SpreadsheetApp.getActiveSpreadsheet();`,
      `  if (!ss) return { ok: false, error: "アクティブなGSSがありません。spreadsheetIdを指定してください。" };`,
      `  var sh = ss.getSheetByName(sheetName) || ss.getSheets()[0]; if (!sh) return { ok: false, error: "シートなし: " + sheetName };`,
      `  var vals = sh.getDataRange().getValues(); if (!vals || vals.length === 0) return { ok: true, rows: [], count: 0 };`,
      `  var headers = vals[0].map(function(h, idx){ return String(h || ("col_" + (idx + 1))).trim(); }); var rows = [];`,
      `  for (var r = 1; r < vals.length; r++) {`,
      `    var obj = {}; for (var c = 0; c < headers.length; c++) obj[headers[c]] = vals[r][c];`,
      `    if (!whereClause || sowEvalWhere_(obj, whereClause)) { rows.push(obj); if (rows.length >= (limitNum || 100)) break; }`,
      `  }`,
      `  return { ok: true, sheet: sh.getName(), rows: rows, count: rows.length };`,
      `}`,
      `function sowInsertSheet_(sheetName, colsStr, valsStr, opts) {`,
      `  var ss = opts.spreadsheetId ? SpreadsheetApp.openById(String(opts.spreadsheetId)) : SpreadsheetApp.getActiveSpreadsheet();`,
      `  if (!ss) return { ok: false, error: "アクティブなGSSがありません。" };`,
      `  var sh = ss.getSheetByName(sheetName) || ss.insertSheet(sheetName);`,
      `  var vals = valsStr.split(",").map(function(s){ return s.trim().replace(/^['"]|['"]$/g, ""); });`,
      `  if (sh.getLastRow() === 0 && colsStr) sh.appendRow(colsStr.split(",").map(function(s){ return s.trim(); }));`,
      `  sh.appendRow(vals); return { ok: true, inserted: vals, sheet: sh.getName() };`,
      `}`,
      `function sowEvalWhere_(rowObj, whereClause) {`,
      `  var mEq = String(whereClause).match(/^([a-zA-Z0-9_\\u3040-\\u30ff\\u4e00-\\u9faf-]+)\\s*=\\s*['"]?([^'"]+)['"]?$/);`,
      `  if (mEq) return String(rowObj[mEq[1]] || "") === String(mEq[2]);`,
      `  var mLike = String(whereClause).match(/^([a-zA-Z0-9_\\u3040-\\u30ff\\u4e00-\\u9faf-]+)\\s+LIKE\\s+['"]%?([^'%]+)%?['"]$/i);`,
      `  if (mLike) return String(rowObj[mLike[1]] || "").toLowerCase().indexOf(String(mLike[2]).toLowerCase()) >= 0;`,
      `  return true;`,
      `}`,
      `function sowJsonOut_(obj) { return ContentService.createTextOutput(JSON.stringify(obj, null, 2)).setMimeType(ContentService.MimeType.JSON); }`
    ];
    const codeGsText = codeGsLines.join("\n");

    const indexHtmlText = [
      "<!DOCTYPE html><html lang='ja'><head><meta charset='UTF-8'/>",
      `<title>${escapeHtml(catalog.projectName || "MYHOME MCP & SQL over Web")}</title>`,
      "</head><body style='font-family:sans-serif;padding:16px;background:#f8fafc;'>",
      `<h2>🧩 MYHOME MCP ＋ SQL over Web (${escapeHtml(catalog.projectName || "Starter")})</h2>`,
      "<p>doGet / doPost (JSON-RPC 2.0 MCP) / sqlOverWeb() 統合済みセットです。</p>",
      `<pre id='manifestBox' style='background:#0f172a;color:#e2e8f0;padding:12px;border-radius:8px;overflow:auto;'>${escapeHtml(mcpJsonText)}</pre>`,
      "</body></html>"
    ].join("\n");

    lastGeneratedMcpSowBundle = {
      sourceScriptId: catalog.scriptId,
      sourceProjectName: catalog.projectName,
      toolCount: tools.length,
      mcpJsonText,
      codeGsText,
      indexHtmlText,
      mcpManifestObj
    };
    return lastGeneratedMcpSowBundle;
  }

  function previewMcpSowBundle() {
    try {
      const bundle = buildMcpSowBundleFromCurrentProject();
      const box = document.getElementById("gasMcpSowPreviewBox");
      if (box) {
        box.style.display = "block";
        box.textContent = `=== mcp_tools.json (${bundle.toolCount} tools) ===\n${bundle.mcpJsonText.slice(0, 2200)}\n\n=== Code_MCP_SoW.gs (先頭) ===\n${bundle.codeGsText.slice(0, 1200)}...`;
      }
      postHtmlToGasPreview(bundle.indexHtmlText);
      const titleEl = document.getElementById("gasPreviewTitle");
      if (titleEl) titleEl.textContent = `👁️ Preview: index.html (MCP+SoWコンソール / ${bundle.toolCount}ツール)`;
      setMcpSowStatus(`✅ 生成完了！公開ツール ${bundle.toolCount} 件 (sow_query + GAS関数 ${bundle.toolCount - 1} 件) のセットを作成しました。`);
      return bundle;
    } catch (err) {
      setMcpSowStatus(`❌ 生成エラー: ${err.message}`, true);
      throw err;
    }
  }

  async function copyMcpJsonFromKit() {
    const bundle = lastGeneratedMcpSowBundle || previewMcpSowBundle();
    await navigator.clipboard.writeText(bundle.mcpJsonText);
    setMcpSowStatus(`📋 mcp_tools.json (${bundle.toolCount} tools) をクリップボードへコピーしました！`);
  }

  function downloadMcpJsonFromKit() {
    const bundle = lastGeneratedMcpSowBundle || previewMcpSowBundle();
    const safeName = String(bundle.sourceProjectName || "myhome").replace(/[^\w\u3040-\u30ff\u4e00-\u9faf-]+/g, "_");
    downloadTextFile(`${safeName}_mcp_tools.json`, bundle.mcpJsonText, "application/json;charset=utf-8");
    setMcpSowStatus(`💾 ${safeName}_mcp_tools.json を保存しました！`);
  }

  async function injectMcpSowKitToCurrentProject() {
    const idInput = document.getElementById("cfgGasScriptId");
    const scriptId = String((idInput && idInput.value) || "").trim();
    if (!scriptId) {
      setMcpSowStatus("⚠️ 先に上の Script ID を設定し、「📥 コード取得」してください。", true);
      return null;
    }
    const bundle = buildMcpSowBundleFromCurrentProject();
    const ok = window.confirm(
      `現在の GAS (${scriptId}) に以下を追加・上書き注入しますか？\n\n・Code_MCP_SoW.gs (doGet / doPost / sqlOverWeb)\n・mcp_tools.json.html\n・index.html`
    );
    if (!ok) return null;

    setMcpSowStatus("⏳ 今のGASプロジェクトへセット注入中...");
    await saveFilesToProject(scriptId, [
      { name: "Code_MCP_SoW", type: "SERVER_JS", source: bundle.codeGsText },
      { name: "mcp_tools.json", type: "HTML", source: bundle.mcpJsonText },
      { name: "index", type: "HTML", source: bundle.indexHtmlText }
    ]);
    setMcpSowStatus(`✅ GAS (${scriptId}) へ Code_MCP_SoW.gs / mcp_tools.json.html / index.html を注入しました！`);
    return { ok: true, scriptId, toolCount: bundle.toolCount };
  }

  async function createNewMcpSowGasProject(options = {}) {
    const bundle = buildMcpSowBundleFromCurrentProject(options);
    const titleInput = document.getElementById("gasMcpKitProjectTitle");
    const includeSrcEl = document.getElementById("gasMcpKitIncludeSourceFns");
    const autoDeployEl = document.getElementById("gasMcpKitAutoDeploy");

    const nowDate = new Date().toISOString().slice(0, 10);
    const baseName = String(bundle.sourceProjectName || "Starter").replace(/[^\w\u3040-\u30ff\u4e00-\u9faf-]+/g, "_");
    const title = String(options.title || (titleInput && titleInput.value) || "").trim() || `MyHome_MCP_SoW_${baseName}_${nowDate}`;
    const includeSourceFns = options.includeSourceFns !== undefined ? Boolean(options.includeSourceFns) : Boolean(includeSrcEl ? includeSrcEl.checked : true);
    const autoDeploy = options.autoDeploy !== undefined ? Boolean(options.autoDeploy) : Boolean(autoDeployEl ? autoDeployEl.checked : true);

    setMcpSowStatus(`⏳ 新規GAS「${title}」を作成中...`);
    try {
      const token = await getGoogleAccessTokenAuto(false);
      const createResp = await fetch("https://script.googleapis.com/v1/projects", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ title })
      });
      const proj = await createResp.json().catch(() => ({}));
      if (!createResp.ok || !proj.scriptId) {
        throw new Error(proj.error ? `${proj.error.code}: ${proj.error.message}` : `HTTP ${createResp.status}`);
      }
      const newScriptId = proj.scriptId;

      const manifestObj = {
        timeZone: "Asia/Tokyo",
        dependencies: {},
        exceptionLogging: "STACKDRIVER",
        runtimeVersion: "V8",
        webapp: { executeAs: "USER_DEPLOYING", access: "ANYONE_ANONYMOUS" }
      };

      const filesToPush = [
        { name: "appsscript", type: "JSON", source: JSON.stringify(manifestObj, null, 2) },
        { name: "Code_MCP_SoW", type: "SERVER_JS", source: bundle.codeGsText },
        { name: "mcp_tools.json", type: "HTML", source: bundle.mcpJsonText },
        { name: "index", type: "HTML", source: bundle.indexHtmlText }
      ];

      if (includeSourceFns && Array.isArray(currentProjectFiles)) {
        const skipNames = new Set(["appsscript", "Code_MCP_SoW", "mcp_tools.json", "index"]);
        currentProjectFiles.forEach((f) => {
          if (!f || !f.name || skipNames.has(f.name)) return;
          if (f.type === "SERVER_JS" || !f.type) {
            filesToPush.push({ name: f.name, type: "SERVER_JS", source: String(f.source || "") });
          }
        });
      }

      const putResp = await fetch(`https://script.googleapis.com/v1/projects/${encodeURIComponent(newScriptId)}/content`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ files: filesToPush })
      });
      const putData = await putResp.json().catch(() => ({}));
      if (!putResp.ok) {
        throw new Error(putData.error ? `${putData.error.code}: ${putData.error.message}` : `PUT HTTP ${putResp.status}`);
      }

      let webAppUrl = "";
      let deployNote = "";
      if (autoDeploy) {
        try {
          const verResp = await fetch(`https://script.googleapis.com/v1/projects/${encodeURIComponent(newScriptId)}/versions`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ description: "MYHOME MCP+SoW v1.0" })
          });
          const verData = await verResp.json().catch(() => ({}));
          if (verResp.ok && verData.versionNumber) {
            const depResp = await fetch(`https://script.googleapis.com/v1/projects/${encodeURIComponent(newScriptId)}/deployments`, {
              method: "POST",
              headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
              body: JSON.stringify({ versionNumber: verData.versionNumber, manifestFileName: "appsscript", description: "MYHOME MCP+SoW WebApp" })
            });
            const depData = await depResp.json().catch(() => ({}));
            if (depResp.ok && depData.entryPoints) {
              const ep = depData.entryPoints.find((e) => e.entryPointType === "WEB_APP");
              if (ep && ep.webApp && ep.webApp.url) webAppUrl = ep.webApp.url;
            }
          }
          if (!webAppUrl) deployNote = "（WebアプリURLはGASエディタ右上の「デプロイ」から確認・承認してください）";
        } catch (_) {
          deployNote = "（自動デプロイ未完了：GASエディタから「デプロイ」してください）";
        }
      }

      const editUrl = `https://script.google.com/d/${newScriptId}/edit`;
      upsertGasProjectsToCsvTable([{
        id: newScriptId,
        name: title,
        sourceType: "created_mcp_sow",
        webViewLink: editUrl,
        modifiedTime: new Date().toISOString()
      }]);

      const box = document.getElementById("gasMcpSowPreviewBox");
      if (box) {
        box.style.display = "block";
        box.textContent =
          `✅ 配布用新規GASを作成しました！\n` +
          `・プロジェクト名: ${title}\n` +
          `・Script ID: ${newScriptId}\n` +
          `・編集URL: ${editUrl}\n` +
          (webAppUrl ? `・WebアプリURL (doGet/doPost): ${webAppUrl}\n・MCP JSON取得: ${webAppUrl}?mode=mcp\n` : "") +
          `・含まれるファイル: ${filesToPush.map((x) => x.name).join(", ")}\n` +
          (deployNote ? `・メモ: ${deployNote}\n` : "");
      }

      if (window.myhomePanelApi && typeof window.myhomePanelApi.appendChatBubble === "function") {
        window.myhomePanelApi.appendChatBubble(
          "assistant",
          `🚀 配布用 GAS セット「${title}」を新規作成したよ！\n` +
          `- Script ID: \`${newScriptId}\`\n` +
          `- 編集URL: ${editUrl}\n` +
          (webAppUrl ? `- Webアプリ (doGet/doPost/MCP): ${webAppUrl}\n- MCP JSON: ${webAppUrl}?mode=mcp\n` : "") +
          `- 含まれるファイル: ${filesToPush.map((x) => x.name).join(", ")}`
        );
      }

      setMcpSowStatus(`✅ 新規GAS「${title}」作成＆注入完了！(${newScriptId})`);
      return { ok: true, scriptId: newScriptId, title, editUrl, webAppUrl, files: filesToPush.map((x) => x.name) };
    } catch (err) {
      setMcpSowStatus(`❌ 新規GAS作成失敗: ${err.message}`, true);
      throw err;
    }
  }

  function bindGasPluginUI() {
    loadFuncArgsHistory();
    loadGasRunHistoryStorage();

    document.getElementById("gasExportWorkflowBtn")?.addEventListener("click", () => {
      exportGasWorkflowGuide().catch(() => {});
    });
    document.getElementById("gasOpenHistoryTableBtn")?.addEventListener("click", () => {
      syncGasRunHistoryToCsvTable();
      document.querySelector('.tab-btn[data-tab="sql"]')?.click();
    });
    document.getElementById("gasClearHistoryBtn")?.addEventListener("click", () => {
      gasRunHistoryList = [];
      saveGasRunHistoryStorage();
      syncGasRunHistoryToCsvTable();
      renderGasRunHistoryList();
      setGasAuthStatus("🗑️ 実行履歴をクリアしたよ", true);
    });

    const testBtn = document.getElementById("gasTestTokenBtn");
    if (testBtn) testBtn.addEventListener("click", testOAuthToken);

    const listBtn = document.getElementById("gasListProjectsBtn");
    if (listBtn) listBtn.addEventListener("click", () => listGasProjects().catch(() => {}));

    const openHomeBtn = document.getElementById("gasOpenHomeBtn");
    if (openHomeBtn) {
      openHomeBtn.addEventListener("click", async () => {
        const url = "https://script.google.com/home";
        try {
          if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.create) {
            await chrome.tabs.create({ url });
            return;
          }
        } catch (_) {}
        window.open(url, "_blank", "noopener");
      });
    }

    const projSel = document.getElementById("cfgGasProjectSelect");
    const idInput = document.getElementById("cfgGasScriptId");
    if (projSel && idInput) {
      projSel.addEventListener("change", () => {
        if (projSel.value) idInput.value = projSel.value;
      });
    }

    const getBtn = document.getElementById("gasGetContentBtn");
    if (getBtn) getBtn.addEventListener("click", () => getGasProjectContent().catch(() => {}));

    const saveTblBtn = document.getElementById("gasSaveToTableBtn");
    if (saveTblBtn) saveTblBtn.addEventListener("click", () => registerGasScriptIdAndSaveTable().catch(() => {}));

    const fileSel = document.getElementById("gasFileSelect");
    const editor = document.getElementById("gasCodeEditor");
    if (fileSel && editor) {
      fileSel.addEventListener("change", () => {
        const idx = parseInt(fileSel.value, 10);
        if (!Number.isNaN(idx) && currentProjectFiles[idx]) {
          editor.value = currentProjectFiles[idx].source || "";
          renderGasFuncOutline(currentProjectFiles[idx]);
          renderGasFilePreview(currentProjectFiles[idx]);
          syncCodeMirrorFromFile(currentProjectFiles[idx]);
          renderGasFileExplorer();
        }
      });
    }

    if (editor) {
      editor.addEventListener("input", () => {
        const idx = fileSel ? parseInt(fileSel.value, 10) : 0;
        if (!Number.isNaN(idx) && currentProjectFiles[idx]) {
          currentProjectFiles[idx] = { ...currentProjectFiles[idx], source: editor.value };
          renderGasFuncOutline(currentProjectFiles[idx]);
          renderGasFilePreview(currentProjectFiles[idx]);
          syncCodeMirrorFromFile(currentProjectFiles[idx]);
        }
      });
    }

    const toggleExpBtn = document.getElementById("gasToggleExplorerBtn");
    const expBody = document.getElementById("gasExplorerBody");
    if (toggleExpBtn && expBody) {
      toggleExpBtn.addEventListener("click", () => {
        expBody.classList.toggle("collapsed");
      });
    }
    document.getElementById("gasNewGsBtn")?.addEventListener("click", () => createNewGasFile("SERVER_JS"));
    document.getElementById("gasNewHtmlBtn")?.addEventListener("click", () => createNewGasFile("HTML"));
    document.getElementById("gasExplorerFilterInput")?.addEventListener("input", () => renderGasFileExplorer());

    const rawToggleBtn = document.getElementById("gasToggleRawTextareaBtn");
    const cmFrameEl = document.getElementById("gasCodeMirrorFrame");
    if (rawToggleBtn && cmFrameEl && editor) {
      rawToggleBtn.addEventListener("click", () => {
        gasRawEditorMode = !gasRawEditorMode;
        cmFrameEl.style.display = gasRawEditorMode ? "none" : "block";
        editor.style.display = gasRawEditorMode ? "block" : "none";
        rawToggleBtn.classList.toggle("active", gasRawEditorMode);
      });
    }

    const prmInput = document.getElementById("cfgGasRunParams");
    if (prmInput) {
      prmInput.addEventListener("input", syncJsonToDynamicInputs);
    }

    const updBtn = document.getElementById("gasUpdateContentBtn");
    if (updBtn) updBtn.addEventListener("click", () => updateGasProjectContent().catch(() => {}));

    const runBtn = document.getElementById("gasRunScriptBtn");
    if (runBtn) runBtn.addEventListener("click", () => runGasFunction().catch(() => {}));

    document.querySelectorAll(".gas-mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.getAttribute("data-gas-mode") || "split";
        gasViewMode = mode;
        applyGasViewMode();
      });
    });
    applyGasViewMode();

    // v4.0.6: GAS HTML Preview フルスクリーン＆別タブフル画面
    const fsBtn = document.getElementById("gasPreviewFullscreenBtn");
    const prevPane = document.getElementById("gasPreviewPane");
    const setGasPreviewFullscreen = (on) => {
      if (!prevPane) return;
      prevPane.classList.toggle("is-fullscreen", Boolean(on));
      if (fsBtn) {
        fsBtn.textContent = on ? "✕ 解除 (Esc)" : "⛶ 全画面";
        fsBtn.classList.toggle("btn-primary", Boolean(on));
        fsBtn.classList.toggle("btn-sub", !on);
      }
    };
    if (fsBtn && prevPane) {
      fsBtn.addEventListener("click", () => {
        const next = !prevPane.classList.contains("is-fullscreen");
        setGasPreviewFullscreen(next);
      });
      document.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape" && prevPane.classList.contains("is-fullscreen")) {
          setGasPreviewFullscreen(false);
        }
      });
    }

    const newTabBtn = document.getElementById("gasPreviewNewTabBtn");
    if (newTabBtn) {
      newTabBtn.addEventListener("click", () => {
        const url = chrome.runtime.getURL("sandbox_preview.html");
        const win = window.open(url, "_blank");
        if (win) {
          openedGasPreviewWindows.add(win);
          setTimeout(() => {
            if (!win.closed) {
              try {
                win.postMessage({ type: "MYHOME_SANDBOX_RENDER", html: pendingGasPreviewHtml }, "*");
              } catch (_) {}
            }
          }, 250);
        }
      });
    }

    const expMdBtn = document.getElementById("gasExportJsdocMdBtn");
    if (expMdBtn) expMdBtn.addEventListener("click", () => exportProjectJsdoc("md"));
    const copyMdBtn = document.getElementById("gasCopyJsdocMdBtn");
    if (copyMdBtn) copyMdBtn.addEventListener("click", () => exportProjectJsdoc("md_copy"));
    const expJsonBtn = document.getElementById("gasExportJsdocJsonBtn");
    if (expJsonBtn) expJsonBtn.addEventListener("click", () => exportProjectJsdoc("json"));
    const expCsvBtn = document.getElementById("gasExportJsdocCsvBtn");
    if (expCsvBtn) expCsvBtn.addEventListener("click", () => exportProjectJsdoc("csv"));
    document.getElementById("gasBatchKnowledgeScanBtn")?.addEventListener("click", () => {
      batchScanAllGasKnowledge().catch(() => {});
    });
    document.getElementById("gasSelectedKnowledgeScanBtn")?.addEventListener("click", () => {
      scanSelectedGasKnowledge().catch(() => {});
    });
    document.getElementById("gasBatchExportMdBtn")?.addEventListener("click", () => {
      exportBatchGasKnowledge("md").catch(() => {});
    });
    document.getElementById("gasBatchExportCsvBtn")?.addEventListener("click", () => {
      exportBatchGasKnowledge("csv").catch(() => {});
    });
    document.getElementById("gasBatchExportJsonBtn")?.addEventListener("click", () => {
      exportBatchGasKnowledge("json").catch(() => {});
    });
    document.getElementById("gasFuncOrgSearchInput")?.addEventListener("input", () => {
      renderGasFuncOrganizerView();
    });
    document.getElementById("gasFuncOrgFilterSelect")?.addEventListener("change", () => {
      renderGasFuncOrganizerView();
    });

    const expHtmlBtn = document.getElementById("gasExportJsdocHtmlBtn");
    if (expHtmlBtn) expHtmlBtn.addEventListener("click", () => exportProjectJsdoc("html"));

    document.getElementById("gasBuildMcpSowKitBtn")?.addEventListener("click", () => {
      try { previewMcpSowBundle(); } catch (_) {}
    });
    document.getElementById("gasCopyMcpJsonBtn")?.addEventListener("click", () => {
      copyMcpJsonFromKit().catch(() => {});
    });
    document.getElementById("gasDownloadMcpJsonBtn")?.addEventListener("click", () => {
      try { downloadMcpJsonFromKit(); } catch (_) {}
    });
    document.getElementById("gasInjectMcpSowToCurrentBtn")?.addEventListener("click", () => {
      injectMcpSowKitToCurrentProject().catch(() => {});
    });
    document.getElementById("gasCreateNewMcpSowProjectBtn")?.addEventListener("click", () => {
      createNewMcpSowGasProject().catch(() => {});
    });

    // v4.0.1: GAS ドラッグ＆ドロップ保存バインド
    const dropZone = document.getElementById("gasFileDropZone");
    const pickBtn = document.getElementById("gasPickUploadFileBtn");
    const fileInput = document.getElementById("gasUploadFileInput");

    if (pickBtn && fileInput) {
      pickBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        fileInput.click();
      });
    }
    if (fileInput) {
      fileInput.addEventListener("change", () => {
        if (fileInput.files && fileInput.files.length > 0) {
          uploadFilesToGasProject(fileInput.files).catch(() => {});
          fileInput.value = "";
        }
      });
    }

    function attachGasDropTarget(el, highlightTarget) {
      if (!el) return;
      el.addEventListener("dragover", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (highlightTarget) {
          highlightTarget.style.background = "#ccfbf1";
          highlightTarget.style.borderColor = "#0f766e";
        }
      });
      el.addEventListener("dragleave", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (highlightTarget) {
          highlightTarget.style.background = "#f0fdfa";
          highlightTarget.style.borderColor = "#0d9488";
        }
      });
      el.addEventListener("drop", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (highlightTarget) {
          highlightTarget.style.background = "#f0fdfa";
          highlightTarget.style.borderColor = "#0d9488";
        }
        const files = e.dataTransfer && e.dataTransfer.files;
        if (files && files.length > 0) {
          uploadFilesToGasProject(files).catch(() => {});
        }
      });
    }

    if (dropZone) {
      dropZone.addEventListener("click", () => {
        if (fileInput) fileInput.click();
      });
      attachGasDropTarget(dropZone, dropZone);
    }
    // プロジェクト一覧ドロップダウンやコードエディタ側へのドロップにも対応
    attachGasDropTarget(projSel, dropZone);
    attachGasDropTarget(editor, dropZone);
  }

  window.myhomeGasApi = {
    getAccessToken: getGoogleAccessTokenAuto,
    listProjects: listGasProjects,
    registerGasScriptIdAndSaveTable,
    upsertGasProjectsToCsvTable,
    getContent: getGasProjectContent,
    updateContent: updateGasProjectContent,
    saveFiles: saveFilesToProject,
    getCurrentFiles: () => (Array.isArray(currentProjectFiles) ? [...currentProjectFiles] : []),
    runFunction: runGasFunction,
    runFunctionDirect: runGasFunctionDirect,
    recordExecution: recordGasExecution,
    getExecutionHistory: () => [...gasRunHistoryList],
    exportWorkflowGuide: exportGasWorkflowGuide,
    parseFunctions: parseGasFunctionsFromSource,
    collectJsdocCatalog: collectProjectJsdocCatalog,
    exportJsdoc: exportProjectJsdoc,
    batchScanAllGasKnowledge,
    exportBatchGasKnowledge,
    syncProjectFilesToDuckDbKnowledge,
    uploadFiles: uploadFilesToGasProject,
    buildMcpSowBundle: buildMcpSowBundleFromCurrentProject,
    injectMcpSowToCurrent: injectMcpSowKitToCurrentProject,
    createNewMcpSowProject: createNewMcpSowGasProject
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindGasPluginUI);
  } else {
    bindGasPluginUI();
  }
})();
