/**
 * miniGEMI / HF母艦 (FastAPI + Gradio + MCP) 連携プラグイン (v3.8.3)
 */
(function initMiniGemiHfPlugin() {
  const DEFAULT_HF_BASE_URL = "";
  const DEFAULT_MODEL_NAME = "gemma-4-e4b";
  const PORTAL_FASTAPI_URL = "https://sites.google.com/bpmchat.com/bpmchat/fastapi";

  let lastOpenApiSummary = "";

  function getConfig() {
    return (typeof state !== "undefined" && state.config) ? state.config : {};
  }

  function getBaseUrl() {
    const el = document.getElementById("cfgHfSpaceUrl");
    let raw = el ? el.value.trim() : (getConfig().hfSpaceUrl || DEFAULT_HF_BASE_URL);
    if (!raw) {
      const llmEl = document.getElementById("cfgLocalLlmUrl");
      const llmRaw = llmEl ? llmEl.value.trim() : (getConfig().localLlmUrl || "");
      if (llmRaw && /\.hf\.space/i.test(llmRaw)) {
        raw = llmRaw.replace(/\/v1\/chat\/completions.*$/i, "").replace(/\/chat\/completions.*$/i, "");
      }
    }
    return (raw || "").replace(/\/+$/, "");
  }

  function getHfToken() {
    const el = document.getElementById("cfgHfToken");
    return el ? el.value.trim() : (getConfig().hfToken || "").trim();
  }

  function getMcpUrl() {
    const el = document.getElementById("cfgMcpEndpointUrl");
    const val = el ? el.value.trim() : (getConfig().mcpUrl || "").trim();
    if (val) return val;
    const base = getBaseUrl();
    return base ? `${base}/mcp` : "";
  }

  function buildAuthHeaders(extra = {}) {
    const headers = { ...extra };
    const token = getHfToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
    return headers;
  }

  function setStatus(msg, ok = true) {
    const el = document.getElementById("miniGemiStatusText");
    if (!el) return;
    el.textContent = msg;
    el.style.color = ok ? "var(--teal-dark)" : "#b91c1c";
  }

  function setOutput(text) {
    const el = document.getElementById("miniGemiOutputBox");
    if (!el) return;
    el.value = typeof text === "string" ? text : JSON.stringify(text, null, 2);
  }

  function applyMiniGemiPresetToLlm() {
    const base = getBaseUrl();
    if (!base) {
      setStatus("⚠️ 先に HF Space ベース URL を入力してね！", false);
      const urlInp = document.getElementById("cfgHfSpaceUrl");
      if (urlInp) urlInp.focus();
      return;
    }
    const token = getHfToken();
    const provEl = document.getElementById("cfgAiProvider");
    const urlEl = document.getElementById("cfgLocalLlmUrl");
    const modEl = document.getElementById("cfgLocalLlmModel");
    const keyEl = document.getElementById("cfgLocalLlmApiKey");

    if (provEl) provEl.value = "openai_compat";
    if (urlEl) urlEl.value = `${base}/v1/chat/completions`;
    if (modEl && (!modEl.value.trim() || modEl.value.includes("your-space") || modEl.value === "google/gemma-4-e4b-it")) {
      modEl.value = DEFAULT_MODEL_NAME;
    }
    if (keyEl && token && !keyEl.value.trim()) keyEl.value = token;
    if (typeof updateAiProviderConfigVisibility === "function") updateAiProviderConfigVisibility();
    if (typeof saveConfigFromFormSilent === "function") saveConfigFromFormSilent();
    setStatus(`✅ AIエンジンを miniGEMI (${base}/v1/chat/completions) に切替・保存したよ！`, true);
  }

  async function fetchOpenApiAndModels() {
    const base = getBaseUrl();
    if (!base) {
      setStatus("⚠️ 先に HF Space ベース URL を入力してね！", false);
      return;
    }
    setStatus("⏳ OpenAPI (/openapi.json) とモデル一覧を取得中...", true);
    try {
      const [specRes, modelsRes] = await Promise.all([
        fetch(`${base}/openapi.json`, { headers: buildAuthHeaders() }).catch(() => null),
        fetch(`${base}/v1/models`, { headers: buildAuthHeaders() }).catch(() => null)
      ]);
      const lines = [`=== miniGEMI / HF母艦 (${base}) ===`];
      let modelNames = [];
      if (modelsRes && modelsRes.ok) {
        const mJson = await modelsRes.json().catch(() => null);
        const list = Array.isArray(mJson?.data) ? mJson.data : (Array.isArray(mJson) ? mJson : []);
        modelNames = list.map((m) => m.id || m.name || String(m)).filter(Boolean);
        lines.push(`📦 Models (/v1/models): ${modelNames.length ? modelNames.join(", ") : JSON.stringify(mJson)}`);
      } else {
        lines.push(`⚠️ /v1/models 取得スキップ (HTTP ${modelsRes ? modelsRes.status : "network"})`);
      }
      if (specRes && specRes.ok) {
        const spec = await specRes.json();
        const title = spec.info?.title || "FastAPI";
        const ver = spec.info?.version || "";
        const paths = Object.keys(spec.paths || {});
        lines.push(`📜 OpenAPI: ${title} v${ver} (${paths.length} endpoints)`);
        lines.push("--- 主なエンドポイント ---");
        paths.slice(0, 35).forEach((p) => {
          const methods = Object.keys(spec.paths[p] || {}).map((m) => m.toUpperCase()).join(",");
          lines.push(`  [${methods}] ${p}`);
        });
        if (paths.length > 35) lines.push(`  ...ほか ${paths.length - 35} 件`);
        lastOpenApiSummary = [
          `[miniGEMI HF母艦 FastAPI仕様] BaseURL: ${base}`,
          modelNames.length ? `Models: ${modelNames.join(", ")}` : `DefaultModel: ${DEFAULT_MODEL_NAME}`,
          `OpenAPI: ${title} ${ver} (${paths.length} paths)`,
          `主要API: ${paths.filter((p) => p.startsWith("/v1") || p.startsWith("/gradio_api/call") || p.includes("mcp")).slice(0, 15).join(", ")}`
        ].join(" / ");
        setStatus(`✅ OpenAPI取得完了 (${paths.length}件)！ナレッジ登録もできるよ✨`, true);
      } else {
        throw new Error(`OpenAPI取得失敗 (HTTP ${specRes ? specRes.status : "通信エラー"})`);
      }
      setOutput(lines.join("\n"));
    } catch (err) {
      setStatus(`❌ ${err.message}`, false);
      setOutput(String(err));
    }
  }

  function saveOpenApiToMemories() {
    if (!lastOpenApiSummary) {
      setStatus("⚠️ 先に「📜 OpenAPI取得」を押して仕様を読み込んでね！", false);
      return;
    }
    if (typeof state !== "undefined" && Array.isArray(state.memories)) {
      const exists = state.memories.some((m) => m.includes(getBaseUrl()) && m.includes("miniGEMI HF母艦"));
      if (!exists) {
        state.memories.push(lastOpenApiSummary);
        if (typeof saveMemoriesToStorage === "function") saveMemoriesToStorage();
        if (typeof renderMemories === "function") renderMemories();
      }
      setStatus("📌 OpenAPI仕様をチャット確定記憶 (Saved Info) に登録したよ！", true);
    }
  }

  async function fetchGradioInfo() {
    const base = getBaseUrl();
    if (!base) {
      setStatus("⚠️ 先に HF Space ベース URL を入力してね！", false);
      return;
    }
    setStatus("⏳ Gradio API (/gradio_api/info) を取得中...", true);
    try {
      const res = await fetch(`${base}/gradio_api/info`, { headers: buildAuthHeaders() });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const info = await res.json();
      const named = info.named_endpoints || {};
      const keys = Object.keys(named);
      const sel = document.getElementById("miniGemiGradioApiName");
      if (sel && keys.length > 0 && !sel.value.trim()) sel.value = keys[0].replace(/^\//, "");
      setOutput({ endpoint_count: keys.length, endpoints: named });
      setStatus(`✅ Gradio API情報取得 (${keys.length}個): ${keys.join(", ")}`, true);
    } catch (err) {
      setStatus(`❌ Gradio info 取得失敗: ${err.message}`, false);
      setOutput(String(err));
    }
  }

  async function callGradioEndpoint(apiNameInput, dataArrayInput) {
    const base = getBaseUrl();
    if (!base) {
      setStatus("⚠️ 先に HF Space ベース URL を入力してね！", false);
      return;
    }
    const apiName = String(apiNameInput || (document.getElementById("miniGemiGradioApiName")?.value || "chat")).trim().replace(/^\//, "");
    let dataArr;
    if (Array.isArray(dataArrayInput)) {
      dataArr = dataArrayInput;
    } else {
      const raw = document.getElementById("miniGemiGradioPayload")?.value || '["こんにちは！"]';
      try {
        dataArr = JSON.parse(raw);
        if (!Array.isArray(dataArr)) dataArr = [dataArr];
      } catch (_) {
        dataArr = [raw];
      }
    }
    setStatus(`⏳ Gradio /gradio_api/call/v2/${apiName} 実行中...`, true);
    try {
      const postRes = await fetch(`${base}/gradio_api/call/v2/${encodeURIComponent(apiName)}`, {
        method: "POST",
        headers: buildAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ data: dataArr })
      });
      if (!postRes.ok) throw new Error(`POST HTTP ${postRes.status}`);
      const { event_id } = await postRes.json();
      if (!event_id) throw new Error("event_id が返却されませんでした");
      const sseRes = await fetch(`${base}/gradio_api/call/v2/${encodeURIComponent(apiName)}/${encodeURIComponent(event_id)}`, {
        headers: buildAuthHeaders()
      });
      if (!sseRes.ok) throw new Error(`GET event HTTP ${sseRes.status}`);
      const sseText = await sseRes.text();
      setOutput(sseText);
      setStatus(`✅ Gradio ${apiName} 実行完了`, true);
      return sseText;
    } catch (err) {
      setStatus(`❌ Gradio実行エラー: ${err.message}`, false);
      setOutput(String(err));
      throw err;
    }
  }


  function dataUrlToBlob(dataUrl, fallbackMime = "image/png") {
    const raw = String(dataUrl || "");
    const match = raw.match(/^data:([^;]+);base64,(.+)$/);
    const mime = match ? (match[1] || fallbackMime) : fallbackMime;
    const b64 = match ? match[2] : raw;
    const binStr = atob(b64);
    const len = binStr.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    return { blob: new Blob([bytes], { type: mime }), mime };
  }

  function extractGradioTextFromResult(parsed) {
    if (parsed == null) return "";
    if (typeof parsed === "string") return parsed;
    if (Array.isArray(parsed)) {
      if (parsed.length === 0) return "";
      const first = parsed[0];
      if (typeof first === "string") return first;
      if (first && typeof first === "object") {
        return first.text || first.content || first.message || JSON.stringify(parsed, null, 2);
      }
      return String(first);
    }
    if (typeof parsed === "object") {
      if (typeof parsed.text === "string") return parsed.text;
      if (typeof parsed.content === "string") return parsed.content;
      if (Array.isArray(parsed.data)) return extractGradioTextFromResult(parsed.data);
      return JSON.stringify(parsed, null, 2);
    }
    return String(parsed);
  }

  function parseGradioSseComplete(sseText) {
    const lines = String(sseText || "").split(/\r?\n/);
    let currentEvent = "";
    let lastData = null;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line.startsWith("event:")) {
        currentEvent = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        const dataStr = line.slice(5).trim();
        if (currentEvent === "complete") {
          try {
            lastData = JSON.parse(dataStr);
          } catch (_) {
            lastData = dataStr;
          }
        } else if (currentEvent === "error") {
          throw new Error("Gradio 推論エラー: " + dataStr);
        }
      }
    }
    if (lastData !== null) {
      return extractGradioTextFromResult(lastData);
    }
    return String(sseText || "").trim();
  }

  async function uploadBlobToGradio(base, dataUrlOrBase64, mimeType = "image/png", filename = "capture.png") {
    const { blob } = dataUrlToBlob(dataUrlOrBase64, mimeType);
    const fd = new FormData();
    fd.append("files", blob, filename);

    const headers = buildAuthHeaders();
    const res = await fetch(`${base}/gradio_api/upload`, {
      method: "POST",
      headers,
      body: fd
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`Gradio /upload 失敗 (HTTP ${res.status}): ${text.slice(0, 200)}`);
    }
    const paths = JSON.parse(text);
    if (!Array.isArray(paths) || paths.length === 0) {
      throw new Error("Gradio /upload からファイルパスが返却されませんでした");
    }
    return paths;
  }

  async function callGradioMultimodalChat(promptText, opts = {}) {
    const base = String(opts.baseUrl || getBaseUrl() || "").replace(/\/+$/, "");
    if (!base) {
      throw new Error("HF Space ベース URL が未設定です。「⚙️ 設定」の miniGEMI / HF母艦で設定してね！");
    }
    const apiName = String(opts.apiName || "chat").trim().replace(/^\//, "");

    let filesParam = null;
    const rawImg = opts.imageDataUrl || opts.imageBase64 || "";
    if (rawImg) {
      setStatus("⏳ 画像を HF Space (/gradio_api/upload) へアップロード中...", true);
      const mime = opts.imageMimeType || "image/png";
      const ext = mime.includes("jpeg") || mime.includes("jpg") ? "jpg" : "png";
      filesParam = await uploadBlobToGradio(base, rawImg, mime, `myhome_capture.${ext}`);
    } else if (Array.isArray(opts.fileUrls) && opts.fileUrls.length > 0) {
      filesParam = opts.fileUrls;
    }

    const namedPayload = {
      text: String(promptText || ""),
      files: filesParam,
      history: Array.isArray(opts.history) ? opts.history : [],
      thinking: Boolean(opts.thinking || false),
      max_new_tokens: opts.maxNewTokens || 1024,
      image_token_budget: opts.imageTokenBudget || 512,
      system_prompt: String(opts.systemPrompt || ""),
      temperature: opts.temperature !== undefined ? opts.temperature : 0.7,
      top_p: opts.topP !== undefined ? opts.topP : 0.95,
      top_k: opts.topK !== undefined ? opts.topK : 40,
      repetition_penalty: opts.repetitionPenalty !== undefined ? opts.repetitionPenalty : 1.0
    };

    setStatus(`⏳ HF Gradio (/gradio_api/call/v2/${apiName}) へ推論送信中...`, true);
    let postRes = await fetch(`${base}/gradio_api/call/v2/${encodeURIComponent(apiName)}`, {
      method: "POST",
      headers: buildAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(namedPayload)
    });

    if (postRes.status === 422) {
      // 古い Gradio data配列形式への自動フォールバック
      postRes = await fetch(`${base}/gradio_api/call/v2/${encodeURIComponent(apiName)}`, {
        method: "POST",
        headers: buildAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          data: [
            String(promptText || ""),
            filesParam,
            Array.isArray(opts.history) ? opts.history : [],
            Boolean(opts.thinking || false),
            opts.maxNewTokens || 1024,
            String(opts.systemPrompt || ""),
            opts.temperature !== undefined ? opts.temperature : 0.7,
            opts.topP !== undefined ? opts.topP : 0.95,
            opts.topK !== undefined ? opts.topK : 40,
            opts.repetitionPenalty !== undefined ? opts.repetitionPenalty : 1.0
          ]
        })
      });
    }

    const postText = await postRes.text();
    if (!postRes.ok) {
      throw new Error(`Gradio POST エラー (HTTP ${postRes.status}): ${postText.slice(0, 220)}`);
    }
    const postJson = JSON.parse(postText);
    const eventId = postJson.event_id;
    if (!eventId) {
      throw new Error("event_id が返却されませんでした: " + postText.slice(0, 180));
    }

    // OpenAPI 仕様通り GET /gradio_api/call/{apiName}/{eventId} を優先し、404時は /v2/ へフォールバック
    let sseRes = await fetch(`${base}/gradio_api/call/${encodeURIComponent(apiName)}/${encodeURIComponent(eventId)}`, {
      headers: buildAuthHeaders()
    });
    if (sseRes.status === 404) {
      sseRes = await fetch(`${base}/gradio_api/call/v2/${encodeURIComponent(apiName)}/${encodeURIComponent(eventId)}`, {
        headers: buildAuthHeaders()
      });
    }
    const sseText = await sseRes.text();
    if (!sseRes.ok) {
      throw new Error(`Gradio GET エラー (HTTP ${sseRes.status}): ${sseText.slice(0, 220)}`);
    }

    const replyText = parseGradioSseComplete(sseText);
    setOutput(replyText);
    setStatus(`✅ HF Gradio (${apiName}) マルチモーダル応答完了！`, true);
    return replyText;
  }

  async function callMcpJsonRpc(method, params = {}) {
    const mcpUrl = getMcpUrl();
    if (!mcpUrl) {
      setStatus("⚠️ 先に HF Space URL または MCP エンドポイント URL を入力してね！", false);
      return;
    }
    setStatus(`⏳ MCP (${method}) 送信中...`, true);
    try {
      const res = await fetch(mcpUrl, {
        method: "POST",
        headers: buildAuthHeaders({
          "Content-Type": "application/json",
          "Accept": "application/json, text/event-stream"
        }),
        body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method, params })
      });
      const text = await res.text();
      let parsed = text;
      try { parsed = JSON.parse(text); } catch (_) {}
      setOutput(parsed);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setStatus(`✅ MCP (${method}) 応答受信！`, true);
      return parsed;
    } catch (err) {
      setStatus(`❌ MCP通信エラー: ${err.message}`, false);
      setOutput(String(err));
      throw err;
    }
  }

  function openExternalUrl(url) {
    if (!url) return;
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url });
    }
  }

  function bindEvents() {
    const on = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", fn);
    };
    on("presetMiniGemiBtn", applyMiniGemiPresetToLlm);
    on("miniGemiApplyToAiBtn", applyMiniGemiPresetToLlm);
    on("miniGemiFetchSpecBtn", fetchOpenApiAndModels);
    on("miniGemiSaveSpecMemBtn", saveOpenApiToMemories);
    on("miniGemiGradioInfoBtn", fetchGradioInfo);
    on("miniGemiGradioRunBtn", () => callGradioEndpoint());
    on("miniGemiMcpListBtn", () => callMcpJsonRpc("tools/list", {}));
    on("miniGemiMcpInitBtn", () => callMcpJsonRpc("initialize", {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "myhome-extension", version: "3.8.3" }
    }));
    on("miniGemiOpenDocsBtn", () => {
      const base = getBaseUrl();
      if (!base) {
        setStatus("⚠️ 先に HF Space ベース URL を入力してね！", false);
        return;
      }
      openExternalUrl(`${base}/docs`);
    });
    on("miniGemiOpenPortalBtn", () => openExternalUrl(PORTAL_FASTAPI_URL));
    on("chatAttachedHfVisionBtn", async () => {
      const img = window.myhomePendingCaptureImage;
      if (!img || (!img.dataUrl && !img.base64)) {
        if (typeof window.appendChatBubble === "function") {
          window.appendChatBubble("system", "⚠️ 先に「📸 画面撮る」やカメラで画像を添付してね！");
        }
        return;
      }
      const chatInput = document.getElementById("chatInput");
      const promptText = (chatInput && chatInput.value.trim())
        ? chatInput.value.trim()
        : "この画像を詳しく見て、内容や気になる点・やるべきことを日本語で教えて！";
      if (chatInput && chatInput.value.trim()) chatInput.value = "";
      if (typeof window.appendChatBubble === "function") {
        window.appendChatBubble("user", `🤗 [HF画像認識: ${img.label || "キャプチャ"}]\n${promptText}`);
      }
      try {
        const reply = await callGradioMultimodalChat(promptText, {
          imageDataUrl: img.dataUrl || img.base64,
          imageMimeType: img.mimeType || "image/png"
        });
        if (typeof window.myhomeClearPendingImage === "function") {
          window.myhomeClearPendingImage();
        }
        if (typeof window.appendChatBubble === "function") {
          window.appendChatBubble("assistant", reply);
        }
      } catch (err) {
        if (typeof window.appendChatBubble === "function") {
          window.appendChatBubble("assistant", `❌ HF画像認識エラー: ${err.message}`);
        }
      }
    });
  }

  window.myhomeMiniGemi = {
    DEFAULT_HF_BASE_URL,
    DEFAULT_MODEL_NAME,
    getBaseUrl,
    applyMiniGemiPresetToLlm,
    fetchOpenApiAndModels,
    fetchGradioInfo,
    callGradioEndpoint,
    uploadBlobToGradio,
    callGradioMultimodalChat,
    callMcpJsonRpc
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindEvents);
  } else {
    bindEvents();
  }
})();
