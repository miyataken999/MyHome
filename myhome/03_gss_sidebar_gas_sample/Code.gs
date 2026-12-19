/**
 * MYHOME 基本セット - Google スプレッドシート サイドバー連携サンプル (Code.gs)
 * 
 * 【特徴】
 * 1. 「1タスク = 1GSS」「標準3シート構成」を自動セットアップ
 * 2. 右サイドバーから受付登録・BPMSステータス遷移・EQゲートチェックを実行
 * 3. 重い処理が必要な場合のみ、ScriptProperties 経由で Colab / 外部Webhookへ安全にバトンタッチ
 */

const SHEET_NAMES = {
  DATA: '01_受付データ',
  RULES: '02_AI辞書ルール',
  LOGS: '03_実行ログ',
};

/**
 * スプレッドシートを開いたときにカスタムメニューを追加
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🏠 MYHOME')
    .addItem('📱 サイドバーを開く', 'openMyHomeSidebar')
    .addSeparator()
    .addItem('🛠️ 標準3シートを初期化', 'initStandardSheets')
    .addItem('🛡️ 選択行をEQゲート判定', 'checkSelectedRowEqGate')
    .addToUi();
}

/**
 * サイドバーを表示
 */
function openMyHomeSidebar() {
  const html = HtmlService.createHtmlOutputFromFile('Sidebar')
    .setTitle('🏠 MYHOME サイドバー')
    .setWidth(340);
  SpreadsheetApp.getUi().showSidebar(html);
}

/**
 * 標準3シート（01_受付データ / 02_AI辞書ルール / 03_実行ログ）を初期化
 */
function initStandardSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. 01_受付データ
  let dataSheet = ss.getSheetByName(SHEET_NAMES.DATA);
  if (!dataSheet) {
    dataSheet = ss.insertSheet(SHEET_NAMES.DATA);
  }
  if (dataSheet.getLastRow() === 0) {
    dataSheet.getRange(1, 1, 1, 7).setValues([[
      'ID', '登録日時', 'タイトル / 案件名', 'カテゴリ', 'BPMSステータス', 'EQゲート判定', '詳細・メモ'
    ]]);
    dataSheet.getRange(1, 1, 1, 7).setFontWeight('bold').setBackground('#1e3a8a').setFontColor('#ffffff');
    dataSheet.setFrozenRows(1);
  }

  // 2. 02_AI辞書ルール
  let ruleSheet = ss.getSheetByName(SHEET_NAMES.RULES);
  if (!ruleSheet) {
    ruleSheet = ss.insertSheet(SHEET_NAMES.RULES);
  }
  if (ruleSheet.getLastRow() === 0) {
    ruleSheet.getRange(1, 1, 1, 4).setValues([[
      'キーワード', '判定種別', '推奨アクション', '定型切り返し文'
    ]]);
    ruleSheet.getRange(1, 1, 1, 4).setFontWeight('bold').setBackground('#047857').setFontColor('#ffffff');
    ruleSheet.getRange(2, 1, 3, 4).setValues([
      ['無料', '⚠️ 要警戒・条件未定', '契約範囲確認', '正式な要件定義と初期検証のお見積り合意後に着手いたします。'],
      ['パスワード', '⚠️ 要警戒・危険操作', 'セキュリティ防衛', '本番環境の認証情報共有は避け、検証用コピーまたはAPI経由でご対応します。'],
      ['いい感じ', '🛡️ 要確認・仕様整理', 'チェックリスト化', '認識違いを防ぐため、入力項目と完了条件を3点に整理してから進めさせてください。']
    ]);
    ruleSheet.setFrozenRows(1);
  }

  // 3. 03_実行ログ
  let logSheet = ss.getSheetByName(SHEET_NAMES.LOGS);
  if (!logSheet) {
    logSheet = ss.insertSheet(SHEET_NAMES.LOGS);
  }
  if (logSheet.getLastRow() === 0) {
    logSheet.getRange(1, 1, 1, 4).setValues([[
      '実行日時', '処理名', '結果', 'メッセージ'
    ]]);
    logSheet.getRange(1, 1, 1, 4).setFontWeight('bold').setBackground('#334155').setFontColor('#ffffff');
    logSheet.setFrozenRows(1);
  }

  appendLog_('initStandardSheets', 'OK', '標準3シートの初期化を確認しました');
  return { ok: true, message: '標準3シートを準備しました！' };
}

/**
 * サイドバーからの新規データ登録
 */
function appendTaskRow(payload) {
  initStandardSheets();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.DATA);

  const now = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm:ss');
  const id = 'TASK-' + Utilities.formatDate(new Date(), 'Asia/Tokyo', 'MMddHHmmss');
  const eqResult = evaluateEqGate_(payload.detail || payload.title || '');

  sheet.appendRow([
    id,
    now,
    payload.title || '(無題)',
    payload.category || '業務支援',
    payload.status || '1_受付(PENDING)',
    eqResult.verdict,
    payload.detail || ''
  ]);

  appendLog_('appendTaskRow', 'OK', `登録完了: ${id} (${eqResult.verdict})`);
  return {
    ok: true,
    id: id,
    eqResult: eqResult
  };
}

/**
 * 辞書ルールおよび簡易ロジックによるEQゲート判定
 */
function runEqGateCheck(text) {
  const res = evaluateEqGate_(text);
  appendLog_('runEqGateCheck', res.verdict, res.reason);
  return res;
}

/**
 * メニューから選択行をEQゲート判定
 */
function checkSelectedRowEqGate() {
  const sheet = SpreadsheetApp.getActiveSheet();
  const row = sheet.getActiveRange().getRow();
  if (row <= 1) {
    SpreadsheetApp.getUi().alert('データ行（2行目以降）を選択してください。');
    return;
  }
  const title = sheet.getRange(row, 3).getValue();
  const detail = sheet.getRange(row, 7).getValue();
  const res = evaluateEqGate_(`${title} ${detail}`);
  sheet.getRange(row, 6).setValue(res.verdict);
  SpreadsheetApp.getUi().alert(`判定結果: ${res.verdict}\n\n理由: ${res.reason}\n推奨対応: ${res.reply}`);
}

/**
 * 辞書ルールシートを取得（サイドバー表示用）
 */
function getDictionaryRules() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.RULES);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 4).getValues();
  return values.map(r => ({
    keyword: String(r[0]),
    type: String(r[1]),
    action: String(r[2]),
    reply: String(r[3]),
  }));
}

/**
 * 重い処理（Python / ML / 大量データ整形）を Colab / 外部Webhookへバトンタッチする雛形
 * 接続先URLは ScriptProperties の 'COLAB_WEBHOOK_URL' に保存して直書きを防ぐ
 */
function dispatchToColabSample(payload) {
  const props = PropertiesService.getScriptProperties();
  const endpointUrl = props.getProperty('COLAB_WEBHOOK_URL');

  if (!endpointUrl) {
    appendLog_('dispatchToColabSample', 'SIMULATED', 'COLAB_WEBHOOK_URL未設定のためドライラン応答');
    return {
      ok: true,
      mode: 'dry-run',
      message: 'COLAB_WEBHOOK_URL が未設定のためドライランで完了しました（プロジェクト設定 > スクリプトプロパティでURLを設定すると実送信できます）。',
      payloadPreview: payload
    };
  }

  const options = {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };
  const response = UrlFetchApp.fetch(endpointUrl, options);
  const code = response.getResponseCode();
  appendLog_('dispatchToColabSample', `HTTP_${code}`, response.getContentText().slice(0, 120));
  return {
    ok: code >= 200 && code < 300,
    mode: 'live',
    statusCode: code,
    body: response.getContentText()
  };
}

// --- 内部ヘルパー ---

function evaluateEqGate_(text) {
  const s = String(text || '');
  const rules = getDictionaryRules();
  for (let i = 0; i < rules.length; i++) {
    if (rules[i].keyword && s.indexOf(rules[i].keyword) !== -1) {
      return {
        verdict: rules[i].type,
        reason: `辞書ルール「${rules[i].keyword}」に一致（推奨: ${rules[i].action}）`,
        reply: rules[i].reply
      };
    }
  }
  return {
    verdict: '✅ 安全・進行可',
    reason: '高リスクなキーワードは検出されませんでした。',
    reply: 'ありがとうございます。まずは小さな検証セットから進めましょう。'
  };
}

function appendLog_(action, result, message) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const logSheet = ss.getSheetByName(SHEET_NAMES.LOGS);
  if (!logSheet) return;
  const now = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm:ss');
  logSheet.appendRow([now, action, result, message]);
}
