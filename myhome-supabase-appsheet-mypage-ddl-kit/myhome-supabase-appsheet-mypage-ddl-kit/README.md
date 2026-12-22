# 🏠 MYHOME マイページ用 Supabase DDL × AppSheet API × GAS セット

Supabase にマイページ用のテーブルを作成し、AppSheet API v2（および GAS ブリッジ）経由でログインユーザーの専用データを取得・登録・更新・削除するためのスターターセットです。

## 同梱ファイル
- `sql/supabase_mypage_ddl.sql` — Supabase SQL Editor で実行する DDL（3テーブル＋トリガー＋初期テストデータ）
- `gas/Code.gs` — AppSheet API v2 / Supabase REST API 両対応の GAS Webアプリ用スクリプト

## テーブル構成
1. `public.mypage_users`: ログインユーザー台帳（`email`, `display_name`, `role`, `passcode`, `avatar_emoji`, `department`, `is_active`）
2. `public.mypage_items`: マイページ明細・案件テーブル（Key列: `item_id`, `owner_email`, `title`, `category`, `status`, `priority`, `memo`, `due_date`）
3. `public.mypage_activity_logs`: ログイン・操作監査ログ（`user_email`, `action`, `via`, `detail`）

## 最短セットアップ手順
1. **Supabase**: `sql/supabase_mypage_ddl.sql` を Supabase の SQL Editor に貼り付けて実行します。
2. **AppSheet**: AppSheet エディタで Supabase（PostgreSQL）を Data Source に追加し、`mypage_users` と `mypage_items` を読み込みます（`mypage_items` の Key 列は `item_id` に設定）。
3. **GAS**: Apps Script プロジェクトに `gas/Code.gs` を貼り付け、スクリプトプロパティに `APPSHEET_APP_ID` / `APPSHEET_ACCESS_KEY`（必要に応じて `SUPABASE_URL` / `SUPABASE_KEY`）を設定してウェブアプリとしてデプロイします。
