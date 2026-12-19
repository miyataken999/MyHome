-- =====================================================================
-- 02_supabase_requests_exec_sql.sql
-- AppSheet「Requests」テンプレート用の Supabase 受け皿テーブル DDL
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.requests (
  row_id TEXT PRIMARY KEY,
  ticket_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Logged',
  severity TEXT NOT NULL DEFAULT 'Medium',
  title TEXT NOT NULL,
  description TEXT,
  document TEXT,
  department_name TEXT,
  region TEXT,
  address TEXT,
  contact_email TEXT,
  phone TEXT,
  date TEXT,
  incident_date TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- インデックス
CREATE INDEX IF NOT EXISTS idx_requests_status_severity
  ON public.requests(status, severity);

-- exec_sql 疎通確認用クエリ（サイドバーの「⚡ Supabase exec_sql」タブで実行）
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name
LIMIT 30;
