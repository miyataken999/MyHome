/**
 * 【STEP 1: 親ライブラリ役】ParentLib.gs
 * 最初は PARENT_SS_ID を空欄のままにしてください（同じGSS自身を参照します）。
 * 2枚目以降の子GSSからライブラリとして呼ぶときだけ、1枚目のスプレッドシートIDを設定します。
 */
const PARENT_SS_ID = '';

const SHEET_RECEPTION = '01_受付データ';
const SHEET_DICT = '02_AI辞書ルール';
const SHEET_LOG = '03_実行ログ';

function _resolveParentSpreadsheet_() {
  return PARENT_SS_ID
    ? SpreadsheetApp.openById(PARENT_SS_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
}

function ensureStandardSheets() {
  const ss = _resolveParentSpreadsheet_();

  let reception = ss.getSheetByName(SHEET_RECEPTION);
  if (!reception) {
    reception = ss.insertSheet(SHEET_RECEPTION);
    reception.getRange(1, 1, 5, 5).setValues([
      ['id', 'date', 'category', 'summary', 'status'],
      ['req-001', '2026-12-06', '基盤', '親子GSSライブラリのサイドバー表示テスト', '完了'],
      ['req-002', '2026-12-06', 'SQL', 'シートをDuckDBテーブルとして集計・書き戻し', '進行中'],
      ['req-003', '2026-12-06', '記憶', 'Gemiとgemioの記憶をSupabaseと同期', '未着手'],
      ['req-004', '2026-12-06', 'SQL', '重複データのSQLクレンジング検証', '進行中']
    ]);
  }

  let dict = ss.getSheetByName(SHEET_DICT);
  if (!dict) {
    dict = ss.insertSheet(SHEET_DICT);
    dict.getRange(1, 1, 5, 4).setValues([
      ['id', 'category', 'label', 'body'],
      ['rule-01', '定型文', '定型あいさつ', 'いつも大変お世話になっております。'],
      ['rule-02', 'EQ Gate', '3行確認パス', '認識のズレを防ぐため、①確認済みの事実・②未確認事項・③判断してほしい1点で整理します。'],
      ['rule-03', 'SQL定型', 'ステータス別集計SQL', 'SELECT status, COUNT(*) AS cnt FROM gss_table GROUP BY status ORDER BY cnt DESC;'],
      ['rule-04', '運用', '1区切り完了メモ', '📌 ここまでの作業を保存して、ゆっくりお茶休憩にします🍵']
    ]);
  }

  let logSheet = ss.getSheetByName(SHEET_LOG);
  if (!logSheet) {
    logSheet = ss.insertSheet(SHEET_LOG);
    logSheet.getRange(1, 1, 1, 4).setValues([
      ['timestamp', 'actor', 'action', 'detail']
    ]);
  }

  return {
    ok: true,
    spreadsheetName: ss.getName(),
    sheets: [SHEET_RECEPTION, SHEET_DICT, SHEET_LOG]
  };
}

function getSidebarHtmlContent() {
  return HtmlService.createHtmlOutputFromFile('LibSidebar').getContent();
}

function getLibraryData() {
  ensureStandardSheets();
  const ss = _resolveParentSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_DICT);
  const values = sheet.getDataRange().getValues();

  const items = values.slice(1)
    .filter(function(r) { return r[0] || r[1] || r[2] || r[3]; })
    .map(function(r) {
      return {
        id: String(r[0] || ''),
        category: String(r[1] || '一般'),
        label: String(r[2] || '無題'),
        body: String(r[3] || '')
      };
    });

  return {
    title: ss.getName() + ' (' + SHEET_DICT + ')',
    updatedAt: Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm:ss'),
    items: items
  };
}

function gssPullSheet(targetSs, sheetName) {
  ensureStandardSheets();
  const ss = targetSs || SpreadsheetApp.getActiveSpreadsheet();
  const sheet = sheetName ? ss.getSheetByName(sheetName) : ss.getActiveSheet();
  if (!sheet) throw new Error('シートが見つかりません: ' + sheetName);

  const values = sheet.getDataRange().getDisplayValues();
  if (!values || values.length === 0) {
    return { ok: true, sheetName: sheet.getName(), columns: ['col_1'], rows: [] };
  }
  const headers = values[0].map(function(h, idx) {
    const clean = String(h || '').trim();
    return clean ? clean : ('col_' + (idx + 1));
  });
  const rows = values.slice(1).map(function(r) {
    const obj = {};
    headers.forEach(function(col, idx) {
      obj[col] = r[idx] !== undefined ? r[idx] : '';
    });
    return obj;
  });

  return {
    ok: true,
    spreadsheetName: ss.getName(),
    sheetName: sheet.getName(),
    columns: headers,
    rows: rows
  };
}

function gssPushSheet(targetSs, sheetName, columns, rows, mode) {
  const ss = targetSs || SpreadsheetApp.getActiveSpreadsheet();
  const safeName = String(sheetName || '04_SQL集計結果').trim();
  let sheet = ss.getSheetByName(safeName);
  if (!sheet) sheet = ss.insertSheet(safeName);

  const cols = Array.isArray(columns) && columns.length > 0 ? columns : ['result'];
  const matrix = (rows || []).map(function(r) {
    return cols.map(function(c) {
      return (r[c] !== undefined && r[c] !== null) ? r[c] : '';
    });
  });

  if (mode === 'append') {
    if (sheet.getLastRow() === 0) sheet.appendRow(cols);
    if (matrix.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, matrix.length, cols.length).setValues(matrix);
    }
  } else {
    sheet.clearContents();
    const allValues = [cols].concat(matrix);
    sheet.getRange(1, 1, allValues.length, cols.length).setValues(allValues);
  }

  appendExecutionLog('PUSH_SQL_RESULT', safeName + ' (' + matrix.length + ' rows, mode=' + (mode || 'overwrite') + ')');
  return { ok: true, sheetName: safeName, rowCount: matrix.length };
}

function appendExecutionLog(action, detail) {
  ensureStandardSheets();
  const ss = _resolveParentSpreadsheet_();
  const logSheet = ss.getSheetByName(SHEET_LOG);
  const nowStr = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm:ss');
  logSheet.appendRow([nowStr, 'MyHomeSidebar', String(action || 'LOG'), String(detail || '')]);

  // スクリプトプロパティに SUPABASE_URL と SUPABASE_KEY がある場合のみ同期
  const props = PropertiesService.getScriptProperties();
  const sbUrl = props.getProperty('SUPABASE_URL');
  const sbKey = props.getProperty('SUPABASE_KEY');
  if (sbUrl && sbKey) {
    try {
      UrlFetchApp.fetch(sbUrl.replace(/\/+$/, '') + '/rest/v1/chat_messages', {
        method: 'post',
        contentType: 'application/json',
        headers: { apikey: sbKey, Authorization: 'Bearer ' + sbKey },
        payload: JSON.stringify({
          space_name: 'living',
          sender_name: 'gss_sidebar',
          message_text: '[' + action + '] ' + detail,
          metadata: { hop_count: 1, max_hops: 4, source: ss.getName() }
        }),
        muteHttpExceptions: true
      });
    } catch (_) {}
  }
  return { ok: true, timestamp: nowStr };
}

var MyLib = {
  ensureStandardSheets: ensureStandardSheets,
  getSidebarHtmlContent: getSidebarHtmlContent,
  getLibraryData: getLibraryData,
  gssPullSheet: gssPullSheet,
  gssPushSheet: gssPushSheet,
  appendExecutionLog: appendExecutionLog
};
