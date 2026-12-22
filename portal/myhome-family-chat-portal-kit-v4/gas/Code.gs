/**
 * MYHOME 家族の顔チャット — 1GSS / 1GAS (1 doGet) 最小セット
 * ※ APIキー等の秘密情報はスクリプトプロパティ（PropertiesService）で管理し、コードへ直書きしないでください。
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🏠 MYHOME')
    .addItem('家族の顔チャットを開く', 'showFamilySidebar')
    .addItem('参加申込シートを初期化', 'setupFamilyJoinSheet')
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
