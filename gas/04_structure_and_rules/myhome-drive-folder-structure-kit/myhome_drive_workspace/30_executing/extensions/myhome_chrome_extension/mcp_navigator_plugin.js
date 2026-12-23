// v4.4.3: 拡張機能 MCP (Model Context Protocol) ツール定義 ＆ GenAI 画面フォーカス色付けナビゲーター
(function () {
  "use strict";

  const MCP_PROTOCOL_VERSION = "2024-11-05";
  const SERVER_INFO = {
    name: "myhome-chrome-extension",
    version: "4.4.4",
    title: "MYHOME コンソール MCP サーバー",
    protocolVersion: MCP_PROTOCOL_VERSION
  };

  // ナビゲート＆MCP操作可能な拡張機能内ターゲットカタログ
  const UI_TARGETS = [
    { id: "addCurrentTabSiteBtn", tab: "chat", expand: "extras", label: "➕ 今のタブを登録", category: "site", desc: "現在開いているブラウザタブを site_links に即登録" },
    { id: "addAllTabsSiteBtn", tab: "chat", expand: "extras", label: "📑 全タブ登録＆コピー", category: "site", desc: "開いている全タブを一括登録＆コピー" },
    { id: "chatFetchTabContentBtn", tab: "chat", expand: "extras", label: "📄 タブ内容取得", category: "page", desc: "現在のタブの本文・入力欄を取得してチャット入力欄へセット" },
    { id: "chatFetchTabHtmlBtn", tab: "chat", expand: "extras", label: "🌐 HTMLそのまま取得", category: "page", desc: "現在のタブの生HTMLを取得" },
    { id: "chatPickSelectionToChatBtn", tab: "chat", expand: "extras", label: "✂️ 選択部分→チャット", category: "page", desc: "Web画面の選択テキスト・要素をチャット欄へ送る" },
    { id: "chatScanFieldsForGemiBtn", tab: "chat", expand: "extras", label: "🔍 入力欄→Gemi", category: "rpa", desc: "Web画面の入力欄・ボタンをスキャンしてGemiに渡す" },
    { id: "quickCaptureAnalyzeBtn", tab: "chat", expand: "extras", label: "📸 画面撮る", category: "media", desc: "現在のタブをスクショしてチャットへ添付" },
    { id: "chatQuickRunRpaBtn", tab: "chat", expand: "extras", label: "🎬 RPA実行", category: "rpa", desc: "保存済みRPAレシピやMermaid図から自動操作を実行" },
    { id: "chatSaveTabDriveBtn", tab: "chat", expand: "extras", label: "☁️ タブDrive保存", category: "drive", desc: "現在のタブ全文をMarkdownでGoogleドライブへ保存" },
    { id: "sendToNotebookChatBtn", tab: "chat", expand: "extras", label: "📒 Notebookへ入力", category: "bridge", desc: "NotebookLM / Gemini Notebook のチャット欄へ安全入力" },
    { id: "sendLastReplyToPageBtn", tab: "chat", expand: "extras", label: "✍️ 今の画面/Canvasへ入力", category: "bridge", desc: "直前の返信または入力文を今のタブへ安全入力" },
    { id: "sendChatToGchatBtn", tab: "chat", expand: "extras", label: "💬 GChatへ送信", category: "gchat", desc: "Google Chat 経由Gemiへ直接送信" },
    { id: "askMainGemiViaGchatBtn", tab: "chat", expand: "extras", label: "📨 本体Gemiへ相談", category: "gchat", desc: "今のタブ状況を3行にまとめて本体Gemiへ相談" },
    { id: "gchatAutoSendToggle", tab: "chat", expand: "extras", label: "💬 GChat自動送信トグル", category: "gchat", desc: "チャット送信時に裏でGoogle Chatへ自動ミラーリング" },
    { id: "toggleAutoNotebookBtn", tab: "chat", expand: null, label: "📒 NB自動入力トグル", category: "bridge", desc: "chat_history等の新着を自動でNotebookチャット欄へ入力" },
    { id: "autoNotebookSubmitToggle", tab: "chat", expand: null, label: "🚀 NB自動送信トグル", category: "bridge", desc: "NB自動入力時に送信ボタンまで自動で押す(YouTube Live連携用)" },
    { id: "toggleYtReplyBtn", tab: "chat", expand: null, label: "📺 YT返信トグル", category: "bridge", desc: "YouTubeコメントにだけEQガード＋GenAI返信を生成" },
    { id: "toggleAutoCanvasBtn", tab: "chat", expand: null, label: "🎨 Canvas自動トグル", category: "bridge", desc: "chat_history等の新着を https://gemini.google.com/app のCanvasへ自動登録" },
    { id: "sendToGeminiCanvasBtn", tab: "chat", expand: "extras", label: "🎨 Gemini Canvasへ登録", category: "bridge", desc: "https://gemini.google.com/app を開いてCanvasへ自動入力・登録" },
    { id: "sendToGoogleVidsBtn", tab: "chat", expand: "extras", label: "🎬 Vidsへ作成", category: "bridge", desc: "https://docs.google.com/videos (Google Vids) を開いて台本・プロンプトを自動入力" },
    { id: "ytReplyAutoPostToggle", tab: "chat", expand: null, label: "🚀 YT自動投稿トグル", category: "bridge", desc: "EQ通過後にGAS経由でYouTubeチャットへ自動投稿" },
    { id: "sendToGithubIssueBtn", tab: "chat", expand: "extras", label: "🐙 Issue作成", category: "github", desc: "GitHub Issue 作成モーダルを開く" },
    { id: "chatOpenGasUpBtn", tab: "chat", expand: "extras", label: "🚀 gasup", category: "gas", desc: "EQゲート検証付きでGAS/HTMLを保存" },
    { id: "fetchSbWatchNowBtn", tab: "chat", expand: null, label: "📥 SB受信", category: "supabase", desc: "Supabaseテーブルから新着を取得" },
    { id: "openTabSwitcherBtn", tab: "chat", expand: null, label: "🗂 タブ切替", category: "site", desc: "開いているタブと登録済みリンク一覧を開く" },
    { id: "openMediaBoxBtn", tab: "chat", expand: null, label: "📸 画面/カメラ", category: "media", desc: "画面キャプチャ・WebRTCカメラドロワーを開く" },
    { id: "openMailBoxBtn", tab: "chat", expand: null, label: "📧 メール", category: "mail", desc: "Gmail検索・取得ドロワーを開く" },
    { id: "openCsvBoxBtn", tab: "chat", expand: null, label: "📄 CSV読込", category: "sql", desc: "CSV/DuckDB読込ドロワーを開く" },
    { id: "openMemoryBoxBtn", tab: "chat", expand: null, label: "📌 記憶管理", category: "memory", desc: "確定記憶（Saved Info）管理ドロワーを開く" },
    { id: "qbOpenAddBtn", tab: "chat", expand: null, label: "＋ よく使うボタン追加", category: "ui", desc: "よく使うボタン管理パネルを開いて新規ボタンを追加" },
    { id: "chatInput", tab: "chat", expand: null, label: "💬 チャット入力欄", category: "chat", desc: "Gemiへの相談・SQL入力欄" },
    { id: "chatSendBtn", tab: "chat", expand: null, label: "送信ボタン", category: "chat", desc: "チャットメッセージを送信" },
    { id: "micBtn", tab: "chat", expand: null, label: "🎤 音声入力", category: "chat", desc: "Chrome音声入力を開始" },
    { id: "capturePageBtn", tab: null, expand: null, label: "📄 取込（ヘッダー）", category: "page", desc: "現在のページテキストとフォーム項目を取込" },
    { id: "dualPaneBtn", tab: null, expand: null, label: "🪟 2ペイン", category: "ui", desc: "左右2ペイン分割表示に切替" },
    { id: "mcpExportJsonBtn", tab: "config", expand: null, label: "📋 MCP JSONコピー", category: "mcp", desc: "Web版・外部連携用のMCP tools/list JSONをコピー" },
    { id: "mcpExportToGasBtn", tab: "config", expand: null, label: "📤 GAS(.gs)へ書出", category: "mcp", desc: "拡張機能の関数一覧とGAS project.contentを統合してext_mcp_registry.gsへ書出" }
  ];

  const TAB_LABELS = {
    chat: "💬 チャット",
    myhome2d: "🏠 2Dお家",
    jobs: "💼 仕事",
    appsheet: "📱 AppSheet",
    image: "🖼️ 画像",
    preview: "📺 プレビュー",
    sites: "🌐 サイト",
    flow: "🧭 フロー",
    bpms: "🗺️ BPMS",
    story: "💕 ストーリー",
    sql: "⚡ SQL",
    rpa: "🎬 RPA",
    hub: "🧩 母艦",
    localide: "📁 IDE",
    console: "🖥️ コンソール",
    history: "📜 履歴",
    config: "⚙️ 設定"
  };

  // ==================== 標準 MCP ツール定義 (JSON Schema) ====================
  const MCP_TOOLS = [
    {
      name: "ui_navigate_focus",
      description: "拡張機能の画面を指定タブへ切り替え、該当ボタンや入力欄を色付きパルス枠でフォーカス（強調表示）し、ガイド吹き出しでユーザーと共同作業ナビゲートする。",
      inputSchema: {
        type: "object",
        properties: {
          target_id: {
            type: "string",
            description: "強調表示する要素IDまたはキーワード（例: addCurrentTabSiteBtn, chatFetchTabContentBtn, quickCaptureAnalyzeBtn, chatQuickRunRpaBtn, qbOpenAddBtn, openMailBoxBtn, openCsvBoxBtn, mcpExportJsonBtn）"
          },
          tab: {
            type: "string",
            description: "切り替え先のタブ名（省略可: chat, appsheet, sites, sql, rpa, bpms, jobs, hub, localide, config 等）"
          },
          color: {
            type: "string",
            enum: ["amber", "teal", "pink", "blue"],
            description: "フォーカスの色（amber=オレンジ注意, teal=エメラルド推奨, pink=Gemiおすすめ, blue=情報）"
          },
          guide_message: {
            type: "string",
            description: "吹き出しに表示する短い操作ガイド（例: 'まずここを押して今のタブを登録しよう！'）"
          },
          step_label: {
            type: "string",
            description: "ステップ表示（例: 'Step 1/3'）"
          }
        },
        required: ["guide_message"]
      }
    },
    {
      name: "ui_clear_highlight",
      description: "現在表示中の画面フォーカス枠とナビゲートガイド吹き出しをすべて解除する。",
      inputSchema: {
        type: "object",
        properties: {}
      }
    },
    {
      name: "ui_list_targets",
      description: "拡張機能内でナビゲート・実行できるタブやボタンのカタログ一覧を取得する。",
      inputSchema: {
        type: "object",
        properties: {
          category: {
            type: "string",
            description: "絞り込みカテゴリ（任意: site, page, rpa, gchat, sql, appsheet, mcp, ui 等）"
          }
        }
      }
    },
    {
      name: "ui_execute_action",
      description: "拡張機能内の指定ボタンまたはタブ切り替えを代理クリックして実行する。",
      inputSchema: {
        type: "object",
        properties: {
          target_id: {
            type: "string",
            description: "実行したいボタンID（例: addCurrentTabSiteBtn, chatFetchTabContentBtn, fetchSbWatchNowBtn, openTabSwitcherBtn）"
          },
          tab: {
            type: "string",
            description: "切り替えるタブ名（任意）"
          }
        }
      }
    },
    {
      name: "gchat_share_progress",
      description: "いま拡張機能で進めている共同作業のステップ・操作画面・メモを Google Chat 経由で本体 Gemi へ共有する。",
      inputSchema: {
        type: "object",
        properties: {
          summary: {
            type: "string",
            description: "共有する作業内容・状況の要約"
          },
          current_step: {
            type: "string",
            description: "現在のステップや操作対象（任意）"
          }
        },
        required: ["summary"]
      }
    },
    {
      name: "quick_button_add",
      description: "チャット画面上部の「⭐ よく使うボタン」バーに新しいクイックボタン（既存機能・定型文・URL）を追加する。",
      inputSchema: {
        type: "object",
        properties: {
          label: { type: "string", description: "ボタン表示名（例: 📌 案件評価）" },
          type: { type: "string", enum: ["action", "prompt", "url"], description: "ボタン種別" },
          target_id: { type: "string", description: "type=action 時の対象ボタンID" },
          value: { type: "string", description: "type=prompt の定型文 または type=url のURL" },
          auto_send: { type: "boolean", description: "type=prompt 時にクリックで即送信するか" }
        },
        required: ["label", "type"]
      }
    },
    {
      name: "duckdb_query_local",
      description: "拡張機能内のローカル DuckDB / CSV テーブルに参照系 SQL（SELECT / SHOW TABLES / DESCRIBE）を実行して結果を取得する。",
      inputSchema: {
        type: "object",
        properties: {
          sql: { type: "string", description: "実行する読み取り専用 SQL" }
        },
        required: ["sql"]
      }
    },
    {
      name: "tab_get_current",
      description: "現在ブラウザでアクティブなタブのタイトル・URLを取得する。",
      inputSchema: {
        type: "object",
        properties: {}
      }
    },
    {
      name: "gas_run_function",
      description: "GAS API (scripts.run) 経由で母艦または指定GASプロジェクトの関数を直接実行する（例: startPytchatMonitorViaGas, runPythonOnColabMcp 等）。",
      inputSchema: {
        type: "object",
        properties: {
          function_name: {
            type: "string",
            description: "実行する GAS 関数名（例: startPytchatMonitorViaGas）"
          },
          parameters: {
            type: "array",
            items: { type: "string" },
            description: "GAS 関数に渡す引数の配列（任意。例: [\"NVXaCh7XPe8\"]）"
          },
          script_id: {
            type: "string",
            description: "対象の GAS Script ID（省略時は設定タブの GAS Script ID を自動使用）"
          },
          dev_mode: {
            type: "boolean",
            description: "HEAD デプロイ(devMode)で実行するか（省略時は true）"
          }
        },
        required: ["function_name"]
      }
    },
    {
      name: "capture_and_save_drive",
      description: "現在のアクティブタブの画面キャプチャを撮影し、Google Driveへ自動でPNG保存する。",
      inputSchema: {
        type: "object",
        properties: {
          prefix: { type: "string", description: "ファイル名のプレフィックス (例: myhome_snap)" },
          folder_id: { type: "string", description: "保存先DriveフォルダID（省略時は設定中のフォルダ）" }
        }
      }
    },
    {
      name: "rpa_auto_loop_until_ok",
      description: "指示または現在のRPAフローを実行し、毎回画面キャプチャをGoogle Driveへ自動保存して、SupabaseにWorkflowのOK判定が返るまで自動でループ再試行する。",
      inputSchema: {
        type: "object",
        properties: {
          instruction: { type: "string", description: "実行するコマンド・キー列・指示文（省略時は現在のRPAフロー）" },
          max_tries: { type: "number", description: "最大試行回数（デフォルト5、上限10）" }
        }
      }
    },
    {
      name: "vids_register_prompt",
      description: "Google Vids (https://docs.google.com/videos) を自動で開き（既存タブがあれば移動）、動画作成プロンプト・台本を自動入力する。",
      inputSchema: {
        type: "object",
        properties: {
          prompt: { type: "string", description: "Google Vids に入力したい台本・演出指示" },
          auto_submit: { type: "boolean", description: "入力後に作成/次へボタンも押すか（既定: false）" }
        },
        required: ["prompt"]
      }
    },
    {
      name: "gemini_canvas_register",
      description: "https://gemini.google.com/app を自動で開き（既存タブがあれば移動）、CanvasモードをONにして指定プロンプト・内容を自動登録（入力＆送信）する。",
      inputSchema: {
        type: "object",
        properties: {
          prompt: { type: "string", description: "Canvasに登録・作成させたい内容や指示" },
          auto_submit: { type: "boolean", description: "入力後に送信ボタンまで自動で押すか（既定: true）" }
        },
        required: ["prompt"]
      }
    },
    {
      name: "yt_live_start_pytchat",
      description: "YouTube Live の動画IDまたはURLを指定し、GAS (startPytchatMonitorViaGas) → Colab MCP 経由で pytchat コメント監視（Supabase chat_history 同期）をバックグラウンド起動する。",
      inputSchema: {
        type: "object",
        properties: {
          video_id: {
            type: "string",
            description: "YouTube Live の動画ID または YouTube URL（例: NVXaCh7XPe8 または https://www.youtube.com/watch?v=...）"
          },
          function_name: {
            type: "string",
            description: "呼び出す GAS 関数名（省略時は startPytchatMonitorViaGas）"
          },
          script_id: {
            type: "string",
            description: "対象の GAS Script ID（省略時は設定タブの GAS Script ID を自動使用）"
          }
        },
        required: ["video_id"]
      }
    },
    {
      name: "mcp_export_to_gas",
      description: "拡張機能のMCPツール定義・JSプラグイン関数一覧と、母艦GASのproject.content(@mcp付き関数等)を統合し、ext_mcp_registry.gs としてGASプロジェクトへ自動書き出しする。",
      inputSchema: {
        type: "object",
        properties: {
          script_id: {
            type: "string",
            description: "書き出し先の GAS Script ID（省略時は設定タブの GAS Script ID を使用）"
          }
        }
      }
    }
  ];

  let activeFocusEl = null;
  let activeFocusClass = "";
  let currentNavState = null;

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clearHighlight() {
    if (activeFocusEl && activeFocusClass) {
      activeFocusEl.classList.remove("myhome-nav-focus", activeFocusClass);
    }
    document.querySelectorAll(".myhome-nav-focus").forEach((el) => {
      el.classList.remove(
        "myhome-nav-focus",
        "myhome-nav-amber",
        "myhome-nav-teal",
        "myhome-nav-pink",
        "myhome-nav-blue"
      );
    });
    activeFocusEl = null;
    activeFocusClass = "";
    currentNavState = null;

    const banner = document.getElementById("myhomeNavGuideBanner");
    if (banner) banner.style.display = "none";

    const clearChip = document.getElementById("navClearHighlightBtn");
    if (clearChip) clearChip.style.display = "none";
  }

  function switchExtensionTab(tabName) {
    if (!tabName) return false;
    if (typeof window.switchTab === "function") {
      window.switchTab(tabName);
      return true;
    }
    const btn = document.querySelector(`.tab-btn[data-tab="${tabName}"]`);
    if (btn) {
      btn.click();
      return true;
    }
    return false;
  }

  function resolveTargetElement(targetId, tabName) {
    if (targetId) {
      const byId = document.getElementById(targetId);
      if (byId) return byId;

      const meta = UI_TARGETS.find(
        (t) =>
          t.id.toLowerCase() === String(targetId).toLowerCase() ||
          t.label.includes(targetId) ||
          t.desc.includes(targetId)
      );
      if (meta) {
        const el = document.getElementById(meta.id);
        if (el) return el;
      }

      // ボタンテキスト部分一致フォールバック
      const needle = String(targetId).trim().toLowerCase();
      const allBtns = Array.from(document.querySelectorAll("button, .tab-btn, input, select, textarea"));
      const matched = allBtns.find((el) => {
        const txt = (el.textContent || el.getAttribute("title") || el.getAttribute("placeholder") || "").toLowerCase();
        return txt.includes(needle);
      });
      if (matched) return matched;
    }

    if (tabName) {
      const tabBtn = document.querySelector(`.tab-btn[data-tab="${tabName}"]`);
      if (tabBtn) return tabBtn;
    }
    return null;
  }

  function ensureParentExpanded(el) {
    if (!el) return;
    const extras = document.getElementById("chatExtrasCollapsible");
    if (extras && extras.contains(el) && !extras.classList.contains("open")) {
      document.getElementById("toggleChatExtrasBtn")?.click();
    }
    const qbPanel = document.getElementById("qbManagePanel");
    if (qbPanel && qbPanel.contains(el) && qbPanel.style.display === "none") {
      document.getElementById("qbToggleManageBtn")?.click();
    }
  }

  function showNavGuideBanner(opts) {
    let banner = document.getElementById("myhomeNavGuideBanner");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "myhomeNavGuideBanner";
      banner.className = "myhome-nav-guide-banner";
      document.body.appendChild(banner);
    }

    const color = opts.color || "pink";
    const stepText = opts.step_label ? `<span class="myhome-nav-step-badge">${escapeHtml(opts.step_label)}</span>` : "";
    const targetLabel = opts.targetLabel || opts.target_id || (opts.tab ? (TAB_LABELS[opts.tab] || opts.tab) : "画面ガイド");
    const msg = opts.guide_message || "ここを確認・操作してね！";

    banner.className = `myhome-nav-guide-banner myhome-nav-banner-${color}`;
    banner.innerHTML = `
      <div class="myhome-nav-guide-head">
        <div style="display:flex; align-items:center; gap:5px; min-width:0;">
          <span>🧭</span>
          ${stepText}
          <strong style="font-size:11px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(targetLabel)}</strong>
        </div>
        <div style="display:flex; gap:4px; flex-shrink:0;">
          <button id="navBannerShareGchatBtn" type="button" class="btn btn-teal btn-xs" title="このナビ状況をGoogle Chat経由でGemiへ共有">💬 GChat共有</button>
          <button id="navBannerDoneBtn" type="button" class="btn btn-primary btn-xs">✅ 押した/次へ</button>
          <button id="navBannerCloseBtn" type="button" class="btn btn-sub btn-xs">✕</button>
        </div>
      </div>
      <div class="myhome-nav-guide-msg">${escapeHtml(msg)}</div>
    `;
    banner.style.display = "block";

    const clearChip = document.getElementById("navClearHighlightBtn");
    if (clearChip) clearChip.style.display = "inline-flex";

    document.getElementById("navBannerCloseBtn")?.addEventListener("click", () => clearHighlight());

    document.getElementById("navBannerShareGchatBtn")?.addEventListener("click", async () => {
      try {
        await shareProgressToGchat({
          summary: `🧭 画面ナビゲート共同作業中: 【${targetLabel}】\nガイド: ${msg}`,
          current_step: opts.step_label || targetLabel
        });
        if (typeof window.appendChatBubble === "function") {
          window.appendChatBubble("system", `💬 ナビ状況「${targetLabel}」を Google Chat 経由で Gemi へ共有したよ！`);
        }
      } catch (err) {
        if (typeof window.appendChatBubble === "function") {
          window.appendChatBubble("system", `⚠️ GChat共有スキップ: ${err.message}`);
        }
      }
    });

    document.getElementById("navBannerDoneBtn")?.addEventListener("click", () => {
      const doneTarget = targetLabel;
      clearHighlight();
      if (window.myhomeGchatBridge && typeof window.myhomeGchatBridge.autoMirrorUserChat === "function") {
        window.myhomeGchatBridge.autoMirrorUserChat(`✅ ナビ手順完了: ${doneTarget}`, "画面ナビ").catch(() => {});
      }
      const chatInput = document.getElementById("chatInput");
      if (chatInput) {
        chatInput.value = `「${doneTarget}」を操作したよ！次のステップを案内して。`;
        chatInput.focus();
      }
    });
  }

  function navigateAndHighlight(args = {}) {
    clearHighlight();
    const color = ["amber", "teal", "pink", "blue"].includes(args.color) ? args.color : "pink";

    const catalogItem = args.target_id
      ? UI_TARGETS.find((t) => t.id === args.target_id || t.label.includes(args.target_id))
      : null;

    const targetTab = args.tab || (catalogItem && catalogItem.tab) || null;
    if (targetTab) {
      switchExtensionTab(targetTab);
    }

    let el = resolveTargetElement(args.target_id, targetTab);
    if (el) {
      ensureParentExpanded(el);
      activeFocusEl = el;
      activeFocusClass = `myhome-nav-${color}`;
      el.classList.add("myhome-nav-focus", activeFocusClass);
      try {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      } catch (_) {}

      // 一度だけ対象要素クリックを検知して自動完了＋GChat通知
      const onTargetClick = () => {
        el.removeEventListener("click", onTargetClick);
        setTimeout(() => {
          if (activeFocusEl === el) {
            if (window.myhomeGchatBridge && typeof window.myhomeGchatBridge.autoMirrorUserChat === "function") {
              const label = (catalogItem && catalogItem.label) || args.target_id || "ボタン";
              window.myhomeGchatBridge.autoMirrorUserChat(`🖱️ 操作完了: ${label}`, "画面ナビ").catch(() => {});
            }
          }
        }, 120);
      };
      el.addEventListener("click", onTargetClick, { once: true });
    }

    const targetLabel = (catalogItem && catalogItem.label) || (el && (el.textContent || "").trim().slice(0, 28)) || args.target_id || TAB_LABELS[targetTab] || "案内";
    currentNavState = {
      target_id: el ? (el.id || args.target_id || "") : (args.target_id || ""),
      tab: targetTab,
      color,
      targetLabel,
      guide_message: args.guide_message || ""
    };

    showNavGuideBanner({
      ...args,
      color,
      targetLabel
    });

    return {
      ok: true,
      focused: Boolean(el),
      target_id: currentNavState.target_id,
      tab: targetTab,
      color,
      targetLabel
    };
  }

  async function shareProgressToGchat(args = {}) {
    if (!window.myhomeGchatBridge || typeof window.myhomeGchatBridge.sendMessageToGoogleChat !== "function") {
      throw new Error("Google Chat 連携プラグインが未初期化です");
    }
    const navPart = currentNavState ? `\n📍 現在のフォーカス: ${currentNavState.targetLabel} (${currentNavState.tab || "header"})` : "";
    const stepPart = args.current_step ? `\n🔖 ステップ: ${args.current_step}` : "";
    const payload = `🧭 [拡張ナビ 共同作業共有]${stepPart}${navPart}\n${String(args.summary || "").trim()}`;
    return await window.myhomeGchatBridge.sendMessageToGoogleChat(payload);
  }

  // ==================== MCP ツール実体ディスパッチャ ====================
  async function callMcpTool(name, args = {}) {
    if (name === "ui_navigate_focus") {
      const res = navigateAndHighlight(args);
      return { content: [{ type: "text", text: JSON.stringify(res) }], structuredContent: res, isError: false };
    }
    if (name === "ui_clear_highlight") {
      clearHighlight();
      return { content: [{ type: "text", text: JSON.stringify({ ok: true, cleared: true }) }], isError: false };
    }
    if (name === "ui_list_targets") {
      const cat = String(args.category || "").trim().toLowerCase();
      const list = cat ? UI_TARGETS.filter((t) => t.category === cat) : UI_TARGETS;
      return {
        content: [{ type: "text", text: JSON.stringify({ count: list.length, tabs: Object.keys(TAB_LABELS), targets: list }) }],
        structuredContent: { targets: list },
        isError: false
      };
    }
    if (name === "ui_execute_action") {
      if (args.tab) switchExtensionTab(args.tab);
      if (args.target_id) {
        const el = resolveTargetElement(args.target_id, args.tab);
        if (!el) {
          return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: `Target not found: ${args.target_id}` }) }], isError: true };
        }
        ensureParentExpanded(el);
        el.click();
        return { content: [{ type: "text", text: JSON.stringify({ ok: true, clicked: el.id || args.target_id }) }], isError: false };
      }
      return { content: [{ type: "text", text: JSON.stringify({ ok: true, switchedTab: args.tab || null }) }], isError: false };
    }
    if (name === "gchat_share_progress") {
      try {
        const res = await shareProgressToGchat(args);
        return { content: [{ type: "text", text: JSON.stringify({ ok: true, spaceId: res.spaceId }) }], isError: false };
      } catch (err) {
        return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: err.message }) }], isError: true };
      }
    }
    if (name === "quick_button_add") {
      if (!window.myhomeQuickButtons || typeof window.myhomeQuickButtons.addButton !== "function") {
        return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: "quick_buttons_plugin が利用できません" }) }], isError: true };
      }
      const added = window.myhomeQuickButtons.addButton({
        label: args.label,
        type: args.type,
        targetId: args.target_id || "",
        value: args.value || "",
        autoSend: Boolean(args.auto_send)
      });
      return { content: [{ type: "text", text: JSON.stringify({ ok: true, button: added }) }], isError: false };
    }
    if (name === "duckdb_query_local") {
      const sql = String(args.sql || "");
      if (!/^\s*(SELECT|WITH|SHOW|DESCRIBE|EXPLAIN)\b/i.test(sql)) {
        return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: "安全ガード: 参照系SQLのみ実行可能です" }) }], isError: true };
      }
      if (!window.myhomeCsvPlugin || typeof window.myhomeCsvPlugin.tryExecuteLocalCsvSql !== "function") {
        return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: "ローカルDuckDBプラグインが利用できません" }) }], isError: true };
      }
      const res = window.myhomeCsvPlugin.tryExecuteLocalCsvSql(sql);
      return { content: [{ type: "text", text: JSON.stringify({ ok: true, rowCount: (res?.rows || []).length, rows: (res?.rows || []).slice(0, 30) }) }], isError: false };
    }
    if (name === "tab_get_current") {
      try {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        const t = tabs && tabs[0];
        return { content: [{ type: "text", text: JSON.stringify({ ok: true, title: t?.title || "", url: t?.url || "" }) }], isError: false };
      } catch (err) {
        return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: err.message }) }], isError: true };
      }
    }
    if (name === "gws_append_gss") {
      try {
        if (!window.myhomeGwsCreator) return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: "GWSプラグイン未初期化" }) }], isError: true };
        const token = await window.myhomeGwsCreator.getToken();
        const r = await window.myhomeGwsCreator.appendToSpreadsheet(
          token,
          args.spreadsheet_id || "",
          args.sheet_name || "Sheet1",
          [new Date().toLocaleString("ja-JP"), args.label || "MCP記録", args.content || ""],
          args.label || "MyHome_MCP_Sheet",
          window.myhomeGwsCreator.getSelectedFolderId()
        );
        return { content: [{ type: "text", text: JSON.stringify({ ok: true, ...r }) }], isError: false };
      } catch (err) {
        return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: err.message }) }], isError: true };
      }
    }
    if (name === "gws_append_docs") {
      try {
        if (!window.myhomeGwsCreator) return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: "GWSプラグイン未初期化" }) }], isError: true };
        const token = await window.myhomeGwsCreator.getToken();
        const r = await window.myhomeGwsCreator.appendToDocument(
          token,
          args.document_id || "",
          args.heading || "",
          args.content || "",
          args.heading || "MyHome_MCP_Doc",
          window.myhomeGwsCreator.getSelectedFolderId()
        );
        return { content: [{ type: "text", text: JSON.stringify({ ok: true, ...r }) }], isError: false };
      } catch (err) {
        return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: err.message }) }], isError: true };
      }
    }
    if (name === "gas_build_mcp_sow_kit") {
      try {
        if (!window.myhomeGasApi || typeof window.myhomeGasApi.buildMcpSowBundle !== "function") {
          return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: "GAS APIプラグイン(v4.5.9)が未初期化です" }) }], isError: true };
        }
        const mode = String(args.mode || "preview");
        if (mode === "create_new_gas") {
          const r = await window.myhomeGasApi.createNewMcpSowProject({
            title: args.title || "",
            includeSourceFns: args.include_source_fns !== false,
            autoDeploy: args.auto_deploy !== false
          });
          return { content: [{ type: "text", text: JSON.stringify(r) }], isError: !r.ok };
        }
        const b = window.myhomeGasApi.buildMcpSowBundle({});
        return {
          content: [{ type: "text", text: JSON.stringify({ ok: true, toolCount: b.toolCount, sourceScriptId: b.sourceScriptId, mcpJson: b.mcpManifestObj }) }],
          isError: false
        };
      } catch (err) {
        return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: err.message }) }], isError: true };
      }
    }
    if (name === "gas_create_website") {
      try {
        if (!window.myhomeGwsCreator) return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: "GWSプラグイン未初期化" }) }], isError: true };
        const token = await window.myhomeGwsCreator.getToken();
        const r = await window.myhomeGwsCreator.createGasWebSite(token, args.title || "MyHome_Site", args.content || "");
        await window.myhomeGwsCreator.saveHistoryItem(r);
        return { content: [{ type: "text", text: JSON.stringify({ ok: true, ...r }) }], isError: false };
      } catch (err) {
        return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: err.message }) }], isError: true };
      }
    }
    if (name === "vids_register_prompt") {
      try {
        if (!window.myhomePanelApi || typeof window.myhomePanelApi.injectTextToGoogleVidsAuto !== "function") {
          return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: "Google Vids登録APIが未初期化です" }) }], isError: true };
        }
        const autoSub = args.auto_submit === true;
        const r = await window.myhomePanelApi.injectTextToGoogleVidsAuto(args.prompt || "", { autoSubmit: autoSub });
        return { content: [{ type: "text", text: JSON.stringify(r) }], isError: !r.ok };
      } catch (err) {
        return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: err.message }) }], isError: true };
      }
    }
    if (name === "gemini_canvas_register") {
      try {
        if (!window.myhomePanelApi || typeof window.myhomePanelApi.injectTextToGeminiCanvasAuto !== "function") {
          return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: "Gemini Canvas登録APIが未初期化です" }) }], isError: true };
        }
        const autoSub = args.auto_submit !== false;
        const r = await window.myhomePanelApi.injectTextToGeminiCanvasAuto(args.prompt || "", { autoSubmit: autoSub, wrapCanvasPrompt: true });
        return { content: [{ type: "text", text: JSON.stringify(r) }], isError: !r.ok };
      } catch (err) {
        return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: err.message }) }], isError: true };
      }
    }
    if (name === "gas_run_function" || name === "yt_live_start_pytchat") {
      try {
        if (!window.myhomeGasApi || typeof window.myhomeGasApi.runFunctionDirect !== "function") {
          return {
            content: [{ type: "text", text: JSON.stringify({ ok: false, error: "GAS API プラグイン (gas_api_plugin) が準備できていません。" }) }],
            isError: true
          };
        }
        const gasInputEl = document.getElementById("cfgGasScriptId");
        const gchatInputEl = document.getElementById("cfgGchatScriptId");
        const resolvedScriptId = String(
          args.script_id ||
          (gasInputEl && gasInputEl.value) ||
          (gchatInputEl && gchatInputEl.value) ||
          ""
        ).trim();

        if (!resolvedScriptId) {
          return {
            content: [{
              type: "text",
              text: JSON.stringify({
                ok: false,
                error: "GAS Script ID が未設定です。設定タブ（cfgGasScriptId）に母艦 GAS の Script ID を入力してね！（ui_navigate_focus で案内できます）"
              })
            }],
            isError: true
          };
        }

        let funcName = String(args.function_name || "").trim();
        let params = Array.isArray(args.parameters) ? args.parameters : [];

        if (name === "yt_live_start_pytchat") {
          const rawVid = String(args.video_id || "").trim();
          let extractedId = rawVid;
          try {
            if (/^https?:\/\//i.test(rawVid)) {
              const u = new URL(rawVid);
              if (u.searchParams.get("v")) {
                extractedId = u.searchParams.get("v");
              } else {
                const segs = u.pathname.split("/").filter(Boolean);
                extractedId = segs[segs.length - 1] || rawVid;
              }
            }
          } catch (_) {}
          if (!extractedId) {
            return {
              content: [{ type: "text", text: JSON.stringify({ ok: false, error: "YouTube Live の video_id が空です。" }) }],
              isError: true
            };
          }
          funcName = funcName || "startPytchatMonitorViaGas";
          params = [extractedId];
        }

        if (!funcName) {
          return {
            content: [{ type: "text", text: JSON.stringify({ ok: false, error: "function_name を指定してね。" }) }],
            isError: true
          };
        }

        const devMode = args.dev_mode === undefined ? true : Boolean(args.dev_mode);
        const result = await window.myhomeGasApi.runFunctionDirect({
          scriptId: resolvedScriptId,
          functionName: funcName,
          parameters: params,
          devMode
        });

        if (name === "yt_live_start_pytchat" && window.myhomeGchatBridge && typeof window.myhomeGchatBridge.autoMirrorUserChat === "function") {
          window.myhomeGchatBridge.autoMirrorUserChat(
            `📺 [YouTube Live 監視起動] video_id=${params[0]} (GAS: ${funcName})`,
            "MCP/GAS"
          ).catch(() => {});
        }

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              ok: true,
              scriptId: resolvedScriptId,
              functionName: funcName,
              parameters: params,
              result
            })
          }],
          structuredContent: { ok: true, scriptId: resolvedScriptId, functionName: funcName, result },
          isError: false
        };
      } catch (err) {
        return {
          content: [{ type: "text", text: JSON.stringify({ ok: false, error: err.message }) }],
          isError: true
        };
      }
    }
    if (name === "mcp_export_to_gas") {
      try {
        const res = await exportExtensionMcpToGas({ scriptId: args.script_id || "" });
        return {
          content: [{ type: "text", text: JSON.stringify(res) }],
          structuredContent: res,
          isError: !res.ok
        };
      } catch (err) {
        return {
          content: [{ type: "text", text: JSON.stringify({ ok: false, error: err.message }) }],
          isError: true
        };
      }
    }
    return { content: [{ type: "text", text: JSON.stringify({ ok: false, error: `Unknown MCP tool: ${name}` }) }], isError: true };
  }

  // Gemini Function Calling 用の Declaration 生成
  function getGeminiFunctionDeclarations() {
    return MCP_TOOLS.filter((t) =>
      [
        "ui_navigate_focus",
        "ui_clear_highlight",
        "ui_list_targets",
        "ui_execute_action",
        "gchat_share_progress",
        "quick_button_add",
        "tab_get_current",
        "gas_run_function",
        "yt_live_start_pytchat",
        "gemini_canvas_register",
        "mcp_export_to_gas"
      ].includes(t.name)
    ).map((t) => ({
      name: t.name,
      description: t.description,
      parameters: convertJsonSchemaToGemini(t.inputSchema)
    }));
  }

  function convertJsonSchemaToGemini(schema) {
    if (!schema || typeof schema !== "object") return { type: "OBJECT", properties: {} };
    const out = { type: String(schema.type || "object").toUpperCase() };
    if (schema.description) out.description = schema.description;
    if (schema.enum) out.enum = schema.enum;
    if (out.type === "ARRAY") {
      out.items = schema.items
        ? convertJsonSchemaToGemini(schema.items)
        : { type: "STRING" };
    }
    if (schema.properties) {
      out.properties = {};
      Object.keys(schema.properties).forEach((k) => {
        out.properties[k] = convertJsonSchemaToGemini(schema.properties[k]);
      });
    }
    if (Array.isArray(schema.required) && schema.required.length > 0) {
      out.required = schema.required;
    }
    return out;
  }

  // MCP JSON-RPC 2.0 ハンドラ
  async function handleJsonRpc(req) {
    const id = req && req.id !== undefined ? req.id : null;
    const method = req && req.method;
    const params = (req && req.params) || {};
    try {
      if (method === "initialize") {
        return {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: MCP_PROTOCOL_VERSION,
            capabilities: { tools: { listChanged: false } },
            serverInfo: SERVER_INFO
          }
        };
      }
      if (method === "tools/list") {
        return {
          jsonrpc: "2.0",
          id,
          result: { tools: MCP_TOOLS }
        };
      }
      if (method === "tools/call") {
        const res = await callMcpTool(params.name, params.arguments || {});
        return { jsonrpc: "2.0", id, result: res };
      }
      return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } };
    } catch (err) {
      return { jsonrpc: "2.0", id, error: { code: -32603, message: err.message } };
    }
  }

  function buildWebBridgeSnippet() {
    return `// Web版（1HTML / GAS / Google Sites）から MYHOME 拡張機能 MCP を呼び出すクライアント例
window.myhomeMcpClient = {
  // 1. 拡張機能と同等の MCP tools/list 定義を取得
  async listTools() {
    return await this.rpc("tools/list", {});
  },
  // 2. MCP ツールを実行（例: 画面の「今のタブ登録」をピンク色でフォーカス案内）
  async callTool(name, args = {}) {
    return await this.rpc("tools/call", { name, arguments: args });
  },
  rpc(method, params) {
    return new Promise((resolve) => {
      const id = "mcp_" + Date.now();
      const handler = (ev) => {
        if (ev.data && ev.data.type === "MYHOME_MCP_RESPONSE" && ev.data.id === id) {
          window.removeEventListener("message", handler);
          resolve(ev.data.payload);
        }
      };
      window.addEventListener("message", handler);
      window.postMessage({ type: "MYHOME_MCP_REQUEST", jsonrpc: "2.0", id, method, params }, "*");
    });
  }
};
// 使用例:
// myhomeMcpClient.callTool("ui_navigate_focus", { target_id: "addCurrentTabSiteBtn", color: "pink", guide_message: "ここを押して今のタブを登録しよう！" });`;
  }


  function collectExtensionPluginFunctions() {
    const out = [];
    Object.keys(window).forEach((ns) => {
      if (!ns.startsWith("myhome")) return;
      const obj = window[ns];
      if (!obj || typeof obj !== "object") return;
      Object.keys(obj).forEach((fn) => {
        if (typeof obj[fn] === "function") {
          out.push({ namespace: ns, name: fn });
        }
      });
    });
    return out;
  }

  function parseGasProjectContentMcpTools(filesArray) {
    const found = [];
    const seen = new Set();
    const files = Array.isArray(filesArray) ? filesArray : [];
    files.forEach((f) => {
      if (!f || f.type !== "SERVER_JS" || !f.source) return;
      if (f.name === "ext_mcp_registry" || f.name === "mcp_unified_server") return;
      const src = String(f.source);
      // 1) /** ... */ JSDoc + function foo(a, b)
      const re = /\/\*\*([\s\S]*?)\*\/\s*(?:async\s+)?function\s+([a-zA-Z0-9_]+)\s*\(([^)]*)\)/g;
      let m;
      while ((m = re.exec(src)) !== null) {
        const doc = m[1] || "";
        const fnName = m[2];
        const paramsRaw = (m[3] || "").trim();
        if (!fnName || fnName.endsWith("_")) continue;
        const hasMcpTag = /@mcp\b/i.test(doc) || /^(postReplyToYouTubeLive|startPytchatMonitorViaGas|runPythonOnColabMcp|doPost)$/i.test(fnName);
        if (!hasMcpTag) continue;
        if (seen.has(fnName)) continue;
        seen.add(fnName);
        const cleanLines = doc
          .split(/\r?\n/)
          .map((l) => l.replace(/^\s*\*\s?/, "").trim())
          .filter((l) => l && !l.startsWith("@"));
        const desc = cleanLines.join(" ").slice(0, 220) || `GAS関数 (${f.name}.gs)`;
        const props = {};
        if (paramsRaw) {
          paramsRaw.split(",").map((p) => p.trim()).filter(Boolean).forEach((p) => {
            const pName = p.split("=")[0].trim();
            if (pName) props[pName] = { type: "string", description: `引数: ${pName}` };
          });
        }
        found.push({
          name: fnName,
          target: "gas",
          sourceFile: f.name,
          description: `[gas:${f.name}] ${desc}`,
          inputSchema: { type: "object", properties: props }
        });
      }
    });
    return found;
  }

  function buildExtensionGasRegistrySource(existingFiles) {
    const extTools = MCP_TOOLS.map((t) => ({
      name: t.name,
      target: "extension",
      description: `[extension] ${t.description}`,
      inputSchema: t.inputSchema
    }));
    const pluginFns = collectExtensionPluginFunctions();
    const gasTools = parseGasProjectContentMcpTools(existingFiles);
    const unified = [...extTools];
    const names = new Set(extTools.map((t) => t.name));
    gasTools.forEach((gt) => {
      if (!names.has(gt.name)) {
        names.add(gt.name);
        unified.push(gt);
      }
    });

    const source = [
      "// 自動生成: MYHOME Chrome拡張機能 × GAS project.content 統合MCPカタログ",
      `// Generated at: ${new Date().toISOString()}`,
      `// Extension MCP: ${extTools.length}件 / Extension JS関数: ${pluginFns.length}件 / GAS検出MCP: ${gasTools.length}件`,
      "",
      "function getExtensionMcpTools_() {",
      `  return ${JSON.stringify(extTools, null, 2)};`,
      "}",
      "",
      "function getExtensionPluginFunctions_() {",
      `  return ${JSON.stringify(pluginFns, null, 2)};`,
      "}",
      "",
      "function getGasDiscoveredMcpTools_() {",
      `  return ${JSON.stringify(gasTools, null, 2)};`,
      "}",
      "",
      "function getUnifiedMcpCatalog_() {",
      `  return ${JSON.stringify(unified, null, 2)};`,
      "}"
    ].join("\n");

    return { source, extCount: extTools.length, pluginCount: pluginFns.length, gasCount: gasTools.length, totalCount: unified.length };
  }

  function buildGasMcpServerSnippet() {
    return `/**
 * MYHOME 統合 MCP サーバー用 GAS (doGet / doPost)
 * 拡張機能の「📤 GAS(.gs)へ書出」で生成される ext_mcp_registry.gs と組み合わせて使います。
 */
function doGet(e) {
  var params = (e && e.parameter) || {};
  var format = String(params.format || "catalog").toLowerCase();
  var catalog = (typeof getUnifiedMcpCatalog_ === "function") ? getUnifiedMcpCatalog_() : [];
  if (format === "rpc") {
    return ContentService.createTextOutput(JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      result: { tools: catalog }
    }, null, 2)).setMimeType(ContentService.MimeType.JSON);
  }
  return ContentService.createTextOutput(JSON.stringify({
    ok: true,
    serverInfo: { name: "myhome-unified-mcp", version: "4.5.2", protocolVersion: "2024-11-05" },
    toolCount: catalog.length,
    tools: catalog
  }, null, 2)).setMimeType(ContentService.MimeType.JSON);
}`;
  }

  async function exportExtensionMcpToGas(opts = {}) {
    const idEl = document.getElementById("cfgGasScriptId");
    const scriptId = String(opts.scriptId || (idEl && idEl.value) || "").trim();
    if (!scriptId) {
      throw new Error("⚙️設定タブの「GAS Script ID」が未設定だよ！");
    }
    if (!window.myhomeGasApi || typeof window.myhomeGasApi.getContent !== "function" || typeof window.myhomeGasApi.saveFiles !== "function") {
      throw new Error("GAS API プラグイン (getContent / saveFiles) が見つかりません");
    }
    const existingFiles = await window.myhomeGasApi.getContent(scriptId);
    if (!Array.isArray(existingFiles)) {
      throw new Error("projects.getContent の取得に失敗したよ");
    }
    const built = buildExtensionGasRegistrySource(existingFiles);
    const nextFiles = existingFiles.filter((f) => f && f.name !== "ext_mcp_registry");
    nextFiles.push({
      name: "ext_mcp_registry",
      type: "SERVER_JS",
      source: built.source
    });
    await window.myhomeGasApi.saveFiles(scriptId, nextFiles);
    return {
      ok: true,
      scriptId,
      fileName: "ext_mcp_registry.gs",
      extCount: built.extCount,
      pluginCount: built.pluginCount,
      gasCount: built.gasCount,
      totalCount: built.totalCount
    };
  }

  function renderMcpSettingsCard() {
    const listEl = document.getElementById("mcpToolsCatalogList");
    const selectEl = document.getElementById("mcpTestToolSelect");
    const argsEl = document.getElementById("mcpTestArgsInput");
    const outEl = document.getElementById("mcpTestResultPre");
    const statusEl = document.getElementById("mcpStatusText");
    if (!listEl || !selectEl) return;

    listEl.innerHTML = MCP_TOOLS.map(
      (t) => `
      <div class="mcp-tool-row">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
          <code style="font-size:11px; font-weight:700; color:#0f766e;">${escapeHtml(t.name)}</code>
          <button type="button" class="btn btn-sub btn-xs mcp-pick-tool-btn" data-tool="${escapeHtml(t.name)}">🧪 試す</button>
        </div>
        <div style="font-size:10.5px; color:var(--muted); margin-top:2px;">${escapeHtml(t.description)}</div>
      </div>`
    ).join("");

    selectEl.innerHTML = MCP_TOOLS.map(
      (t) => `<option value="${escapeHtml(t.name)}">${escapeHtml(t.name)}</option>`
    ).join("");

    const setSampleArgs = (toolName) => {
      if (!argsEl) return;
      if (toolName === "ui_navigate_focus") {
        argsEl.value = JSON.stringify({
          target_id: "addCurrentTabSiteBtn",
          color: "pink",
          step_label: "Step 1",
          guide_message: "まずここを押して、今のタブを登録しよう！"
        }, null, 2);
      } else if (toolName === "gchat_share_progress") {
        argsEl.value = JSON.stringify({ summary: "拡張機能のMCPナビテストを実行中！", current_step: "テスト" }, null, 2);
      } else if (toolName === "gas_run_function") {
        argsEl.value = JSON.stringify({ function_name: "startPytchatMonitorViaGas", parameters: ["ここにVIDEO_ID"] }, null, 2);
      } else if (toolName === "yt_live_start_pytchat") {
        argsEl.value = JSON.stringify({ video_id: "ここにVIDEO_IDまたはURL" }, null, 2);
      } else {
        argsEl.value = "{}";
      }
    };
    setSampleArgs(selectEl.value);

    listEl.querySelectorAll(".mcp-pick-tool-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const name = btn.getAttribute("data-tool");
        selectEl.value = name;
        setSampleArgs(name);
      });
    });

    selectEl.addEventListener("change", () => setSampleArgs(selectEl.value));

    document.getElementById("mcpRunTestBtn")?.addEventListener("click", async () => {
      try {
        const parsed = JSON.parse((argsEl && argsEl.value) || "{}");
        const rpcRes = await handleJsonRpc({
          jsonrpc: "2.0",
          id: "test_1",
          method: "tools/call",
          params: { name: selectEl.value, arguments: parsed }
        });
        if (outEl) outEl.textContent = JSON.stringify(rpcRes, null, 2);
        if (statusEl) statusEl.textContent = `✅ ${selectEl.value} を MCP 実行したよ`;
      } catch (err) {
        if (outEl) outEl.textContent = `Error: ${err.message}`;
      }
    });

    document.getElementById("mcpExportJsonBtn")?.addEventListener("click", async () => {
      const jsonStr = JSON.stringify({ serverInfo: SERVER_INFO, tools: MCP_TOOLS }, null, 2);
      try {
        await navigator.clipboard.writeText(jsonStr);
        if (statusEl) statusEl.textContent = "📋 MCP tools/list JSON をクリップボードにコピーしたよ！";
      } catch (_) {
        if (outEl) outEl.textContent = jsonStr;
      }
    });

    document.getElementById("mcpDownloadJsonBtn")?.addEventListener("click", () => {
      const jsonStr = JSON.stringify({ serverInfo: SERVER_INFO, tools: MCP_TOOLS }, null, 2);
      const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "myhome-extension-mcp-tools.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (statusEl) statusEl.textContent = "💾 myhome-extension-mcp-tools.json を保存したよ！";
    });

    document.getElementById("mcpCopyWebBridgeBtn")?.addEventListener("click", async () => {
      const code = buildWebBridgeSnippet();
      try {
        await navigator.clipboard.writeText(code);
        if (statusEl) statusEl.textContent = "📋 Web版 MCP Bridge スニペットをコピーしたよ！";
      } catch (_) {
        if (outEl) outEl.textContent = code;
      }
    });

    document.getElementById("mcpExportToGasBtn")?.addEventListener("click", async () => {
      if (statusEl) statusEl.textContent = "⏳ project.content を取得して ext_mcp_registry.gs を書き出し中...";
      try {
        const res = await exportExtensionMcpToGas();
        if (statusEl) statusEl.textContent = `📤 GASへ書出完了！(${res.fileName}: 統合${res.totalCount}ツール / JS関数${res.pluginCount}件)`;
        if (outEl) outEl.textContent = JSON.stringify(res, null, 2);
      } catch (err) {
        if (statusEl) statusEl.textContent = `❌ GAS書出エラー: ${err.message}`;
        if (outEl) outEl.textContent = `Error: ${err.message}`;
      }
    });

    document.getElementById("mcpCopyGasServerBtn")?.addEventListener("click", async () => {
      const code = buildGasMcpServerSnippet();
      try {
        await navigator.clipboard.writeText(code);
        if (statusEl) statusEl.textContent = "🌐 GAS doGet 統合MCPサーバーコードをコピーしたよ！";
      } catch (_) {
        if (outEl) outEl.textContent = code;
      }
    });
  }

  function init() {
    renderMcpSettingsCard();

    document.getElementById("navClearHighlightBtn")?.addEventListener("click", () => clearHighlight());

    document.getElementById("openMcpPanelBtn")?.addEventListener("click", () => {
      navigateAndHighlight({
        target_id: "mcpExportJsonBtn",
        tab: "config",
        color: "teal",
        step_label: "MCP",
        guide_message: "拡張機能の MCP ツール定義一覧と Web版連携コードはここにあるよ！"
      });
    });

    // 拡張機能内 / Web版ブリッジからの postMessage MCP JSON-RPC 受信
    window.addEventListener("message", async (ev) => {
      const data = ev && ev.data;
      if (!data || data.type !== "MYHOME_MCP_REQUEST") return;
      const res = await handleJsonRpc(data);
      if (ev.source && typeof ev.source.postMessage === "function") {
        ev.source.postMessage({ type: "MYHOME_MCP_RESPONSE", id: data.id, payload: res }, "*");
      }
    });

    // background / content script からの chrome.runtime MCP 呼び出し受信
    try {
      if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
        chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
          if (msg && msg.type === "MYHOME_MCP_REQUEST") {
            handleJsonRpc(msg.payload || msg).then((res) => sendResponse(res));
            return true;
          }
        });
      }
    } catch (_) {}
  }

  window.myhomeMcp = {
    serverInfo: SERVER_INFO,
    tools: MCP_TOOLS,
    uiTargets: UI_TARGETS,
    listTools: () => ({ tools: MCP_TOOLS }),
    callTool: callMcpTool,
    handleJsonRpc,
    getGeminiFunctionDeclarations,
    navigateAndHighlight,
    clearHighlight,
    shareProgressToGchat,
    exportToGas: exportExtensionMcpToGas,
    collectPluginFunctions: collectExtensionPluginFunctions
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
