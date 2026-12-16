/**
 * 🏠 Myホーム コンソール — 公開用GSSデモセット (Code.gs)
 * 
 * 【使い方】
 * 1. スプレッドシートの「拡張機能 > Apps Script」を開く
 * 2. Code.gs にこのコードを貼り付け、HTMLファイル「Sidebar」を作成して Sidebar.html の中身を貼り付ける
 * 3. スプレッドシートを再読み込みすると「🏠 Myホーム デモ」メニューが出現します
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("🏠 Myホーム デモ")
    .addItem("🎨 サイドバーを開く (デモUI)", "openMyHomeSidebar")
    .addSeparator()
    .addItem("📊 デモ用サンプルシートを作成", "setupDemoSheets")
    .addItem("🎞️ スライド→ストーリーJSON生成", "promptAndExportSlideStory")
    .addItem("🧪 スライド追加テスト (1x1 PNG)", "testAppendWebRtcCaptureToSlide")
    .addToUi();
}

/**
 * 🎨 Chrome拡張と同一UIのサイドバーを開く
 */
function openMyHomeSidebar() {
  const html = HtmlService.createHtmlOutputFromFile("Sidebar")
    .setTitle("🏠 Myホーム コンソール")
    .setWidth(400);
  SpreadsheetApp.getUi().showSidebar(html);
}

/**
 * 📥 アクティブシートの内容を JSON としてサイドバーへ返す
 */
function getActiveSheetAsJson() {
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    const values = sheet.getDataRange().getValues();
    if (!values || values.length === 0) {
      return { ok: false, error: "シートにデータがありません", columns: [], rows: [] };
    }

    const headers = values[0].map((h, i) => String(h || "").trim() || ("col_" + (i + 1)));
    const rows = [];
    for (let r = 1; r < values.length; r++) {
      const rowObj = {};
      let hasVal = false;
      headers.forEach((col, cIdx) => {
        const v = values[r][cIdx];
        if (v !== "" && v !== null && v !== undefined) hasVal = true;
        rowObj[col] = (v instanceof Date)
          ? Utilities.formatDate(v, "Asia/Tokyo", "yyyy-MM-dd HH:mm:ss")
          : String(v ?? "");
      });
      if (hasVal) rows.push(rowObj);
    }

    return {
      ok: true,
      sheetName: sheet.getName(),
      columns: headers,
      rows: rows
    };
  } catch (err) {
    return { ok: false, error: err.message, columns: [], rows: [] };
  }
}

/**
 * 📜 コンテナスクリプト Script ID を gas_projects シートにも記録する
 */
function registerGasProjectToSheet(row) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName("gas_projects");
    if (!sheet) {
      sheet = ss.insertSheet("gas_projects");
      sheet.appendRow(["script_id", "name", "source_type", "updated_at"]);
      sheet.getRange(1, 1, 1, 4).setBackground("#2a9d8f").setFontColor("#ffffff").setFontWeight("bold");
      sheet.setFrozenRows(1);
    }

    const scriptId = String((row && row.script_id) || "").trim();
    if (!scriptId) return { ok: false, error: "script_id が空です" };

    const name = String((row && row.name) || "").trim();
    const sourceType = String((row && row.source_type) || "container_direct").trim();
    const updatedAt = String((row && row.updated_at) || Utilities.formatDate(new Date(), "Asia/Tokyo", "yyyy-MM-dd")).trim();

    const values = sheet.getDataRange().getValues();
    let foundRow = -1;
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0] || "").trim() === scriptId) {
        foundRow = i + 1;
        break;
      }
    }

    if (foundRow > 0) {
      sheet.getRange(foundRow, 1, 1, 4).setValues([[scriptId, name, sourceType, updatedAt]]);
    } else {
      sheet.appendRow([scriptId, name, sourceType, updatedAt]);
    }
    return { ok: true, scriptId: scriptId };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/**
 * 📊 公開用デモのスプレッドシートに初期サンプルデータを作成する
 */
function setupDemoSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. 案件・EQ判定サンプル (anken_list)
  let anken = ss.getSheetByName("anken_list");
  if (!anken) anken = ss.insertSheet("anken_list");
  anken.clear();
  const ankenData = [
    ["id", "title", "budget", "eq_status", "note"],
    ["101", "GAS×GSS 請求書自動化", "月60万", "いい", "仕様明確・担当者誠実"],
    ["102", "ECサイト丸投げ構築", "要相談(低)", "わるい", "要件未定・短納期リスク"],
    ["103", "DuckDBデータ分析基盤", "月90万", "いい", "Python/SQL強み一致"],
    ["104", "Google Chat × AI自動応答", "月75万", "いい", "既存MyHome構成で即対応可"]
  ];
  anken.getRange(1, 1, ankenData.length, ankenData[0].length).setValues(ankenData);
  anken.getRange(1, 1, 1, ankenData[0].length).setBackground("#e76f51").setFontColor("#ffffff").setFontWeight("bold");
  anken.setFrozenRows(1);

  // 2. GASプロジェクト台帳 (gas_projects)
  let gasSheet = ss.getSheetByName("gas_projects");
  if (!gasSheet) gasSheet = ss.insertSheet("gas_projects");
  gasSheet.clear();
  const gasData = [
    ["script_id", "name", "source_type", "updated_at"],
    [ScriptApp.getScriptId() || "container_demo_id", ss.getName() + " (このシートのGAS)", "container_direct", Utilities.formatDate(new Date(), "Asia/Tokyo", "yyyy-MM-dd")]
  ];
  gasSheet.getRange(1, 1, gasData.length, gasData[0].length).setValues(gasData);
  gasSheet.getRange(1, 1, 1, gasData[0].length).setBackground("#2a9d8f").setFontColor("#ffffff").setFontWeight("bold");
  gasSheet.setFrozenRows(1);

  ss.setActiveSheet(anken);
  SpreadsheetApp.getUi().alert("✅ デモ用シート「anken_list」「gas_projects」を作成しました！\n続けて「🏠 Myホーム デモ > 🎨 サイドバーを開く」を押してみてね！");
}

/**
 * 📸 チャットからの WebRTC キャプチャ画像を Google スライドに1枚追加する
 * @param {Object} payload { presentationId, title, caption, imageBase64 }
 * @return {Object} { ok, presentationId, presentationUrl, slideCount, error }
 */
function appendWebRtcCaptureToSlide(payload) {
  try {
    const p = payload || {};
    const dataUrl = String(p.imageBase64 || "").trim();
    if (!dataUrl) {
      return { ok: false, error: "画像データが空だよ！" };
    }

    // 1. DataURL (data:image/png;base64,...) から Blob を生成
    const base64Body = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
    const bytes = Utilities.base64Decode(base64Body);
    const fileName = "capture_" + Utilities.formatDate(new Date(), "Asia/Tokyo", "yyyyMMdd_HHmmss") + ".png";
    const imageBlob = Utilities.newBlob(bytes, "image/png", fileName);

    // 2. 既存のプレゼンテーションを開く（ID未指定なら新規作成）
    const presId = String(p.presentationId || "").trim();
    const pres = presId
      ? SlidesApp.openById(presId)
      : SlidesApp.create("📖 MyHome 自動マニュアル (" + Utilities.formatDate(new Date(), "Asia/Tokyo", "yyyy-MM-dd") + ")");

    // 3. 白紙レイアウトで新しいスライドを末尾に追加
    const slide = pres.appendSlide(SlidesApp.PredefinedLayout.BLANK);
    const pageW = pres.getPageWidth();   // 標準 720pt
    const pageH = pres.getPageHeight();  // 標準 405pt

    // 4. 上部にステップタイトル、下部にキャプチャ画像＆解説を配置
    const titleText = String(p.title || "ステップ " + pres.getSlides().length).trim();
    const captionText = String(p.caption || "").trim();

    const titleBox = slide.insertTextBox(titleText, 24, 14, pageW - 48, 34);
    titleBox.getText().getTextStyle().setFontSize(18).setBold(true);

    // 画像を左〜中央にフィット配置
    const img = slide.insertImage(imageBlob);
    const maxW = captionText ? pageW * 0.60 : pageW - 48;
    const maxH = pageH - 72;
    const scale = Math.min(maxW / img.getWidth(), maxH / img.getHeight());
    img.setWidth(img.getWidth() * scale);
    img.setHeight(img.getHeight() * scale);
    img.setLeft(24).setTop(54);

    // 解説メモがあれば右側にテキストボックスを配置
    if (captionText) {
      const noteBox = slide.insertTextBox(captionText, pageW * 0.64, 54, pageW * 0.32, pageH - 72);
      noteBox.getText().getTextStyle().setFontSize(13);
    }

    pres.saveAndClose();

    return {
      ok: true,
      presentationId: pres.getId(),
      presentationUrl: pres.getUrl(),
      slideCount: pres.getSlides().length
    };
  } catch (err) {
    Logger.log("❌ スライド追加エラー: " + err.message);
    return { ok: false, error: err.message };
  }
}

/**
 * 🧪 GAS エディタ単体テスト用関数（1x1 PNG で疎通だけ確認）
 */
function testAppendWebRtcCaptureToSlide() {
  const dummyPng = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const res = appendWebRtcCaptureToSlide({
    presentationId: "",
    title: "ステップ1：テスト登録",
    caption: "チャットの WebRTC 連携テストだよ！",
    imageBase64: dummyPng
  });
  Logger.log(JSON.stringify(res, null, 2));
}

/**
 * 🤖 GSSサイドバー右下の POPUP GenAI チャット応答窓口
 * ScriptProperties に GEMINI_API_KEY があれば Gemini API を呼び出し、
 * 未設定（公開デモ時）でもシート情報をもとに安全なデモ応答を返します。
 * @param {Object} payload { message, contextSummary, history }
 * @return {Object} { ok, reply, mode, sheetName }
 */
function askGemiInGss(payload) {
  try {
    const p = payload || {};
    const userMsg = String(p.message || "").trim();
    if (!userMsg) {
      return { ok: false, reply: "メッセージが空だよ！" };
    }

    // アクティブシートの軽量コンテキストを自動取得
    let sheetName = "";
    let sheetSummary = "";
    try {
      const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
      sheetName = sheet.getName();
      const lastRow = Math.min(sheet.getLastRow(), 6);
      const lastCol = Math.min(sheet.getLastColumn(), 8);
      if (lastRow > 0 && lastCol > 0) {
        const vals = sheet.getRange(1, 1, lastRow, lastCol).getValues();
        sheetSummary = "シート名: " + sheetName + "\n先頭データ: " + JSON.stringify(vals);
      }
    } catch (_) {}

    const props = PropertiesService.getScriptProperties();
    const apiKey = String(props.getProperty("GEMINI_API_KEY") || "").trim();

    if (apiKey) {
      const model = String(props.getProperty("GEMINI_MODEL") || "gemini-2.5-flash").trim();
      const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(apiKey);
      const sysText = [
        "あなたはGoogleスプレッドシートのサイドバーでユーザーを支援するAIパートナー「Gemi（ジェミ）」です。",
        "親しみやすく簡潔に、日本語で回答してください。",
        "必要に応じてSQL（DuckDB / BigQuery風）やGASの改善案、EQ（誠実性・丸投げリスク）判定を提示してください。",
        sheetSummary ? ("\n【現在のGSS情報】\n" + sheetSummary) : "",
        p.contextSummary ? ("\n【画面コンテキスト】\n" + String(p.contextSummary)) : ""
      ].join("\n");

      const reqBody = {
        systemInstruction: { parts: [{ text: sysText }] },
        contents: [{ role: "user", parts: [{ text: userMsg }] }]
      };

      const resp = UrlFetchApp.fetch(endpoint, {
        method: "post",
        contentType: "application/json",
        payload: JSON.stringify(reqBody),
        muteHttpExceptions: true
      });
      const code = resp.getResponseCode();
      const json = JSON.parse(resp.getContentText() || "{}");
      if (code >= 200 && code < 300 && json.candidates && json.candidates[0]) {
        const parts = (json.candidates[0].content && json.candidates[0].content.parts) || [];
        const replyText = parts.map((pt) => pt.text || "").join("\n").trim();
        if (replyText) {
          return { ok: true, reply: replyText, mode: "gemini_api", sheetName };
        }
      }
      const apiErr = (json.error && json.error.message) ? json.error.message : ("HTTP " + code);
      return {
        ok: true,
        reply: "⚠️ Gemini API呼び出しでエラーが出たよ: " + apiErr + "\n（デモ応答に切り替えます）",
        mode: "fallback"
      };
    }

    // GEMINI_API_KEY 未設定時（公開用デモモード）のスマート応答
    const lower = userMsg.toLowerCase();
    let demoReply = "";
    if (lower.includes("sql") || lower.includes("抽出") || lower.includes("集計")) {
      demoReply = "📊 シート「" + (sheetName || "active_sheet") + "」向けの SQL 例だよ！\n\nSELECT *\nFROM " + (sheetName || "anken_list") + "\nWHERE eq_status = 'いい'\nORDER BY id DESC;";
    } else if (lower.includes("eq") || lower.includes("判定") || lower.includes("リスク")) {
      demoReply = "🛡️ EQ判定メモ：\n・仕様と予算が明確なら『いい（誠実）』\n・要件曖昧／短納期／丸投げなら『わるい（要注意）』\nまずは『⚡ SQL / GSS集計』タブで条件を絞り込んでみてね！";
    } else if (lower.includes("分析") || lower.includes("シート")) {
      demoReply = "📋 いま開いているシートは「" + (sheetName || "未取得") + "」だよ！\n「📥 シート読込」を押すと、このままブラウザ内のSQLフィルタで絞り込みできるよ✨";
    } else {
      demoReply = "「" + userMsg + "」だね！💕\n現在は公開デモモードで応答しているよ。Apps Script の『スクリプト プロパティ』に GEMINI_API_KEY を設定すると、この右下ポップアップから本物の Gemini AI とシートを見ながら会話できるよ✨";
    }

    return { ok: true, reply: demoReply, mode: "demo_fallback", sheetName };
  } catch (err) {
    return { ok: false, reply: "❌ エラー: " + err.message };
  }
}


/**
 * 🎞️ Googleスライドから拡張機能「💕 ストーリー」用JSONを生成し Drive へ保存する
 * @param {string} presentationId GoogleスライドのIDまたはURL
 * @return {Object} { ok, fileId, fileUrl, storyJson, stageCount, title, error }
 */
function exportSlideToStoryJson(presentationId) {
  try {
    const raw = String(presentationId || "").trim();
    if (!raw) return { ok: false, error: "スライドIDまたはURLを指定してね！" };
    const m = raw.match(/\/presentation\/d\/([a-zA-Z0-9_-]{15,})/) || raw.match(/\/d\/([a-zA-Z0-9_-]{15,})/);
    const presId = m ? m[1] : raw;

    const pres = SlidesApp.openById(presId);
    const slides = pres.getSlides();
    const stages = [];

    slides.forEach((slide, idx) => {
      const texts = [];
      slide.getShapes().forEach((shape) => {
        try {
          const t = shape.getText().asString().trim();
          if (t) texts.push(t);
        } catch (_) {}
      });

      const stageTitle = texts[0] || ("第" + (idx + 1) + "話");
      const furi = texts.slice(1).join("\n") || "（セリフ未設定）";

      let ochi = "";
      try {
        ochi = slide.getNotesPage().getSpeakerNotesShape().getText().asString().trim();
      } catch (_) {}

      let customImage = "";
      try {
        const imgs = slide.getImages();
        if (imgs && imgs.length > 0) {
          const blob = imgs[0].getBlob();
          const mime = blob.getContentType() || "image/png";
          const b64 = Utilities.base64Encode(blob.getBytes());
          customImage = "data:" + mime + ";base64," + b64;
        }
      } catch (_) {}

      stages.push({
        level: idx + 1,
        requiredLove: idx * 15,
        mode: "シーン " + (idx + 1),
        title: stageTitle,
        furi: furi,
        ochi: ochi || "（ノート解説なし）",
        photoLabel: "スライド " + (idx + 1),
        defaultImage: "",
        customImage: customImage
      });
    });

    const storyObj = {
      storyId: "slide_" + presId.slice(0, 12),
      title: pres.getName(),
      description: "Googleスライド（" + slides.length + "枚）から自動生成したストーリーだよ♡",
      stages: stages
    };

    const jsonText = JSON.stringify(storyObj, null, 2);
    const fileName = pres.getName() + "_story.json";
    const file = DriveApp.createFile(fileName, jsonText, MimeType.PLAIN_TEXT);

    return {
      ok: true,
      fileId: file.getId(),
      fileUrl: file.getUrl(),
      title: storyObj.title,
      stageCount: stages.length,
      storyJson: jsonText
    };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/**
 * 🎞️ メニューからスライドIDを入力してストーリーJSONをDrive保存する
 */
function promptAndExportSlideStory() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt("🎞️ スライド → ストーリーJSON生成", "GoogleスライドのIDまたはURLを入力してね：", ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const out = exportSlideToStoryJson(res.getResponseText());
  if (out.ok) {
    ui.alert("✅ 生成完了！（" + out.stageCount + "話）\nGoogleドライブに保存したよ：\n" + out.fileUrl);
  } else {
    ui.alert("❌ エラー: " + out.error);
  }
}
