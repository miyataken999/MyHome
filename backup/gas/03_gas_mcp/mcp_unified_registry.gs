/**
 * MYHOME 統合 MCP レジストリ & ゲートウェイ (GSS「mcp_tools」シート連動)
 *
 * 【使い方】
 * 1. Google スプレッドシートを開き、「拡張機能 ＞ Apps Script」へこのコードを貼り付け
 * 2. 初回のみ `setupMcpToolsSheet` を実行（または mcp_tools_registry.csv をインポート）
 * 3. 「デプロイ ＞ 新しいデプロイ ＞ ウェブアプリ」で公開
 *    - doGet(e)  : Extension + GAS の統合 MCP tools/list JSON を返す
 *    - doPost(e) : MCP JSON-RPC 2.0 (initialize / tools/list / tools/call) を処理する
 */

const MCP_SHEET_NAME = "mcp_tools";
const MCP_PROTOCOL_VERSION = "2024-11-05";

/**
 * doGet: 登録済みの Extension + GAS ツール一覧をまとめて MCP JSON で返す
 * - ?format=rpc    -> JSON-RPC 2.0 (tools/list) 形式
 * - ?target=gas    -> target で絞り込み (extension / gas)
 * - 引数なし       -> 標準カタログ JSON ({ serverInfo, tools })
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const targetFilter = String(params.target || "").trim().toLowerCase();
    const format = String(params.format || "catalog").trim().toLowerCase();

    const tools = loadMcpToolsFromSheet_(targetFilter);

    if (format === "rpc") {
      return jsonOut_({
        jsonrpc: "2.0",
        id: 1,
        result: { tools: tools }
      });
    }

    return jsonOut_({
      serverInfo: {
        name: "myhome-unified-mcp",
        version: "1.0.0",
        protocolVersion: MCP_PROTOCOL_VERSION
      },
      count: tools.length,
      tools: tools
    });
  } catch (err) {
    return jsonOut_({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  }
}

/**
 * doPost: MCP JSON-RPC 2.0 受け口 (initialize / tools/list / tools/call)
 */
function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    const body = JSON.parse(raw);
    const id = body.id !== undefined ? body.id : null;
    const method = String(body.method || "");
    const params = body.params || {};

    if (method === "initialize") {
      return jsonOut_({
        jsonrpc: "2.0",
        id: id,
        result: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: { tools: {} },
          serverInfo: { name: "myhome-unified-mcp", version: "1.0.0" }
        }
      });
    }

    if (method === "notifications/initialized") {
      return jsonOut_({});
    }

    if (method === "tools/list") {
      const targetFilter = String(params.target || "").trim().toLowerCase();
      const tools = loadMcpToolsFromSheet_(targetFilter);
      return jsonOut_({
        jsonrpc: "2.0",
        id: id,
        result: { tools: tools }
      });
    }

    if (method === "tools/call") {
      const toolName = String(params.name || "").trim();
      const args = params.arguments || {};
      const callResult = dispatchMcpToolCall_(toolName, args);
      return jsonOut_({
        jsonrpc: "2.0",
        id: id,
        result: {
          content: [{ type: "text", text: JSON.stringify(callResult, null, 2) }],
          isError: Boolean(callResult && callResult.ok === false)
        }
      });
    }

    return jsonOut_({
      jsonrpc: "2.0",
      id: id,
      error: { code: -32601, message: "Method not found: " + method }
    });
  } catch (err) {
    return jsonOut_({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32603, message: err && err.message ? err.message : String(err) }
    });
  }
}

/**
 * GSS「mcp_tools」シートから有効なツール定義を読み込む
 */
function loadMcpToolsFromSheet_(targetFilter) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(MCP_SHEET_NAME);
  if (!sheet) {
    throw new Error("シート '" + MCP_SHEET_NAME + "' が見つかりません。setupMcpToolsSheet() を実行するか CSV をインポートしてください。");
  }

  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];

  const headers = values[0].map(function (h) { return String(h).trim(); });
  const tools = [];

  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c];
    }

    var enabled = obj.enabled === true || String(obj.enabled).toUpperCase() === "TRUE";
    var name = String(obj.name || "").trim();
    if (!enabled || !name) continue;

    var target = String(obj.target || "gas").trim().toLowerCase();
    if (targetFilter && target !== targetFilter) continue;

    var schema = { type: "object", properties: {} };
    try {
      if (obj.input_schema_json) {
        schema = JSON.parse(String(obj.input_schema_json));
      }
    } catch (_) {}

    var desc = String(obj.description || "").trim();
    tools.push({
      name: name,
      description: "[" + target + "] " + desc,
      inputSchema: schema
    });
  }

  return tools;
}

/**
 * tools/call の実処理ディスパッチャ
 * - target=gas のツールはこのGAS上で実行
 * - target=extension のツールはブラウザ側で実行する案内を返す
 */
function dispatchMcpToolCall_(toolName, args) {
  if (toolName === "postReplyToYouTubeLive") {
    if (typeof postReplyToYouTubeLive === "function") {
      return postReplyToYouTubeLive(args.videoId, args.text);
    }
    return { ok: false, error: "postReplyToYouTubeLive 関数がこのGASプロジェクトに未定義です。" };
  }

  if (toolName === "startPytchatMonitorViaGas") {
    if (typeof startPytchatMonitorViaGas === "function") {
      return startPytchatMonitorViaGas(args.videoId);
    }
    return { ok: false, error: "startPytchatMonitorViaGas 関数がこのGASプロジェクトに未定義です。" };
  }

  return {
    ok: false,
    delegatedTo: "extension_or_external",
    toolName: toolName,
    arguments: args,
    message: "このツールはブラウザ拡張機能側（または別GAS関数）で実行してください。"
  };
}

/**
 * 初回セットアップ用: スプレッドシートに「mcp_tools」シートが無ければヘッダーを作成する
 * （詳細行は mcp_tools_registry.csv を「ファイル ＞ インポート」で流し込むと一括登録できます）
 */
function setupMcpToolsSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(MCP_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(MCP_SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["enabled", "target", "category", "name", "description", "input_schema_json"]);
    sheet.setFrozenRows(1);
  }
  return "mcp_tools シートの準備が完了しました！";
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj, null, 2))
    .setMimeType(ContentService.MimeType.JSON);
}
