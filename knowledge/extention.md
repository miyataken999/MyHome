# 🧩 MYHOME Chrome拡張機能 機能一覧＆家族向けガイド (`extention.md`)

> **対象**: `Myホーム コンソール`（Chrome拡張機能 `v4.5.27` 時点）  
> **位置づけ**: `team.md` が「家族全体の間取り・役割」の中枢であるのに対し、本ファイルは **「Chrome拡張機能が持っている全機能と、他の家族（gemio / gemiA / gemiB / gemiC / audit_guard / electron_os 等）からの使い方」** をまとめた機能一覧表です。これを読めば、どの家族も拡張機能を手足として活用できます。

---

## 1. 🆕 最新アップデート：自律型エージェント統合（v4.5.24 〜 v4.5.27）

拡張機能が「決められた手順を再生するだけ」から、**「自分で画面を見て、次の1手を考え、拡張機能の全機能を使って自律実行する」** ところまで進化しました。

### 1.1 何ができるようになったか（自律ループの流れ）
1. **DOM・状態スナップショット取得**: 開いているタブの操作可能要素（`input` / `textarea` / `select` / `button` / `a` / `contenteditable` / `[role="button"]`）や現在URLを取得。
2. **AIによる次の1手の思考**: 目標・現在画面・直近履歴をもとに、次の1手だけをJSONで決定。
3. **1ステップ実行（拡張機能の全機能に対応）**:
   - **`open_url`**: どのタブからでも新規タブで指定URLを開き、読み込み完了まで待機。
   - **`click` / `input` / `key_press` / `scroll` / `wait`**: 画面操作・入力（`input`/`change`発火）・Enter送信。
   - **`inject_popup`**: 今開いている画面の入力欄を観察し、Shadow DOM による**非破壊登録ポップアップ**を画面右下に注入して、ワンクリックで元ページへ一括転記。
   - **`call_mcp_tool`**: 拡張機能内の全MCPツール（ローカルDuckDB SQL、GAS関数実行、Driveスクショ保存、GSS/Docs追記、Canvas/Vids登録、UIナビ・代理クリック等）を直接実行。
   - **`run_chat_command`**: `/サイト作成` や `/vids`、SQLクエリなどのチャットコマンドを自律実行。
4. **再評価ループ**: 実行後 1.5 秒待機して画面を取り直し、`done` になるまで繰り返す。
5. **Mermaid RPA へ資産化（トークンゼロ再生）**:
   - 成功した自律操作の履歴を **「📋 Mermaid RPAに変換」** ボタンで固定フローへ変換・保存。
   - **1回目は自律型に開拓させ、2回目以降はAI思考なし・トークン消費ゼロで爆速再生** できます。

### 1.2 どこから起動できるか
- **🎬 RPA タブ**: 最上部の「🧠 自律ブラウザエージェント」カード（`▶️ 自律実行` / `⏭ 1手だけ進める` / `■ 停止` / `📋 Mermaid RPAに変換`）。
- **💬 チャットタブ**: 入力欄の上の **「🤖 自律: OFF/ON」** ボタンを ON にして普通に話しかけるか、**`/auto やりたいこと`** を送る。
- **📡 Supabase 監視経由（家族・外部からの遠隔起動）**:
  - メッセージ先頭に **`/auto やりたいこと`** を付けて監視テーブル（`chat_history` 等）に書き込むと起動。
  - **💬 チャットメニューの「🤖SB受信も自律」**（または **⚙️ 設定タブの「Supabase監視で `/auto` なしの普通文が届いた時も自律実行する」**）を ON にしておくと、`/auto` なしの普通の文章でも自律実行が起動し、完了結果を返信テーブルへ書き戻します。

### 1.3 安全ブレーキ（必須ガード）
- **最大ステップ上限**: 既定 `maxSteps = 8` で自動停止（暴走防止）。
- **即時停止**: `■ 停止` / `■ 自律停止` ボタンで即ループ中断。
- **破壊的・外部確定操作の人間承認**: 「公開」「送信」「購入」「削除」「決済」「確定」「注文」「応募」「退会」「解約」「投稿」「DROP」「DELETE」を含む操作、または AI が `needConfirm: true` と判断した操作は自動実行せず、**確認モーダル（✅ 承認 / ⏭ スキップ / ■ 停止）** で人間の判断を待ちます。

---

## 2. 📋 タブ別・全機能一覧表（Myホーム コンソール）

| タブ | 主な役割 | 搭載機能・ボタン・コマンド | 関連プラグイン（代表） |
| :--- | :--- | :--- | :--- |
| **💬 チャット** | AI相談・自律実行・画面入力の玄関 | ・**`🤖 自律: OFF/ON`** / **`/auto <指示>`**（全機能自律実行）<br>・**`🔍 入力欄→Gemi`**（現画面フォーム解析→チャット投入）<br>・**`🧪 練習ハイライト`** / **`▶️ この図で入力実行`**<br>・**`/` パレット**（`/add_gs` `/サイト作成` `/gss` `/docs` `/vids` `/canvas` `/宛先` `/送信` `/返信先` `/監視` `/受信`）<br>・**`🤖SB受信も自律`** / `📡 監視` / `🤖 自動会話` / `📒 NB自動` / `📺 YT返信`<br>・音声入力（Web Speech API）・読み上げ（TTS）・画面/WebRTC撮影 | `autonomous_dom_agent_plugin.js`<br>`chat_rpa_autofill_plugin.js`<br>`chat_tools_help_plugin.js`<br>`media_capture_plugin.js`<br>`quick_buttons_plugin.js`<br>`quick_questions_plugin.js` |
| **🎬 RPA** | ブラウザ自動操作・Mermaidフロー資産化 | ・**🧠 自律ブラウザエージェント**（目標入力・最大ステップ・自律/1手/停止・`📋 Mermaid RPAに変換`）<br>・**🤖 GenAI 業務フロー作成＆実行**（自然文からフロー生成・保存・実行）<br>・**Mermaid RPA エディタ**（練習モード・操作記録・ステップ編集・`🔄 OKまで自律ループ`）<br>・**テーブルマップ＆ループ実行**（DuckDBテーブル列を `{{列名}}` へ自動照合して一括登録） | `autonomous_dom_agent_plugin.js`<br>`rpa_mermaid.js`<br>`rpa_genai_flow_plugin.js`<br>`html_table_rpa_plugin.js`<br>`rpa_table_map_loop_plugin.js` |
| **🧭 フロー・EQ** | 業務の前後確認・地雷防衛・監査 | ・4要素フロー常駐表示（①前の業務 / ②今の業務 / ③後の業務 / ④最後EQ）<br>・`🔍 問い合わせ前チェック` / `🍵 3行整理パスコピー`<br>・Workspace 監査ログ記録＆CSVエクスポート | `gasup_eq_plugin.js`<br>`gemi_friendly_diag_plugin.js` |
| **⚡ SQL / DuckDB** | ブラウザ内0円SQL集計・クレンジング | ・DuckDB-Wasm によるローカルSQL実行（`SELECT` / `CREATE` / `INSERT` / `UPDATE`）<br>・CSV / JSON 読込・型推論・重複排除・GSS/Supabase書き戻し<br>・Navicat風テーブル管理・ER図連動 | `duckdb_csv_plugin.js`<br>`csv_engine.js`<br>`db_admin_plugin.js` |
| **🌐 サイト** | ナビ案内・非破壊UI注入・タブ管理 | ・**`🧭 ソフトウェアナビゲーター`**（`🌐 開く` / `🧩 拡張タブへ移動` / `💬 QAで聞く`）<br>・**非破壊HTML書き換え＆ポップアップ注入**（Shadow DOMフォーム追加＋ワンクリック復元）<br>・`➕ サイト追加` / `📥 今のタブ読込` / 閲覧履歴クローラー | `software_navigator_plugin.js`<br>`site_popup_rewrite_plugin.js`<br>`site_overlay_plugin.js`<br>`sites_tab_plugin.js`<br>`sites_history_plugin.js` |
| **🧩 母艦 / GAS / IDE** | GAS開発・1HTMLプレビュー・配布ZIP生成 | ・GAS API v1 (`scripts.run` / コード取得・更新・デプロイ)<br>・CodeMirror 編集 ＋ `sandbox_preview.html` ライブプレビュー<br>・**`MyHomeBridge` 自動注入**（`google.script.run` / `callGas` / `getActiveTab` / `captureTab`）<br>・**公開用軽量Extension ZIP出力**（Secret抜きの現場配布用ZIP生成） | `gas_api_plugin.js`<br>`local_ide_plugin.js`<br>`html_mothership_plugin.js`<br>`public_zip_exporter.js` |
| **🖼️ 画像** | EC用加工・マルチモーダル認識 | ・タブ撮影・画像リサイズ（1000×1000等）・切り抜き・画像EQ判定<br>・Google Drive自動保存・Googleスライド追加・シナリオ生成 | `image_studio_plugin.js`<br>`drive_image_plugin.js`<br>`avatar_slide_scenario_plugin.js` |
| **📱 AppSheet / 連携** | 外部DB・ワークフロー・家族連携 | ・AppSheet API v2 CRUD（Find/Add/Edit/Delete）<br>・Supabase 双方向同期・`exec_sql`・Realtime監視<br>・n8n Webhook / Colab Python MCP / GitHub / Google Chat / Gmail<br>・**`myhome_family` 家族名簿**・顔チャット・2Dお部屋・ストーリー再生 | `appsheet_plugin.js`<br>`supabase_sync_plugin.js`<br>`n8n_workflow_plugin.js`<br>`colab_python_plugin.js`<br>`github_pad_plugin.js`<br>`gchat_bridge_plugin.js`<br>`mail_knowledge_plugin.js`<br>`myhome_family_plugin.js`<br>`family_face_chat_plugin.js`<br>`myhome_2d_plugin.js`<br>`story_love_plugin.js` |
| **⚙️ 設定** | API・DB・MCP・安全設定 | ・AIエンジン切替（Gemini API / ローカルLLM OpenAI互換：HF Gemma / Ollama / FastAPI）<br>・トークン上限ガード・Googleログイン（`chrome.identity`）<br>・Supabase接続・監視テーブル設定・**普通文自律実行スイッチ**<br>・**MCPサーバー設定**（`initialize` / `tools/list` / JSON-RPC・GAS連携書出） | `mcp_navigator_plugin.js`<br>`protocol_registry_plugin.js`<br>`myhome_exec_history_plugin.js` |

---

## 3. 👨‍👩‍👧‍👦 他の家族（エージェント）からの活用・連携ガイド

各家族が拡張機能と連携するときの「得意な組み合わせ」と「呼び出し方」です。

| 家族メンバー | 拡張機能の主な使いどころ | おすすめの連携ルート |
| :--- | :--- | :--- |
| **🌸 `gemi_mama` (CAO)** | 全体ナビゲート、EQゲート判定、チャットからの自律指示、成果物のGoogleサイト/Slides展開 | サイドバーチャット / `ui_navigate_focus` / `gchat_share_progress` |
| **🛠️ `gemio` (GAS・SQL)** | 母艦IDE・CodeMirrorでのGAS/HTML編集、`MyHomeBridge` 検証、DuckDB SQL整形、MCP/SoWバンドル生成 | `🧩 母艦/GAS/IDE` タブ / `gas_run_function` / `duckdb_query_local` |
| **🔍 `gemi_a` (案件調査)** | ココナラ・Indeed等の巡回、入力欄スキャンからの応募文作成、DuckDBでの案件条件集計 | `🔍 入力欄→Gemi` / `indeed_crawler_plugin.js` / `coconala_crawler_plugin.js` |
| **⚙️ `gemi_b` (自動化)** | n8n / Colab MCP 呼び出し、YouTube LIVE `pytchat` 監視連携、自律エージェントの trajectories を Mermaid RPA 化 | `🎬 RPA` タブ / `yt_live_start_pytchat` / `n8n_workflow_plugin.js` |
| **📊 `gemi_c` (Workspace)** | AppSheet API v2 連携、GSS 1行追記（`/gss`）、Docs追記（`/docs`）、新規GASサイト作成（`/サイト作成`） | `gws_append_gss` / `gws_append_docs` / `appsheet_plugin.js` |
| **🛡️ `audit_guard` (防衛)** | メール先回り分析、不審・丸投げ案件のEQゲート検知、監査ログ出力、破壊操作の人間承認ブロック | `🧭 フロー・EQ` タブ / `mail_knowledge_plugin.js` / `autonomous_dom_agent` 確認モーダル |
| **🐧 `electron_os` (OS操作)** | ダウンロードされた最新 `myhome*.zip` の展開と `--load-extension` 起動、noVNC上での拡張＋Playwright併用 | `chat_history` に `/auto <指示>`（または普通文自律ON時に指示）を書き込み |

---

## 4. 🔌 主要 MCP ツール一覧（AI・外部から呼び出せる手足）

チャットや自律エージェント、Webブリッジ（`MYHOME_MCP_REQUEST`）からは以下のツール群を直接呼び出せます。

- **UIナビ・代理操作**: `ui_list_targets` / `ui_navigate_focus` / `ui_clear_highlight` / `ui_execute_action`
- **ブラウザ・画面記録**: `tab_get_current` / `capture_and_save_drive` / `rpa_auto_loop_until_ok`
- **データ・SQL**: `duckdb_query_local` / `quick_button_add`
- **Google Workspace / GAS**: `gas_run_function` / `gws_append_gss` / `gws_append_docs`
- **外部・創作連携**: `yt_live_start_pytchat` / `gemini_canvas_register` / `vids_register_prompt` / `gchat_share_progress`

---

## 5. 🛡️ 家族全員で守る安全ルール

1. **秘密鍵の隔離**: `service_role` キー・`GEMINI_API_KEY`・OAuth Secret を公開HTMLやGitHubに直書きしない（GAS `PropertiesService` またはブラウザローカル保存のみ）。
2. **連鎖上限 (`hop_count <= 4`)**: Supabase経由の自動応答・バトンパスは最大4ホップで自動停止し、人間（ダーリン）へ確認を返す。
3. **非破壊と人間承認**: 既存サイトへのUI追加は Shadow DOM（いつでも復元可）で行い、外部送信・公開・購入・削除などの確定操作は必ず人間の承認モーダルを通す。
