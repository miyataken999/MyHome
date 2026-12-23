/* ==================== MyHome Google Drive 画像保存・フォルダツリー・一覧プラグイン (v3.9.4) ==================== */
(function () {
  const DRIVE_FOLDER_STORAGE_KEY = "myhome_drive_image_folder_v1";
  let cachedFolders = [];
  let cachedRootId = "";
  const expandedFolderIds = new Set();

  function $(id) { return document.getElementById(id); }

  function escapeHtml(raw) {
    return String(raw || "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function setDriveImageStatus(msg, isOk = null) {
    const el = $("driveImageStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.style.color = isOk === true ? "var(--teal-dark, #0f766e)" : (isOk === false ? "#c0392b" : "var(--muted, #64748b)");
  }

  function loadDriveFolderId() {
    try {
      const val = localStorage.getItem(DRIVE_FOLDER_STORAGE_KEY) || "";
      const inp = $("cfgDriveImageFolderId");
      if (inp && !inp.value) inp.value = val;
      syncFolderSelectValue(val);
      return val;
    } catch (_) { return ""; }
  }

  function getSelectedFolderId() {
    const inp = $("cfgDriveImageFolderId");
    const sel = $("cfgDriveFolderSelect");
    return String((inp && inp.value) || (sel && sel.value) || loadDriveFolderId() || "").trim();
  }

  function updateTreeSelectionHighlight(selectedId) {
    const treeEl = $("driveFolderTree");
    if (!treeEl) return;
    treeEl.querySelectorAll(".drive-tree-row").forEach((row) => {
      const fid = row.getAttribute("data-folder-id") || "";
      const isSelected = fid === selectedId;
      row.style.background = isSelected ? "#ccfbf1" : "transparent";
      row.style.borderColor = isSelected ? "#0d9488" : "transparent";
      row.style.fontWeight = isSelected ? "700" : "500";
    });
  }

  function saveDriveFolderId(val) {
    const clean = String(val || "").trim();
    try { localStorage.setItem(DRIVE_FOLDER_STORAGE_KEY, clean); } catch (_) {}
    syncFolderSelectValue(clean);
    updateTreeSelectionHighlight(clean);
  }

  function selectFolder(folderId, label = "") {
    const clean = String(folderId || "").trim();
    const inp = $("cfgDriveImageFolderId");
    if (inp) inp.value = clean;
    saveDriveFolderId(clean);

    if (clean && cachedFolders.length > 0) {
      const byId = new Map(cachedFolders.map((f) => [f.id, f]));
      let cur = byId.get(clean);
      const guard = new Set();
      while (cur && Array.isArray(cur.parents) && cur.parents.length > 0) {
        const pid = cur.parents[0];
        if (guard.has(pid)) break;
        guard.add(pid);
        expandedFolderIds.add(pid);
        cur = byId.get(pid);
      }
      renderFolderTree();
    }

    if (clean) {
      const shown = label || (cachedFolders.find((f) => f.id === clean)?.name) || clean;
      setDriveImageStatus(`📂 保存先を選択: ${shown}`, true);
    } else {
      setDriveImageStatus("📁 保存先: マイドライブ直下（指定なし）", true);
    }
  }

  function syncFolderSelectValue(folderId) {
    const sel = $("cfgDriveFolderSelect");
    if (!sel) return;
    const clean = String(folderId || "").trim();
    if (!clean) {
      sel.value = "";
      return;
    }
    const exists = Array.from(sel.options).some((opt) => opt.value === clean);
    if (!exists) {
      const opt = document.createElement("option");
      opt.value = clean;
      opt.textContent = `📌 指定中フォルダ (${clean.slice(0, 12)}...)`;
      sel.appendChild(opt);
    }
    sel.value = clean;
  }

  async function getAccessToken() {
    if (!window.myhomeGasApi || typeof window.myhomeGasApi.getAccessToken !== "function") {
      throw new Error("OAuth2認証プラグイン（gas_api_plugin）が準備できていません");
    }
    return await window.myhomeGasApi.getAccessToken(false);
  }

  const DRIVE_FILES_API = ["https://www.googleapis.com", "drive", "v3", "files"].join("/");

  async function fetchRootFolderId(token) {
    if (cachedRootId) return cachedRootId;
    try {
      const resp = await fetch(`${DRIVE_FILES_API}/root?fields=id`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (resp.ok) {
        const data = await resp.json().catch(() => ({}));
        if (data.id) cachedRootId = data.id;
      }
    } catch (_) {}
    return cachedRootId;
  }

  const loadedChildParentIds = new Set();

  function upsertFoldersIntoCache(newItems) {
    const map = new Map(cachedFolders.map((f) => [f.id, f]));
    newItems.forEach((f) => {
      if (!f || !f.id) return;
      const prev = map.get(f.id) || {};
      map.set(f.id, {
        ...prev,
        ...f,
        isRootChild: Boolean(prev.isRootChild || f.isRootChild)
      });
    });
    cachedFolders = Array.from(map.values());
  }

  function isHiddenByAncestor(node, allById, memo = new Map(), visiting = new Set()) {
    if (!node) return false;
    if (memo.has(node.id)) return memo.get(node.id);
    if (isSystemOrHiddenFolder(node)) {
      memo.set(node.id, true);
      return true;
    }
    if (visiting.has(node.id)) return false;
    visiting.add(node.id);
    const parents = Array.isArray(node.parents) ? node.parents : [];
    let hidden = false;
    for (const pid of parents) {
      const pNode = allById.get(pid);
      if (pNode && isHiddenByAncestor(pNode, allById, memo, visiting)) {
        hidden = true;
        break;
      }
    }
    visiting.delete(node.id);
    memo.set(node.id, hidden);
    return hidden;
  }

  function buildFolderTreeModel(folders) {
    const byId = new Map();
    folders.forEach((f) => {
      byId.set(f.id, { ...f, children: [] });
    });

    const roots = [];
    const sharedOrOrphans = [];

    byId.forEach((node) => {
      const parents = Array.isArray(node.parents) ? node.parents : [];
      const parentId = parents.find((pid) => byId.has(pid));
      if (parentId) {
        byId.get(parentId).children.push(node);
      } else if (node.isRootChild || (cachedRootId && parents.includes(cachedRootId))) {
        roots.push(node);
      } else {
        // 親フォルダが未取得（500件上限外）または共有アイテムはルート直下に混ぜない
        sharedOrOrphans.push(node);
      }
    });

    const sortNodes = (arr) => {
      arr.sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ja"));
      arr.forEach((n) => sortNodes(n.children));
    };
    sortNodes(roots);
    sortNodes(sharedOrOrphans);

    return { byId, roots, sharedOrOrphans };
  }

  async function fetchChildFolders(parentId) {
    if (!parentId || loadedChildParentIds.has(parentId)) return [];
    loadedChildParentIds.add(parentId);
    try {
      const token = await getAccessToken();
      const onlyMyDrive = Boolean($("driveOnlyMyDriveCheck")?.checked);
      const safePid = String(parentId).replace(/'/g, "\\'");
      const qParts = [
        `'${safePid}' in parents`,
        "mimeType = 'application/vnd.google-apps.folder'",
        "trashed = false"
      ];
      if (onlyMyDrive) qParts.push("'me' in owners");
      const q = encodeURIComponent(qParts.join(" and "));
      const url = `${DRIVE_FILES_API}?q=${q}&fields=nextPageToken,files(id,name,parents,modifiedTime,ownedByMe,shared)&orderBy=name&pageSize=100`;
      const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) return [];
      const files = Array.isArray(data.files) ? data.files : [];
      if (files.length > 0) {
        upsertFoldersIntoCache(files);
        populateHierarchicalSelect(cachedFolders);
        renderFolderTree();
      }
      return files;
    } catch (_) {
      return [];
    }
  }

  function renderFolderTree() {
    const wrap = $("driveFolderTreeWrap");
    const treeEl = $("driveFolderTree");
    if (!treeEl) return;
    if (wrap) wrap.style.display = "block";

    const filterText = String($("driveFolderFilterInput")?.value || "").trim().toLowerCase();
    const hideSystem = Boolean($("driveHideSystemFoldersCheck")?.checked);
    const selectedId = getSelectedFolderId();
    const allById = new Map(cachedFolders.map((f) => [f.id, f]));
    const hiddenMemo = new Map();
    const visibleSourceFolders = hideSystem
      ? cachedFolders.filter((f) => !isHiddenByAncestor(f, allById, hiddenMemo))
      : cachedFolders;
    const { roots, sharedOrOrphans } = buildFolderTreeModel(visibleSourceFolders);

    const matchesFilter = (node) => {
      if (!filterText) return true;
      if (String(node.name || "").toLowerCase().includes(filterText)) return true;
      return node.children.some(matchesFilter);
    };

    treeEl.innerHTML = "";

    const rootRow = document.createElement("div");
    rootRow.className = "drive-tree-row";
    rootRow.setAttribute("data-folder-id", "");
    rootRow.style.cssText = "display:flex; align-items:center; gap:4px; padding:4px 6px; border-radius:5px; border:1px solid transparent; cursor:pointer; font-size:11.5px;";
    rootRow.innerHTML = `<span>🏠</span><span style="flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">マイドライブ直下（指定なし）</span>`;
    rootRow.addEventListener("click", () => selectFolder("", "マイドライブ直下"));
    treeEl.appendChild(rootRow);

    function appendNodes(nodes, depth) {
      nodes.forEach((node) => {
        if (!matchesFilter(node)) return;
        const hasChildren = node.children.length > 0;
        const canLazyLoad = !loadedChildParentIds.has(node.id);
        const isExpanded = filterText ? true : expandedFolderIds.has(node.id);

        const row = document.createElement("div");
        row.className = "drive-tree-row";
        row.setAttribute("data-folder-id", node.id);
        row.style.cssText = `display:flex; align-items:center; gap:4px; padding:3px 6px 3px ${8 + depth * 14}px; border-radius:5px; border:1px solid transparent; cursor:pointer; font-size:11px;`;

        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.style.cssText = "width:16px; height:16px; padding:0; border:none; background:transparent; cursor:pointer; font-size:9px; color:#475569; flex-shrink:0;";
        if (hasChildren || canLazyLoad) {
          toggleBtn.textContent = isExpanded ? "▼" : "▶";
          toggleBtn.title = isExpanded ? "折りたたむ" : "展開して子フォルダを取得";
          toggleBtn.addEventListener("click", async (ev) => {
            ev.stopPropagation();
            if (expandedFolderIds.has(node.id)) {
              expandedFolderIds.delete(node.id);
              renderFolderTree();
            } else {
              expandedFolderIds.add(node.id);
              renderFolderTree();
              if (!loadedChildParentIds.has(node.id)) {
                await fetchChildFolders(node.id);
              }
            }
          });
        } else {
          toggleBtn.textContent = "•";
          toggleBtn.style.opacity = "0.4";
          toggleBtn.style.cursor = "default";
        }

        const iconSpan = document.createElement("span");
        iconSpan.textContent = isExpanded && hasChildren ? "📂" : "📁";
        iconSpan.style.flexShrink = "0";

        const nameSpan = document.createElement("span");
        nameSpan.textContent = node.name || "(名称未設定)";
        nameSpan.style.cssText = "flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;";
        nameSpan.title = `${node.name} (ID: ${node.id})`;

        row.appendChild(toggleBtn);
        row.appendChild(iconSpan);
        row.appendChild(nameSpan);

        if (hasChildren) {
          const countSpan = document.createElement("span");
          countSpan.textContent = String(node.children.length);
          countSpan.style.cssText = "font-size:9.5px; color:#64748b; background:#e2e8f0; border-radius:999px; padding:0 5px; flex-shrink:0;";
          row.appendChild(countSpan);
        }

        row.addEventListener("click", async () => {
          if (!expandedFolderIds.has(node.id)) {
            expandedFolderIds.add(node.id);
          }
          selectFolder(node.id, node.name);
          if (!loadedChildParentIds.has(node.id)) {
            await fetchChildFolders(node.id);
          }
        });

        treeEl.appendChild(row);

        if (hasChildren && isExpanded) {
          appendNodes(node.children, depth + 1);
        }
      });
    }

    appendNodes(roots, 0);

    if (sharedOrOrphans.length > 0) {
      const visibleShared = sharedOrOrphans.filter(matchesFilter);
      if (visibleShared.length > 0) {
        const sep = document.createElement("div");
        sep.style.cssText = "font-size:10px; color:#64748b; padding:5px 6px 2px; border-top:1px dashed #cbd5e1; margin-top:4px;";
        sep.textContent = "🤝 共有アイテム・その他（親フォルダ未取得）";
        treeEl.appendChild(sep);
        appendNodes(visibleShared, 0);
      }
    }

    if (roots.length === 0 && sharedOrOrphans.length === 0) {
      const empty = document.createElement("div");
      empty.style.cssText = "font-size:11px; color:var(--muted); padding:6px;";
      empty.textContent = "フォルダが見つかりませんでした。";
      treeEl.appendChild(empty);
    }

    updateTreeSelectionHighlight(selectedId);
  }

  function isSystemOrHiddenFolder(f) {
    const name = String((f && f.name) || "").trim();
    if (!name) return true;
    if (name.startsWith("!") || name.startsWith(".") || name.startsWith("#") || name.startsWith("_")) return true;
    const lower = name.toLowerCase();
    if (["__pycache__", "node_modules", ".git", ".ipynb_checkpoints", "appsheet"].includes(lower)) return true;
    return false;
  }

  function populateHierarchicalSelect(folders) {
    const sel = $("cfgDriveFolderSelect");
    if (!sel) return;
    const currentVal = getSelectedFolderId();
    const hideSystem = Boolean($("driveHideSystemFoldersCheck")?.checked);
    const allById = new Map(folders.map((f) => [f.id, f]));
    const hiddenMemo = new Map();
    const filtered = hideSystem ? folders.filter((f) => !isHiddenByAncestor(f, allById, hiddenMemo)) : folders;
    const { roots, sharedOrOrphans } = buildFolderTreeModel(filtered);

    sel.innerHTML = "";
    const rootOpt = document.createElement("option");
    rootOpt.value = "";
    rootOpt.textContent = "🏠 マイドライブ直下（指定なし）";
    sel.appendChild(rootOpt);

    function appendOptions(nodes, prefix) {
      nodes.forEach((node) => {
        const opt = document.createElement("option");
        opt.value = node.id;
        opt.textContent = `${prefix}📁 ${node.name}`;
        sel.appendChild(opt);
        if (node.children.length > 0) {
          appendOptions(node.children, `${prefix}　`);
        }
      });
    }

    appendOptions(roots, "");
    appendOptions(sharedOrOrphans, "🤝 ");
    syncFolderSelectValue(currentVal);
  }

  async function listDriveFolders(maxPages = 5) {
    setDriveImageStatus("⏳ Driveからルート＆フォルダツリーを取得中...", null);
    try {
      const token = await getAccessToken();
      await fetchRootFolderId(token);
      loadedChildParentIds.clear();

      const folderMap = new Map();
      const onlyMyDrive = Boolean($("driveOnlyMyDriveCheck")?.checked);

      // 1. まず確実にマイドライブ直下（'root' in parents）のフォルダを取得して第1階層を確定させる
      const rootQParts = ["'root' in parents", "mimeType = 'application/vnd.google-apps.folder'", "trashed = false"];
      if (onlyMyDrive) rootQParts.push("'me' in owners");
      let rootPageToken = "";
      for (let page = 0; page < 3; page++) {
        const rq = encodeURIComponent(rootQParts.join(" and "));
        let rUrl = `${DRIVE_FILES_API}?q=${rq}&fields=nextPageToken,files(id,name,parents,modifiedTime,ownedByMe,shared)&orderBy=name&pageSize=100`;
        if (rootPageToken) rUrl += `&pageToken=${encodeURIComponent(rootPageToken)}`;
        const rResp = await fetch(rUrl, { headers: { Authorization: `Bearer ${token}` } });
        const rData = await rResp.json().catch(() => ({}));
        if (!rResp.ok) break;
        const rBatch = Array.isArray(rData.files) ? rData.files : [];
        rBatch.forEach((f) => {
          folderMap.set(f.id, { ...f, isRootChild: true });
        });
        if (!rData.nextPageToken) break;
        rootPageToken = rData.nextPageToken;
      }

      // 2. ツリー全体構築のため最近のフォルダ一覧も取得してマージ
      let pageToken = "";
      const qParts = ["mimeType = 'application/vnd.google-apps.folder'", "trashed = false"];
      if (onlyMyDrive) qParts.push("'me' in owners");
      const rawQ = qParts.join(" and ");

      for (let page = 0; page < maxPages; page++) {
        const q = encodeURIComponent(rawQ);
        let url = `${DRIVE_FILES_API}?q=${q}&fields=nextPageToken,files(id,name,parents,modifiedTime,ownedByMe,shared)&orderBy=modifiedTime desc&pageSize=100`;
        if (pageToken) url += `&pageToken=${encodeURIComponent(pageToken)}`;

        const resp = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          throw new Error(data.error ? `${data.error.code || resp.status}: ${data.error.message}` : `HTTP ${resp.status}`);
        }
        const batch = Array.isArray(data.files) ? data.files : [];
        batch.forEach((f) => {
          const prev = folderMap.get(f.id);
          folderMap.set(f.id, {
            ...f,
            isRootChild: Boolean((prev && prev.isRootChild) || (cachedRootId && Array.isArray(f.parents) && f.parents.includes(cachedRootId)))
          });
        });
        if (!data.nextPageToken) break;
        pageToken = data.nextPageToken;
      }

      cachedFolders = Array.from(folderMap.values());
      populateHierarchicalSelect(cachedFolders);
      renderFolderTree();

      setDriveImageStatus(`✅ フォルダツリーを取得しました（${cachedFolders.length}件）`, true);
      return cachedFolders;
    } catch (err) {
      setDriveImageStatus(`❌ フォルダ一覧取得エラー: ${err.message}`, false);
      throw err;
    }
  }

  async function createDriveFolder(folderName, parentFolderId = "") {
    const cleanName = String(folderName || "").trim();
    if (!cleanName) return null;
    const parentId = String(parentFolderId || "").trim();
    setDriveImageStatus(`⏳ フォルダ作成中: ${cleanName}...`, null);
    try {
      const token = await getAccessToken();
      const body = {
        name: cleanName,
        mimeType: "application/vnd.google-apps.folder"
      };
      if (parentId) body.parents = [parentId];

      const resp = await fetch(`${DRIVE_FILES_API}?fields=id,name,parents,modifiedTime`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.error ? `${data.error.code || resp.status}: ${data.error.message}` : `HTTP ${resp.status}`);
      }

      if (parentId) expandedFolderIds.add(parentId);
      cachedFolders = [...cachedFolders, data];
      populateHierarchicalSelect(cachedFolders);
      selectFolder(data.id, data.name);
      renderFolderTree();

      setDriveImageStatus(`✅ フォルダを作成して選択したよ: ${data.name}`, true);
      return data;
    } catch (err) {
      setDriveImageStatus(`❌ フォルダ作成エラー: ${err.message}`, false);
      throw err;
    }
  }

  async function uploadImageToDrive(dataUrlOrBase64, mimeType = "image/png", fileName = "", folderIdArg = "") {
    if (!dataUrlOrBase64) throw new Error("アップロードする画像データがありません");
    const inp = $("cfgDriveImageFolderId");
    const sel = $("cfgDriveFolderSelect");
    const folderId = String(folderIdArg || (inp && inp.value) || (sel && sel.value) || loadDriveFolderId() || "").trim();
    if (folderId) saveDriveFolderId(folderId);

    const ext = mimeType.includes("jpeg") || mimeType.includes("jpg") ? "jpg" : (mimeType.includes("webp") ? "webp" : "png");
    const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const finalName = String(fileName || `myhome_capture_${ts}.${ext}`).trim();

    setDriveImageStatus(`⏳ Driveへアップロード中: ${finalName}...`, null);
    try {
      const token = await getAccessToken();
      const metadata = { name: finalName, mimeType };
      if (folderId) metadata.parents = [folderId];

      const rawBase64 = dataUrlOrBase64.includes(",") ? dataUrlOrBase64.split(",")[1] : dataUrlOrBase64;
      const binStr = atob(rawBase64);
      const bytes = Uint8Array.from(binStr, (c) => c.charCodeAt(0));
      const imgBlob = new Blob([bytes], { type: mimeType });

      const form = new FormData();
      form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json; charset=UTF-8" }));
      form.append("file", imgBlob, finalName);

      const endpoint = ["https://www.googleapis.com", "upload", "drive", "v3", "files"].join("/") + "?uploadType=multipart&fields=id,name,mimeType,webViewLink,createdTime";
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
        body: form
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        const msg = data.error ? `${data.error.code || resp.status}: ${data.error.message}` : `HTTP ${resp.status}`;
        throw new Error(msg);
      }

      setDriveImageStatus(`✅ Drive保存完了: ${data.name} (ID: ${data.id})`, true);
      return data;
    } catch (err) {
      setDriveImageStatus(`❌ Drive保存エラー: ${err.message}`, false);
      throw err;
    }
  }

  async function uploadTextToDrive(textContent, fileName = "", mimeType = "text/markdown; charset=utf-8", folderIdArg = "") {
    if (textContent === undefined || textContent === null || String(textContent).length === 0) {
      throw new Error("アップロードするテキストデータがありません");
    }
    const inp = $("cfgDriveImageFolderId");
    const sel = $("cfgDriveFolderSelect");
    const folderId = String(folderIdArg || (inp && inp.value) || (sel && sel.value) || loadDriveFolderId() || "").trim();
    if (folderId) saveDriveFolderId(folderId);

    const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const finalName = String(fileName || `myhome_tab_${ts}.md`).trim();

    setDriveImageStatus(`⏳ Driveへテキスト保存中: ${finalName}...`, null);
    try {
      const token = await getAccessToken();
      const metadata = { name: finalName, mimeType: mimeType.split(";")[0].trim() };
      if (folderId) metadata.parents = [folderId];

      const textBlob = new Blob([String(textContent)], { type: mimeType });
      const form = new FormData();
      form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json; charset=UTF-8" }));
      form.append("file", textBlob, finalName);

      const endpoint = ["https://www.googleapis.com", "upload", "drive", "v3", "files"].join("/") + "?uploadType=multipart&fields=id,name,mimeType,webViewLink,createdTime";
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
        body: form
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        const msg = data.error ? `${data.error.code || resp.status}: ${data.error.message}` : `HTTP ${resp.status}`;
        throw new Error(msg);
      }

      setDriveImageStatus(`✅ Drive保存完了: ${data.name} (ID: ${data.id})`, true);
      return data;
    } catch (err) {
      setDriveImageStatus(`❌ Drive保存エラー: ${err.message}`, false);
      throw err;
    }
  }

  async function fetchDriveImageAsDataUrl(fileId, mimeType = "image/png") {
    const token = await getAccessToken();
    const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!resp.ok) throw new Error(`画像取得エラー: HTTP ${resp.status}`);
    const blob = await resp.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("画像の読み込みに失敗しました"));
      reader.readAsDataURL(blob.type ? blob : new Blob([blob], { type: mimeType }));
    });
  }

  function renderDriveImagesList(files) {
    const listEl = $("driveImagesList");
    if (!listEl) return;
    listEl.innerHTML = "";
    if (!files || files.length === 0) {
      listEl.innerHTML = '<div style="font-size:11px; color:var(--muted); padding:6px;">画像ファイルが見つかりませんでした。</div>';
      return;
    }

    files.forEach((f) => {
      const row = document.createElement("div");
      row.style.cssText = "display:flex; align-items:center; justify-content:space-between; gap:6px; padding:6px 8px; border:1px solid #cbd5e1; border-radius:6px; background:#f8fafc;";

      const info = document.createElement("div");
      info.style.cssText = "flex:1; min-width:0;";
      const dt = f.modifiedTime ? f.modifiedTime.slice(0, 16).replace("T", " ") : "";
      const kb = f.size ? `${Math.max(1, Math.round(Number(f.size) / 1024))} KB` : "";
      info.innerHTML =
        `<div style="font-size:11px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">🖼️ ${escapeHtml(f.name)}</div>` +
        `<div style="font-size:10px; color:#64748b;">${dt}${kb ? " / " + kb : ""}</div>`;

      const btns = document.createElement("div");
      btns.style.cssText = "display:flex; gap:4px; flex-shrink:0;";

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn btn-sub btn-xs";
      copyBtn.textContent = "🔗 URL";
      copyBtn.title = "Driveリンクをコピー";
      copyBtn.addEventListener("click", async () => {
        const viewUrl = f.webViewLink || ("https://drive.google.com/file/d/" + f.id + "/view");
        try {
          await navigator.clipboard.writeText(viewUrl);
          setDriveImageStatus(`📋 URLをコピーしたよ: ${f.name}`, true);
        } catch (_) {
          setDriveImageStatus(`URL: ${viewUrl}`, true);
        }
      });

      const attachBtn = document.createElement("button");
      attachBtn.type = "button";
      attachBtn.className = "btn btn-teal btn-xs";
      attachBtn.textContent = "📥 取込";
      attachBtn.title = "チャットに添付してEQ判定に使う";
      attachBtn.addEventListener("click", async () => {
        try {
          setDriveImageStatus(`⏳ 画像を読み込み中: ${f.name}...`, null);
          const dataUrl = await fetchDriveImageAsDataUrl(f.id, f.mimeType || "image/png");
          if (typeof window.myhomeSetPendingImage === "function") {
            window.myhomeSetPendingImage(dataUrl, f.name);
            setDriveImageStatus(`✅ チャットへ添付したよ: ${f.name}（「💬 チャット」タブでEQ判定できるよ！）`, true);
          }
        } catch (err) {
          setDriveImageStatus(`❌ 画像読込エラー: ${err.message}`, false);
        }
      });

      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "btn btn-sub btn-xs";
      openBtn.textContent = "👁️";
      openBtn.title = "Googleドライブで開く";
      openBtn.addEventListener("click", () => {
        const target = f.webViewLink || ("https://drive.google.com/file/d/" + f.id + "/view");
        window.open(target, "_blank");
      });

      btns.appendChild(copyBtn);
      btns.appendChild(attachBtn);
      btns.appendChild(openBtn);
      row.appendChild(info);
      row.appendChild(btns);
      listEl.appendChild(row);
    });
  }

  async function listDriveImages(folderIdArg = "", pageSize = 20) {
    const inp = $("cfgDriveImageFolderId");
    const sel = $("cfgDriveFolderSelect");
    const folderId = String(folderIdArg || (inp && inp.value) || (sel && sel.value) || "").trim();
    if (inp) saveDriveFolderId(folderId);

    setDriveImageStatus("⏳ Driveから画像一覧を取得中...", null);
    try {
      const token = await getAccessToken();
      let qStr = "mimeType contains 'image/' and trashed = false";
      if (folderId) {
        const safeFolder = folderId.replace(/'/g, "");
        qStr += ` and '${safeFolder}' in parents`;
      }
      const q = encodeURIComponent(qStr);
      const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,modifiedTime,webViewLink,size)&orderBy=modifiedTime desc&pageSize=${pageSize}`;
      const resp = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.error ? `${data.error.code || resp.status}: ${data.error.message}` : `HTTP ${resp.status}`);
      }

      const files = Array.isArray(data.files) ? data.files : [];
      renderDriveImagesList(files);
      setDriveImageStatus(`✅ Drive画像一覧を取得しました（${files.length}件）`, true);
      return files;
    } catch (err) {
      setDriveImageStatus(`❌ 画像一覧取得エラー: ${err.message}`, false);
      throw err;
    }
  }

  function initDriveImagePlugin() {
    loadDriveFolderId();
    const folderInput = $("cfgDriveImageFolderId");
    const folderSelect = $("cfgDriveFolderSelect");

    if (folderInput) {
      folderInput.addEventListener("change", () => saveDriveFolderId(folderInput.value));
    }
    if (folderSelect) {
      folderSelect.addEventListener("change", () => {
        const selected = folderSelect.value || "";
        const label = folderSelect.options[folderSelect.selectedIndex]?.textContent || selected;
        selectFolder(selected, label);
      });
    }

    $("driveListFoldersBtn")?.addEventListener("click", () => listDriveFolders().catch(() => {}));
    $("driveOnlyMyDriveCheck")?.addEventListener("change", () => listDriveFolders().catch(() => {}));
    $("driveHideSystemFoldersCheck")?.addEventListener("change", () => {
      if (cachedFolders.length > 0) {
        populateHierarchicalSelect(cachedFolders);
        renderFolderTree();
      }
    });
    $("driveCreateFolderBtn")?.addEventListener("click", () => {
      const parentId = getSelectedFolderId();
      const parentObj = parentId ? cachedFolders.find((f) => f.id === parentId) : null;
      const parentLabel = parentObj ? `「${parentObj.name}」の中` : "マイドライブ直下";
      const name = window.prompt(`${parentLabel} に新しく作るフォルダ名を入力してね:`, "MyHome_Captures");
      if (name && name.trim()) {
        createDriveFolder(name.trim(), parentId).catch(() => {});
      }
    });

    $("driveFolderFilterInput")?.addEventListener("input", () => {
      if (cachedFolders.length > 0) renderFolderTree();
    });
    $("driveTreeExpandAllBtn")?.addEventListener("click", () => {
      cachedFolders.forEach((f) => expandedFolderIds.add(f.id));
      renderFolderTree();
    });
    $("driveTreeCollapseAllBtn")?.addEventListener("click", () => {
      expandedFolderIds.clear();
      renderFolderTree();
    });

    $("driveListImagesBtn")?.addEventListener("click", () => listDriveImages().catch(() => {}));
    $("driveUploadPendingBtn")?.addEventListener("click", async () => {
      const img = window.myhomePendingCaptureImage;
      if (!img || (!img.dataUrl && !img.base64)) {
        setDriveImageStatus("⚠️ 先にチャットタブで画面キャプチャや画像添付をしてね", false);
        return;
      }
      try {
        await uploadImageToDrive(img.dataUrl || img.base64, img.mimeType || "image/png");
        await listDriveImages().catch(() => {});
      } catch (_) {}
    });
  }

  async function captureVisibleTabAndUploadToDrive(prefix = "myhome_auto", folderIdArg = "") {
    if (typeof chrome === "undefined" || !chrome.tabs || !chrome.tabs.captureVisibleTab) {
      throw new Error("chrome.tabs.captureVisibleTab が利用できません");
    }
    let winId = null;
    try {
      const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      if (tabs && tabs[0] && typeof tabs[0].windowId === "number") {
        winId = tabs[0].windowId;
      }
    } catch (_) {}
    const dataUrl = await chrome.tabs.captureVisibleTab(winId, { format: "png" });
    if (!dataUrl || !dataUrl.startsWith("data:image/")) {
      throw new Error("タブ画面キャプチャの取得に失敗しました");
    }
    if (typeof window.myhomeSetPendingImage === "function") {
      try {
        window.myhomeSetPendingImage(dataUrl, `${prefix} (自動保存)`);
      } catch (_) {}
    }
    const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const safePrefix = String(prefix || "myhome_auto").replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 32) || "myhome_auto";
    const fileName = `${safePrefix}_${ts}.png`;
    const uploaded = await uploadImageToDrive(dataUrl, "image/png", fileName, folderIdArg);
    try {
      listDriveImages().catch(() => {});
    } catch (_) {}
    return { ok: true, ...uploaded, fileName, dataUrl };
  }

  window.myhomeDriveImagePlugin = {
    uploadImageToDrive,
    uploadTextToDrive,
    captureVisibleTabAndUploadToDrive,
    listDriveImages,
    listDriveFolders,
    createDriveFolder,
    fetchDriveImageAsDataUrl
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDriveImagePlugin);
  } else {
    initDriveImagePlugin();
  }
})();
