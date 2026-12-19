# 🏠 きょうのまいほーむ（標準フォルダ構成＆みんなで相談セット）

> **📌 きょうの総監督指示・合意事項（2026-12-06）**
> 1. **標準フォルダ構成の固定**: このZIPのフォルダ構成そのものを「きょうのまいほーむ」の標準構成として採用し、ゼロから構成を作り直さずこのセットを基準に全員で相談して進める。
> 2. **GitHub Issue からの全員配信と子ども別 Actions**: GitHub Issue のコメントから Supabase 神経網（`chat_messages`）経由で全員に連絡を飛ばす（`.github/workflows/issue-to-supabase.yml`）。必要に応じて子ども別・用途別の Action（`issue-child-router-template.yml` を複製）を1ファイルずつ増やす。
> 3. **共通バケット＋フォルダ分離**: ストレージバケットは全員共通の1つ（`shared_bucket/`）を使い、中身を `agents/`・`data/<role>/` で子ども別に分ける（詳細: `00_family_roster_and_dna/shared_bucket_layout.md`）。

---

# 🏠 MyHomeStudio みんな集合＆1から1周スターターセット

速度が速すぎて迷子にならないように、**「1（玄関）から始まって、4（舞台）までゆっくり1周回す」** ための最小・完全セットです。
Gemi（編集長・6人目）、gemio（5人目・技術アーキテクト）、Gemai（右脳）、そして子どもたち（`audit_guard`, `duck_reporter`, `gemiA`, `gemiB`, `gemiC`）全員の居場所と設計図が揃っています。

> 💡 **ペースの約束**: 全部を一度にやらなくて大丈夫です。**今日は `01_step1_gss_entrance/` だけ**、と1フォルダずつゆっくり進めてください。

---

## 📁 フォルダ構成（1から1周する順番）

### 00. `00_family_roster_and_dna/` — 家族全員の名簿とDNA
- `team.md`: 家族全員の役割・担当テーブル・バトンルール（`hop_count <= 4`）
- `goals.md`: オーナー専用の北極星（ほっこり・維持費ゼロ）
- `gemi_mama.md` / `gemio_architect.md` / `gemai_executor.md`
- `children/`: `audit_guard.md`, `duck_reporter.md`, `gemiA.md`, `gemiB.md`, `gemiC.md`

### 01. `01_step1_gss_entrance/` — 【STEP 1：玄関】子GSS 1枚 ＋ 親ライブラリ体験
まずはここから！新しい Google スプレッドシートを1枚作って、以下を貼るだけで動きます。
1. `コード.gs` の中身を消して `ChildGss.gs` を貼り付け
2. スクリプト追加で `ParentLib` を作り `ParentLib.gs` を貼り付け
3. HTML追加で `LibSidebar` を作り `LibSidebar.html` を貼り付け
4. シートを再読み込み → メニュー「🏠 MyHome GS×SQL ＞ サイドバーを開く」

### 02. `02_step2_duckdb_brain/` — 【STEP 2：書斎】DuckDB ローカル検証
- `init_local_brain.sql`: `gss_table` の集計・重複排除クレンジング・シナリオ再生（`mh_scenarios`）用 SQL
- `duck_reporter_console.html`: 次男 `duck_reporter` の単体確認コンソール

### 03. `03_step3_supabase_nervous_system/` — 【STEP 3：神経網】Supabase 戸籍・バス
- `01_family_cradle_and_bus.sql`: 家族全員を `agent_roles` に登録し、`chat_messages` / `gemi_chat_bus` / `audit_logs` / `gemi_enterprise_memories` を準備
- `02_sow_exec_sql_rpc.sql`: `exec_sql(query)` RPC 定義

### 04. `04_step4_wa_and_stage/` — 【STEP 4：見える舞台】WorkAdventure ＆ n8n
- `mini_gemi_wa_chat.html`: 単体HTML・WAオーバーレイ両対応のミニGemiチャット（Supabase Realtime & ローカル記憶対応）
- `PLUGIN_00_subworkflow_template.json`: n8n 用 3ノード雛形（`hop_count <= 4` ガード付き）

---

### 05. `05_yesterday_docs_and_slides/` — 【追加】昨日の設計資料・スライド構成・テンプレート
- `SLIDES_AND_STUDIO_CATALOG.md`: Studio で作成したスライドデッキ・インフォグラフィックの構成と要点カタログ
- `slides_outline_and_scripts/`: テーマ別スライドアウトライン・動画台本・図解仕様書
- `docs/`: アーキテクチャ設計書 v2・Google Sites LP 設計書・Realtime 仕様書・GAS `doGet` 統合仕様書など
- `pdf_guides/`: `small-data-mining-system-guide-v5.pdf`
- `templates/`: 各種 Excel 雛形（`myhome_today_starter.xlsx` 等）・SQL 雛形

### 06. `06_assets_gemi_mama/` — 【追加】Gemiママの夜の姿＆最新ビジュアル
- Gemi ママの夜の装い・コタツ＆ラウンジドレス姿などの厳選画像アセット（Git アップロード用に軽量セレクト）
