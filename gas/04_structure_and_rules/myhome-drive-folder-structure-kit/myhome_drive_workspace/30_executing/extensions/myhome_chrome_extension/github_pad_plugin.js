/* ==================== MyHome LocalIDE GitHub Pad プラグイン (v4.0.74) ====================
 * - GitHub リポジトリ一覧・ブランチ切替・新規リポジトリ作成
 * - リポジトリ内ファイルツリー表示・閲覧・編集・Commit (保存)・新規ファイル作成
 * - Git Issues 一覧・新規作成・コメント・Close/Reopen
 * - GitHub Actions Workflow 一覧・workflow_dispatch 手動実行・Run 実行履歴表示
 * ==================================================================================== */
(function () {
  const GH_CFG_KEY = "myhome_ide_github_cfg_v1";
  const GH_API_BASE = "https://api.github.com";
  const B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

  const ghState = {
    token: "",
    owner: "miyataken999",
    repo: "MyHome",
    branch: "main",
    repos: [],
    branches: [],
    treeNodes: [],
    expandedDirs: new Set(),
    selectedDirPath: "",
    issues: [],
    issueFilter: "open",
    workflows: [],
    runs: [],
    drawerMode: "",
    loading: false,
    ideApi: null
  };

  function $(id) {
    return document.getElementById(id);
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function setGhStatus(msg, ok = null) {
    if (ghState.ideApi && typeof ghState.ideApi.setStatus === "function") {
      ghState.ideApi.setStatus(msg, ok);
    } else {
      const el = $("localIdeStatus");
      if (el) {
        el.textContent = msg;
        el.style.color = ok === true ? "#047857" : ok === false ? "#b91c1c" : "#475569";
      }
    }
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(String(str ?? ""));
    let out = "";
    for (let i = 0; i < bytes.length; i += 3) {
      const b0 = bytes[i];
      const has1 = i + 1 < bytes.length;
      const has2 = i + 2 < bytes.length;
      const b1 = has1 ? bytes[i + 1] : 0;
      const b2 = has2 ? bytes[i + 2] : 0;
      const n = (b0 << 16) | (b1 << 8) | b2;
      out += B64_CHARS[(n >> 18) & 63];
      out += B64_CHARS[(n >> 12) & 63];
      out += has1 ? B64_CHARS[(n >> 6) & 63] : "=";
      out += has2 ? B64_CHARS[n & 63] : "=";
    }
    return out;
  }

  function base64ToUtf8(b64) {
    const clean = String(b64 || "").replace(/[^A-Za-z0-9+/=]/g, "");
    const out = [];
    for (let i = 0; i < clean.length; i += 4) {
      const c0 = B64_CHARS.indexOf(clean[i]);
      const c1 = B64_CHARS.indexOf(clean[i + 1]);
      const c2 = clean[i + 2] === "=" ? -1 : B64_CHARS.indexOf(clean[i + 2]);
      const c3 = clean[i + 3] === "=" ? -1 : B64_CHARS.indexOf(clean[i + 3]);
      if (c0 < 0 || c1 < 0) break;
      out.push((c0 << 2) | (c1 >> 4));
      if (c2 >= 0) {
        out.push(((c1 & 15) << 4) | (c2 >> 2));
        if (c3 >= 0) {
          out.push(((c2 & 3) << 6) | c3);
        }
      }
    }
    return new TextDecoder("utf-8").decode(new Uint8Array(out));
  }

  function parseOwnerRepo(full) {
    let s = String(full || "").trim();
    if (s.includes("github.com/")) s = s.split("github.com/").pop() || "";
    if (s.endsWith(".git")) s = s.slice(0, -4);
    const parts = s.split("/").filter(Boolean);
    if (parts.length >= 2) {
      return { owner: parts[0], repo: parts[1] };
    }
    return null;
  }

  async function loadConfig() {
    return new Promise((resolve) => {
      chrome.storage.local.get([GH_CFG_KEY, "myhome_ext_config_v2"], (res) => {
        const saved = res?.[GH_CFG_KEY] || {};
        const extCfg = res?.myhome_ext_config_v2 || {};
        if (saved.token) ghState.token = String(saved.token);
        const defaultRepo = saved.fullRepo || extCfg.githubRepo || "miyataken999/MyHome";
        const parsed = parseOwnerRepo(defaultRepo);
        if (parsed) {
          ghState.owner = parsed.owner;
          ghState.repo = parsed.repo;
        }
        if (saved.branch) ghState.branch = String(saved.branch);
        const tokInp = $("localIdeGhTokenInput");
        if (tokInp) tokInp.value = ghState.token;
        resolve();
      });
    });
  }

  function saveConfig() {
    chrome.storage.local.set({
      [GH_CFG_KEY]: {
        token: ghState.token,
        fullRepo: `${ghState.owner}/${ghState.repo}`,
        branch: ghState.branch
      }
    });
  }

  async function ghFetch(path, opts = {}) {
    const url = path.startsWith("http") ? path : `${GH_API_BASE}${path}`;
    const headers = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(opts.headers || {})
    };
    if (ghState.token) {
      headers.Authorization = `Bearer ${ghState.token}`;
    }
    const resp = await fetch(url, { ...opts, headers });
    const text = await resp.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (_) {
      data = text;
    }
    if (!resp.ok) {
      const msg = (data && data.message) ? data.message : `HTTP ${resp.status}`;
      if (resp.status === 401) {
        throw new Error(`GitHub認証エラー (401): PATトークンを確認してね (${msg})`);
      }
      if (resp.status === 403 && /rate limit/i.test(msg)) {
        throw new Error(`GitHub API制限 (403): PATトークンを設定すると上限が大幅に増えます (${msg})`);
      }
      if (resp.status === 404) {
        throw new Error(`見つかりません (404): リポジトリ/権限(PAT)を確認してね (${msg})`);
      }
      throw new Error(`GitHub APIエラー (${resp.status}): ${msg}`);
    }
    return data;
  }

  function updateRootHeader() {
    const rootNameEl = $("localIdeRootName");
    if (rootNameEl && ghState.ideApi && ghState.ideApi.getIdeSource() === "github") {
      rootNameEl.textContent = `🐙 ${ghState.owner}/${ghState.repo}`;
    }
  }

  function renderRepoSelect() {
    const sel = $("localIdeGhRepoSelect");
    if (!sel) return;
    const currentFull = `${ghState.owner}/${ghState.repo}`;
    sel.innerHTML = "";
    const seen = new Set();
    (Array.isArray(ghState.repos) ? ghState.repos : []).forEach((r) => {
      const full = r.full_name;
      if (!full || seen.has(full)) return;
      seen.add(full);
      const opt = document.createElement("option");
      opt.value = full;
      opt.textContent = `${r.private ? "🔒" : "📘"} ${full}`;
      sel.appendChild(opt);
    });
    if (currentFull && !seen.has(currentFull)) {
      const opt = document.createElement("option");
      opt.value = currentFull;
      opt.textContent = `🐙 ${currentFull}`;
      sel.insertBefore(opt, sel.firstChild);
    }
    sel.value = currentFull;
  }

  function renderBranchSelect() {
    const sel = $("localIdeGhBranchSelect");
    if (!sel) return;
    sel.innerHTML = "";
    const list = Array.isArray(ghState.branches) && ghState.branches.length > 0
      ? ghState.branches.map((b) => b.name)
      : [ghState.branch || "main"];
    const seen = new Set();
    list.forEach((bName) => {
      if (!bName || seen.has(bName)) return;
      seen.add(bName);
      const opt = document.createElement("option");
      opt.value = bName;
      opt.textContent = `🌿 ${bName}`;
      sel.appendChild(opt);
    });
    if (!seen.has(ghState.branch)) {
      const opt = document.createElement("option");
      opt.value = ghState.branch;
      opt.textContent = `🌿 ${ghState.branch}`;
      sel.appendChild(opt);
    }
    sel.value = ghState.branch;
  }

  function updatePadBadges() {
    const issBtn = $("localIdeGhIssuesBtn");
    const actBtn = $("localIdeGhActionsBtn");
    if (issBtn) {
      const openCount = ghState.issues.filter((i) => !i.pull_request && i.state === "open").length;
      issBtn.textContent = openCount > 0 ? `🐛 Issues (${openCount})` : "🐛 Issues";
      issBtn.classList.toggle("active", ghState.drawerMode === "issues");
    }
    if (actBtn) {
      const wfCount = ghState.workflows.length;
      actBtn.textContent = wfCount > 0 ? `⚡ Actions (${wfCount})` : "⚡ Actions";
      actBtn.classList.toggle("active", ghState.drawerMode === "actions");
    }
  }

  async function loadRepos() {
    let repos = [];
    if (ghState.token) {
      repos = await ghFetch("/user/repos?sort=updated&per_page=100&affiliation=owner,collaborator,organization_member");
    } else if (ghState.owner) {
      repos = await ghFetch(`/users/${encodeURIComponent(ghState.owner)}/repos?sort=updated&per_page=50`);
    }
    ghState.repos = Array.isArray(repos) ? repos : [];
    renderRepoSelect();
    return ghState.repos;
  }

  async function loadBranchesAndMeta() {
    const repoMeta = await ghFetch(`/repos/${encodeURIComponent(ghState.owner)}/${encodeURIComponent(ghState.repo)}`);
    if (repoMeta && repoMeta.default_branch) {
      const branches = await ghFetch(`/repos/${encodeURIComponent(ghState.owner)}/${encodeURIComponent(ghState.repo)}/branches?per_page=100`);
      ghState.branches = Array.isArray(branches) ? branches : [];
      if (!ghState.branches.some((b) => b.name === ghState.branch)) {
        ghState.branch = repoMeta.default_branch;
      }
    }
    renderBranchSelect();
    saveConfig();
  }

  function buildTreeNodesFromGitTree(rawTree) {
    const items = Array.isArray(rawTree) ? rawTree : [];
    const dirMap = new Map();
    const fileList = [];

    const ensureDir = (dirPath) => {
      if (!dirPath || dirMap.has(dirPath)) return;
      const parts = dirPath.split("/");
      let acc = "";
      for (let i = 0; i < parts.length; i++) {
        acc = acc ? `${acc}/${parts[i]}` : parts[i];
        if (!dirMap.has(acc)) {
          dirMap.set(acc, { kind: "dir", path: acc, name: parts[i], depth: i, sha: "" });
        }
      }
    };

    items.forEach((it) => {
      if (!it || !it.path) return;
      if (it.type === "tree") {
        ensureDir(it.path);
        const d = dirMap.get(it.path);
        if (d) d.sha = it.sha || "";
      } else if (it.type === "blob") {
        const parts = it.path.split("/");
        const name = parts.pop();
        if (parts.length > 0) ensureDir(parts.join("/"));
        fileList.push({
          kind: "file",
          path: it.path,
          name,
          depth: parts.length,
          sha: it.sha || "",
          size: it.size || 0
        });
      }
    });

    const all = [...dirMap.values(), ...fileList];
    all.sort((a, b) => {
      const aParts = a.path.split("/");
      const bParts = b.path.split("/");
      const minLen = Math.min(aParts.length, bParts.length);
      for (let i = 0; i < minLen; i++) {
        if (aParts[i] !== bParts[i]) {
          const aIsDir = i < aParts.length - 1 || a.kind === "dir";
          const bIsDir = i < bParts.length - 1 || b.kind === "dir";
          if (aIsDir !== bIsDir) return aIsDir ? -1 : 1;
          return aParts[i].localeCompare(bParts[i], "ja");
        }
      }
      if (a.kind !== b.kind) return a.kind === "dir" ? -1 : 1;
      return a.path.localeCompare(b.path, "ja");
    });
    return all;
  }

  async function loadTree() {
    setGhStatus(`🐙 ${ghState.owner}/${ghState.repo} (${ghState.branch}) のツリーを取得中...`, true);
    const data = await ghFetch(
      `/repos/${encodeURIComponent(ghState.owner)}/${encodeURIComponent(ghState.repo)}/git/trees/${encodeURIComponent(ghState.branch)}?recursive=1`
    );
    ghState.treeNodes = buildTreeNodesFromGitTree(data?.tree || []);
    updateRootHeader();
    if (ghState.ideApi && typeof ghState.ideApi.renderTree === "function") {
      ghState.ideApi.renderTree();
    }
    setGhStatus(`🐙 GitHub 接続完了: ${ghState.owner}/${ghState.repo} @ ${ghState.branch} (${ghState.treeNodes.length}件)`, true);
  }

  async function connectGithub({ refreshRepos = true } = {}) {
    if (ghState.loading) return;
    ghState.loading = true;
    try {
      setGhStatus("🐙 GitHub リポジトリ情報を取得中...", true);
      if (refreshRepos) {
        await loadRepos().catch(() => {});
      }
      await loadBranchesAndMeta();
      await loadTree();
      await Promise.all([
        fetchIssues({ silent: true }).catch(() => {}),
        fetchActions({ silent: true }).catch(() => {})
      ]);
      updatePadBadges();
    } catch (err) {
      setGhStatus(`❌ ${err.message}`, false);
    } finally {
      ghState.loading = false;
    }
  }

  function isNodeVisible(node, hideIgnored) {
    if (!hideIgnored) return true;
    const segs = node.path.split("/");
    return !segs.some((s) => s === "node_modules" || s === ".git");
  }

  function isParentExpanded(node) {
    const idx = node.path.lastIndexOf("/");
    if (idx < 0) return true;
    const parts = node.path.slice(0, idx).split("/");
    let acc = "";
    for (const p of parts) {
      acc = acc ? `${acc}/${p}` : p;
      if (!ghState.expandedDirs.has(acc)) return false;
    }
    return true;
  }

  function renderTree(listEl, filter, helpers) {
    if (!ghState.treeNodes || ghState.treeNodes.length === 0) {
      listEl.innerHTML = `<div style="padding:10px; font-size:11px; color:#64748b;">上の「🐙 GitHub読込」またはリポジトリ選択でファイル一覧を表示します。<br><br>🔑 PATトークンを入れるとプライベートリポ・編集Commit・Issue起票・Actions実行もできるよ！</div>`;
      return;
    }
    const hideIgnored = Boolean(document.getElementById("localIdeHideIgnoredCheck")?.checked);
    const rows = ghState.treeNodes.filter((n) => {
      if (!isNodeVisible(n, hideIgnored)) return false;
      if (filter) return n.path.toLowerCase().includes(filter);
      return isParentExpanded(n);
    });

    if (rows.length === 0) {
      listEl.innerHTML = `<div style="padding:8px; font-size:11px; color:#64748b;">該当ファイルなし</div>`;
      return;
    }

    listEl.innerHTML = "";
    const activeKey = helpers.getActiveTabKey();
    rows.forEach((node) => {
      const isExpanded = node.kind === "dir" && ghState.expandedDirs.has(node.path);
      const tabKey = `github:${ghState.owner}/${ghState.repo}@${ghState.branch}:${node.path}`;
      const row = document.createElement("div");
      row.className = `local-ide-tree-row${tabKey === activeKey ? " active" : ""}${node.kind === "dir" && node.path === ghState.selectedDirPath ? " dir-selected" : ""}`;
      row.style.paddingLeft = `${6 + node.depth * 14}px`;
      row.title = node.path;

      const arrow = node.kind === "dir" ? (isExpanded ? "▾" : "▸") : " ";
      const icon = helpers.getFileIcon(node.name, node.kind, isExpanded);

      const arrowSpan = document.createElement("span");
      arrowSpan.className = "local-ide-tree-arrow";
      arrowSpan.textContent = arrow;

      const iconSpan = document.createElement("span");
      iconSpan.textContent = icon;

      const nameSpan = document.createElement("span");
      nameSpan.className = "local-ide-tree-name";
      nameSpan.textContent = node.name;

      row.appendChild(arrowSpan);
      row.appendChild(iconSpan);
      row.appendChild(nameSpan);

      const actWrap = document.createElement("span");
      actWrap.className = "local-ide-row-actions";
      if (node.kind === "file" && helpers.isRpaCandidateFilename(node.name)) {
        const rpaBtn = document.createElement("button");
        rpaBtn.type = "button";
        rpaBtn.className = "local-ide-row-act-btn";
        rpaBtn.textContent = "▶️";
        rpaBtn.title = "このRPAファイルを現在のタブで実行";
        rpaBtn.addEventListener("click", async (ev) => {
          ev.stopPropagation();
          await openGithubFile(node.path);
          if (typeof helpers.runActiveTabAsRpa === "function") {
            await helpers.runActiveTabAsRpa();
          }
        });
        actWrap.appendChild(rpaBtn);
      }
      if (node.kind === "dir") {
        const addFileBtn = document.createElement("button");
        addFileBtn.type = "button";
        addFileBtn.className = "local-ide-row-act-btn";
        addFileBtn.textContent = "📄＋";
        addFileBtn.title = "このフォルダに新規ファイルを追加";
        addFileBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          ghState.selectedDirPath = node.path;
          ghState.expandedDirs.add(node.path);
          createNewFileInGithub().catch((err) => setGhStatus(`❌ ファイル作成エラー: ${err.message}`, false));
        });
        actWrap.appendChild(addFileBtn);

        const addFolderBtn = document.createElement("button");
        addFolderBtn.type = "button";
        addFolderBtn.className = "local-ide-row-act-btn";
        addFolderBtn.textContent = "📁＋";
        addFolderBtn.title = "このフォルダに新規サブフォルダを追加";
        addFolderBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          ghState.selectedDirPath = node.path;
          ghState.expandedDirs.add(node.path);
          createNewFolderInGithub().catch((err) => setGhStatus(`❌ フォルダ作成エラー: ${err.message}`, false));
        });
        actWrap.appendChild(addFolderBtn);
      }
      const renameBtn = document.createElement("button");
      renameBtn.type = "button";
      renameBtn.className = "local-ide-row-act-btn";
      renameBtn.textContent = "✏️";
      renameBtn.title = node.kind === "dir" ? "フォルダ名・階層を一括変更" : "ファイル名・パスを変更";
      renameBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        renameGithubNode(node).catch((err) => setGhStatus(`❌ 名前変更エラー: ${err.message}`, false));
      });
      actWrap.appendChild(renameBtn);
      row.appendChild(actWrap);

      if (node.kind === "dir") {
        row.addEventListener("dragover", (ev) => {
          const hasFiles = ghState.ideApi && typeof ghState.ideApi.hasDroppedFiles === "function"
            ? ghState.ideApi.hasDroppedFiles(ev)
            : Boolean(ev.dataTransfer && ev.dataTransfer.types && Array.from(ev.dataTransfer.types).includes("Files"));
          if (!hasFiles) return;
          ev.preventDefault();
          ev.stopPropagation();
          row.classList.add("ide-drop-target");
          listEl.classList.add("ide-drop-active");
        });
        row.addEventListener("dragleave", () => {
          row.classList.remove("ide-drop-target");
        });
        row.addEventListener("drop", async (ev) => {
          const hasFiles = ghState.ideApi && typeof ghState.ideApi.hasDroppedFiles === "function"
            ? ghState.ideApi.hasDroppedFiles(ev)
            : Boolean(ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length > 0);
          if (!hasFiles) return;
          ev.preventDefault();
          ev.stopPropagation();
          if (ghState.ideApi && typeof ghState.ideApi.clearDropHighlights === "function") {
            ghState.ideApi.clearDropHighlights();
          } else {
            row.classList.remove("ide-drop-target");
            listEl.classList.remove("ide-drop-active");
          }
          try {
            const items = ghState.ideApi && typeof ghState.ideApi.collectDroppedEntries === "function"
              ? await ghState.ideApi.collectDroppedEntries(ev.dataTransfer)
              : Array.from(ev.dataTransfer?.files || []).map((f) => ({ file: f, relPath: f.webkitRelativePath || f.name }));
            await uploadItemsToGithub(items, node.path);
          } catch (err) {
            setGhStatus(`❌ GitHubアップロードエラー: ${err.message}`, false);
          }
        });
      }

      row.addEventListener("click", async () => {
        if (node.kind === "dir") {
          if (ghState.expandedDirs.has(node.path)) {
            ghState.expandedDirs.delete(node.path);
          } else {
            ghState.expandedDirs.add(node.path);
          }
          ghState.selectedDirPath = node.path;
          helpers.renderTree();
          return;
        }
        await openGithubFile(node.path);
      });

      listEl.appendChild(row);
    });
  }

  async function openGithubFile(filePath) {
    if (!ghState.ideApi) return;
    const owner = ghState.owner;
    const repo = ghState.repo;
    const branch = ghState.branch;
    const key = `github:${owner}/${repo}@${branch}:${filePath}`;
    const name = filePath.split("/").pop() || filePath;

    if (ghState.ideApi.activateExistingTab(key)) {
      return;
    }

    try {
      setGhStatus(`🐙 読込中: ${filePath}...`, true);
      const encodedPath = filePath.split("/").map(encodeURIComponent).join("/");
      const data = await ghFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`);
      if (Array.isArray(data)) {
        setGhStatus(`📁 ${filePath} はフォルダです`, true);
        return;
      }

      const ext = (name.split(".").pop() || "").toLowerCase();
      if (["png", "jpg", "jpeg", "gif", "webp", "bmp", "ico", "svg"].includes(ext) && ext !== "svg") {
        const imgUrl = data.download_url || (data.content ? `data:image/${ext};base64,${String(data.content).replace(/\s+/g, "")}` : "");
        ghState.ideApi.openExternalTab({
          key,
          sourceType: "github",
          path: filePath,
          name,
          viewKind: "image",
          imageUrl: imgUrl,
          content: "",
          savedContent: "",
          ghOwner: owner,
          ghRepo: repo,
          ghBranch: branch,
          ghSha: data.sha || ""
        });
        setGhStatus(`🖼️ GitHub画像表示: ${filePath}`, true);
        return;
      }

      let content = "";
      if (data.content && data.encoding === "base64") {
        content = base64ToUtf8(data.content);
      } else if (data.download_url) {
        const rawResp = await fetch(data.download_url);
        content = await rawResp.text();
      }

      ghState.ideApi.openExternalTab({
        key,
        sourceType: "github",
        path: filePath,
        name,
        viewKind: "code",
        content,
        savedContent: content,
        ghOwner: owner,
        ghRepo: repo,
        ghBranch: branch,
        ghSha: data.sha || ""
      });
      setGhStatus(`🐙 開いたよ: ${owner}/${repo}/${filePath}`, true);
    } catch (err) {
      setGhStatus(`❌ GitHub読込エラー: ${err.message}`, false);
    }
  }

  async function saveGithubTab(tab, commitMsg = "") {
    if (!ghState.token) {
      throw new Error("GitHubへ保存(Commit)するには、上の🔑欄に PAT トークンを入力してね。");
    }
    const owner = tab.ghOwner || ghState.owner;
    const repo = tab.ghRepo || ghState.repo;
    const branch = tab.ghBranch || ghState.branch;
    const filePath = tab.path;
    const encodedPath = filePath.split("/").map(encodeURIComponent).join("/");
    const msg = commitMsg || `Update ${filePath} via MyHome IDE`;

    const body = {
      message: msg,
      content: utf8ToBase64(tab.content),
      branch
    };
    if (tab.ghSha) body.sha = tab.ghSha;

    const resp = await ghFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    if (resp && resp.content && resp.content.sha) {
      tab.ghSha = resp.content.sha;
    }
    return resp;
  }

  async function createNewFileInGithub(customPath = null, customContent = null) {
    if (!ghState.token) {
      setGhStatus("⚠️ GitHubに新規ファイルを作成するには、上の🔑欄に PAT トークンを入力してね。", false);
      return null;
    }
    const prefix = ghState.selectedDirPath ? `${ghState.selectedDirPath}/` : "";
    const rawPath = customPath !== null
      ? customPath
      : window.prompt(`🐙 ${ghState.owner}/${ghState.repo} (${ghState.branch}) に新規作成するファイルパス:`, `${prefix}new_file.md`);
    if (!rawPath || !rawPath.trim()) return null;
    const cleanPath = rawPath.trim().replace(/^\/+/, "");
    const initialContent = customContent !== null ? customContent : `# ${cleanPath.split("/").pop()}\n\n`;

    const encodedPath = cleanPath.split("/").map(encodeURIComponent).join("/");
    const resp = await ghFetch(`/repos/${encodeURIComponent(ghState.owner)}/${encodeURIComponent(ghState.repo)}/contents/${encodedPath}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: `Create ${cleanPath} via MyHome IDE`,
        content: utf8ToBase64(initialContent),
        branch: ghState.branch
      })
    });

    const parts = cleanPath.split("/");
    let acc = "";
    for (let i = 0; i < parts.length - 1; i++) {
      acc = acc ? `${acc}/${parts[i]}` : parts[i];
      ghState.expandedDirs.add(acc);
    }
    await loadTree();
    await openGithubFile(cleanPath);
    setGhStatus(`🐙 GitHub に「${cleanPath}」を作成＆Commitしました！`, true);
    return { path: cleanPath, resp };
  }

  async function createNewFolderInGithub(customFolderPath = null) {
    if (!ghState.token) {
      setGhStatus("⚠️ GitHubに新規フォルダを作成するには、上の🔑欄に PAT トークンを入力してね。", false);
      return null;
    }
    const prefix = ghState.selectedDirPath ? `${ghState.selectedDirPath}/` : "";
    const rawFolder = customFolderPath !== null
      ? customFolderPath
      : window.prompt(`🐙 ${ghState.owner}/${ghState.repo} (${ghState.branch}) に新規作成するフォルダパス (.gitkeep を作成):`, `${prefix}new_folder`);
    if (!rawFolder || !rawFolder.trim()) return null;
    const cleanFolder = rawFolder.trim().replace(/^\/+|\/+$/g, "");
    if (!cleanFolder) return null;

    const keepPath = `${cleanFolder}/.gitkeep`;
    const encodedPath = keepPath.split("/").map(encodeURIComponent).join("/");
    const resp = await ghFetch(`/repos/${encodeURIComponent(ghState.owner)}/${encodeURIComponent(ghState.repo)}/contents/${encodedPath}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: `Create folder ${cleanFolder} via MyHome IDE`,
        content: utf8ToBase64(""),
        branch: ghState.branch
      })
    });

    const parts = cleanFolder.split("/");
    let acc = "";
    for (let i = 0; i < parts.length; i++) {
      acc = acc ? `${acc}/${parts[i]}` : parts[i];
      ghState.expandedDirs.add(acc);
    }
    ghState.selectedDirPath = cleanFolder;
    await loadTree();
    setGhStatus(`📁 GitHub にフォルダ「${cleanFolder}/」を作成しました！`, true);
    return { folder: cleanFolder, path: keepPath, resp };
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || "");
        const idx = res.indexOf(",");
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      reader.onerror = () => reject(reader.error || new Error("ファイル読込失敗"));
      reader.readAsDataURL(file);
    });
  }

  async function uploadItemsToGithub(items, targetDirPath = "") {
    if (!ghState.token) {
      setGhStatus("⚠️ GitHubへアップロードするには、上の🔑欄に PAT トークンを入力してね。", false);
      return;
    }
    if (!ghState.owner || !ghState.repo) {
      setGhStatus("⚠️ 先にリポジトリを選択してね。", false);
      return;
    }
    if (!items || items.length === 0) return;

    const cleanTargetDir = String(targetDirPath || "").replace(/^\/+|\/+$/g, "");
    const ownerEnc = encodeURIComponent(ghState.owner);
    const repoEnc = encodeURIComponent(ghState.repo);
    const branchEnc = encodeURIComponent(ghState.branch || "main");

    setGhStatus(`⏳ GitHub (${ghState.owner}/${ghState.repo}) へ ${items.length}件 アップロード中...`, true);

    // 現在のブランチ先端コミット取得（空リポなら null）
    let headCommitSha = null;
    let baseTreeSha = null;
    try {
      const refData = await ghFetch(`/repos/${ownerEnc}/${repoEnc}/git/ref/heads/${branchEnc}`);
      headCommitSha = refData?.object?.sha || null;
      if (headCommitSha) {
        const commitData = await ghFetch(`/repos/${ownerEnc}/${repoEnc}/git/commits/${headCommitSha}`);
        baseTreeSha = commitData?.tree?.sha || null;
      }
    } catch (_) {
      headCommitSha = null;
      baseTreeSha = null;
    }

    const normalizeRelPath = (rel) => String(rel || "").replace(/^\/+/, "").replace(/\\/g, "/");

    if (!headCommitSha || !baseTreeSha) {
      // 空リポジトリの場合は Contents API で順番に作成
      let count = 0;
      for (const item of items) {
        const rel = normalizeRelPath(item.relPath || item.file?.name || "");
        if (!rel) continue;
        const fullPath = cleanTargetDir ? `${cleanTargetDir}/${rel}` : rel;
        const encodedPath = fullPath.split("/").map(encodeURIComponent).join("/");
        const b64 = await fileToBase64(item.file);
        await ghFetch(`/repos/${ownerEnc}/${repoEnc}/contents/${encodedPath}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: `Upload ${fullPath} via MyHome IDE`,
            content: b64,
            branch: ghState.branch || "main"
          })
        });
        count++;
      }
      if (cleanTargetDir) ghState.expandedDirs.add(cleanTargetDir);
      await loadTree();
      setGhStatus(`📥 GitHub (${cleanTargetDir || "ルート"}) へ ${count}件 アップロード＆Commit完了！`, true);
      return;
    }

    // Git Data API で 1回のCommitにまとめて爆速アップロード
    const treeEntries = [];
    const batchSize = 5;
    for (let i = 0; i < items.length; i += batchSize) {
      const slice = items.slice(i, i + batchSize);
      const createdBlobs = await Promise.all(slice.map(async (item) => {
        const rel = normalizeRelPath(item.relPath || item.file?.name || "");
        if (!rel) return null;
        const fullPath = cleanTargetDir ? `${cleanTargetDir}/${rel}` : rel;
        const b64 = await fileToBase64(item.file);
        const blobResp = await ghFetch(`/repos/${ownerEnc}/${repoEnc}/git/blobs`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: b64, encoding: "base64" })
        });
        return { path: fullPath, mode: "100644", type: "blob", sha: blobResp.sha };
      }));
      createdBlobs.filter(Boolean).forEach((e) => treeEntries.push(e));
    }

    if (treeEntries.length === 0) return;

    const newTree = await ghFetch(`/repos/${ownerEnc}/${repoEnc}/git/trees`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ base_tree: baseTreeSha, tree: treeEntries })
    });

    const newCommit = await ghFetch(`/repos/${ownerEnc}/${repoEnc}/git/commits`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: `Upload ${treeEntries.length} file(s) to ${cleanTargetDir || "root"} via MyHome IDE`,
        tree: newTree.sha,
        parents: [headCommitSha]
      })
    });

    await ghFetch(`/repos/${ownerEnc}/${repoEnc}/git/refs/heads/${branchEnc}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sha: newCommit.sha, force: false })
    });

    // アップロード先フォルダを展開状態にする
    treeEntries.forEach((entry) => {
      const parts = entry.path.split("/");
      let acc = "";
      for (let j = 0; j < parts.length - 1; j++) {
        acc = acc ? `${acc}/${parts[j]}` : parts[j];
        ghState.expandedDirs.add(acc);
      }
    });

    await loadTree();
    setGhStatus(`📥 GitHub (${cleanTargetDir || "ルート"}) へ ${treeEntries.length}件 アップロード＆Commit完了！`, true);
  }

  async function renameGithubNode(node) {
    if (!node || !node.path) return;
    if (!ghState.token) {
      setGhStatus("⚠️ GitHubのファイル・フォルダ名を変更するには、上の🔑欄に PAT トークンを入力してね。", false);
      return;
    }

    const oldPath = node.path;
    const isDir = node.kind === "dir";
    const promptTitle = isDir
      ? `🐙 フォルダ「${oldPath}」の新しいパス（配下も一括変更）:`
      : `🐙 ファイル「${oldPath}」の新しいファイル名 / パス:`;

    const doRename = async (rawNext) => {
      const nextPath = String(rawNext || "").trim().replace(/^\/+|\/+$/g, "");
      if (!nextPath || nextPath === oldPath) return;

      const targetFiles = isDir
        ? ghState.treeNodes.filter((n) => n.kind === "file" && n.path.startsWith(`${oldPath}/`))
        : [node];

      if (targetFiles.length === 0) {
        setGhStatus("⚠️ 対象ファイルが見つかりません。", false);
        return;
      }

      const ownerEnc = encodeURIComponent(ghState.owner);
      const repoEnc = encodeURIComponent(ghState.repo);
      const branchEnc = encodeURIComponent(ghState.branch || "main");

      setGhStatus(`✏️ 名前変更中: ${oldPath} → ${nextPath}...`, true);

      const refData = await ghFetch(`/repos/${ownerEnc}/${repoEnc}/git/ref/heads/${branchEnc}`);
      const headCommitSha = refData?.object?.sha;
      const commitData = await ghFetch(`/repos/${ownerEnc}/${repoEnc}/git/commits/${headCommitSha}`);
      const baseTreeSha = commitData?.tree?.sha;

      const treeOps = [];
      const renamePairs = [];
      for (const f of targetFiles) {
        const newFilePath = isDir ? `${nextPath}${f.path.slice(oldPath.length)}` : nextPath;
        if (!f.sha) continue;
        treeOps.push({ path: f.path, mode: "100644", type: "blob", sha: null });
        treeOps.push({ path: newFilePath, mode: f.mode || "100644", type: "blob", sha: f.sha });
        renamePairs.push({ oldFilePath: f.path, newFilePath });
      }

      if (treeOps.length === 0) {
        throw new Error("対象ファイルのSHAを取得できませんでした。");
      }

      const newTree = await ghFetch(`/repos/${ownerEnc}/${repoEnc}/git/trees`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ base_tree: baseTreeSha, tree: treeOps })
      });

      const newCommit = await ghFetch(`/repos/${ownerEnc}/${repoEnc}/git/commits`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `Rename ${oldPath} -> ${nextPath} via MyHome IDE`,
          tree: newTree.sha,
          parents: [headCommitSha]
        })
      });

      await ghFetch(`/repos/${ownerEnc}/${repoEnc}/git/refs/heads/${branchEnc}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sha: newCommit.sha, force: false })
      });

      if (ghState.ideApi && typeof ghState.ideApi.updateOpenGithubTabPaths === "function") {
        ghState.ideApi.updateOpenGithubTabPaths(ghState.owner, ghState.repo, ghState.branch, renamePairs);
      }

      if (isDir) {
        ghState.expandedDirs.delete(oldPath);
        ghState.expandedDirs.add(nextPath);
        if (ghState.selectedDirPath === oldPath) ghState.selectedDirPath = nextPath;
      } else {
        const parts = nextPath.split("/");
        let acc = "";
        for (let i = 0; i < parts.length - 1; i++) {
          acc = acc ? `${acc}/${parts[i]}` : parts[i];
          ghState.expandedDirs.add(acc);
        }
      }

      await loadTree();
      setGhStatus(`✏️ 名前変更完了: ${oldPath} → ${nextPath}`, true);
    };

    if (typeof openMyhomeModal === "function") {
      openMyhomeModal({
        title: isDir ? "✏️ GitHub フォルダ名変更" : "✏️ GitHub ファイル名変更",
        bodyHtml: `
          <div style="font-size:11.5px;">
            <p style="margin:0 0 6px; color:#475569;">${esc(promptTitle)}</p>
            <input id="ghRenamePathInput" type="text" value="${esc(oldPath)}" style="width:100%; font-family:monospace; font-size:11.5px;" />
            <p style="margin:6px 0 0; font-size:10.5px; color:#64748b;">💡 <code>/</code> を含めると別のフォルダへの移動も1回のCommitでできるよ！</p>
          </div>
        `,
        confirmText: "✅ 変更してCommit",
        onConfirm: async () => {
          const val = $("ghRenamePathInput")?.value || "";
          try {
            await doRename(val);
          } catch (err) {
            setGhStatus(`❌ 名前変更エラー: ${err.message}`, false);
          }
        }
      });
    } else {
      const val = window.prompt(promptTitle, oldPath);
      if (val) await doRename(val);
    }
  }

  function openNewRepoModal() {
    if (!ghState.token) {
      setGhStatus("⚠️ 新規リポジトリ作成には、上の🔑欄に PAT トークンを入力してね。", false);
      return;
    }
    if (typeof openMyhomeModal !== "function") return;
    openMyhomeModal({
      title: "🐙 新規 GitHub リポジトリ作成",
      bodyHtml: `
        <div style="font-size:11.5px;">
          <label style="display:block; font-weight:700; margin-bottom:3px;">リポジトリ名</label>
          <input id="ghNewRepoNameInp" type="text" placeholder="例: myhome-new-tool" style="width:100%; margin-bottom:6px; font-size:11.5px;" />
          <label style="display:block; font-weight:700; margin-bottom:3px;">説明（任意）</label>
          <input id="ghNewRepoDescInp" type="text" placeholder="例: MyHome Studio 連携リポジトリ" style="width:100%; margin-bottom:6px; font-size:11.5px;" />
          <label style="display:flex; align-items:center; gap:6px; margin-bottom:4px; cursor:pointer;">
            <input id="ghNewRepoPrivateCheck" type="checkbox" style="width:auto;" />
            <span>🔒 Private リポジトリにする</span>
          </label>
          <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
            <input id="ghNewRepoReadmeCheck" type="checkbox" checked style="width:auto;" />
            <span>📝 README.md を自動生成する（即ツリー表示可能）</span>
          </label>
        </div>
      `,
      confirmText: "🐙 リポジトリを作成",
      onConfirm: async () => {
        const name = ($("ghNewRepoNameInp")?.value || "").trim();
        const description = ($("ghNewRepoDescInp")?.value || "").trim();
        const isPrivate = Boolean($("ghNewRepoPrivateCheck")?.checked);
        const autoInit = Boolean($("ghNewRepoReadmeCheck")?.checked);
        if (!name) {
          setGhStatus("⚠️ リポジトリ名を入力してね。", false);
          return;
        }
        try {
          setGhStatus(`⏳ リポジトリ "${name}" を作成中...`, true);
          const created = await ghFetch("/user/repos", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, description, private: isPrivate, auto_init: autoInit })
          });
          if (created && created.full_name) {
            const parsed = parseOwnerRepo(created.full_name);
            if (parsed) {
              ghState.owner = parsed.owner;
              ghState.repo = parsed.repo;
              ghState.branch = created.default_branch || "main";
            }
            await connectGithub({ refreshRepos: true });
            setGhStatus(`🎉 新規リポジトリ「${created.full_name}」を作成したよ！`, true);
          }
        } catch (err) {
          setGhStatus(`❌ リポジトリ作成エラー: ${err.message}`, false);
        }
      }
    });
  }

  // ==================== 🐛 Git Issues ====================
  async function fetchIssues({ silent = false } = {}) {
    if (!silent) setGhStatus(`🐛 Issues 取得中 (${ghState.owner}/${ghState.repo})...`, true);
    const list = await ghFetch(
      `/repos/${encodeURIComponent(ghState.owner)}/${encodeURIComponent(ghState.repo)}/issues?state=${encodeURIComponent(ghState.issueFilter || "open")}&per_page=40`
    );
    ghState.issues = Array.isArray(list) ? list.filter((it) => !it.pull_request) : [];
    updatePadBadges();
    if (ghState.drawerMode === "issues") renderGithubDrawer();
    if (!silent) setGhStatus(`🐛 Issues ${ghState.issues.length}件取得完了！`, true);
  }

  async function createIssueForRepo(owner, repo, title, body, labelsCsv = "") {
    if (!ghState.token) {
      throw new Error("Issue 作成には PAT トークンが必要です。");
    }
    const o = String(owner || ghState.owner || "").trim();
    const r = String(repo || ghState.repo || "").trim();
    if (!o || !r) {
      throw new Error("リポジトリ（owner/repo）を指定してね。");
    }
    const labels = String(labelsCsv || "").split(",").map((s) => s.trim()).filter(Boolean);
    const payload = { title: String(title || "").trim(), body: String(body || "") };
    if (!payload.title) {
      throw new Error("Issue タイトルを入力してね。");
    }
    if (labels.length > 0) payload.labels = labels;
    const created = await ghFetch(`/repos/${encodeURIComponent(o)}/${encodeURIComponent(r)}/issues`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (o === ghState.owner && r === ghState.repo) {
      fetchIssues({ silent: true }).catch(() => {});
    }
    setGhStatus(`🐛 Issue #${created.number}「${created.title}」を作成したよ！`, true);
    return created;
  }

  async function createIssue(title, body, labelsCsv = "") {
    if (!ghState.token) {
      throw new Error("Issue 作成には PAT トークンが必要です。");
    }
    const labels = String(labelsCsv || "").split(",").map((s) => s.trim()).filter(Boolean);
    const payload = { title: title.trim(), body: body || "" };
    if (labels.length > 0) payload.labels = labels;
    const created = await ghFetch(`/repos/${encodeURIComponent(ghState.owner)}/${encodeURIComponent(ghState.repo)}/issues`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    await fetchIssues({ silent: true });
    setGhStatus(`🐛 Issue #${created.number}「${created.title}」を作成したよ！`, true);
    return created;
  }

  async function toggleIssueState(issueNumber, nextState) {
    if (!ghState.token) {
      setGhStatus("⚠️ Issue の状態変更には PAT トークンが必要です。", false);
      return;
    }
    await ghFetch(`/repos/${encodeURIComponent(ghState.owner)}/${encodeURIComponent(ghState.repo)}/issues/${issueNumber}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: nextState })
    });
    await fetchIssues({ silent: true });
    setGhStatus(`🐛 Issue #${issueNumber} を ${nextState === "closed" ? "クローズ" : "再開"} したよ！`, true);
  }

  function openIssueDetailModal(issue) {
    if (typeof openMyhomeModal !== "function") return;
    openMyhomeModal({
      title: `🐛 #${issue.number} ${esc(issue.title)}`,
      bodyHtml: `
        <div style="font-size:11.5px;">
          <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin-bottom:6px;">
            <span style="padding:2px 7px; border-radius:999px; font-weight:700; font-size:10.5px; background:${issue.state === "open" ? "#dcfce7;color:#166534" : "#f1f5f9;color:#475569"};">${issue.state === "open" ? "🟢 Open" : "🟣 Closed"}</span>
            ${(issue.labels || []).map((l) => `<span style="padding:1px 6px; border-radius:4px; font-size:10px; background:#e0f2fe; color:#0369a1;">${esc(l.name)}</span>`).join("")}
            <a href="${esc(issue.html_url)}" target="_blank" rel="noopener" style="margin-left:auto; font-size:10.5px;">🔗 GitHubで開く</a>
          </div>
          <pre style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; padding:8px; max-height:180px; overflow:auto; white-space:pre-wrap; font-size:11px; margin:0 0 8px;">${esc(issue.body || "(本文なし)")}</pre>
          <label style="display:block; font-weight:700; margin-bottom:3px;">💬 コメント追加</label>
          <textarea id="ghIssueCommentInp" rows="2" placeholder="コメントを入力..." style="width:100%; font-size:11px;"></textarea>
        </div>
      `,
      confirmText: "💬 コメント投稿",
      onConfirm: async () => {
        const body = ($("ghIssueCommentInp")?.value || "").trim();
        if (!body) return;
        if (!ghState.token) {
          setGhStatus("⚠️ コメント投稿には PAT トークンが必要です。", false);
          return;
        }
        try {
          await ghFetch(`/repos/${encodeURIComponent(ghState.owner)}/${encodeURIComponent(ghState.repo)}/issues/${issue.number}/comments`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ body })
          });
          setGhStatus(`💬 Issue #${issue.number} にコメントを投稿したよ！`, true);
        } catch (err) {
          setGhStatus(`❌ コメント投稿エラー: ${err.message}`, false);
        }
      }
    });
  }

  // ==================== ⚡ GitHub Actions ====================
  async function fetchActions({ silent = false } = {}) {
    if (!silent) setGhStatus(`⚡ Actions 取得中 (${ghState.owner}/${ghState.repo})...`, true);
    const [wfRes, runsRes] = await Promise.all([
      ghFetch(`/repos/${encodeURIComponent(ghState.owner)}/${encodeURIComponent(ghState.repo)}/actions/workflows?per_page=50`),
      ghFetch(`/repos/${encodeURIComponent(ghState.owner)}/${encodeURIComponent(ghState.repo)}/actions/runs?per_page=15`)
    ]);
    ghState.workflows = Array.isArray(wfRes?.workflows) ? wfRes.workflows : [];
    ghState.runs = Array.isArray(runsRes?.workflow_runs) ? runsRes.workflow_runs : [];
    updatePadBadges();
    if (ghState.drawerMode === "actions") renderGithubDrawer();
    if (!silent) setGhStatus(`⚡ Actions: ワークフロー ${ghState.workflows.length}件 / 履歴 ${ghState.runs.length}件取得`, true);
  }

  function parseWorkflowDispatchInputs(yamlText) {
    const inputs = [];
    const lines = String(yamlText || "").split(/\r?\n/);
    let inDispatch = false;
    let dispatchIndent = -1;
    let inInputs = false;
    let inputsIndent = -1;
    let curInput = null;
    let curIndent = -1;

    for (const rawLine of lines) {
      if (/^\s*#/.test(rawLine) || !rawLine.trim()) continue;
      const indent = rawLine.search(/\S/);
      const trimmed = rawLine.trim();

      if (!inDispatch) {
        if (/^workflow_dispatch\s*:/.test(trimmed)) {
          inDispatch = true;
          dispatchIndent = indent;
        }
        continue;
      }
      if (indent <= dispatchIndent) break;

      if (!inInputs) {
        if (/^inputs\s*:/.test(trimmed)) {
          inInputs = true;
          inputsIndent = indent;
        }
        continue;
      }
      if (indent <= inputsIndent) break;

      if (curInput === null || indent <= curIndent) {
        const m = trimmed.match(/^([A-Za-z0-9_-]+)\s*:/);
        if (m) {
          curIndent = indent;
          curInput = { name: m[1], description: "", default: "", required: false };
          inputs.push(curInput);
        }
      } else if (curInput) {
        const descM = trimmed.match(/^description\s*:\s*['"]?(.*?)['"]?$/);
        if (descM) curInput.description = descM[1];
        const defM = trimmed.match(/^default\s*:\s*['"]?(.*?)['"]?$/);
        if (defM) curInput.default = defM[1];
        const reqM = trimmed.match(/^required\s*:\s*(true|false)/i);
        if (reqM) curInput.required = reqM[1].toLowerCase() === "true";
      }
    }
    return inputs;
  }

  async function openWorkflowDispatchModal(wf) {
    if (!ghState.token) {
      setGhStatus("⚠️ Actions を実行するには PAT トークンが必要です。", false);
      return;
    }
    let detectedInputs = [];
    try {
      if (wf.path) {
        const enc = wf.path.split("/").map(encodeURIComponent).join("/");
        const fileData = await ghFetch(`/repos/${encodeURIComponent(ghState.owner)}/${encodeURIComponent(ghState.repo)}/contents/${enc}?ref=${encodeURIComponent(ghState.branch)}`);
        if (fileData && fileData.content) {
          const yamlText = base64ToUtf8(fileData.content);
          detectedInputs = parseWorkflowDispatchInputs(yamlText);
        }
      }
    } catch (_) {}

    if (typeof openMyhomeModal !== "function") return;
    const branches = ghState.branches.length ? ghState.branches.map((b) => b.name) : [ghState.branch];
    openMyhomeModal({
      title: `⚡ Action 実行: ${esc(wf.name)}`,
      bodyHtml: `
        <div style="font-size:11.5px;">
          <div style="padding:6px 8px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; margin-bottom:8px;">
            <div><strong>Workflow:</strong> ${esc(wf.name)}</div>
            <div style="font-size:10.5px; color:#64748b; font-family:monospace;">${esc(wf.path || "")}</div>
          </div>
          <label style="display:block; font-weight:700; margin-bottom:3px;">🌿 実行ブランチ / Tag (ref)</label>
          <select id="ghDispatchRefSel" style="width:100%; font-size:11px; margin-bottom:8px;">
            ${branches.map((b) => `<option value="${esc(b)}" ${b === ghState.branch ? "selected" : ""}>${esc(b)}</option>`).join("")}
          </select>
          ${detectedInputs.length > 0 ? `
            <label style="display:block; font-weight:700; margin-bottom:4px;">🎛️ Inputs（workflow_dispatch 定義から検出）</label>
            <div style="display:flex; flex-direction:column; gap:6px; margin-bottom:8px;">
              ${detectedInputs.map((inp) => `
                <div>
                  <label style="display:block; font-size:10.5px; color:#334155;">${esc(inp.name)}${inp.required ? " <span style='color:#dc2626;'>*</span>" : ""} <span style="color:#64748b;">${esc(inp.description)}</span></label>
                  <input type="text" class="gh-dispatch-input" data-inp-name="${esc(inp.name)}" value="${esc(inp.default)}" style="width:100%; font-size:11px;" />
                </div>
              `).join("")}
            </div>
          ` : `
            <label style="display:block; font-weight:700; margin-bottom:3px;">📦 追加 Inputs JSON（任意）</label>
            <textarea id="ghDispatchRawJson" rows="2" placeholder='例: {"env": "staging"}' style="width:100%; font-size:11px; font-family:monospace;"></textarea>
          `}
        </div>
      `,
      confirmText: "▶️ Action を実行 (Dispatch)",
      onConfirm: async () => {
        const ref = ($("ghDispatchRefSel")?.value || ghState.branch || "main").trim();
        const inputsObj = {};
        if (detectedInputs.length > 0) {
          document.querySelectorAll(".gh-dispatch-input").forEach((el) => {
            const k = el.getAttribute("data-inp-name");
            if (k && el.value !== "") inputsObj[k] = el.value;
          });
        } else {
          const rawJson = ($("ghDispatchRawJson")?.value || "").trim();
          if (rawJson) {
            try {
              Object.assign(inputsObj, JSON.parse(rawJson));
            } catch (e) {
              setGhStatus(`❌ Inputs JSON 構文エラー: ${e.message}`, false);
              return;
            }
          }
        }
        try {
          setGhStatus(`⚡ Action「${wf.name}」を実行送信中...`, true);
          const body = { ref };
          if (Object.keys(inputsObj).length > 0) body.inputs = inputsObj;
          await ghFetch(`/repos/${encodeURIComponent(ghState.owner)}/${encodeURIComponent(ghState.repo)}/actions/workflows/${wf.id}/dispatches`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
          });
          setGhStatus(`🚀 Action「${wf.name}」(@${ref}) を発火したよ！数秒後に履歴を更新します✨`, true);
          setTimeout(() => { fetchActions({ silent: true }).catch(() => {}); }, 2500);
        } catch (err) {
          setGhStatus(`❌ Action実行エラー: ${err.message}（※ワークフローに workflow_dispatch トリガーが必要です）`, false);
        }
      }
    });
  }

  function runStatusIcon(run) {
    if (run.status === "completed") {
      if (run.conclusion === "success") return "✅";
      if (run.conclusion === "failure") return "❌";
      if (run.conclusion === "cancelled") return "⏹️";
      return "⚪";
    }
    if (run.status === "in_progress") return "🔵";
    return "🟡";
  }

  function renderGithubDrawer() {
    const drawer = $("localIdeGithubDrawer");
    if (!drawer) return;
    if (!ghState.drawerMode) {
      drawer.style.display = "none";
      updatePadBadges();
      return;
    }
    drawer.style.display = "block";
    updatePadBadges();

    if (ghState.drawerMode === "issues") {
      drawer.innerHTML = `
        <div class="gh-drawer-head">
          <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
            <strong>🐛 Issues (${esc(ghState.owner)}/${esc(ghState.repo)})</strong>
            <select id="ghDrawerIssueStateSel" style="width:auto; font-size:10.5px; padding:2px 6px;">
              <option value="open" ${ghState.issueFilter === "open" ? "selected" : ""}>🟢 Open</option>
              <option value="closed" ${ghState.issueFilter === "closed" ? "selected" : ""}>🟣 Closed</option>
              <option value="all" ${ghState.issueFilter === "all" ? "selected" : ""}>📋 すべて</option>
            </select>
            <button id="ghDrawerIssueRefreshBtn" type="button" class="btn btn-sub btn-xs">🔄 更新</button>
            <button id="ghDrawerIssueNewToggleBtn" type="button" class="btn btn-primary btn-xs">➕ 新規Issue作成</button>
          </div>
          <button id="ghDrawerCloseBtn" type="button" class="btn btn-sub btn-xs">✕ 閉じる</button>
        </div>

        <div id="ghNewIssueForm" style="display:none; padding:8px; background:#fff; border:1px solid #cbd5e1; border-radius:8px; margin-bottom:8px;">
          <input id="ghNewIssueTitleInp" type="text" placeholder="Issue タイトル..." style="width:100%; font-size:11px; margin-bottom:4px;" />
          <textarea id="ghNewIssueBodyInp" rows="3" placeholder="本文（Markdown可）..." style="width:100%; font-size:11px; margin-bottom:4px;"></textarea>
          <div style="display:flex; gap:4px; align-items:center; flex-wrap:wrap;">
            <input id="ghNewIssueLabelsInp" type="text" placeholder="ラベル (例: bug, enhancement)" style="flex:1; min-width:120px; font-size:10.5px;" />
            <button id="ghNewIssueUseLastReplyBtn" type="button" class="btn btn-sub btn-xs" title="直前のGemiの返信を本文にセット">💬 Gemi返信引用</button>
            <button id="ghNewIssueSubmitBtn" type="button" class="btn btn-teal btn-xs">🚀 Issue投稿</button>
          </div>
        </div>

        <div class="gh-drawer-list">
          ${ghState.issues.length === 0 ? `<div style="padding:10px; color:#64748b; font-size:11px;">該当する Issue はありません。</div>` : ghState.issues.map((it) => `
            <div class="gh-drawer-item" data-issue-num="${it.number}">
              <div style="min-width:0; flex:1;">
                <div style="font-weight:700; font-size:11.5px; color:#0f172a;">
                  <span>${it.state === "open" ? "🟢" : "🟣"} #${it.number}</span>
                  <span>${esc(it.title)}</span>
                </div>
                <div style="font-size:10px; color:#64748b; display:flex; gap:5px; flex-wrap:wrap; margin-top:2px;">
                  <span>by ${esc(it.user?.login || "-")}</span>
                  <span>💬 ${it.comments || 0}</span>
                  ${(it.labels || []).map((l) => `<span style="background:#e0f2fe; color:#0369a1; padding:0 5px; border-radius:4px;">${esc(l.name)}</span>`).join("")}
                </div>
              </div>
              <div style="display:flex; gap:3px; flex-shrink:0;">
                <button type="button" class="btn btn-sub btn-xs gh-iss-detail-btn" data-num="${it.number}">📄 詳細</button>
                <button type="button" class="btn btn-sub btn-xs gh-iss-toggle-btn" data-num="${it.number}" data-next="${it.state === "open" ? "closed" : "open"}">${it.state === "open" ? "🔒 Close" : "🔓 Reopen"}</button>
                <a href="${esc(it.html_url)}" target="_blank" rel="noopener" class="btn btn-sub btn-xs" style="text-decoration:none;">🔗</a>
              </div>
            </div>
          `).join("")}
        </div>
      `;

      $("ghDrawerCloseBtn")?.addEventListener("click", () => {
        ghState.drawerMode = "";
        renderGithubDrawer();
      });
      $("ghDrawerIssueStateSel")?.addEventListener("change", (e) => {
        ghState.issueFilter = e.target.value;
        fetchIssues().catch((err) => setGhStatus(`❌ ${err.message}`, false));
      });
      $("ghDrawerIssueRefreshBtn")?.addEventListener("click", () => {
        fetchIssues().catch((err) => setGhStatus(`❌ ${err.message}`, false));
      });
      $("ghDrawerIssueNewToggleBtn")?.addEventListener("click", () => {
        const f = $("ghNewIssueForm");
        if (f) f.style.display = f.style.display === "none" ? "block" : "none";
      });
      $("ghNewIssueUseLastReplyBtn")?.addEventListener("click", () => {
        const api = window.myhomePanelApi;
        const txt = api && typeof api.getLastAssistantReply === "function" ? api.getLastAssistantReply() : "";
        const bodyInp = $("ghNewIssueBodyInp");
        if (bodyInp && txt) bodyInp.value = txt;
      });
      $("ghNewIssueSubmitBtn")?.addEventListener("click", async () => {
        const title = ($("ghNewIssueTitleInp")?.value || "").trim();
        const body = $("ghNewIssueBodyInp")?.value || "";
        const labels = $("ghNewIssueLabelsInp")?.value || "";
        if (!title) {
          setGhStatus("⚠️ Issue タイトルを入力してね。", false);
          return;
        }
        try {
          await createIssue(title, body, labels);
          const f = $("ghNewIssueForm");
          if (f) f.style.display = "none";
        } catch (err) {
          setGhStatus(`❌ Issue作成エラー: ${err.message}`, false);
        }
      });
      drawer.querySelectorAll(".gh-iss-detail-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const num = Number(btn.getAttribute("data-num"));
          const found = ghState.issues.find((i) => i.number === num);
          if (found) openIssueDetailModal(found);
        });
      });
      drawer.querySelectorAll(".gh-iss-toggle-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const num = Number(btn.getAttribute("data-num"));
          const next = btn.getAttribute("data-next");
          toggleIssueState(num, next).catch((err) => setGhStatus(`❌ ${err.message}`, false));
        });
      });
      return;
    }

    if (ghState.drawerMode === "actions") {
      drawer.innerHTML = `
        <div class="gh-drawer-head">
          <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
            <strong>⚡ GitHub Actions (${esc(ghState.owner)}/${esc(ghState.repo)})</strong>
            <button id="ghDrawerActionsRefreshBtn" type="button" class="btn btn-sub btn-xs">🔄 更新</button>
          </div>
          <button id="ghDrawerCloseBtn" type="button" class="btn btn-sub btn-xs">✕ 閉じる</button>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
          <div>
            <div style="font-size:11px; font-weight:700; color:#334155; margin-bottom:4px;">🧩 ワークフロー一覧（▶️ 手動実行）</div>
            <div class="gh-drawer-list">
              ${ghState.workflows.length === 0 ? `<div style="padding:8px; color:#64748b; font-size:11px;">ワークフローがありません（.github/workflows/ に YAML を配置してね）</div>` : ghState.workflows.map((wf) => `
                <div class="gh-drawer-item">
                  <div style="min-width:0; flex:1;">
                    <div style="font-weight:700; font-size:11px; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${wf.state === "active" ? "🟢" : "⚪"} ${esc(wf.name)}</div>
                    <div style="font-size:9.5px; color:#64748b; font-family:monospace; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(wf.path || "")}</div>
                  </div>
                  <div style="display:flex; gap:3px; flex-shrink:0;">
                    <button type="button" class="btn btn-primary btn-xs gh-wf-run-btn" data-wf-id="${wf.id}" title="workflow_dispatch で実行">▶️ 実行</button>
                    ${wf.path ? `<button type="button" class="btn btn-sub btn-xs gh-wf-edit-btn" data-wf-path="${esc(wf.path)}" title="IDEでYAMLを開く">📝</button>` : ""}
                  </div>
                </div>
              `).join("")}
            </div>
          </div>

          <div>
            <div style="font-size:11px; font-weight:700; color:#334155; margin-bottom:4px;">📜 最近の実行履歴 (Runs)</div>
            <div class="gh-drawer-list">
              ${ghState.runs.length === 0 ? `<div style="padding:8px; color:#64748b; font-size:11px;">実行履歴はありません</div>` : ghState.runs.map((r) => `
                <div class="gh-drawer-item">
                  <div style="min-width:0; flex:1;">
                    <div style="font-weight:700; font-size:11px; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${runStatusIcon(r)} ${esc(r.name || r.display_title)} #${r.run_number}</div>
                    <div style="font-size:9.5px; color:#64748b;">🌿 ${esc(r.head_branch || "-")} / ${esc(r.event || "")} / ${esc((r.updated_at || "").slice(5, 16).replace("T", " "))}</div>
                  </div>
                  <a href="${esc(r.html_url)}" target="_blank" rel="noopener" class="btn btn-sub btn-xs" style="text-decoration:none; flex-shrink:0;">🔗 ログ</a>
                </div>
              `).join("")}
            </div>
          </div>
        </div>
      `;

      $("ghDrawerCloseBtn")?.addEventListener("click", () => {
        ghState.drawerMode = "";
        renderGithubDrawer();
      });
      $("ghDrawerActionsRefreshBtn")?.addEventListener("click", () => {
        fetchActions().catch((err) => setGhStatus(`❌ ${err.message}`, false));
      });
      drawer.querySelectorAll(".gh-wf-run-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const wfId = Number(btn.getAttribute("data-wf-id"));
          const wf = ghState.workflows.find((w) => w.id === wfId);
          if (wf) openWorkflowDispatchModal(wf);
        });
      });
      drawer.querySelectorAll(".gh-wf-edit-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const p = btn.getAttribute("data-wf-path");
          if (p) openGithubFile(p);
        });
      });
    }
  }

  function bindEvents() {
    $("localIdeGhTokenSaveBtn")?.addEventListener("click", () => {
      ghState.token = ($("localIdeGhTokenInput")?.value || "").trim();
      saveConfig();
      connectGithub({ refreshRepos: true });
    });

    $("localIdeGhRepoSelect")?.addEventListener("change", (e) => {
      const parsed = parseOwnerRepo(e.target.value);
      if (parsed) {
        ghState.owner = parsed.owner;
        ghState.repo = parsed.repo;
        ghState.expandedDirs.clear();
        ghState.selectedDirPath = "";
        connectGithub({ refreshRepos: false });
      }
    });

    $("localIdeGhBranchSelect")?.addEventListener("change", (e) => {
      ghState.branch = e.target.value || "main";
      saveConfig();
      loadTree().catch((err) => setGhStatus(`❌ ${err.message}`, false));
    });

    $("localIdeGhOpenRepoBtn")?.addEventListener("click", () => {
      if (!ghState.owner || !ghState.repo) {
        setGhStatus("⚠️ リポジトリを選択してね。", false);
        return;
      }
      const foundRepo = (ghState.repos || []).find((r) => r.full_name === `${ghState.owner}/${ghState.repo}`);
      const url = (foundRepo && foundRepo.html_url) || `https://github.com/${ghState.owner}/${ghState.repo}`;
      if (typeof chrome !== "undefined" && chrome.tabs && chrome.tabs.query) {
        chrome.tabs.query({ windowType: "normal" }, (tabs) => {
          const existing = (tabs || []).find((t) => t.url && (t.url === url || t.url.startsWith(url + "/")));
          if (existing) {
            chrome.tabs.update(existing.id, { active: true });
            if (existing.windowId && chrome.windows && chrome.windows.update) {
              chrome.windows.update(existing.windowId, { focused: true });
            }
            setGhStatus(`🔗 開いていたタブへ移動したよ: ${ghState.owner}/${ghState.repo}`, true);
          } else {
            chrome.tabs.create({ url });
            setGhStatus(`🚀 GitHubページを開いたよ: ${url}`, true);
          }
        });
      } else {
        window.open(url, "_blank", "noopener");
      }
    });

    $("localIdeGhNewRepoBtn")?.addEventListener("click", openNewRepoModal);

    $("localIdeGhIssuesBtn")?.addEventListener("click", () => {
      ghState.drawerMode = ghState.drawerMode === "issues" ? "" : "issues";
      if (ghState.drawerMode === "issues" && ghState.issues.length === 0) {
        fetchIssues().catch((err) => setGhStatus(`❌ ${err.message}`, false));
      } else {
        renderGithubDrawer();
      }
    });

    $("localIdeGhActionsBtn")?.addEventListener("click", () => {
      ghState.drawerMode = ghState.drawerMode === "actions" ? "" : "actions";
      if (ghState.drawerMode === "actions" && ghState.workflows.length === 0) {
        fetchActions().catch((err) => setGhStatus(`❌ ${err.message}`, false));
      } else {
        renderGithubDrawer();
      }
    });
  }

  function init(ideApi) {
    ghState.ideApi = ideApi;
    loadConfig().then(() => {
      renderRepoSelect();
      renderBranchSelect();
    });
    bindEvents();
  }

  window.myhomeGithubPad = {
    init,
    connectGithub,
    loadRepos,
    loadTree,
    renderTree,
    openGithubFile,
    saveGithubTab,
    createNewFileInGithub,
    createNewFolderInGithub,
    uploadItemsToGithub,
    renameGithubNode,
    fetchIssues,
    createIssue,
    createIssueForRepo,
    ghFetch,
    utf8ToBase64,
    base64ToUtf8,
    parseOwnerRepo,
    setToken: (tok) => {
      ghState.token = String(tok || "").trim();
      const tokInp = $("localIdeGhTokenInput");
      if (tokInp) tokInp.value = ghState.token;
      saveConfig();
    },
    setBarVisible: (visible) => {
      const bar = $("localIdeGithubBar");
      if (bar) bar.style.display = visible ? "flex" : "none";
      if (!visible) {
        const drawer = $("localIdeGithubDrawer");
        if (drawer) drawer.style.display = "none";
      } else {
        renderGithubDrawer();
      }
    },
    getState: () => ghState
  };
})();
