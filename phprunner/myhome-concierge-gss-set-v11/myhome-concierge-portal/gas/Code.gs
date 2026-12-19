/**
 * MYHOME 拡張機能コンシェルジュ (GSS × AppSheet × DuckDB × GAS)
 * コンテナバインドGAS（GSSに紐づくスクリプト）として配置してください。
 */

const SHEET_NAME = 'extension_features';

/**
 * Webアプリ表示 (Googleサイト埋め込み・直接アクセス対応)
 */
function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('MYHOME 拡張機能コンシェルジュ')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * スプレッドシート起動時にメニューを追加
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🏠 MYHOME コンシェルジュ')
    .addItem('💬 サイドバーで開く', 'showConciergeSidebar')
    .addItem('🔍 機能一覧の接続テスト', 'testFeatureConnection')
    .addToUi();
}

/**
 * スプレッドシートの右サイドバーにコンシェルジュを表示
 */
function showConciergeSidebar() {
  const html = HtmlService.createHtmlOutputFromFile('index')
    .setTitle('MYHOME コンシェルジュ');
  SpreadsheetApp.getUi().showSidebar(html);
}

/**
 * 1HTML起動時に呼び出す統合データ取得関数
 * スクリプトプロパティに APPSHEET_APP_ID / APPSHEET_ACCESS_KEY があれば AppSheet 経由で取得し、
 * 未設定の場合は同じ GSS の 'extension_features' シートからフォールバック取得します。
 *
 * @param {string=} optSelector AppSheet Find用のSelector式（空欄時は自動除外）
 * @return {{source: string, rows: Array<Object>}}
 */
function loadExtensionFeatures(optSelector) {
  const props = PropertiesService.getScriptProperties();
  const appId = props.getProperty('APPSHEET_APP_ID');
  const accessKey = props.getProperty('APPSHEET_ACCESS_KEY');

  if (appId && accessKey) {
    try {
      const rows = fetchExtensionFeaturesFromAppSheet(optSelector);
      return { source: 'appsheet_api', rows: rows };
    } catch (err) {
      Logger.log('AppSheet取得失敗のためGSSへフォールバック: ' + err.message);
    }
  }
  return { source: 'gss_direct', rows: fetchExtensionFeaturesFromGss() };
}

/**
 * AppSheet API v2 (Find) から機能一覧マスタを取得
 * @param {string=} optSelector
 * @return {Array<Object>}
 */
function fetchExtensionFeaturesFromAppSheet(optSelector) {
  const props = PropertiesService.getScriptProperties();
  const appId = props.getProperty('APPSHEET_APP_ID');
  const accessKey = props.getProperty('APPSHEET_ACCESS_KEY');

  if (!appId || !accessKey) {
    throw new Error('スクリプトプロパティ APPSHEET_APP_ID / APPSHEET_ACCESS_KEY が未設定です。');
  }

  const url = 'https://api.appsheet.com/api/v2/apps/'
    + encodeURIComponent(appId)
    + '/tables/'
    + encodeURIComponent(SHEET_NAME)
    + '/Action';

  const reqProps = { Locale: 'ja-JP', Timezone: 'Tokyo Standard Time' };
  if (optSelector && String(optSelector).trim()) {
    reqProps.Selector = String(optSelector).trim(); // 空欄時は除外するガード
  }

  const res = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: { ApplicationAccessKey: accessKey },
    payload: JSON.stringify({
      Action: 'Find',
      Properties: reqProps,
      Rows: []
    }),
    muteHttpExceptions: true
  });

  if (res.getResponseCode() >= 300) {
    throw new Error('AppSheet API Error (' + res.getResponseCode() + '): ' + res.getContentText());
  }
  return JSON.parse(res.getContentText() || '[]');
}

/**
 * 同じスプレッドシートの 'extension_features' シートから直接取得（フォールバック用）
 * @return {Array<Object>}
 */
function fetchExtensionFeaturesFromGss() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss ? ss.getSheetByName(SHEET_NAME) : null;
  if (!sheet) return [];

  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];

  const headers = values[0].map(function(h) { return String(h).trim(); });
  const rows = [];

  for (var r = 1; r < values.length; r++) {
    var rowArr = values[r];
    if (!rowArr[0]) continue; // feature_idが空の行はスキップ
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      obj[headers[c]] = rowArr[c];
    }
    rows.push(obj);
  }
  return rows;
}

/**
 * 接続テスト用（メニューから実行）
 */
function testFeatureConnection() {
  const result = loadExtensionFeatures();
  SpreadsheetApp.getUi().alert(
    '取得元: ' + result.source + '\n件数: ' + result.rows.length + '件'
  );
}
