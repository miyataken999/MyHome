/**
 * 【親ライブラリ役】ParentLib.gs (MyHomeCore 互換)
 * 1枚の同じGSS（Requests等）の中でそのままテストでき、
 * 将来「デプロイ ＞ ライブラリ」で本物の親ライブラリ（MyHomeCore）へ昇格できます。
 *
 * 最初は PARENT_SS_ID を空欄のままにしてください（同じGSS自身を参照します）。
 * 2枚目以降の子GSSから呼ぶときだけ、この親GSSのスプレッドシートIDを設定します。
 */
const PARENT_SS_ID = '';
const LOG_SHEET_NAME = '03_実行ログ';

function _resolveParentSpreadsheet_() {
  return PARENT_SS_ID
    ? SpreadsheetApp.openById(PARENT_SS_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
}

/**
 * サイドバーHTMLを文字列（String）として返します。
 * HtmlOutputオブジェクトではなく文字列で返すことで、親子間の権限エラーを防ぎます。
 * @return {string}
 */
function getSidebarHtmlContent() {
  return HtmlService.createHtmlOutputFromFile('LibSidebar').getContent();
}

/**
 * 【GSS → DuckDB Pull】指定スプレッドシートのシートを1行目ヘッダ付きのJSON配列として取得します。
 * 1シート ＝ DuckDBの1テーブルとしてそのままロードできます。
 */
function gssPullSheet(targetSs, sheetName) {
  const ss = targetSs || SpreadsheetApp.getActiveSpreadsheet();
  const sheet = sheetName ? ss.getSheetByName(sheetName) : ss.getActiveSheet();
  if (!sheet) {
    throw new Error('シートが見つかりません: ' + sheetName);
  }
  const values = sheet.getDataRange().getDisplayValues();
  if (!values || values.length === 0) {
    return { ok: true, spreadsheetName: ss.getName(), sheetName: sheet.getName(), columns: ['col_1'], rows: [] };
  }
  const headers = values[0].map(function(h, idx) {
    const clean = String(h || '').trim();
    return clean ? clean : ('col_' + (idx + 1));
  });
  const rows = values.slice(1)
    .filter(function(r) {
      return r.some(function(cell) { return cell !== '' && cell !== null && cell !== undefined; });
    })
    .map(function(r) {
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

/**
 * 【DuckDB / exec_sql → GSS Push】実行結果（columns, rows）を指定シートへ上書きまたは追記します。
 */
function gssPushSheet(targetSs, sheetName, columns, rows, mode) {
  const ss = targetSs || SpreadsheetApp.getActiveSpreadsheet();
  const safeName = String(sheetName || '04_SQL集計結果').trim();
  let sheet = ss.getSheetByName(safeName);
  if (!sheet) {
    sheet = ss.insertSheet(safeName);
  }
  const cols = Array.isArray(columns) && columns.length > 0 ? columns : ['result'];
  const matrix = (rows || []).map(function(r) {
    return cols.map(function(c) {
      const v = (r && r[c] !== undefined && r[c] !== null) ? r[c] : '';
      return (typeof v === 'object') ? JSON.stringify(v) : v;
    });
  });

  if (mode === 'append') {
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(cols);
    }
    if (matrix.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, matrix.length, cols.length).setValues(matrix);
    }
  } else {
    sheet.clearContents();
    const allValues = [cols].concat(matrix);
    sheet.getRange(1, 1, allValues.length, cols.length).setValues(allValues);
    const headerRange = sheet.getRange(1, 1, 1, cols.length);
    headerRange.setBackground('#0f172a').setFontColor('#ffffff').setFontWeight('bold');
    sheet.setFrozenRows(1);
  }

  SpreadsheetApp.flush();
  appendExecutionLog('PUSH_SQL_RESULT', safeName + ' (' + matrix.length + ' rows, mode=' + (mode || 'overwrite') + ')');
  return { ok: true, sheetName: safeName, rowCount: matrix.length };
}

/**
 * 「03_実行ログ」への記録（任意）
 */
function appendExecutionLog(action, detail) {
  const ss = _resolveParentSpreadsheet_();
  let logSheet = ss.getSheetByName(LOG_SHEET_NAME);
  if (!logSheet) {
    logSheet = ss.insertSheet(LOG_SHEET_NAME);
    logSheet.getRange(1, 1, 1, 4).setValues([['timestamp', 'actor', 'action', 'detail']]);
  }
  const nowStr = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm:ss');
  logSheet.appendRow([nowStr, 'MyHomeSidebar', String(action || 'LOG'), String(detail || '')]);
  return { ok: true, timestamp: nowStr };
}

/**
 * Supabase PostgREST RPC (exec_sql) を PropertiesService 経由で1回実行
 * スクリプトプロパティに SUPABASE_URL と SUPABASE_KEY を設定して使用
 */
function execSupabaseSql(sqlText) {
  const cleanSql = String(sqlText || '').trim();
  if (!cleanSql) {
    throw new Error('実行するSQLが空です。');
  }
  const props = PropertiesService.getScriptProperties();
  const sbUrl = String(props.getProperty('SUPABASE_URL') || '').trim().replace(/\/+$/, '');
  const sbKey = String(props.getProperty('SUPABASE_KEY') || '').trim();
  if (!sbUrl || !sbKey) {
    throw new Error('スクリプトプロパティに SUPABASE_URL と SUPABASE_KEY を設定してください。');
  }

  const endpoint = sbUrl + '/rest/v1/rpc/exec_sql';
  const res = UrlFetchApp.fetch(endpoint, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      apikey: sbKey,
      Authorization: 'Bearer ' + sbKey,
      Prefer: 'return=representation'
    },
    payload: JSON.stringify({ query: cleanSql }),
    muteHttpExceptions: true
  });

  const code = res.getResponseCode();
  const text = res.getContentText();
  if (code < 200 || code >= 300) {
    throw new Error('Supabase exec_sql エラー (' + code + '): ' + text);
  }
  if (!text) return [];
  const parsed = JSON.parse(text);
  return Array.isArray(parsed) ? parsed : (parsed.rows || [parsed]);
}

/**
 * 【同一GSS内テスト用】子コード（ChildGss.gs）から本番と100%同じ MyLib.xxx() で呼べる名前空間
 */
var MyLib = {
  getSidebarHtmlContent: getSidebarHtmlContent,
  gssPullSheet: gssPullSheet,
  gssPushSheet: gssPushSheet,
  appendExecutionLog: appendExecutionLog,
  execSupabaseSql: execSupabaseSql
};
