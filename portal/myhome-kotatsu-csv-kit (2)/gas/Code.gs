/**
 * ほっこりMYHOMEリビング × GAS × AppSheet × Workspace Studio 中継サンプル (Code.gs)
 * - Webアプリ (Googleサイト埋め込み) と GSSサイドバーの両方で同じHTMLを表示できます
 */

function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('ほっこりMYHOMEリビング')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🏠 MYHOME')
    .addItem('🍵 ほっこりリビングを開く', 'openLivingSidebar')
    .addToUi();
}

function openLivingSidebar() {
  const html = HtmlService.createHtmlOutputFromFile('index')
    .setTitle('ほっこりMYHOMEリビング')
    .setWidth(420);
  SpreadsheetApp.getUi().showSidebar(html);
}

/**
 * リビングHTMLからのチャット送信を受け取り、AppSheet / Workspace Studioへ中継する
 * @param {string} message ユーザーの発言
 * @param {string} mode 'work' | 'simoneta' | 'night'
 * @param {string} actionType CSVでマッチしたアクション種別
 * @param {string} actionPayload CSVでマッチしたペイロード
 */
function sendLivingChatToFlow(message, mode, actionType, actionPayload) {
  const props = PropertiesService.getScriptProperties();
  const result = {
    ok: true,
    mode: mode || 'night',
    actionType: actionType || 'none',
    timestamp: new Date().toISOString(),
    notes: []
  };

  // 1. Workspace Studio (Workflow) 発火例
  const notifyUri = props.getProperty('STUDIO_NOTIFY_URI');
  if (actionType === 'workflow' && notifyUri) {
    try {
      const payload = {
        message: message,
        mode: mode,
        actionPayload: actionPayload || '',
        source: 'myhome_living'
      };
      const res = UrlFetchApp.fetch(notifyUri, {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify(payload),
        muteHttpExceptions: true
      });
      result.notes.push('Workflow応答: ' + res.getResponseCode());
    } catch (err) {
      result.notes.push('Workflowエラー: ' + err.message);
    }
  }

  // 2. スプレッドシートのログシートへ記録（任意）
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (ss) {
      let sheet = ss.getSheetByName('living_chat_log');
      if (!sheet) {
        sheet = ss.insertSheet('living_chat_log');
        sheet.appendRow(['timestamp', 'mode', 'message', 'action_type', 'action_payload']);
      }
      sheet.appendRow([result.timestamp, result.mode, message, result.actionType, actionPayload || '']);
      result.notes.push('GSSログ記録完了');
    }
  } catch (e) {
    // Webアプリ単体実行時はActiveSpreadsheetがnullになるためスキップ
  }

  return result;
}
