-- =====================================================================
-- 01_duckdb_requests_queries.sql
-- AppSheet テンプレート由来「Requests」GSS (14列) 専用 DuckDB SQL集
-- サイドバーで Requests シートを取り込んだテーブル `gss_table` に対して実行します
-- =====================================================================

-- 1. ステータス別件数集計
SELECT
  "Status",
  COUNT(*) AS ticket_count
FROM gss_table
GROUP BY "Status"
ORDER BY ticket_count DESC;

-- 2. 緊急度 High かつ 未完了 (Completed 以外) のチケット抽出
SELECT
  "Ticket ID",
  "Severity",
  "Status",
  "Title",
  "Department name",
  "Region",
  "Contact Email"
FROM gss_table
WHERE "Severity" = 'High'
  AND "Status" <> 'Completed';

-- 3. 部門 × 緊急度 クロス集計
SELECT
  "Department name",
  "Severity",
  COUNT(*) AS cnt
FROM gss_table
GROUP BY "Department name", "Severity"
ORDER BY "Department name", cnt DESC;

-- 4. 地域別の未完了チケット一覧
SELECT
  "Region",
  "Ticket ID",
  "Title",
  "Status",
  "Date"
FROM gss_table
WHERE "Status" <> 'Completed'
ORDER BY "Region", "Date" DESC;
