# MYHOME コンシェルジュ ポータル（GitHub Pages & GSS/GAS セット）

フォルダごと GitHub にアップロードして **GitHub Pages** で即公開でき、あわせて **GSS（Google スプレッドシート）＋ AppSheet ＋ GAS** にもそのまま展開できる統合セットです。

## 📁 フォルダ構成

```text
myhome-concierge-portal/
├── index.html                  # ★ トップ玄関（各ページ・データ・GASコードへのナビ）
├── README.md                   # この説明書
├── pages/                      # 🌐 公開用 1HTML ページ群
│   ├── concierge-public.html   #    公開・逆提案用コンシェルジュ
│   ├── concierge-full.html     #    オーナー用フル版（比較表＆DuckDB対応）
│   └── gas-preview.html        #    GAS版 UI プレビュー
├── data/                       # 📊 GSS / AppSheet / DuckDB 用マスタ
│   ├── extension_features_master.csv
│   ├── extension_features_master.xlsx
│   └── schema_duckdb.sql
└── gas/                        # ⚡ Google Apps Script デプロイ用
    ├── Code.gs
    ├── index.html
    └── appsscript.json
```

## 🚀 GitHub Pages で公開する手順（3ステップ）

1. このフォルダ内のファイルをそのまま GitHub リポジトリへアップロード（Push）します。
2. GitHub リポジトリの **Settings → Pages** を開き、公開ブランチ（`main` / `/ (root)`）を選択して保存します。
3. 発行された URL（`https://<user>.github.io/<repo>/`）を開くと `index.html` がトップ玄関として表示され、`pages/` 内の各コンシェルジュ画面や `data/` の CSV にすべて相対リンクでアクセスできます。

## ⚡ GSS / GAS へ展開する手順

1. `data/extension_features_master.xlsx`（または `.csv`）を Google スプレッドシートへインポートし、シート名を `extension_features` にします。
2. スプレッドシートの **拡張機能 → Apps Script** を開き、`gas/Code.gs`・`gas/index.html`・`gas/appsscript.json` を貼り付けます。
3. 必要に応じてスクリプトプロパティに `APPSHEET_APP_ID` / `APPSHEET_ACCESS_KEY` を設定して Web アプリとしてデプロイします（未設定時は GSS シートから直接読み込みます）。
