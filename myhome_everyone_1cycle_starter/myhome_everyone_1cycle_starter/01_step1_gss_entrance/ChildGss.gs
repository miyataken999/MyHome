/**
 * 【STEP 1: 子GSS役】ChildGss.gs
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🏠 MyHome GS×SQL')
    .addItem('サイドバーを開く（辞書＆SQL）', 'showLibrarySidebar')
    .addItem('標準3シートを初期作成', 'initMyHomeSheets')
    .addToUi();
}

function initMyHomeSheets() {
  const res = MyLib.ensureStandardSheets();
  SpreadsheetApp.getUi().alert('準備完了: ' + res.sheets.join(' / '));
}

function showLibrarySidebar() {
  const htmlString = MyLib.getSidebarHtmlContent();
  const htmlOutput = HtmlService.createHtmlOutput(htmlString)
    .setTitle('MyHome 辞書 ＆ DuckDB SQL');
  SpreadsheetApp.getUi().showSidebar(htmlOutput);
}

function fetchDataFromLib() { return MyLib.getLibraryData(); }

function listChildSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  MyLib.ensureStandardSheets();
  return ss.getSheets().map(function(s) { return s.getName(); });
}

function pullSheetForSql(sheetName) {
  return MyLib.gssPullSheet(SpreadsheetApp.getActiveSpreadsheet(), sheetName);
}

function pushSheetFromSql(payload) {
  return MyLib.gssPushSheet(
    SpreadsheetApp.getActiveSpreadsheet(),
    payload.sheetName,
    payload.columns,
    payload.rows,
    payload.mode || 'overwrite'
  );
}

function insertContentToActiveCell(text) {
  const sheet = SpreadsheetApp.getActiveSheet();
  const cell = sheet.getActiveCell();
  cell.setValue(text);
  const pos = sheet.getName() + '!' + cell.getA1Notation();
  MyLib.appendExecutionLog('INSERT_CELL', pos + ' <- ' + String(text).slice(0, 30));
  return pos;
}

function saveCheckpointFromSidebar(memo) {
  return MyLib.appendExecutionLog('CHECKPOINT', memo || '📌 今日の1区切り完了');
}
