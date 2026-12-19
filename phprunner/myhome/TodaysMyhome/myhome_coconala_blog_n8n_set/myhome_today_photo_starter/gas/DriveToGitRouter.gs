/**
 * 🚀 MYHOME Drive → GitHub ルーター (DriveToGitRouter.gs)
 * Driveのフォルダ構成をもとに、対象ファイルを GitHub へ1コミットで一括 Push し、
 * 送信済みファイルは「99_done」フォルダへ自動移動します。
 *
 * 【事前設定】
 * GAS エディタ左メニュー「⚙️ プロジェクトの設定」＞「スクリプト プロパティ」に以下を登録してください：
 *   - GITHUB_TOKEN  : GitHub Personal Access Token (repo 権限)
 *   - GITHUB_REPO   : 送り先リポジトリ (例: miyataken999/MyHome)
 *   - GITHUB_BRANCH : ブランチ名 (例: main)
 */

const ROUTER_ROOT_FOLDER = 'MYHOME_ROOT';
const DONE_FOLDER_NAME = '99_done';

// Driveフォルダ名 → GitHubリポジトリ内の保存先プレフィックス
const FOLDER_TO_GIT_MAP = {
  '01_inbox_poipoi': 'inbox',
  '02_topics_today': 'TodaysMyhome',
  '03_house_photos': 'assets/house_photos',
  '04_knowledge_and_dna': 'knowledge',
  '05_exports_and_backup': 'backups'
};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🚀 MYHOME Drive→Git')
    .addItem('標準フォルダを初期作成', 'initRouterFolders')
    .addItem('全フォルダをGitHubへ一括Push', 'routeAllFoldersToGitHub')
    .addToUi();
}

/**
 * 1. 標準フォルダ構成（MYHOME_ROOT 配下）を自動作成
 */
function initRouterFolders() {
  const root = _getOrCreateFolder_(null, ROUTER_ROOT_FOLDER);
  Object.keys(FOLDER_TO_GIT_MAP).forEach(function(name) {
    _getOrCreateFolder_(root, name);
  });
  _getOrCreateFolder_(root, DONE_FOLDER_NAME);
  Logger.log('✅ フォルダ準備完了: ' + ROUTER_ROOT_FOLDER);
  return { ok: true, root: ROUTER_ROOT_FOLDER };
}

/**
 * 2. Driveの各フォルダを走査し、GitHubへ1コミットでまとめてPush
 */
function routeAllFoldersToGitHub() {
  const cfg = _getGitConfig_();
  const root = _getOrCreateFolder_(null, ROUTER_ROOT_FOLDER);
  const doneRoot = _getOrCreateFolder_(root, DONE_FOLDER_NAME);

  const itemsToPush = [];
  Object.keys(FOLDER_TO_GIT_MAP).forEach(function(folderName) {
    const gitPrefix = FOLDER_TO_GIT_MAP[folderName];
    const folder = _getOrCreateFolder_(root, folderName);
    const files = folder.getFiles();
    while (files.hasNext()) {
      const file = files.next();
      itemsToPush.push({
        file: file,
        srcFolderName: folderName,
        gitPath: gitPrefix + '/' + file.getName()
      });
    }
  });

  if (itemsToPush.length === 0) {
    Logger.log('📭 Push対象の新しいファイルはありませんでした。');
    return { ok: true, pushedCount: 0, message: 'No files to push' };
  }

  // Git Trees API で 1回のコミットにまとめる
  const commitResult = _pushBatchToGitHub_(
    cfg,
    itemsToPush,
    'Sync from MYHOME_ROOT (' + itemsToPush.length + ' files)'
  );

  // 送信成功したファイルだけを 99_done/元フォルダ名/ へ移動
  itemsToPush.forEach(function(item) {
    const doneSub = _getOrCreateFolder_(doneRoot, item.srcFolderName);
    item.file.moveTo(doneSub);
  });

  Logger.log('🎉 GitHub Push完了: ' + itemsToPush.length + '件 / commit=' + commitResult.commitSha);
  return {
    ok: true,
    pushedCount: itemsToPush.length,
    commitSha: commitResult.commitSha,
    files: itemsToPush.map(function(i) { return i.gitPath; })
  };
}

// ================= 内部ヘルパー（秘密鍵隔離 & Git Trees API） =================

function _getGitConfig_() {
  const props = PropertiesService.getScriptProperties();
  const token = String(props.getProperty('GITHUB_TOKEN') || '').trim();
  const repo = String(props.getProperty('GITHUB_REPO') || 'miyataken999/MyHome').trim();
  const branch = String(props.getProperty('GITHUB_BRANCH') || 'main').trim();
  if (!token) {
    throw new Error('スクリプトプロパティに GITHUB_TOKEN を設定してください。');
  }
  return { token: token, repo: repo, branch: branch };
}

function _getOrCreateFolder_(parent, name) {
  const iter = parent ? parent.getFoldersByName(name) : DriveApp.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parent ? parent.createFolder(name) : DriveApp.createFolder(name);
}

function _ghFetch_(cfg, path, method, payloadObj) {
  const url = 'https://api.github.com/repos/' + cfg.repo + path;
  const opts = {
    method: (method || 'get').toLowerCase(),
    headers: {
      Authorization: 'Bearer ' + cfg.token,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    },
    muteHttpExceptions: true
  };
  if (payloadObj) {
    opts.contentType = 'application/json';
    opts.payload = JSON.stringify(payloadObj);
  }
  const res = UrlFetchApp.fetch(url, opts);
  const code = res.getResponseCode();
  const text = res.getContentText();
  if (code < 200 || code >= 300) {
    throw new Error('GitHub API Error (' + code + ') ' + path + ': ' + text);
  }
  return text ? JSON.parse(text) : {};
}

function _pushBatchToGitHub_(cfg, items, commitMessage) {
  // 1. 現在ブランチの最新コミットとツリーSHAを取得
  const refData = _ghFetch_(cfg, '/git/ref/heads/' + encodeURIComponent(cfg.branch), 'get');
  const latestCommitSha = refData.object.sha;
  const commitData = _ghFetch_(cfg, '/git/commits/' + latestCommitSha, 'get');
  const baseTreeSha = commitData.tree.sha;

  // 2. 各ファイルを Base64 Blob として登録（写真・ZIP・テキストすべて対応）
  const treeEntries = items.map(function(item) {
    const base64Body = Utilities.base64Encode(item.file.getBlob().getBytes());
    const blobRes = _ghFetch_(cfg, '/git/blobs', 'post', {
      content: base64Body,
      encoding: 'base64'
    });
    return {
      path: item.gitPath,
      mode: '100644',
      type: 'blob',
      sha: blobRes.sha
    };
  });

  // 3. 新しいツリーを作成
  const newTree = _ghFetch_(cfg, '/git/trees', 'post', {
    base_tree: baseTreeSha,
    tree: treeEntries
  });

  // 4. コミット作成 & ブランチ参照を更新
  const newCommit = _ghFetch_(cfg, '/git/commits', 'post', {
    message: commitMessage,
    tree: newTree.sha,
    parents: [latestCommitSha]
  });

  _ghFetch_(cfg, '/git/refs/heads/' + encodeURIComponent(cfg.branch), 'patch', {
    sha: newCommit.sha
  });

  return { commitSha: newCommit.sha };
}
