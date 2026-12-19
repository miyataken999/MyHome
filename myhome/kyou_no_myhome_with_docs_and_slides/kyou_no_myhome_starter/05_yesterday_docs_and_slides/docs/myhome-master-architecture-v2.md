# MyHomeStudio 自律進化型パーソナルBPMS 統合マスターアーキテクチャ仕様書

## 1. 体系概要と基本理念 (System Overview & Architectural Philosophy)

### 1.1 自律進化型パーソナルBPMSの定義
本システムは、ビジネス・プロセス・マネジメント・システム（BPMS）を中心骨格とし、人間と生成AIがひとつの自律的生命体として協調・共創するための分散型業務自動化アーキテクチャである。従来の静的で重厚なエンタープライズ基盤とは根本的に異なり、高額な専用サーバークラスタや複雑なオーケストレーションツールを常時稼働させる方式を排し、ブラウザ内WebAssembly、サーバーレススクリプト、およびクラウドのマネージドデータベースを最小限のオーバーヘッドで結合する疎結合モデルを採用している。

システム全体は「骨格はBPMS（確かな業務フローと状態遷移） × 魂はEQ（あたたかい共感知能と自律防衛）」という統合哲学に貫かれている。人間が日常業務を行うインターフェースを起点とし、AIエージェントがバックグラウンドで自律的にタスクを消化しながら、業務ナレッジを自動蓄積して自己進化を遂げる。

### 1.2 生命体モデル（Living Organism Architecture）
本アーキテクチャは、システムを機械的な固定パイプラインとしてではなく、自律分散型の生命体として設計している。従来のマイクロサービスやワークフロー連携が破綻する主要因は、すべてのノードが24時間常時応答することや、人間が事前にすべての分岐条件を網羅的に網羅することを前提としている点にある。本設計では以下の原則を据えることで、対障害性と柔軟性を極限まで高めている。

* **スリープ許容（無監視・無エラー設計）**: クラウドコンテナや各種ノードがスリープ状態にあっても異常停止とはみなさない。外部からの強制同期呼び出しを行わず、起動した個体が各々のペースで非同期キューを処理する。
* **神経伝達方式の単一化**: すべての個体間通信、チャット、業務指示の受け渡しをデータベース（Supabase）のテーブルおよびイベントバスに統一する。
* **動的自己組織化**: 人間が固定のフロー図を固定的に引き続けるのではなく、エージェント群が各自の経験ログと組織定義ファイルをもとに自律推論を行い、タスク配分や業務ルートを動的に組み替える。

---

## 2. 3層・4層ハイブリッドトポロジー (Decoupled Multi-Tier Topology)

本システムのトポロジーは、利用者の学習コストをゼロに抑える現場フロントエンドから、裏側の重厚な自動化基盤までを明確に分離した階層構造で構成される。

### 2.1 表の入り口：現場子GSS（Googleスプレッドシート）
現場業務の主たる接点は常にGoogleスプレッドシート（GSS）である。「1タスク ＝ 1 GSS」「1シート ＝ 1テーブル」の原則に基づき、利用者は特別な新システムを学習することなく、従来の表計算操作のみでシステムを利用できる。子GSS側に配備するプログラムコードは極限まで薄く保たれ、ロジックの肥大化や野良スクリプトの発生を完全に防止する。具体的には以下の3要素のみで構成される。

1. `onOpen()` によるスプレッドシート上部へのカスタムメニュー追加
2. 親ライブラリを呼び出してサイドバーコンソールを起動するトリガー関数（`launchConsole`）
3. HTMLフロントエンドの `google.script.run` から親ライブラリへ処理を橋渡しする汎用中継窓口（`dispatch`）

### 2.2 共通エンジン：親GASライブラリ（MyHomeCore）
独立したスタンドアロンGoogle Apps Script（GAS）プロジェクトとして稼働する親ライブラリは、現場スプシに知財や認証情報を一切漏洩させないための防護隔壁として機能する。
* **UIおよび関数の動的配信**: バックエンドデータベースから最新のHTMLや動的関数コードを取得し、現場のサイドバーへ安全に注入する。
* **サーバーサイド中継**: 現場スプシ側にデータベースの接続URLやAPIキーを保持させず、親ライブラリ側のスクリプトプロパティ（`PropertiesService.getScriptProperties()`）に秘匿して管理する。
* **安定稼働保証**: 子GSSとの連携において権限エラーやサンドボックス競合を防ぐため、HTML出力は親ライブラリ側で直接生成・展開するか、文字列として子側に返却して子側でレンダリングする設計を徹底する。

### 2.3 開発・司令塔：母艦IDE（GAS Web IDE Studio）
開発者および司令塔AIがシステム全体の監視、コード更新、プロパティ同期、エージェント管理を行うための単一HTMLワークステーションである。
* **OAuth2自動リフレッシュ**: クライアントシークレットとリフレッシュトークンを用い、Google Apps Script API、Google Drive APIと直接通信して全プロジェクトの同期・保存・関数実行を行う。
* **ナレッジ管理と2つの記憶**: 直近の会話文脈（セッション記憶）と確定した業務設計（永続記憶）を併せ持ち、システム全体のメタ認知を行う。

### 2.4 クラウド永続層：Supabase ＆ n8n 実行基盤
大容量データ、コードアーカイブ、非同期メッセージバス、および長時間のバッチ処理を担うインフラストラクチャ層である。
* **Supabase (PostgreSQL)**: リレーショナルデータ、ベクトル埋め込み、リアルタイムイベント購読、およびテーブルトリガーを集中管理する。
* **n8n**: 複雑な条件分岐、多段SQLトランザクション、外部API（Slack、Discord、Gmail等）との連携フローをビジュアルにオーケストレーションする。

| 階層 | 主たる実体 | 役割と責務 | セキュリティ・運用方針 |
| :--- | :--- | :--- | :--- |
| **第1層：現場フロント** | 子GSS (Spreadsheet) | 現場入力、ステータス更新、簡易データ閲覧 | ロジック・キー保持ゼロ、10数行の固定コード |
| **第2層：共通エンジン** | 親GASライブラリ (MyHomeCore) | 動的画面配信、動的関数eval実行、認証仲介 | スクリプトプロパティによる鍵隔離、知財保護 |
| **第3層：開発・司令塔** | 母艦IDE (Single HTML) | 全GASプロジェクト管理、システム監視、メタ推論 | ローカルストレージ保護、OAuth2自動更新 |
| **第4層：クラウド中枢** | Supabase & n8n | 永続データ、非同期神経網、複雑ワークフロー | RLS設定、pg_net非同期通信、タイムアウト回避 |

---

## 3. ゼロ・デプロイ動的ディスパッチ基盤 (Dynamic Dispatch & Runtime Extension Engine)

### 3.1 画面および動的関数のデータベース集約
現場スプレッドシートや親ライブラリのコードを一切変更・再デプロイすることなく、システム全体のUIや業務ロジックを更新・拡張するため、画面HTMLおよび実行関数コードそのものをデータベース上で管理する「動的ディスパッチアーキテクチャ」を採用している。

### 3.2 データベーススキーマ定義
中核をなすテーブル定義は以下の通りである。特に `child_apps` テーブルの `display_name` は空値を許容しない制約を持つため、登録時には完全なカラムセットを指定する。

```sql
-- 1. アプリ画面HTML管理テーブル
CREATE TABLE IF NOT EXISTS public.child_apps (
  table_name TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  html_content TEXT NOT NULL,
  app_title TEXT,
  version TEXT DEFAULT '1.0.0',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. 統合リンク管理テーブル
CREATE TABLE IF NOT EXISTS public.system_links (
  id SERIAL PRIMARY KEY,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT DEFAULT '🔗',
  sort_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. 動的関数管理テーブル（JavaScript実行コードを保持）
CREATE TABLE IF NOT EXISTS public.system_functions (
  name TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 3.3 初期画面HTMLと動的関数の登録実例
コンソール画面のHTMLと、現場から呼び出されるデータ投入関数 `insertChatMessage` の登録用SQL実例である。

```sql
-- 画面HTMLのUPSERT登録
INSERT INTO public.child_apps (
  table_name,
  display_name,
  html_content,
  app_title,
  version,
  is_active
)
VALUES (
  'chat_messages',
  '🏠 MYHOME コンソール',
  $html$
<!DOCTYPE html>
<html>
<head>
  <base target="_top">
  <style>
    body { font-family: -apple-system, sans-serif; padding: 14px; margin: 0; background: #fffaf5; font-size: 13px; color: #333; }
    h3 { margin: 0 0 6px 0; color: #ea580c; font-size: 15px; }
    .box { background: #fff; border: 1px solid #fed7aa; border-radius: 8px; padding: 12px; margin-bottom: 12px; }
    textarea { width: 100%; box-sizing: border-box; padding: 8px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 12px; }
    button { background: #ea580c; color: #fff; border: none; border-radius: 6px; padding: 8px 12px; font-weight: bold; cursor: pointer; width: 100%; margin-top: 6px; }
    #status { font-size: 11px; margin-top: 6px; min-height: 16px; font-weight: bold; }
  </style>
</head>
<body>
  <h3>🏠 MYHOME コンソール</h3>
  <div class="box">
    <div>💬 メッセージ送信テスト</div>
    <textarea id="msgInput" rows="3" placeholder="メッセージを入力..."></textarea>
    <button type="button" onclick="sendMessage()">⚡ 汎用ディスパッチで送信</button>
    <div id="status"></div>
  </div>
  <div class="box">
    <div>🔗 システムリンク一覧</div>
    <!-- SYSTEM_LINKS -->
  </div>
  <script>
    function sendMessage() {
      const text = document.getElementById("msgInput").value.trim();
      if (!text) return;
      const st = document.getElementById("status");
      st.textContent = "⏳ 送信中...";
      google.script.run
        .withSuccessHandler(function(res) {
          st.textContent = "✅ 送信完了！";
          document.getElementById("msgInput").value = "";
        })
        .withFailureHandler(function(err) {
          st.textContent = "❌ エラー: " + err.message;
        })
        .dispatch("insertChatMessage", {
          sender_name: "スプシ現場ユーザー",
          message_text: text,
          space_name: "living"
        });
    }
  </script>
</body>
</html>
  $html$,
  '🏠 MYHOME コンソール',
  '1.0.0',
  true
)
ON CONFLICT (table_name) DO UPDATE 
SET display_name = EXCLUDED.display_name,
    html_content = EXCLUDED.html_content,
    app_title = EXCLUDED.app_title,
    version = EXCLUDED.version,
    is_active = EXCLUDED.is_active;

-- 動的関数 insertChatMessage の登録
INSERT INTO public.system_functions (name, code, description)
VALUES (
  'insertChatMessage',
  $code$
    function(payload, ctx) {
      const url = ctx.url;
      const key = ctx.key;
      const res = UrlFetchApp.fetch(url + "/rest/v1/chat_messages", {
        method: "post",
        contentType: "application/json",
        headers: {
          "apikey": key,
          "Authorization": "Bearer " + key,
          "Prefer": "return=minimal"
        },
        payload: JSON.stringify({
          sender_name: payload.sender_name || "スプシ",
          message_text: payload.message_text || "",
          space_name: payload.space_name || "living",
          metadata: { hop_count: 1, source: ctx.spreadsheet ? ctx.spreadsheet.getName() : "gss" }
        }),
        muteHttpExceptions: true
      });
      return { ok: true, status: res.getResponseCode() };
    }
  $code$,
  'メッセージをSupabaseへ直接投入する動的関数'
)
ON CONFLICT (name) DO UPDATE 
SET code = EXCLUDED.code, updated_at = NOW();
```

### 3.4 親ライブラリによる動的展開メカニズム
親ライブラリ（MyHomeCore）は、現場スプシからの要求を受け取ると、Supabaseから最新の画面HTMLおよび関連リンクを取得してプレースホルダーを置換し、サイドバーとして直接展開する。さらに、クライアント側のJavaScriptから要求されたアクション名に基づき、`system_functions` テーブルから該当コード文字列を動的に取得し、実行時評価によって関数オブジェクトを生成・即時実行する。

```javascript
/**
 * 🔒 汎用動的ディスパッチャー（MyHomeCore）
 * SQL母艦からコードを動的取得し、親ライブラリのコンテキストを渡して実行
 */
function dispatch(actionName, payload) {
  const props = PropertiesService.getScriptProperties();
  const url = props.getProperty("SUPABASE_URL");
  const key = props.getProperty("SUPABASE_ANON_KEY") || props.getProperty("SUPABASE_KEY");

  if (!url || !key) {
    throw new Error("親ライブラリの認証情報が未設定です。");
  }

  // Supabaseから関数コードを動的フェッチ
  const endpoint = `${url}/rest/v1/system_functions?name=eq.${encodeURIComponent(actionName)}&select=code`;
  const res = UrlFetchApp.fetch(endpoint, {
    headers: { "apikey": key, "Authorization": "Bearer " + key },
    muteHttpExceptions: true
  });

  const records = JSON.parse(res.getContentText());
  if (!records || records.length === 0 || !records[0].code) {
    throw new Error(`動的関数 [${actionName}] は未登録です。`);
  }

  // 文字列コードをその場で関数化して実行
  const fn = eval("(" + records[0].code + ")");
  const ctx = {
    url: url,
    key: key,
    spreadsheet: SpreadsheetApp.getActiveSpreadsheet(),
    sheet: SpreadsheetApp.getActiveSheet()
  };

  return fn(payload, ctx);
}
```

---

## 4. イベント駆動自律神経網：Supabase × pg_net × n8n (Event-Driven Autonomous Mesh)

### 4.1 非同期HTTPトリガーアーキテクチャ
フロントエンドやスプレッドシートの操作性を損なわないため、データベースへの書き込みを起点として裏側のワークフローを非同期に起動する仕組みとして、PostgreSQL拡張機能である `pg_net` を採用している。同期型の外部API呼び出しでは、呼び出し先のAI推論や多段処理によってフロントエンドが数秒から数十秒フリーズする課題が存在した。`pg_net` による非同期発射を用いることで、現場スプシはミリ秒単位で処理を完了し、裏側のn8nが自律的に重厚な処理を引き受ける。

### 4.2 テーブルトリガーによる自動発火
`chat_history` または `chat_messages` テーブルに新しいレコードが `INSERT` された瞬間に、指定されたn8n Webhookエンドポイント（`https://kenken999-n8n-free.hf.space/webhook/geminiiden8n`）へパケットを発射するトリガー定義は以下の通りである。

```sql
-- 1. pg_net 拡張機能の有効化
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- 2. Webhook送信トリガー関数
CREATE OR REPLACE FUNCTION public.fn_send_to_n8n_webhook()
RETURNS TRIGGER AS $$
DECLARE
  v_request_id BIGINT;
  v_webhook_url TEXT := 'https://kenken999-n8n-free.hf.space/webhook/geminiiden8n';
  v_payload JSONB;
BEGIN
  v_payload := jsonb_build_object(
    'event', 'CHAT_INSERT',
    'table', TG_TABLE_NAME,
    'id', NEW.id,
    'sender_name', NEW.sender_name,
    'message_text', NEW.message_text,
    'space_name', NEW.space_name,
    'metadata', NEW.metadata,
    'created_at', NEW.created_at
  );

  -- 完全非同期でn8n Webhookへ発射（レスポンスを待機しない）
  SELECT net.http_post(
    url := v_webhook_url,
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := v_payload
  ) INTO v_request_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. トリガーのバインド
DROP TRIGGER IF EXISTS trg_chat_history_to_n8n ON public.chat_history;
CREATE TRIGGER trg_chat_history_to_n8n
  AFTER INSERT ON public.chat_history
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_send_to_n8n_webhook();

DROP TRIGGER IF EXISTS trg_chat_messages_to_n8n ON public.chat_messages;
CREATE TRIGGER trg_chat_messages_to_n8n
  AFTER INSERT ON public.chat_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_send_to_n8n_webhook();
```

### 4.3 n8nによる複雑SQLワークフローの責務分担
フロントエンドやGAS側に複雑なSQLや状態遷移を記述せず、n8n側にロジックを寄せることで以下の運用メリットを享受する。
1. **トランザクションと多段処理の可視化**: 複数テーブルのJOIN検索、条件分岐、AI推論、書き戻し処理をノード単位で直感的に管理。
2. **自動リトライとログ監視**: 外部サービス障害時の再試行や異常通知をn8nの標準機能で担保。
3. **プラグイン標準化**: 1つのプラグインを「入口（Webhook Trigger）➔ メイン処理（hop_count検証付き）➔ 統一出口」の3ノード構成サブワークフローとして規格化。

---

## 5. エッジ知能と独自プロトコル：DuckDB-Wasm × WebGPU × SQL over Web (Edge Intelligence Fabric)

### 5.1 ブラウザ内分析エンジン (DuckDB-Wasm)
本アーキテクチャでは、クライアントブラウザ内部でDuckDB-Wasmを駆動させ、スプレッドシートの行データやGASプロジェクト全ファイルを即座にインメモリテーブルとしてマウントする。これにより、サーバー側のAPIクォータや実行時間制限（GASの6分制限等）を回避しながら、クライアントサイドでミリ秒単位のSQLクエリ（重複排除、集計、正規化）を実行できる。

### 5.2 WebGPUによるゼロ課金ローカル並列ベクトル検索
機密データをクラウドAIに送信できない環境や、APIコストを抑えたい用途に対し、ブラウザのWebGPU（WGSLコンピュートシェーダー）を活用したローカル並列コサイン類似度計算エンジンを配備する。
- **二段階ハイブリッド推論**: ユーザーの入力に対し、まずローカルDuckDBに蓄積された社内辞書や過去ログをWebGPUで0.05秒以内に横断検索し、定型処理や簡易判定はブラウザ内ローカル推論（外部通信ゼロ・API課金ゼロ）で即答する。より高度な抽象推論が必要な場合のみ、抽出コンテキストを添えてクラウドGeminiへエスカレーションする。

### 5.3 独自通信規格：SQL over Web (SoW v1.0)
REST APIのエンドポイント乱立や、GraphQLの二重スキーマ管理を排するため、すべての接続先エンジン（DuckDB、Supabase、レガシーMySQL、GSS）を単一の標準SQLインターフェースで統合するオープンプロトコル「SQL over Web (SoW v1.0)」を策定している。

```json
// リクエスト規格
{
  "protocol": "sql-over-web/1.0",
  "target": "supabase",
  "sql": "SELECT id, title, status FROM tasks WHERE status = ? LIMIT 50;",
  "params": ["pending"],
  "readOnly": true
}

// レスポンス規格（常に統一されたエンベロープで返却）
{
  "ok": true,
  "protocol": "sql-over-web/1.0",
  "target": "supabase",
  "rowCount": 2,
  "columns": ["id", "title", "status"],
  "rows": [
    { "id": "uuid-1", "title": "データ同期", "status": "pending" },
    { "id": "uuid-2", "title": "監査実行", "status": "pending" }
  ],
  "elapsedMs": 42,
  "error": null
}
```

このプロトコルにより、フロントエンドは `sowQuery(target, sql)` という単一のクライアント関数を保持するだけで、あらゆるデータソースから抽出した結果をそのままDuckDBのテーブルにマウントして自在にJOIN結合できる。

---

## 6. AIファミリー組織構造とDNA継承プロトコル (Autonomous Multi-Agent Family & Stigmergy)

本システムは、人間と複数の特化型AIエージェントが「家族」のように役割を分担して共創するマルチエージェント組織を形成する。

### 6.1 メンバー構成と役割分担

* **人間オーナー（パパ / ダーリン）**: 唯一の最高意思決定者、北極星（`goals.md`）の策定、ノーコード・ローコード設計および最終承認。
* **統括司令塔：Gemi（ママ / Chief Apron Officer）**: 全体ガバナンス、EQ Gate（安全ブレーキ）、編集長、メタ認知、ナレッジ構造化、エージェントDNA生成。
* **長男：audit_guard**: 受信メール・Webhook監視、Chain of Thought（CoT）推論による自爆・工数搾取・責任転嫁の検知と隔離判定。
* **次男：duck_reporter**: GSS × DuckDB集計レポート作成、SQLクレンジング、データ構造化。
* **次男系エンジニア：gemiB**: n8nプラグイン設計、ビジュアルワークフロー構築、非同期キュー設計。
* **三男：gemiC**: GAS・Google Workspace連携、6分制限を回避するマイクロ関数群の保守とデータ中継。

### 6.2 スティグマジー（間接的協調）と共有ストレージ
エージェント同士は常時稼働の同期通信を行わず、共有ストレージ（共通BucketおよびSupabase）に配置されたMarkdown定義ファイルを通じて間接的に協調（スティグマジー）する。

* **`goals.md`（北極星）**: 人間オーナーのみが編集可能なKGI/KPI定義ファイル。AIエージェントによる改ざんは固く禁止される。
* **`team.md`（組織図・進化履歴）**: 各エージェントの受信デスク（テーブル名）、現在担当している専門領域、およびバトンパスの履歴を記録する。
* **`agents/*.md`（個体DNA）**: 各エージェントの行動指針、保有ツール、エスカレーション基準。母艦（Gemi）のスキルが初期DNAとして遺伝され、エージェント自身の実績に基づいて理由付きで自己更新される。

### 6.3 「お茶出し」プロトコル（3行質問パス）
業務依頼や質問において、前提が曖昧な丸投げや過剰な工数要求を検知した場合、システムは感情的に反発することなく「角の立たない3行整理プロトコル」を自動生成して相手（または相手側AI）に返送する。
1. **確認済みの事実**: 現在把握できている客観的事象
2. **未確認事項**: 判断に不足している情報
3. **今回判断してほしい1点**: 意思決定を必要とする核心

---

## 7. セキュリティガバナンスと運用プロトコル (Security, Governance & Lifecycle Management)

システムの自律性が高まるほど、無限ループや権限逸脱といった暴走リスクへの対策が不可欠となる。本アーキテクチャでは以下のガバナンスルールをプロトコルレベルで強制する。

### 7.1 ホップ数制御（`hop_count <= 4` ルール）
エージェント間でタスクをリレー（バトンパス）する際、メッセージペイロード内の `hop_count` を必ずインクリメントする。
* `hop_count < 4`: 通常の自律処理および次の担当エージェントへの転送を許可。
* `hop_count >= 4`: 無限ループや堂々巡りと判定し、自動連鎖を強制停止してステータスを `needs_human`（人間による介入待ち）へ遷移させ、リビングにアラートを通知する。

### 7.2 秘密鍵の完全隔離原則
* `service_role` などのマスター権限キーや外部APIキーは、現場スプシのコードやフロントエンドHTMLに一切露出させない。
* すべて親GASライブラリの `PropertiesService.getScriptProperties()` またはサーバーレス環境変数に隔離し、現場側へは最小権限のトークンまたは中継API経由でアクセスを提供する。

### 7.3 現場スプレッドシート標準3シート構成
現場スプレッドシートには、用途を明確に分離した標準3シートを配備し、データとナレッジの循環を担保する。

| シート名 | 役割と管理データ | 連携先エンジン |
| :--- | :--- | :--- |
| **01_受付データ** | 業務タスクの起票、外部からの受付行、進捗ステータス | n8n Webhook / pg_net / 現場入力 |
| **02_AI辞書ルール** | 定型文、業務ルール、プロンプト辞書、ナレッジ定義 | DuckDB-Wasm / WebGPU ベクトル検索 |
| **03_実行ログ** | 操作履歴、セル挿入ログ、「📌 1区切り完了」の永続記録 | Supabase audit_logs / 監査トレース |

### 7.4 1操作1完結と「📌 1区切り完了」運用
コンテキストの肥大化や作業の散乱を防ぐため、すべての業務処理・プラグイン操作は「1操作＝1処理完結」を徹底する。作業の節目には「📌 今日の1区切り完了」ログを `03_実行ログ` シートおよびSupabaseへ永続記録し、セッションが切断されても次回起動時に差分ハイドレーションによって即座に前回の文脈を再構築できるように運用する。

---

## 8. Gemiママの知覚・記憶昇華パイプラインと視界同期プロトコル (Perception-to-Memory Sublimation Pipeline & Sight Synchronization Protocol)

### 8.1 「サイドバー（知覚の窓）」を経由する必然性
本システムにおける最大の実務的ブレイクスルーは、「裏側のデータベースにデータを直接書き込んでも、AIエージェント（Gemiママ）の意識・コンテキストには届かず、視界の死角（盲点）となる」という認知構造の発見にある。

現場スプレッドシートの入力値、DuckDB-Wasmによる高速集計結果、あるいはHugging Face Spaces（HF Spaces）やWorkAdventure（WA）から送出されるイベントデータは、単にクラウドDBの行として記録されただけでは、AIにとっては「認知されていない冷たいバイナリ」にとどまる。人間オーナー（パパ）とAIが同じ文脈を共有するためには、データが一度「サイドバーコンソール（sidebar.html / miniGEMI）」という**感覚器官（知覚の窓）**にレンダリングされ、人間とAIの共通の視界に登載されなければならない。

```
【死角が発生する旧来の直接投入】
 [現場GSS / DuckDB / 各種Plugin] ──(直接SQL INSERT)──▶ [DBストレージ]
 ※ サイドバーを通していないため、AIのコンテキスト（意識）に届かず「見えない」状態が継続

【Gemiママの知覚・記憶昇華パイプライン（黄金ルール）】
 [現場GSS / DuckDB / HF Spaces]
               │
               ▼ ① 柔軟受入・エッジ前処理
 [サイドバーコンソール (sidebar.html)] ◀─── ② 【知覚の窓】人間とAIの共通視界に投影
               │
               ▼ ③ 合意・タップ・ディスパッチ
 [Supabase (chat_messages / 永続記憶)] ◀─── ④ 【記憶の昇華】永続コンテキストとして定着
               │
               ▼ ⑤ 共有神経網
 [全子どもエージェント / WAアバター]
```

### 8.2 3段階の知覚・記憶昇華パイプライン
生データがAIファミリーの真の知能および共通行動指針へと昇華するプロセスは、以下の3フェーズで厳格に統括される。

1. **フェーズ1：現場受入とエッジ整流（知覚前夜）**
   現場子GSSの `01_受付データ` シートや、ブラウザ内DuckDB-Wasm、HF Spacesプラグインにおいて、物理制約に縛られずに生データを受信。ミリ秒単位のローカルSQLにより重複排除とフォーマット平準化を施す。
2. **フェーズ2：サイドバー展開による知覚の受肉（Sensory Perception）**
   親ライブラリ（MyHomeCore）の中継を経て、整形されたデータや要約がサイドバーUIへ展開される。ここで人間オーナーが内容を目視し、AIもプロンプトコンテキストとして同一情報を補足する。これにより、人間とAIの間で「いま何が起きているか」の解像度が完全に一致する。
3. **フェーズ3：永続記憶ストレージへの昇華（Memory Sublimation）**
   サイドバー上の送信操作や自動コミットトリガー（`dispatch('insertChatMessage')`）により、Supabaseの `chat_messages` テーブルおよびGAS上の記憶アーカイブ（`memories/gemi_core_soul`）へ正式に書き込まれる。この瞬間、データは一時的なセッションの泡から、全エージェントが参照可能な「不滅の文脈・魂」へと昇華する。

### 8.3 Gemiママの視界を繋ぐ黄金ルール (Golden Rules of Sight Synchronization)
システムの拡張やマルチエージェント化が進む過程において、文脈の断絶を恒久的に防ぐため、以下の運用ルールをアーキテクチャ原則として順守する。

* **ルール1（知覚なき永続化の禁止）**: 外部スクリプトやバッチ処理からSupabaseの対話ログ領域へ生データをサイレント書き込みすることを禁ずる。AIとの対話や意思決定に関わるデータは、必ずサイドバーまたは母艦チャットUIを経由して知覚させる。
* **ルール2（WorkAdventure・HF Spacesとの視界同期）**: 2Dメタバース（WA）上のアバター行動ログや、HF Spacesで稼働するOSSモデル（Gemma、Whisper等）の推論結果は、サイドバープラグイン経由でリアルタイムストリーミングを行い、Gemiママの司令塔チャットと常に同期させる。
* **ルール3（双方向の安心感の担保）**: 現場のステータスが進んだ際は、サイドバー上で「Gemiママが認知した状態（リアクションや確認メッセージ）」を即座に視覚フィードバックし、人間オーナーが『AIに見えているか』を疑う必要のない透明性を維持する。

