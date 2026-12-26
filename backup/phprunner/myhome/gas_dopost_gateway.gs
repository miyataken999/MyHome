/**
 * MYHOME 公開フロント安全中継用 GAS doPost ゲートウェイ
 *
 * 【目的】
 * GitHub Pages 等の公開HTML（家族チャット / 汎用右下ポップアップJS）に
 * Supabase Key / AppSheet Access Key / Gemini API Key を一切直書きせず、
 * GAS の ScriptProperties に秘密鍵を閉じ込めて安全に中継します。
 *
 * 【セットアップ手順】
 * 1. Google Apps Script エディタに本コードを貼り付け
 * 2. 「プロジェクトの設定 ＞ スクリプト プロパティ」に以下を必要に応じて登録
 *    - SUPABASE_URL               (例: https://xxxx.supabase.co)
 *    - SUPABASE_KEY               (anon key または service_role key)
 *    - APPSHEET_APP_ID            (任意: AppSheet連携を使う場合)
 *    - APPSHEET_ACCESS_KEY        (任意: AppSheet連携を使う場合)
 *    - GEMINI_API_KEY             (任意: Gemini代理応答を使う場合)
 *    - ALLOWED_TABLES             (任意: カンマ区切りで許可テーブル制限。空なら英数字+アンダースコア許可)
 * 3. 「デプロイ ＞ 新しいデプロイ ＞ ウェブアプリ」
 *    - 実行ユーザー: 自分
 *    - アクセスできるユーザー: 全員（公開フロントから呼ぶ場合）
 * 4. 発行された /exec URL を家族チャットや myhome-popup.js の「GAS doPost URL」欄へ貼り付け
 */

function doGet(e) {
  return jsonOut_({
    ok: true,
    service: "MYHOME GAS doPost Gateway",
    message: "POST (Content-Type: text/plain) で action=ping|pull|push|appsheet|gemini を送信してください。"
  });
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    var body = JSON.parse(raw);
    var action = String(body.action || "ping").trim();

    var props = PropertiesService.getScriptProperties();
    var sbUrl = String(props.getProperty("SUPABASE_URL") || "").replace(/\/+$/, "");
    var sbKey = String(props.getProperty("SUPABASE_SERVICE_ROLE_KEY") || props.getProperty("SUPABASE_KEY") || "");
    var asAppId = String(props.getProperty("APPSHEET_APP_ID") || "");
    var asKey = String(props.getProperty("APPSHEET_ACCESS_KEY") || "");
    var geminiKey = String(props.getProperty("GEMINI_API_KEY") || "");
    var allowedRaw = String(props.getProperty("ALLOWED_TABLES") || "").trim();

    // 1. 疎通確認（秘密鍵の値は絶対に返さず有無フラグのみ返す）
    if (action === "ping") {
      return jsonOut_({
        ok: true,
        service: "MYHOME GAS doPost Gateway",
        hasSupabase: Boolean(sbUrl && sbKey),
        hasAppsheet: Boolean(asAppId && asKey),
        hasGemini: Boolean(geminiKey),
        timestamp: new Date().toISOString()
      });
    }

    // 2. Supabase テーブル操作 (pull / push)
    if (action === "pull" || action === "push") {
      if (!sbUrl || !sbKey) {
        return jsonOut_({ ok: false, error: "ScriptProperties に SUPABASE_URL / SUPABASE_KEY が未設定です。" });
      }
      var table = sanitizeTableName_(body.table || "gemi_extention", allowedRaw);
      var sbHeaders = {
        apikey: sbKey,
        Authorization: "Bearer " + sbKey,
        "Content-Type": "application/json",
        Prefer: "return=representation"
      };

      if (action === "pull") {
        var limit = Math.min(100, Math.max(1, Number(body.limit || 20)));
        var orderCol = sanitizeColumnName_(body.orderBy || "created_at");
        var pullUrl = sbUrl + "/rest/v1/" + encodeURIComponent(table) + "?select=*&order=" + encodeURIComponent(orderCol) + ".desc&limit=" + limit;
        var resPull = UrlFetchApp.fetch(pullUrl, {
          method: "get",
          headers: sbHeaders,
          muteHttpExceptions: true
        });
        var codePull = resPull.getResponseCode();
        var textPull = resPull.getContentText() || "[]";
        var parsedPull = safeJsonParse_(textPull, []);
        return jsonOut_({
          ok: codePull >= 200 && codePull < 300,
          status: codePull,
          table: table,
          data: Array.isArray(parsedPull) ? parsedPull : [],
          error: codePull >= 300 ? (parsedPull.message || textPull) : null
        });
      }

      if (action === "push") {
        var payloadRows = body.rows || (body.row ? [body.row] : []);
        if (!Array.isArray(payloadRows) || payloadRows.length === 0) {
          return jsonOut_({ ok: false, error: "push する row または rows が空です。" });
        }
        var pushUrl = sbUrl + "/rest/v1/" + encodeURIComponent(table);
        var resPush = UrlFetchApp.fetch(pushUrl, {
          method: "post",
          headers: sbHeaders,
          payload: JSON.stringify(payloadRows),
          muteHttpExceptions: true
        });
        var codePush = resPush.getResponseCode();
        var textPush = resPush.getContentText() || "[]";
        var parsedPush = safeJsonParse_(textPush, []);
        return jsonOut_({
          ok: codePush >= 200 && codePush < 300,
          status: codePush,
          table: table,
          data: Array.isArray(parsedPush) ? parsedPush : [parsedPush],
          error: codePush >= 300 ? (parsedPush.message || textPush) : null
        });
      }
    }

    // 3. AppSheet API v2 中継 (Find / Add / Edit)
    if (action === "appsheet" || action === "appsheet_find" || action === "appsheet_add" || action === "appsheet_edit") {
      if (!asAppId || !asKey) {
        return jsonOut_({ ok: false, error: "ScriptProperties に APPSHEET_APP_ID / APPSHEET_ACCESS_KEY が未設定です。" });
      }
      var asTable = String(body.table || "").trim();
      if (!asTable) {
        return jsonOut_({ ok: false, error: "AppSheet のテーブル名 (table) が未指定です。" });
      }
      var asAction = body.appsheetAction ||
        (action === "appsheet_add" ? "Add" : action === "appsheet_edit" ? "Edit" : "Find");
      var asUrl = "https://api.appsheet.com/api/v2/apps/" + encodeURIComponent(asAppId) + "/tables/" + encodeURIComponent(asTable) + "/Action";
      var asBody = {
        Action: asAction,
        Properties: body.properties || { Locale: "ja-JP", Timezone: "Tokyo Standard Time" },
        Rows: Array.isArray(body.rows) ? body.rows : []
      };
      var resAs = UrlFetchApp.fetch(asUrl, {
        method: "post",
        headers: {
          ApplicationAccessKey: asKey,
          "Content-Type": "application/json"
        },
        payload: JSON.stringify(asBody),
        muteHttpExceptions: true
      });
      var codeAs = resAs.getResponseCode();
      var textAs = resAs.getContentText() || "{}";
      return jsonOut_({
        ok: codeAs >= 200 && codeAs < 300,
        status: codeAs,
        table: asTable,
        data: safeJsonParse_(textAs, textAs)
      });
    }

    // 4. Gemini API 代理応答 (フロントに API Key を置きたくない場合)
    if (action === "gemini") {
      if (!geminiKey) {
        return jsonOut_({ ok: false, error: "ScriptProperties に GEMINI_API_KEY が未設定です。" });
      }
      var model = String(body.model || "gemini-3-flash-preview").replace(/[^a-zA-Z0-9._-]/g, "");
      var prompt = String(body.prompt || "").trim();
      var sysPrompt = String(body.systemPrompt || "あなたはMYHOMEの親切なAIアシスタントGemiです。");
      if (!prompt) {
        return jsonOut_({ ok: false, error: "prompt が空です。" });
      }
      var gUrl = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(geminiKey);
      var resG = UrlFetchApp.fetch(gUrl, {
        method: "post",
        contentType: "application/json",
        payload: JSON.stringify({
          system_instruction: { parts: [{ text: sysPrompt }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 1200 }
        }),
        muteHttpExceptions: true
      });
      var codeG = resG.getResponseCode();
      var parsedG = safeJsonParse_(resG.getContentText() || "{}", {});
      var replyText = "";
      try {
        replyText = parsedG.candidates[0].content.parts.map(function (p) { return p.text || ""; }).join("").trim();
      } catch (_) {}
      return jsonOut_({
        ok: codeG >= 200 && codeG < 300 && Boolean(replyText),
        status: codeG,
        reply: replyText,
        error: codeG >= 300 ? ((parsedG.error && parsedG.error.message) || "Gemini API error") : null
      });
    }

    return jsonOut_({ ok: false, error: "未対応の action です: " + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function sanitizeTableName_(name, allowedRaw) {
  var clean = String(name || "").replace(/[^a-zA-Z0-9_]/g, "");
  if (!clean) throw new Error("不正なテーブル名です。");
  if (allowedRaw) {
    var list = allowedRaw.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    if (list.length > 0 && list.indexOf(clean) === -1) {
      throw new Error("許可されていないテーブルです: " + clean);
    }
  }
  return clean;
}

function sanitizeColumnName_(name) {
  var clean = String(name || "created_at").replace(/[^a-zA-Z0-9_]/g, "");
  return clean || "created_at";
}

function safeJsonParse_(str, fallback) {
  try {
    return JSON.parse(str);
  } catch (_) {
    return fallback;
  }
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
