-- MYHOME 家族の顔チャット 最小Supabaseスキーマ
-- 1テーブル ＝ 1個体（独立受信）＋ 参加申込受付テーブル

CREATE TABLE IF NOT EXISTS public.agent_roles (
  role_id text PRIMARY KEY,
  role_name text NOT NULL,
  table_name text NOT NULL,
  space_name text NOT NULL,
  target_tool text DEFAULT 'DuckDB, Supabase',
  system_prompt text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.family_join_requests (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  nickname text NOT NULL,
  archetype text DEFAULT 'catbot',
  system_prompt text NOT NULL,
  status text DEFAULT 'pending',
  created_at timestamptz DEFAULT now()
);
