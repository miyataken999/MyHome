# 🏠 MYHOME 基本セット（一般公開用スターターキット）

サーバー構築ゼロ・維持費ゼロから始められる、**生成AI業務支援・軽量RAG・外付けRPA・EQゲート・GSSサイドバー** のスターターセットです。

---

## 📦 ディレクトリ構成

```text
myhome-basic-kit-public/
├── README.md                        # 本ドキュメント
├── GIT_PUBLISH_GUIDE.md             # GitHub / GitHub Pages 公開手順
├── .gitignore                       # 機密ファイル除外設定
├── 01_1html_demo/
│   └── README.md                    # 1HTML統合デモの配置ガイド
├── 02_eq_gate_sample/
│   └── eq_gate_sample.xlsx          # EQゲート（業務リスク・誠実性検証）サンプル台帳
└── 03_gss_sidebar_gas_sample/
    ├── Code.gs                      # Google スプレッドシート用 GAS（標準3シート初期化・EQ判定・Colab連携雛形）
    ├── Sidebar.html                 # 右サイドバーUI（登録・EQ判定・辞書・Colabバトンタッチ）
    └── appsscript.json              # Apps Script マニフェスト
```

---

## 🚀 3ステップ導入フロー

1. **1HTML デモで動きを体験する（`01_1html_demo/`）**
   - Studio で生成された「MYHOME 基本セット（公開用 1HTML 統合デモ）」を `01_1html_demo/index.html` として配置すると、GitHub Pages 上でそのまま WebGPU・DuckDB風クレンジング＆RAG・RPA簡易デモ・WebRTC画面共有＆画像分析・音声入力・右下GenAIチャットを体験できます。
2. **EQゲート サンプル台帳を確認する（`02_eq_gate_sample/eq_gate_sample.xlsx`）**
   - 案件や問い合わせ文面に対して「丸投げ・仕様未定・危険操作」を事前検知し、AI推論ログと人間確認の一致率を数式で自動集計するテンプレートです。
3. **GSSサイドバー GAS をスプレッドシートへ導入する（`03_gss_sidebar_gas_sample/`）**
   - 新規または既存の Google スプレッドシートで `拡張機能 > Apps Script` を開き、`Code.gs`・`Sidebar.html`・`appsscript.json` を貼り付けます。
   - スプレッドシートを再読み込みすると上部メニューに **`🏠 MYHOME`** が表示され、標準3シート（`01_受付データ` / `02_AI辞書ルール` / `03_実行ログ`）の自動初期化と右サイドバー起動ができます。
   - 重い Python 処理や大量データ整形が必要になった場合は、Apps Script の「スクリプトプロパティ」に `COLAB_WEBHOOK_URL` を設定することで Colab 等のバックエンドへ安全にバトンタッチできます。

---

## 🛡️ セキュリティと公開時の注意

- 本セットには API キー・パスワード・実在の個人情報は一切含まれていません。
- 外部エンドポイント URL や API キーを扱う際は、コード内に直書きせず必ず `ScriptProperties`（GAS）や環境変数に分離してください。
