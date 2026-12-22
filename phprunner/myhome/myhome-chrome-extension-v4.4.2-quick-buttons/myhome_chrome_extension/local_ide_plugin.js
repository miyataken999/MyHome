/* ==================== MyHome ローカル＆Google Drive統合 VS Code風 IDE プラグイン (v4.0.47) ==================== */
(function () {
  const IDB_NAME = "myhome_local_ide_db_v1";
  const IDB_STORE = "handles";
  const IDB_KEY_LAST_DIR = "last_dir_handle";
  const DRIVE_FILES_API = "https://www.googleapis.com/drive/v3/files";
  const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3/files";
  const GAS_PROJECTS_API = "https://script.googleapis.com/v1/projects";
  const SLIDES_API = "https://slides.googleapis.com/v1/presentations";

  const SKIP_DIRS = new Set(["node_modules", ".git", ".next", "dist", "build", "__pycache__", ".venv", "venv", ".cache"]);
  const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "ico", "svg"]);
  const BINARY_EXTS = new Set(["zip", "pdf", "xlsx", "xls", "docx", "doc", "pptx", "ppt", "exe", "dll", "so", "wasm", "mp4", "mp3", "wav"]);

  const MIME_FOLDER = "application/vnd.google-apps.folder";
  const MIME_DOC = "application/vnd.google-apps.document";
  const MIME_SHEET = "application/vnd.google-apps.spreadsheet";
  const MIME_SLIDE = "application/vnd.google-apps.presentation";
  const MIME_GAS = "application/vnd.google-apps.script";

  // 共通ステート
  let ideSource = "local"; // 'local' | 'drive' | 'gas' | 'github'
  let viewMode = "split"; // 'split' | 'tree' | 'editor'
  let editorSubMode = "source"; // 'source' | 'preview' | 'both'
  let previewDebounceTimer = null;
  let hideIgnoredDirs = true;
  let openTabs = []; // { key, sourceType:'local'|'drive', path, name, handle, driveId, mimeType, modifiedTime, content, savedContent, dirty, viewKind:'code'|'image'|'gdoc'|'gslide'|'gsheet'|'pdf', docSubMode:'preview'|'text'|'table', imageUrl, pdfUrl, slidesData, extraInfo }
  let activeTabKey = "";

  // ローカルステート
  let rootDirHandle = null;
  let localTreeNodes = [];
  let localExpandedPaths = new Set();
  let selectedLocalDirPath = "";
  let searchResults = [];

  // Google Drive ステート
  let driveRootId = "root";
  let driveCurrentFolderId = "root";
  let driveCurrentFolderName = "マイドライブ";
  let driveNodesById = new Map(); // id -> { id, name, mimeType, modifiedTime, size, parents, webViewLink, depth, childrenLoaded, childIds }
  let driveRootChildIds = [];
  let driveExpandedIds = new Set();
  let driveSearchNodes = null; // 検索時のみ配列
  let selectedDriveFolderId = "root";

  // Google Apps Script (GAS) ステート
  let gasProjects = []; // [{ id, name, modifiedTime, webViewLink }]
  let gasFilesByProjectId = new Map(); // scriptId -> [{ name, type, source, ... }]
  let gasExpandedProjectIds = new Set();
  let gasExpandedFolderPaths = new Set(); // `${projId}:${folderPath}`
  let selectedGasProjectId = "";
  let selectedGasFolderPath = ""; // `${projId}:${folderPath}`
  let dragPayload = null;
  let actionBarState = null;

  // 同期パネルステート
  let syncDiffItems = [];

  // ⚡ GAS ⇄ 🐙 GitHub 同期ステート (v4.0.77)
  const GAS_GH_BINDINGS_KEY = "myhome_gas_gh_bindings_v1";
  let gasGhBindings = {}; // { [scriptId]: { repo: "owner/repo", branch: "main", basePath: "" } }
  let gasGhDiffItems = [];

  function setStatus(msg, ok = null) {
    const el = document.getElementById("localIdeStatus");
    if (!el) return;
    el.textContent = msg;
    el.style.color = ok === true ? "#047857" : ok === false ? "#b91c1c" : "#475569";
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getExt(filename) {
    const idx = String(filename || "").lastIndexOf(".");
    return idx >= 0 ? filename.slice(idx + 1).toLowerCase() : "";
  }

  function detectCodeMirrorMode(filename) {
    const ext = getExt(filename);
    if (["html", "htm", "xml", "svg"].includes(ext)) return "htmlmixed";
    if (["css", "scss"].includes(ext)) return "css";
    if (["py"].includes(ext)) return "python";
    if (["sql"].includes(ext)) return "sql";
    if (["md", "markdown"].includes(ext)) return "markdown";
    return "javascript";
  }

  function getFileIcon(name, kind, expanded, mimeType = "") {
    if (kind === "dir" || mimeType === MIME_FOLDER) return expanded ? "📂" : "📁";
    if (mimeType === MIME_DOC) return "📘";
    if (mimeType === MIME_SLIDE) return "🎞️";
    if (mimeType === MIME_SHEET) return "📊";
    if (mimeType === MIME_GAS) return "⚡";
    if (mimeType === "application/pdf") return "📕";
    if (mimeType && mimeType.startsWith("image/")) return "🖼️";
    const ext = getExt(name);
    if (["js", "mjs", "cjs", "gs"].includes(ext)) return "🟨";
    if (["ts", "tsx", "jsx"].includes(ext)) return "🟦";
    if (["html", "htm"].includes(ext)) return "🌐";
    if (["css", "scss"].includes(ext)) return "🎨";
    if (["json"].includes(ext)) return "🔧";
    if (["py"].includes(ext)) return "🐍";
    if (["sql"].includes(ext)) return "🦆";
    if (["md", "txt"].includes(ext)) return "📝";
    if (["csv"].includes(ext)) return "📊";
    if (IMAGE_EXTS.has(ext)) return "🖼️";
    if (ext === "pdf") return "📕";
    return "📄";
  }

  function isGoogleWorkspaceMime(mimeType) {
    return mimeType === MIME_DOC || mimeType === MIME_SLIDE || mimeType === MIME_SHEET || mimeType === MIME_GAS;
  }

  // ==================== OAuth Token (既存 gas_api_plugin 連携) ====================
  async function getDriveAccessToken() {
    if (!window.myhomeGasApi || typeof window.myhomeGasApi.getAccessToken !== "function") {
      throw new Error("OAuth基盤が見つかりません。⚙️設定タブでOAuth認証情報を保存してね。");
    }
    return await window.myhomeGasApi.getAccessToken(false);
  }

  // ==================== IndexedDB (前回のローカルフォルダ保持) ====================
  function openIdb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveLastDirHandle(handle) {
    try {
      const db = await openIdb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).put(handle, IDB_KEY_LAST_DIR);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) {}
  }

  async function loadLastDirHandle() {
    try {
      const db = await openIdb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const req = tx.objectStore(IDB_STORE).get(IDB_KEY_LAST_DIR);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      return null;
    }
  }

  async function ensureDirPermission(handle) {
    if (!handle) return false;
    const opts = { mode: "readwrite" };
    if ((await handle.queryPermission(opts)) === "granted") return true;
    return (await handle.requestPermission(opts)) === "granted";
  }

  function updateReconnectBtnVisibility(hasSavedHandle) {
    const btn = document.getElementById("localIdeReconnectBtn");
    if (!btn) return;
    btn.style.display = hasSavedHandle && !rootDirHandle ? "inline-flex" : "none";
  }

  // ==================== ソース切替 (💻 ローカル / ☁️ Drive / ⚡ GAS) ====================
  function switchIdeSource(nextSource) {
    ideSource = (nextSource === "drive" || nextSource === "gas" || nextSource === "github") ? nextSource : "local";
    document.querySelectorAll(".ide-source-btn").forEach((btn) => {
      const s = btn.getAttribute("data-ide-source");
      btn.classList.toggle("active", s === ideSource);
    });
    const rootNameEl = document.getElementById("localIdeRootName");
    const openLocalBtn = document.getElementById("localIdeOpenDirBtn");
    const openDriveBtn = document.getElementById("localIdeConnectDriveBtn");
    const openGasBtn = document.getElementById("localIdeConnectGasBtn");
    const addGasByIdBtn = document.getElementById("localIdeAddGasByIdBtn");
    const saveGasTblBtn = document.getElementById("localIdeSaveGasTableBtn");
    const openGasProjBtn = document.getElementById("localIdeOpenGasProjBtn");
    const openGithubBtn = document.getElementById("localIdeConnectGithubBtn");
    const grepInput = document.getElementById("localIdeGrepInput");
    const upFilesBtn = document.getElementById("localIdeUploadFilesBtn");
    const upFolderBtn = document.getElementById("localIdeUploadFolderBtn");
    const newFolderBtn = document.getElementById("localIdeNewFolderBtn");
    const rootDropBar = document.getElementById("localIdeRootDropBar");
    const toggleSyncBtn = document.getElementById("localIdeToggleSyncBtn");
    const toggleGasGhSyncBtn = document.getElementById("localIdeToggleGasGhSyncBtn");
    const gasGhSyncPanel = document.getElementById("localIdeGasGhSyncPanel");
    const toggleDriveGhSyncBtn = document.getElementById("localIdeToggleDriveGhSyncBtn");
    const driveGhSyncPanel = document.getElementById("localIdeDriveGhSyncPanel");

    if (ideSource === "local") {
      if (rootNameEl) rootNameEl.textContent = rootDirHandle ? `💻 ${rootDirHandle.name}` : "💻 ローカル未選択";
      if (openLocalBtn) openLocalBtn.style.display = "inline-flex";
      if (openDriveBtn) openDriveBtn.style.display = "none";
      if (openGasBtn) openGasBtn.style.display = "none";
      if (openGasProjBtn) openGasProjBtn.style.display = "none";
      if (addGasByIdBtn) addGasByIdBtn.style.display = "none";
      if (saveGasTblBtn) saveGasTblBtn.style.display = "none";
      if (openGithubBtn) openGithubBtn.style.display = "none";
      if (window.myhomeGithubPad) window.myhomeGithubPad.setBarVisible(false);
      if (upFilesBtn) upFilesBtn.style.display = "inline-flex";
      if (upFolderBtn) upFolderBtn.style.display = "inline-flex";
      if (newFolderBtn) newFolderBtn.style.display = "inline-flex";
      if (rootDropBar) rootDropBar.style.display = "";
      if (toggleSyncBtn) toggleSyncBtn.style.display = "inline-flex";
      if (toggleGasGhSyncBtn) toggleGasGhSyncBtn.style.display = "none";
      if (gasGhSyncPanel) gasGhSyncPanel.style.display = "none";
      if (toggleDriveGhSyncBtn) toggleDriveGhSyncBtn.style.display = "none";
      if (driveGhSyncPanel) driveGhSyncPanel.style.display = "none";
      if (grepInput) grepInput.placeholder = "🔎 ローカルフォルダ内を全文検索 (Enter)...";
      updateReconnectBtnVisibility(true);
    } else if (ideSource === "drive") {
      if (rootNameEl) rootNameEl.textContent = `☁️ ${driveCurrentFolderName || "マイドライブ"}`;
      if (openLocalBtn) openLocalBtn.style.display = "none";
      if (openDriveBtn) openDriveBtn.style.display = "inline-flex";
      if (openGasBtn) openGasBtn.style.display = "none";
      if (openGasProjBtn) openGasProjBtn.style.display = "none";
      if (addGasByIdBtn) addGasByIdBtn.style.display = "none";
      if (saveGasTblBtn) saveGasTblBtn.style.display = "none";
      if (openGithubBtn) openGithubBtn.style.display = "none";
      if (window.myhomeGithubPad) window.myhomeGithubPad.setBarVisible(false);
      if (upFilesBtn) upFilesBtn.style.display = "inline-flex";
      if (upFolderBtn) upFolderBtn.style.display = "inline-flex";
      if (newFolderBtn) newFolderBtn.style.display = "inline-flex";
      if (rootDropBar) rootDropBar.style.display = "";
      if (toggleSyncBtn) toggleSyncBtn.style.display = "inline-flex";
      if (toggleGasGhSyncBtn) toggleGasGhSyncBtn.style.display = "none";
      if (gasGhSyncPanel) gasGhSyncPanel.style.display = "none";
      if (toggleDriveGhSyncBtn) toggleDriveGhSyncBtn.style.display = "inline-flex";
      if (grepInput) grepInput.placeholder = "🔎 Google Drive内をファイル名/本文検索 (Enter)...";
      updateReconnectBtnVisibility(false);
      if (driveRootChildIds.length === 0) {
        connectDriveRoot().catch(() => {});
      }
    } else if (ideSource === "github") {
      const ghSt = window.myhomeGithubPad ? window.myhomeGithubPad.getState() : null;
      if (rootNameEl) rootNameEl.textContent = ghSt ? `🐙 ${ghSt.owner}/${ghSt.repo}` : "🐙 GitHub";
      if (openLocalBtn) openLocalBtn.style.display = "none";
      if (openDriveBtn) openDriveBtn.style.display = "none";
      if (openGasBtn) openGasBtn.style.display = "none";
      if (openGasProjBtn) openGasProjBtn.style.display = "none";
      if (addGasByIdBtn) addGasByIdBtn.style.display = "none";
      if (saveGasTblBtn) saveGasTblBtn.style.display = "none";
      if (openGithubBtn) openGithubBtn.style.display = "inline-flex";
      if (upFilesBtn) upFilesBtn.style.display = "inline-flex";
      if (upFolderBtn) upFolderBtn.style.display = "inline-flex";
      if (newFolderBtn) newFolderBtn.style.display = "inline-flex";
      if (rootDropBar) rootDropBar.style.display = "";
      if (toggleSyncBtn) toggleSyncBtn.style.display = "none";
      if (toggleGasGhSyncBtn) toggleGasGhSyncBtn.style.display = "none";
      if (gasGhSyncPanel) gasGhSyncPanel.style.display = "none";
      if (toggleDriveGhSyncBtn) toggleDriveGhSyncBtn.style.display = "none";
      if (driveGhSyncPanel) driveGhSyncPanel.style.display = "none";
      if (grepInput) grepInput.placeholder = "🔎 GitHubツリー内ファイル名絞り込み...";
      updateReconnectBtnVisibility(false);
      if (window.myhomeGithubPad) {
        window.myhomeGithubPad.setBarVisible(true);
        if (!ghSt || !ghSt.treeNodes || ghSt.treeNodes.length === 0) {
          window.myhomeGithubPad.connectGithub().catch(() => {});
        }
      }
    } else {
      if (rootNameEl) rootNameEl.textContent = `⚡ GAS プロジェクト (${gasProjects.length}件)`;
      if (openLocalBtn) openLocalBtn.style.display = "none";
      if (openDriveBtn) openDriveBtn.style.display = "none";
      if (openGasBtn) openGasBtn.style.display = "inline-flex";
      if (openGasProjBtn) openGasProjBtn.style.display = "inline-flex";
      if (addGasByIdBtn) addGasByIdBtn.style.display = "inline-flex";
      if (saveGasTblBtn) saveGasTblBtn.style.display = "inline-flex";
      if (openGithubBtn) openGithubBtn.style.display = "none";
      if (window.myhomeGithubPad) window.myhomeGithubPad.setBarVisible(false);
      if (upFilesBtn) upFilesBtn.style.display = "inline-flex";
      if (upFolderBtn) upFolderBtn.style.display = "inline-flex";
      if (newFolderBtn) newFolderBtn.style.display = "none";
      if (rootDropBar) rootDropBar.style.display = "none";
      if (toggleSyncBtn) toggleSyncBtn.style.display = "none";
      if (toggleGasGhSyncBtn) toggleGasGhSyncBtn.style.display = "inline-flex";
      if (toggleDriveGhSyncBtn) toggleDriveGhSyncBtn.style.display = "none";
      if (driveGhSyncPanel) driveGhSyncPanel.style.display = "none";
      if (grepInput) grepInput.placeholder = "🔎 展開済みGASコード内を全文検索 (Enter)...";
      updateReconnectBtnVisibility(false);
      if (gasProjects.length === 0) {
        connectGasProjects().catch(() => {});
      }
    }
    renderTree();
  }

  // ==================== ローカルディレクトリ読込 ====================
  async function openLocalDirectory() {
    if (typeof window.showDirectoryPicker !== "function") {
      setStatus("❌ このブラウザは File System Access API (showDirectoryPicker) に未対応です。", false);
      return;
    }
    try {
      const dirHandle = await window.showDirectoryPicker({ mode: "readwrite" });
      rootDirHandle = dirHandle;
      localExpandedPaths = new Set();
      selectedLocalDirPath = "";
      await saveLastDirHandle(dirHandle);
      updateReconnectBtnVisibility(false);
      switchIdeSource("local");
      await refreshLocalTree();
      setStatus(`✅ ローカルフォルダ「${dirHandle.name}」を開きました！`, true);
    } catch (err) {
      if (err && err.name === "AbortError") return;
      setStatus(`❌ フォルダを開けませんでした: ${err.message}`, false);
    }
  }

  async function reconnectLastDirectory() {
    try {
      const handle = await loadLastDirHandle();
      if (!handle) {
        setStatus("前回のフォルダ履歴が見つかりません。「📂 フォルダを開く」から選択してね。", false);
        updateReconnectBtnVisibility(false);
        return;
      }
      const ok = await ensureDirPermission(handle);
      if (!ok) {
        setStatus("❌ フォルダへのアクセス許可が拒否されました。", false);
        return;
      }
      rootDirHandle = handle;
      localExpandedPaths = new Set();
      selectedLocalDirPath = "";
      updateReconnectBtnVisibility(false);
      switchIdeSource("local");
      await refreshLocalTree();
      setStatus(`🔁 前回のフォルダ「${handle.name}」に再接続しました！`, true);
    } catch (err) {
      setStatus(`❌ 再接続エラー: ${err.message}`, false);
    }
  }

  async function readLocalDirChildren(dirHandle, parentPath, depth) {
    const entries = [];
    for await (const [name, handle] of dirHandle.entries()) {
      if (hideIgnoredDirs && handle.kind === "directory" && SKIP_DIRS.has(name)) continue;
      const fullPath = parentPath ? `${parentPath}/${name}` : name;
      entries.push({
        path: fullPath,
        name,
        kind: handle.kind === "directory" ? "dir" : "file",
        depth,
        parentPath,
        handle,
        childrenLoaded: false
      });
    }
    entries.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === "dir" ? -1 : 1;
      return a.name.localeCompare(b.name, "ja");
    });
    return entries;
  }

  async function buildLocalTreeRecursive(dirHandle, parentPath, depth, acc) {
    const children = await readLocalDirChildren(dirHandle, parentPath, depth);
    for (const node of children) {
      acc.push(node);
      if (node.kind === "dir" && localExpandedPaths.has(node.path)) {
        node.childrenLoaded = true;
        await buildLocalTreeRecursive(node.handle, node.path, depth + 1, acc);
      }
    }
  }

  async function refreshLocalTree() {
    if (!rootDirHandle) return;
    const rootNameEl = document.getElementById("localIdeRootName");
    if (rootNameEl && ideSource === "local") rootNameEl.textContent = `💻 ${rootDirHandle.name}`;
    const acc = [];
    await buildLocalTreeRecursive(rootDirHandle, "", 0, acc);
    localTreeNodes = acc;
    if (ideSource === "local") renderTree();
  }

  // ==================== Google Apps Script (GAS) ツリー読込 ====================
  function gasDisplayFileName(file) {
    const raw = String((file && file.name) || "Code");
    const t = String((file && file.type) || "SERVER_JS").toUpperCase();
    if (t === "HTML") return raw.endsWith(".html") || raw.endsWith(".htm") ? raw : `${raw}.html`;
    if (t === "JSON") return raw.endsWith(".json") ? raw : `${raw}.json`;
    return raw.endsWith(".gs") || raw.endsWith(".js") ? raw : `${raw}.gs`;
  }

  function normalizeGasPath(raw) {
    return String(raw || "")
      .trim()
      .replace(/\\/g, "/")
      .replace(/\/+/g, "/")
      .replace(/^\/|\/$/g, "");
  }

  function gasBaseNameAndType(filename) {
    const clean = normalizeGasPath(filename);
    const lower = clean.toLowerCase();
    const stripExt = (suffixLen, fallbackLeaf) => {
      const sliced = clean.slice(0, -suffixLen).replace(/\/$/g, "");
      if (!sliced) return fallbackLeaf;
      const parts = sliced.split("/").filter(Boolean);
      return parts.length > 0 ? parts.join("/") : fallbackLeaf;
    };
    if (lower.endsWith(".html")) return { baseName: stripExt(5, "page"), type: "HTML" };
    if (lower.endsWith(".htm")) return { baseName: stripExt(4, "page"), type: "HTML" };
    if (lower === "appsscript.json" || lower.endsWith("/appsscript.json")) return { baseName: "appsscript", type: "JSON" };
    if (lower.endsWith(".mmd") || lower.endsWith(".mermaid") || lower.endsWith(".md") || lower.endsWith(".txt") || lower.endsWith(".json")) {
      return { baseName: clean.replace(/\./g, "_"), type: "HTML" };
    }
    if (lower.endsWith(".gs")) return { baseName: stripExt(3, "Code"), type: "SERVER_JS" };
    if (lower.endsWith(".js")) return { baseName: stripExt(3, "Code"), type: "SERVER_JS" };
    return { baseName: clean || "Code", type: "SERVER_JS" };
  }

  function buildGasVirtualTree(files, filterLower = "") {
    const root = { kind: "dir", name: "", path: "", children: [], dirMap: new Map() };
    (files || []).forEach((f) => {
      const disp = gasDisplayFileName(f);
      if (filterLower && !disp.toLowerCase().includes(filterLower)) return;
      const parts = disp.split("/").filter(Boolean);
      if (parts.length === 0) return;
      let cur = root;
      for (let i = 0; i < parts.length - 1; i++) {
        const seg = parts[i];
        const fPath = cur.path ? `${cur.path}/${seg}` : seg;
        let childDir = cur.dirMap.get(seg);
        if (!childDir) {
          childDir = { kind: "dir", name: seg, path: fPath, children: [], dirMap: new Map() };
          cur.dirMap.set(seg, childDir);
          cur.children.push(childDir);
        }
        cur = childDir;
      }
      cur.children.push({
        kind: "file",
        name: parts[parts.length - 1],
        path: disp,
        file: f
      });
    });

    function sortNode(node) {
      node.children.sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === "dir" ? -1 : 1;
        return a.name.localeCompare(b.name, "ja");
      });
      node.children.forEach((c) => {
        if (c.kind === "dir") sortNode(c);
      });
    }
    sortNode(root);
    return root.children;
  }

  function expandGasParentFolders(projId, filePath) {
    const parts = normalizeGasPath(filePath).split("/").filter(Boolean);
    let acc = "";
    for (let i = 0; i < parts.length - 1; i++) {
      acc = acc ? `${acc}/${parts[i]}` : parts[i];
      gasExpandedFolderPaths.add(`${projId}:${acc}`);
    }
  }

  function getGasFileIcon(file) {
    const t = String((file && file.type) || "SERVER_JS").toUpperCase();
    if (t === "HTML") return "🌐";
    if (t === "JSON") return "⚙️";
    return "📜";
  }

  async function connectGasProjects() {
    setStatus("⏳ GAS プロジェクト一覧を取得中...", null);
    try {
      const token = await getDriveAccessToken();
      const q = encodeURIComponent("mimeType='application/vnd.google-apps.script' and trashed=false");
      const url = `${DRIVE_FILES_API}?q=${q}&fields=files(id,name,modifiedTime,webViewLink)&orderBy=modifiedTime desc&pageSize=100`;
      const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error((data.error && data.error.message) || `Drive API HTTP ${resp.status}`);
      const driveList = Array.isArray(data.files) ? data.files : [];
      let customList = [];
      try { customList = JSON.parse(localStorage.getItem("myhome_custom_gas_projects_v1") || "[]"); } catch (_) {}
      const seen = new Set(driveList.map((p) => p.id));
      gasProjects = [...(Array.isArray(customList) ? customList.filter((c) => c && c.id && !seen.has(c.id)) : []), ...driveList];
      if (!selectedGasProjectId && gasProjects[0]) {
        selectedGasProjectId = gasProjects[0].id;
      }
      const rootNameEl = document.getElementById("localIdeRootName");
      if (rootNameEl && ideSource === "gas") rootNameEl.textContent = `⚡ GAS プロジェクト (${gasProjects.length}件)`;
      // 既に展開中のプロジェクトがあれば再取得
      for (const pid of gasExpandedProjectIds) {
        if (gasProjects.some((p) => p.id === pid)) {
          await fetchGasProjectFiles(pid).catch(() => {});
        }
      }
      setStatus(`⚡ GAS プロジェクト ${gasProjects.length}件を読み込みました！`, true);
    } catch (err) {
      setStatus(`❌ GAS一覧取得エラー: ${err.message}`, false);
    } finally {
      if (ideSource === "gas") renderTree();
    }
  }


  function extractIdeGasScriptId(rawInput) {
    const raw = String(rawInput || "").trim();
    if (!raw) return "";
    const m = raw.match(/\/d\/([a-zA-Z0-9_-]{20,})/) || raw.match(/projects\/([a-zA-Z0-9_-]{20,})/);
    return (m && m[1]) ? m[1] : raw;
  }

  async function addGasProjectByScriptId() {
    const raw = prompt("追加したい GAS の Script ID または Apps Script URL を入力してね（コンテナスクリプト対応）：", "");
    if (!raw) return;
    const scriptId = extractIdeGasScriptId(raw);
    if (!scriptId) return;

    setStatus(`⏳ Script ID からプロジェクト取得中 (${scriptId})...`, null);
    try {
      const token = await getDriveAccessToken();
      const [metaResp, files] = await Promise.all([
        fetch(`${GAS_PROJECTS_API}/${encodeURIComponent(scriptId)}`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        fetchGasProjectFiles(scriptId)
      ]);
      const meta = await metaResp.json().catch(() => ({}));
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

      // custom storage へ永続化
      try {
        const prev = JSON.parse(localStorage.getItem("myhome_custom_gas_projects_v1") || "[]");
        const arr = Array.isArray(prev) ? prev.filter((x) => x && x.id !== proj.id) : [];
        arr.unshift(proj);
        localStorage.setItem("myhome_custom_gas_projects_v1", JSON.stringify(arr.slice(0, 100)));
      } catch (_) {}

      const existingIdx = gasProjects.findIndex((p) => p.id === proj.id);
      if (existingIdx >= 0) gasProjects[existingIdx] = { ...gasProjects[existingIdx], ...proj };
      else gasProjects.unshift(proj);

      selectedGasProjectId = proj.id;
      gasExpandedProjectIds.add(proj.id);

      const rootNameEl = document.getElementById("localIdeRootName");
      if (rootNameEl && ideSource === "gas") rootNameEl.textContent = `⚡ GAS プロジェクト (${gasProjects.length}件)`;
      renderTree();

      if (window.myhomeGasApi && typeof window.myhomeGasApi.upsertGasProjectsToCsvTable === "function") {
        window.myhomeGasApi.upsertGasProjectsToCsvTable([proj]);
      }
      setStatus(`✅ コンテナ/直接GASを追加＆テーブル保存しました: ${proj.name} (${files.length}ファイル)`, true);
    } catch (err) {
      setStatus(`❌ Script ID取得エラー: ${err.message}`, false);
    }
  }

  function saveAllGasProjectsToTable() {
    if (!gasProjects || gasProjects.length === 0) {
      setStatus("⚠️ 先に「⚡ GAS読込」または「➕ ScriptID追加」でプロジェクトを取得してね", false);
      return;
    }
    if (!window.myhomeGasApi || typeof window.myhomeGasApi.upsertGasProjectsToCsvTable !== "function") {
      setStatus("❌ テーブル保存機能が利用できません", false);
      return;
    }
    const enriched = gasProjects.map((p) => {
      const files = gasFilesByProjectId.get(p.id);
      return {
        ...p,
        fileCount: files ? files.length : (p.fileCount || 0),
        filesSummary: files ? files.map((f) => f.name).join(", ") : (p.filesSummary || "")
      };
    });
    const res = window.myhomeGasApi.upsertGasProjectsToCsvTable(enriched);
    setStatus(`💾 テーブル「${res.tableName}」へ保存完了！(追加:${res.added} / 更新:${res.updated} / 計:${res.total}件)`, true);
  }

  async function fetchGasProjectFiles(scriptId) {
    const token = await getDriveAccessToken();
    const resp = await fetch(`${GAS_PROJECTS_API}/${encodeURIComponent(scriptId)}/content`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error((data.error && data.error.message) || `GAS API HTTP ${resp.status}`);
    const files = Array.isArray(data.files) ? data.files : [];
    gasFilesByProjectId.set(scriptId, files);
    return files;
  }

  async function toggleGasProject(projId) {
    selectedGasProjectId = projId;
    if (gasExpandedProjectIds.has(projId)) {
      gasExpandedProjectIds.delete(projId);
      renderTree();
      return;
    }
    gasExpandedProjectIds.add(projId);
    if (!gasFilesByProjectId.has(projId)) {
      setStatus("⏳ GASプロジェクトのファイルを取得中...", null);
      try {
        const files = await fetchGasProjectFiles(projId);
        setStatus(`⚡ ファイル ${files.length}件を取得しました！`, true);
      } catch (err) {
        setStatus(`❌ GAS取得エラー: ${err.message}`, false);
      }
    }
    renderTree();
  }

  async function openGasEditorInTab(proj) {
    const url = `https://script.google.com/d/${encodeURIComponent(proj.id)}/edit`;
    try {
      if (typeof chrome !== "undefined" && chrome.tabs && typeof chrome.tabs.query === "function") {
        const tabs = await chrome.tabs.query({});
        const hit = tabs.find((t) => t.url && t.url.includes(proj.id));
        if (hit && hit.id) {
          await chrome.tabs.update(hit.id, { active: true });
          if (hit.windowId) await chrome.windows.update(hit.windowId, { focused: true }).catch(() => {});
          setStatus(`🔗 開いているGASタブへ移動しました: ${proj.name}`, true);
          return;
        }
        await chrome.tabs.create({ url, active: true });
        setStatus(`🔗 GASエディタを新しいタブで開きました: ${proj.name}`, true);
        return;
      }
    } catch (_) {}
    window.open(url, "_blank", "noopener");
  }

  function sanitizeLocalSegment(seg) {
    return String(seg || "item")
      .replace(/[<>:"\\|?*\x00-\x1f]/g, "_")
      .replace(/^\.+$/, "_")
      .trim() || "item";
  }

  async function writeTextToLocalDir(baseDirHandle, relPath, textContent) {
    const parts = String(relPath || "").split("/").map((p) => p.trim()).filter(Boolean);
    if (parts.length === 0) return;
    let dir = baseDirHandle;
    for (let i = 0; i < parts.length - 1; i++) {
      dir = await dir.getDirectoryHandle(sanitizeLocalSegment(parts[i]), { create: true });
    }
    const fileName = sanitizeLocalSegment(parts[parts.length - 1]);
    const fh = await dir.getFileHandle(fileName, { create: true });
    const writable = await fh.createWritable();
    await writable.write(String(textContent ?? ""));
    await writable.close();
  }

  async function exportActiveTabToLocal() {
    const tab = openTabs.find((t) => t.key === activeTabKey);
    if (!tab || tab.viewKind !== "code") {
      setStatus("⚠️ 保存できるコードファイルが開かれていません。", false);
      return;
    }
    const suggestedName = sanitizeLocalSegment(String(tab.name || "script.gs").split("/").pop());
    const content = String(tab.content ?? "");
    try {
      if (typeof window.showSaveFilePicker === "function") {
        const handle = await window.showSaveFilePicker({ suggestedName });
        const writable = await handle.createWritable();
        await writable.write(content);
        await writable.close();
        setStatus(`💻 ローカルへ保存しました: ${handle.name || suggestedName}`, true);
        return;
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
      // フォールバックへ
    }
    const blob = new Blob([content], { type: "text/plain; charset=UTF-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = suggestedName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(`💻 ダウンロード保存しました: ${suggestedName}`, true);
  }

  async function exportGasFilesToLocalFolder(proj, filesOverride, folderTitle, stripPrefix = "") {
    if (typeof window.showDirectoryPicker !== "function") {
      setStatus("❌ このブラウザはフォルダ保存 (showDirectoryPicker) に未対応です。", false);
      return;
    }
    try {
      let files = filesOverride;
      if (!Array.isArray(files)) {
        setStatus(`⏳ 「${proj.name}」のファイルを取得中...`, null);
        files = gasFilesByProjectId.get(proj.id);
        if (!files || files.length === 0) {
          files = await fetchGasProjectFiles(proj.id);
        }
      }
      if (!files || files.length === 0) {
        setStatus("⚠️ 保存対象のGASファイルがありません。", false);
        return;
      }
      const parentDir = await window.showDirectoryPicker({ mode: "readwrite" });
      const targetFolderName = sanitizeLocalSegment(folderTitle || proj.name || "gas_project");
      const targetDir = await parentDir.getDirectoryHandle(targetFolderName, { create: true });

      setStatus(`⏳ ローカルフォルダ「${targetFolderName}/」へ書き出し中 (${files.length}件)...`, null);
      let savedCount = 0;
      for (const f of files) {
        let rel = gasDisplayFileName(f);
        if (stripPrefix && rel.startsWith(stripPrefix)) {
          rel = rel.slice(stripPrefix.length);
        }
        await writeTextToLocalDir(targetDir, rel, f.source || "");
        savedCount++;
      }
      if (rootDirHandle) {
        refreshLocalTree().catch(() => {});
      }
      setStatus(`💻 フォルダごと保存完了: ${targetFolderName}/ (${savedCount}ファイル)`, true);
    } catch (err) {
      if (err && err.name === "AbortError") return;
      setStatus(`❌ フォルダ保存エラー: ${err.message}`, false);
    }
  }

  async function openGasFileNode(proj, file) {
    const key = `gas:${proj.id}:${file.name}`;
    const existing = openTabs.find((t) => t.key === key);
    if (existing) {
      activateTab(key);
      return;
    }
    const dispName = gasDisplayFileName(file);
    const content = String(file.source || "");
    openTabs.push({
      key,
      sourceType: "gas",
      gasScriptId: proj.id,
      gasProjectName: proj.name,
      gasFileName: file.name,
      gasFileType: file.type || "SERVER_JS",
      path: `${proj.name}/${dispName}`,
      name: dispName,
      viewKind: "code",
      content,
      savedContent: content,
      dirty: false
    });
    activateTab(key);
    setStatus(`⚡ GASファイルを開きました: ${proj.name}/${dispName}`, true);
  }

  async function renameGasFile(proj, file) {
    if (file.name === "appsscript" && String(file.type).toUpperCase() === "JSON") {
      setStatus("⚠️ appsscript.json の名前は変更できません。", false);
      return;
    }
    const currentDisp = gasDisplayFileName(file);
    const nextInput = window.prompt(`⚡ 「${proj.name}」のファイル名を変更:`, currentDisp);
    if (!nextInput || !nextInput.trim()) return;
    const { baseName, type } = gasBaseNameAndType(nextInput);
    if (baseName === file.name && type === file.type) return;

    const files = gasFilesByProjectId.get(proj.id) || [];
    if (files.some((f) => f !== file && f.name === baseName && f.type === type)) {
      setStatus(`⚠️ 同名のファイル「${baseName}」が既に存在します。`, false);
      return;
    }
    const oldKey = `gas:${proj.id}:${file.name}`;
    const updatedFiles = files.map((f) => (f.name === file.name && f.type === file.type ? { ...f, name: baseName, type } : f));
    try {
      setStatus(`⏳ GASファイル名を変更中 (${currentDisp} → ${baseName})...`, null);
      const token = await getDriveAccessToken();
      const resp = await fetch(`${GAS_PROJECTS_API}/${encodeURIComponent(proj.id)}/content`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ files: updatedFiles })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error((data.error && data.error.message) || `GAS保存 HTTP ${resp.status}`);
      gasFilesByProjectId.set(proj.id, Array.isArray(data.files) ? data.files : updatedFiles);

      const newDisp = gasDisplayFileName({ name: baseName, type });
      const newKey = `gas:${proj.id}:${baseName}`;
      const tab = openTabs.find((t) => t.key === oldKey);
      if (tab) {
        tab.key = newKey;
        tab.gasFileName = baseName;
        tab.gasFileType = type;
        tab.name = newDisp;
        tab.path = `${proj.name}/${newDisp}`;
        if (activeTabKey === oldKey) activeTabKey = newKey;
      }
      renderTree();
      renderTabs();
      setStatus(`✏️ GASファイル名を変更しました: ${currentDisp} → ${newDisp}`, true);
    } catch (err) {
      setStatus(`❌ GAS名前変更エラー: ${err.message}`, false);
    }
  }

  async function moveGasFileToFolder(proj, fileName, fileType, targetFolderPath) {
    if (fileName === "appsscript" && String(fileType).toUpperCase() === "JSON") {
      setStatus("⚠️ appsscript.json は移動できません。", false);
      return;
    }
    const files = gasFilesByProjectId.get(proj.id) || [];
    const file = files.find((f) => f.name === fileName && f.type === fileType);
    if (!file) return;
    const leaf = String(file.name || "").split("/").filter(Boolean).pop() || file.name;
    const cleanFolder = normalizeGasPath(targetFolderPath);
    const nextBaseName = cleanFolder ? `${cleanFolder}/${leaf}` : leaf;
    if (nextBaseName === file.name) return;
    if (files.some((f) => f !== file && f.name === nextBaseName && f.type === file.type)) {
      setStatus(`⚠️ 移動先に同名ファイル「${nextBaseName}」が既に存在します。`, false);
      return;
    }
    const oldKey = `gas:${proj.id}:${file.name}`;
    const updatedFiles = files.map((f) => (f === file ? { ...f, name: nextBaseName } : f));
    try {
      setStatus(`⏳ GASファイルを移動中 (${file.name} → ${nextBaseName})...`, null);
      const token = await getDriveAccessToken();
      const resp = await fetch(`${GAS_PROJECTS_API}/${encodeURIComponent(proj.id)}/content`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ files: updatedFiles })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error((data.error && data.error.message) || `GAS移動 HTTP ${resp.status}`);
      gasFilesByProjectId.set(proj.id, Array.isArray(data.files) ? data.files : updatedFiles);
      expandGasParentFolders(proj.id, nextBaseName);

      const newDisp = gasDisplayFileName({ name: nextBaseName, type: file.type });
      const newKey = `gas:${proj.id}:${nextBaseName}`;
      const tab = openTabs.find((t) => t.key === oldKey);
      if (tab) {
        tab.key = newKey;
        tab.gasFileName = nextBaseName;
        tab.name = newDisp;
        tab.path = `${proj.name}/${newDisp}`;
        if (activeTabKey === oldKey) activeTabKey = newKey;
      }
      renderTree();
      renderTabs();
      setStatus(`📦 GASファイルを移動しました: ${newDisp}`, true);
    } catch (err) {
      setStatus(`❌ GAS移動エラー: ${err.message}`, false);
    }
  }

  async function renameGasVirtualFolder(proj, oldFolderPath) {
    const cleanOld = normalizeGasPath(oldFolderPath);
    if (!cleanOld) return;
    const nextInput = window.prompt(`⚡ 「${proj.name}」のフォルダ名を変更:`, cleanOld);
    if (nextInput === null) return;
    const cleanNew = normalizeGasPath(nextInput);
    if (!cleanNew || cleanNew === cleanOld) return;

    const files = gasFilesByProjectId.get(proj.id) || [];
    const prefix = `${cleanOld}/`;
    const targets = files.filter((f) => String(f.name || "").startsWith(prefix));
    if (targets.length === 0) return;

    const renameMap = new Map();
    for (const f of targets) {
      const nextName = `${cleanNew}/${f.name.slice(prefix.length)}`;
      if (files.some((other) => !targets.includes(other) && other.name === nextName && other.type === f.type)) {
        setStatus(`⚠️ 変更先に同名ファイル「${nextName}」が既に存在するため中止しました。`, false);
        return;
      }
      renameMap.set(f, nextName);
    }

    const updatedFiles = files.map((f) => (renameMap.has(f) ? { ...f, name: renameMap.get(f) } : f));
    try {
      setStatus(`⏳ GASフォルダ名を一括変更中 (${cleanOld} → ${cleanNew})...`, null);
      const token = await getDriveAccessToken();
      const resp = await fetch(`${GAS_PROJECTS_API}/${encodeURIComponent(proj.id)}/content`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ files: updatedFiles })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error((data.error && data.error.message) || `GAS更新 HTTP ${resp.status}`);
      gasFilesByProjectId.set(proj.id, Array.isArray(data.files) ? data.files : updatedFiles);

      for (const [f, nextName] of renameMap.entries()) {
        const oldKey = `gas:${proj.id}:${f.name}`;
        const newKey = `gas:${proj.id}:${nextName}`;
        const newDisp = gasDisplayFileName({ name: nextName, type: f.type });
        const tab = openTabs.find((t) => t.key === oldKey);
        if (tab) {
          tab.key = newKey;
          tab.gasFileName = nextName;
          tab.name = newDisp;
          tab.path = `${proj.name}/${newDisp}`;
          if (activeTabKey === oldKey) activeTabKey = newKey;
        }
      }
      gasExpandedFolderPaths.delete(`${proj.id}:${cleanOld}`);
      expandGasParentFolders(proj.id, `${cleanNew}/dummy`);
      gasExpandedFolderPaths.add(`${proj.id}:${cleanNew}`);
      if (selectedGasFolderPath === `${proj.id}:${cleanOld}`) {
        selectedGasFolderPath = `${proj.id}:${cleanNew}`;
      }
      renderTree();
      renderTabs();
      setStatus(`✏️ GASフォルダ名を変更しました: ${cleanOld} → ${cleanNew} (${targets.length}件)`, true);
    } catch (err) {
      setStatus(`❌ GASフォルダ名変更エラー: ${err.message}`, false);
    }
  }

  // ==================== Google Drive ツリー読込 ====================
  async function fetchDriveChildren(folderId) {
    const token = await getDriveAccessToken();
    const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
    const url = `${DRIVE_FILES_API}?q=${q}&fields=files(id,name,mimeType,modifiedTime,size,parents,webViewLink)&orderBy=folder,name&pageSize=200`;
    const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error((data.error && data.error.message) || `Drive API HTTP ${resp.status}`);
    }
    const files = Array.isArray(data.files) ? data.files : [];
    files.sort((a, b) => {
      const aDir = a.mimeType === MIME_FOLDER ? 0 : 1;
      const bDir = b.mimeType === MIME_FOLDER ? 0 : 1;
      if (aDir !== bDir) return aDir - bDir;
      return String(a.name || "").localeCompare(String(b.name || ""), "ja");
    });
    return files;
  }

  async function connectDriveRoot() {
    setStatus("⏳ Google Drive に接続中...", null);
    try {
      driveSearchNodes = null;
      const token = await getDriveAccessToken();
      // root ID 取得
      try {
        const rResp = await fetch(`${DRIVE_FILES_API}/root?fields=id,name`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (rResp.ok) {
          const rData = await rResp.json();
          if (rData.id) driveRootId = rData.id;
        }
      } catch (_) {}

      const files = await fetchDriveChildren("root");
      driveNodesById.clear();
      driveRootChildIds = [];
      driveExpandedIds = new Set();
      driveCurrentFolderId = driveRootId || "root";
      driveCurrentFolderName = "マイドライブ";
      selectedDriveFolderId = driveCurrentFolderId;

      files.forEach((f) => {
        driveNodesById.set(f.id, { ...f, depth: 0, childrenLoaded: false, childIds: [] });
        driveRootChildIds.push(f.id);
      });

      const rootNameEl = document.getElementById("localIdeRootName");
      if (rootNameEl && ideSource === "drive") rootNameEl.textContent = `☁️ マイドライブ`;
      renderTree();
      updateSyncLabels();
      setStatus(`☁️ Google Drive 接続完了（直下 ${files.length}件）`, true);
    } catch (err) {
      setStatus(`❌ Drive接続エラー: ${err.message}`, false);
      if (ideSource === "drive") renderTree();
    }
  }

  async function toggleDriveFolder(nodeId) {
    const node = driveNodesById.get(nodeId);
    if (!node) return;
    selectedDriveFolderId = node.id;
    driveCurrentFolderId = node.id;
    driveCurrentFolderName = node.name;
    updateSyncLabels();

    if (driveExpandedIds.has(nodeId)) {
      driveExpandedIds.delete(nodeId);
      renderTree();
      return;
    }
    driveExpandedIds.add(nodeId);
    if (!node.childrenLoaded) {
      setStatus(`⏳ 「${node.name}」の中身を取得中...`, null);
      try {
        const children = await fetchDriveChildren(nodeId);
        node.childIds = [];
        children.forEach((c) => {
          driveNodesById.set(c.id, { ...c, depth: node.depth + 1, childrenLoaded: false, childIds: [] });
          node.childIds.push(c.id);
        });
        node.childrenLoaded = true;
        setStatus(`☁️ 「${node.name}」(${children.length}件)`, true);
      } catch (err) {
        setStatus(`❌ Driveフォルダ読込エラー: ${err.message}`, false);
      }
    }
    renderTree();
  }

  function buildVisibleDriveList() {
    if (Array.isArray(driveSearchNodes)) {
      return driveSearchNodes.map((n) => ({ ...n, depth: 0 }));
    }
    const list = [];
    function walk(ids, depth) {
      ids.forEach((id) => {
        const node = driveNodesById.get(id);
        if (!node) return;
        list.push({ ...node, depth });
        if (node.mimeType === MIME_FOLDER && driveExpandedIds.has(id) && Array.isArray(node.childIds)) {
          walk(node.childIds, depth + 1);
        }
      });
    }
    walk(driveRootChildIds, 0);
    return list;
  }

  function getDriveNodeUrl(node) {
    if (!node) return "";
    if (node.webViewLink) return node.webViewLink;
    const id = encodeURIComponent(node.id || "");
    if (!id) return "";
    if (node.mimeType === MIME_FOLDER) return `https://drive.google.com/drive/folders/${id}`;
    if (node.mimeType === MIME_SHEET) return `https://docs.google.com/spreadsheets/d/${id}/edit`;
    if (node.mimeType === MIME_DOC) return `https://docs.google.com/document/d/${id}/edit`;
    if (node.mimeType === MIME_SLIDE) return `https://docs.google.com/presentation/d/${id}/edit`;
    if (node.mimeType === MIME_GAS) return `https://script.google.com/d/${id}/edit`;
    return `https://drive.google.com/file/d/${id}/view`;
  }

  async function openDriveLinkInTab(node) {
    const url = getDriveNodeUrl(node);
    if (!url) {
      setStatus("⚠️ 開けるURLが見つかりませんでした。", false);
      return;
    }
    const id = String(node.id || "");
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.query) {
      const allTabs = await chrome.tabs.query({ windowType: "normal" });
      const existing = allTabs.find((t) => {
        if (!t.url) return false;
        if (t.url === url || t.url.startsWith(url)) return true;
        return id && t.url.includes(id);
      });
      if (existing) {
        await chrome.tabs.update(existing.id, { active: true });
        if (existing.windowId && chrome.windows && chrome.windows.update) {
          await chrome.windows.update(existing.windowId, { focused: true });
        }
        setStatus(`🔗 開いていたタブへ移動したよ: ${node.name}`, true);
        return;
      }
      await chrome.tabs.create({ url });
      setStatus(`🚀 新しいタブで開いたよ: ${node.name}`, true);
      return;
    }
    window.open(url, "_blank", "noopener");
  }

  // ==================== ツリー描画 (ローカル / Drive 両対応) ====================
  function renderTree() {
    const listEl = document.getElementById("localIdeTreeList");
    if (!listEl) return;

    const filterInput = document.getElementById("localIdeFilterInput");
    const filter = (filterInput ? filterInput.value : "").trim().toLowerCase();

    if (ideSource === "github") {
      if (window.myhomeGithubPad) {
        window.myhomeGithubPad.renderTree(listEl, filter, {
          getActiveTabKey: () => activeTabKey,
          getFileIcon,
          isRpaCandidateFilename,
          renderTree,
          runActiveTabAsRpa
        });
      }
      return;
    }

    if (ideSource === "local") {
      if (!rootDirHandle) {
        listEl.innerHTML = `<div style="padding:10px; font-size:11px; color:#64748b;">上の「📂 フォルダを開く」を押してPCの作業フォルダを選んでね！<br><br>☁️ Google Drive を見たいときは上の「☁️ Drive」に切り替えてね。</div>`;
        return;
      }
      const rows = filter ? localTreeNodes.filter((n) => n.name.toLowerCase().includes(filter)) : localTreeNodes;
      if (rows.length === 0) {
        listEl.innerHTML = `<div style="padding:8px; font-size:11px; color:#64748b;">該当ファイルなし（PCからここへD&amp;Dでアップロードできるよ）</div>`;
        return;
      }
      listEl.innerHTML = "";
      rows.forEach((node) => {
        const isExpanded = node.kind === "dir" && localExpandedPaths.has(node.path);
        const tabKey = `local:${node.path}`;
        const row = document.createElement("div");
        row.className = `local-ide-tree-row${tabKey === activeTabKey ? " active" : ""}${node.kind === "dir" && node.path === selectedLocalDirPath ? " dir-selected" : ""}`;
        row.style.paddingLeft = `${6 + node.depth * 14}px`;
        row.title = node.path;
        row.draggable = true;

        const arrow = node.kind === "dir" ? (isExpanded ? "▾" : "▸") : " ";
        const icon = getFileIcon(node.name, node.kind, isExpanded);
        const isRpaRow = node.kind === "file" && isRpaCandidateFilename(node.name);
        const rpaRowBtn = isRpaRow ? `<button type="button" class="local-ide-row-btn" data-act="run-rpa" title="🎬 このRPAマクロを今のタブで実行">▶️</button>` : "";
        row.innerHTML = `<span class="local-ide-arrow">${arrow}</span><span>${icon}</span><span class="local-ide-name">${escapeHtml(node.name)}</span><span class="local-ide-row-actions">${rpaRowBtn}<button type="button" class="local-ide-row-btn" data-act="rename" title="✏️ 名前変更">✏️</button><button type="button" class="local-ide-row-btn" data-act="move" title="📦 別のフォルダへ移動">📦</button></span>`;

        row.querySelector('[data-act="run-rpa"]')?.addEventListener("click", async (ev) => {
          ev.stopPropagation();
          try {
            await openLocalFileNode(node);
            await runActiveTabAsRpa();
          } catch (err) {
            setStatus(`❌ RPA実行エラー: ${err.message}`, false);
          }
        });
        row.querySelector('[data-act="rename"]')?.addEventListener("click", (ev) => {
          ev.stopPropagation();
          openRenameActionBar({ source: "local", kind: node.kind, path: node.path, parentPath: node.parentPath || "", name: node.name, handle: node.handle });
        });
        row.querySelector('[data-act="move"]')?.addEventListener("click", (ev) => {
          ev.stopPropagation();
          openMoveActionBar({ source: "local", kind: node.kind, path: node.path, parentPath: node.parentPath || "", name: node.name, handle: node.handle });
        });

        row.addEventListener("dragstart", (ev) => {
          dragPayload = { source: "local", kind: node.kind, path: node.path, parentPath: node.parentPath || "", name: node.name, handle: node.handle };
          row.classList.add("ide-dragging");
          try {
            ev.dataTransfer.effectAllowed = "move";
            ev.dataTransfer.setData("text/plain", node.path);
          } catch (_) {}
        });
        row.addEventListener("dragend", () => {
          dragPayload = null;
          row.classList.remove("ide-dragging");
          clearDropHighlights();
        });

        row.addEventListener("dragover", (ev) => {
          const hasFiles = hasDroppedFiles(ev);
          const canInternalMove = dragPayload && dragPayload.source === "local" && dragPayload.path !== node.path;
          if (!hasFiles && !canInternalMove) return;
          ev.preventDefault();
          ev.stopPropagation();
          if (node.kind === "dir") {
            row.classList.add("ide-drop-target");
          } else {
            listEl.classList.add("ide-drop-active");
          }
        });
        row.addEventListener("dragleave", () => {
          row.classList.remove("ide-drop-target");
        });
        row.addEventListener("drop", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          clearDropHighlights();
          const targetDirPath = node.kind === "dir" ? node.path : (node.parentPath || "");
          if (hasDroppedFiles(ev)) {
            handleExternalDropToLocal(ev, targetDirPath).catch((err) => setStatus(`❌ アップロードエラー: ${err.message}`, false));
            return;
          }
          if (dragPayload && dragPayload.source === "local") {
            const payload = dragPayload;
            dragPayload = null;
            if (node.kind === "dir") {
              moveLocalNode(payload, node.path).catch((err) => setStatus(`❌ 移動エラー: ${err.message}`, false));
            } else if (payload.parentPath !== targetDirPath) {
              moveLocalNode(payload, targetDirPath).catch((err) => setStatus(`❌ 移動エラー: ${err.message}`, false));
            }
          }
        });

        row.addEventListener("click", () => {
          if (node.kind === "dir") {
            selectedLocalDirPath = node.path;
            if (localExpandedPaths.has(node.path)) localExpandedPaths.delete(node.path);
            else localExpandedPaths.add(node.path);
            refreshLocalTree().catch(() => {});
          } else {
            openLocalFileNode(node).catch((err) => setStatus(`❌ 読込エラー: ${err.message}`, false));
          }
        });
        listEl.appendChild(row);
      });
      return;
    }

    if (ideSource === "gas") {
      if (gasProjects.length === 0) {
        listEl.innerHTML = `<div style="padding:10px; font-size:11px; color:#64748b;">⚡ GASプロジェクトがありません。<br>上の「⚡ GAS読込」を押すか、⚙️設定タブで OAuth 認証を確認してね。</div>`;
        return;
      }
      listEl.innerHTML = "";
      let shownCount = 0;
      gasProjects.forEach((proj) => {
        const files = gasFilesByProjectId.get(proj.id) || [];
        const projMatches = !filter || String(proj.name || "").toLowerCase().includes(filter);
        const matchingFiles = filter
          ? files.filter((f) => gasDisplayFileName(f).toLowerCase().includes(filter))
          : files;
        if (filter && !projMatches && matchingFiles.length === 0) return;

        shownCount++;
        const isExpanded = gasExpandedProjectIds.has(proj.id) || (Boolean(filter) && matchingFiles.length > 0);
        const pRow = document.createElement("div");
        pRow.className = `local-ide-tree-row${proj.id === selectedGasProjectId ? " dir-selected" : ""}`;
        pRow.style.paddingLeft = "6px";
        pRow.title = `${proj.name} (${proj.id})`;
        const arrow = isExpanded ? "▾" : "▸";
        const dt = proj.modifiedTime ? proj.modifiedTime.slice(0, 10) : "";
        const ghBind = gasGhBindings[proj.id];
        const ghBadge = ghBind && ghBind.repo ? ` <small style="color:#0f766e;font-weight:600;" title="GitHub連携: ${escapeHtml(ghBind.repo)} (${escapeHtml(ghBind.branch || "main")})">🐙</small>` : "";
        pRow.innerHTML = `<span class="local-ide-arrow">${arrow}</span><span>⚡📁</span><span class="local-ide-name">${escapeHtml(proj.name)}${ghBadge}${dt ? ` <small style="color:#64748b;font-weight:400;">(${dt})</small>` : ""}</span><span class="local-ide-row-actions"><button type="button" class="local-ide-row-btn" data-act="gas-gh-sync" title="🐙 GitHubリポジトリ設定＆同期">🐙</button><button type="button" class="local-ide-row-btn" data-act="add-gas-file" title="➕ このGASプロジェクトにファイルを追加">➕</button><button type="button" class="local-ide-row-btn" data-act="export-gas-proj" title="💻 プロジェクトごとローカルフォルダへ保存">💻</button><button type="button" class="local-ide-row-btn" data-act="reload-gas" title="🔄 このGASプロジェクトを再読込">🔄</button><button type="button" class="local-ide-open-link-btn" data-act="open-gas-link" title="🔗 Apps Script エディタをタブで開く">🔗</button></span>`;

        pRow.querySelector('[data-act="gas-gh-sync"]')?.addEventListener("click", (ev) => {
          ev.stopPropagation();
          selectedGasProjectId = proj.id;
          renderTree();
          openGasGhSyncPanelForProject(proj.id, true);
        });
        pRow.querySelector('[data-act="add-gas-file"]')?.addEventListener("click", (ev) => {
          ev.stopPropagation();
          selectedGasProjectId = proj.id;
          selectedGasFolderPath = "";
          createNewFile().catch(() => {});
        });
        pRow.querySelector('[data-act="export-gas-proj"]')?.addEventListener("click", (ev) => {
          ev.stopPropagation();
          exportGasFilesToLocalFolder(proj, null, proj.name).catch(() => {});
        });
        pRow.querySelector('[data-act="reload-gas"]')?.addEventListener("click", (ev) => {
          ev.stopPropagation();
          selectedGasProjectId = proj.id;
          gasExpandedProjectIds.add(proj.id);
          fetchGasProjectFiles(proj.id)
            .then((f) => {
              renderTree();
              setStatus(`🔄 「${proj.name}」を再読込しました（${f.length}ファイル）`, true);
            })
            .catch((err) => setStatus(`❌ GAS再読込エラー: ${err.message}`, false));
        });
        pRow.querySelector('[data-act="open-gas-link"]')?.addEventListener("click", (ev) => {
          ev.stopPropagation();
          openGasEditorInTab(proj).catch((err) => setStatus(`❌ GASリンク起動エラー: ${err.message}`, false));
        });
        pRow.addEventListener("dragover", (ev) => {
          const hasFiles = hasDroppedFiles(ev);
          const canMove = dragPayload && dragPayload.source === "gas" && dragPayload.projId === proj.id;
          if (!hasFiles && !canMove) return;
          ev.preventDefault();
          ev.stopPropagation();
          pRow.classList.add("ide-drop-target");
        });
        pRow.addEventListener("dragleave", () => pRow.classList.remove("ide-drop-target"));
        pRow.addEventListener("drop", (ev) => {
          if (hasDroppedFiles(ev)) {
            ev.preventDefault();
            ev.stopPropagation();
            clearDropHighlights();
            handleExternalDropToGas(ev, proj, "").catch((err) => setStatus(`❌ GASアップロードエラー: ${err.message}`, false));
            return;
          }
          if (dragPayload && dragPayload.source === "gas" && dragPayload.projId === proj.id) {
            ev.preventDefault();
            ev.stopPropagation();
            clearDropHighlights();
            const payload = dragPayload;
            dragPayload = null;
            moveGasFileToFolder(proj, payload.fileName, payload.fileType, "").catch(() => {});
          }
        });
        pRow.addEventListener("click", () => {
          selectedGasFolderPath = "";
          toggleGasProject(proj.id).catch(() => {});
        });
        listEl.appendChild(pRow);

        if (isExpanded) {
          const treeNodes = buildGasVirtualTree(files, projMatches ? "" : filter);
          const renderGasNodes = (nodes, depth) => {
            nodes.forEach((node) => {
              if (node.kind === "dir") {
                const folderStateKey = `${proj.id}:${node.path}`;
                const dirExpanded = Boolean(filter && !projMatches) || gasExpandedFolderPaths.has(folderStateKey);
                const dRow = document.createElement("div");
                dRow.className = `local-ide-tree-row${selectedGasFolderPath === folderStateKey ? " dir-selected" : ""}`;
                dRow.style.paddingLeft = `${20 + depth * 14}px`;
                dRow.title = `${proj.name}/${node.path}/`;
                const dArrow = dirExpanded ? "▾" : "▸";
                const dIcon = dirExpanded ? "📂" : "📁";
                dRow.innerHTML = `<span class="local-ide-arrow">${dArrow}</span><span>${dIcon}</span><span class="local-ide-name">${escapeHtml(node.name)}</span><span class="local-ide-row-actions"><button type="button" class="local-ide-row-btn" data-act="add-gas-dir-file" title="➕ このフォルダ配下にファイルを追加">➕</button><button type="button" class="local-ide-row-btn" data-act="export-gas-dir" title="💻 このフォルダごとローカルへ保存">💻</button><button type="button" class="local-ide-row-btn" data-act="rename-gas-dir" title="✏️ フォルダ名一括変更">✏️</button></span>`;
                dRow.querySelector('[data-act="add-gas-dir-file"]')?.addEventListener("click", (ev) => {
                  ev.stopPropagation();
                  selectedGasProjectId = proj.id;
                  selectedGasFolderPath = folderStateKey;
                  createNewFile().catch(() => {});
                });
                dRow.querySelector('[data-act="export-gas-dir"]')?.addEventListener("click", (ev) => {
                  ev.stopPropagation();
                  const prefix = `${node.path}/`;
                  const subFiles = (gasFilesByProjectId.get(proj.id) || []).filter((f) => String(f.name || "").startsWith(prefix));
                  exportGasFilesToLocalFolder(proj, subFiles, node.name, prefix).catch(() => {});
                });
                dRow.querySelector('[data-act="rename-gas-dir"]')?.addEventListener("click", (ev) => {
                  ev.stopPropagation();
                  renameGasVirtualFolder(proj, node.path).catch(() => {});
                });
                dRow.addEventListener("dragover", (ev) => {
                  const hasFiles = hasDroppedFiles(ev);
                  const canMove = dragPayload && dragPayload.source === "gas" && dragPayload.projId === proj.id;
                  if (!hasFiles && !canMove) return;
                  ev.preventDefault();
                  ev.stopPropagation();
                  dRow.classList.add("ide-drop-target");
                });
                dRow.addEventListener("dragleave", () => dRow.classList.remove("ide-drop-target"));
                dRow.addEventListener("drop", (ev) => {
                  if (hasDroppedFiles(ev)) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    clearDropHighlights();
                    handleExternalDropToGas(ev, proj, node.path).catch((err) => setStatus(`❌ GASアップロードエラー: ${err.message}`, false));
                    return;
                  }
                  if (dragPayload && dragPayload.source === "gas" && dragPayload.projId === proj.id) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    clearDropHighlights();
                    const payload = dragPayload;
                    dragPayload = null;
                    moveGasFileToFolder(proj, payload.fileName, payload.fileType, node.path).catch(() => {});
                  }
                });
                dRow.addEventListener("click", () => {
                  selectedGasProjectId = proj.id;
                  selectedGasFolderPath = folderStateKey;
                  if (gasExpandedFolderPaths.has(folderStateKey)) {
                    gasExpandedFolderPaths.delete(folderStateKey);
                  } else {
                    gasExpandedFolderPaths.add(folderStateKey);
                  }
                  renderTree();
                });
                listEl.appendChild(dRow);
                if (dirExpanded) {
                  renderGasNodes(node.children, depth + 1);
                }
                return;
              }

              const f = node.file;
              const dispName = gasDisplayFileName(f);
              const tabKey = `gas:${proj.id}:${f.name}`;
              const fRow = document.createElement("div");
              fRow.className = `local-ide-tree-row${tabKey === activeTabKey ? " active" : ""}`;
              fRow.style.paddingLeft = `${20 + depth * 14}px`;
              fRow.title = `${proj.name}/${dispName} (${f.type})`;
              const icon = getGasFileIcon(f);
              const canRename = !(f.name === "appsscript" && String(f.type).toUpperCase() === "JSON");
              const isGasRpa = canRename && (isRpaCandidateFilename(dispName) || isRpaContentLike(f.source));
              const isGasScript = String(f.type || "").toUpperCase() === "SERVER_JS";
              const gasRunBtn = isGasRpa
                ? '<button type="button" class="local-ide-row-btn" data-act="run-gas-rpa" title="🎬 このGASファイル内のRPAフローを今のタブで実行">▶️</button>'
                : (isGasScript ? '<button type="button" class="local-ide-row-btn" data-act="run-gas-fn" title="⚡ このGASファイルの関数ランナーを開く">▶️</button>' : "");
              fRow.draggable = canRename;
              fRow.innerHTML = `<span class="local-ide-arrow"> </span><span>${icon}</span><span class="local-ide-name">${escapeHtml(node.name)}</span>${(canRename || gasRunBtn) ? `<span class="local-ide-row-actions">${gasRunBtn}${canRename ? '<button type="button" class="local-ide-row-btn" data-act="rename-gas" title="✏️ ファイル名変更（/で階層変更可）">✏️</button>' : ""}</span>` : ""}`;
              if (canRename) {
                fRow.addEventListener("dragstart", (ev) => {
                  dragPayload = { source: "gas", projId: proj.id, fileName: f.name, fileType: f.type };
                  fRow.classList.add("ide-dragging");
                  try {
                    ev.dataTransfer.effectAllowed = "move";
                    ev.dataTransfer.setData("text/plain", f.name);
                  } catch (_) {}
                });
                fRow.addEventListener("dragend", () => {
                  dragPayload = null;
                  fRow.classList.remove("ide-dragging");
                  clearDropHighlights();
                });
              }
              fRow.querySelector('[data-act="run-gas-rpa"]')?.addEventListener("click", async (ev) => {
                ev.stopPropagation();
                try {
                  selectedGasProjectId = proj.id;
                  await openGasFileNode(proj, f);
                  await runActiveTabAsRpa();
                } catch (err) {
                  setStatus(`❌ GAS RPA実行エラー: ${err.message}`, false);
                }
              });
              fRow.querySelector('[data-act="run-gas-fn"]')?.addEventListener("click", async (ev) => {
                ev.stopPropagation();
                try {
                  selectedGasProjectId = proj.id;
                  await openGasFileNode(proj, f);
                  if (typeof openGasRunner === "function") {
                    openGasRunner();
                  } else {
                    setStatus(`⚡ 「${dispName}」を開いたよ！`, true);
                  }
                } catch (err) {
                  setStatus(`❌ GAS起動エラー: ${err.message}`, false);
                }
              });
              fRow.querySelector('[data-act="rename-gas"]')?.addEventListener("click", (ev) => {
                ev.stopPropagation();
                renameGasFile(proj, f).catch(() => {});
              });
              fRow.addEventListener("click", () => {
                selectedGasProjectId = proj.id;
                openGasFileNode(proj, f).catch((err) => setStatus(`❌ GAS読込エラー: ${err.message}`, false));
              });
              listEl.appendChild(fRow);
            });
          };
          renderGasNodes(treeNodes, 0);
        }
      });
      if (shownCount === 0) {
        listEl.innerHTML = `<div style="padding:8px; font-size:11px; color:#64748b;">該当するGASプロジェクトがありません</div>`;
      }
      return;
    }

    // Google Drive ツリー描画
    const dRowsAll = buildVisibleDriveList();
    if (dRowsAll.length === 0) {
      listEl.innerHTML = `<div style="padding:10px; font-size:11px; color:#64748b;">☁️ Drive のファイルがありません。<br>上の「☁️ Drive読込」を押すか、⚙️設定タブで OAuth 認証を設定してね。</div>`;
      return;
    }
    const dRows = filter ? dRowsAll.filter((n) => String(n.name || "").toLowerCase().includes(filter)) : dRowsAll;
    listEl.innerHTML = "";
    dRows.forEach((node) => {
      const isDir = node.mimeType === MIME_FOLDER;
      const isExpanded = isDir && driveExpandedIds.has(node.id);
      const tabKey = `drive:${node.id}`;
      const row = document.createElement("div");
      row.className = `local-ide-tree-row${tabKey === activeTabKey ? " active" : ""}${isDir && node.id === selectedDriveFolderId ? " dir-selected" : ""}`;
      row.style.paddingLeft = `${6 + (node.depth || 0) * 14}px`;
      row.title = `${node.name} (${node.mimeType})`;
      row.draggable = true;

      const arrow = isDir ? (isExpanded ? "▾" : "▸") : " ";
      const icon = getFileIcon(node.name, isDir ? "dir" : "file", isExpanded, node.mimeType);
      const isDriveRpaRow = !isDir && isRpaCandidateFilename(node.name);
      const driveRpaBtn = isDriveRpaRow ? `<button type="button" class="local-ide-row-btn" data-act="run-rpa" title="🎬 このRPAマクロを今のタブで実行">▶️</button>` : "";
      row.innerHTML = `<span class="local-ide-arrow">${arrow}</span><span>${icon}</span><span class="local-ide-name">${escapeHtml(node.name)}</span><span class="local-ide-row-actions">${driveRpaBtn}<button type="button" class="local-ide-open-link-btn" title="🔗 Chromeタブで開く（開いていれば移動）">🔗</button><button type="button" class="local-ide-row-btn" data-act="rename" title="✏️ 名前変更">✏️</button><button type="button" class="local-ide-row-btn" data-act="move" title="📦 別のフォルダへ移動">📦</button></span>`;

      row.querySelector('[data-act="run-rpa"]')?.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        try {
          await openDriveFileNode(node);
          await runActiveTabAsRpa();
        } catch (err) {
          setStatus(`❌ Drive RPA実行エラー: ${err.message}`, false);
        }
      });
      const openLinkBtn = row.querySelector(".local-ide-open-link-btn");
      if (openLinkBtn) {
        openLinkBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          openDriveLinkInTab(node).catch((err) => setStatus(`❌ リンク起動エラー: ${err.message}`, false));
        });
      }
      row.querySelector('[data-act="rename"]')?.addEventListener("click", (ev) => {
        ev.stopPropagation();
        openRenameActionBar({ source: "drive", kind: isDir ? "dir" : "file", id: node.id, name: node.name, parents: node.parents || [], mimeType: node.mimeType });
      });
      row.querySelector('[data-act="move"]')?.addEventListener("click", (ev) => {
        ev.stopPropagation();
        openMoveActionBar({ source: "drive", kind: isDir ? "dir" : "file", id: node.id, name: node.name, parents: node.parents || [], mimeType: node.mimeType });
      });

      row.addEventListener("dragstart", (ev) => {
        dragPayload = { source: "drive", kind: isDir ? "dir" : "file", id: node.id, name: node.name, parents: node.parents || [], mimeType: node.mimeType };
        row.classList.add("ide-dragging");
        try {
          ev.dataTransfer.effectAllowed = "move";
          ev.dataTransfer.setData("text/plain", node.id);
        } catch (_) {}
      });
      row.addEventListener("dragend", () => {
        dragPayload = null;
        row.classList.remove("ide-dragging");
        clearDropHighlights();
      });

      row.addEventListener("dragover", (ev) => {
        const hasFiles = hasDroppedFiles(ev);
        const canInternalMove = dragPayload && dragPayload.source === "drive" && dragPayload.id !== node.id;
        if (!hasFiles && !canInternalMove) return;
        ev.preventDefault();
        ev.stopPropagation();
        if (isDir) {
          row.classList.add("ide-drop-target");
        } else {
          listEl.classList.add("ide-drop-active");
        }
      });
      row.addEventListener("dragleave", () => {
        row.classList.remove("ide-drop-target");
      });
      row.addEventListener("drop", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        clearDropHighlights();
        const fallbackParent = (node.parents && node.parents[0]) || driveCurrentFolderId || driveRootId || "root";
        const targetFolderId = isDir ? node.id : fallbackParent;
        if (hasDroppedFiles(ev)) {
          handleExternalDropToDrive(ev, targetFolderId).catch((err) => setStatus(`❌ Driveアップロードエラー: ${err.message}`, false));
          return;
        }
        if (dragPayload && dragPayload.source === "drive") {
          const payload = dragPayload;
          dragPayload = null;
          if (isDir || ((payload.parents && payload.parents[0]) !== targetFolderId)) {
            moveDriveNode(payload, targetFolderId).catch((err) => setStatus(`❌ Drive移動エラー: ${err.message}`, false));
          }
        }
      });

      row.addEventListener("click", () => {
        if (isDir) {
          toggleDriveFolder(node.id).catch(() => {});
        } else {
          openDriveFileNode(node).catch((err) => setStatus(`❌ Drive読込エラー: ${err.message}`, false));
        }
      });
      listEl.appendChild(row);
    });
  }

  // ==================== ローカルファイルを開く ====================
  async function openLocalFileNode(node) {
    const key = `local:${node.path}`;
    const existing = openTabs.find((t) => t.key === key);
    if (existing) {
      activateTab(key);
      return;
    }
    const file = await node.handle.getFile();
    const ext = getExt(node.name);
    if (IMAGE_EXTS.has(ext)) {
      const imageUrl = URL.createObjectURL(file);
      openTabs.push({
        key,
        sourceType: "local",
        path: node.path,
        name: node.name,
        handle: node.handle,
        content: "",
        savedContent: "",
        dirty: false,
        viewKind: "image",
        imageUrl
      });
      activateTab(key);
      return;
    }
    if (ext === "pdf") {
      const pdfUrl = URL.createObjectURL(file);
      openTabs.push({
        key,
        sourceType: "local",
        path: node.path,
        name: node.name,
        handle: node.handle,
        content: "",
        savedContent: "",
        dirty: false,
        viewKind: "pdf",
        pdfUrl
      });
      activateTab(key);
      return;
    }
    if (BINARY_EXTS.has(ext) || file.size > 3 * 1024 * 1024) {
      setStatus(`⚠️ バイナリまたは大きすぎるファイル (${(file.size / 1024).toFixed(1)} KB) のため開けません: ${node.name}`, false);
      return;
    }
    const text = await file.text();
    openTabs.push({
      key,
      sourceType: "local",
      path: node.path,
      name: node.name,
      handle: node.handle,
      content: text,
      savedContent: text,
      dirty: false,
      viewKind: "code"
    });
    activateTab(key);
    setStatus(`💻 開きました: ${node.path}`, true);
  }

  // ==================== Google Drive ファイルを開く (別タブ不要でIDE内表示) ====================
  async function fetchDriveExportText(fileId, mimeType, token) {
    const url = `${DRIVE_FILES_API}/${encodeURIComponent(fileId)}/export?mimeType=${encodeURIComponent(mimeType)}`;
    const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!resp.ok) {
      const txt = await resp.text().catch(() => "");
      throw new Error(`Export HTTP ${resp.status}: ${txt.slice(0, 120)}`);
    }
    return await resp.text();
  }

  async function fetchSlidesStructure(fileId, token) {
    try {
      const resp = await fetch(`${SLIDES_API}/${encodeURIComponent(fileId)}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!resp.ok) return null;
      const data = await resp.json();
      const slides = Array.isArray(data.slides) ? data.slides : [];
      return slides.map((s, idx) => {
        const texts = [];
        (s.pageElements || []).forEach((el) => {
          const te = el && el.shape && el.shape.text && el.shape.text.textElements;
          if (Array.isArray(te)) {
            te.forEach((t) => {
              if (t.textRun && t.textRun.content) texts.push(t.textRun.content);
            });
          }
        });
        return {
          index: idx + 1,
          title: texts[0] ? texts[0].trim().split("\n")[0] : `スライド ${idx + 1}`,
          body: texts.join("").trim()
        };
      });
    } catch (_) {
      return null;
    }
  }

  async function openDriveFileNode(node) {
    const key = `drive:${node.id}`;
    const existing = openTabs.find((t) => t.key === key);
    if (existing) {
      activateTab(key);
      return;
    }

    const token = await getDriveAccessToken();
    const mime = node.mimeType || "";
    const ext = getExt(node.name);
    setStatus(`⏳ Drive から「${node.name}」を読込中...`, null);

    // 1. Google ドキュメント
    if (mime === MIME_DOC) {
      let text = "";
      try {
        text = await fetchDriveExportText(node.id, "text/markdown", token);
      } catch (_) {
        text = await fetchDriveExportText(node.id, "text/plain", token).catch(() => "");
      }
      openTabs.push({
        key,
        sourceType: "drive",
        driveId: node.id,
        mimeType: mime,
        modifiedTime: node.modifiedTime,
        path: `☁️/${node.name}`,
        name: node.name,
        content: text,
        savedContent: text,
        dirty: false,
        viewKind: "gdoc",
        docSubMode: "preview",
        webViewLink: node.webViewLink || `https://docs.google.com/document/d/${node.id}/edit`
      });
      activateTab(key);
      setStatus(`📘 Docs をIDE内で開きました: ${node.name}`, true);
      return;
    }

    // 2. Google スライド
    if (mime === MIME_SLIDE) {
      const [slidesData, plainText] = await Promise.all([
        fetchSlidesStructure(node.id, token),
        fetchDriveExportText(node.id, "text/plain", token).catch(() => "")
      ]);
      const combinedText = slidesData && slidesData.length > 0
        ? slidesData.map((s) => `## スライド ${s.index}: ${s.title}\n${s.body}`).join("\n\n---\n\n")
        : plainText;

      openTabs.push({
        key,
        sourceType: "drive",
        driveId: node.id,
        mimeType: mime,
        modifiedTime: node.modifiedTime,
        path: `☁️/${node.name}`,
        name: node.name,
        content: combinedText,
        savedContent: combinedText,
        dirty: false,
        viewKind: "gslide",
        docSubMode: "preview",
        slidesData,
        webViewLink: node.webViewLink || `https://docs.google.com/presentation/d/${node.id}/edit`
      });
      activateTab(key);
      setStatus(`🎞️ Slides をIDE内で開きました: ${node.name}`, true);
      return;
    }

    // 3. Google スプレッドシート
    if (mime === MIME_SHEET) {
      const csvText = await fetchDriveExportText(node.id, "text/csv", token).catch(() => "");
      openTabs.push({
        key,
        sourceType: "drive",
        driveId: node.id,
        mimeType: mime,
        modifiedTime: node.modifiedTime,
        path: `☁️/${node.name}`,
        name: node.name,
        content: csvText,
        savedContent: csvText,
        dirty: false,
        viewKind: "gsheet",
        docSubMode: "table",
        webViewLink: node.webViewLink || `https://docs.google.com/spreadsheets/d/${node.id}/edit`
      });
      activateTab(key);
      setStatus(`📊 Sheets をIDE内で開きました: ${node.name}`, true);
      return;
    }

    // 4. 画像
    if (mime.startsWith("image/") || IMAGE_EXTS.has(ext)) {
      const resp = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(node.id)}?alt=media`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const imageUrl = URL.createObjectURL(blob);
      openTabs.push({
        key,
        sourceType: "drive",
        driveId: node.id,
        mimeType: mime,
        path: `☁️/${node.name}`,
        name: node.name,
        content: "",
        savedContent: "",
        dirty: false,
        viewKind: "image",
        imageUrl
      });
      activateTab(key);
      setStatus(`🖼️ Drive画像を開きました: ${node.name}`, true);
      return;
    }

    // 5. PDF
    if (mime === "application/pdf" || ext === "pdf") {
      const resp = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(node.id)}?alt=media`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const pdfUrl = URL.createObjectURL(blob);
      openTabs.push({
        key,
        sourceType: "drive",
        driveId: node.id,
        mimeType: mime,
        path: `☁️/${node.name}`,
        name: node.name,
        content: "",
        savedContent: "",
        dirty: false,
        viewKind: "pdf",
        pdfUrl
      });
      activateTab(key);
      setStatus(`📕 Drive PDF をIDE内で開きました: ${node.name}`, true);
      return;
    }

    // 6. 通常のテキスト / コードファイル
    if (BINARY_EXTS.has(ext)) {
      setStatus(`⚠️ バイナリ形式のため直接編集できません: ${node.name}`, false);
      return;
    }
    const resp = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(node.id)}?alt=media`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const text = await resp.text();
    openTabs.push({
      key,
      sourceType: "drive",
      driveId: node.id,
      mimeType: mime || "text/plain",
      modifiedTime: node.modifiedTime,
      path: `☁️/${node.name}`,
      name: node.name,
      content: text,
      savedContent: text,
      dirty: false,
      viewKind: "code"
    });
    activateTab(key);
    setStatus(`☁️ Driveファイルを開きました: ${node.name}`, true);
  }

  // ==================== タブ管理 ====================
  function activateTab(key) {
    activeTabKey = key;
    const tab = openTabs.find((t) => t.key === key);
    renderTabs();
    renderTree();
    syncEditorFromActiveTab(tab || null);
    renderOutline(tab || null);
  }

  function closeTab(key) {
    const idx = openTabs.findIndex((t) => t.key === key);
    if (idx < 0) return;
    const tab = openTabs[idx];
    if (tab.dirty && !window.confirm(`「${tab.name}」には未保存の変更があります。閉じますか？`)) {
      return;
    }
    if (tab.imageUrl) URL.revokeObjectURL(tab.imageUrl);
    if (tab.pdfUrl) URL.revokeObjectURL(tab.pdfUrl);
    openTabs.splice(idx, 1);
    if (activeTabKey === key) {
      const next = openTabs[idx] || openTabs[idx - 1] || null;
      activeTabKey = next ? next.key : "";
    }
    activateTab(activeTabKey);
  }

  function renderTabs() {
    const bar = document.getElementById("localIdeTabBar");
    if (!bar) return;
    if (openTabs.length === 0) {
      bar.innerHTML = `<span style="font-size:10.5px; color:#64748b; padding:3px 6px;">ファイル未選択</span>`;
      return;
    }
    bar.innerHTML = "";
    openTabs.forEach((tab) => {
      const el = document.createElement("div");
      el.className = `local-ide-tab${tab.key === activeTabKey ? " active" : ""}`;
      el.title = tab.path;

      const srcBadge = tab.sourceType === "gas" ? "⚡" : tab.sourceType === "drive" ? "☁️" : "💻";
      const label = document.createElement("span");
      label.className = "local-ide-tab-label";
      label.textContent = `${tab.dirty ? "● " : ""}${srcBadge} ${tab.name}`;
      label.addEventListener("click", () => activateTab(tab.key));

      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "local-ide-tab-close";
      closeBtn.textContent = "✕";
      closeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeTab(tab.key);
      });

      el.appendChild(label);
      el.appendChild(closeBtn);
      bar.appendChild(el);
    });
  }

  // ==================== CSV パーサ (Sheetsテーブル表示用) ====================
  function parseCsvRows(csvText, maxRows = 120) {
    const rows = [];
    let row = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < csvText.length; i++) {
      const ch = csvText[i];
      if (inQuotes) {
        if (ch === '"' && csvText[i + 1] === '"') {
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
        row.push(cur);
        cur = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && csvText[i + 1] === "\n") i++;
        row.push(cur);
        rows.push(row);
        row = [];
        cur = "";
        if (rows.length >= maxRows) break;
      } else {
        cur += ch;
      }
    }
    if (cur.length > 0 || row.length > 0) {
      row.push(cur);
      rows.push(row);
    }
    return rows;
  }

  // ==================== Workspace ビューア (Docs/Slides/Sheets/PDF) ====================
  function renderDocViewer(tab) {
    const box = document.getElementById("localIdeDocViewerBox");
    if (!box) return;
    box.innerHTML = "";

    // 上部アクションバー
    const bar = document.createElement("div");
    bar.className = "ide-doc-viewer-bar";

    const modes = [];
    if (tab.viewKind === "gdoc") {
      modes.push({ id: "preview", label: "📘 Docs埋め込み" });
      modes.push({ id: "text", label: "📝 Markdown / Text (API)" });
    } else if (tab.viewKind === "gslide") {
      modes.push({ id: "preview", label: "🎞️ スライド埋め込み" });
      modes.push({ id: "text", label: "📝 スライド一覧・テキスト (API)" });
    } else if (tab.viewKind === "gsheet") {
      modes.push({ id: "table", label: "📊 テーブル表示 (API)" });
      modes.push({ id: "preview", label: "📈 Sheets埋め込み" });
      modes.push({ id: "text", label: "📝 CSVソース" });
    } else if (tab.viewKind === "pdf") {
      modes.push({ id: "preview", label: "📕 PDFビューア" });
    }

    modes.forEach((m) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `btn btn-xs ${tab.docSubMode === m.id ? "btn-primary" : "btn-sub"}`;
      btn.textContent = m.label;
      btn.addEventListener("click", () => {
        tab.docSubMode = m.id;
        syncEditorFromActiveTab(tab);
      });
      bar.appendChild(btn);
    });

    if (tab.viewKind === "gsheet") {
      const duckBtn = document.createElement("button");
      duckBtn.type = "button";
      duckBtn.className = "btn btn-teal btn-xs";
      duckBtn.textContent = "🦆 テーブル化";
      duckBtn.title = "このスプレッドシートを独立したDuckDBテーブルとして登録";
      duckBtn.addEventListener("click", () => sendSheetToDuckDb(tab));
      bar.appendChild(duckBtn);
    }

    if (tab.viewKind !== "pdf") {
      const knBtn = document.createElement("button");
      knBtn.type = "button";
      knBtn.className = "btn btn-teal btn-xs";
      knBtn.textContent = "🦆 ナレッジ登録";
      knBtn.title = "中身を DuckDB の drive_knowledge テーブルへ蓄積";
      knBtn.addEventListener("click", () => registerTabToKnowledgeDb(tab));
      bar.appendChild(knBtn);
    }

    if (tab.sourceType === "drive" && (tab.viewKind === "gdoc" || tab.viewKind === "gslide" || tab.viewKind === "gsheet")) {
      const dlLocalBtn = document.createElement("button");
      dlLocalBtn.type = "button";
      dlLocalBtn.className = "btn btn-sub btn-xs";
      dlLocalBtn.textContent = "💻 ローカルへ保存";
      dlLocalBtn.addEventListener("click", () => saveWorkspaceTabToLocal(tab).catch((e) => setStatus(`❌ 保存エラー: ${e.message}`, false)));
      bar.appendChild(dlLocalBtn);
    }

    if (tab.webViewLink) {
      const extBtn = document.createElement("a");
      extBtn.href = tab.webViewLink;
      extBtn.target = "_blank";
      extBtn.rel = "noopener noreferrer";
      extBtn.className = "btn btn-sub btn-xs";
      extBtn.style.marginLeft = "auto";
      extBtn.style.textDecoration = "none";
      extBtn.textContent = "↗️ 元ファイル";
      bar.appendChild(extBtn);
    }

    box.appendChild(bar);

    const body = document.createElement("div");
    body.className = "ide-doc-viewer-body";

    if (tab.viewKind === "pdf") {
      const ifr = document.createElement("iframe");
      ifr.src = tab.pdfUrl;
      ifr.style.cssText = "width:100%; height:100%; min-height:330px; border:none; background:#fff;";
      body.appendChild(ifr);
      box.appendChild(body);
      return;
    }

    if (tab.docSubMode === "preview") {
      let embedUrl = "";
      if (tab.viewKind === "gdoc") embedUrl = `https://docs.google.com/document/d/${encodeURIComponent(tab.driveId)}/preview`;
      if (tab.viewKind === "gslide") embedUrl = `https://docs.google.com/presentation/d/${encodeURIComponent(tab.driveId)}/preview`;
      if (tab.viewKind === "gsheet") embedUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(tab.driveId)}/preview`;

      const ifr = document.createElement("iframe");
      ifr.src = embedUrl;
      ifr.style.cssText = "width:100%; height:100%; min-height:330px; border:none; background:#fff;";
      body.appendChild(ifr);
      box.appendChild(body);
      return;
    }

    if (tab.viewKind === "gslide" && tab.docSubMode === "text" && Array.isArray(tab.slidesData) && tab.slidesData.length > 0) {
      const wrap = document.createElement("div");
      wrap.style.cssText = "padding:8px; display:flex; flex-direction:column; gap:8px; overflow-y:auto; height:100%;";
      tab.slidesData.forEach((s) => {
        const card = document.createElement("div");
        card.style.cssText = "background:#1e293b; border:1px solid #334155; border-radius:8px; padding:8px; color:#e2e8f0;";
        card.innerHTML = `<div style="font-size:11px; font-weight:700; color:#93c5fd; margin-bottom:4px;">🎞️ スライド ${s.index}: ${escapeHtml(s.title)}</div><pre style="margin:0; font-size:11px; white-space:pre-wrap; font-family:inherit; color:#cbd5e1;">${escapeHtml(s.body)}</pre>`;
        wrap.appendChild(card);
      });
      body.appendChild(wrap);
      box.appendChild(body);
      return;
    }

    if (tab.viewKind === "gsheet" && tab.docSubMode === "table") {
      const rows = parseCsvRows(tab.content || "", 100);
      const wrap = document.createElement("div");
      wrap.style.cssText = "overflow:auto; height:100%; background:#ffffff; padding:6px;";
      if (rows.length === 0) {
        wrap.innerHTML = `<div style="font-size:11px; color:#64748b;">データがありません</div>`;
      } else {
        const table = document.createElement("table");
        table.className = "ide-sheet-table";
        rows.forEach((r, rIdx) => {
          const tr = document.createElement("tr");
          r.forEach((cell) => {
            const td = document.createElement(rIdx === 0 ? "th" : "td");
            td.textContent = cell;
            tr.appendChild(td);
          });
          table.appendChild(tr);
        });
        wrap.appendChild(table);
      }
      body.appendChild(wrap);
      box.appendChild(body);
      return;
    }

    // テキスト/Markdown 抽出表示
    const pre = document.createElement("pre");
    pre.style.cssText = "margin:0; padding:10px; font-size:11.5px; line-height:1.5; white-space:pre-wrap; color:#e2e8f0; background:#0f172a; overflow:auto; height:100%; font-family:ui-monospace, monospace;";
    pre.textContent = tab.content || "(テキストがありません)";
    body.appendChild(pre);
    box.appendChild(body);
  }

  function csvEscapeCell(val) {
    const s = String(val ?? "");
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function sendSheetToDuckDb(tab) {
    const csvText = tab.content || "";
    if (!csvText.trim()) {
      setStatus("⚠️ CSVデータが空です", false);
      return;
    }
    const tblName = tab.name.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase().replace(/^_+|_+$/g, "") || "drive_sheet";
    if (window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.registerCsvText === "function") {
      const tbl = window.myhomeCsvPlugin.registerCsvText(tblName, csvText, `drive:${tab.name}`);
      setStatus(`🦆 「${tab.name}」を DuckDB テーブル「${tbl.name}」(${tbl.rows.length}行) に登録しました！`, true);
    } else {
      setStatus("⚠️ DuckDB CSVプラグインが読み込まれていません。", false);
    }
  }

  function registerTabToKnowledgeDb(targetTab) {
    const tab = targetTab || openTabs.find((t) => t.key === activeTabKey);
    if (!tab) {
      setStatus("⚠️ ナレッジ登録するファイルを開いてね。", false);
      return;
    }
    if (tab.viewKind === "image" || tab.viewKind === "pdf") {
      setStatus("⚠️ 画像・PDFはテキスト抽出対象外です（Docs / Slides / Sheets / テキスト・コードに対応）。", false);
      return;
    }
    if (!window.myhomeCsvPlugin || typeof window.myhomeCsvPlugin.registerCsvText !== "function") {
      setStatus("⚠️ DuckDB CSVプラグインが読み込まれていません。", false);
      return;
    }

    let rawText = String(tab.content || "");
    if (!rawText.trim() && Array.isArray(tab.slidesData) && tab.slidesData.length > 0) {
      rawText = tab.slidesData.map((s) => `# スライド ${s.index}: ${s.title}\n${s.body}`).join("\n\n");
    }
    if (!rawText.trim()) {
      setStatus("⚠️ 本文が空のためナレッジ登録できませんでした。", false);
      return;
    }

    const MAX_LEN = 50000;
    const clippedText = rawText.length > MAX_LEN ? rawText.slice(0, MAX_LEN) + "\n... [truncated]" : rawText;
    const summary = rawText.replace(/\s+/g, " ").trim().slice(0, 160);
    const pathOrId = tab.sourceType === "drive" ? (tab.driveId || tab.path) : tab.path;
    const fileKind = tab.viewKind === "code" ? (getExt(tab.name) || "text") : tab.viewKind;
    const nowIso = new Date().toISOString();

    const rowData = {
      source_type: tab.sourceType || "local",
      title: tab.name || "untitled",
      file_kind: fileKind,
      path_or_id: pathOrId,
      char_count: String(rawText.length),
      summary: summary,
      content: clippedText,
      web_link: tab.webViewLink || "",
      updated_at: nowIso
    };

    const TABLE_NAME = "drive_knowledge";
    const existingTbl = typeof window.myhomeCsvPlugin.getTableData === "function"
      ? window.myhomeCsvPlugin.getTableData(TABLE_NAME)
      : null;

    let actionLabel = "新規登録";
    let totalRows = 1;

    if (!existingTbl) {
      const headers = ["id", "source_type", "title", "file_kind", "path_or_id", "char_count", "summary", "content", "web_link", "updated_at"];
      const firstRow = ["1", rowData.source_type, rowData.title, rowData.file_kind, rowData.path_or_id, rowData.char_count, rowData.summary, rowData.content, rowData.web_link, rowData.updated_at];
      const csvText = headers.join(",") + "\n" + firstRow.map(csvEscapeCell).join(",");
      const tbl = window.myhomeCsvPlugin.registerCsvText(TABLE_NAME, csvText, "IDEナレッジ");
      totalRows = (tbl && tbl.rows ? tbl.rows.length : 1);
    } else {
      const rows = Array.isArray(existingTbl.rows) ? existingTbl.rows : [];
      const foundIdx = rows.findIndex((r) => String(r.path_or_id || "") === String(pathOrId));
      if (foundIdx >= 0 && typeof window.myhomeCsvPlugin.updateTableRow === "function") {
        const updated = { ...rows[foundIdx], ...rowData };
        window.myhomeCsvPlugin.updateTableRow(TABLE_NAME, foundIdx, updated);
        actionLabel = "上書き更新";
        totalRows = rows.length;
      } else if (typeof window.myhomeCsvPlugin.insertTableRow === "function") {
        window.myhomeCsvPlugin.insertTableRow(TABLE_NAME, rowData);
        totalRows = rows.length + 1;
      }
    }

    setStatus(`🦆 「${tab.name}」を DuckDB『${TABLE_NAME}』に${actionLabel}しました（計${totalRows}件）！SQLタブで検索できます✨`, true);
  }

  async function saveWorkspaceTabToLocal(tab) {
    if (!rootDirHandle) {
      setStatus("⚠️ 先に「💻 ローカル」でローカルフォルダを開いてね。", false);
      return;
    }
    const ext = tab.viewKind === "gdoc" ? ".md" : tab.viewKind === "gsheet" ? ".csv" : ".txt";
    const safeName = `${tab.name.replace(/[\\/:*?"<>|]/g, "_")}${tab.name.endsWith(ext) ? "" : ext}`;
    const fh = await rootDirHandle.getFileHandle(safeName, { create: true });
    const w = await fh.createWritable();
    await w.write(tab.content || "");
    await w.close();
    await refreshLocalTree();
    setStatus(`💻 ローカルフォルダに「${safeName}」として保存しました！`, true);
  }

  // ==================== HTML/Markdown ライブプレビュー ====================
  function markdownToPreviewHtml(mdText, title) {
    const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const lines = String(mdText || "").split(/\r?\n/);
    let out = [];
    let inCode = false;
    lines.forEach((line) => {
      if (/^```/.test(line.trim())) {
        out.push(inCode ? "</code></pre>" : "<pre style='background:#0f172a;color:#e2e8f0;padding:10px;border-radius:6px;overflow:auto;'><code>");
        inCode = !inCode;
        return;
      }
      if (inCode) {
        out.push(esc(line));
        return;
      }
      const t = line.trim();
      if (/^###\s+/.test(t)) out.push(`<h3>${esc(t.replace(/^###\s+/, ""))}</h3>`);
      else if (/^##\s+/.test(t)) out.push(`<h2>${esc(t.replace(/^##\s+/, ""))}</h2>`);
      else if (/^#\s+/.test(t)) out.push(`<h1>${esc(t.replace(/^#\s+/, ""))}</h1>`);
      else if (/^[-*]\s+/.test(t)) out.push(`<li>${esc(t.replace(/^[-*]\s+/, ""))}</li>`);
      else if (!t) out.push("<br/>");
      else {
        let formatted = esc(line)
          .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
          .replace(/`([^`]+)`/g, "<code style='background:#f1f5f9;padding:1px 4px;border-radius:3px;'>$1</code>")
          .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "<a href='$2' target='_blank' rel='noopener noreferrer'>$1</a>");
        out.push(`<p style='margin:4px 0;'>${formatted}</p>`);
      }
    });
    if (inCode) out.push("</code></pre>");
    return `<!DOCTYPE html><html lang="ja"><head><meta charset="UTF-8"/><title>${esc(title || "Markdown Preview")}</title><style>body{font-family:system-ui,-apple-system,sans-serif;line-height:1.6;padding:14px;color:#1e293b;background:#fff;max-width:780px;margin:0 auto;}h1,h2,h3{color:#0f766e;border-bottom:1px solid #e2e8f0;padding-bottom:4px;}</style></head><body>${out.join("\n")}</body></html>`;
  }

  function buildPreviewHtmlForTab(tab) {
    if (!tab || !tab.content) {
      return `<!DOCTYPE html><html lang="ja"><body style="font-family:sans-serif;padding:16px;color:#64748b;">ファイルを選択するとここにプレビューが表示されるよ✨</body></html>`;
    }
    const ext = getExt(tab.name);
    if (ext === "html" || ext === "htm") {
      return String(tab.content);
    }
    if (ext === "svg") {
      return `<!DOCTYPE html><html lang="ja"><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#f8fafc;">${tab.content}</body></html>`;
    }
    if (ext === "mmd" || ext === "mermaid") {
      const raw = String(tab.content || "").trim();
      if (/^\s*erDiagram\b/im.test(raw) && window.myhomeMermaidEr && typeof window.myhomeMermaidEr.buildErSvgMarkup === "function") {
        const res = window.myhomeMermaidEr.buildErSvgMarkup(raw, { maxCssWidth: "760px" });
        return `<!DOCTYPE html><html lang="ja"><head><meta charset="UTF-8"/><title>${escapeHtml(tab.name)}</title></head><body style="font-family:sans-serif;padding:16px;background:#f8fafc;"><h3 style="margin:0 0 10px;color:#0f766e;">📐 ${escapeHtml(tab.name)} (${res.entityCount}テーブル / ${res.relationCount}関係)</h3>${res.svgHtml}</body></html>`;
      }
    }
    if (ext === "md" || ext === "markdown") {
      let mdHtml = markdownToPreviewHtml(tab.content, tab.name);
      if (window.myhomeMermaidEr && typeof window.myhomeMermaidEr.buildErSvgMarkup === "function") {
        mdHtml = mdHtml.replace(/<pre[^>]*><code>(erDiagram[\s\S]*?)<\/code><\/pre>/gi, (_, codeHtml) => {
          const decoded = codeHtml.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
          const res = window.myhomeMermaidEr.buildErSvgMarkup(decoded, { maxCssWidth: "720px" });
          return `<div style="margin:12px 0;">${res.svgHtml}</div>`;
        });
      }
      return mdHtml;
    }
    return `<!DOCTYPE html><html lang="ja"><body style="font-family:sans-serif;padding:18px;color:#334155;background:#f8fafc;">
      <div style="font-weight:700;color:#0f766e;margin-bottom:6px;">📄 ${escapeHtml(tab.name)}</div>
      <div style="font-size:13px;line-height:1.6;">このファイル形式 (.${escapeHtml(ext || "txt")}) はソース表示用だよ。<br/><strong>.html / .htm / .svg / .md</strong> を開くとここでライブプレビューできるよ✨</div>
    </body></html>`;
  }

  function renderHtmlPreviewPane(tab) {
    const prevFrame = document.getElementById("localIdeHtmlPreviewFrame");
    if (!prevFrame || !prevFrame.contentWindow) return;
    try {
      prevFrame.contentWindow.postMessage({
        type: "MYHOME_SANDBOX_RENDER",
        html: buildPreviewHtmlForTab(tab),
        injectBridge: true
      }, "*");
    } catch (_) {}
  }

  function applyEditorSubMode() {
    const stage = document.getElementById("localIdeSplitStage");
    if (stage) {
      stage.classList.remove("submode-source", "submode-preview", "submode-both");
      stage.classList.add(`submode-${editorSubMode}`);
    }
    document.querySelectorAll(".ide-editor-submode-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-editor-submode") === editorSubMode);
    });
    const showPreviewTools = editorSubMode === "preview" || editorSubMode === "both";
    const refBtn = document.getElementById("localIdePreviewRefreshBtn");
    const newTabBtn = document.getElementById("localIdePreviewNewTabBtn");
    if (refBtn) refBtn.style.display = showPreviewTools ? "inline-flex" : "none";
    if (newTabBtn) newTabBtn.style.display = showPreviewTools ? "inline-flex" : "none";

    if (showPreviewTools) {
      const tab = openTabs.find((t) => t.key === activeTabKey);
      renderHtmlPreviewPane(tab || null);
    }
  }

  // ==================== CodeMirror / 画像 / DocViewer 同期 ====================
  function syncEditorFromActiveTab(tab) {
    const splitStage = document.getElementById("localIdeSplitStage");
    const subBar = document.getElementById("localIdeEditorSubBar");
    const frame = document.getElementById("localIdeCodeMirrorFrame");
    const imgBox = document.getElementById("localIdeImagePreviewBox");
    const imgEl = document.getElementById("localIdeImagePreview");
    const docBox = document.getElementById("localIdeDocViewerBox");
    const saveBtn = document.getElementById("localIdeSaveBtn");
    const exportLocalBtn = document.getElementById("localIdeExportLocalBtn");
    const previewHtmlBtn = document.getElementById("localIdeHtmlPreviewBtn");
    const runRpaBtn = document.getElementById("localIdeRunRpaBtn");
    const knowledgeBtn = document.getElementById("localIdeKnowledgeBtn");

    if (!tab) {
      if (imgBox) imgBox.style.display = "none";
      if (docBox) docBox.style.display = "none";
      if (splitStage) splitStage.style.display = "grid";
      if (subBar) subBar.style.display = "flex";
      if (frame) frame.style.display = "block";
      if (saveBtn) saveBtn.disabled = true;
      if (exportLocalBtn) exportLocalBtn.disabled = true;
      if (previewHtmlBtn) previewHtmlBtn.disabled = true;
      if (runRpaBtn) runRpaBtn.disabled = true;
      if (knowledgeBtn) knowledgeBtn.disabled = true;
      postToEditor({ type: "cm_set", code: "// 左のツリーからローカルまたは Google Drive のファイルを選択してね", mode: "javascript", filename: "未選択" });
      if (editorSubMode !== "source") renderHtmlPreviewPane(null);
      return;
    }

    if (tab.viewKind === "image") {
      if (splitStage) splitStage.style.display = "none";
      if (subBar) subBar.style.display = "none";
      if (docBox) docBox.style.display = "none";
      if (imgBox) imgBox.style.display = "flex";
      if (imgEl) imgEl.src = tab.imageUrl;
      if (saveBtn) saveBtn.disabled = true;
      if (exportLocalBtn) exportLocalBtn.disabled = true;
      if (previewHtmlBtn) previewHtmlBtn.disabled = true;
      if (runRpaBtn) runRpaBtn.disabled = true;
      if (knowledgeBtn) knowledgeBtn.disabled = true;
      return;
    }

    if (["gdoc", "gslide", "gsheet", "pdf"].includes(tab.viewKind)) {
      if (splitStage) splitStage.style.display = "none";
      if (subBar) subBar.style.display = "none";
      if (imgBox) imgBox.style.display = "none";
      if (docBox) {
        docBox.style.display = "flex";
        renderDocViewer(tab);
      }
      if (saveBtn) saveBtn.disabled = true;
      if (exportLocalBtn) exportLocalBtn.disabled = true;
      if (previewHtmlBtn) previewHtmlBtn.disabled = true;
      if (knowledgeBtn) knowledgeBtn.disabled = (tab.viewKind === "pdf");
      return;
    }

    // code モード
    if (imgBox) imgBox.style.display = "none";
    if (docBox) docBox.style.display = "none";
    if (splitStage) splitStage.style.display = "grid";
    if (subBar) subBar.style.display = "flex";
    if (frame) frame.style.display = "block";
    if (saveBtn) saveBtn.disabled = false;
    if (exportLocalBtn) exportLocalBtn.disabled = false;
    const isPreviewable = ["html", "htm", "svg", "md", "markdown"].includes(getExt(tab.name));
    if (previewHtmlBtn) previewHtmlBtn.disabled = !isPreviewable;
    if (runRpaBtn) runRpaBtn.disabled = false;
    if (knowledgeBtn) knowledgeBtn.disabled = false;

    postToEditor({
      type: "cm_set",
      code: tab.content,
      mode: detectCodeMirrorMode(tab.name),
      filename: tab.path
    });
    if (editorSubMode === "preview" || editorSubMode === "both") {
      renderHtmlPreviewPane(tab);
    }
  }

  function postToEditor(payload) {
    const frame = document.getElementById("localIdeCodeMirrorFrame");
    if (!frame || !frame.contentWindow) return;
    try {
      frame.contentWindow.postMessage(payload, "*");
    } catch (_) {}
  }

  // ==================== 上書き保存 (ローカル & Drive 両対応) ====================
  async function saveActiveFile() {
    const tab = openTabs.find((t) => t.key === activeTabKey);
    if (!tab || tab.viewKind !== "code") return;
    try {
      if (tab.sourceType === "local") {
        const writable = await tab.handle.createWritable();
        await writable.write(tab.content);
        await writable.close();
      } else if (tab.sourceType === "gas") {
        let files = gasFilesByProjectId.get(tab.gasScriptId);
        if (!files) {
          files = await fetchGasProjectFiles(tab.gasScriptId);
        }
        const updatedFiles = files.map((f) =>
          f.name === tab.gasFileName && String(f.type || "SERVER_JS") === String(tab.gasFileType || "SERVER_JS")
            ? { ...f, source: tab.content }
            : f
        );
        const token = await getDriveAccessToken();
        const resp = await fetch(`${GAS_PROJECTS_API}/${encodeURIComponent(tab.gasScriptId)}/content`, {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ files: updatedFiles })
        });
        const d = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          throw new Error((d.error && d.error.message) || `GAS保存 HTTP ${resp.status}`);
        }
        gasFilesByProjectId.set(tab.gasScriptId, Array.isArray(d.files) ? d.files : updatedFiles);
      } else if (tab.sourceType === "github") {
        if (!window.myhomeGithubPad) throw new Error("GitHub Pad が読み込まれていません。");
        await window.myhomeGithubPad.saveGithubTab(tab);
      } else {
        const token = await getDriveAccessToken();
        const resp = await fetch(`${DRIVE_UPLOAD_API}/${encodeURIComponent(tab.driveId)}?uploadType=media`, {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": tab.mimeType || "text/plain; charset=UTF-8"
          },
          body: tab.content
        });
        if (!resp.ok) {
          const d = await resp.json().catch(() => ({}));
          throw new Error((d.error && d.error.message) || `Drive保存 HTTP ${resp.status}`);
        }
      }
      tab.savedContent = tab.content;
      tab.dirty = false;
      renderTabs();
      const srcLabel = tab.sourceType === "github" ? "GitHub" : tab.sourceType === "gas" ? "GAS" : tab.sourceType === "drive" ? "Google Drive" : "ローカル";
      setStatus(`💾 保存完了 (${srcLabel}): ${tab.name} (${new Date().toLocaleTimeString()})`, true);
    } catch (err) {
      setStatus(`❌ 保存エラー: ${err.message}`, false);
    }
  }

  // ==================== 新規ファイル・新規フォルダ作成 ====================
  async function createNewFile() {
    if (ideSource === "github") {
      if (window.myhomeGithubPad) {
        await window.myhomeGithubPad.createNewFileInGithub();
      }
      return;
    }
    if (ideSource === "gas") {
      const targetProj = gasProjects.find((p) => p.id === selectedGasProjectId) || gasProjects[0];
      if (!targetProj) {
        setStatus("⚠️ 先に「⚡ GAS読込」でプロジェクト一覧を読み込んでね。", false);
        return;
      }
      const folderPrefix = selectedGasFolderPath && selectedGasFolderPath.startsWith(`${targetProj.id}:`)
        ? selectedGasFolderPath.slice(targetProj.id.length + 1)
        : "";
      const defaultNewName = folderPrefix ? `${folderPrefix}/new_module.gs` : "new_module.gs";
      const name = window.prompt(`⚡ GAS「${targetProj.name}」に追加するファイル名 (.gs / .html、/でフォルダ階層):`, defaultNewName);
      if (!name || !name.trim()) return;
      const { baseName, type } = gasBaseNameAndType(name);
      try {
        let files = gasFilesByProjectId.get(targetProj.id);
        if (!files) files = await fetchGasProjectFiles(targetProj.id);
        if (files.some((f) => f.name === baseName && f.type === type)) {
          setStatus(`⚠️ 「${baseName}」は既に存在します。`, false);
          return;
        }
        const defaultSource = type === "HTML"
          ? "<!DOCTYPE html>\n<html>\n  <head><base target=\"_top\"></head>\n  <body>\n    <div>Hello GAS</div>\n  </body>\n</html>\n"
          : `function ${baseName.replace(/[^A-Za-z0-9_]/g, "_") || "myFunction"}() {\n  \n}\n`;
        const newFile = { name: baseName, type, source: defaultSource };
        const updatedFiles = [...files, newFile];
        const token = await getDriveAccessToken();
        const resp = await fetch(`${GAS_PROJECTS_API}/${encodeURIComponent(targetProj.id)}/content`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ files: updatedFiles })
        });
        const d = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error((d.error && d.error.message) || `GAS作成 HTTP ${resp.status}`);
        const savedFiles = Array.isArray(d.files) ? d.files : updatedFiles;
        gasFilesByProjectId.set(targetProj.id, savedFiles);
        gasExpandedProjectIds.add(targetProj.id);
        expandGasParentFolders(targetProj.id, baseName);
        selectedGasProjectId = targetProj.id;
        renderTree();
        const created = savedFiles.find((f) => f.name === baseName && f.type === type) || newFile;
        await openGasFileNode(targetProj, created);
        setStatus(`⚡ GAS「${targetProj.name}」に「${gasDisplayFileName(created)}」を作成しました！`, true);
      } catch (err) {
        setStatus(`❌ GASファイル作成エラー: ${err.message}`, false);
      }
      return;
    }

    if (ideSource === "gas") {
      const qLower = query.toLowerCase();
      const hits = [];
      for (const proj of gasProjects) {
        const files = gasFilesByProjectId.get(proj.id) || [];
        for (const f of files) {
          const lines = String(f.source || "").split(/\r?\n/);
          for (let i = 0; i < lines.length; i++) {
            if (lines[i].toLowerCase().includes(qLower)) {
              hits.push({ proj, file: f, line: i + 1, snippet: lines[i].trim().slice(0, 90) });
              if (hits.length >= 80) break;
            }
          }
          if (hits.length >= 80) break;
        }
        if (hits.length >= 80) break;
      }
      if (box) {
        box.style.display = "block";
        if (hits.length === 0) {
          box.innerHTML = `<div style="padding:6px; font-size:11px; color:#64748b;">展開済みGASコード内に「${escapeHtml(query)}」の一致はありませんでした。（先にプロジェクトをクリックして展開してね）</div>`;
        } else {
          box.innerHTML = "";
          hits.forEach((hit) => {
            const item = document.createElement("div");
            item.className = "local-ide-grep-item";
            const disp = gasDisplayFileName(hit.file);
            item.innerHTML = `<strong>⚡ ${escapeHtml(hit.proj.name)}/${escapeHtml(disp)}:${hit.line}</strong> <span>${escapeHtml(hit.snippet)}</span>`;
            item.addEventListener("click", () => {
              openGasFileNode(hit.proj, hit.file).then(() => {
                postToEditor({ type: "cm_reveal_line", line: hit.line });
              }).catch(() => {});
            });
            box.appendChild(item);
          });
        }
      }
      setStatus(`🔎 展開済みGASコード検索: ${hits.length}件ヒット`, true);
      return;
    }

    if (ideSource === "drive") {
      const name = window.prompt(`☁️ Drive (${driveCurrentFolderName}) に新規作成するファイル名:`, "new_note.md");
      if (!name || !name.trim()) return;
      const cleanName = name.trim();
      try {
        const token = await getDriveAccessToken();
        const created = await uploadNewDriveTextFile(cleanName, "", selectedDriveFolderId || "root", token);
        driveNodesById.set(created.id, { ...created, depth: 0, childrenLoaded: false, childIds: [] });
        if (selectedDriveFolderId === driveRootId || selectedDriveFolderId === "root") {
          driveRootChildIds.unshift(created.id);
        } else {
          const p = driveNodesById.get(selectedDriveFolderId);
          if (p) {
            p.childIds = [created.id, ...(p.childIds || [])];
            driveExpandedIds.add(p.id);
          }
        }
        renderTree();
        await openDriveFileNode(created);
        setStatus(`☁️ Drive に「${cleanName}」を作成しました！`, true);
      } catch (err) {
        setStatus(`❌ Drive作成エラー: ${err.message}`, false);
      }
      return;
    }

    if (!rootDirHandle) {
      setStatus("⚠️ 先に「📂 フォルダを開く」でフォルダを選択してね。", false);
      return;
    }
    const found = selectedLocalDirPath ? localTreeNodes.find((n) => n.kind === "dir" && n.path === selectedLocalDirPath) : null;
    const targetDir = found && found.handle ? found.handle : rootDirHandle;
    const basePath = found ? found.path : "";
    const name = window.prompt(basePath ? `${basePath}/ 配下に作成するファイル名:` : "ルート直下に作成するファイル名:", "new_script.js");
    if (!name || !name.trim()) return;
    const cleanName = name.trim().replace(/[\\/]/g, "");
    try {
      const fileHandle = await targetDir.getFileHandle(cleanName, { create: true });
      const newPath = basePath ? `${basePath}/${cleanName}` : cleanName;
      if (basePath) localExpandedPaths.add(basePath);
      await refreshLocalTree();
      await openLocalFileNode({ path: newPath, name: cleanName, kind: "file", handle: fileHandle });
      setStatus(`📄 新規ファイル「${newPath}」を作成しました！`, true);
    } catch (err) {
      setStatus(`❌ ファイル作成エラー: ${err.message}`, false);
    }
  }

  async function createNewFolder() {
    if (ideSource === "github") {
      if (window.myhomeGithubPad && typeof window.myhomeGithubPad.createNewFolderInGithub === "function") {
        await window.myhomeGithubPad.createNewFolderInGithub();
      }
      return;
    }
    if (ideSource === "gas") {
      const targetProj = gasProjects.find((p) => p.id === selectedGasProjectId) || gasProjects[0];
      if (!targetProj) {
        setStatus("⚠️ 先に「⚡ GAS読込」でプロジェクト一覧を読み込んでね。", false);
        return;
      }
      const folderPrefix = selectedGasFolderPath && selectedGasFolderPath.startsWith(`${targetProj.id}:`)
        ? selectedGasFolderPath.slice(targetProj.id.length + 1)
        : "";
      const defaultFolder = folderPrefix ? `${folderPrefix}/new_folder` : "new_folder";
      const folderInput = window.prompt(`⚡ GAS「${targetProj.name}」に作成する仮想フォルダ名 (初期ファイル index.gs を同時作成):`, defaultFolder);
      if (!folderInput || !folderInput.trim()) return;
      const cleanFolder = normalizeGasPath(folderInput);
      if (!cleanFolder) return;
      const baseName = `${cleanFolder}/index`;
      try {
        let files = gasFilesByProjectId.get(targetProj.id);
        if (!files) files = await fetchGasProjectFiles(targetProj.id);
        if (files.some((f) => f.name === baseName && f.type === "SERVER_JS")) {
          setStatus(`⚠️ 「${baseName}.gs」は既に存在します。`, false);
          return;
        }
        const fnSafe = cleanFolder.replace(/[^A-Za-z0-9_]/g, "_") || "init";
        const newFile = { name: baseName, type: "SERVER_JS", source: `function ${fnSafe}_init() {
  
}
` };
        const updatedFiles = [...files, newFile];
        const token = await getDriveAccessToken();
        const resp = await fetch(`${GAS_PROJECTS_API}/${encodeURIComponent(targetProj.id)}/content`, {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ files: updatedFiles })
        });
        const d = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error((d.error && d.error.message) || `GASフォルダ作成 HTTP ${resp.status}`);
        const savedFiles = Array.isArray(d.files) ? d.files : updatedFiles;
        gasFilesByProjectId.set(targetProj.id, savedFiles);
        gasExpandedProjectIds.add(targetProj.id);
        expandGasParentFolders(targetProj.id, baseName);
        selectedGasProjectId = targetProj.id;
        selectedGasFolderPath = `${targetProj.id}:${cleanFolder}`;
        renderTree();
        const created = savedFiles.find((f) => f.name === baseName) || newFile;
        await openGasFileNode(targetProj, created);
        setStatus(`📁 GAS仮想フォルダ「${cleanFolder}/」を作成しました！`, true);
      } catch (err) {
        setStatus(`❌ GASフォルダ作成エラー: ${err.message}`, false);
      }
      return;
    }

    if (ideSource === "drive") {
      const name = window.prompt(`☁️ Drive (${driveCurrentFolderName}) に作成するフォルダ名:`, "new_folder");
      if (!name || !name.trim()) return;
      try {
        const token = await getDriveAccessToken();
        const resp = await fetch(DRIVE_FILES_API, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            mimeType: MIME_FOLDER,
            parents: [selectedDriveFolderId || "root"]
          })
        });
        const created = await resp.json();
        if (!resp.ok) throw new Error((created.error && created.error.message) || `HTTP ${resp.status}`);
        await connectDriveRoot();
        setStatus(`☁️ Drive にフォルダ「${name.trim()}」を作成しました！`, true);
      } catch (err) {
        setStatus(`❌ Driveフォルダ作成エラー: ${err.message}`, false);
      }
      return;
    }

    if (!rootDirHandle) {
      setStatus("⚠️ 先に「📂 フォルダを開く」でフォルダを選択してね。", false);
      return;
    }
    const found = selectedLocalDirPath ? localTreeNodes.find((n) => n.kind === "dir" && n.path === selectedLocalDirPath) : null;
    const targetDir = found && found.handle ? found.handle : rootDirHandle;
    const basePath = found ? found.path : "";
    const name = window.prompt(basePath ? `${basePath}/ 配下に作成するフォルダ名:` : "作成するフォルダ名:", "new_folder");
    if (!name || !name.trim()) return;
    const cleanName = name.trim().replace(/[\\/]/g, "");
    try {
      await targetDir.getDirectoryHandle(cleanName, { create: true });
      const newPath = basePath ? `${basePath}/${cleanName}` : cleanName;
      if (basePath) localExpandedPaths.add(basePath);
      localExpandedPaths.add(newPath);
      selectedLocalDirPath = newPath;
      await refreshLocalTree();
      setStatus(`📁 新規フォルダ「${newPath}」を作成しました！`, true);
    } catch (err) {
      setStatus(`❌ フォルダ作成エラー: ${err.message}`, false);
    }
  }

  // ==================== ローカル ↔ Google Drive 同期エンジン ====================
  function updateSyncLabels() {
    const lEl = document.getElementById("ideSyncLocalName");
    const dEl = document.getElementById("ideSyncDriveName");
    if (lEl) lEl.textContent = rootDirHandle ? `💻 ${rootDirHandle.name}` : "💻 未選択";
    if (dEl) dEl.textContent = `☁️ ${driveCurrentFolderName || "マイドライブ"}`;
  }

  function mapWorkspaceExportName(file) {
    if (file.mimeType === MIME_DOC) return `${file.name}.md`;
    if (file.mimeType === MIME_SLIDE) return `${file.name}.txt`;
    if (file.mimeType === MIME_SHEET) return `${file.name}.csv`;
    return file.name;
  }

  async function scanSyncDiff() {
    if (!rootDirHandle) {
      setStatus("⚠️ 同期にはまずローカルフォルダを選択してね。", false);
      return;
    }
    setStatus("⏳ ローカルフォルダと Google Drive フォルダの差分をスキャン中...", null);
    try {
      const token = await getDriveAccessToken();
      const targetDriveFolder = selectedDriveFolderId || driveCurrentFolderId || "root";
      const [localFiles, driveFiles] = await Promise.all([
        (async () => {
          const map = new Map();
          for await (const [name, handle] of rootDirHandle.entries()) {
            if (handle.kind !== "file") continue;
            const f = await handle.getFile();
            map.set(name, { name, handle, size: f.size, lastModified: f.lastModified });
          }
          return map;
        })(),
        fetchDriveChildren(targetDriveFolder).then((list) => {
          const map = new Map();
          list.filter((f) => f.mimeType !== MIME_FOLDER).forEach((f) => {
            const syncName = mapWorkspaceExportName(f);
            map.set(syncName, { ...f, syncName, mtimeMs: f.modifiedTime ? Date.parse(f.modifiedTime) : 0 });
          });
          return map;
        })
      ]);

      const allNames = new Set([...localFiles.keys(), ...driveFiles.keys()]);
      const diffs = [];
      Array.from(allNames).sort((a, b) => a.localeCompare(b, "ja")).forEach((name) => {
        const l = localFiles.get(name);
        const d = driveFiles.get(name);
        if (l && !d) {
          diffs.push({ name, status: "local_only", local: l, drive: null });
        } else if (!l && d) {
          diffs.push({ name, status: "drive_only", local: null, drive: d });
        } else if (l && d) {
          const diffSec = Math.round((l.lastModified - d.mtimeMs) / 1000);
          let status = "same";
          if (diffSec > 10) status = "local_newer";
          else if (diffSec < -10) status = "drive_newer";
          diffs.push({ name, status, local: l, drive: d, diffSec });
        }
      });

      syncDiffItems = diffs;
      renderSyncDiffList();
      setStatus(`🔍 同期スキャン完了: 全 ${diffs.length}件`, true);
    } catch (err) {
      setStatus(`❌ 同期スキャンエラー: ${err.message}`, false);
    }
  }

  function renderSyncDiffList() {
    const box = document.getElementById("ideSyncDiffList");
    if (!box) return;
    if (syncDiffItems.length === 0) {
      box.innerHTML = `<div style="padding:8px; font-size:11px; color:#64748b;">差分スキャンボタンを押してね</div>`;
      return;
    }
    box.innerHTML = "";
    syncDiffItems.forEach((item) => {
      const row = document.createElement("div");
      row.className = "ide-sync-row";

      let badge = "✅ 一致";
      let badgeCls = "same";
      if (item.status === "local_only") { badge = "⬆️ ローカルのみ"; badgeCls = "local"; }
      else if (item.status === "drive_only") { badge = "⬇️ Driveのみ"; badgeCls = "drive"; }
      else if (item.status === "local_newer") { badge = "⬆️ ローカルが新しい"; badgeCls = "local"; }
      else if (item.status === "drive_newer") { badge = "⬇️ Driveが新しい"; badgeCls = "drive"; }

      const nameEl = document.createElement("span");
      nameEl.className = "ide-sync-name";
      nameEl.textContent = item.name;
      nameEl.title = item.name;

      const badgeEl = document.createElement("span");
      badgeEl.className = `ide-sync-badge ${badgeCls}`;
      badgeEl.textContent = badge;

      const btnWrap = document.createElement("div");
      btnWrap.style.cssText = "display:flex; gap:3px; flex-shrink:0;";

      if (item.local) {
        const upBtn = document.createElement("button");
        upBtn.type = "button";
        upBtn.className = "btn btn-sub btn-xs";
        upBtn.textContent = "⬆️";
        upBtn.title = "ローカル → Drive へ送信";
        upBtn.addEventListener("click", () => pushSingleToDrive(item).catch((e) => setStatus(`❌ 送信エラー: ${e.message}`, false)));
        btnWrap.appendChild(upBtn);
      }
      if (item.drive) {
        const dnBtn = document.createElement("button");
        dnBtn.type = "button";
        dnBtn.className = "btn btn-sub btn-xs";
        dnBtn.textContent = "⬇️";
        dnBtn.title = "Drive → ローカル へ保存";
        dnBtn.addEventListener("click", () => pullSingleFromDrive(item).catch((e) => setStatus(`❌ 取得エラー: ${e.message}`, false)));
        btnWrap.appendChild(dnBtn);
      }

      row.appendChild(nameEl);
      row.appendChild(badgeEl);
      row.appendChild(btnWrap);
      box.appendChild(row);
    });
  }

  async function uploadNewDriveTextFile(name, blobOrText, parentId, token, mimeType = "text/plain") {
    const boundary = "-------myhome_sync_" + Date.now();
    const meta = JSON.stringify({ name, parents: [parentId || "root"] });
    const bodyBlob = blobOrText instanceof Blob ? blobOrText : new Blob([String(blobOrText || "")], { type: mimeType });
    const multipartBody = new Blob([
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n`,
      `--${boundary}\r\nContent-Type: ${bodyBlob.type || mimeType}\r\n\r\n`,
      bodyBlob,
      `\r\n--${boundary}--`
    ]);
    const resp = await fetch(`${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name,mimeType,modifiedTime`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": `multipart/related; boundary=${boundary}`
      },
      body: multipartBody
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error((data.error && data.error.message) || `Upload HTTP ${resp.status}`);
    return data;
  }

  async function pushSingleToDrive(item) {
    if (!item.local) return;
    const token = await getDriveAccessToken();
    const file = await item.local.handle.getFile();
    const targetFolder = selectedDriveFolderId || driveCurrentFolderId || "root";

    if (item.drive && !isGoogleWorkspaceMime(item.drive.mimeType)) {
      const resp = await fetch(`${DRIVE_UPLOAD_API}/${encodeURIComponent(item.drive.id)}?uploadType=media`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": file.type || "application/octet-stream"
        },
        body: file
      });
      if (!resp.ok) throw new Error(`Drive更新 HTTP ${resp.status}`);
    } else {
      await uploadNewDriveTextFile(item.name, file, targetFolder, token, file.type || "text/plain");
    }
    setStatus(`⬆️ Driveへ同期完了: ${item.name}`, true);
    await scanSyncDiff();
  }

  async function pullSingleFromDrive(item) {
    if (!item.drive || !rootDirHandle) return;
    const token = await getDriveAccessToken();
    let contentBlob = null;
    if (item.drive.mimeType === MIME_DOC) {
      const t = await fetchDriveExportText(item.drive.id, "text/markdown", token).catch(() => fetchDriveExportText(item.drive.id, "text/plain", token));
      contentBlob = new Blob([t], { type: "text/markdown" });
    } else if (item.drive.mimeType === MIME_SLIDE) {
      const t = await fetchDriveExportText(item.drive.id, "text/plain", token);
      contentBlob = new Blob([t], { type: "text/plain" });
    } else if (item.drive.mimeType === MIME_SHEET) {
      const t = await fetchDriveExportText(item.drive.id, "text/csv", token);
      contentBlob = new Blob([t], { type: "text/csv" });
    } else {
      const resp = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(item.drive.id)}?alt=media`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      contentBlob = await resp.blob();
    }

    const fh = await rootDirHandle.getFileHandle(item.name, { create: true });
    const w = await fh.createWritable();
    await w.write(contentBlob);
    await w.close();
    setStatus(`⬇️ ローカルへ同期完了: ${item.name}`, true);
    await refreshLocalTree();
    await scanSyncDiff();
  }

  async function runBulkSync(direction) {
    if (syncDiffItems.length === 0) {
      await scanSyncDiff();
    }
    const targets = syncDiffItems.filter((it) => {
      if (direction === "pull") return it.status === "drive_only" || it.status === "drive_newer";
      if (direction === "push") return it.status === "local_only" || it.status === "local_newer";
      return it.status !== "same";
    });
    if (targets.length === 0) {
      setStatus("✅ 同期が必要な差分はありません！", true);
      return;
    }
    if (!window.confirm(`${targets.length}件のファイルを同期（${direction}）しますか？`)) return;

    let done = 0;
    for (const it of targets) {
      if (direction === "pull" || (direction === "both" && (it.status === "drive_only" || it.status === "drive_newer"))) {
        await pullSingleFromDrive(it);
      } else {
        await pushSingleToDrive(it);
      }
      done++;
    }
    setStatus(`🔄 一括同期完了！(${done}件処理)`, true);
  }

  // ==================== アウトライン & AppSheet風 GAS関数テスト実行 ====================
  let activeGasRunnerState = null; // { scriptId, tabKey, funcName, params }

  function splitParamListSafe(paramStr) {
    const out = [];
    let cur = "";
    let depthParen = 0, depthBracket = 0, depthBrace = 0;
    let quote = null;
    for (let i = 0; i < paramStr.length; i++) {
      const ch = paramStr[i];
      if (quote) {
        cur += ch;
        if (ch === quote && paramStr[i - 1] !== "\\") quote = null;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === "`") {
        quote = ch;
        cur += ch;
        continue;
      }
      if (ch === "(") depthParen++;
      else if (ch === ")") depthParen = Math.max(0, depthParen - 1);
      else if (ch === "[") depthBracket++;
      else if (ch === "]") depthBracket = Math.max(0, depthBracket - 1);
      else if (ch === "{") depthBrace++;
      else if (ch === "}") depthBrace = Math.max(0, depthBrace - 1);
      if (ch === "," && depthParen === 0 && depthBracket === 0 && depthBrace === 0) {
        if (cur.trim()) out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function inferParamTypeAndDefault(rawParam, jsdocInfo) {
    const eqIdx = rawParam.indexOf("=");
    let namePart = (eqIdx >= 0 ? rawParam.slice(0, eqIdx) : rawParam).trim();
    namePart = namePart.replace(/^\.\.\./, "");
    let defRaw = eqIdx >= 0 ? rawParam.slice(eqIdx + 1).trim() : "";

    let typeHint = (jsdocInfo && jsdocInfo.type) ? jsdocInfo.type.toLowerCase() : "auto";
    if (typeHint.includes("bool")) typeHint = "boolean";
    else if (typeHint.includes("num") || typeHint.includes("int") || typeHint.includes("float")) typeHint = "number";
    else if (typeHint.includes("arr")) typeHint = "array";
    else if (typeHint.includes("obj") || typeHint.includes("json") || typeHint.includes("record")) typeHint = "object";
    else if (typeHint.includes("str")) typeHint = "string";
    else typeHint = "auto";

    let defaultVal = "";
    if (defRaw) {
      if (defRaw === "true" || defRaw === "false") {
        if (typeHint === "auto") typeHint = "boolean";
        defaultVal = defRaw;
      } else if (/^-?\d+(\.\d+)?$/.test(defRaw)) {
        if (typeHint === "auto") typeHint = "number";
        defaultVal = defRaw;
      } else if (defRaw.startsWith("{")) {
        if (typeHint === "auto") typeHint = "object";
        defaultVal = defRaw;
      } else if (defRaw.startsWith("[")) {
        if (typeHint === "auto") typeHint = "array";
        defaultVal = defRaw;
      } else if ((defRaw.startsWith('"') && defRaw.endsWith('"')) || (defRaw.startsWith("'") && defRaw.endsWith("'"))) {
        if (typeHint === "auto") typeHint = "string";
        defaultVal = defRaw.slice(1, -1);
      } else {
        defaultVal = defRaw;
      }
    }
    return {
      name: namePart,
      typeHint,
      defaultValue: defaultVal,
      description: (jsdocInfo && jsdocInfo.desc) ? jsdocInfo.desc : ""
    };
  }

  function extractJsdocParamsAbove(lines, funcLineIdx) {
    const map = {};
    let i = funcLineIdx - 1;
    while (i >= 0 && lines[i].trim() === "") i--;
    if (i < 0 || !lines[i].trim().endsWith("*/")) return map;
    const block = [];
    while (i >= 0) {
      block.unshift(lines[i]);
      if (lines[i].trim().startsWith("/**")) break;
      if (block.length > 40) break;
      i--;
    }
    for (const line of block) {
      const m = line.match(/@param\s+(?:\{([^}]+)\}\s+)?(?:\[?([a-zA-Z0-9_$]+)(?:=[^\]]*)?\]?)\s*(.*)/);
      if (m) {
        map[m[2]] = {
          type: (m[1] || "").trim(),
          desc: (m[3] || "").replace(/\*\/\s*$/, "").trim()
        };
      }
    }
    return map;
  }

  function closeGasRunner() {
    activeGasRunnerState = null;
    const box = document.getElementById("localIdeGasRunnerBox");
    if (box) box.style.display = "none";
  }

  function getGasArgsStorageKey(scriptId, funcName) {
    return `myhome_ide_gas_args_${scriptId || "local"}_${funcName}`;
  }

  function openGasRunnerForFunction(tab, funcInfo) {
    const box = document.getElementById("localIdeGasRunnerBox");
    const titleEl = document.getElementById("localIdeGasRunnerTitle");
    const paramsEl = document.getElementById("localIdeGasRunnerParams");
    const resultEl = document.getElementById("localIdeGasRunnerResult");
    if (!box || !titleEl || !paramsEl) return;

    const scriptId = tab.gasScriptId || "";
    const params = Array.isArray(funcInfo.params) ? funcInfo.params : [];
    activeGasRunnerState = {
      scriptId,
      tabKey: tab.key,
      funcName: funcInfo.funcName,
      params
    };

    const sig = `${funcInfo.funcName}(${params.map((p) => p.name).join(", ")})`;
    titleEl.textContent = sig;
    if (resultEl) {
      resultEl.style.display = "none";
      resultEl.textContent = "";
      resultEl.classList.remove("is-error");
    }

    let savedValues = {};
    try {
      const raw = localStorage.getItem(getGasArgsStorageKey(scriptId, funcInfo.funcName));
      if (raw) savedValues = JSON.parse(raw) || {};
    } catch (_) {}

    paramsEl.innerHTML = "";
    if (params.length === 0) {
      paramsEl.innerHTML = `<div style="font-size:10.5px; color:#94a3b8; padding:2px 4px;">引数なし — そのまま「▶ 実行」を押せます</div>`;
    } else {
      params.forEach((p, idx) => {
        const row = document.createElement("div");
        row.className = "ide-gas-param-row";

        const label = document.createElement("div");
        label.className = "ide-gas-param-label";
        label.innerHTML = `<span>${escapeHtml(p.name)}</span><span class="ide-gas-param-type">${escapeHtml(p.typeHint)}</span>${p.description ? `<span class="ide-gas-param-desc" title="${escapeHtml(p.description)}">${escapeHtml(p.description)}</span>` : ""}`;
        row.appendChild(label);

        const initialVal = Object.prototype.hasOwnProperty.call(savedValues, p.name)
          ? savedValues[p.name]
          : p.defaultValue;

        let inputEl;
        if (p.typeHint === "boolean") {
          inputEl = document.createElement("select");
          inputEl.className = "ide-gas-param-input";
          inputEl.innerHTML = `<option value="true">true</option><option value="false">false</option>`;
          inputEl.value = String(initialVal).toLowerCase() === "false" ? "false" : "true";
        } else if (p.typeHint === "object" || p.typeHint === "array") {
          inputEl = document.createElement("textarea");
          inputEl.className = "ide-gas-param-input";
          inputEl.rows = 2;
          inputEl.placeholder = p.typeHint === "array" ? '例: ["a", "b"]' : '例: {"key": "value"}';
          inputEl.value = initialVal !== undefined && initialVal !== null ? String(initialVal) : "";
        } else if (p.typeHint === "number") {
          inputEl = document.createElement("input");
          inputEl.type = "number";
          inputEl.step = "any";
          inputEl.className = "ide-gas-param-input";
          inputEl.placeholder = "数値を入力...";
          inputEl.value = initialVal !== undefined && initialVal !== null ? String(initialVal) : "";
        } else {
          inputEl = document.createElement("input");
          inputEl.type = "text";
          inputEl.className = "ide-gas-param-input";
          inputEl.placeholder = p.typeHint === "string" ? "文字列を入力..." : "文字列・数値・true/false・JSON (自動判定)";
          inputEl.value = initialVal !== undefined && initialVal !== null ? String(initialVal) : "";
          inputEl.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              executeGasRunnerFunction().catch(() => {});
            }
          });
        }
        inputEl.setAttribute("data-param-idx", String(idx));
        inputEl.setAttribute("data-param-name", p.name);
        inputEl.setAttribute("data-param-type", p.typeHint);
        row.appendChild(inputEl);
        paramsEl.appendChild(row);
      });
    }

    box.style.display = "flex";
  }

  function convertParamInputValue(rawVal, typeHint) {
    const s = String(rawVal ?? "");
    if (typeHint === "boolean") return s === "true";
    if (typeHint === "number") {
      if (s.trim() === "") return 0;
      const n = Number(s);
      if (Number.isNaN(n)) throw new Error(`数値として解釈できません: ${s}`);
      return n;
    }
    if (typeHint === "object" || typeHint === "array") {
      if (s.trim() === "") return typeHint === "array" ? [] : {};
      return JSON.parse(s);
    }
    if (typeHint === "string") return s;
    // auto 判定
    const t = s.trim();
    if (t === "") return "";
    if (t === "true") return true;
    if (t === "false") return false;
    if (t === "null") return null;
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    if ((t.startsWith("{") && t.endsWith("}")) || (t.startsWith("[") && t.endsWith("]"))) {
      try { return JSON.parse(t); } catch (_) {}
    }
    return s;
  }

  async function executeGasRunnerFunction() {
    if (!activeGasRunnerState) return;
    const { scriptId, funcName, params } = activeGasRunnerState;
    const resultEl = document.getElementById("localIdeGasRunnerResult");
    const execBtn = document.getElementById("localIdeGasRunnerExecBtn");
    const devModeEl = document.getElementById("localIdeGasRunnerDevMode");

    if (!scriptId) {
      if (resultEl) {
        resultEl.style.display = "block";
        resultEl.classList.add("is-error");
        resultEl.textContent = "⚠️ Script ID が見つかりません（⚡ GAS モードからファイルを開いて実行してね）。";
      }
      return;
    }

    const inputs = Array.from(document.querySelectorAll("#localIdeGasRunnerParams [data-param-idx]"));
    const savedMap = {};
    const parameters = [];
    try {
      inputs.forEach((el) => {
        const pName = el.getAttribute("data-param-name") || "";
        const pType = el.getAttribute("data-param-type") || "auto";
        savedMap[pName] = el.value;
        parameters.push(convertParamInputValue(el.value, pType));
      });
    } catch (convErr) {
      if (resultEl) {
        resultEl.style.display = "block";
        resultEl.classList.add("is-error");
        resultEl.textContent = `⚠️ 引数変換エラー: ${convErr.message}`;
      }
      return;
    }

    try {
      localStorage.setItem(getGasArgsStorageKey(scriptId, funcName), JSON.stringify(savedMap));
    } catch (_) {}

    const devMode = devModeEl ? Boolean(devModeEl.checked) : true;
    if (execBtn) execBtn.disabled = true;
    if (resultEl) {
      resultEl.style.display = "block";
      resultEl.classList.remove("is-error");
      resultEl.textContent = `⏳ scripts.run 実行中: ${funcName}(${parameters.map((v) => JSON.stringify(v)).join(", ")}) ...`;
    }

    const t0 = performance.now();
    try {
      let resVal;
      if (window.MyHomeGasApi && typeof window.MyHomeGasApi.runFunctionDirect === "function") {
        resVal = await window.MyHomeGasApi.runFunctionDirect({
          scriptId,
          functionName: funcName,
          parameters,
          devMode
        });
      } else {
        const token = await getDriveAccessToken();
        const resp = await fetch(`https://script.googleapis.com/v1/scripts/${encodeURIComponent(scriptId)}:run`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ function: funcName, parameters, devMode })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error((data.error && data.error.message) || `HTTP ${resp.status}`);
        if (data.error) {
          const detail = data.error.details ? JSON.stringify(data.error.details, null, 2) : (data.error.message || "GAS実行エラー");
          throw new Error(detail);
        }
        resVal = data.response ? data.response.result : data;
      }

      const ms = Math.round(performance.now() - t0);
      const pretty = resVal === undefined
        ? "(戻り値なし / undefined)"
        : (typeof resVal === "string" ? resVal : JSON.stringify(resVal, null, 2));
      if (resultEl) {
        resultEl.classList.remove("is-error");
        resultEl.textContent = `✅ 実行成功 (${ms}ms):
${pretty}`;
      }
      if (window.myhomeGasApi && typeof window.myhomeGasApi.recordExecution === "function") {
        window.myhomeGasApi.recordExecution({
          scriptId,
          projectName: (activeGasRunnerState && activeGasRunnerState.projectName) || "",
          functionName: funcName,
          parameters,
          devMode,
          status: "ok",
          resultText: pretty,
          elapsedMs: ms,
          source: "local_ide"
        });
      }
      setStatus(`⚡ ${funcName}() 実行完了 (${ms}ms)`, true);
    } catch (err) {
      const ms = Math.round(performance.now() - t0);
      if (resultEl) {
        resultEl.classList.add("is-error");
        resultEl.textContent = `❌ 実行エラー (${ms}ms):
${err.message}`;
      }
      if (window.myhomeGasApi && typeof window.myhomeGasApi.recordExecution === "function") {
        window.myhomeGasApi.recordExecution({
          scriptId,
          projectName: (activeGasRunnerState && activeGasRunnerState.projectName) || "",
          functionName: funcName,
          parameters,
          devMode,
          status: "error",
          resultText: err.message,
          elapsedMs: ms,
          source: "local_ide"
        });
      }
      setStatus(`❌ GAS実行エラー: ${err.message}`, false);
    } finally {
      if (execBtn) execBtn.disabled = false;
    }
  }

  function renderOutline(tab) {
    const box = document.getElementById("localIdeOutlineList");
    if (!box) return;
    if (!tab || tab.viewKind === "image" || tab.viewKind === "pdf" || !tab.content) {
      box.innerHTML = `<span style="font-size:10.5px; color:#64748b;">アウトラインなし</span>`;
      closeGasRunner();
      return;
    }
    if (activeGasRunnerState && activeGasRunnerState.tabKey !== tab.key) {
      closeGasRunner();
    }

    const lines = tab.content.split(/\r?\n/);
    const items = [];
    const ext = getExt(tab.name);
    const isGasRunnable = tab.sourceType === "gas" && (tab.gasFileType === "SERVER_JS" || ext === "gs" || ext === "js");

    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if ((ext === "md" || tab.viewKind === "gdoc" || tab.viewKind === "gslide") && /^#{1,3}\s+/.test(trimmed)) {
        items.push({ line: idx + 1, label: trimmed });
      } else if (ext === "py" && /^(def|class)\s+([a-zA-Z0-9_]+)/.test(trimmed)) {
        items.push({ line: idx + 1, label: trimmed.replace(/:$/, "") });
      } else {
        const fnMatch = trimmed.match(/^(?:async\s+)?function\s+([a-zA-Z0-9_$]+)\s*\(([^)]*)\)/);
        if (fnMatch) {
          const funcName = fnMatch[1];
          const rawArgs = fnMatch[2].trim();
          const jsdocMap = extractJsdocParamsAbove(lines, idx);
          const params = rawArgs
            ? splitParamListSafe(rawArgs).map((rp) => inferParamTypeAndDefault(rp, jsdocMap[rp.split("=")[0].trim().replace(/^\.\.\./, "")]))
            : [];
          items.push({
            line: idx + 1,
            label: trimmed.split("{")[0].trim(),
            funcName,
            params,
            runnable: isGasRunnable && !funcName.startsWith("_")
          });
        } else if (/^(const|let|var)\s+([a-zA-Z0-9_$]+)\s*=\s*(async\s+)?\(/.test(trimmed)) {
          items.push({ line: idx + 1, label: trimmed.split("=")[0].trim() });
        }
      }
    });

    if (items.length === 0) {
      box.innerHTML = `<span style="font-size:10.5px; color:#64748b;">関数・見出しなし</span>`;
      return;
    }
    box.innerHTML = "";
    items.slice(0, 40).forEach((item) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "cmd-chip";
      if (item.runnable) {
        chip.title = `L${item.line}: クリックしてジャンプ＆引数入力テスト実行 (${item.funcName})`;
        chip.textContent = `▶ ${item.funcName}(${item.params.map((p) => p.name).join(", ")})`.slice(0, 38);
      } else {
        chip.textContent = `L${item.line}: ${item.label.slice(0, 32)}`;
      }
      chip.addEventListener("click", () => {
        if (tab.viewKind === "code") {
          postToEditor({ type: "cm_scroll_line", line: item.line });
        }
        if (item.runnable) {
          openGasRunnerForFunction(tab, item);
        }
      });
      box.appendChild(chip);
    });
  }

  // ==================== 全文検索 (ローカル / Drive 両対応) ====================
  async function runWorkspaceGrep() {
    const input = document.getElementById("localIdeGrepInput");
    const box = document.getElementById("localIdeGrepResults");
    const query = (input ? input.value : "").trim();
    if (!query) {
      driveSearchNodes = null;
      if (box) box.style.display = "none";
      renderTree();
      return;
    }

    if (ideSource === "drive") {
      setStatus(`🔎 Google Drive で「${query}」を検索中...`, null);
      try {
        const token = await getDriveAccessToken();
        const safeQ = query.replace(/'/g, "\\'");
        const q = encodeURIComponent(`(name contains '${safeQ}' or fullText contains '${safeQ}') and trashed = false`);
        const url = `${DRIVE_FILES_API}?q=${q}&fields=files(id,name,mimeType,modifiedTime,size,webViewLink)&orderBy=modifiedTime desc&pageSize=50`;
        const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
        const data = await resp.json();
        if (!resp.ok) throw new Error((data.error && data.error.message) || `HTTP ${resp.status}`);
        driveSearchNodes = Array.isArray(data.files) ? data.files : [];
        renderTree();
        setStatus(`🔎 Drive検索結果: ${driveSearchNodes.length}件`, true);
      } catch (err) {
        setStatus(`❌ Drive検索エラー: ${err.message}`, false);
      }
      return;
    }

    if (!rootDirHandle) {
      setStatus("⚠️ 先に「📂 フォルダを開く」でフォルダを選択してね。", false);
      return;
    }
    const qLower = query.toLowerCase();
    searchResults = [];
    setStatus(`🔎 「${query}」を全文検索中...`, null);

    async function walkGrep(dirHandle, parentPath) {
      for await (const [name, handle] of dirHandle.entries()) {
        if (searchResults.length >= 80) return;
        if (handle.kind === "directory") {
          if (hideIgnoredDirs && SKIP_DIRS.has(name)) continue;
          await walkGrep(handle, parentPath ? `${parentPath}/${name}` : name);
        } else {
          const ext = getExt(name);
          if (IMAGE_EXTS.has(ext) || BINARY_EXTS.has(ext)) continue;
          try {
            const file = await handle.getFile();
            if (file.size > 512 * 1024) continue;
            const text = await file.text();
            const lines = text.split(/\r?\n/);
            for (let i = 0; i < lines.length; i++) {
              if (lines[i].toLowerCase().includes(qLower)) {
                const path = parentPath ? `${parentPath}/${name}` : name;
                searchResults.push({ path, name, handle, line: i + 1, snippet: lines[i].trim().slice(0, 90) });
                if (searchResults.length >= 80) return;
              }
            }
          } catch (_) {}
        }
      }
    }

    await walkGrep(rootDirHandle, "");
    if (box) {
      box.style.display = "block";
      if (searchResults.length === 0) {
        box.innerHTML = `<div style="padding:6px; font-size:11px; color:#64748b;">「${escapeHtml(query)}」に一致する行はありませんでした。</div>`;
      } else {
        box.innerHTML = "";
        searchResults.forEach((hit) => {
          const item = document.createElement("div");
          item.className = "local-ide-grep-item";
          item.innerHTML = `<strong>${escapeHtml(hit.path)}:${hit.line}</strong> <span>${escapeHtml(hit.snippet)}</span>`;
          item.addEventListener("click", () => {
            openLocalFileNode({ path: hit.path, name: hit.name, kind: "file", handle: hit.handle }).catch(() => {});
          });
          box.appendChild(item);
        });
      }
    }
    setStatus(`🔎 全文検索完了: ${searchResults.length}件ヒット`, true);
  }

  // ==================== チャット連携 & HTMLプレビュー ====================
  function sendActiveFileToChat() {
    const tab = openTabs.find((t) => t.key === activeTabKey);
    if (!tab || !tab.content) {
      setStatus("⚠️ 先にテキスト/Docs/Slides/Sheetsのファイルを開いてね。", false);
      return;
    }
    const chatInput = document.getElementById("chatInput");
    if (!chatInput) return;
    const ext = getExt(tab.name) || "txt";
    chatInput.value = `📁 ファイル「${tab.path}」について確認・相談したいです：\n\n\`\`\`${ext}\n${tab.content.slice(0, 12000)}\n\`\`\``;
    const chatTabBtn = document.querySelector('.tab-btn[data-tab="chat"]');
    if (chatTabBtn) chatTabBtn.click();
    chatInput.focus();
  }

  function isRpaCandidateFilename(name) {
    const low = String(name || "").toLowerCase();
    if (low.endsWith(".mmd") || low.endsWith(".mermaid") || low.endsWith(".rpa.json")) return true;
    if ((low.includes("rpa") || low.includes("mermaid") || low.includes("macro")) &&
        (low.endsWith(".json") || low.endsWith(".txt") || low.endsWith(".md") || low.endsWith(".html") || low.endsWith(".gs") || low.endsWith(".js"))) {
      return true;
    }
    return false;
  }

  function isRpaContentLike(rawText) {
    const s = String(rawText || "");
    if (!s) return false;
    if (/(^|\n)\s*(flowchart|graph)\s+(TD|TB|LR|RL|BT)\b/i.test(s)) return true;
    if (/"steps"\s*:\s*\[/.test(s) && /"type"\s*:/.test(s)) return true;
    return false;
  }

  let ideRpaCleanupFn = null;
  function startIdeRpaStatusBridge(flowName) {
    if (typeof ideRpaCleanupFn === "function") {
      ideRpaCleanupFn();
      ideRpaCleanupFn = null;
    }
    const onStatus = (ev) => {
      const d = ev?.detail || {};
      if (!d.message) return;
      setStatus(`🎬 [${flowName}] ${d.message}`, d.ok);
    };
    const onDone = (ev) => {
      const d = ev?.detail || {};
      if (d.ok) {
        setStatus(`🎉 RPA「${flowName}」全${d.totalSteps || 0}ステップ完了！`, true);
      } else if (d.stopped) {
        setStatus(`⏹ RPA「${flowName}」を中断したよ（${d.completedSteps || 0}/${d.totalSteps || 0}）`, false);
      } else {
        setStatus(`⚠️ RPA「${flowName}」ステップ#${d.failedStep || "?"}で停止: ${d.message || "要素を確認してね"}`, false);
      }
      cleanup();
    };
    const cleanup = () => {
      window.removeEventListener("myhome:rpa-status", onStatus);
      window.removeEventListener("myhome:rpa-done", onDone);
      if (ideRpaCleanupFn === cleanup) ideRpaCleanupFn = null;
    };
    window.addEventListener("myhome:rpa-status", onStatus);
    window.addEventListener("myhome:rpa-done", onDone);
    ideRpaCleanupFn = cleanup;
  }

  function extractRpaCandidateFromTab(tab) {
    if (!tab || tab.viewKind !== "code") return null;
    const content = String(tab.content || "").trim();
    if (!content) return null;
    if (content.startsWith("{") || content.startsWith("[")) {
      try {
        const parsed = JSON.parse(content);
        const steps = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.steps) ? parsed.steps : null);
        if (steps && steps.length > 0) {
          return { name: (parsed && !Array.isArray(parsed) && parsed.name) ? parsed.name : tab.name, kind: "json", steps };
        }
      } catch (_) {}
    }
    let mermaidBody = content;
    const fenceMatch = content.match(/```(?:mermaid)?\s*\n([\s\S]*?)```/i);
    if (fenceMatch && fenceMatch[1]) {
      mermaidBody = fenceMatch[1].trim();
    } else {
      const commentMatch = content.match(/(?:<!--|\/\*)\s*((?:flowchart|graph)\s+[\s\S]*?)(?:-->|\*\/)/i);
      if (commentMatch && commentMatch[1]) {
        mermaidBody = commentMatch[1].trim();
      }
    }
    const isMermaid = isRpaCandidateFilename(tab.name) || /(^|\n)\s*(flowchart|graph)\s+/i.test(mermaidBody);
    if (isMermaid && mermaidBody) {
      return { name: tab.name, kind: "mermaid", mermaidBody };
    }
    return null;
  }

  window.myhomeLocalIdeApi = {
    getActiveRpaCandidate: () => {
      const tab = openTabs.find((t) => t.key === activeTabKey);
      return extractRpaCandidateFromTab(tab);
    }
  };

  async function runActiveTabAsRpa() {
    const tab = openTabs.find((t) => t.key === activeTabKey);
    if (!tab || tab.viewKind !== "code") {
      setStatus("⚠️ 実行できるテキスト系のRPAファイルを開いてね。", false);
      return;
    }
    const content = String(tab.content || "").trim();
    if (!content) {
      setStatus("⚠️ ファイルの中身が空だよ。", false);
      return;
    }

    // 1. JSON (steps配列を含むRPAレシピ) 判定
    if (content.startsWith("{") || content.startsWith("[")) {
      try {
        const parsed = JSON.parse(content);
        const steps = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.steps) ? parsed.steps : null);
        if (steps && steps.length > 0 && window.myhomeRpaApi && typeof window.myhomeRpaApi.setFlow === "function") {
          window.myhomeRpaApi.setFlow({
            name: (parsed && !Array.isArray(parsed) && parsed.name) ? parsed.name : tab.name,
            steps
          });
          startIdeRpaStatusBridge(tab.name);
          setStatus(`🎬 RPAレシピ「${tab.name}」(${steps.length}ステップ) 確認モーダルを表示中...`, true);
          if (typeof window.myhomeRpaApi.runAllRpaSteps === "function") {
            await window.myhomeRpaApi.runAllRpaSteps(false);
          }
          return;
        }
      } catch (_) {}
    }

    // 2. Mermaid RPA (.mmd / .mermaid / HTMLコメント・JSコメント内の flowchart/graph も抽出) 判定
    let mermaidBody = content;
    const fenceMatch = content.match(/```(?:mermaid)?\s*\n([\s\S]*?)```/i);
    if (fenceMatch && fenceMatch[1]) {
      mermaidBody = fenceMatch[1].trim();
    } else {
      const commentMatch = content.match(/(?:<!--|\/\*)\s*((?:flowchart|graph)\s+[\s\S]*?)(?:-->|\*\/)/i);
      if (commentMatch && commentMatch[1]) {
        mermaidBody = commentMatch[1].trim();
      }
    }
    const isMermaid = isRpaCandidateFilename(tab.name) || /(^|\n)\s*(flowchart|graph)\s+/i.test(mermaidBody);
    if (isMermaid && typeof window.runMermaidInRpa === "function") {
      startIdeRpaStatusBridge(tab.name);
      setStatus(`🎬 Mermaid RPA「${tab.name}」確認モーダルを表示中...`, true);
      window.runMermaidInRpa(mermaidBody, false, false);
      return;
    }

    setStatus("⚠️ RPAフロー（Mermaid flowchart/graph または steps 配列を含む JSON）ではないみたい。", false);
  }

  function previewActiveHtmlFile() {
    const tab = openTabs.find((t) => t.key === activeTabKey);
    if (!tab || tab.viewKind !== "code") {
      setStatus("⚠️ 先に HTML / SVG / Markdown ファイルを開いてね。", false);
      return;
    }
    editorSubMode = editorSubMode === "source" ? "both" : (editorSubMode === "both" ? "preview" : "both");
    applyEditorSubMode();
    setStatus(`📺 「${tab.name}」を${editorSubMode === "both" ? "ソース＋プレビュー両方" : "プレビュー"}モードで表示したよ！`, true);
  }

  function openPreviewInNewTab() {
    const tab = openTabs.find((t) => t.key === activeTabKey);
    if (!tab || tab.viewKind !== "code") return;
    const htmlStr = buildPreviewHtmlForTab(tab);
    const blob = new Blob([htmlStr], { type: "text/html; charset=utf-8" });
    const url = URL.createObjectURL(blob);
    if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url });
    } else {
      window.open(url, "_blank");
    }
    setStatus(`↗️ 「${tab.name}」を別タブで開いたよ！`, true);
  }

  // ==================== レイアウトモード切替 ====================
  function applyViewMode() {
    const grid = document.getElementById("localIdeMainGrid");
    if (!grid) return;
    grid.classList.remove("mode-split", "mode-tree", "mode-editor");
    grid.classList.add(`mode-${viewMode}`);
    document.querySelectorAll(".local-ide-mode-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-ide-mode") === viewMode);
    });
  }

  // ==================== CodeMirror / Preview iframe メッセージ受信 ====================
  window.addEventListener("message", (event) => {
    const msg = event.data;
    if (!msg || typeof msg !== "object") return;

    const prevFrame = document.getElementById("localIdeHtmlPreviewFrame");
    if (prevFrame && event.source === prevFrame.contentWindow) {
      if (msg.type === "MYHOME_SANDBOX_READY") {
        const tab = openTabs.find((t) => t.key === activeTabKey);
        if (editorSubMode === "preview" || editorSubMode === "both") {
          renderHtmlPreviewPane(tab || null);
        }
      }
      return;
    }

    const frame = document.getElementById("localIdeCodeMirrorFrame");
    if (!frame || event.source !== frame.contentWindow) return;

    if (msg.type === "cm_change") {
      const tab = openTabs.find((t) => t.key === activeTabKey);
      if (tab && tab.viewKind === "code") {
        tab.content = String(msg.code || "");
        const nowDirty = tab.content !== tab.savedContent;
        if (tab.dirty !== nowDirty) {
          tab.dirty = nowDirty;
          renderTabs();
        }
        renderOutline(tab);
        if (editorSubMode === "preview" || editorSubMode === "both") {
          clearTimeout(previewDebounceTimer);
          previewDebounceTimer = setTimeout(() => {
            renderHtmlPreviewPane(tab);
          }, 250);
        }
      }
    } else if (msg.type === "cm_save") {
      saveActiveFile().catch(() => {});
    } else if (msg.type === "cm_ready") {
      const tab = openTabs.find((t) => t.key === activeTabKey);
      syncEditorFromActiveTab(tab || null);
    }
  });

  // ==================== 初期化 ====================
  // ==================== D&D アップロード・名前変更・移動 ====================
  function clearDropHighlights() {
    document.querySelectorAll(".ide-drop-target").forEach((el) => el.classList.remove("ide-drop-target"));
    document.getElementById("localIdeTreeList")?.classList.remove("ide-drop-active");
  }

  function hasDroppedFiles(ev) {
    const dt = ev.dataTransfer;
    if (!dt) return false;
    if (dt.files && dt.files.length > 0) return true;
    const types = Array.from(dt.types || []);
    return types.includes("Files");
  }

  async function collectDroppedEntries(dataTransfer) {
    const collected = [];
    const items = dataTransfer && dataTransfer.items ? Array.from(dataTransfer.items) : [];
    const entries = items.map((it) => (typeof it.webkitGetAsEntry === "function" ? it.webkitGetAsEntry() : null)).filter(Boolean);

    if (entries.length > 0) {
      async function walkEntry(entry, prefix) {
        if (entry.isFile) {
          const file = await new Promise((resolve, reject) => entry.file(resolve, reject));
          const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
          collected.push({ file, relPath });
        } else if (entry.isDirectory) {
          const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
          const reader = entry.createReader();
          while (true) {
            const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
            if (!batch || batch.length === 0) break;
            for (const child of batch) {
              await walkEntry(child, nextPrefix);
            }
          }
        }
      }
      for (const entry of entries) {
        await walkEntry(entry, "");
      }
      return collected;
    }

    const files = dataTransfer && dataTransfer.files ? Array.from(dataTransfer.files) : [];
    for (const f of files) {
      const rel = f.webkitRelativePath || f.name;
      collected.push({ file: f, relPath: rel });
    }
    return collected;
  }

  async function getLocalDirHandleByPath(dirPath) {
    if (!rootDirHandle) throw new Error("ローカルフォルダが開かれていません");
    if (!dirPath) return rootDirHandle;
    let cur = rootDirHandle;
    const parts = dirPath.split("/").filter(Boolean);
    for (const seg of parts) {
      cur = await cur.getDirectoryHandle(seg, { create: false });
    }
    return cur;
  }

  async function uploadItemsToLocal(items, targetDirPath) {
    if (!rootDirHandle) {
      setStatus("⚠️ 先に「📂 フォルダを開く」でフォルダを選択してね。", false);
      return;
    }
    if (!items || items.length === 0) return;
    const baseDirHandle = await getLocalDirHandleByPath(targetDirPath || "");
    setStatus(`⏳ ローカルへ ${items.length}件 アップロード中...`, null);

    let count = 0;
    for (const item of items) {
      const parts = String(item.relPath || item.file.name).split("/").filter(Boolean);
      if (parts.length === 0) continue;
      const fileName = parts.pop();
      let dirHandle = baseDirHandle;
      for (const seg of parts) {
        dirHandle = await dirHandle.getDirectoryHandle(seg, { create: true });
      }
      const fh = await dirHandle.getFileHandle(fileName, { create: true });
      const writable = await fh.createWritable();
      await writable.write(item.file);
      await writable.close();
      count++;
    }
    if (targetDirPath) localExpandedPaths.add(targetDirPath);
    await refreshLocalTree();
    setStatus(`📥 ローカル (${targetDirPath || "ルート"}) へ ${count}件 アップロード完了！`, true);
  }

  async function ensureDriveSubfolder(parentId, folderName, token, folderCache) {
    const cacheKey = `${parentId}::${folderName}`;
    if (folderCache.has(cacheKey)) return folderCache.get(cacheKey);

    // 既存検索
    const q = encodeURIComponent(`'${parentId}' in parents and name = '${folderName.replace(/'/g, "\\'")}' and mimeType = '${MIME_FOLDER}' and trashed = false`);
    const findResp = await fetch(`${DRIVE_FILES_API}?q=${q}&fields=files(id,name,mimeType,parents)`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const findData = await findResp.json().catch(() => ({}));
    if (findResp.ok && Array.isArray(findData.files) && findData.files.length > 0) {
      const id = findData.files[0].id;
      folderCache.set(cacheKey, id);
      return id;
    }

    const createResp = await fetch(DRIVE_FILES_API, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ name: folderName, mimeType: MIME_FOLDER, parents: [parentId] })
    });
    const created = await createResp.json().catch(() => ({}));
    if (!createResp.ok) throw new Error((created.error && created.error.message) || `フォルダ作成HTTP ${createResp.status}`);
    folderCache.set(cacheKey, created.id);
    return created.id;
  }

  async function reloadDriveFolderChildren(folderId) {
    const files = await fetchDriveChildren(folderId);
    const isRoot = folderId === driveRootId || folderId === "root";
    const parentDepth = isRoot ? -1 : ((driveNodesById.get(folderId)?.depth) ?? 0);
    const childIds = [];
    files.forEach((f) => {
      const existing = driveNodesById.get(f.id);
      driveNodesById.set(f.id, {
        ...f,
        depth: parentDepth + 1,
        childrenLoaded: existing ? existing.childrenLoaded : false,
        childIds: existing ? existing.childIds : []
      });
      childIds.push(f.id);
    });
    if (isRoot) {
      driveRootChildIds = childIds;
    } else {
      const pNode = driveNodesById.get(folderId);
      if (pNode) {
        pNode.childrenLoaded = true;
        pNode.childIds = childIds;
        driveExpandedIds.add(folderId);
      }
    }
    renderTree();
  }

  async function uploadItemsToDrive(items, targetFolderId) {
    if (!items || items.length === 0) return;
    const token = await getDriveAccessToken();
    const rootTarget = targetFolderId || selectedDriveFolderId || driveRootId || "root";
    setStatus(`☁️ Google Drive へ ${items.length}件 アップロード中...`, null);

    const folderCache = new Map();
    let count = 0;
    for (const item of items) {
      const parts = String(item.relPath || item.file.name).split("/").filter(Boolean);
      if (parts.length === 0) continue;
      const fileName = parts.pop();
      let curParent = rootTarget;
      for (const seg of parts) {
        curParent = await ensureDriveSubfolder(curParent, seg, token, folderCache);
      }
      await uploadNewDriveTextFile(fileName, item.file, curParent, token, item.file.type || "application/octet-stream");
      count++;
    }
    await reloadDriveFolderChildren(rootTarget);
    setStatus(`☁️ Drive へ ${count}件 アップロード完了！`, true);
  }

  async function handleExternalDropToLocal(ev, targetDirPath) {
    const items = await collectDroppedEntries(ev.dataTransfer);
    await uploadItemsToLocal(items, targetDirPath);
  }

  async function handleExternalDropToDrive(ev, targetFolderId) {
    const items = await collectDroppedEntries(ev.dataTransfer);
    await uploadItemsToDrive(items, targetFolderId);
  }

  async function uploadItemsToGas(items, targetProjOverride = null, folderPrefixOverride = null) {
    if (!items || items.length === 0) return;
    const targetProj = targetProjOverride || gasProjects.find((p) => p.id === selectedGasProjectId) || gasProjects[0];
    if (!targetProj) {
      setStatus("⚠️ 先に「⚡ GAS読込」でプロジェクト一覧を読み込んでね。", false);
      return;
    }
    const folderPrefix = folderPrefixOverride !== null
      ? normalizeGasPath(folderPrefixOverride)
      : (selectedGasFolderPath && selectedGasFolderPath.startsWith(`${targetProj.id}:`)
        ? selectedGasFolderPath.slice(targetProj.id.length + 1)
        : "");
    setStatus(`⏳ GAS「${targetProj.name}」へ ${items.length} 件のファイルを追加中...`, null);
    let files = gasFilesByProjectId.get(targetProj.id);
    if (!files) files = await fetchGasProjectFiles(targetProj.id);
    const updatedFiles = [...files];
    let lastCreatedMeta = null;
    for (const it of items) {
      const rawName = normalizeGasPath(it.relPath || (it.file && it.file.name) || "added_file.gs");
      if (!rawName) continue;
      const targetPath = folderPrefix ? `${folderPrefix}/${rawName}` : rawName;
      let { baseName, type } = gasBaseNameAndType(targetPath);
      const lowPath = targetPath.toLowerCase();
      // GAS API は appsscript.json 以外の JSON タイプや非JS拡張子を弾くため HTML コンテナへ安全格納
      if ((type === "JSON" && baseName !== "appsscript") || (!lowPath.endsWith(".gs") && !lowPath.endsWith(".js") && !lowPath.endsWith(".html") && !lowPath.endsWith(".htm") && baseName !== "appsscript")) {
        baseName = targetPath;
        type = "HTML";
      }
      const text = await it.file.text();
      const idx = updatedFiles.findIndex((f) => f.name === baseName && f.type === type);
      const entry = { name: baseName, type, source: text };
      if (idx >= 0) updatedFiles[idx] = entry;
      else updatedFiles.push(entry);
      lastCreatedMeta = entry;
    }
    const token = await getDriveAccessToken();
    const resp = await fetch(`${GAS_PROJECTS_API}/${encodeURIComponent(targetProj.id)}/content`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ files: updatedFiles })
    });
    const d = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error((d.error && d.error.message) || `GAS追加 HTTP ${resp.status}`);
    const savedFiles = Array.isArray(d.files) ? d.files : updatedFiles;
    gasFilesByProjectId.set(targetProj.id, savedFiles);
    gasExpandedProjectIds.add(targetProj.id);
    if (lastCreatedMeta) expandGasParentFolders(targetProj.id, lastCreatedMeta.name);
    selectedGasProjectId = targetProj.id;
    renderTree();
    if (lastCreatedMeta) {
      const created = savedFiles.find((f) => f.name === lastCreatedMeta.name && f.type === lastCreatedMeta.type) || lastCreatedMeta;
      await openGasFileNode(targetProj, created);
    }
    setStatus(`✅ GAS「${targetProj.name}」に ${items.length} 件のファイルを追加したよ！`, true);
  }

  async function handleExternalDropToGas(ev, targetProjOverride = null, folderPrefixOverride = null) {
    const items = await collectDroppedEntries(ev.dataTransfer);
    await uploadItemsToGas(items, targetProjOverride, folderPrefixOverride);
  }

  // ==================== インライン操作バー（名前変更・移動） ====================
  function closeActionBar() {
    actionBarState = null;
    const bar = document.getElementById("localIdeActionBar");
    if (bar) {
      bar.style.display = "none";
      bar.innerHTML = "";
    }
  }

  function openRenameActionBar(target) {
    const bar = document.getElementById("localIdeActionBar");
    if (!bar) return;
    actionBarState = { mode: "rename", target };
    const labelIcon = target.kind === "dir" ? "📁" : "📄";
    bar.style.display = "flex";
    bar.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
        <span style="font-weight:700; color:#0f766e;">✏️ 名前変更 (${labelIcon})</span>
        <button type="button" id="localIdeActionCancelBtn" class="btn btn-sub btn-xs" style="padding:1px 5px; font-size:10px;">✕</button>
      </div>
      <div style="display:flex; gap:4px; align-items:center;">
        <input id="localIdeRenameInput" type="text" value="${escapeHtml(target.name)}" style="flex:1;" />
        <button type="button" id="localIdeActionOkBtn" class="btn btn-teal btn-xs">変更</button>
      </div>
    `;
    const inputEl = document.getElementById("localIdeRenameInput");
    const okBtn = document.getElementById("localIdeActionOkBtn");
    document.getElementById("localIdeActionCancelBtn")?.addEventListener("click", closeActionBar);

    const submitRename = async () => {
      const nextName = (inputEl?.value || "").trim().replace(/[\\/]/g, "");
      if (!nextName || nextName === target.name) {
        closeActionBar();
        return;
      }
      if (okBtn) okBtn.disabled = true;
      try {
        if (target.source === "drive") await renameDriveNode(target, nextName);
        else await renameLocalNode(target, nextName);
        closeActionBar();
      } catch (err) {
        setStatus(`❌ 名前変更エラー: ${err.message}`, false);
        if (okBtn) okBtn.disabled = false;
      }
    };
    okBtn?.addEventListener("click", submitRename);
    inputEl?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); submitRename(); }
      if (e.key === "Escape") { e.preventDefault(); closeActionBar(); }
    });
    setTimeout(() => { inputEl?.focus(); inputEl?.select(); }, 20);
  }

  function openMoveActionBar(target) {
    const bar = document.getElementById("localIdeActionBar");
    if (!bar) return;
    actionBarState = { mode: "move", target };

    const options = [];
    if (target.source === "local") {
      options.push({ value: "", label: "🏠 ルート直下 (/)" });
      localTreeNodes
        .filter((n) => n.kind === "dir" && n.path !== target.path && !n.path.startsWith(target.path + "/"))
        .forEach((d) => options.push({ value: d.path, label: `📁 ${d.path}` }));
    } else {
      const rId = driveRootId || "root";
      options.push({ value: rId, label: "🏠 マイドライブ直下" });
      const excluded = collectDriveSubtreeIds(target.id);
      driveNodesById.forEach((n) => {
        if (n.mimeType === MIME_FOLDER && !excluded.has(n.id)) {
          const indent = "　".repeat(Math.min(n.depth || 0, 4));
          options.push({ value: n.id, label: `${indent}📁 ${n.name}` });
        }
      });
    }

    const optHtml = options.map((o) => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`).join("");
    bar.style.display = "flex";
    bar.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
        <span style="font-weight:700; color:#0f766e; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">📦 移動: ${escapeHtml(target.name)}</span>
        <button type="button" id="localIdeActionCancelBtn" class="btn btn-sub btn-xs" style="padding:1px 5px; font-size:10px;">✕</button>
      </div>
      <div style="display:flex; gap:4px; align-items:center;">
        <select id="localIdeMoveSelect" style="flex:1;">${optHtml}</select>
        <button type="button" id="localIdeActionOkBtn" class="btn btn-teal btn-xs">移動</button>
      </div>
    `;
    const selEl = document.getElementById("localIdeMoveSelect");
    const okBtn = document.getElementById("localIdeActionOkBtn");
    document.getElementById("localIdeActionCancelBtn")?.addEventListener("click", closeActionBar);

    okBtn?.addEventListener("click", async () => {
      const destVal = selEl ? selEl.value : "";
      if (okBtn) okBtn.disabled = true;
      try {
        if (target.source === "drive") await moveDriveNode(target, destVal);
        else await moveLocalNode(target, destVal);
        closeActionBar();
      } catch (err) {
        setStatus(`❌ 移動エラー: ${err.message}`, false);
        if (okBtn) okBtn.disabled = false;
      }
    });
  }

  function collectDriveSubtreeIds(rootId) {
    const set = new Set([rootId]);
    const queue = [rootId];
    while (queue.length > 0) {
      const cur = queue.shift();
      const node = driveNodesById.get(cur);
      if (node && Array.isArray(node.childIds)) {
        node.childIds.forEach((cid) => {
          if (!set.has(cid)) {
            set.add(cid);
            queue.push(cid);
          }
        });
      }
    }
    return set;
  }

  // ==================== ローカル リネーム＆移動 ====================
  async function existsLocalEntry(parentDirHandle, name) {
    try { await parentDirHandle.getFileHandle(name, { create: false }); return true; } catch (_) {}
    try { await parentDirHandle.getDirectoryHandle(name, { create: false }); return true; } catch (_) {}
    return false;
  }

  async function copyLocalFileToDir(srcFileHandle, destParentHandle, destName) {
    const file = await srcFileHandle.getFile();
    const newFh = await destParentHandle.getFileHandle(destName, { create: true });
    const writable = await newFh.createWritable();
    await writable.write(file);
    await writable.close();
    return newFh;
  }

  async function copyLocalDirRecursive(srcDirHandle, destParentHandle, destName) {
    const newDir = await destParentHandle.getDirectoryHandle(destName, { create: true });
    for await (const [entryName, entryHandle] of srcDirHandle.entries()) {
      if (entryHandle.kind === "file") {
        await copyLocalFileToDir(entryHandle, newDir, entryName);
      } else if (entryHandle.kind === "directory") {
        await copyLocalDirRecursive(entryHandle, newDir, entryName);
      }
    }
    return newDir;
  }

  function updateLocalTabPathsPrefix(oldPath, newPath, isDir, newHandle = null) {
    openTabs.forEach((tab) => {
      if (tab.sourceType !== "local") return;
      if (!isDir && tab.path === oldPath) {
        tab.path = newPath;
        tab.name = newPath.split("/").pop();
        const nextKey = `local:${newPath}`;
        if (activeTabKey === tab.key) activeTabKey = nextKey;
        tab.key = nextKey;
        if (newHandle) tab.handle = newHandle;
      } else if (isDir && (tab.path === oldPath || tab.path.startsWith(oldPath + "/"))) {
        const updatedPath = newPath + tab.path.slice(oldPath.length);
        tab.path = updatedPath;
        const nextKey = `local:${updatedPath}`;
        if (activeTabKey === tab.key) activeTabKey = nextKey;
        tab.key = nextKey;
      }
    });
    if (isDir) {
      const nextExpanded = new Set();
      localExpandedPaths.forEach((p) => {
        if (p === oldPath || p.startsWith(oldPath + "/")) nextExpanded.add(newPath + p.slice(oldPath.length));
        else nextExpanded.add(p);
      });
      localExpandedPaths = nextExpanded;
      if (selectedLocalDirPath === oldPath || selectedLocalDirPath.startsWith(oldPath + "/")) {
        selectedLocalDirPath = newPath + selectedLocalDirPath.slice(oldPath.length);
      }
    }
  }

  async function renameLocalNode(target, newName) {
    if (!rootDirHandle) throw new Error("ローカルフォルダが開かれていません");
    const parentHandle = await getLocalDirHandleByPath(target.parentPath || "");
    if (await existsLocalEntry(parentHandle, newName)) {
      throw new Error(`「${newName}」は既に存在します`);
    }
    const oldPath = target.path;
    const newPath = target.parentPath ? `${target.parentPath}/${newName}` : newName;

    let newHandle = null;
    if (target.kind === "file") {
      newHandle = await copyLocalFileToDir(target.handle, parentHandle, newName);
      await parentHandle.removeEntry(target.name);
    } else {
      newHandle = await copyLocalDirRecursive(target.handle, parentHandle, newName);
      await parentHandle.removeEntry(target.name, { recursive: true });
    }
    updateLocalTabPathsPrefix(oldPath, newPath, target.kind === "dir", newHandle);
    await refreshLocalTree();
    renderTabs();
    setStatus(`✏️ 「${target.name}」→「${newName}」へ名前変更しました！`, true);
  }

  async function moveLocalNode(target, destDirPath) {
    if (!rootDirHandle) throw new Error("ローカルフォルダが開かれていません");
    const cleanDest = destDirPath || "";
    if ((target.parentPath || "") === cleanDest) return;
    if (target.kind === "dir" && (cleanDest === target.path || cleanDest.startsWith(target.path + "/"))) {
      throw new Error("自分自身や配下のフォルダには移動できません");
    }

    const srcParentHandle = await getLocalDirHandleByPath(target.parentPath || "");
    const destParentHandle = await getLocalDirHandleByPath(cleanDest);
    if (await existsLocalEntry(destParentHandle, target.name)) {
      throw new Error(`移動先に「${target.name}」が既に存在します`);
    }

    const oldPath = target.path;
    const newPath = cleanDest ? `${cleanDest}/${target.name}` : target.name;
    let newHandle = null;
    if (target.kind === "file") {
      newHandle = await copyLocalFileToDir(target.handle, destParentHandle, target.name);
      await srcParentHandle.removeEntry(target.name);
    } else {
      newHandle = await copyLocalDirRecursive(target.handle, destParentHandle, target.name);
      await srcParentHandle.removeEntry(target.name, { recursive: true });
    }
    if (cleanDest) localExpandedPaths.add(cleanDest);
    updateLocalTabPathsPrefix(oldPath, newPath, target.kind === "dir", newHandle);
    await refreshLocalTree();
    renderTabs();
    setStatus(`📦 「${target.name}」を「${cleanDest || "ルート"}」へ移動しました！`, true);
  }

  // ==================== Google Drive リネーム＆移動 ====================
  async function renameDriveNode(target, newName) {
    const token = await getDriveAccessToken();
    const resp = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(target.id)}?fields=id,name,mimeType,modifiedTime,parents,webViewLink`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error((data.error && data.error.message) || `Drive HTTP ${resp.status}`);

    const cached = driveNodesById.get(target.id);
    if (cached) {
      cached.name = data.name || newName;
      if (data.modifiedTime) cached.modifiedTime = data.modifiedTime;
    }
    openTabs.forEach((t) => {
      if (t.sourceType === "drive" && t.driveId === target.id) {
        t.name = data.name || newName;
        t.path = data.name || newName;
      }
    });
    renderTree();
    renderTabs();
    setStatus(`☁️ 「${target.name}」→「${newName}」へ名前変更しました！`, true);
  }

  async function moveDriveNode(target, destFolderId) {
    const destId = destFolderId || driveRootId || "root";
    const oldParents = Array.isArray(target.parents) ? target.parents.filter(Boolean) : [];
    if (oldParents.includes(destId)) return;

    if (target.kind === "dir") {
      const subtree = collectDriveSubtreeIds(target.id);
      if (subtree.has(destId)) {
        throw new Error("自分自身や配下のフォルダには移動できません");
      }
    }

    const token = await getDriveAccessToken();
    const params = new URLSearchParams({
      addParents: destId,
      fields: "id,name,mimeType,modifiedTime,parents,webViewLink"
    });
    if (oldParents.length > 0) params.set("removeParents", oldParents.join(","));

    const resp = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(target.id)}?${params.toString()}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({})
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error((data.error && data.error.message) || `Drive HTTP ${resp.status}`);

    // ローカルキャッシュ更新
    driveRootChildIds = driveRootChildIds.filter((id) => id !== target.id);
    oldParents.forEach((pid) => {
      const pNode = driveNodesById.get(pid);
      if (pNode && Array.isArray(pNode.childIds)) {
        pNode.childIds = pNode.childIds.filter((id) => id !== target.id);
      }
    });

    const node = driveNodesById.get(target.id);
    const isDestRoot = destId === driveRootId || destId === "root";
    if (node) {
      node.parents = data.parents || [destId];
      node.depth = isDestRoot ? 0 : ((driveNodesById.get(destId)?.depth ?? 0) + 1);
    }
    if (isDestRoot) {
      driveRootChildIds.unshift(target.id);
    } else {
      const destNode = driveNodesById.get(destId);
      if (destNode) {
        destNode.childIds = [target.id, ...(destNode.childIds || [])];
        driveExpandedIds.add(destId);
      }
    }

    renderTree();
    const destLabel = isDestRoot ? "マイドライブ" : (driveNodesById.get(destId)?.name || destId);
    setStatus(`☁️ 「${target.name}」を「${destLabel}」へ移動しました！`, true);
  }


  // ==================== GenAI ファイル修正・保存 & 新規作成 (v4.0.59) ====================
  let aiPanelMode = "edit"; // 'edit' | 'create'
  let aiPendingCode = null; // { mode, code, targetTabKey, targetFilename }

  function extractCodeFromAiReply(rawText) {
    const text = String(rawText || "").trim();
    if (!text) return "";
    const blocks = [];
    const re = /```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)```/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      if (m[1] && m[1].trim()) blocks.push(m[1]);
    }
    if (blocks.length > 0) {
      // 最も長いコードブロックを本体として採用
      blocks.sort((a, b) => b.length - a.length);
      return blocks[0].replace(/\s+$/, "") + "\n";
    }
    return text;
  }

  function suggestDefaultAiFilename() {
    if (ideSource === "gas") {
      const folderPart = selectedGasFolderPath && selectedGasFolderPath.includes(":")
        ? selectedGasFolderPath.split(":").slice(1).join(":")
        : "";
      return folderPart ? `${folderPart}/new_ai_module.gs` : "new_ai_module.gs";
    }
    if (ideSource === "local" && selectedLocalDirPath) {
      return `${selectedLocalDirPath}/new_ai_script.js`;
    }
    return "new_ai_note.md";
  }

  function refreshAiProviderBadge() {
    const badge = document.getElementById("localIdeAiProviderBadge");
    if (!badge) return;
    if (window.myhomePanelApi && typeof window.myhomePanelApi.getAiProviderLabel === "function") {
      badge.textContent = window.myhomePanelApi.getAiProviderLabel();
    } else {
      badge.textContent = "";
    }
  }

  function setAiPanelMode(mode) {
    aiPanelMode = mode === "create" ? "create" : "edit";
    document.querySelectorAll(".local-ide-ai-mode-btn").forEach((btn) => {
      const active = btn.getAttribute("data-ai-mode") === aiPanelMode;
      btn.classList.toggle("active", active);
      btn.classList.toggle("btn-primary", active);
      btn.classList.toggle("btn-sub", !active);
    });
    const createRow = document.getElementById("localIdeAiCreateRow");
    const fnInput = document.getElementById("localIdeAiFilenameInput");
    const promptInput = document.getElementById("localIdeAiPromptInput");
    if (createRow) createRow.style.display = aiPanelMode === "create" ? "flex" : "none";
    if (aiPanelMode === "create" && fnInput && !fnInput.value.trim()) {
      fnInput.value = suggestDefaultAiFilename();
    }
    if (promptInput) {
      promptInput.placeholder = aiPanelMode === "create"
        ? "✨ 作りたいファイルの内容を指示（例: スプレッドシートの重複行を削除するGAS関数を作って）"
        : "🤖 開いているファイルへの修正指示（例: エラー処理とJSDocを追加して）";
    }
  }

  function toggleAiBox(forceOpen = null) {
    const box = document.getElementById("localIdeAiBox");
    if (!box) return;
    const willOpen = forceOpen !== null ? forceOpen : (box.style.display === "none" || !box.style.display);
    box.style.display = willOpen ? "flex" : "none";
    if (willOpen) {
      refreshAiProviderBadge();
      const tab = openTabs.find((t) => t.key === activeTabKey);
      setAiPanelMode(tab && tab.viewKind === "code" ? "edit" : "create");
    }
  }

  function showAiPreview(code, summaryText, meta) {
    aiPendingCode = { code, ...meta };
    const prevBox = document.getElementById("localIdeAiPreviewBox");
    const sumEl = document.getElementById("localIdeAiPreviewSummary");
    const codeEl = document.getElementById("localIdeAiPreviewCode");
    if (sumEl) sumEl.textContent = summaryText;
    if (codeEl) codeEl.textContent = code;
    if (prevBox) prevBox.style.display = "flex";
  }

  function clearAiPreview() {
    aiPendingCode = null;
    const prevBox = document.getElementById("localIdeAiPreviewBox");
    const codeEl = document.getElementById("localIdeAiPreviewCode");
    if (prevBox) prevBox.style.display = "none";
    if (codeEl) codeEl.textContent = "";
  }

  async function runIdeAiGeneration() {
    if (!window.myhomePanelApi || typeof window.myhomePanelApi.callAiForIde !== "function") {
      setStatus("❌ AI連携ブリッジが見つかりません。", false);
      return;
    }
    const promptInput = document.getElementById("localIdeAiPromptInput");
    const runBtn = document.getElementById("localIdeAiRunBtn");
    const userInstruction = (promptInput ? promptInput.value : "").trim();
    if (!userInstruction) {
      setStatus("⚠️ AIへの指示を入力してね。", false);
      return;
    }

    const tab = openTabs.find((t) => t.key === activeTabKey);
    if (aiPanelMode === "edit" && (!tab || tab.viewKind !== "code")) {
      setStatus("⚠️ 修正するコードファイルを先に開くか、「✨ AIで新規作成」に切り替えてね。", false);
      return;
    }

    const targetFilename = aiPanelMode === "create"
      ? ((document.getElementById("localIdeAiFilenameInput")?.value || "").trim() || suggestDefaultAiFilename())
      : tab.name;

    const wbsContextBlock = buildIdeWbsAiContext();
    let promptText = "";
    if (aiPanelMode === "edit") {
      promptText = [
        "あなたはプロフェッショナルなエンジニアです。以下のファイルを指示に従って修正し、**修正後のファイル全体の完全なコード**のみを1つのコードブロック（```）で出力してください。",
        "・省略（`// ... 既存のコード ...` 等）は絶対にせず、そのまま保存して動く完全なコードを出力すること。",
        `・対象ファイル: ${tab.path} (${tab.sourceType})`,
        `・修正指示: ${userInstruction}`,
        "",
        wbsContextBlock,
        "【現在のコード】",
        "```",
        tab.content,
        "```"
      ].join("\n");
    } else {
      const envHint = ideSource === "gas" ? "Google Apps Script (.gs / .html)" : (ideSource === "drive" ? "Google Drive" : "ローカルプロジェクト");
      promptText = [
        "あなたはプロフェッショナルなエンジニアです。以下の条件で新規ファイルを作成し、**ファイル全体の完全なコード**のみを1つのコードブロック（```）で出力してください。",
        "・省略はせず、そのまま保存して動く完全なコードを出力すること。",
        `・作成先環境: ${envHint}`,
        `・ファイル名: ${targetFilename}`,
        `・作成内容: ${userInstruction}`,
        "",
        wbsContextBlock
      ].join("\n");
    }

    if (runBtn) runBtn.disabled = true;
    setStatus("🤖 GenAIがコードを生成中...", null);
    try {
      const reply = await window.myhomePanelApi.callAiForIde(promptText);
      const generatedCode = extractCodeFromAiReply(reply);
      if (!generatedCode) throw new Error("AIから有効なコードが返りませんでした。");
      const lineCount = generatedCode.split(/\r?\n/).length;
      const summary = aiPanelMode === "edit"
        ? `✏️ 修正案を生成しました (${tab.name}: ${lineCount}行)`
        : `✨ 新規ファイル案を生成しました (${targetFilename}: ${lineCount}行)`;
      showAiPreview(generatedCode, summary, {
        mode: aiPanelMode,
        targetTabKey: tab ? tab.key : "",
        targetFilename
      });
      setStatus(`🤖 ${summary}`, true);
    } catch (err) {
      setStatus(`❌ AI生成エラー: ${err.message}`, false);
    } finally {
      if (runBtn) runBtn.disabled = false;
    }
  }

  function importLastChatCodeToAiPreview() {
    const raw = typeof window.myhomeGetLastReply === "function" ? window.myhomeGetLastReply() : "";
    if (!raw) {
      setStatus("⚠️ チャットの直近返信がまだありません。", false);
      return;
    }
    const code = extractCodeFromAiReply(raw);
    if (!code) {
      setStatus("⚠️ 直前のチャット返信にコードが見つかりませんでした。", false);
      return;
    }
    const tab = openTabs.find((t) => t.key === activeTabKey);
    const targetFilename = aiPanelMode === "create"
      ? ((document.getElementById("localIdeAiFilenameInput")?.value || "").trim() || suggestDefaultAiFilename())
      : (tab ? tab.name : suggestDefaultAiFilename());
    const effectiveMode = (aiPanelMode === "edit" && tab && tab.viewKind === "code") ? "edit" : "create";
    showAiPreview(code, `💬 直前チャット返信から取り込み (${code.split(/\r?\n/).length}行)`, {
      mode: effectiveMode,
      targetTabKey: tab ? tab.key : "",
      targetFilename
    });
    setStatus("💬 直前のチャット返信コードを取り込みました！内容を確認して「反映」を押してね。", true);
  }

  async function createAiGeneratedFileInCurrentSource(filename, content) {
    if (ideSource === "github") {
      if (!window.myhomeGithubPad) throw new Error("GitHub Pad が読み込まれていません。");
      const res = await window.myhomeGithubPad.createNewFileInGithub(filename, content);
      if (!res) throw new Error("GitHub ファイル作成がキャンセルまたは失敗しました。");
      return `🐙 GitHub「${res.path}」`;
    }
    if (ideSource === "gas") {
      const targetProj = gasProjects.find((p) => p.id === selectedGasProjectId) || gasProjects[0];
      if (!targetProj) throw new Error("先に「⚡ GAS読込」でプロジェクト一覧を読み込んでね。");
      const { baseName, type } = gasBaseNameAndType(filename);
      let files = gasFilesByProjectId.get(targetProj.id);
      if (!files) files = await fetchGasProjectFiles(targetProj.id);
      const token = await getDriveAccessToken();
      const existsIdx = files.findIndex((f) => f.name === baseName && f.type === type);
      const updatedFiles = existsIdx >= 0
        ? files.map((f, idx) => (idx === existsIdx ? { ...f, source: content } : f))
        : [...files, { name: baseName, type, source: content }];
      const resp = await fetch(`${GAS_PROJECTS_API}/${encodeURIComponent(targetProj.id)}/content`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ files: updatedFiles })
      });
      const d = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error((d.error && d.error.message) || `GAS作成 HTTP ${resp.status}`);
      const savedFiles = Array.isArray(d.files) ? d.files : updatedFiles;
      gasFilesByProjectId.set(targetProj.id, savedFiles);
      gasExpandedProjectIds.add(targetProj.id);
      selectedGasProjectId = targetProj.id;
      if (baseName.includes("/")) {
        const parts = baseName.split("/");
        let acc = "";
        for (let i = 0; i < parts.length - 1; i++) {
          acc = acc ? `${acc}/${parts[i]}` : parts[i];
          gasExpandedFolderPaths.add(`${targetProj.id}:${acc}`);
        }
      }
      renderTree();
      const created = savedFiles.find((f) => f.name === baseName && f.type === type) || { name: baseName, type, source: content };
      await openGasFileNode(targetProj, created);
      return `⚡ GAS「${targetProj.name}/${gasDisplayFileName(created)}」`;
    }

    if (ideSource === "drive") {
      const cleanName = filename.split("/").pop() || "new_ai_file.txt";
      const token = await getDriveAccessToken();
      const created = await uploadNewDriveTextFile(cleanName, content, selectedDriveFolderId || "root", token);
      driveNodesById.set(created.id, { ...created, depth: 0, childrenLoaded: false, childIds: [] });
      if (selectedDriveFolderId === driveRootId || selectedDriveFolderId === "root") {
        driveRootChildIds.unshift(created.id);
      } else {
        const p = driveNodesById.get(selectedDriveFolderId);
        if (p) {
          p.childIds = [created.id, ...(p.childIds || [])];
          driveExpandedIds.add(p.id);
        }
      }
      renderTree();
      await openDriveFileNode(created);
      return `☁️ Drive「${cleanName}」`;
    }

    if (!rootDirHandle) throw new Error("先に「📂 フォルダを開く」でローカルフォルダを選択してね。");
    const relParts = filename.replace(/\\/g, "/").split("/").filter(Boolean);
    if (relParts.length === 0) throw new Error("ファイル名が空です。");
    const leafName = relParts.pop();
    let dir = rootDirHandle;
    let accPath = "";
    for (const part of relParts) {
      dir = await dir.getDirectoryHandle(part, { create: true });
      accPath = accPath ? `${accPath}/${part}` : part;
      localExpandedPaths.add(accPath);
    }
    const fileHandle = await dir.getFileHandle(leafName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(content);
    await writable.close();
    const newPath = accPath ? `${accPath}/${leafName}` : leafName;
    await refreshLocalTree();
    await openLocalFileNode({ path: newPath, name: leafName, kind: "file", handle: fileHandle });
    return `💻 ローカル「${newPath}」`;
  }

  async function applyAiPendingCode(andSave) {
    if (!aiPendingCode) return;
    const { mode, code, targetTabKey, targetFilename } = aiPendingCode;
    try {
      if (mode === "create") {
        const createdLabel = await createAiGeneratedFileInCurrentSource(targetFilename, code);
        clearAiPreview();
        setStatus(`✨ AIで新規ファイルを作成＆保存しました: ${createdLabel}`, true);
        return;
      }

      const tab = openTabs.find((t) => t.key === targetTabKey) || openTabs.find((t) => t.key === activeTabKey);
      if (!tab || tab.viewKind !== "code") {
        throw new Error("反映先のコードタブが開かれていません。");
      }
      tab.content = code;
      tab.dirty = tab.content !== tab.savedContent;
      activateTab(tab.key);
      renderOutline(tab);
      if (andSave) {
        await saveActiveFile();
        clearAiPreview();
        setStatus(`✅ AI修正を「${tab.name}」に反映して保存しました！`, true);
      } else {
        clearAiPreview();
        setStatus(`📝 AI修正を「${tab.name}」に反映しました（未保存 — Ctrl+Sで保存）`, true);
      }
    } catch (err) {
      setStatus(`❌ AI反映エラー: ${err.message}`, false);
    }
  }


  /* ==================== ⚡ GAS ⇄ 🐙 GitHub リポジトリ設定＆同期 (v4.0.77) ==================== */
  function loadGasGhBindings() {
    return new Promise((resolve) => {
      if (typeof chrome === "undefined" || !chrome.storage || !chrome.storage.local) {
        resolve({});
        return;
      }
      chrome.storage.local.get([GAS_GH_BINDINGS_KEY], (res) => {
        gasGhBindings = (res && res[GAS_GH_BINDINGS_KEY] && typeof res[GAS_GH_BINDINGS_KEY] === "object")
          ? res[GAS_GH_BINDINGS_KEY]
          : {};
        resolve(gasGhBindings);
      });
    });
  }

  function saveGasGhBindings() {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ [GAS_GH_BINDINGS_KEY]: gasGhBindings });
    }
  }

  function getSelectedGasProjectObj() {
    return gasProjects.find((p) => p.id === selectedGasProjectId) || gasProjects[0] || null;
  }

  function getGhPadApi() {
    return window.myhomeGithubPad || null;
  }

  function refreshGasGhRepoSelect(selectedRepo = "") {
    const sel = document.getElementById("gasGhSyncRepoSelect");
    const customInp = document.getElementById("gasGhSyncRepoCustomInput");
    if (!sel) return;
    const gh = getGhPadApi();
    const ghSt = gh && typeof gh.getState === "function" ? gh.getState() : null;
    const repos = ghSt && Array.isArray(ghSt.repos) ? ghSt.repos : [];
    const targetRepo = selectedRepo || (customInp ? customInp.value.trim() : "") || (ghSt ? `${ghSt.owner}/${ghSt.repo}` : "miyataken999/MyHome");

    sel.innerHTML = "";
    const seen = new Set();
    repos.forEach((r) => {
      if (!r || !r.full_name || seen.has(r.full_name)) return;
      seen.add(r.full_name);
      const opt = document.createElement("option");
      opt.value = r.full_name;
      opt.textContent = `${r.private ? "🔒" : "📘"} ${r.full_name}`;
      sel.appendChild(opt);
    });
    if (targetRepo && !seen.has(targetRepo)) {
      const opt = document.createElement("option");
      opt.value = targetRepo;
      opt.textContent = `🐙 ${targetRepo}`;
      sel.insertBefore(opt, sel.firstChild);
    }
    sel.value = targetRepo;
    if (customInp && !customInp.value.trim()) customInp.value = targetRepo;
  }

  function updateGasGhPatBadge() {
    const badge = document.getElementById("gasGhSyncPatBadge");
    const tokenRow = document.getElementById("gasGhSyncTokenRow");
    const gh = getGhPadApi();
    const ghSt = gh && typeof gh.getState === "function" ? gh.getState() : null;
    const hasToken = Boolean(ghSt && ghSt.token);
    if (badge) {
      badge.innerHTML = hasToken
        ? `<span style="color:#047857; font-weight:700;">🔑 PAT設定済</span>`
        : `<span style="color:#b45309; font-weight:700;">⚠️ PAT未設定(読込のみ)</span>`;
    }
    if (tokenRow) {
      tokenRow.style.display = hasToken ? "none" : "flex";
    }
  }

  function syncGasGhPanelFormFromProject(projId) {
    const proj = gasProjects.find((p) => p.id === projId) || getSelectedGasProjectObj();
    const projLbl = document.getElementById("gasGhSyncProjLabel");
    if (projLbl) projLbl.textContent = proj ? `⚡ ${proj.name}` : "⚡ 未選択";

    const gh = getGhPadApi();
    const ghSt = gh && typeof gh.getState === "function" ? gh.getState() : null;
    const saved = proj && gasGhBindings[proj.id] ? gasGhBindings[proj.id] : null;
    const defaultRepo = (saved && saved.repo) || (ghSt ? `${ghSt.owner}/${ghSt.repo}` : "miyataken999/MyHome");
    const defaultBranch = (saved && saved.branch) || (ghSt && ghSt.branch) || "main";
    const defaultPath = (saved && saved.basePath) || "";

    const customInp = document.getElementById("gasGhSyncRepoCustomInput");
    const branchInp = document.getElementById("gasGhSyncBranchInput");
    const pathInp = document.getElementById("gasGhSyncPathInput");
    if (customInp) customInp.value = defaultRepo;
    if (branchInp) branchInp.value = defaultBranch;
    if (pathInp) pathInp.value = defaultPath;

    refreshGasGhRepoSelect(defaultRepo);
    updateGasGhPatBadge();
  }

  function openGasGhSyncPanelForProject(projId, forceOpen = true) {
    const panel = document.getElementById("localIdeGasGhSyncPanel");
    if (!panel) return;
    if (forceOpen) panel.style.display = "block";
    syncGasGhPanelFormFromProject(projId || selectedGasProjectId);
    const gh = getGhPadApi();
    const ghSt = gh && typeof gh.getState === "function" ? gh.getState() : null;
    if (gh && typeof gh.loadRepos === "function" && (!ghSt || !ghSt.repos || ghSt.repos.length === 0)) {
      gh.loadRepos().then(() => refreshGasGhRepoSelect()).catch(() => {});
    }
  }

  function readGasGhFormConfig() {
    const gh = getGhPadApi();
    const customRepo = (document.getElementById("gasGhSyncRepoCustomInput")?.value || "").trim();
    const selRepo = (document.getElementById("gasGhSyncRepoSelect")?.value || "").trim();
    const rawRepo = customRepo || selRepo;
    const parsed = gh && typeof gh.parseOwnerRepo === "function" ? gh.parseOwnerRepo(rawRepo) : null;
    if (!parsed) throw new Error("GitHubリポジトリは「owner/repo」形式で指定してね！");
    const branch = (document.getElementById("gasGhSyncBranchInput")?.value || "").trim() || "main";
    const basePath = normalizeGasPath(document.getElementById("gasGhSyncPathInput")?.value || "");
    return {
      owner: parsed.owner,
      repo: parsed.repo,
      fullRepo: `${parsed.owner}/${parsed.repo}`,
      branch,
      basePath
    };
  }

  function saveCurrentGasGhBinding() {
    const proj = getSelectedGasProjectObj();
    if (!proj) {
      setStatus("⚠️ 先に「⚡ GAS読込」でプロジェクトを読み込んでね", false);
      return null;
    }
    const cfg = readGasGhFormConfig();
    gasGhBindings[proj.id] = {
      repo: cfg.fullRepo,
      branch: cfg.branch,
      basePath: cfg.basePath,
      updatedAt: new Date().toISOString()
    };
    saveGasGhBindings();
    refreshGasGhRepoSelect(cfg.fullRepo);
    renderTree();
    setStatus(`💾 「${proj.name}」のGitHub連携先を ${cfg.fullRepo} (${cfg.branch}${cfg.basePath ? `/${cfg.basePath}` : ""}) に保存したよ！`, true);
    return cfg;
  }

  function isGasSyncableGithubPath(relPath) {
    const low = String(relPath || "").toLowerCase();
    return (
      low === "appsscript.json" ||
      low.endsWith(".gs") ||
      low.endsWith(".js") ||
      low.endsWith(".html") ||
      low.endsWith(".htm")
    );
  }

  function normLf(s) {
    return String(s ?? "").replace(/\r\n/g, "\n");
  }

  async function scanGasGhSyncDiff() {
    const proj = getSelectedGasProjectObj();
    if (!proj) throw new Error("先に「⚡ GAS読込」でGASプロジェクトを選択してね。");
    const gh = getGhPadApi();
    if (!gh || typeof gh.ghFetch !== "function") throw new Error("GitHub Pad が初期化されていません。");

    const cfg = saveCurrentGasGhBinding() || readGasGhFormConfig();
    setStatus(`🔍 「${proj.name}」と ${cfg.fullRepo} (${cfg.branch}) の差分をスキャン中...`, null);

    // 1) GAS側ファイル取得
    const gasFiles = await fetchGasProjectFiles(proj.id);
    const gasMap = new Map();
    gasFiles.forEach((f) => {
      const disp = gasDisplayFileName(f);
      gasMap.set(disp, {
        dispName: disp,
        file: f,
        source: String(f.source ?? "")
      });
    });

    // 2) GitHub側ツリー取得
    let ghItems = [];
    let branchExists = true;
    try {
      const treeData = await gh.ghFetch(
        `/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/trees/${encodeURIComponent(cfg.branch)}?recursive=1`
      );
      if (treeData && Array.isArray(treeData.tree)) {
        ghItems = treeData.tree.filter((it) => it && it.type === "blob" && it.path);
      }
    } catch (err) {
      const msg = String(err.message || "");
      if (msg.includes("404") || msg.includes("409") || /empty/i.test(msg)) {
        branchExists = false;
        ghItems = [];
      } else {
        throw err;
      }
    }

    const prefix = cfg.basePath ? `${cfg.basePath}/` : "";
    const ghMap = new Map();
    ghItems.forEach((it) => {
      if (prefix && !it.path.startsWith(prefix)) return;
      const rel = prefix ? it.path.slice(prefix.length) : it.path;
      if (!rel || !isGasSyncableGithubPath(rel)) return;
      ghMap.set(rel, {
        relPath: rel,
        ghPath: it.path,
        sha: it.sha,
        size: it.size || 0
      });
    });

    // 3) 対象ファイルの中身を取得して比較
    const allNames = Array.from(new Set([...gasMap.keys(), ...ghMap.keys()])).sort((a, b) => a.localeCompare(b, "ja"));
    const diffs = [];

    for (const name of allNames) {
      const g = gasMap.get(name) || null;
      const h = ghMap.get(name) || null;
      const ghPath = h ? h.ghPath : (prefix ? `${prefix}${name}` : name);

      if (g && !h) {
        diffs.push({ name, ghPath, status: "gas_only", gas: g, gh: null, ghContent: null });
      } else {
        let ghContent = "";
        try {
          const blob = await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/blobs/${h.sha}`);
          ghContent = blob && blob.content ? gh.base64ToUtf8(blob.content) : "";
        } catch (e) {
          ghContent = "";
        }
        if (!g && h) {
          diffs.push({ name, ghPath, status: "gh_only", gas: null, gh: h, ghContent });
        } else {
          const same = normLf(g.source) === normLf(ghContent);
          diffs.push({
            name,
            ghPath,
            status: same ? "same" : "diff",
            gas: g,
            gh: h,
            ghContent
          });
        }
      }
    }

    gasGhDiffItems = diffs;
    renderGasGhSyncDiffList(proj, cfg);
    const diffCnt = diffs.filter((d) => d.status !== "same").length;
    setStatus(
      branchExists
        ? `🔍 スキャン完了: 全${diffs.length}件（差分 ${diffCnt}件）`
        : `ℹ️ ブランチ「${cfg.branch}」はまだ空/未作成です（GASから⬆️Pushで作成できます）`,
      true
    );
    return diffs;
  }

  function renderGasGhSyncDiffList(proj, cfg) {
    const box = document.getElementById("gasGhSyncDiffList");
    if (!box) return;
    if (!gasGhDiffItems || gasGhDiffItems.length === 0) {
      box.innerHTML = `<div style="padding:8px; font-size:11px; color:#64748b;">比較対象ファイル（.gs / .html / appsscript.json）がありません</div>`;
      return;
    }
    box.innerHTML = "";
    gasGhDiffItems.forEach((item) => {
      const row = document.createElement("div");
      row.className = "ide-sync-row";

      let badge = "✅ 一致";
      let badgeCls = "same";
      if (item.status === "gas_only") { badge = "⬆️ GASのみ"; badgeCls = "local"; }
      else if (item.status === "gh_only") { badge = "⬇️ GitHubのみ"; badgeCls = "drive"; }
      else if (item.status === "diff") { badge = "🔀 差分あり"; badgeCls = "diff"; }

      const nameEl = document.createElement("span");
      nameEl.className = "ide-sync-name";
      nameEl.textContent = item.name;
      nameEl.title = `GAS: ${item.name} ⇄ GitHub: ${item.ghPath}`;

      const badgeEl = document.createElement("span");
      badgeEl.className = `ide-sync-badge ${badgeCls}`;
      badgeEl.textContent = badge;

      const btnWrap = document.createElement("div");
      btnWrap.style.cssText = "display:flex; gap:3px; flex-shrink:0;";

      if (item.gas) {
        const upBtn = document.createElement("button");
        upBtn.type = "button";
        upBtn.className = "btn btn-sub btn-xs";
        upBtn.textContent = "⬆️";
        upBtn.title = "GAS → GitHub へ Push";
        upBtn.addEventListener("click", () => {
          pushGasItemsToGithub([item], proj, cfg).catch((e) => setStatus(`❌ Pushエラー: ${e.message}`, false));
        });
        btnWrap.appendChild(upBtn);
      }
      if (item.gh) {
        const dnBtn = document.createElement("button");
        dnBtn.type = "button";
        dnBtn.className = "btn btn-sub btn-xs";
        dnBtn.textContent = "⬇️";
        dnBtn.title = "GitHub → GAS へ Pull";
        dnBtn.addEventListener("click", () => {
          pullGithubItemsToGas([item], proj, cfg).catch((e) => setStatus(`❌ Pullエラー: ${e.message}`, false));
        });
        btnWrap.appendChild(dnBtn);
      }

      row.appendChild(nameEl);
      row.appendChild(badgeEl);
      row.appendChild(btnWrap);
      box.appendChild(row);
    });
  }

  async function pushGasItemsToGithub(items, projOverride = null, cfgOverride = null) {
    const proj = projOverride || getSelectedGasProjectObj();
    if (!proj) throw new Error("GASプロジェクトが選択されていません。");
    const cfg = cfgOverride || readGasGhFormConfig();
    const gh = getGhPadApi();
    if (!gh || typeof gh.ghFetch !== "function") throw new Error("GitHub Pad が初期化されていません。");
    const ghSt = gh.getState();
    if (!ghSt || !ghSt.token) throw new Error("GitHubへのPushにはPATトークンが必要です（上の入力欄から設定してね）。");

    const targets = (items || []).filter((it) => it.gas);
    if (targets.length === 0) {
      setStatus("ℹ️ GitHubへPushする変更ファイルがありません。", true);
      return;
    }

    setStatus(`⬆️ ${targets.length}件を ${cfg.fullRepo} (${cfg.branch}) へPush中...`, null);

    // 既存ブランチのHEADがあるか確認（Git Trees APIで一括コミット）
    let refData = null;
    try {
      refData = await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/ref/heads/${encodeURIComponent(cfg.branch)}`);
    } catch (_) {
      refData = null;
    }

    if (refData && refData.object && refData.object.sha) {
      const headSha = refData.object.sha;
      const commitData = await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/commits/${headSha}`);
      const baseTreeSha = commitData.tree.sha;

      const treeEntries = [];
      for (const it of targets) {
        const blob = await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/blobs`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: it.gas.source, encoding: "utf-8" })
        });
        treeEntries.push({
          path: it.ghPath,
          mode: "100644",
          type: "blob",
          sha: blob.sha
        });
      }

      const newTree = await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/trees`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ base_tree: baseTreeSha, tree: treeEntries })
      });

      const msg = targets.length === 1
        ? `chore(gas): sync ${proj.name}/${targets[0].name}`
        : `chore(gas): sync ${proj.name} (${targets.length} files)`;
      const newCommit = await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/commits`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg, tree: newTree.sha, parents: [headSha] })
      });

      await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/refs/heads/${encodeURIComponent(cfg.branch)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sha: newCommit.sha })
      });
    } else {
      // 空リポまたは初回ブランチの場合は Contents API で順番に作成
      for (const it of targets) {
        const encodedPath = it.ghPath.split("/").map(encodeURIComponent).join("/");
        await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodedPath}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: `chore(gas): init ${proj.name}/${it.name}`,
            content: gh.utf8ToBase64(it.gas.source),
            branch: cfg.branch
          })
        });
      }
    }

    await scanGasGhSyncDiff();
    setStatus(`✅ GAS → GitHub Push完了！(${targets.length}件 → ${cfg.fullRepo})`, true);
  }

  async function pullGithubItemsToGas(items, projOverride = null, cfgOverride = null) {
    const proj = projOverride || getSelectedGasProjectObj();
    if (!proj) throw new Error("GASプロジェクトが選択されていません。");
    const cfg = cfgOverride || readGasGhFormConfig();
    const gh = getGhPadApi();
    if (!gh || typeof gh.ghFetch !== "function") throw new Error("GitHub Pad が初期化されていません。");

    const targets = (items || []).filter((it) => it.gh);
    if (targets.length === 0) {
      setStatus("ℹ️ GASへPullするファイルがありません。", true);
      return;
    }

    setStatus(`⬇️ GitHub → GAS「${proj.name}」へ ${targets.length}件を反映中...`, null);

    let currentFiles = await fetchGasProjectFiles(proj.id);
    const updatedFiles = currentFiles.map((f) => ({ ...f }));

    for (const it of targets) {
      let content = it.ghContent;
      if (content === null || content === undefined) {
        const blob = await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/blobs/${it.gh.sha}`);
        content = blob && blob.content ? gh.base64ToUtf8(blob.content) : "";
      }
      const { baseName, type } = gasBaseNameAndType(it.name);
      const existIdx = updatedFiles.findIndex((f) => f.name === baseName && String(f.type || "SERVER_JS").toUpperCase() === type);
      if (existIdx >= 0) {
        updatedFiles[existIdx] = { ...updatedFiles[existIdx], source: content };
      } else {
        updatedFiles.push({ name: baseName, type, source: content });
      }
    }

    const token = await getDriveAccessToken();
    const resp = await fetch(`${GAS_PROJECTS_API}/${encodeURIComponent(proj.id)}/content`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ files: updatedFiles })
    });
    const d = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error((d.error && d.error.message) || `GAS更新 HTTP ${resp.status}`);

    const savedFiles = Array.isArray(d.files) ? d.files : updatedFiles;
    gasFilesByProjectId.set(proj.id, savedFiles);

    // 開いているGASタブがあれば内容も同期
    openTabs.forEach((tab) => {
      if (tab.sourceType === "gas" && tab.gasScriptId === proj.id) {
        const match = savedFiles.find((f) => f.name === tab.gasFileName && String(f.type || "SERVER_JS") === String(tab.gasFileType || "SERVER_JS"));
        if (match && !tab.dirty) {
          tab.content = String(match.source || "");
          tab.savedContent = tab.content;
          if (tab.key === activeTabKey) activateTab(tab.key);
        }
      }
    });

    renderTree();
    await scanGasGhSyncDiff();
    setStatus(`✅ GitHub → GAS Pull完了！(${targets.length}件を「${proj.name}」へ反映)`, true);
  }

  async function runBulkGasGhSync(mode) {
    const proj = getSelectedGasProjectObj();
    if (!proj) throw new Error("GASプロジェクトが選択されていません。");
    const cfg = readGasGhFormConfig();
    if (!gasGhDiffItems || gasGhDiffItems.length === 0) {
      await scanGasGhSyncDiff();
    }
    if (mode === "push") {
      const toPush = gasGhDiffItems.filter((it) => it.status === "gas_only" || it.status === "diff");
      await pushGasItemsToGithub(toPush, proj, cfg);
    } else if (mode === "pull") {
      const toPull = gasGhDiffItems.filter((it) => it.status === "gh_only" || it.status === "diff");
      await pullGithubItemsToGas(toPull, proj, cfg);
    } else {
      const toPush = gasGhDiffItems.filter((it) => it.status === "gas_only");
      const toPull = gasGhDiffItems.filter((it) => it.status === "gh_only");
      const conflicts = gasGhDiffItems.filter((it) => it.status === "diff");
      if (toPush.length > 0) await pushGasItemsToGithub(toPush, proj, cfg);
      if (toPull.length > 0) await pullGithubItemsToGas(toPull, proj, cfg);
      if (conflicts.length > 0) {
        setStatus(`⚠️ 新規同期完了！競合(🔀差分あり) ${conflicts.length}件は各行の ⬆️ / ⬇️ で選んでね`, true);
      } else if (toPush.length === 0 && toPull.length === 0) {
        setStatus("✅ GAS と GitHub はすでに完全一致しているよ！", true);
      }
    }
  }

  // ==================== ☁️ Drive ⇄ 🐙 GitHub 双方向同期 (v4.0.83) ====================
  const DRIVE_GH_BINDINGS_KEY = "myhome_drive_gh_bindings_v1";
  let driveGhBindings = {};
  let driveGhDiffItems = [];

  async function loadDriveGhBindings() {
    if (typeof chrome === "undefined" || !chrome.storage || !chrome.storage.local) return;
    return new Promise((resolve) => {
      chrome.storage.local.get([DRIVE_GH_BINDINGS_KEY], (res) => {
        if (res && res[DRIVE_GH_BINDINGS_KEY] && typeof res[DRIVE_GH_BINDINGS_KEY] === "object") {
          driveGhBindings = res[DRIVE_GH_BINDINGS_KEY];
        }
        resolve();
      });
    });
  }

  function saveDriveGhBindings() {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ [DRIVE_GH_BINDINGS_KEY]: driveGhBindings });
    }
  }

  function getSelectedDriveSyncFolder() {
    const candId = selectedDriveFolderId || driveRootId || "root";
    if (!candId || candId === "root") {
      return { id: "root", name: driveCurrentFolderName || "マイドライブ" };
    }
    const node = driveNodesById.get(candId);
    if (node && node.mimeType === MIME_FOLDER) {
      return { id: node.id, name: node.name || "Driveフォルダ" };
    }
    if (node && Array.isArray(node.parents) && node.parents[0]) {
      const pNode = driveNodesById.get(node.parents[0]);
      if (pNode) return { id: pNode.id, name: pNode.name || "Driveフォルダ" };
    }
    return { id: candId, name: (node && node.name) || driveCurrentFolderName || "マイドライブ" };
  }

  function refreshDriveGhRepoSelect(selectedRepo = "") {
    const sel = document.getElementById("driveGhSyncRepoSelect");
    const customInp = document.getElementById("driveGhSyncRepoCustomInput");
    if (!sel) return;
    const gh = getGhPadApi();
    const ghSt = gh && typeof gh.getState === "function" ? gh.getState() : null;
    const repos = ghSt && Array.isArray(ghSt.repos) ? ghSt.repos : [];
    const targetRepo = selectedRepo || (customInp ? customInp.value.trim() : "") || (ghSt ? `${ghSt.owner}/${ghSt.repo}` : "miyataken999/MyHome");

    sel.innerHTML = "";
    const seen = new Set();
    repos.forEach((r) => {
      if (!r || !r.full_name || seen.has(r.full_name)) return;
      seen.add(r.full_name);
      const opt = document.createElement("option");
      opt.value = r.full_name;
      opt.textContent = `${r.private ? "🔒" : "📘"} ${r.full_name}`;
      sel.appendChild(opt);
    });
    if (targetRepo && !seen.has(targetRepo)) {
      const opt = document.createElement("option");
      opt.value = targetRepo;
      opt.textContent = `🐙 ${targetRepo}`;
      sel.insertBefore(opt, sel.firstChild);
    }
    sel.value = targetRepo;
    if (customInp && !customInp.value.trim()) customInp.value = targetRepo;
  }

  function updateDriveGhPatBadge() {
    const badge = document.getElementById("driveGhSyncPatBadge");
    const tokenRow = document.getElementById("driveGhSyncTokenRow");
    const gh = getGhPadApi();
    const ghSt = gh && typeof gh.getState === "function" ? gh.getState() : null;
    const hasToken = Boolean(ghSt && ghSt.token);
    if (badge) {
      badge.innerHTML = hasToken
        ? `<span style="color:#047857; font-weight:700;">🔑 PAT設定済</span>`
        : `<span style="color:#b45309; font-weight:700;">⚠️ PAT未設定(読込のみ)</span>`;
    }
    if (tokenRow) {
      tokenRow.style.display = hasToken ? "none" : "flex";
    }
  }

  function syncDriveGhPanelFormFromFolder() {
    const folder = getSelectedDriveSyncFolder();
    const lbl = document.getElementById("driveGhSyncFolderLabel");
    if (lbl) lbl.textContent = `☁️ ${folder.name}`;

    const gh = getGhPadApi();
    const ghSt = gh && typeof gh.getState === "function" ? gh.getState() : null;
    const saved = driveGhBindings[folder.id] || null;
    const defaultRepo = (saved && saved.repo) || (ghSt ? `${ghSt.owner}/${ghSt.repo}` : "miyataken999/MyHome");
    const defaultBranch = (saved && saved.branch) || (ghSt && ghSt.branch) || "main";
    const defaultPath = (saved && saved.basePath) || "";

    const customInp = document.getElementById("driveGhSyncRepoCustomInput");
    const branchInp = document.getElementById("driveGhSyncBranchInput");
    const pathInp = document.getElementById("driveGhSyncPathInput");
    if (customInp) customInp.value = defaultRepo;
    if (branchInp) branchInp.value = defaultBranch;
    if (pathInp) pathInp.value = defaultPath;

    refreshDriveGhRepoSelect(defaultRepo);
    updateDriveGhPatBadge();
  }

  function openDriveGhSyncPanel(forceOpen = true) {
    const panel = document.getElementById("localIdeDriveGhSyncPanel");
    if (!panel) return;
    if (forceOpen) panel.style.display = "block";
    syncDriveGhPanelFormFromFolder();
    const gh = getGhPadApi();
    const ghSt = gh && typeof gh.getState === "function" ? gh.getState() : null;
    if (gh && typeof gh.loadRepos === "function" && (!ghSt || !ghSt.repos || ghSt.repos.length === 0)) {
      gh.loadRepos().then(() => refreshDriveGhRepoSelect()).catch(() => {});
    }
  }

  function readDriveGhFormConfig() {
    const gh = getGhPadApi();
    const customRepo = (document.getElementById("driveGhSyncRepoCustomInput")?.value || "").trim();
    const selRepo = (document.getElementById("driveGhSyncRepoSelect")?.value || "").trim();
    const rawRepo = customRepo || selRepo;
    const parsed = gh && typeof gh.parseOwnerRepo === "function" ? gh.parseOwnerRepo(rawRepo) : null;
    if (!parsed) throw new Error("GitHubリポジトリは「owner/repo」形式で指定してね！");
    const branch = (document.getElementById("driveGhSyncBranchInput")?.value || "").trim() || "main";
    const basePath = normalizeGasPath(document.getElementById("driveGhSyncPathInput")?.value || "");
    return {
      owner: parsed.owner,
      repo: parsed.repo,
      fullRepo: `${parsed.owner}/${parsed.repo}`,
      branch,
      basePath
    };
  }

  function saveCurrentDriveGhBinding() {
    const folder = getSelectedDriveSyncFolder();
    const cfg = readDriveGhFormConfig();
    driveGhBindings[folder.id] = {
      repo: cfg.fullRepo,
      branch: cfg.branch,
      basePath: cfg.basePath,
      folderName: folder.name,
      updatedAt: new Date().toISOString()
    };
    saveDriveGhBindings();
    refreshDriveGhRepoSelect(cfg.fullRepo);
    setStatus(`💾 「${folder.name}」のGitHub連携先を ${cfg.fullRepo} (${cfg.branch}${cfg.basePath ? `/${cfg.basePath}` : ""}) に保存したよ！`, true);
    return cfg;
  }

  function isTextSyncFileName(name) {
    const low = String(name || "").toLowerCase();
    return /\.(md|txt|js|gs|html|htm|css|json|csv|tsv|sql|py|ts|tsx|jsx|xml|yml|yaml|mmd|bpmn|sh|env|gitignore|ini|toml)$/.test(low) || !low.includes(".");
  }

  async function readDriveFileTextOrBase64(file, token) {
    if (file.mimeType === MIME_DOC) {
      const r = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(file.id)}/export?mimeType=${encodeURIComponent("text/markdown")}`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) return { isBinary: false, text: await r.text() };
      const r2 = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(file.id)}/export?mimeType=${encodeURIComponent("text/plain")}`, { headers: { Authorization: `Bearer ${token}` } });
      return { isBinary: false, text: r2.ok ? await r2.text() : "" };
    }
    if (file.mimeType === MIME_SLIDE) {
      const r = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(file.id)}/export?mimeType=${encodeURIComponent("text/plain")}`, { headers: { Authorization: `Bearer ${token}` } });
      return { isBinary: false, text: r.ok ? await r.text() : "" };
    }
    if (file.mimeType === MIME_SHEET) {
      const r = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(file.id)}/export?mimeType=${encodeURIComponent("text/csv")}`, { headers: { Authorization: `Bearer ${token}` } });
      return { isBinary: false, text: r.ok ? await r.text() : "" };
    }
    const r = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(file.id)}?alt=media`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error(`Drive読込エラー HTTP ${r.status}`);
    const syncName = mapWorkspaceExportName(file);
    if (isTextSyncFileName(syncName)) {
      return { isBinary: false, text: await r.text() };
    }
    const buf = await r.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return { isBinary: true, base64: btoa(bin) };
  }

  async function collectDriveTreeFilesRecursive(folderId, prefix, outMap, maxDepth = 4, depth = 0) {
    if (depth > maxDepth) return;
    const children = await fetchDriveChildren(folderId);
    for (const f of children) {
      if (f.mimeType === MIME_FOLDER) {
        const subPrefix = prefix ? `${prefix}/${f.name}` : f.name;
        await collectDriveTreeFilesRecursive(f.id, subPrefix, outMap, maxDepth, depth + 1);
      } else {
        const syncName = mapWorkspaceExportName(f);
        const relPath = prefix ? `${prefix}/${syncName}` : syncName;
        outMap.set(relPath, {
          relPath,
          file: f,
          isWorkspaceDoc: f.mimeType === MIME_DOC || f.mimeType === MIME_SLIDE || f.mimeType === MIME_SHEET
        });
      }
    }
  }

  async function scanDriveGhSyncDiff() {
    const folder = getSelectedDriveSyncFolder();
    const gh = getGhPadApi();
    if (!gh || typeof gh.ghFetch !== "function") throw new Error("GitHub Pad が初期化されていません。");

    const cfg = saveCurrentDriveGhBinding() || readDriveGhFormConfig();
    setStatus(`🔍 Drive「${folder.name}」と ${cfg.fullRepo} (${cfg.branch}) の差分をスキャン中...`, null);

    // 1) Drive側再帰スキャン
    const token = await getDriveAccessToken();
    const driveMap = new Map();
    await collectDriveTreeFilesRecursive(folder.id, "", driveMap, 4, 0);

    // 2) GitHub側ツリー取得
    let ghItems = [];
    let branchExists = true;
    try {
      const treeData = await gh.ghFetch(
        `/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/trees/${encodeURIComponent(cfg.branch)}?recursive=1`
      );
      if (treeData && Array.isArray(treeData.tree)) {
        ghItems = treeData.tree.filter((it) => it && it.type === "blob" && it.path);
      }
    } catch (err) {
      const msg = String(err.message || "");
      if (msg.includes("404") || msg.includes("409") || /empty/i.test(msg)) {
        branchExists = false;
        ghItems = [];
      } else {
        throw err;
      }
    }

    const prefix = cfg.basePath ? `${cfg.basePath}/` : "";
    const ghMap = new Map();
    ghItems.forEach((it) => {
      if (prefix && !it.path.startsWith(prefix)) return;
      const rel = prefix ? it.path.slice(prefix.length) : it.path;
      if (!rel) return;
      ghMap.set(rel, {
        relPath: rel,
        ghPath: it.path,
        sha: it.sha,
        size: it.size || 0
      });
    });

    // 3) 差分比較（ファイル数が多い場合に備えテキストは順次比較）
    const allNames = Array.from(new Set([...driveMap.keys(), ...ghMap.keys()])).sort((a, b) => a.localeCompare(b, "ja"));
    const diffs = [];

    for (const name of allNames) {
      const d = driveMap.get(name) || null;
      const h = ghMap.get(name) || null;
      const ghPath = h ? h.ghPath : (prefix ? `${prefix}${name}` : name);

      if (d && !h) {
        diffs.push({ name, ghPath, status: "drive_only", drive: d, gh: null, driveData: null, ghContent: null });
      } else if (!d && h) {
        diffs.push({ name, ghPath, status: "gh_only", drive: null, gh: h, driveData: null, ghContent: null });
      } else {
        // 両方に存在：テキストファイルなら内容を厳密比較
        if (isTextSyncFileName(name)) {
          let driveData = null;
          let ghContent = "";
          try {
            driveData = await readDriveFileTextOrBase64(d.file, token);
          } catch (_) {
            driveData = { isBinary: false, text: "" };
          }
          try {
            const blob = await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/blobs/${h.sha}`);
            ghContent = blob && blob.content ? gh.base64ToUtf8(blob.content) : "";
          } catch (_) {
            ghContent = "";
          }
          const same = !driveData.isBinary && normLf(driveData.text) === normLf(ghContent);
          diffs.push({
            name,
            ghPath,
            status: same ? "same" : "diff",
            drive: d,
            gh: h,
            driveData,
            ghContent
          });
        } else {
          // バイナリはサイズ近似比較
          const dSize = Number(d.file.size || 0);
          const hSize = Number(h.size || 0);
          const same = dSize > 0 && dSize === hSize;
          diffs.push({
            name,
            ghPath,
            status: same ? "same" : "diff",
            drive: d,
            gh: h,
            driveData: null,
            ghContent: null
          });
        }
      }
    }

    driveGhDiffItems = diffs;
    renderDriveGhSyncDiffList(folder, cfg);
    const diffCnt = diffs.filter((x) => x.status !== "same").length;
    setStatus(
      branchExists
        ? `🔍 Drive⇄GitHubスキャン完了: 全${diffs.length}件（差分 ${diffCnt}件）`
        : `ℹ️ ブランチ「${cfg.branch}」はまだ空/未作成です（Driveから⬆️Pushで作成できます）`,
      true
    );
    return diffs;
  }

  function renderDriveGhSyncDiffList(folder, cfg) {
    const box = document.getElementById("driveGhSyncDiffList");
    if (!box) return;
    if (!driveGhDiffItems || driveGhDiffItems.length === 0) {
      box.innerHTML = `<div style="padding:8px; font-size:11px; color:#64748b;">比較対象ファイルがありません</div>`;
      return;
    }
    box.innerHTML = "";
    driveGhDiffItems.forEach((item) => {
      const row = document.createElement("div");
      row.className = "ide-sync-row";

      let badge = "✅ 一致";
      let badgeCls = "same";
      if (item.status === "drive_only") { badge = "⬆️ Driveのみ"; badgeCls = "local"; }
      else if (item.status === "gh_only") { badge = "⬇️ GitHubのみ"; badgeCls = "drive"; }
      else if (item.status === "diff") { badge = "🔀 差分あり"; badgeCls = "diff"; }

      const nameEl = document.createElement("span");
      nameEl.className = "ide-sync-name";
      nameEl.textContent = item.name;
      nameEl.title = `Drive(${folder.name}): ${item.name} ⇄ GitHub: ${item.ghPath}`;

      const badgeEl = document.createElement("span");
      badgeEl.className = `ide-sync-badge ${badgeCls}`;
      badgeEl.textContent = badge;

      const btnWrap = document.createElement("div");
      btnWrap.style.cssText = "display:flex; gap:3px; flex-shrink:0;";

      if (item.drive) {
        const upBtn = document.createElement("button");
        upBtn.type = "button";
        upBtn.className = "btn btn-sub btn-xs";
        upBtn.textContent = "⬆️";
        upBtn.title = "Drive → GitHub へ Push";
        upBtn.addEventListener("click", () => {
          pushDriveItemsToGithub([item], folder, cfg).catch((e) => setStatus(`❌ Pushエラー: ${e.message}`, false));
        });
        btnWrap.appendChild(upBtn);
      }
      if (item.gh) {
        const dnBtn = document.createElement("button");
        dnBtn.type = "button";
        dnBtn.className = "btn btn-sub btn-xs";
        dnBtn.textContent = "⬇️";
        dnBtn.title = "GitHub → Drive へ Pull";
        dnBtn.addEventListener("click", () => {
          pullGithubItemsToDrive([item], folder, cfg).catch((e) => setStatus(`❌ Pullエラー: ${e.message}`, false));
        });
        btnWrap.appendChild(dnBtn);
      }

      row.appendChild(nameEl);
      row.appendChild(badgeEl);
      row.appendChild(btnWrap);
      box.appendChild(row);
    });
  }

  async function pushDriveItemsToGithub(items, folderOverride = null, cfgOverride = null) {
    const folder = folderOverride || getSelectedDriveSyncFolder();
    const cfg = cfgOverride || readDriveGhFormConfig();
    const gh = getGhPadApi();
    if (!gh || typeof gh.ghFetch !== "function") throw new Error("GitHub Pad が初期化されていません。");
    const ghSt = gh.getState();
    if (!ghSt || !ghSt.token) throw new Error("GitHubへのPushにはPATトークンが必要です（上の入力欄から設定してね）。");

    const targets = (items || []).filter((it) => it.drive);
    if (targets.length === 0) {
      setStatus("ℹ️ GitHubへPushするファイルがありません。", true);
      return;
    }

    setStatus(`⬆️ Drive「${folder.name}」から ${targets.length}件を ${cfg.fullRepo} (${cfg.branch}) へPush中...`, null);
    const token = await getDriveAccessToken();

    // Drive実データ読み込み
    const prepared = [];
    for (const it of targets) {
      const data = it.driveData || (await readDriveFileTextOrBase64(it.drive.file, token));
      prepared.push({ it, data });
    }

    let refData = null;
    try {
      refData = await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/ref/heads/${encodeURIComponent(cfg.branch)}`);
    } catch (_) {
      refData = null;
    }

    if (refData && refData.object && refData.object.sha) {
      const headSha = refData.object.sha;
      const commitData = await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/commits/${headSha}`);
      const baseTreeSha = commitData.tree.sha;

      const treeEntries = [];
      for (const { it, data } of prepared) {
        const blobBody = data.isBinary
          ? { content: data.base64, encoding: "base64" }
          : { content: data.text, encoding: "utf-8" };
        const blob = await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/blobs`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(blobBody)
        });
        treeEntries.push({
          path: it.ghPath,
          mode: "100644",
          type: "blob",
          sha: blob.sha
        });
      }

      const newTree = await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/trees`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ base_tree: baseTreeSha, tree: treeEntries })
      });

      const msg = prepared.length === 1
        ? `chore(drive): sync ${folder.name}/${prepared[0].it.name}`
        : `chore(drive): sync ${folder.name} (${prepared.length} files)`;
      const newCommit = await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/commits`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg, tree: newTree.sha, parents: [headSha] })
      });

      await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/refs/heads/${encodeURIComponent(cfg.branch)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sha: newCommit.sha })
      });
    } else {
      for (const { it, data } of prepared) {
        const encodedPath = it.ghPath.split("/").map(encodeURIComponent).join("/");
        const b64 = data.isBinary ? data.base64 : gh.utf8ToBase64(data.text);
        await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${encodedPath}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: `chore(drive): init ${folder.name}/${it.name}`,
            content: b64,
            branch: cfg.branch
          })
        });
      }
    }

    await scanDriveGhSyncDiff();
    setStatus(`✅ Drive → GitHub Push完了！(${prepared.length}件 → ${cfg.fullRepo})`, true);
  }

  async function pullGithubItemsToDrive(items, folderOverride = null, cfgOverride = null) {
    const folder = folderOverride || getSelectedDriveSyncFolder();
    const cfg = cfgOverride || readDriveGhFormConfig();
    const gh = getGhPadApi();
    if (!gh || typeof gh.ghFetch !== "function") throw new Error("GitHub Pad が初期化されていません。");

    const targets = (items || []).filter((it) => it.gh);
    if (targets.length === 0) {
      setStatus("ℹ️ DriveへPullするファイルがありません。", true);
      return;
    }

    setStatus(`⬇️ GitHub → Drive「${folder.name}」へ ${targets.length}件を反映中...`, null);
    const token = await getDriveAccessToken();
    const folderCache = new Map();

    for (const it of targets) {
      const isText = isTextSyncFileName(it.name);
      const blob = await gh.ghFetch(`/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/blobs/${it.gh.sha}`);
      const rawB64 = String((blob && blob.content) || "").replace(/\s+/g, "");

      let bodyPayload;
      let mime = "text/plain";
      if (isText) {
        bodyPayload = (it.ghContent !== null && it.ghContent !== undefined)
          ? it.ghContent
          : (rawB64 ? gh.base64ToUtf8(rawB64) : "");
        if (it.name.endsWith(".html") || it.name.endsWith(".htm")) mime = "text/html";
        else if (it.name.endsWith(".json")) mime = "application/json";
        else if (it.name.endsWith(".csv")) mime = "text/csv";
        else if (it.name.endsWith(".md")) mime = "text/markdown";
      } else {
        const binStr = atob(rawB64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
        mime = "application/octet-stream";
        bodyPayload = new Blob([bytes], { type: mime });
      }

      if (it.drive && it.drive.file && !it.drive.isWorkspaceDoc) {
        const resp = await fetch(`${DRIVE_UPLOAD_API}/${encodeURIComponent(it.drive.file.id)}?uploadType=media`, {
          method: "PATCH",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": mime },
          body: bodyPayload
        });
        if (!resp.ok) throw new Error(`Drive更新失敗 (${it.name}): HTTP ${resp.status}`);
      } else {
        const parts = String(it.name).split("/").filter(Boolean);
        const fileName = parts.pop() || it.name;
        let curParent = folder.id;
        for (const seg of parts) {
          curParent = await ensureDriveSubfolder(curParent, seg, token, folderCache);
        }
        await uploadNewDriveTextFile(fileName, bodyPayload, curParent, token, mime);
      }
    }

    await reloadDriveFolderChildren(folder.id);
    await scanDriveGhSyncDiff();
    setStatus(`✅ GitHub → Drive Pull完了！(${targets.length}件を「${folder.name}」へ反映)`, true);
  }

  async function runBulkDriveGhSync(mode) {
    const folder = getSelectedDriveSyncFolder();
    const cfg = readDriveGhFormConfig();
    if (!driveGhDiffItems || driveGhDiffItems.length === 0) {
      await scanDriveGhSyncDiff();
    }
    if (mode === "push") {
      const toPush = driveGhDiffItems.filter((it) => it.status === "drive_only" || it.status === "diff");
      await pushDriveItemsToGithub(toPush, folder, cfg);
    } else if (mode === "pull") {
      const toPull = driveGhDiffItems.filter((it) => it.status === "gh_only" || it.status === "diff");
      await pullGithubItemsToDrive(toPull, folder, cfg);
    } else {
      const toPush = driveGhDiffItems.filter((it) => it.status === "drive_only");
      const toPull = driveGhDiffItems.filter((it) => it.status === "gh_only");
      const conflicts = driveGhDiffItems.filter((it) => it.status === "diff");
      if (toPush.length > 0) await pushDriveItemsToGithub(toPush, folder, cfg);
      if (toPull.length > 0) await pullGithubItemsToDrive(toPull, folder, cfg);
      if (conflicts.length > 0) {
        setStatus(`⚠️ 新規同期完了！競合(🔀差分あり) ${conflicts.length}件は各行の ⬆️ / ⬇️ で選んでね`, true);
      } else if (toPush.length === 0 && toPull.length === 0) {
        setStatus("✅ Drive と GitHub はすでに完全一致しているよ！", true);
      }
    }
  }

  // ==================== WBS × PMBOK 構造ナレッジ登録 & 自己組織化雛形 (v4.0.82) ====================
  const WBS_PHASES = [
    { prefix: "10_initiating", code: "1.0_initiating", label: "1.0 立上げ" },
    { prefix: "20_planning", code: "2.0_planning", label: "2.0 計画" },
    { prefix: "30_executing", code: "3.0_executing", label: "3.0 実行" },
    { prefix: "40_monitoring", code: "4.0_monitoring", label: "4.0 監視・統制" },
    { prefix: "50_closing", code: "5.0_closing", label: "5.0 終結" }
  ];

  function detectWbsPhase(pathStr) {
    const p = String(pathStr || "").toLowerCase();
    for (const w of WBS_PHASES) {
      if (p === w.prefix || p.startsWith(w.prefix + "/") || p.includes("/" + w.prefix + "/")) {
        return w.code;
      }
    }
    return "00_unassigned";
  }

  function buildIdeWbsAiContext() {
    let treeSummary = "（まだ workspace_tree_knowledge に未登録です。必要なら『🌳 構造ナレッジ登録』で蓄積できます）";
    if (window.myhomeCsvPlugin && typeof window.myhomeCsvPlugin.getTableData === "function") {
      const tbl = window.myhomeCsvPlugin.getTableData("workspace_tree_knowledge");
      if (tbl && Array.isArray(tbl.rows) && tbl.rows.length > 0) {
        const sample = tbl.rows.slice(0, 60).map((r) => `- [${r.source_type}/${r.wbs_phase}] ${r.full_path}`).join("\n");
        treeSummary = `登録済み ${tbl.rows.length}件（先頭最大60件）:\n${sample}`;
      }
    }
    return [
      "【MYHOME WBS×PMBOK 標準フォルダ規定（agent.md準拠）】",
      "- 10_initiating/: 立上げ (goals.md=人間専用ロック・書換禁止, charter.md)",
      "- 20_planning/: 計画 (agent.md, team.md, agents/*.md, skills/*.md, bpmn/)",
      "- 30_executing/: 実行 (plugins/*.html, core/*.gs, colab/, n8n_knowledge/ — 既存重複をDuckDBで確認)",
      "- 40_monitoring/: 監視・統制 (init.duckdb.sql, audit_logs/, KPI)",
      "- 50_closing/: 終結 (data/, deliverables/)",
      "",
      "【現在のフォルダ構造ナレッジ（DuckDB: workspace_tree_knowledge）】",
      treeSummary
    ].join("\n");
  }

  async function collectCurrentIdeTreeRows() {
    const nowIso = new Date().toISOString();
    const rows = [];

    if (ideSource === "local") {
      if (!rootDirHandle) throw new Error("先に「📂 フォルダを開く」でローカルフォルダを選択してね。");
      const acc = [];
      await buildLocalTreeRecursive(rootDirHandle, "", 0, acc);
      acc.slice(0, 400).forEach((item) => {
        const fullPath = String(item.path || item.name || "");
        const parts = fullPath.split("/");
        const fileName = parts.pop() || fullPath;
        const folderPath = parts.join("/");
        rows.push({
          node_uid: `local:${rootDirHandle.name}:${fullPath}`,
          source_type: "local",
          root_id: rootDirHandle.name,
          root_name: rootDirHandle.name,
          wbs_phase: detectWbsPhase(fullPath),
          folder_path: folderPath,
          file_name: fileName,
          full_path: fullPath,
          file_type: item.kind === "directory" ? "folder" : (getExt(fileName) || "file"),
          updated_at: nowIso
        });
      });
    } else if (ideSource === "drive") {
      const nodeList = Object.values(driveNodes || {});
      if (nodeList.length === 0) throw new Error("先に「☁️ Drive読込」でドライブフォルダを読み込んでね。");
      const buildPath = (n) => {
        const segs = [];
        let cur = n;
        let guard = 0;
        while (cur && guard < 12) {
          segs.unshift(cur.name);
          cur = cur.parentId ? driveNodes[cur.parentId] : null;
          guard++;
        }
        return segs.join("/");
      };
      nodeList.slice(0, 400).forEach((n) => {
        const fullPath = buildPath(n);
        const parts = fullPath.split("/");
        const fileName = parts.pop() || n.name;
        rows.push({
          node_uid: `drive:${driveRootId}:${n.id}`,
          source_type: "drive",
          root_id: String(driveRootId || "root"),
          root_name: String(driveRootName || "Google Drive"),
          wbs_phase: detectWbsPhase(fullPath),
          folder_path: parts.join("/"),
          file_name: fileName,
          full_path: fullPath,
          file_type: n.kind === "directory" ? "folder" : (getExt(fileName) || "drive_file"),
          updated_at: nowIso
        });
      });
    } else if (ideSource === "gas") {
      if (!Array.isArray(gasProjects) || gasProjects.length === 0) {
        throw new Error("先に「⚡ GAS読込」または「➕ ScriptID追加」でプロジェクトを取得してね。");
      }
      gasProjects.forEach((proj) => {
        const files = gasFilesByProj[proj.id] || [];
        if (files.length === 0) {
          rows.push({
            node_uid: `gas:${proj.id}:__root__`,
            source_type: "gas",
            root_id: proj.id,
            root_name: proj.title || proj.id,
            wbs_phase: "00_unassigned",
            folder_path: "",
            file_name: proj.title || proj.id,
            full_path: proj.title || proj.id,
            file_type: "gas_project",
            updated_at: nowIso
          });
        } else {
          files.forEach((f) => {
            const fullPath = gasDisplayFileName(f);
            const parts = fullPath.split("/");
            const fileName = parts.pop() || fullPath;
            rows.push({
              node_uid: `gas:${proj.id}:${fullPath}`,
              source_type: "gas",
              root_id: proj.id,
              root_name: proj.title || proj.id,
              wbs_phase: detectWbsPhase(fullPath),
              folder_path: parts.join("/"),
              file_name: fileName,
              full_path: fullPath,
              file_type: String(f.type || getExt(fileName) || "gs").toLowerCase(),
              updated_at: nowIso
            });
          });
        }
      });
    } else if (ideSource === "github") {
      const gh = getGhPadApi();
      const ghSt = gh && typeof gh.getState === "function" ? gh.getState() : null;
      const nodes = ghSt && Array.isArray(ghSt.treeNodes) ? ghSt.treeNodes : [];
      if (nodes.length === 0) throw new Error("先に「🐙 GitHub読込」でリポジトリを読み込んでね。");
      const repoId = `${ghSt.owner}/${ghSt.repo}`;
      nodes.slice(0, 400).forEach((n) => {
        const fullPath = String(n.path || "");
        const parts = fullPath.split("/");
        const fileName = parts.pop() || fullPath;
        rows.push({
          node_uid: `github:${repoId}:${fullPath}`,
          source_type: "github",
          root_id: repoId,
          root_name: repoId,
          wbs_phase: detectWbsPhase(fullPath),
          folder_path: parts.join("/"),
          file_name: fileName,
          full_path: fullPath,
          file_type: n.type === "tree" ? "folder" : (getExt(fileName) || "file"),
          updated_at: nowIso
        });
      });
    }

    return rows;
  }

  async function registerIdeTreeToKnowledgeDb() {
    if (!window.myhomeCsvPlugin || typeof window.myhomeCsvPlugin.registerCsvText !== "function") {
      setStatus("❌ DuckDB/テーブル基盤（myhomeCsvPlugin）が見つかりません。", false);
      return;
    }
    try {
      setStatus("🌳 フォルダ構造をスキャン中...", null);
      const rows = await collectCurrentIdeTreeRows();
      if (!rows.length) {
        setStatus("⚠️ 登録対象のファイル・フォルダが見つかりませんでした。", false);
        return;
      }
      const TABLE_NAME = "workspace_tree_knowledge";
      const headers = ["node_uid", "source_type", "root_id", "root_name", "wbs_phase", "folder_path", "file_name", "full_path", "file_type", "updated_at"];
      const existingTbl = typeof window.myhomeCsvPlugin.getTableData === "function"
        ? window.myhomeCsvPlugin.getTableData(TABLE_NAME)
        : null;

      let totalCount = rows.length;
      if (!existingTbl) {
        const lines = [headers.join(",")];
        rows.forEach((r) => {
          lines.push(headers.map((h) => csvEscapeCell(r[h] || "")).join(","));
        });
        window.myhomeCsvPlugin.registerCsvText(TABLE_NAME, lines.join("\n"), "WBS構造ナレッジ");
      } else {
        const existingRows = Array.isArray(existingTbl.rows) ? existingTbl.rows : [];
        const byUid = new Map();
        existingRows.forEach((r, idx) => byUid.set(String(r.node_uid || ""), idx));
        rows.forEach((r) => {
          const idx = byUid.get(String(r.node_uid));
          if (idx !== undefined && typeof window.myhomeCsvPlugin.updateTableRow === "function") {
            window.myhomeCsvPlugin.updateTableRow(TABLE_NAME, idx, r);
          } else if (typeof window.myhomeCsvPlugin.insertTableRow === "function") {
            window.myhomeCsvPlugin.insertTableRow(TABLE_NAME, r);
          }
        });
        const afterTbl = window.myhomeCsvPlugin.getTableData(TABLE_NAME);
        totalCount = afterTbl && Array.isArray(afterTbl.rows) ? afterTbl.rows.length : existingRows.length;
      }

      // WBS 規定診断
      const phaseCounts = {};
      rows.forEach((r) => { phaseCounts[r.wbs_phase] = (phaseCounts[r.wbs_phase] || 0) + 1; });
      const missingPhases = WBS_PHASES.filter((w) => !phaseCounts[w.code]).map((w) => w.prefix);
      const hasAgentMd = rows.some((r) => String(r.file_name).toLowerCase() === "agent.md");
      const diagNote = missingPhases.length === 0 && hasAgentMd
        ? "✅ WBS×PMBOK 準拠OK！"
        : `💡 未整備: ${!hasAgentMd ? "agent.md, " : ""}${missingPhases.join(", ")}`;

      setStatus(`🌳 構造ナレッジ『${TABLE_NAME}』へ ${rows.length}件登録（累計 ${totalCount}件）｜${diagNote}`, true);
    } catch (err) {
      setStatus(`❌ 構造ナレッジ登録エラー: ${err.message}`, false);
    }
  }

  async function initWbsPmbokScaffold() {
    const defaultFiles = [
      {
        path: "10_initiating/goals.md",
        content: "# goals.md — 北極星（オーナー専用ロック）\n\n## プロジェクト目的\n- 既存の業務を壊さず、単一HTML・GAS・GSS・DuckDB・Supabase で最小構成の自律型BPMSを育てる。\n"
      },
      {
        path: "20_planning/agent.md",
        content: "# agent.md — MYHOME 共通行動憲法（WBS × PMBOK 標準規定）\n\n## 1. 標準フォルダ構成\n- `10_initiating/`: 立上げ（`goals.md` は人間専用ロック・書換禁止）\n- `20_planning/`: 計画（`agent.md`, `team.md`, `agents/*.md`, `skills/*.md`, `bpmn/`）\n- `30_executing/`: 実行（`plugins/*.html`, `core/*.gs`, `colab/` — 新規作成前に DuckDB 検索必須）\n- `40_monitoring/`: 監視・統制（`init.duckdb.sql`, 監査ログ, KPI）\n- `50_closing/`: 終結（`data/`, `deliverables/`）\n\n## 2. 自己記憶ルール\n- 変更や新規作成を行ったら `workspace_tree_knowledge`（DuckDB）を更新して引き継ぐ。\n"
      },
      {
        path: "20_planning/team.md",
        content: "# team.md — 役割分担と連絡網\n\n| ID | 役割 | 担当WBS | 備考 |\n| :--- | :--- | :--- | :--- |\n| owner | 北極星・最終承認 | 10_initiating | 人間オーナー |\n| gemi | オーケストレーター | 20_planning〜50_closing | 構成整理・記憶継承 |\n"
      },
      {
        path: "30_executing/README.md",
        content: "# 30_executing\n単一HTMLプラグイン（`plugins/`）・GAS（`core/`）・Python/Colab（`colab/`）の実装置き場。新規作成前に DuckDB で重複検索すること。\n"
      },
      {
        path: "40_monitoring/init.duckdb.sql",
        content: "-- 40_monitoring: フォルダ構造ナレッジ標準テーブル\nCREATE TABLE IF NOT EXISTS workspace_tree_knowledge (\n  node_uid VARCHAR PRIMARY KEY,\n  source_type VARCHAR,\n  root_id VARCHAR,\n  root_name VARCHAR,\n  wbs_phase VARCHAR,\n  folder_path VARCHAR,\n  file_name VARCHAR,\n  full_path VARCHAR,\n  file_type VARCHAR,\n  updated_at TIMESTAMP\n);\n"
      },
      {
        path: "50_closing/README.md",
        content: "# 50_closing\n公開成果物（`data/`）と納品ZIP・ストーリーJSON・マニュアル（`deliverables/`）の置き場。\n"
      }
    ];

    try {
      setStatus("📐 WBS×PMBOK 標準雛形を作成中...", null);
      let createdCount = 0;

      if (ideSource === "local") {
        if (!rootDirHandle) throw new Error("先に「📂 フォルダを開く」でローカルフォルダを選択してね。");
        for (const item of defaultFiles) {
          const parts = item.path.split("/");
          const fname = parts.pop();
          let dir = rootDirHandle;
          for (const seg of parts) {
            dir = await dir.getDirectoryHandle(seg, { create: true });
          }
          try {
            await dir.getFileHandle(fname, { create: false });
          } catch (_) {
            const fh = await dir.getFileHandle(fname, { create: true });
            const w = await fh.createWritable();
            await w.write(item.content);
            await w.close();
            createdCount++;
          }
        }
        await refreshLocalTree();
      } else if (ideSource === "gas") {
        const proj = getSelectedGasProjectObj();
        if (!proj) throw new Error("先に「⚡ GAS読込」で対象GASプロジェクトを選択してね。");
        const existingFiles = gasFilesByProj[proj.id] || (await fetchGasProjectFiles(proj.id));
        const nextFiles = existingFiles.map((f) => ({ name: f.name, type: f.type, source: f.source }));
        const existingNames = new Set(nextFiles.map((f) => gasDisplayFileName({ name: f.name, type: f.type }).toLowerCase()));
        for (const item of defaultFiles) {
          // GASは .html として仮想パス付きで保存できる（.md/.sql を .html コメントラップせずプレフィックス名で保持）
          const gasPath = item.path.replace(/\.(md|sql)$/i, "") + ".html";
          if (!existingNames.has(gasPath.toLowerCase())) {
            nextFiles.push({
              name: gasPath.replace(/\.html$/i, ""),
              type: "HTML",
              source: `<!-- ${item.path} -->\n<pre>\n${item.content.replace(/</g, "&lt;")}\n</pre>`
            });
            createdCount++;
          }
        }
        if (createdCount > 0) {
          await saveGasProjectFiles(proj.id, nextFiles);
          await fetchGasProjectFiles(proj.id, true);
          renderTree();
        }
      } else if (ideSource === "drive") {
        if (!driveRootId) throw new Error("先に「☁️ Drive読込」でドライブフォルダを読み込んでね。");
        const token = await getDriveAccessToken();
        const folderCache = {};
        for (const item of defaultFiles) {
          const parts = item.path.split("/");
          const fname = parts.pop();
          let parentId = driveRootId;
          for (const seg of parts) {
            parentId = await ensureDriveSubfolder(parentId, seg, token, folderCache);
          }
          const exists = Object.values(driveNodes || {}).some((n) => n.parentId === parentId && n.name === fname);
          if (!exists) {
            const boundary = "myhome_wbs_" + Date.now();
            const meta = JSON.stringify({ name: fname, parents: [parentId], mimeType: "text/plain" });
            const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n${item.content}\r\n--${boundary}--`;
            const resp = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart", {
              method: "POST",
              headers: { Authorization: `Bearer ${token}`, "Content-Type": `multipart/related; boundary=${boundary}` },
              body
            });
            if (resp.ok) createdCount++;
          }
        }
        await reloadDriveFolderChildren(driveRootId);
        renderTree();
      } else if (ideSource === "github") {
        const gh = getGhPadApi();
        if (!gh || typeof gh.commitFile !== "function") {
          throw new Error("GitHubコミット機能が見つかりません。PATトークンを設定してリポジトリを読み込んでね。");
        }
        const ghSt = gh.getState();
        const existingSet = new Set((ghSt.treeNodes || []).map((n) => n.path));
        for (const item of defaultFiles) {
          if (!existingSet.has(item.path)) {
            await gh.commitFile(item.path, item.content, `init WBS PMBOK: ${item.path}`);
            createdCount++;
          }
        }
        if (typeof gh.refreshTree === "function") await gh.refreshTree();
      }

      await registerIdeTreeToKnowledgeDb();
      setStatus(`📐 WBS×PMBOK 雛形を ${createdCount}件新規作成し、構造ナレッジにも登録したよ！`, true);
    } catch (err) {
      setStatus(`❌ WBS雛形作成エラー: ${err.message}`, false);
    }
  }

  function initLocalIde() {
    document.querySelectorAll(".ide-source-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchIdeSource(btn.getAttribute("data-ide-source") || "local");
      });
    });

    document.getElementById("localIdeOpenDirBtn")?.addEventListener("click", () => openLocalDirectory().catch(() => {}));
    document.getElementById("localIdeReconnectBtn")?.addEventListener("click", () => reconnectLastDirectory().catch(() => {}));
    document.getElementById("localIdeConnectDriveBtn")?.addEventListener("click", () => connectDriveRoot().catch(() => {}));
    document.getElementById("localIdeConnectGasBtn")?.addEventListener("click", () => connectGasProjects().catch(() => {}));
    document.getElementById("localIdeAddGasByIdBtn")?.addEventListener("click", () => addGasProjectByScriptId().catch(() => {}));
    document.getElementById("localIdeSaveGasTableBtn")?.addEventListener("click", () => saveAllGasProjectsToTable());
    document.getElementById("localIdeOpenGasProjBtn")?.addEventListener("click", () => {
      const targetProj = gasProjects.find((p) => p.id === selectedGasProjectId) || gasProjects[0];
      if (!targetProj) {
        setStatus("⚠️ 先に「⚡ GAS読込」でプロジェクトを選んでね。", false);
        return;
      }
      openGasEditorInTab(targetProj).catch((err) => setStatus(`❌ GASリンク起動エラー: ${err.message}`, false));
    });
    document.getElementById("localIdeConnectGithubBtn")?.addEventListener("click", () => {
      if (window.myhomeGithubPad) window.myhomeGithubPad.connectGithub().catch(() => {});
    });
    document.getElementById("localIdeRefreshBtn")?.addEventListener("click", () => {
      if (ideSource === "github" && window.myhomeGithubPad) window.myhomeGithubPad.connectGithub().catch(() => {});
      else if (ideSource === "drive") connectDriveRoot().catch(() => {});
      else if (ideSource === "gas") connectGasProjects().catch(() => {});
      else refreshLocalTree().catch(() => {});
    });
    document.getElementById("localIdeNewFileBtn")?.addEventListener("click", () => createNewFile().catch(() => {}));
    document.getElementById("localIdeNewFolderBtn")?.addEventListener("click", () => createNewFolder().catch(() => {}));
    document.getElementById("localIdeAiToggleBtn")?.addEventListener("click", () => toggleAiBox());
    document.getElementById("localIdeAiCloseBtn")?.addEventListener("click", () => toggleAiBox(false));
    document.querySelectorAll(".local-ide-ai-mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => setAiPanelMode(btn.getAttribute("data-ai-mode") || "edit"));
    });
    document.querySelectorAll(".local-ide-ai-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const inp = document.getElementById("localIdeAiPromptInput");
        if (inp) {
          inp.value = chip.getAttribute("data-ai-preset") || "";
          inp.focus();
        }
      });
    });
    document.getElementById("localIdeAiRunBtn")?.addEventListener("click", () => runIdeAiGeneration().catch(() => {}));
    document.getElementById("localIdeAiFromChatBtn")?.addEventListener("click", importLastChatCodeToAiPreview);
    document.getElementById("localIdeAiApplySaveBtn")?.addEventListener("click", () => applyAiPendingCode(true).catch(() => {}));
    document.getElementById("localIdeAiApplyOnlyBtn")?.addEventListener("click", () => applyAiPendingCode(false).catch(() => {}));
    document.getElementById("localIdeAiDiscardBtn")?.addEventListener("click", clearAiPreview);
    document.getElementById("localIdeSaveBtn")?.addEventListener("click", () => saveActiveFile().catch(() => {}));
    document.getElementById("localIdeExportLocalBtn")?.addEventListener("click", () => exportActiveTabToLocal().catch(() => {}));
    document.getElementById("localIdeGasRunnerExecBtn")?.addEventListener("click", () => executeGasRunnerFunction().catch(() => {}));
    document.getElementById("localIdeGasRunnerFlowBtn")?.addEventListener("click", async () => {
      const resultEl = document.getElementById("localIdeGasRunnerResult");
      if (window.myhomeGasApi && typeof window.myhomeGasApi.exportWorkflowGuide === "function") {
        const md = await window.myhomeGasApi.exportWorkflowGuide();
        if (resultEl) {
          resultEl.style.display = "block";
          resultEl.classList.remove("is-error");
          resultEl.textContent = md;
        }
        setStatus("📖 実行履歴から使い方フローを出力＆コピーしたよ！", true);
      }
    });
    document.getElementById("localIdeGasRunnerCloseBtn")?.addEventListener("click", closeGasRunner);
    document.getElementById("localIdeSendChatBtn")?.addEventListener("click", sendActiveFileToChat);
    document.getElementById("localIdeKnowledgeBtn")?.addEventListener("click", () => registerTabToKnowledgeDb());
    document.getElementById("localIdeTreeKnowledgeBtn")?.addEventListener("click", () => registerIdeTreeToKnowledgeDb());
    document.getElementById("localIdeInitWbsBtn")?.addEventListener("click", () => initWbsPmbokScaffold());
    document.getElementById("localIdeHtmlPreviewBtn")?.addEventListener("click", previewActiveHtmlFile);
    document.getElementById("localIdeRunRpaBtn")?.addEventListener("click", () => runActiveTabAsRpa().catch((err) => setStatus(`❌ RPA実行エラー: ${err.message}`, false)));
    document.getElementById("localIdePreviewRefreshBtn")?.addEventListener("click", () => {
      const tab = openTabs.find((t) => t.key === activeTabKey);
      renderHtmlPreviewPane(tab || null);
      setStatus("🔄 プレビューを再描画したよ！", true);
    });
    document.getElementById("localIdePreviewNewTabBtn")?.addEventListener("click", openPreviewInNewTab);
    document.querySelectorAll(".ide-editor-submode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        editorSubMode = btn.getAttribute("data-editor-submode") || "source";
        applyEditorSubMode();
      });
    });

    // 同期パネル開閉 & アクション
    document.getElementById("localIdeToggleSyncBtn")?.addEventListener("click", () => {
      const panel = document.getElementById("localIdeSyncPanel");
      if (!panel) return;
      const open = panel.style.display === "none" || !panel.style.display;
      panel.style.display = open ? "block" : "none";
      updateSyncLabels();
    });
    document.getElementById("ideSyncScanBtn")?.addEventListener("click", () => scanSyncDiff().catch(() => {}));
    document.getElementById("ideSyncPullBtn")?.addEventListener("click", () => runBulkSync("pull").catch((e) => setStatus(`❌ 同期エラー: ${e.message}`, false)));
    document.getElementById("ideSyncPushBtn")?.addEventListener("click", () => runBulkSync("push").catch((e) => setStatus(`❌ 同期エラー: ${e.message}`, false)));
    document.getElementById("ideSyncBothBtn")?.addEventListener("click", () => runBulkSync("both").catch((e) => setStatus(`❌ 同期エラー: ${e.message}`, false)));

    // ☁️ Drive ⇄ 🐙 GitHub 同期パネル開閉 & アクション (v4.0.83)
    loadDriveGhBindings().catch(() => {});
    document.getElementById("localIdeToggleDriveGhSyncBtn")?.addEventListener("click", () => {
      const panel = document.getElementById("localIdeDriveGhSyncPanel");
      if (!panel) return;
      const open = panel.style.display === "none" || !panel.style.display;
      panel.style.display = open ? "block" : "none";
      if (open) openDriveGhSyncPanel(true);
    });
    document.getElementById("driveGhSyncRepoSelect")?.addEventListener("change", (e) => {
      const inp = document.getElementById("driveGhSyncRepoCustomInput");
      if (inp && e.target.value) inp.value = e.target.value;
    });
    document.getElementById("driveGhSyncLoadReposBtn")?.addEventListener("click", () => {
      const gh = getGhPadApi();
      if (!gh || typeof gh.loadRepos !== "function") return;
      setStatus("🔄 GitHubリポジトリ一覧を取得中...", null);
      gh.loadRepos()
        .then((list) => {
          refreshDriveGhRepoSelect();
          setStatus(`📚 GitHubリポジトリ ${list.length}件を読み込んだよ！`, true);
        })
        .catch((e) => setStatus(`❌ リポ取得エラー: ${e.message}`, false));
    });
    document.getElementById("driveGhSyncTokenSaveBtn")?.addEventListener("click", () => {
      const tok = (document.getElementById("driveGhSyncTokenInput")?.value || "").trim();
      const gh = getGhPadApi();
      if (gh && typeof gh.setToken === "function") {
        gh.setToken(tok);
        updateDriveGhPatBadge();
        setStatus("🔑 GitHub PATトークンを保存したよ！", true);
        if (tok && typeof gh.loadRepos === "function") {
          gh.loadRepos().then(() => refreshDriveGhRepoSelect()).catch(() => {});
        }
      }
    });
    document.getElementById("driveGhSyncSaveCfgBtn")?.addEventListener("click", () => {
      try {
        saveCurrentDriveGhBinding();
      } catch (e) {
        setStatus(`⚠️ ${e.message}`, false);
      }
    });
    document.getElementById("driveGhSyncScanBtn")?.addEventListener("click", () => {
      scanDriveGhSyncDiff().catch((e) => setStatus(`❌ スキャンエラー: ${e.message}`, false));
    });
    document.getElementById("driveGhSyncPushBtn")?.addEventListener("click", () => {
      runBulkDriveGhSync("push").catch((e) => setStatus(`❌ Pushエラー: ${e.message}`, false));
    });
    document.getElementById("driveGhSyncPullBtn")?.addEventListener("click", () => {
      runBulkDriveGhSync("pull").catch((e) => setStatus(`❌ Pullエラー: ${e.message}`, false));
    });
    document.getElementById("driveGhSyncBothBtn")?.addEventListener("click", () => {
      runBulkDriveGhSync("both").catch((e) => setStatus(`❌ 双方向同期エラー: ${e.message}`, false));
    });

        // ⚡ GAS ⇄ 🐙 GitHub 同期パネル開閉 & アクション
    loadGasGhBindings().then(() => { if (ideSource === "gas") renderTree(); }).catch(() => {});
    document.getElementById("localIdeToggleGasGhSyncBtn")?.addEventListener("click", () => {
      const panel = document.getElementById("localIdeGasGhSyncPanel");
      if (!panel) return;
      const open = panel.style.display === "none" || !panel.style.display;
      panel.style.display = open ? "block" : "none";
      if (open) openGasGhSyncPanelForProject(selectedGasProjectId, true);
    });
    document.getElementById("gasGhSyncRepoSelect")?.addEventListener("change", (e) => {
      const inp = document.getElementById("gasGhSyncRepoCustomInput");
      if (inp && e.target.value) inp.value = e.target.value;
    });
    document.getElementById("gasGhSyncLoadReposBtn")?.addEventListener("click", () => {
      const gh = getGhPadApi();
      if (!gh || typeof gh.loadRepos !== "function") return;
      setStatus("🔄 GitHubリポジトリ一覧を取得中...", null);
      gh.loadRepos()
        .then((list) => {
          refreshGasGhRepoSelect();
          setStatus(`📚 GitHubリポジトリ ${list.length}件を読み込んだよ！`, true);
        })
        .catch((e) => setStatus(`❌ リポ取得エラー: ${e.message}`, false));
    });
    document.getElementById("gasGhSyncTokenSaveBtn")?.addEventListener("click", () => {
      const tok = (document.getElementById("gasGhSyncTokenInput")?.value || "").trim();
      const gh = getGhPadApi();
      if (gh && typeof gh.setToken === "function") {
        gh.setToken(tok);
        updateGasGhPatBadge();
        setStatus("🔑 GitHub PATトークンを保存したよ！", true);
        if (tok && typeof gh.loadRepos === "function") {
          gh.loadRepos().then(() => refreshGasGhRepoSelect()).catch(() => {});
        }
      }
    });
    document.getElementById("gasGhSyncSaveCfgBtn")?.addEventListener("click", () => {
      try { saveCurrentGasGhBinding(); } catch (e) { setStatus(`❌ ${e.message}`, false); }
    });
    document.getElementById("gasGhSyncScanBtn")?.addEventListener("click", () => {
      scanGasGhSyncDiff().catch((e) => setStatus(`❌ スキャンエラー: ${e.message}`, false));
    });
    document.getElementById("gasGhSyncPushBtn")?.addEventListener("click", () => {
      runBulkGasGhSync("push").catch((e) => setStatus(`❌ Pushエラー: ${e.message}`, false));
    });
    document.getElementById("gasGhSyncPullBtn")?.addEventListener("click", () => {
      runBulkGasGhSync("pull").catch((e) => setStatus(`❌ Pullエラー: ${e.message}`, false));
    });
    document.getElementById("gasGhSyncBothBtn")?.addEventListener("click", () => {
      runBulkGasGhSync("both").catch((e) => setStatus(`❌ 双方向同期エラー: ${e.message}`, false));
    });

    const filterInput = document.getElementById("localIdeFilterInput");
    if (filterInput) filterInput.addEventListener("input", renderTree);

    const hideIgnoredCheck = document.getElementById("localIdeHideIgnoredCheck");
    if (hideIgnoredCheck) {
      hideIgnoredCheck.addEventListener("change", () => {
        hideIgnoredDirs = Boolean(hideIgnoredCheck.checked);
        if (ideSource === "local") refreshLocalTree().catch(() => {});
      });
    }

    document.getElementById("localIdeGrepBtn")?.addEventListener("click", () => runWorkspaceGrep().catch(() => {}));
    document.getElementById("localIdeGrepInput")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        runWorkspaceGrep().catch(() => {});
      }
    });

    document.querySelectorAll(".local-ide-mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        viewMode = btn.getAttribute("data-ide-mode") || "split";
        // D&D アップロード・ルートドロップ・アップロードボタン初期化
    const treeListEl = document.getElementById("localIdeTreeList");
    if (treeListEl) {
      treeListEl.addEventListener("dragover", (ev) => {
        if (!hasDroppedFiles(ev)) return;
        ev.preventDefault();
        treeListEl.classList.add("ide-drop-active");
      });
      treeListEl.addEventListener("dragleave", (ev) => {
        if (ev.target === treeListEl) treeListEl.classList.remove("ide-drop-active");
      });
      treeListEl.addEventListener("drop", (ev) => {
        if (!hasDroppedFiles(ev)) return;
        ev.preventDefault();
        clearDropHighlights();
        if (ideSource === "gas") {
          handleExternalDropToGas(ev, null, null).catch((err) => setStatus(`❌ GASアップロードエラー: ${err.message}`, false));
        } else if (ideSource === "drive") {
          handleExternalDropToDrive(ev, selectedDriveFolderId || driveRootId || "root").catch((err) => setStatus(`❌ Driveアップロードエラー: ${err.message}`, false));
        } else if (ideSource === "github") {
          (async () => {
            const items = await collectDroppedEntries(ev.dataTransfer);
            const ghSt = window.myhomeGithubPad ? window.myhomeGithubPad.getState() : null;
            await window.myhomeGithubPad.uploadItemsToGithub(items, ghSt ? ghSt.selectedDirPath : "");
          })().catch((err) => setStatus(`❌ GitHubアップロードエラー: ${err.message}`, false));
        } else {
          handleExternalDropToLocal(ev, selectedLocalDirPath || "").catch((err) => setStatus(`❌ ローカルアップロードエラー: ${err.message}`, false));
        }
      });
    }

    const rootDropBar = document.getElementById("localIdeRootDropBar");
    if (rootDropBar) {
      rootDropBar.addEventListener("dragover", (ev) => {
        const hasFiles = hasDroppedFiles(ev);
        const hasDrag = Boolean(dragPayload);
        if (!hasFiles && !hasDrag) return;
        ev.preventDefault();
        rootDropBar.classList.add("ide-drop-target");
      });
      rootDropBar.addEventListener("dragleave", () => rootDropBar.classList.remove("ide-drop-target"));
      rootDropBar.addEventListener("drop", (ev) => {
        ev.preventDefault();
        clearDropHighlights();
        if (hasDroppedFiles(ev)) {
          if (ideSource === "drive") {
            handleExternalDropToDrive(ev, driveRootId || "root").catch((err) => setStatus(`❌ Driveアップロードエラー: ${err.message}`, false));
          } else if (ideSource === "github") {
            (async () => {
              const items = await collectDroppedEntries(ev.dataTransfer);
              await window.myhomeGithubPad.uploadItemsToGithub(items, "");
            })().catch((err) => setStatus(`❌ GitHubアップロードエラー: ${err.message}`, false));
          } else {
            handleExternalDropToLocal(ev, "").catch((err) => setStatus(`❌ ローカルアップロードエラー: ${err.message}`, false));
          }
          return;
        }
        if (dragPayload) {
          const payload = dragPayload;
          dragPayload = null;
          if (payload.source === "drive") {
            moveDriveNode(payload, driveRootId || "root").catch((err) => setStatus(`❌ Drive移動エラー: ${err.message}`, false));
          } else {
            moveLocalNode(payload, "").catch((err) => setStatus(`❌ 移動エラー: ${err.message}`, false));
          }
        }
      });
    }

    const upFilesInput = document.getElementById("localIdeUploadFilesInput");
    const upFolderInput = document.getElementById("localIdeUploadFolderInput");

    document.getElementById("localIdeUploadFilesBtn")?.addEventListener("click", () => upFilesInput?.click());
    document.getElementById("localIdeAddFileUploadBtn")?.addEventListener("click", () => upFilesInput?.click());
    document.getElementById("localIdeUploadFolderBtn")?.addEventListener("click", () => upFolderInput?.click());

    const handleInputFiles = async (fileList) => {
      const files = Array.from(fileList || []);
      if (files.length === 0) return;
      const items = files.map((f) => ({ file: f, relPath: f.webkitRelativePath || f.name }));
      if (ideSource === "gas") {
        await uploadItemsToGas(items);
      } else if (ideSource === "drive") {
        await uploadItemsToDrive(items, selectedDriveFolderId || driveRootId || "root");
      } else if (ideSource === "github") {
        const ghSt = window.myhomeGithubPad ? window.myhomeGithubPad.getState() : null;
        await window.myhomeGithubPad.uploadItemsToGithub(items, ghSt ? ghSt.selectedDirPath : "");
      } else {
        await uploadItemsToLocal(items, selectedLocalDirPath || "");
      }
    };
    upFilesInput?.addEventListener("change", () => {
      handleInputFiles(upFilesInput.files).catch((err) => setStatus(`❌ アップロードエラー: ${err.message}`, false));
      upFilesInput.value = "";
    });
    upFolderInput?.addEventListener("change", () => {
      handleInputFiles(upFolderInput.files).catch((err) => setStatus(`❌ フォルダアップロードエラー: ${err.message}`, false));
      upFolderInput.value = "";
    });

    applyViewMode();
      });
    });

    if (window.myhomeGithubPad && typeof window.myhomeGithubPad.init === "function") {
      window.myhomeGithubPad.init({
        getIdeSource: () => ideSource,
        setStatus,
        renderTree,
        collectDroppedEntries,
        hasDroppedFiles,
        clearDropHighlights,
        updateOpenGithubTabPaths: (owner, repo, branch, pairs) => {
          let changed = false;
          (pairs || []).forEach(({ oldFilePath, newFilePath }) => {
            const oldKey = `github:${owner}/${repo}@${branch}:${oldFilePath}`;
            const newKey = `github:${owner}/${repo}@${branch}:${newFilePath}`;
            const tab = openTabs.find((t) => t.key === oldKey);
            if (tab) {
              tab.key = newKey;
              tab.path = newFilePath;
              tab.name = newFilePath.split("/").pop() || newFilePath;
              if (activeTabKey === oldKey) activeTabKey = newKey;
              changed = true;
            }
          });
          if (changed) renderTabs();
        },
        activateExistingTab: (key) => {
          if (openTabs.some((t) => t.key === key)) {
            activateTab(key);
            return true;
          }
          return false;
        },
        openExternalTab: (tabData) => {
          const tab = {
            key: tabData.key,
            sourceType: tabData.sourceType || "github",
            path: tabData.path || "",
            name: tabData.name || "file",
            viewKind: tabData.viewKind || "code",
            content: tabData.content || "",
            savedContent: tabData.savedContent || "",
            dirty: false,
            imageUrl: tabData.imageUrl || "",
            ghOwner: tabData.ghOwner || "",
            ghRepo: tabData.ghRepo || "",
            ghBranch: tabData.ghBranch || "",
            ghSha: tabData.ghSha || ""
          };
          openTabs.push(tab);
          activateTab(tab.key);
          renderTree();
          if (tab.viewKind === "code") renderOutline(tab);
        }
      });
    }
    applyViewMode();
    switchIdeSource("local");
    renderTabs();

    loadLastDirHandle().then((h) => {
      if (h) updateReconnectBtnVisibility(true);
    }).catch(() => {});
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initLocalIde);
  } else {
    initLocalIde();
  }
})();
