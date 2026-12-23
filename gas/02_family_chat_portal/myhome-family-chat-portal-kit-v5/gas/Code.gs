/**
 * MYHOME 家族の顔チャット × つまずき分析GSS × AppSheet API — 1GSS / 1GAS (1 doGet)
 * ※ APIキー等の秘密情報はスクリプトプロパティ（PropertiesService）で管理し、コードへ直書きしないでください。
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🏠 MYHOME')
    .addItem('家族の顔チャットを開く', 'showFamilySidebar')
    .addItem('参加申込シートを初期化', 'setupFamilyJoinSheet')
    .addItem('つまずき分析GSS(3シート)を初期化', 'setupStuckAnalysisSheets')
    .addToUi();
}

function showFamilySidebar() {
  const html = HtmlService.createHtmlOutputFromFile('index')
    .setTitle('MYHOME 家族の顔チャット');
  SpreadsheetApp.getUi().showSidebar(html);
}

function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('MYHOME 家族の顔チャット')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * 家族チャット参加申込を受け取る標準シートを準備（1GSS用）
 */
function setupFamilyJoinSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetName = '01_参加申込';
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    sheet.appendRow(['申込日時', 'ニックネーム', '希望アイコン', 'ひとことプロンプト', 'ステータス']);
    sheet.setFrozenRows(1);
  }
  return { ok: true, sheetName: sheetName };
}

/**
 * つまずき分析GSS（標準3シート）を初期化
 * AppSheet のデータソースとしてもそのまま使える列構成
 */
function setupStuckAnalysisSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const defs = [
    {
      name: '01_つまずき相談',
      headers: ['ID', '日時', '送信者', '対象タブ', 'つまずき内容', '診断ステータス', 'Gemi改善案', '相談ログ全文']
    },
    {
      name: '02_家族チャットログ',
      headers: ['ID', '日時', '発言者ID', '表情', 'メッセージ', '思考メモ', '関連つまずきID']
    },
    {
      name: '03_改善ナレッジ辞書',
      headers: ['ID', 'つまずきキーワード', '原因パターン', '解決ガイド', '登録日時']
    }
  ];
  const created = [];
  defs.forEach(function (d) {
    let sheet = ss.getSheetByName(d.name);
    if (!sheet) {
      sheet = ss.insertSheet(d.name);
      sheet.appendRow(d.headers);
      sheet.setFrozenRows(1);
      created.push(d.name);
    }
  });
  return { ok: true, created: created, message: 'つまずき分析GSSの準備ができたよ！' };
}

/**
 * HTML側から参加申込を1行追記する（google.script.run 呼び出し用）
 */
function submitFamilyJoinRequest(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('01_参加申込');
  if (!sheet) {
    setupFamilyJoinSheet();
    sheet = ss.getSheetByName('01_参加申込');
  }
  const now = new Date();
  sheet.appendRow([
    now,
    (payload && payload.nickname) || 'ゲスト',
    (payload && payload.archetype) || 'catbot',
    (payload && payload.prompt) || '',
    'pending'
  ]);
  return { ok: true, savedAt: now.toISOString() };
}

/**
 * つまずき相談＆家族会議メッセージを GSS へ追記する
 */
function submitStuckConsultToGss(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss.getSheetByName('01_つまずき相談') || !ss.getSheetByName('02_家族チャットログ')) {
    setupStuckAnalysisSheets();
  }
  const nowIso = new Date().toISOString();
  const consultId = (payload && payload.consultId) || ('STUCK-' + Date.now());
  const sheetStuck = ss.getSheetByName('01_つまずき相談');
  sheetStuck.appendRow([
    consultId,
    nowIso,
    (payload && payload.sender) || 'ダーリン',
    (payload && payload.topTabs) || '-',
    (payload && payload.summary) || '',
    'diagnosed',
    (payload && payload.advice) || '',
    (payload && payload.rawLog) || ''
  ]);

  const sheetChat = ss.getSheetByName('02_家族チャットログ');
  const messages = (payload && Array.isArray(payload.messages)) ? payload.messages : [];
  messages.forEach(function (m, idx) {
    sheetChat.appendRow([
      consultId + '-' + (idx + 1),
      nowIso,
      m.senderId || 'gemi_mama',
      m.expr || 'happy',
      m.text || '',
      m.cot || '',
      consultId
    ]);
  });

  return { ok: true, consultId: consultId, savedMessages: messages.length };
}

/**
 * AppSheet API 設定をスクリプトプロパティへ安全に保存する
 */
function saveAppSheetConfigToProps(cfg) {
  const props = PropertiesService.getScriptProperties();
  if (cfg && cfg.appId) props.setProperty('APPSHEET_APP_ID', String(cfg.appId).trim());
  if (cfg && cfg.accessKey) props.setProperty('APPSHEET_ACCESS_KEY', String(cfg.accessKey).trim());
  if (cfg && cfg.stuckTable) props.setProperty('APPSHEET_STUCK_TABLE', String(cfg.stuckTable).trim());
  if (cfg && cfg.chatTable) props.setProperty('APPSHEET_CHAT_TABLE', String(cfg.chatTable).trim());
  return getAppSheetConfigStatus();
}

function getAppSheetConfigStatus() {
  const props = PropertiesService.getScriptProperties();
  const appId = props.getProperty('APPSHEET_APP_ID') || '';
  const hasKey = Boolean(props.getProperty('APPSHEET_ACCESS_KEY'));
  return {
    ok: true,
    hasAppId: Boolean(appId),
    appIdPreview: appId ? (appId.slice(0, 6) + '***') : '',
    hasAccessKey: hasKey,
    stuckTable: props.getProperty('APPSHEET_STUCK_TABLE') || '01_つまずき相談',
    chatTable: props.getProperty('APPSHEET_CHAT_TABLE') || '02_家族チャットログ'
  };
}

/**
 * AppSheet API v2 呼び出し（Find / Add / Edit）
 * 秘密鍵は ScriptProperties または実行時フォームからの一時指定を使用
 */
function callAppSheetApi(payload) {
  const props = PropertiesService.getScriptProperties();
  const appId = (payload && payload.appId) || props.getProperty('APPSHEET_APP_ID') || '';
  const accessKey = (payload && payload.accessKey) || props.getProperty('APPSHEET_ACCESS_KEY') || '';
  const tableName = (payload && payload.tableName) || '02_家族チャットログ';
  const action = (payload && payload.action) || 'Find';

  if (!appId || !accessKey) {
    return {
      ok: false,
      error: 'AppSheet App ID または ApplicationAccessKey が未設定です（スクリプトプロパティまたは設定欄で指定してください）。'
    };
  }

  const endpoint = 'https://api.appsheet.com/api/v2/apps/'
    + encodeURIComponent(appId)
    + '/tables/'
    + encodeURIComponent(tableName)
    + '/Action';

  const body = {
    Action: action,
    Properties: {
      Locale: 'ja-JP',
      Timezone: 'Asia/Tokyo'
    },
    Rows: (payload && Array.isArray(payload.rows)) ? payload.rows : []
  };
  if (payload && payload.selector) {
    body.Properties.Selector = payload.selector;
  }

  const res = UrlFetchApp.fetch(endpoint, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      ApplicationAccessKey: accessKey
    },
    payload: JSON.stringify(body),
    muteHttpExceptions: true
  });

  const code = res.getResponseCode();
  const text = res.getContentText() || '';
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : [];
  } catch (e) {
    parsed = { raw: text };
  }

  if (code < 200 || code >= 300) {
    return {
      ok: false,
      status: code,
      error: 'AppSheet API エラー (HTTP ' + code + '): ' + text.slice(0, 300)
    };
  }

  return {
    ok: true,
    status: code,
    rows: Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.Rows) ? parsed.Rows : [])
  };
}
