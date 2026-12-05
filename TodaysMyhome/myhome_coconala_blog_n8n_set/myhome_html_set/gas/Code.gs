/**
 * MyHomeStudio 公開用最小 GAS ブリッジ (Code.gs)
 * ※ APIキーやWebhook URLはスクリプトプロパティ (PropertiesService) に隔離します。
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🏠 MyHome 連携')
    .addItem('テスト通知をn8nへ送信', 'sendSampleRowToN8n')
    .addToUi();
}

function sendSampleRowToN8n() {
  const props = PropertiesService.getScriptProperties();
  const webhookUrl = props.getProperty('N8N_WEBHOOK_URL');
  if (!webhookUrl) {
    SpreadsheetApp.getUi().alert('スクリプトプロパティに N8N_WEBHOOK_URL を設定してください。');
    return;
  }

  const sheet = SpreadsheetApp.getActiveSheet();
  const row = sheet.getActiveRange().getRow();
  const values = sheet.getRange(row, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];

  const payload = {
    source: 'google_sheets',
    sheetName: sheet.getName(),
    row: row,
    values: values,
    hop_count: 1,
    sentAt: new Date().toISOString()
  };

  const res = UrlFetchApp.fetch(webhookUrl, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  Logger.log('HTTP ' + res.getResponseCode() + ': ' + res.getContentText());
  SpreadsheetApp.getUi().alert('送信完了 (HTTP ' + res.getResponseCode() + ')');
}
