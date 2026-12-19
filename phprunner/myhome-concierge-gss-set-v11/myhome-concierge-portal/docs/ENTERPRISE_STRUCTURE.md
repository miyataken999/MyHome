# 🏢 MYHOME 企業システム向け Git フォルダ構成ガイド

このリポジトリは、**「GitHub Pages でそのまま動くフロント玄関」** と **「PHPRunner / SQLite / GSS / GAS でそのまま使える業務・DB設計資産」** を 1 つのリポジトリで安全に管理・公開するための企業システム標準構成です。

---

## 📁 ディレクトリ構成と役割（WBS / 疎結合対応）

```text
myhome-concierge-portal/
├── index.html                          # 【玄関】GitHub Pages ルート / ポータル統合ハブ
├── README.md                           # リポジトリ全体説明・クイックスタート
├── .gitignore                          # 秘密鍵・トークン・ローカル一時ファイルの誤爆防止
│
├── pages/                              # 【フロント層】GitHub Pages 公開 1HTML 群（鍵ゼロ）
│   ├── myhome-house.html               #   🏠 2Dお家マップ（役割・ストーリー・導線）
│   ├── extension-playground.html       #   🧩 Extension Web体験版（左:画面 / 右:音声付きパネル）
│   ├── biz-solutions.html              #   💡 業務お悩み別解決一覧 ＆ GitHub Issue要望窓口
│   ├── myhome-join-eq.html             #   🚪 参加申し込み（ほっこり門番 EQ ゲート付き）
│   ├── concierge-public.html           #   🌐 公開・逆提案用コンシェルジュ
│   ├── concierge-full.html             #   🧭 オーナー用フル版コンシェルジュ
│   ├── gas-preview.html                #   ⚡ GAS版 UI プレビュー（16タブ＆質問ナビゲート）
│   ├── assets/                         #   🔊 共通UI資産（SVGアバター＆Web Speech音声）
│   └── demo/                           #   🧪 体験用デモHTML群（RPA / DuckDB / EQ）
│
├── data/                               # 【データ・DB層】SQLite / CSV / Excel / DuckDB DDL
│   ├── myhome_concierge.sqlite         #   🗄️ そのままDLして使える企業システム用 SQLite DB
│   ├── extension_features_master.csv   #   機能一覧マスタ（Extension 16タブ対応）
│   ├── extension_features_master.xlsx  #   GSS インポート用 Excel 雛形
│   ├── quick_questions.csv / .xlsx     #   目的別・質問ナビゲートマスタ（11問）
│   ├── biz_needs_issues.csv            #   業務お悩み別解決カタログ（9件）
│   └── schema_duckdb.sql               #   DuckDB-Wasm 用テーブル定義
│
├── gas/                                # 【サーバーレス連携層】Google Apps Script（PropertiesService管理）
│   ├── Code.gs                         #   doGet Web公開・GSSサイドバー・AppSheet Find中継
│   ├── index.html                      #   GAS Webアプリ / サイドバー用フロント HTML
│   └── appsscript.json                 #   マニフェスト（タイムゾーン・実行設定）
│
├── phprunner/                          # 【業務母体・設計層】PHPRunner × SQLite 導入ガイド
│   └── README_PHPRUNNER.md             #   ダウンロードした SQLite を開いて画面・API化する手順
│
└── docs/                               # 【設計・ガバナンス層】構成ルール＆セキュリティ指針
    └── ENTERPRISE_STRUCTURE.md         #   本ドキュメント
```

---

## 🛡️ 企業利用における 3 つの安全ルール

1. **秘密鍵・APIキーの完全隔離（鍵ゼロ公開）**
   * `pages/` および `gas/` の公開コードには、APIキーや `service_role` キー、個人トークンを一切含めません。
   * 認証情報が必要な場合は、GAS の `PropertiesService` またはブラウザの `localStorage` 等、利用者側の環境でのみ保持します。
2. **「公開フロント（GitHub Pages）」と「業務DB（SQLite / GSS / Supabase）」の疎結合**
   * フロントの 1HTML 群は URL リンク（`?embed=1` 等）で Google サイトや社内ポータルへ安全に埋め込めます。
   * 実データは手元の `SQLite`（PHPRunner）や社内 `GSS` に置くため、外部へ機密データを送信せずに運用・検証できます。
3. **後方互換パスの維持**
   * すでにポータルへ埋め込んだ `./pages/...` の URL を壊さないよう、公開 HTML はすべて `pages/` 配下に固定しています。
