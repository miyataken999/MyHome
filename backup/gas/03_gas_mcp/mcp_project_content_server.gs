/**
 * MYHOME 統合 MCP サーバー用 GAS (doGet / doPost)
 *
 * 【仕組み】
 * 拡張機能 (v4.5.2+) の「📤 GAS(.gs)へ書出」ボタン（または /mcp書出）で自動生成された
 * `ext_mcp_registry.gs`（ExtensionのMCP定義・JS関数一覧 ＋ project.content解析結果）を読み込み、
 * 1つの統合 MCP JSON として返します。
 *
 * 【使い方】
 * 1. このファイルを母艦 GAS プロジェクトに貼り付け（例: mcp_unified_server.gs）
 * 2. 拡張機能から「📤 GAS(.gs)へ書出」を実行して `ext_mcp_registry.gs` を保存
 * 3. 「デプロイ ＞ ウェブアプリ」で公開
 *    - `GET <execURL>`            : カタログ JSON を返す
 *    - `GET <execURL>?format=rpc` : MCP JSON-RPC 2.0 (tools/list) 形式で返す
 *    - `GET <execURL>?include_plugins=1` : 拡張機能内の全JSプラグイン関数一覧も含める
 *    - `POST <execURL>`           : JSON-RPC 2.0 (`initialize`, `tools/list`, `tools/call`) を処理
 */

function doGet(e) {
  var params = (e && e.parameter) || {};
  var format = String(params.format || "catalog").toLowerCase();
  var targetFilter = String(params.target || "").toLowerCase();
  var includePlugins = String(params.include_plugins || "") === "1";

  var catalog = [];
  if (typeof getUnifiedMcpCatalog_ === "function") {
    catalog = getUnifiedMcpCatalog_();
  } else if (typeof getExtensionMcpTools_ === "function") {
    catalog = getExtensionMcpTools_();
  }

  if (targetFilter) {
    catalog = catalog.filter(function (t) {
      return String(t.target || "gas").toLowerCase() === targetFilter;
    });
  }

  if (format === "rpc") {
    return mcpJsonOut_({
      jsonrpc: "2.0",
      id: 1,
      result: { tools: catalog }
    });
  }

  var out = {
    ok: true,
    serverInfo: {
      name: "myhome-unified-mcp",
      version: "4.5.2",
      protocolVersion: "2024-11-05"
    },
    toolCount: catalog.length,
    tools: catalog
  };

  if (includePlugins && typeof getExtensionPluginFunctions_ === "function") {
    out.extensionPluginFunctions = getExtensionPluginFunctions_();
  }

  return mcpJsonOut_(out);
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    var req = JSON.parse(raw);
    var id = req.id !== undefined ? req.id : null;
    var method = String(req.method || "");
    var params = req.params || {};

    if (method === "initialize") {
      return mcpJsonOut_({
        jsonrpc: "2.0",
        id: id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "myhome-unified-mcp", version: "4.5.2" }
        }
      });
    }

    if (method === "tools/list") {
      var list = (typeof getUnifiedMcpCatalog_ === "function") ? getUnifiedMcpCatalog_() : [];
      return mcpJsonOut_({
        jsonrpc: "2.0",
        id: id,
        result: { tools: list }
      });
    }

    if (method === "tools/call") {
      var fnName = String(params.name || "").trim();
      var args = params.arguments || {};
      if (!fnName) {
        return mcpJsonOut_({
          jsonrpc: "2.0",
          id: id,
          error: { code: -32602, message: "tool name is required" }
        });
      }
      // GAS 側のグローバル関数として存在すれば直接実行
      var g = globalThis || this;
      if (typeof g[fnName] === "function" && !fnName.endsWith("_")) {
        var result = g[fnName](args);
        return mcpJsonOut_({
          jsonrpc: "2.0",
          id: id,
          result: {
            content: [{ type: "text", text: JSON.stringify(result) }],
            structuredContent: result,
            isError: false
          }
        });
      }
      return mcpJsonOut_({
        jsonrpc: "2.0",
        id: id,
        result: {
          content: [{ type: "text", text: "Extension側ツールまたは未登録関数です: " + fnName }],
          isError: true
        }
      });
    }

    return mcpJsonOut_({
      jsonrpc: "2.0",
      id: id,
      error: { code: -32601, message: "Method not found: " + method }
    });
  } catch (err) {
    return mcpJsonOut_({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32603, message: err && err.message ? err.message : String(err) }
    });
  }
}

function mcpJsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj, null, 2))
    .setMimeType(ContentService.MimeType.JSON);
}
