# 🐙 GitHub Issue テンプレート ＆ 案件別機能一覧セット

この ZIP には、GitHub リポジトリへそのまま配置できる Issue テンプレート一式と、案件ベースで Extension 機能を選べるマッピング表が入っています。

## 📦 同梱ファイル
- `.github/ISSUE_TEMPLATE/config.yml` — 空白Issueを無効化し、テンプレート選択へ案内
- `.github/ISSUE_TEMPLATE/01_consultation.yml` — 🏠 相談・お申し込み（1つだけ困りごと相談＋機能チェック）
- `.github/ISSUE_TEMPLATE/02_proposal_collab.yml` — ✨ 改善提案・使ってみた・コラボ募集
- `.github/ISSUE_TEMPLATE/03_case_feature_check.yml` — 🧩 案件 × Extension 機能チェック（ナレッジ蓄積用）
- `docs/case_feature_matrix.md` — 案件起点の逆引き機能一覧（Markdown）
- `docs/case_feature_matrix.csv` — DuckDB / GSS にそのまま読める機能チェック表（UTF-8 BOM）
- `docs/case_feature_queries.sql` — 類似案件をSQLで引き当てるクエリ集

## 🚀 GitHub への置き方（3ステップ）
1. この ZIP を解凍します。
2. `.github/` フォルダと `docs/` フォルダを、そのままリポジトリのルートへアップロード（または `git push`）します。
3. リポジトリの **Issues → New issue** を開くと、3種類の日本語テンプレートがすぐ選べるようになります！
