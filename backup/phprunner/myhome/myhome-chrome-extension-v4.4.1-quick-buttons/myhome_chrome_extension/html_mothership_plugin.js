/* ==================== MyHome 母艦 HTMLプラグインHub (v3.7.0) ==================== */
(function () {
  const HUB_STORAGE_KEY = "myhome_ext_html_hub_v1";

  const PRESET_HTML_ITEMS = [
    {
      id: "hub_n8n_flow",
      name: "n8n_mini_flow_canvas.html",
      title: "🧩 n8n風ミニフローCanvas",
      category: "フローJS",
      updatedAt: "2026-12-09",
      html: `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<title>n8n風ミニフローCanvas</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; display: flex; flex-direction: column; height: 100vh; overflow: hidden; }
  .bar { display: flex; gap: 6px; padding: 8px 10px; background: #1e293b; border-bottom: 1px solid #334155; align-items: center; flex-wrap: wrap; }
  .bar button { background: #334155; color: #f8fafc; border: 1px solid #475569; border-radius: 6px; padding: 4px 9px; font-size: 11px; cursor: pointer; font-weight: 600; }
  .bar button:hover { background: #475569; }
  .bar button.primary { background: #e76f51; border-color: #e76f51; }
  .main { flex: 1; position: relative; min-height: 0; }
  canvas { width: 100%; height: 100%; display: block; cursor: grab; }
  canvas:active { cursor: grabbing; }
  .drawer { height: 120px; background: #020617; border-top: 1px solid #334155; padding: 6px 10px; font-family: monospace; font-size: 11px; overflow: auto; white-space: pre; color: #7dd3fc; }
</style>
</head>
<body>
  <div class="bar">
    <strong style="font-size:12px;">🧩 n8n風ミニフロー</strong>
    <button class="primary" id="addNodeBtn">＋ ノード追加</button>
    <button id="fitBtn">🎯 全体表示</button>
    <button id="exportBtn">📋 JSON出力</button>
    <span style="font-size:10px; color:#94a3b8; margin-left:auto;">ドラッグで移動 / 選択して接続</span>
  </div>
  <div class="main">
    <canvas id="flowCanvas"></canvas>
  </div>
  <div class="drawer" id="jsonOut">// 「📋 JSON出力」を押すと現在のフローJSONを表示します</div>
<script>
const canvas = document.getElementById("flowCanvas");
const ctx = canvas.getContext("2d");
const nodes = [
  { id: "n1", name: "Webhook受信", type: "trigger", x: 40, y: 70, color: "#0ea5e9" },
  { id: "n2", name: "Gemma / AI推論", type: "llm", x: 240, y: 70, color: "#e76f51" },
  { id: "n3", name: "Supabase / RPA実行", type: "action", x: 440, y: 70, color: "#10b981" }
];
const edges = [
  { from: "n1", to: "n2" },
  { from: "n2", to: "n3" }
];
let dragNode = null, offsetX = 0, offsetY = 0, panX = 0, panY = 0, isPan = false, panStartX = 0, panStartY = 0;

function resize() {
  canvas.width = canvas.clientWidth * devicePixelRatio;
  canvas.height = canvas.clientHeight * devicePixelRatio;
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  draw();
}
function draw() {
  ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  // grid
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 1;
  for (let x = (panX % 24); x < canvas.clientWidth; x += 24) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.clientHeight); ctx.stroke();
  }
  for (let y = (panY % 24); y < canvas.clientHeight; y += 24) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.clientWidth, y); ctx.stroke();
  }
  // edges
  edges.forEach(e => {
    const a = nodes.find(n => n.id === e.from);
    const b = nodes.find(n => n.id === e.to);
    if (!a || !b) return;
    const x1 = a.x + panX + 140, y1 = a.y + panY + 24;
    const x2 = b.x + panX, y2 = b.y + panY + 24;
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.bezierCurveTo(x1 + 50, y1, x2 - 50, y2, x2, y2);
    ctx.stroke();
  });
  // nodes
  nodes.forEach(n => {
    const x = n.x + panX, y = n.y + panY;
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = n.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, 140, 48, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 11px system-ui";
    ctx.fillText(n.name, x + 10, y + 22);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "10px monospace";
    ctx.fillText("[" + n.type + "] " + n.id, x + 10, y + 38);
  });
}
canvas.addEventListener("mousedown", e => {
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left, my = e.clientY - rect.top;
  const hit = [...nodes].reverse().find(n => mx >= n.x + panX && mx <= n.x + panX + 140 && my >= n.y + panY && my <= n.y + panY + 48);
  if (hit) { dragNode = hit; offsetX = mx - (hit.x + panX); offsetY = my - (hit.y + panY); }
  else { isPan = true; panStartX = mx - panX; panStartY = my - panY; }
});
window.addEventListener("mousemove", e => {
  const rect = canvas.getBoundingClientRect();
  const mx = e.clientX - rect.left, my = e.clientY - rect.top;
  if (dragNode) { dragNode.x = mx - panX - offsetX; dragNode.y = my - panY - offsetY; draw(); }
  else if (isPan) { panX = mx - panStartX; panY = my - panStartY; draw(); }
});
window.addEventListener("mouseup", () => { dragNode = null; isPan = false; });

document.getElementById("addNodeBtn").onclick = () => {
  const idx = nodes.length + 1;
  const prev = nodes[nodes.length - 1];
  const newNode = { id: "n" + idx, name: "新規ステップ " + idx, type: "task", x: prev ? prev.x + 170 : 40, y: prev ? prev.y : 70, color: "#a855f7" };
  nodes.push(newNode);
  if (prev) edges.push({ from: prev.id, to: newNode.id });
  draw();
};
document.getElementById("fitBtn").onclick = () => { panX = 0; panY = 0; draw(); };
document.getElementById("exportBtn").onclick = () => {
  document.getElementById("jsonOut").textContent = JSON.stringify({ nodes, edges }, null, 2);
};
window.addEventListener("resize", resize);
resize();
</script>
</body>
</html>`
    },
    {
      id: "hub_welcome",
      name: "welcome_myhome_portal.html",
      title: "🏠 MyHome ミニ玄関",
      category: "ポータル",
      updatedAt: "2026-12-09",
      html: `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<title>MyHome ミニ玄関</title>
<style>
  body { margin: 0; padding: 16px; font-family: system-ui, sans-serif; background: #fff9f3; color: #2b2d42; }
  .card { background: #fff; border: 1px solid #eadfd5; border-radius: 12px; padding: 14px; box-shadow: 0 2px 8px rgba(0,0,0,0.04); }
  h1 { font-size: 16px; margin: 0 0 8px; color: #c85235; }
  p { font-size: 12px; line-height: 1.5; margin: 0 0 10px; }
  textarea { width: 100%; height: 80px; border: 1px solid #ddd; border-radius: 8px; padding: 8px; font-size: 12px; box-sizing: border-box; }
  button { margin-top: 8px; background: #2a9d8f; color: #fff; border: none; border-radius: 8px; padding: 7px 14px; font-size: 12px; font-weight: 700; cursor: pointer; }
  .msg { margin-top: 8px; font-size: 11px; color: #1f7a6f; font-weight: 700; }
</style>
</head>
<body>
  <div class="card">
    <h1>🏠 ようこそ、MyHome 母艦へ！</h1>
    <p>この画面は Chrome拡張の「🧩 母艦」タブ内で動いている<strong>単一HTMLプラグイン</strong>だよ。左や上のソースを編集すると、そのままここでライブプレビュー＆実行できるよ✨</p>
    <textarea id="memo" placeholder="ここにアイデアやメモを書いておけるよ..."></textarea>
    <button id="saveBtn">💾 メモを保存</button>
    <div id="status" class="msg"></div>
  </div>
<script>
  const key = "myhome_mini_portal_memo";
  const memoEl = document.getElementById("memo");
  try { memoEl.value = localStorage.getItem(key) || ""; } catch(e) {}
  document.getElementById("saveBtn").onclick = () => {
    try { localStorage.setItem(key, memoEl.value); } catch(e) {}
    document.getElementById("status").textContent = "✅ 保存したよ！ (" + new Date().toLocaleTimeString() + ")";
  };
</script>
</body>
</html>`
    }
  ];

  const hubState = {
    items: [],
    activeId: "",
    viewMode: "split", // "code" | "split" | "preview"
    filterText: "",
    dirty: false,
    sandboxReady: false,
    pendingPreviewHtml: ""
  };

  function renderToPreviewFrame(html) {
    const cleanHtml = String(html || "");
    hubState.pendingPreviewHtml = cleanHtml;
    const frame = document.getElementById("hubPreviewFrame");
    if (!frame) return;
    if (frame.contentWindow) {
      try {
        frame.contentWindow.postMessage({ type: "MYHOME_SANDBOX_RENDER", html: cleanHtml }, "*");
      } catch (_) {}
    }
  }

  window.addEventListener("message", (event) => {
    const data = event && event.data;
    if (data && data.type === "MYHOME_SANDBOX_READY") {
      hubState.sandboxReady = true;
      if (hubState.pendingPreviewHtml) {
        renderToPreviewFrame(hubState.pendingPreviewHtml);
      }
    }
  });

  async function getCurrentTabUrl() {
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.query) {
      try {
        const tabs = await new Promise((resolve) => chrome.tabs.query({ active: true, currentWindow: true }, resolve));
        return tabs && tabs[0] && tabs[0].url ? tabs[0].url : "";
      } catch (_) {}
    }
    return "";
  }

  async function openOrFocusUrl(url) {
    const target = String(url || "").trim();
    if (!target) {
      setHubStatus("⚠️ 相談 / Canvas URLが設定されていません", false);
      return;
    }
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.query) {
      try {
        const tabs = await new Promise((resolve) => chrome.tabs.query({}, resolve));
        const baseTarget = target.split("#")[0];
        const found = (tabs || []).find((t) => t.url && (t.url === target || t.url.split("#")[0] === baseTarget));
        if (found) {
          chrome.tabs.update(found.id, { active: true });
          if (found.windowId && chrome.windows && chrome.windows.update) {
            chrome.windows.update(found.windowId, { focused: true });
          }
          setHubStatus("💬 既存の相談タブへ切り替えたよ！", true);
          return;
        }
        chrome.tabs.create({ url: target });
        setHubStatus("💬 新しいタブで相談URLを開いたよ！", true);
        return;
      } catch (_) {}
    }
    window.open(target, "_blank");
  }

  function getHubStorageArea() {
    return typeof chrome !== "undefined" && chrome.storage && chrome.storage.local
      ? chrome.storage.local
      : null;
  }

  async function loadHubData() {
    const area = getHubStorageArea();
    let saved = null;
    if (area) {
      const obj = await new Promise((resolve) => area.get([HUB_STORAGE_KEY], resolve));
      saved = obj ? obj[HUB_STORAGE_KEY] : null;
    } else {
      try {
        const raw = localStorage.getItem(HUB_STORAGE_KEY);
        saved = raw ? JSON.parse(raw) : null;
      } catch (_) {}
    }

    if (saved && Array.isArray(saved.items) && saved.items.length > 0) {
      hubState.items = saved.items;
      hubState.activeId = saved.activeId || saved.items[0].id;
      hubState.viewMode = saved.viewMode || "split";
    } else {
      hubState.items = JSON.parse(JSON.stringify(PRESET_HTML_ITEMS));
      hubState.activeId = hubState.items[0].id;
      hubState.viewMode = "split";
      await saveHubData();
    }
  }

  async function saveHubData() {
    const payload = {
      items: hubState.items,
      activeId: hubState.activeId,
      viewMode: hubState.viewMode
    };
    const area = getHubStorageArea();
    if (area) {
      await new Promise((resolve) => area.set({ [HUB_STORAGE_KEY]: payload }, resolve));
    } else {
      try {
        localStorage.setItem(HUB_STORAGE_KEY, JSON.stringify(payload));
      } catch (_) {}
    }
  }

  function getActiveItem() {
    return hubState.items.find((it) => it.id === hubState.activeId) || hubState.items[0] || null;
  }

  function setHubStatus(msg, ok = true) {
    const el = document.getElementById("hubStatusText");
    if (!el) return;
    el.textContent = msg;
    el.style.color = ok ? "var(--teal-dark)" : "#b91c1c";
  }

  function updateGutter() {
    const ed = document.getElementById("hubCodeEditor");
    const gutter = document.getElementById("hubCodeGutter");
    const meta = document.getElementById("hubEditorMeta");
    if (!ed || !gutter) return;
    const lines = String(ed.value || "").split("\n").length;
    const nums = [];
    for (let i = 1; i <= lines; i++) nums.push(i);
    gutter.textContent = nums.join("\n");
    gutter.scrollTop = ed.scrollTop;
    if (meta) {
      meta.textContent = `${lines}行 / ${ed.value.length}文字${hubState.dirty ? " ●未保存" : ""}`;
    }
  }

  function renderHubList() {
    const listEl = document.getElementById("hubHtmlList");
    const countEl = document.getElementById("hubCountBadge");
    if (!listEl) return;

    const q = hubState.filterText.trim().toLowerCase();
    const filtered = hubState.items.filter((it) => {
      if (!q) return true;
      return (
        String(it.name || "").toLowerCase().includes(q) ||
        String(it.title || "").toLowerCase().includes(q) ||
        String(it.category || "").toLowerCase().includes(q) ||
        String(it.geminiUrl || "").toLowerCase().includes(q)
      );
    });

    if (countEl) countEl.textContent = `${hubState.items.length}件`;
    listEl.innerHTML = "";

    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.style.cssText = "padding:8px; font-size:11px; color:var(--muted); text-align:center;";
      empty.textContent = "一致する1HTMLがありません";
      listEl.appendChild(empty);
      return;
    }

    filtered.forEach((it) => {
      const row = document.createElement("div");
      row.className = "hub-list-item" + (it.id === hubState.activeId ? " active" : "");

      const info = document.createElement("div");
      info.className = "hub-item-info";
      const titleDiv = document.createElement("div");
      titleDiv.className = "hub-item-title";
      titleDiv.textContent = it.title || it.name;
      const subDiv = document.createElement("div");
      subDiv.className = "hub-item-sub";
      subDiv.textContent = `${it.name} · ${it.category || "単一HTML"}`;
      info.appendChild(titleDiv);
      info.appendChild(subDiv);
      info.addEventListener("click", () => selectHubItem(it.id));

      const btns = document.createElement("div");
      btns.style.cssText = "display:flex; gap:3px; flex-shrink:0;";

      if (it.geminiUrl) {
        const chatUrlBtn = document.createElement("button");
        chatUrlBtn.type = "button";
        chatUrlBtn.className = "btn btn-sub btn-xs";
        chatUrlBtn.title = "相談 / Canvas URLを開く: " + it.geminiUrl;
        chatUrlBtn.textContent = "💬";
        chatUrlBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          openOrFocusUrl(it.geminiUrl);
        });
        btns.appendChild(chatUrlBtn);
      }

      const dupBtn = document.createElement("button");
      dupBtn.type = "button";
      dupBtn.className = "btn btn-sub btn-xs";
      dupBtn.title = "複製";
      dupBtn.textContent = "🧬";
      dupBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        duplicateHubItem(it.id);
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-sub btn-xs";
      delBtn.title = "削除";
      delBtn.textContent = "🗑";
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        deleteHubItem(it.id);
      });

      btns.appendChild(dupBtn);
      btns.appendChild(delBtn);
      row.appendChild(info);
      row.appendChild(btns);
      listEl.appendChild(row);
    });
  }

  function applyViewMode() {
    const workspace = document.getElementById("hubWorkspace");
    const codePane = document.getElementById("hubCodePane");
    const prevPane = document.getElementById("hubPreviewPane");
    if (!workspace || !codePane || !prevPane) return;

    workspace.dataset.mode = hubState.viewMode;
    codePane.style.display = hubState.viewMode === "preview" ? "none" : "flex";
    prevPane.style.display = hubState.viewMode === "code" ? "none" : "flex";

    document.querySelectorAll(".hub-mode-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.mode === hubState.viewMode);
    });
  }

  function renderActiveEditorAndPreview() {
    const item = getActiveItem();
    const ed = document.getElementById("hubCodeEditor");
    const nameEl = document.getElementById("hubActiveTitle");
    const urlEl = document.getElementById("hubActiveGeminiUrl");
    if (!item) {
      if (ed) ed.value = "";
      if (urlEl) urlEl.value = "";
      renderToPreviewFrame("<p style='padding:12px;font-family:sans-serif;'>HTMLがありません</p>");
      if (nameEl) nameEl.textContent = "未選択";
      updateGutter();
      return;
    }

    if (nameEl) nameEl.textContent = `${item.title || item.name} (${item.name})`;
    if (ed) ed.value = item.html || "";
    if (urlEl) urlEl.value = item.geminiUrl || "";
    hubState.dirty = false;
    updateGutter();
    renderToPreviewFrame(item.html || "");
    applyViewMode();
  }

  function selectHubItem(id) {
    hubState.activeId = id;
    saveHubData();
    renderHubList();
    renderActiveEditorAndPreview();
    setHubStatus("✅ 選択中の1HTMLを表示したよ", true);
  }

  async function saveCurrentEditorToItem() {
    const item = getActiveItem();
    const ed = document.getElementById("hubCodeEditor");
    const urlEl = document.getElementById("hubActiveGeminiUrl");
    if (!item || !ed) return;
    item.html = ed.value;
    if (urlEl) item.geminiUrl = urlEl.value.trim();
    item.updatedAt = new Date().toISOString().slice(0, 10);
    hubState.dirty = false;
    await saveHubData();
    renderHubList();
    updateGutter();
    renderToPreviewFrame(item.html);
    setHubStatus(`💾 「${item.name}」を保存＆Sandbox再描画したよ！`, true);
  }

  async function addNewHtmlItem({ name, title, category, html, geminiUrl }) {
    const id = "hub_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
    const safeName = (name || `plugin_${hubState.items.length + 1}.html`).trim();
    const finalName = /\.html?$/i.test(safeName) ? safeName : `${safeName}.html`;
    const newItem = {
      id,
      name: finalName,
      title: (title || finalName).trim(),
      category: (category || "追加HTML").trim(),
      geminiUrl: String(geminiUrl || "").trim(),
      updatedAt: new Date().toISOString().slice(0, 10),
      html: html || `<!DOCTYPE html>\n<html lang="ja">\n<head>\n<meta charset="UTF-8">\n<title>${finalName}</title>\n<style>\n  body { font-family: system-ui, sans-serif; padding: 16px; background: #fff9f3; color: #2b2d42; }\n</style>\n</head>\n<body>\n  <h2>🧩 ${finalName}</h2>\n  <p>ここに1HTMLアプリを作成できます。</p>\n</body>\n</html>`
    };
    hubState.items.unshift(newItem);
    hubState.activeId = id;
    await saveHubData();
    renderHubList();
    renderActiveEditorAndPreview();
    setHubStatus(`➕ 「${finalName}」を追加したよ！`, true);
  }

  async function duplicateHubItem(id) {
    const src = hubState.items.find((it) => it.id === id);
    if (!src) return;
    await addNewHtmlItem({
      name: src.name.replace(/(\.html?)$/i, "_copy$1"),
      title: `${src.title || src.name} (コピー)`,
      category: src.category,
      geminiUrl: src.geminiUrl || "",
      html: src.html
    });
  }

  async function deleteHubItem(id) {
    if (hubState.items.length <= 1) {
      setHubStatus("⚠️ 最後の1件は削除できません", false);
      return;
    }
    const target = hubState.items.find((it) => it.id === id);
    hubState.items = hubState.items.filter((it) => it.id !== id);
    if (hubState.activeId === id) {
      hubState.activeId = hubState.items[0]?.id || "";
    }
    await saveHubData();
    renderHubList();
    renderActiveEditorAndPreview();
    setHubStatus(`🗑 「${target ? target.name : id}」を削除しました`, true);
  }

  function extractLatestHtmlFromChat() {
    if (typeof state === "undefined" || !Array.isArray(state.chatHistory)) return null;
    for (let i = state.chatHistory.length - 1; i >= 0; i--) {
      const msg = state.chatHistory[i];
      if (!msg || !msg.text) continue;
      const fenceMatch = msg.text.match(/```html\s*([\s\S]*?)```/i);
      if (fenceMatch && fenceMatch[1].trim()) {
        return fenceMatch[1].trim();
      }
      const docMatch = msg.text.match(/(<!DOCTYPE html[\s\S]*<\/html>)/i);
      if (docMatch && docMatch[1].trim()) {
        return docMatch[1].trim();
      }
    }
    return null;
  }

  function openAddHtmlPrompt() {
    const box = document.getElementById("hubAddDrawer");
    if (!box) return;
    box.style.display = box.style.display === "block" ? "none" : "block";
  }

  function handleHtmlFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => /\.html?$/i.test(f.name) || f.type === "text/html");
    if (files.length === 0) {
      setHubStatus("⚠️ .html / .htm ファイルを選択してね", false);
      return;
    }
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        const text = String(ev.target.result || "");
        const titleMatch = text.match(/<title>([\s\S]*?)<\/title>/i);
        await addNewHtmlItem({
          name: file.name,
          title: titleMatch ? `🧩 ${titleMatch[1].trim()}` : `🧩 ${file.name}`,
          category: "D&D取込",
          html: text
        });
      };
      reader.readAsText(file, "UTF-8");
    });
  }

  function downloadActiveHtml() {
    const item = getActiveItem();
    const ed = document.getElementById("hubCodeEditor");
    if (!item) return;
    const content = ed ? ed.value : item.html;
    const blob = new Blob([content], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = item.name || "plugin.html";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setHubStatus(`⬇️ 「${item.name}」をダウンロードしたよ！`, true);
  }

  function openActiveHtmlInNewTab() {
    const item = getActiveItem();
    const ed = document.getElementById("hubCodeEditor");
    if (!item) return;
    const content = ed ? ed.value : item.html;
    const blob = new Blob([content], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url });
    } else {
      window.open(url, "_blank");
    }
  }

  function sendActiveHtmlToChatForEdit() {
    const item = getActiveItem();
    const ed = document.getElementById("hubCodeEditor");
    const chatInput = document.getElementById("chatInput");
    if (!item || !chatInput) return;
    const htmlCode = ed ? ed.value : item.html;
    const snippet = htmlCode.length > 6000 ? htmlCode.slice(0, 6000) + "\n<!-- ...truncated... -->" : htmlCode;
    chatInput.value = `母艦の単一HTML「${item.name}」を改修・拡張したいです。改善案と修正後の完全な \`\`\`html ... \`\`\` コードを出してください。\n\n\`\`\`html\n${snippet}\n\`\`\``;
    if (typeof switchTab === "function") switchTab("chat");
    chatInput.focus();
  }

  async function syncActiveHtmlToSupabase() {
    if (typeof state === "undefined" || !state.config.useSupabase || !state.config.sbUrl || !state.config.sbKey) {
      setHubStatus("⚠️ Supabase設定がOFFまたは未設定です（ローカルには保存済みだよ）", false);
      return;
    }
    const item = getActiveItem();
    const ed = document.getElementById("hubCodeEditor");
    if (!item) return;
    const htmlContent = ed ? ed.value : item.html;

    setHubStatus("⏳ Supabase (mothership_plugins) へ保存中...", true);
    try {
      const endpoint = `${state.config.sbUrl}/rest/v1/mothership_plugins`;
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: {
          apikey: state.config.sbKey,
          Authorization: `Bearer ${state.config.sbKey}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=representation"
        },
        body: JSON.stringify({
          plugin_id: item.id,
          name: item.name,
          title: item.title,
          category: item.category,
          html_content: htmlContent,
          updated_at: new Date().toISOString()
        })
      });
      if (!resp.ok) {
        const errText = await resp.text().catch(() => `HTTP ${resp.status}`);
        throw new Error(errText);
      }
      setHubStatus(`☁️ Supabase mothership_plugins に「${item.name}」を同期したよ！`, true);
    } catch (err) {
      setHubStatus(`❌ SB同期エラー: ${err.message}`, false);
    }
  }

  function bindHubEvents() {
    const searchInput = document.getElementById("hubSearchInput");
    if (searchInput) {
      searchInput.addEventListener("input", () => {
        hubState.filterText = searchInput.value;
        renderHubList();
      });
    }

    const addToggleBtn = document.getElementById("hubAddToggleBtn");
    if (addToggleBtn) addToggleBtn.addEventListener("click", openAddHtmlPrompt);

    const grabCurBtn = document.getElementById("hubGrabCurrentTabUrlBtn");
    if (grabCurBtn) {
      grabCurBtn.addEventListener("click", async () => {
        const url = await getCurrentTabUrl();
        const inp = document.getElementById("hubNewGeminiUrl");
        if (url && inp) {
          inp.value = url;
          setHubStatus("📍 いま開いているタブのURLを取得したよ！", true);
        } else {
          setHubStatus("⚠️ タブURLを取得できませんでした", false);
        }
      });
    }

    const addCreateBtn = document.getElementById("hubAddCreateBtn");
    if (addCreateBtn) {
      addCreateBtn.addEventListener("click", async () => {
        const name = document.getElementById("hubNewName")?.value.trim();
        const title = document.getElementById("hubNewTitle")?.value.trim();
        const geminiUrl = document.getElementById("hubNewGeminiUrl")?.value.trim();
        const html = document.getElementById("hubNewHtml")?.value;
        await addNewHtmlItem({ name, title, category: "新規作成", geminiUrl, html });
        const drawer = document.getElementById("hubAddDrawer");
        if (drawer) drawer.style.display = "none";
        if (document.getElementById("hubNewName")) document.getElementById("hubNewName").value = "";
        if (document.getElementById("hubNewTitle")) document.getElementById("hubNewTitle").value = "";
        if (document.getElementById("hubNewGeminiUrl")) document.getElementById("hubNewGeminiUrl").value = "";
        if (document.getElementById("hubNewHtml")) document.getElementById("hubNewHtml").value = "";
      });
    }

    const importFromChatBtn = document.getElementById("hubImportFromChatBtn");
    if (importFromChatBtn) {
      importFromChatBtn.addEventListener("click", async () => {
        const html = extractLatestHtmlFromChat();
        if (!html) {
          setHubStatus("⚠️ チャット履歴に ```html ... ``` ブロックが見つかりませんでした", false);
          return;
        }
        const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
        const name = `ai_generated_${Date.now().toString().slice(-4)}.html`;
        await addNewHtmlItem({
          name,
          title: titleMatch ? `✨ ${titleMatch[1].trim()}` : `✨ ${name}`,
          category: "AI生成",
          html
        });
      });
    }

    const fileInput = document.getElementById("hubFileInput");
    const dropzone = document.getElementById("hubDropzone");
    if (dropzone && fileInput) {
      dropzone.addEventListener("click", () => fileInput.click());
      fileInput.addEventListener("change", (e) => handleHtmlFiles(e.target.files));
      dropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropzone.classList.add("dragover");
      });
      dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
      dropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropzone.classList.remove("dragover");
        handleHtmlFiles(e.dataTransfer.files);
      });
    }

    document.querySelectorAll(".hub-mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        hubState.viewMode = btn.dataset.mode || "split";
        saveHubData();
        applyViewMode();
      });
    });

    const ed = document.getElementById("hubCodeEditor");
    const gutter = document.getElementById("hubCodeGutter");
    if (ed) {
      ed.addEventListener("input", () => {
        hubState.dirty = true;
        updateGutter();
      });
      ed.addEventListener("scroll", () => {
        if (gutter) gutter.scrollTop = ed.scrollTop;
      });
      ed.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          saveCurrentEditorToItem();
        } else if (e.key === "Tab") {
          e.preventDefault();
          const start = ed.selectionStart;
          const end = ed.selectionEnd;
          ed.value = ed.value.substring(0, start) + "  " + ed.value.substring(end);
          ed.selectionStart = ed.selectionEnd = start + 2;
          hubState.dirty = true;
          updateGutter();
        }
      });
    }

    const saveBtn = document.getElementById("hubSaveBtn");
    if (saveBtn) saveBtn.addEventListener("click", saveCurrentEditorToItem);

    const frameEl = document.getElementById("hubPreviewFrame");
    if (frameEl) {
      frameEl.addEventListener("load", () => {
        if (hubState.pendingPreviewHtml) {
          renderToPreviewFrame(hubState.pendingPreviewHtml);
        }
      });
    }

    const grabActiveBtn = document.getElementById("hubGrabActiveTabUrlBtn");
    if (grabActiveBtn) {
      grabActiveBtn.addEventListener("click", async () => {
        const url = await getCurrentTabUrl();
        const urlEl = document.getElementById("hubActiveGeminiUrl");
        if (url && urlEl) {
          urlEl.value = url;
          setHubStatus("📍 現タブのURLをセットしたよ（💾で保存）", true);
        }
      });
    }

    const saveUrlBtn = document.getElementById("hubSaveUrlBtn");
    if (saveUrlBtn) {
      saveUrlBtn.addEventListener("click", async () => {
        const item = getActiveItem();
        const urlEl = document.getElementById("hubActiveGeminiUrl");
        if (!item || !urlEl) return;
        item.geminiUrl = urlEl.value.trim();
        item.updatedAt = new Date().toISOString().slice(0, 10);
        await saveHubData();
        renderHubList();
        setHubStatus("💾 相談URLを保存したよ！", true);
      });
    }

    const openGeminiBtn = document.getElementById("hubOpenGeminiUrlBtn");
    if (openGeminiBtn) {
      openGeminiBtn.addEventListener("click", () => {
        const urlEl = document.getElementById("hubActiveGeminiUrl");
        const item = getActiveItem();
        const target = (urlEl && urlEl.value.trim()) || (item && item.geminiUrl) || "";
        openOrFocusUrl(target);
      });
    }

    const reloadBtn = document.getElementById("hubReloadPreviewBtn");
    if (reloadBtn) {
      reloadBtn.addEventListener("click", () => {
        const edEl = document.getElementById("hubCodeEditor");
        if (edEl) {
          renderToPreviewFrame(edEl.value);
          setHubStatus("🔄 Sandboxプレビューを更新したよ", true);
        }
      });
    }

    const openTabBtn = document.getElementById("hubOpenNewTabBtn");
    if (openTabBtn) openTabBtn.addEventListener("click", openActiveHtmlInNewTab);

    const dlBtn = document.getElementById("hubDownloadBtn");
    if (dlBtn) dlBtn.addEventListener("click", downloadActiveHtml);

    const askAiBtn = document.getElementById("hubAskAiBtn");
    if (askAiBtn) askAiBtn.addEventListener("click", sendActiveHtmlToChatForEdit);

    const syncSbBtn = document.getElementById("hubSyncSbBtn");
    if (syncSbBtn) syncSbBtn.addEventListener("click", syncActiveHtmlToSupabase);
  }

  async function initHtmlHub() {
    if (!document.getElementById("panel-hub")) return;
    await loadHubData();
    bindHubEvents();
    renderHubList();
    renderActiveEditorAndPreview();
  }

  document.addEventListener("DOMContentLoaded", initHtmlHub);

  window.myhomeHtmlHub = {
    addNewHtmlItem,
    selectHubItem,
    saveCurrentEditorToItem
  };
})();
