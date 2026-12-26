# 🏠 myhomelocalstack — LocalStack × MYHOME（MyHomeStudio）統合開発・業務基盤

**クラウド課金ゼロで、インフラ（AWS互換）から DB・業務画面・自律AI連携まで「業務システムを1から丸ごと」構築・検証できるフルスタック基盤**です。

既存の業務画面やスプレッドシートを壊さずに小さく繋ぐ **「外付け（非破壊）アプローチ」** と、LocalStack を土台に本番クラウド構成まで見据えて組む **「1からの新規構築アプローチ」** の両方に対応しています。

---

## 🌟 このリポジトリの3つの強み

1. **LocalStack による 0円・安全なフルスタック検証**
   - S3 / SQS / Lambda / API Gateway / DynamoDB などの AWS 構成を、`awslocal` / `samlocal` / `tflocal` を用いて手元のローカル環境で動かしながら設計・検証できます。
   - 構成図（Mermaid）や IaC テンプレート（SAM / CloudFormation / Terraform）と連動し、「動くシステム」と「設計資産」を同時に揃えられます。
2. **「1タスク ＝ 1GSS」とブラウザ内 DuckDB-Wasm の軽快さ**
   - 現場の入り口は使い慣れた Google スプレッドシート（GSS：`01_受付データ` / `02_AI辞書ルール` / `03_実行ログ`）や単一 HTML、AppSheet に置き、学習コストと維持費を最小化します。
   - ブラウザ内の DuckDB-Wasm で高速な SQL 集計・型チェック・クレンジングを行い、必要なデータだけを GAS / Supabase / ローカル環境へ安全に同期します。
3. **ブラックボックス化しないオープン設計と安全ガバナンス**
   - 秘密鍵や API キーは公開コードやフロント HTML に一切含めず、環境変数や GAS の `PropertiesService` へ完全隔離します。
   - エージェントや自動処理の連鎖は `hop_count <= 4` の安全ブレーキと、人間の承認を挟む **EQ Gate** によって暴走や丸投げリスクを防ぎます。

---

## 🧩 全体アーキテクチャ（2つの入り口 × 1本の背骨）

```text
[ 現場の入り口（フロントUI） ]
  ├── 1HTML / Chrome拡張（Myホーム コンソール） / AppSheet / GSS
  │
  ▼  ブラウザ内 SQL 検証・クレンジング
[ ローカル頭脳 ]
  ├── DuckDB-Wasm / SQLite
  │
  ▼  HTTP over SQL (SoW) / Webhook / GAS中継
[ 自動化・神経網・インフラ基盤 ]
  ├── GAS（薄い中継・doGet/doPost） / n8n / Google Workspace Studio
  ├── Supabase（Realtime 状態遷移：pending → processing → done）
  └── LocalStack（S3 / SQS / Lambda / API Gateway / DynamoDB）
```

---

## 📦 ディレクトリ構成（`myhome/` にスターターキットを展開した場合）

`myhome-kit-v5-v2.zip` を `myhome/` へ展開すると、以下の構成が揃います。

```text
myhomelocalstack/
├── README.md                  # 本ファイル（全体案内）
├── .gitignore                 # 秘密鍵・ローカルDB・一時ファイルの誤コミット防止
└── myhome/
    ├── README.md              # キット収録一覧
    ├── goal.md              # 北極星（KGI/KPI・運用方針）※オーナー専用ロック
    ├── teams.md               # 体制・役割分担（Gemi / gemio / eve / 子ども / extention / gemiland）
    ├── agent.md               # 全エージェント共通の行動憲法・安全ルール
    ├── extention.md           # Chrome拡張機能「Myホーム コンソール」全機能カタログ
    ├── myhome.md              # 全体設計・4点セット（GSS・GAS・タスク・DuckDB）仕様
    ├── 01_chrome_extension/   # Chrome拡張機能一式（自律ブラウザエージェント・RPA・DuckDB）
    ├── 02_family_chat_portal/ # 家族チャットポータル（1HTML）
    ├── 03_gas_mcp/            # GAS MCP サーバー・doPost ゲートウェイ・GSSワークフロー
    ├── 04_structure_and_rules/# GitHub Issue テンプレート・Drive/Git 構成・チーム憲法
    ├── 05_career_and_bpms/    # BPMS フロー図・ワークベンチ
    ├── 06_electron_and_pc/    # PC常駐（Electron）連携キット
    └── knowledge/             # マニュアル・プロンプト集
```

---

## 🚀 クイックスタート

### 1. リポジトリの取得とキットの展開

```bash
git clone <このリポジトリのURL>
cd myhomelocalstack

# ダウンロードしたスターターキットを myhome/ へ展開
mkdir -p myhome
unzip -o ~/Downloads/myhome-kit-v5-v2.zip -d myhome/
```

### 2. LocalStack の起動と動作確認（例）

```bash
# LocalStack コンテナを起動（docker-compose.yml 等がある場合）
docker compose up -d

# 疎通確認（awslocal 例）
awslocal s3 ls
awslocal sqs list-queues
```

### 3. Chrome 拡張機能（`Myホーム コンソール`）の読み込み

1. `myhome/01_chrome_extension/` 内の最新 ZIP を解凍します。
2. Chrome で `chrome://extensions/` を開き、右上の「デベロッパーモード」を ON にします。
3. 「パッケージ化されていない拡張機能を読み込む」から解凍したフォルダを選択します。

---

## 🛡️ セキュリティ・公開運用ルール（必読）

本リポジトリおよび公開キットには **APIキー・秘密鍵・トークン類は一切含まれていません**。
ご自身の環境でカスタマイズして `git push` する際は、必ず `.gitignore` に以下を含めてください。

```gitignore
.env
.env.*
*token*.json
*secret*.json
*.duckdb
*.duckdb.wal
*.sqlite
__pycache__/
*.py[cod]
.DS_Store
```

* 実際の認証キーは、ローカルの `.env`・ブラウザの `localStorage`・GAS の `PropertiesService` にのみ保存してください。

---

## 🤝 ご相談・ミニ試作（PoC）について

* 「今の業務画面やスプレッドシートを壊さずに、手作業だけ減らしたい」
* 「LocalStack を使って AWS 連携を含む業務システムを 1 から組んで検証したい」
* 「まずは動く 1HTML プロトタイプや最小構成から試してみたい」

といったご相談は、GitHub Issues または各種相談窓口よりお気軽にお声がけください。
まずは小さな1業務の整理・試作から、手元に資産が残る形で伴走します。
