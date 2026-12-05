# MyHome Requests GSS 基本スターターセット

AppSheet テンプレートから作成した `Requests` スプレッドシートを土台に、
**「親ライブラリ（同一GSSテスト対応）＋ 薄い子GSSラッパー ＋ DuckDB-Wasm サイドバー ＋ Supabase `exec_sql`」** をすぐ動かせる最小セットです。

## 同梱ファイル
- `gas/ParentLib.gs` — 親ライブラリ役（HTML文字列返却・GSS Pull/Push・Supabase `exec_sql`・同一GSSテスト用 `MyLib`）
- `gas/ChildGss.gs` — 子GSS用・極薄固定ラッパー（`onOpen`・サイドバー起動・`google.script.run` 中継）
- `gas/LibSidebar.html` — `Requests` シート対応 2タブUI（🦆 DuckDB SQL / ⚡ Supabase exec_sql）
- `gas/appsscript.json` — GAS マニフェスト
- `sql/01_duckdb_requests_queries.sql` — `Requests` (14列) 専用 DuckDB 分析 SQL 集
- `sql/02_supabase_requests_exec_sql.sql` — Supabase 側 `requests` テーブル作成 DDL

## セットアップ手順（最短2分）
1. `Requests` スプレッドシートで **「拡張機能 ＞ Apps Script」** を開きます。
2. 既存の `コード.gs` に `gas/ChildGss.gs` を貼り付けます。
3. 左上の「＋ ＞ スクリプト」で `ParentLib` を作成し、`gas/ParentLib.gs` を貼り付けます。
4. 左上の「＋ ＞ HTML」で `LibSidebar` を作成し、`gas/LibSidebar.html` を貼り付けて保存します。
5. （Supabase `exec_sql` を使う場合）「プロジェクトの設定 ＞ スクリプト プロパティ」に `SUPABASE_URL` と `SUPABASE_KEY` を登録します。
6. スプレッドシートをリロードし、メニュー **「🏠 MyHome GS×SQL ＞ 🦆 DuckDB & exec_sql サイドバーを開く」** を実行します。
