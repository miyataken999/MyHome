/**
 * 【子GSS役】ChildGss.gs (極薄固定ラッパー)
 * 1枚目のGSS内テストでも、2枚目以降の別GSS（ライブラリ識別子: MyLib）でも1文字も変えずに動きます。
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🏠 MyHome GS×SQL')
    .addItem('🦆 DuckDB & exec_sql サイドバーを開く', 'showLibrarySidebar')
    .addToUi();
}

function showLibrarySidebar() {
  const htmlString = MyLib.getSidebarHtmlContent();
  const htmlOutput = HtmlService.createHtmlOutput(htmlString)
    .setTitle('MyHome DuckDB × exec_sql');
  SpreadsheetApp.getUi().showSidebar(htmlOutput);
}

// --- google.script.run 用の中継関数群 ---

function listChildSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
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

function runSupabaseExecSql(sqlText) {
  const rows = MyLib.execSupabaseSql(sqlText);
  const cols = (rows && rows.length > 0 && typeof rows[0] === 'object') ? Object.keys(rows[0]) : [];
  return { ok: true, columns: cols, rows: rows || [] };
}

function saveCheckpointFromSidebar(memo) {
  return MyLib.appendExecutionLog('CHECKPOINT', memo || '📌 今日の1区切り完了');
}
