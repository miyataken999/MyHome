# 🏠 MYHOME 拡張機能コンシェルジュ（GSS用セット）

GSS（Googleスプレッドシート）を機能一覧マスタの土台にし、AppSheet API v2 / GAS 中継経由で 1HTML コンシェルジュ（DuckDB-Wasm / SQL検索 / 右下ポップアップチャット / Mermaid図・リンク出力）へ接続するためのスターターセットです。

## 📁 同梱ファイル構成

```text
myhome-concierge-gss-set/
├── README.md                                  ← 本ガイド
├── 01_entrance_1html/                         ← 単体ブラウザでも動く1HTMLコンシェルジュ
│   ├── concierge_full.html                    ← ダーリン用フル版（公開版との機能比較＆DuckDB対応）
│   └── concierge_public.html                  ← 公開・逆提案用ポータル版
├── 02_gss_template/                           ← 機能一覧マスタ（大項目・中項目設計）
│   ├── extension_features_master.xlsx         ← Googleドライブへ上げてスプレッドシート化する用
│   ├── extension_features_master.csv          ← CSVインポート・DuckDB直接読込用（UTF-8 BOM）
│   └── schema_duckdb.sql                      ← DuckDB-Wasm テーブル作成SQL
└── 03_gas_app/                                ← GSSに紐づけて動かすGASWebアプリ＆サイドバー
    ├── Code.gs                                ← doGet / サイドバー表示 / AppSheet中継＆GSSフォールバック
    ├── index.html                             ← GAS直結版 1HTMLコンシェルジュ（右下チャット＋Mermaid）
    └── appsscript.json                        ← GASマニフェスト
```

## 🚀 導入手順（3ステップ）

1. **GSS 機能一覧マスタの作成**
   - `02_gss_template/extension_features_master.xlsx` を Google ドライブにアップロードし、Google スプレッドシートとして保存します（シート名 `extension_features` を維持してください）。
2. **GAS プロジェクトの配置**
   - スプレッドシートの「拡張機能」＞「Apps Script」を開き、`03_gas_app/Code.gs` と `03_gas_app/index.html`（ファイル名 `index`）を作成して貼り付けます。
   - そのままスプレッドシートを再読み込みすると「🏠 MYHOME コンシェルジュ」メニューからサイドバー起動できます。また「デプロイ ＞ 新しいデプロイ ＞ ウェブアプリ」で 1HTML ポータルとして公開できます。
3. **（任意）AppSheet API v2 経由でのロードに切り替える場合**
   - スプレッドシートから AppSheet アプリを作成し、AppSheet API を有効化します。
   - GAS の「プロジェクトの設定 ＞ スクリプトプロパティ」に `APPSHEET_APP_ID` と `APPSHEET_ACCESS_KEY` を登録すると、自動的に AppSheet 経由でデータを取得するようになります（未設定時は同じ GSS シートから直接取得します）。
