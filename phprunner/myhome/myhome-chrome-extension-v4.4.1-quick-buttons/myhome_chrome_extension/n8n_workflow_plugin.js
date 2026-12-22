/**
 * ⚡ n8n Webhook 一覧＆ワークフロー実行プラグイン (v4.0.8)
 * - GET {baseUrl}/api/v1/workflows (X-N8N-API-KEY) から軽量メタデータと Webhook ノードを抽出
 * - 本番 (/webhook/) ⇄ テスト (/webhook-test/) 切替実行
 * - 非Webhookワークフローの直接実行 (POST /api/v1/workflows/{id}/execute)
 * - Manifest V3 CSP準拠（インラインイベントハンドラ不使用）
 */
(function initN8nWorkflowPlugin() {
  const DEFAULT_PAYLOAD = '{\n  "message": "Hello from MyHome Extension"\n}';

  let cachedWorkflows = [];

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeBaseUrl(raw) {
    const val = String(raw || "").trim().replace(/\/+$/, "");
    return val.replace(/\/api\/v1$/i, "");
  }

  function deriveBaseUrlFromWebhookUrl(webhookUrl) {
    const raw = String(webhookUrl || "").trim();
    if (!raw) return "";
    try {
      const u = new URL(raw);
      return u.origin;
    } catch (_) {
      return "";
    }
  }

  function getBaseUrl() {
    const inp = document.getElementById("n8nWfBaseUrlInput");
    const cfgEl = document.getElementById("cfgN8nBaseUrl");
    const cfgState = (typeof state !== "undefined" && state.config) ? state.config : {};
    const raw =
      (inp && inp.value.trim()) ||
      (cfgEl && cfgEl.value.trim()) ||
      cfgState.n8nBaseUrl ||
      deriveBaseUrlFromWebhookUrl(cfgState.n8nUrl);
    return normalizeBaseUrl(raw);
  }

  function getApiKey() {
    const inp = document.getElementById("n8nWfApiKeyInput");
    const cfgEl = document.getElementById("cfgN8nApiKey");
    const cfgState = (typeof state !== "undefined" && state.config) ? state.config : {};
    return (
      (inp && inp.value.trim()) ||
      (cfgEl && cfgEl.value.trim()) ||
      (cfgState.n8nApiKey || "").trim()
    );
  }

  function syncCredentialsToConfig() {
    const base = getBaseUrl();
    const key = getApiKey();
    const inp = document.getElementById("n8nWfBaseUrlInput");
    const keyInp = document.getElementById("n8nWfApiKeyInput");
    const cfgBase = document.getElementById("cfgN8nBaseUrl");
    const cfgKey = document.getElementById("cfgN8nApiKey");
    if (inp && base && !inp.value.trim()) inp.value = base;
    if (keyInp && key && !keyInp.value.trim()) keyInp.value = key;
    if (cfgBase) cfgBase.value = base;
    if (cfgKey) cfgKey.value = key;
    if (typeof state !== "undefined" && state.config) {
      state.config.n8nBaseUrl = base;
      state.config.n8nApiKey = key;
    }
    if (typeof saveConfigFromFormSilent === "function") {
      saveConfigFromFormSilent();
    }
  }

  function setStatus(msg, ok = true) {
    const el = document.getElementById("n8nWfStatusBar");
    if (!el) return;
    el.textContent = msg;
    el.style.color = ok ? "#0f766e" : "#b91c1c";
    el.style.background = ok ? "#f0fdfa" : "#fef2f2";
  }

  function setResponseBox(text) {
    const el = document.getElementById("n8nResponseBox");
    if (!el) return;
    el.textContent = typeof text === "string" ? text : JSON.stringify(text, null, 2);
  }

  function recordAudit(action, detail, verdict = "INFO") {
    try {
      if (window.myhomePanelApi && typeof window.myhomePanelApi.recordAuditLog === "function") {
        window.myhomePanelApi.recordAuditLog(action, detail, verdict);
      }
    } catch (_) {}
  }

  function parsePayloadObject() {
    const el = document.getElementById("n8nPayloadInput");
    const raw = el ? el.value.trim() : "";
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : { value: parsed };
    } catch (err) {
      throw new Error(`ペイロードJSONの構文エラー: ${err.message}`);
    }
  }

  function extractLightWorkflow(wf) {
    const nodes = Array.isArray(wf?.nodes) ? wf.nodes : [];
    const webhooks = [];
    for (const n of nodes) {
      if (!n || n.type !== "n8n-nodes-base.webhook") continue;
      const params = n.parameters || {};
      const path = String(params.path || n.webhookId || "").replace(/^\/+/, "");
      const httpMethod = String(params.httpMethod || "GET").toUpperCase();
      if (path) {
        webhooks.push({
          nodeName: String(n.name || "Webhook"),
          httpMethod,
          path
        });
      }
    }
    return {
      id: String(wf?.id ?? ""),
      name: String(wf?.name || "Untitled"),
      active: Boolean(wf?.active),
      nodeCount: nodes.length,
      webhooks
    };
  }

  function buildWebhookUrl(baseUrl, path, envMode) {
    const prefix = envMode === "test" ? "webhook-test" : "webhook";
    const cleanPath = String(path || "").replace(/^\/+/, "");
    return `${baseUrl}/${prefix}/${cleanPath}`;
  }

  function renderWorkflowList() {
    const listBox = document.getElementById("n8nWorkflowListBox");
    const badge = document.getElementById("n8nWfCountBadge");
    if (!listBox) return;

    const search = (document.getElementById("n8nWfSearchInput")?.value || "").trim().toLowerCase();
    const webhookOnly = Boolean(document.getElementById("n8nWebhookOnlyCheck")?.checked);
    const activeOnly = Boolean(document.getElementById("n8nActiveOnlyCheck")?.checked);
    const envMode = document.getElementById("n8nEnvModeSelect")?.value || "prod";
    const baseUrl = getBaseUrl();

    const filtered = cachedWorkflows.filter((wf) => {
      if (webhookOnly && wf.webhooks.length === 0) return false;
      if (activeOnly && !wf.active) return false;
      if (search) {
        const nameHit = wf.name.toLowerCase().includes(search);
        const idHit = wf.id.toLowerCase().includes(search);
        const pathHit = wf.webhooks.some((w) => w.path.toLowerCase().includes(search));
        if (!nameHit && !idHit && !pathHit) return false;
      }
      return true;
    });

    if (badge) {
      badge.textContent = `${filtered.length} / ${cachedWorkflows.length}件`;
    }

    if (filtered.length === 0) {
      listBox.innerHTML = `<div style="font-size:11px; color:var(--muted); padding:8px; text-align:center; background:#fff; border:1px dashed #cbd5e1; border-radius:6px;">表示できるワークフローがありません（フィルタ条件または「🔄 一覧取得」を確認してね）</div>`;
      return;
    }

    const htmlParts = filtered.map((wf) => {
      const statusBadge = wf.active
        ? `<span style="font-size:10px; padding:1px 6px; border-radius:999px; background:#dcfce7; color:#166534; font-weight:700;">🟢 Active</span>`
        : `<span style="font-size:10px; padding:1px 6px; border-radius:999px; background:#f1f5f9; color:#475569;">⚪ Inactive</span>`;

      const webhookRows = wf.webhooks.map((wh) => {
        const fullUrl = baseUrl ? buildWebhookUrl(baseUrl, wh.path, envMode) : `/${envMode === "test" ? "webhook-test" : "webhook"}/${wh.path}`;
        return `
          <div style="margin-top:5px; padding:5px 6px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:5px;">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:4px; flex-wrap:wrap;">
              <div style="font-size:10.5px; font-family:ui-monospace,monospace; color:#0f172a; word-break:break-all;">
                <span style="font-weight:700; color:#0284c7;">[${escapeHtml(wh.httpMethod)}]</span>
                /${escapeHtml(envMode === "test" ? "webhook-test" : "webhook")}/${escapeHtml(wh.path)}
              </div>
            </div>
            <div style="display:flex; gap:4px; flex-wrap:wrap; margin-top:4px;">
              <button type="button" class="btn btn-primary btn-xs n8n-exec-webhook-btn" data-wf-id="${escapeHtml(wf.id)}" data-wf-name="${escapeHtml(wf.name)}" data-method="${escapeHtml(wh.httpMethod)}" data-path="${escapeHtml(wh.path)}">🚀 Webhook実行</button>
              <button type="button" class="btn btn-teal btn-xs n8n-add-rpa-btn" data-wf-name="${escapeHtml(wf.name)}" data-method="${escapeHtml(wh.httpMethod)}" data-url="${escapeHtml(fullUrl)}" title="このWebhookを上のRPAステップに追加">➕ RPAに追加</button>
              <button type="button" class="btn btn-sub btn-xs n8n-copy-url-btn" data-url="${escapeHtml(fullUrl)}">📋 URLコピー</button>
              <button type="button" class="btn btn-sub btn-xs n8n-set-chat-url-btn" data-url="${escapeHtml(fullUrl)}" title="チャットの「🚀 入力をn8nへ送信」の送信先にセット">⚙️ チャット先セット</button>
            </div>
          </div>
        `;
      }).join("");

      return `
        <div style="padding:7px 8px; background:#ffffff; border:1px solid #cbd5e1; border-radius:7px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px;">
            <div style="min-width:0;">
              <div style="font-size:11.5px; font-weight:700; color:#0f172a; word-break:break-word;">${escapeHtml(wf.name)}</div>
              <div style="font-size:10px; color:#64748b;">ID: ${escapeHtml(wf.id)} ・ ノード: ${wf.nodeCount}個 ・ Webhook: ${wf.webhooks.length}個</div>
            </div>
            <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
              ${statusBadge}
              <button type="button" class="btn btn-teal btn-xs n8n-exec-wf-btn" data-wf-id="${escapeHtml(wf.id)}" data-wf-name="${escapeHtml(wf.name)}" title="POST /api/v1/workflows/{id}/execute で直接実行">▶️ WF実行</button>
            </div>
          </div>
          ${webhookRows}
        </div>
      `;
    });

    listBox.innerHTML = htmlParts.join("");
  }

  async function fetchWorkflows() {
    const baseUrl = getBaseUrl();
    const apiKey = getApiKey();
    if (!baseUrl) {
      setStatus("⚠️ n8n Base URL を入力してね！（例: https://kenken999-n8n-free.hf.space）", false);
      return;
    }
    if (!apiKey) {
      setStatus("⚠️ X-N8N-API-KEY を入力してね！", false);
      return;
    }

    syncCredentialsToConfig();
    setStatus(`⏳ ${baseUrl}/api/v1/workflows から一覧を取得中...`, true);

    try {
      const t0 = performance.now();
      const res = await fetch(`${baseUrl}/api/v1/workflows?limit=100`, {
        method: "GET",
        headers: {
          "X-N8N-API-KEY": apiKey,
          "Accept": "application/json"
        }
      });
      const elapsed = Math.round(performance.now() - t0);
      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status} ${res.statusText} ${errText.slice(0, 200)}`);
      }
      const json = await res.json();
      const rawList = Array.isArray(json?.data) ? json.data : (Array.isArray(json) ? json : []);
      cachedWorkflows = rawList.map(extractLightWorkflow);
      const whCount = cachedWorkflows.reduce((acc, w) => acc + w.webhooks.length, 0);

      renderWorkflowList();
      setStatus(`✅ ${cachedWorkflows.length}件のワークフロー（Webhook ${whCount}個）を取得したよ！（${elapsed}ms）`, true);
      recordAudit("n8n一覧取得", `${baseUrl} / WF:${cachedWorkflows.length}件 / Webhook:${whCount}個`, "INFO");
    } catch (err) {
      setStatus(`❌ 一覧取得エラー: ${err.message}`, false);
      setResponseBox(`❌ Fetch Error:\n${err.message}`);
    }
  }

  async function executeWebhook(wfName, method, path) {
    const baseUrl = getBaseUrl();
    if (!baseUrl) {
      setStatus("⚠️ n8n Base URL が未設定です", false);
      return;
    }
    const envMode = document.getElementById("n8nEnvModeSelect")?.value || "prod";
    let targetUrl = buildWebhookUrl(baseUrl, path, envMode);

    let payload;
    try {
      payload = parsePayloadObject();
    } catch (err) {
      setStatus(`⚠️ ${err.message}`, false);
      return;
    }

    const upperMethod = String(method || "POST").toUpperCase();
    const fetchOpts = { method: upperMethod, headers: { "Accept": "application/json" } };

    if (upperMethod === "GET" || upperMethod === "HEAD" || upperMethod === "DELETE") {
      const params = new URLSearchParams();
      for (const [k, v] of Object.entries(payload)) {
        params.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
      }
      const qs = params.toString();
      if (qs) targetUrl += (targetUrl.includes("?") ? "&" : "?") + qs;
    } else {
      fetchOpts.headers["Content-Type"] = "application/json";
      fetchOpts.body = JSON.stringify(payload);
    }

    setStatus(`⏳ [${upperMethod}] ${targetUrl} を実行中...`, true);
    try {
      const t0 = performance.now();
      const res = await fetch(targetUrl, fetchOpts);
      const elapsed = Math.round(performance.now() - t0);
      const text = await res.text();
      let formatted = text;
      try {
        formatted = JSON.stringify(JSON.parse(text), null, 2);
      } catch (_) {}

      setResponseBox(`HTTP ${res.status} ${res.statusText} (${elapsed}ms)\nURL: ${targetUrl}\n\n${formatted}`);
      if (res.ok) {
        setStatus(`✅ Webhook実行成功！ (${wfName} / HTTP ${res.status} / ${elapsed}ms)`, true);
        recordAudit("n8n Webhook実行", `${wfName} [${upperMethod}] ${targetUrl} -> HTTP ${res.status}`, "SAFE");
      } else {
        setStatus(`⚠️ Webhook応答エラー: HTTP ${res.status} (${elapsed}ms)`, false);
        recordAudit("n8n Webhook実行", `${wfName} [${upperMethod}] ${targetUrl} -> HTTP ${res.status}`, "WARN");
      }
    } catch (err) {
      setStatus(`❌ Webhook実行エラー: ${err.message}`, false);
      setResponseBox(`❌ Execution Error:\n${err.message}`);
    }
  }

  async function executeWorkflowDirect(wfId, wfName) {
    const baseUrl = getBaseUrl();
    const apiKey = getApiKey();
    if (!baseUrl || !apiKey) {
      setStatus("⚠️ n8n Base URL と X-N8N-API-KEY が必要です", false);
      return;
    }

    let payload;
    try {
      payload = parsePayloadObject();
    } catch (err) {
      setStatus(`⚠️ ${err.message}`, false);
      return;
    }

    const endpoint = `${baseUrl}/api/v1/workflows/${encodeURIComponent(wfId)}/execute`;
    setStatus(`⏳ ワークフロー「${wfName}」を直接実行中...`, true);
    try {
      const t0 = performance.now();
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "X-N8N-API-KEY": apiKey,
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({ data: payload })
      });
      const elapsed = Math.round(performance.now() - t0);
      const text = await res.text();
      let formatted = text;
      try {
        formatted = JSON.stringify(JSON.parse(text), null, 2);
      } catch (_) {}

      setResponseBox(`HTTP ${res.status} ${res.statusText} (${elapsed}ms)\nPOST ${endpoint}\n\n${formatted}`);
      if (res.ok) {
        setStatus(`✅ WF直接実行成功！ (${wfName} / HTTP ${res.status} / ${elapsed}ms)`, true);
        recordAudit("n8n WF直接実行", `${wfName} (id:${wfId}) -> HTTP ${res.status}`, "SAFE");
      } else {
        setStatus(`⚠️ WF直接実行エラー: HTTP ${res.status} (${elapsed}ms)`, false);
        recordAudit("n8n WF直接実行", `${wfName} (id:${wfId}) -> HTTP ${res.status}`, "WARN");
      }
    } catch (err) {
      setStatus(`❌ WF直接実行エラー: ${err.message}`, false);
      setResponseBox(`❌ Workflow Execute Error:\n${err.message}`);
    }
  }

  async function fillPayloadFromCurrentTab() {
    const el = document.getElementById("n8nPayloadInput");
    if (!el) return;
    try {
      let tab = null;
      if (window.myhomePanelApi && typeof window.myhomePanelApi.getActiveTab === "function") {
        tab = await window.myhomePanelApi.getActiveTab();
      } else if (chrome?.tabs?.query) {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        tab = tabs[0] || null;
      }
      let selection = "";
      if (tab && tab.id && chrome?.scripting?.executeScript && /^https?:\/\//i.test(tab.url || "")) {
        try {
          const [{ result }] = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: () => (window.getSelection ? window.getSelection().toString() : "")
          });
          selection = result || "";
        } catch (_) {}
      }
      const data = {
        title: tab?.title || "",
        url: tab?.url || "",
        selection: selection.slice(0, 2000),
        sender: (typeof state !== "undefined" && state.config?.sender) || "darlin",
        timestamp: new Date().toISOString()
      };
      el.value = JSON.stringify(data, null, 2);
      setStatus("🌐 現在のタブ情報をペイロードにセットしたよ！", true);
    } catch (err) {
      setStatus(`⚠️ タブ情報取得エラー: ${err.message}`, false);
    }
  }

  function fillPayloadFromLastReply() {
    const el = document.getElementById("n8nPayloadInput");
    if (!el) return;
    const reply = (typeof window.myhomeGetLastReply === "function") ? window.myhomeGetLastReply() : "";
    if (!reply) {
      setStatus("⚠️ 直前の Gemi の返信がまだありません", false);
      return;
    }
    el.value = JSON.stringify({
      message: reply,
      sender: "gemi",
      timestamp: new Date().toISOString()
    }, null, 2);
    setStatus("💬 直前の Gemi の返信をペイロードにセットしたよ！", true);
  }

  function initDomBindings() {
    const payloadEl = document.getElementById("n8nPayloadInput");
    if (payloadEl && !payloadEl.value.trim()) {
      payloadEl.value = DEFAULT_PAYLOAD;
    }

    // 初期表示時に設定値を同期
    setTimeout(() => {
      const inpBase = document.getElementById("n8nWfBaseUrlInput");
      const inpKey = document.getElementById("n8nWfApiKeyInput");
      const cfgBase = document.getElementById("cfgN8nBaseUrl");
      const cfgKey = document.getElementById("cfgN8nApiKey");
      const base = getBaseUrl();
      const key = getApiKey();
      if (inpBase && base && !inpBase.value) inpBase.value = base;
      if (inpKey && key && !inpKey.value) inpKey.value = key;
      if (cfgBase && base && !cfgBase.value) cfgBase.value = base;
      if (cfgKey && key && !cfgKey.value) cfgKey.value = key;
    }, 250);

    document.getElementById("n8nFetchWorkflowsBtn")?.addEventListener("click", fetchWorkflows);
    document.getElementById("n8nWfSearchInput")?.addEventListener("input", renderWorkflowList);
    document.getElementById("n8nWebhookOnlyCheck")?.addEventListener("change", renderWorkflowList);
    document.getElementById("n8nActiveOnlyCheck")?.addEventListener("change", renderWorkflowList);
    document.getElementById("n8nEnvModeSelect")?.addEventListener("change", renderWorkflowList);
    document.getElementById("n8nFillTabContextBtn")?.addEventListener("click", fillPayloadFromCurrentTab);
    document.getElementById("n8nFillLastReplyBtn")?.addEventListener("click", fillPayloadFromLastReply);

    // 設定欄との双方向同期
    document.getElementById("n8nWfBaseUrlInput")?.addEventListener("change", syncCredentialsToConfig);
    document.getElementById("n8nWfApiKeyInput")?.addEventListener("change", syncCredentialsToConfig);

    // イベント委譲でリスト内ボタンを処理（CSP準拠）
    document.getElementById("n8nWorkflowListBox")?.addEventListener("click", async (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;

      if (btn.classList.contains("n8n-exec-webhook-btn")) {
        await executeWebhook(
          btn.dataset.wfName || "",
          btn.dataset.method || "POST",
          btn.dataset.path || ""
        );
      } else if (btn.classList.contains("n8n-add-rpa-btn")) {
        const wfName = btn.dataset.wfName || "n8n Webhook";
        const method = String(btn.dataset.method || "POST").toUpperCase();
        const url = btn.dataset.url || "";
        if (!url || !/^https?:\/\//i.test(url)) {
          setStatus("⚠️ Base URL が未設定のため RPA に追加できません", false);
          return;
        }
        let payloadStr = "";
        try {
          const payloadObj = parsePayloadObject();
          payloadStr = JSON.stringify(payloadObj);
        } catch (err) {
          setStatus(`⚠️ ${err.message}`, false);
          return;
        }
        if (typeof window.addRpaStep === "function") {
          window.addRpaStep({
            type: "send_n8n",
            label: `n8n: ${wfName}`.slice(0, 32),
            target: `${method} ${url}`,
            value: payloadStr,
            waitMs: 800
          }, { scrollToSteps: true });
          setStatus(`➕ 「${wfName}」[${method}] を上の RPA ステップに追加したよ！`, true);
          recordAudit("n8n RPA追加", `${wfName} [${method}] ${url}`, "INFO");
        } else {
          setStatus("⚠️ RPAステップ追加機能 (addRpaStep) が見つかりません", false);
        }
      } else if (btn.classList.contains("n8n-exec-wf-btn")) {
        await executeWorkflowDirect(btn.dataset.wfId || "", btn.dataset.wfName || "");
      } else if (btn.classList.contains("n8n-copy-url-btn")) {
        const url = btn.dataset.url || "";
        if (url) {
          try {
            await navigator.clipboard.writeText(url);
            setStatus(`📋 URLをコピーしたよ: ${url}`, true);
          } catch (err) {
            setStatus(`⚠️ コピー失敗: ${err.message}`, false);
          }
        }
      } else if (btn.classList.contains("n8n-set-chat-url-btn")) {
        const url = btn.dataset.url || "";
        const cfgN8nUrlEl = document.getElementById("cfgN8nUrl");
        if (cfgN8nUrlEl) cfgN8nUrlEl.value = url;
        if (typeof state !== "undefined" && state.config) state.config.n8nUrl = url;
        if (typeof saveConfigFromFormSilent === "function") saveConfigFromFormSilent();
        setStatus(`⚙️ チャット送信先 Webhook URL を更新したよ: ${url}`, true);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDomBindings);
  } else {
    initDomBindings();
  }
})();
