# MyHome Googleサイト構築・Supabase Realtime神経網 統合仕様まとめ

MyHomeStudio（自律進化型パーソナルBPMS）を複数のメンバー（人間、Gemi、gemio、Gemma、各エージェント）で運用するためには、UIや3D・2D空間などの表現層を増やす前に、誰もが同じ順番で辿れる「ポータル玄関（Googleサイト）」と、すべての情報を1本で貫通させる「神経網（Supabase Realtime DB）」の仕様を最初に確定させる必要がある。本仕様書は、Googleサイトを先行構築するためのページ構成・埋め込み設計と、AI Studioや3D/2D空間連携の土台となるSupabase Realtime DBの中枢設計をまとめたものである。

---

## 1. なぜ「Googleサイト先行」と「Supabase Realtime DB」が背骨になるのか

AI Studio、3D空間（Geminiランド等）、2Dメタバース（WorkAdventure）、Googleスプレッドシート（GSS）など、多様な画面や実行環境が存在する中でシステムが破綻する最大の原因は、各環境が個別の通信方式（`doPost`、個別Webhook、同期ポーリング）乱立によって分断されることにある。これを防ぐため、MyHomeStudioでは「入口（Googleサイト）」と「神経網（Supabase Realtime DB）」の役割を明確に分離し、1本の軸として統一する。

> 骨格はBPMS（確かな仕組み・状態遷移）× 魂はEQ（あたたかい共感知能）。通信方式をSupabaseの単一神経網に統一し、表の入口はGoogleサイトとGSSに揃えることで、裏側の3D/2D空間やAI環境が入れ替わっても全体が壊れない構造を維持する。

以下の表は、従来の個別連携アプローチと、本仕様が採用する統合アプローチの対比である。

| 設計観点 | 従来の個別連携（破綻しやすい構成） | MyHome統合仕様（Googleサイト × Realtime HUB） |
| :--- | :--- | :--- |
| 現場の入口 | ツールごとにURLが散在し、手順が属人化 | **Googleサイト**に「順番の地図」と埋め込みUIを集約 |
| 通信・神経網 | `doPost` や個別Webhook、常時HTTPポーリングが混在 | **Supabase Realtime DB** 1本に統一（イベント駆動） |
| 空間UI（3D / 2D） | 空間ごとに常駐Botサーバーを立てて保守コスト増大 | 空間は「表現・居場所」に徹し、DBの `status` を読むだけ |
| 障害・スリープ耐性 | 1ノードが止まると連鎖エラーで全体が停止 | **スリープ許容**（未処理はDBキューに残り、起床後に再開） |

この分離により、AI Studio（gemio）や3D/2D空間側でどれほど表現がリッチになっても、データの真実とリアルタイム同期の要は常にSupabase Realtime DBが担うため、開発と運用の見通しが劇的に向上する。

---

## 2. Googleサイト（ポータル玄関）のページ構成と埋め込み設計

Googleサイトは、人間およびAIチームが迷子にならず同じ流れで業務と画面づくりを両立するための「総合玄関（ポータル）」として機能する。既存の運用実績（BPMCHAT構成）をベースに、以下の5つの主要カテゴリをナビゲーション階層として配置する。

### 2.1 標準ページ階層と役割

ポータルの見通しを良くし、1タスク＝1画面・1GSSの導線を明確にするため、トップページから目的の部屋へカードボタンで遷移できる構成を採用する。

| ページ階層 | 配置する主なコンテンツ | 連携先・参照リソース |
| :--- | :--- | :--- |
| **ホーム（総合案内）** | 全体コンセプト案内、順番の地図（`flow_map`）、各部屋へのリンクカード | GitHub（`myhome_today_photo_starter`） |
| **01_バーチャルオフィス** | 2D/3D空間への案内（本番オフィス WorkAdventure、開発中タウン HF Space） | `small-office` / HF Space URL |
| **02_業務スプレッドシート** | 業務台帳の運用ルール、母艦GSSリンク、Gemi自律サイドバー導入手順 | `today_log` GSS / 親GASライブラリ |
| **03_PLUGIN一覧** | 単一HTMLプラグインギャラリー（Canvas GSS風画面、DuckDB Navicat IDE、n8n、Supabase `exec_sql`） | 単一HTML群 / Supabase Dashboard |
| **04_家族エージェント** | 役割分担表（Gemiママ、gemio、Gemma、子どもたち）、共有DNA（`goals.md` / `team.md`） | `agent_roles` / 共有Bucket |
| **05_GitHub ＆ OSS** | ソースコード原本、課題・提案（Issues）への直結リンク | `miyataken999/MyHomeStudio` / `MyHome` |

### 2.2 Googleサイト埋め込み時の制約と「Canvas単一HTML」による解決

GoogleスプレッドシートをGoogleサイトへそのまま埋め込んだ場合、Apps Scriptで実装した「GSSサイドバー（GenAIチャットやDuckDB操作パネル）」が画面上に表示されないという制約がある。さらに、業務担当者にとってはAppSheetなどのノーコードツールの設定を覚えること自体がハードルになるケースも多い。

この制約を突破するため、Googleサイト内の業務ページ（`02_業務スプレッドシート` および `03_PLUGIN一覧`）には、**「左側にGSS風の表編集画面（Canvas）、右側にGenAIチャットとDuckDB SQLパネルを統合した単一HTML」**を埋め込みコードとして配置する。外部サイトをiframeで埋め込む際に `X-Frame-Options` 等で表示がブロックされる場合に備え、埋め込み枠の上部には必ず「別タブで開く」フォールバックボタンを併設し、画面が真っ白のまま放置されない設計とする。

---

## 3. Supabase Realtime DB 神経網の標準仕様

AI Studioや3D空間（Geminiランド等）、2Dメタバース（WorkAdventure）、単一HTML、GAS、Pythonのすべてが同じ現実を共有するため、Supabase（PostgreSQL + PostgREST + Realtime）を「戸籍・共通神経網・作業机」の絶対HUBとして定義する。

### 3.1 3つの必須テーブル群（戸籍・神経網・作業台）

システム全体を生命体モデルとして機能させるため、Supabase上に以下の3つのテーブル群を構築する。

1. **戸籍マスターテーブル（`agent_roles`）**: すべてのエージェントの識別子（`role_id` 主キー）、役割名（`role_name`）、主利用ツール（`target_tool`）、および行動指針となるシステムプロンプト（`system_prompt`）を中央管理する。`ON CONFLICT (role_id) DO UPDATE` により、コードを再デプロイせずにDB更新だけでエージェントの振る舞いを調整できる。
2. **家族共通神経網テーブル（`chat_messages` / `gemi_chat_bus`）**: 全体リビング（`living`）や各エージェント専用部屋（`room_{role_id}`）、業務ルーム（`myhome_main`）で交わされるメッセージ、ステータス（`pending` / `processing` / `done`）、メタデータ（`hop_count` 等）を統合管理するリアルタイムイベントバスである。
3. **個体別作業・監査テーブル（`audit_logs` / `task_queue` 等）**: 受信メールの安全性チェックやCoT（思考ログ）推論結果、業務タスクの進捗を永続化する専用作業台である。

以下は、設計仕様書に準拠したSupabase側の標準DDLおよびRealtimeパブリケーション登録SQLである。

```sql
-- 1. 戸籍マスター (agent_roles)
CREATE TABLE IF NOT EXISTS agent_roles (
  role_id TEXT PRIMARY KEY,
  role_name TEXT NOT NULL,
  target_tool TEXT,
  system_prompt TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. 家族共通神経網 (chat_messages) & インデックス
CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  space_name TEXT NOT NULL DEFAULT 'living',
  sender_name TEXT NOT NULL,
  message_text TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_space
  ON chat_messages(space_name, created_at DESC);

-- 3. Realtime パブリケーション登録
ALTER PUBLICATION supabase_realtime ADD TABLE chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE audit_logs;
```

### 3.2 WebSocket購読プロトコルとCanvas環境フォールバック

定期的なHTTPポーリングはAPI負荷とトークン浪費を招くため、本番環境および単体HTMLでは `@supabase/supabase-js` を用いたWebSocket購読（`postgres_changes` の `INSERT` / `UPDATE` イベント監視）を標準とする。待機中のCPU消費およびAPIトークン消費はゼロとなり、レコード挿入と同時に0ミリ秒でUIや空間側へイベントが伝播する。

```javascript
const channel = supabase
  .channel('myhome-realtime-room')
  .on('postgres_changes', {
    event: 'INSERT',
    schema: 'public',
    table: 'chat_messages',
    filter: 'space_name=eq.room_audit_guard'
  }, (payload) => {
    handleIncomingMessage(payload.new);
  })
  .subscribe((status) => {
    console.log(`Realtime接続ステータス: ${status}`);
  });
```

一方で、開発・検証時のサンドボックス環境（特定のCanvasプレビューや制限付きiframe内）では、セキュリティポリシーにより外部への `wss://` WebSocket接続がブロックされ `SecurityError` が発生する場合がある。そのため、クライアント実装には必ず**「WebSocket接続が利用不可または拒否された場合、エラーで停止せず自動的にREST APIの軽量取得（手動同期ボタンまたは安全間隔フォールバック）へ切り替えるガード」**を組み込む。

---

## 4. AI Studio（gemio）・3D/2D空間・DuckDBとの連動メカニズム

GoogleサイトとSupabase Realtime DBの2つを軸に据えることで、周囲のコンポーネント（AI Studioのgemio、3DのGeminiランド、2DのWorkAdventure、ブラウザ内DuckDB-Wasm）は無理なく疎結合に連携できる。

### 4.1 3D / 2D空間の「ステートレス操り人形師（Puppet Master）」設計

3D空間（Geminiランド等）や2Dメタバース（WorkAdventure）において、アバターごとに重たい常駐Botサーバーを立てると保守や復旧の負担が大きくなる。これを避けるため、空間側は**「Supabase Realtime DB（およびGSS）の `status` 列を空間座標にマッピングするだけの薄い表現層」**として設計する。

1. 業務データやチャット行の `status` が `未着手`（`pending`）になると、アバターは受付デスク座標へ移動する。
2. `作業中`（`checking`）に遷移すると、解析・確認コーナーへ移動する。
3. `確認待ち` や `完了`（`done`）になると、ホワイトボード前へ移動して吹き出しや通知を表示する。

これにより、3D空間であっても2D空間であっても、裏側の神経網（Supabase Realtime DB）の仕様を一切変えることなく同じ動作を再現できる。

### 4.2 ローカル頭脳（DuckDB-Wasm）とクラウド記憶のハイブリッド分担

ブラウザ上で動く単一HTML（Canvas）にはDuckDB-Wasmを搭載し、初回ロード時にSupabaseやGSSから直近の必要データだけを取得してローカルテーブルへマウントする。

- **ローカルDuckDB-Wasmの役割**: 0.05秒の高速SQL集計、インラインCRUD編集、キーワード一致による最小コンテキスト抽出（例：直近LIMIT 5件）を担い、LLMへ渡すトークン肥大化を防ぐ。
- **Supabase Realtime DBの役割**: 確定した変更の非同期POST保存、他メンバーや他空間（3D/2D/GAS/Python）へのリアルタイムイベント配信、および全体履歴の永続化を担う。

---

## 5. 構築・公開の標準ステップと運用ガバナンス

仕様を確定したうえで、以下の手順に沿ってGoogleサイトとSupabase Realtime基盤を段階的に立ち上げる。

### 5.1 立ち上げ標準ステップ

1. **スターター原本の確認（GitHub & Excel）**: リポジトリ（`myhome_today_photo_starter`）およびスターターExcel（`today_log` と `flow_map` の2シート構成）を基準データとして確認し、Googleドライブへ取り込んでGSS化する。
2. **Supabase Realtimeの開通**: Supabase SQL Editorで `agent_roles`、`chat_messages`、`audit_logs`（および `exec_sql` RPC関数）を作成し、`supabase_realtime` パブリケーションへの追加を完了させる。
3. **Googleサイトの骨格作成**: BPMCHAT標準構成（ホーム〜05_GitHub＆OSS）のページ枠を作成し、ホームに `flow_map` の順番に沿ったリンク一覧を配置する。
4. **Canvas単一HTMLの埋め込みとテスト**: 業務ページに「GSS風表＋右側GenAI＆DuckDB」単一HTMLを埋め込み、Supabase Realtime経由で `status` 更新が他画面・空間側へ即時反映されることを1件テストする。

### 5.2 絶対に守るべき3つの運用ガバナンス

自律エージェントや複数の環境がRealtime DBで繋がる環境では、無秩序な連鎖を防ぐための安全装置が不可欠である。

- **ホップ数制限（`hop_count <= 4`）**: エージェント間でタスクやメッセージをバトンパスする際は、メタデータ内の `hop_count` を加算し、4ホップに到達した時点で自動連鎖を強制停止して人間（オーナー）へエスカレーションする。
- **秘密鍵の厳格隔離**: `service_role` キーやAPIシークレットは、Googleサイトに埋め込む公開HTMLやGitHubのコードへ絶対に直書きしない。サーバー側処理はGASの `PropertiesService.getScriptProperties()` に閉じ込め、ブラウザ側UIは公開用Anonキーまたはユーザーごとの `localStorage` 設定経由で接続する。
- **1クリック1処理と一区切りの徹底**: 自動ループによるAPIクォータ浪費を防ぐため、ユーザー操作単位（1クリック＝1処理）を基本とし、無理に全自動を詰め込まずに業務と生活の余白を保つ。
