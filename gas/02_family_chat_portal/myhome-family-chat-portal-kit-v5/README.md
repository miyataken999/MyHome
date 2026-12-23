# MYHOME 家族の顔チャット — ポータル埋め込み用スターターキット（1GSS・1GAS・Git管理）

**1GSS ＋ 1GAS（1 `doGet`） ＋ 単一HTML ＋ Git管理** の最小構成で、Googleサイト（ポータル）へそのまま埋め込める「MYHOME 家族の顔チャット」管理用セットです。

## 📦 同梱ファイル構成

- `gas/Code.gs` : `doGet(e)`（Googleサイト埋め込み許可）、`onOpen()`、`showFamilySidebar()`、参加申込シート記録用関数
- `gas/index.html` : 単一HTML版「MYHOME 家族の顔チャット」（GitHub Pages でも GAS でもそのまま動作）
- `gas/appsscript.json` : Google Apps Script 標準マニフェスト（`Asia/Tokyo` / `V8`）
- `docs/supabase_schema.sql` : Supabase 連携用の最小テーブル定義（`agent_roles` / `family_join_requests` 等）
- `.gitignore` : 秘密鍵・環境変数・`.clasp.json` 誤コミット防止設定

## 🚀 クイックスタート（1GSS + 1GAS）

1. **Git で管理する**
   - この ZIP を展開したフォルダをそのまま Git リポジトリへ追加します（秘密鍵は一切含まれていません）。
2. **1GSS ＋ 1GAS を用意する**
   - Google スプレッドシートを 1 つ作成し、メニュー「拡張機能 ＞ Apps Script」を開きます。
   - `gas/Code.gs` と `gas/index.html`（ファイル名 `index`）を貼り付けます。
   - 必要に応じてプロジェクト設定から `appsscript.json` を反映します。
3. **Webアプリ（1 `doGet`）としてデプロイ**
   - 「デプロイ ＞ 新しいデプロイ ＞ ウェブアプリ」を選び、アクセス権を公開範囲に合わせて設定してデプロイします。
4. **Googleサイト（ポータル）へ埋め込む**
   - Googleサイトの「挿入 ＞ 埋め込み」から Web アプリ URL（または GitHub Pages に置いた `gas/index.html` の URL）を貼り付けます。

## 🔒 セキュリティルール

- Supabase の `service_role` キーや管理用 API キーは **Git や `index.html` に絶対に直書きしないでください**。
- 秘密鍵を使う場合は、GAS エディタの「プロジェクトのプロパティ ＞ スクリプト プロパティ（`PropertiesService`）」に保存してください。

## 🔄 同梱機能：案件システム用語 ⇄ MYHOME開発方法 対比表

- `gas/index.html` 内の「🔄 案件用語⇄MYHOME対比表」ボタンから、AWS / GCP（SAM / CloudFormation / Terraform 等）と MYHOME（AppSheet・GAS・GSS・1HTML・DuckDB・Google Workflow・Realtime DB）の対比表・PoC所要時間・サンプル会議シナリオをそのまま閲覧できます。
- AWS / GCP を否定するのではなく「逆もできる」前提で、**まずは PoC 段階を MYHOME で最速優先して確かめる**提案スタイルをそのままポータルで見せられます。

## 🏢 かたい案件向けセット：`aws-localstack/`（SQS + S3 + Lambda + CloudFormation）

- 「本番 AWS 構成も見たい」という案件向けに、`aws-localstack/` フォルダを同梱しています。
- **LocalStack でそのまま動く**（`docker compose up -d` → `bash test_localstack.sh`）ため、まずは 0 円の MYHOME PoC（`gas/`）を優先しつつ、必要に応じて本番 AWS 構成も同じ Git リポジトリで提示できます。
- *Q. LocalStack と本番の違いは？ → 「うちは金がないだけです！ 金ありゃ本番でやりますよｗ」*

- *Q. GAS の 6 分の壁はどうするの？ → 「必要になったら AWS でも GCP でも変換すればいいですよ！ ……それ以前に BPMS で業務フローとか揃ってるんですか？」（業務フローと状態遷移が揃っていれば、実行基盤は後から自在に差し替えられます）*

## 🚧 つまずき分析GSS × 📱 AppSheet API 連携（v5追加）

- Chrome拡張（v4.3.2+）の「📤 相談用ログをコピー」で出力したログを、ポータル内の **「🚧 つまずきGSS⇄AppSheet」** ドロワーに貼り付けて **「💬 実際のMYHOMEチャットに流す」** を押すと、AI家族が自動診断してリビングに会話として流れます。
-  の  を実行すると、・・ の標準3シートが自動生成されます。
- 詳しい設定手順は  を参照してください。
