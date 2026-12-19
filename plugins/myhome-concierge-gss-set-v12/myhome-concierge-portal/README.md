# 🏠 MYHOME 企業システム ＆ コンシェルジュ 公開ポータル

GitHub へフォルダごとアップロードするだけで **GitHub Pages（Webフロント玄関）** としてそのまま公開でき、さらに **SQLite DB（PHPRunner用）・GSSマスタ・GASコード** を一式で持ち帰って動かせる統合パッケージです。

---

## 🚀 まず触ってみる（公開ポータルページ）

GitHub Pages を有効にすると、ルート `index.html` から以下のページへ相対リンクで移動できます。

* **`index.html`** — ポータル玄関（2Dお家・全16タブガイド・SQLiteダウンロード・フォルダ構成）
* **`pages/myhome-house.html`** — 🏠 2Dお家マップ（家族・仲間キャラクターから各機能へ案内）
* **`pages/extension-playground.html`** — 🧩 Extension Web 体験版（左で操作・右で音声付きAI相談）
* **`pages/biz-solutions.html`** — 💡 業務のお悩み別 解決一覧 ＆ 🐙 GitHub Issue 要望フォーム
* **`pages/myhome-join-eq.html`** — 🚪 MYHOME 参加申し込み（ほっこり門番 EQ ゲート付き）
* **`pages/gas-preview.html`** — ⚡ 16タブ別機能ガイド ＆ 質問ナビゲート（音声入出力対応）
* **`pages/concierge-public.html` / `concierge-full.html`** — 公開用 / オーナー用コンシェルジュ

---

## 🗄️ SQLite DB をダウンロードしてすぐ使う（PHPRunner / ローカル検証）

* **`data/myhome_concierge.sqlite`** をダウンロードすれば、そのままローカルの **PHPRunner** や **DB Browser for SQLite** で開いて業務管理画面・設計ナレッジ・REST API の母体として利用できます。
* 詳しいテーブル構成と PHPRunner での画面設定は [`phprunner/README_PHPRUNNER.md`](./phprunner/README_PHPRUNNER.md) をご覧ください。

---

## 📁 企業システム向けフォルダ構成

詳しい設計思想とセキュリティルール（秘密鍵ゼロ公開）は [`docs/ENTERPRISE_STRUCTURE.md`](./docs/ENTERPRISE_STRUCTURE.md) にまとめています。

```text
myhome-concierge-portal/
├── index.html                    # ポータル玄関（GitHub Pages ルート）
├── README.md                     # 本ファイル
├── .gitignore                    # 秘密鍵・トークン・一時ファイル除外ルール
├── pages/                        # 公開 1HTML ページ群（?embed=1 埋め込み対応）
├── data/                         # SQLite DB / CSV / Excel / DuckDB DDL
│   └── myhome_concierge.sqlite   # ★ そのままDLして使える SQLite DB
├── gas/                          # Google Apps Script（Code.gs / index.html / appsscript.json）
├── phprunner/                    # PHPRunner × SQLite 導入ガイド
└── docs/                         # 企業システム構成＆ガバナンス設計書
```
