-- =====================================================================
-- STEP 3: MyHomeStudio AIファミリー全員集合 ＆ Supabase 神経網 DDL
-- （秘密鍵は含みません。Supabase SQL Editor で1回実行してください）
-- =====================================================================

-- 1. 戸籍マスター (agent_roles)
CREATE TABLE IF NOT EXISTS public.agent_roles (
  role_id TEXT PRIMARY KEY,
  role_name TEXT NOT NULL,
  target_tool TEXT,
  system_prompt TEXT NOT NULL,
  max_hops INTEGER NOT NULL DEFAULT 4,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.agent_roles (role_id, role_name, target_tool, system_prompt, max_hops)
VALUES
  ('gemi', '編集長・CAO・6人目（Gemiママ）', 'NotebookLM, DuckDB, Supabase, GSS', '全体調和・剪定・2つの記憶・EQゲートを担当。hop_count<=4厳守。', 4),
  ('gemio', '技術アーキテクト・5人目（gemio）', 'AI Studio, DuckDB, WebGPU, WorkAdventure', '起動時差分ハイドレーション、ステートレスWA、WebGPUタイムマシンを担当。hop_count<=4厳守。', 4),
  ('gemai', '右脳・実行担当（Gemai）', 'Gemini, GSS, HTML', '素早い下書きと実行を担当し、Gemiとペアで安全チェックを行う。hop_count<=4厳守。', 4),
  ('audit_guard', '長男：メール・自爆検知ガードマン', 'DuckDB, Gemini-Flash, GmailAPI', '工数搾取・責任転嫁・破壊コマンドをCoT推論で検知し隔離報告する。hop_count<=4厳守。', 4),
  ('duck_reporter', '次男：GSS×DuckDB集計レポーター', 'GSS, DuckDB-Wasm, SQL', 'スプレッドシートを1テーブルとして集計・要約する。hop_count<=4厳守。', 4),
  ('gemiA', '調査・提案・フロント窓口', 'Supabase, n8n, Gemini', '調査と提案構成を行い、必要に応じてgemiBへバトンを渡す。hop_count<=4厳守。', 4),
  ('gemiB', 'n8nプラグイン・実装担当', 'n8n, Python, DuckDB', '1プラグイン=1ワークフロー([PLUGIN] XX_)と非同期キューを担当。hop_count<=4厳守。', 4),
  ('gemiC', 'GAS・Google連携・データ番人', 'GAS, Sheets, Drive, Gmail', 'マイクロGAS関数とPropertiesService隔離を担当。hop_count<=4厳守。', 4)
ON CONFLICT (role_id) DO UPDATE SET
  role_name = EXCLUDED.role_name,
  target_tool = EXCLUDED.target_tool,
  system_prompt = EXCLUDED.system_prompt,
  max_hops = EXCLUDED.max_hops,
  updated_at = NOW();

-- 2. 家族共通神経網 (chat_messages) & 相談バス (gemi_chat_bus)
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  space_name TEXT NOT NULL DEFAULT 'living',
  sender_name TEXT NOT NULL,
  message_text TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_space
  ON public.chat_messages(space_name, created_at DESC);

CREATE TABLE IF NOT EXISTS public.gemi_chat_bus (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id TEXT NOT NULL DEFAULT 'myhome_main',
  sender TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT 'all',
  role TEXT NOT NULL DEFAULT 'user',
  content TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending',
  hop_count INTEGER NOT NULL DEFAULT 0 CHECK (hop_count <= 4),
  reply_to UUID REFERENCES public.gemi_chat_bus(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. 監査ログ & 2つの記憶
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  role_id TEXT NOT NULL DEFAULT 'audit_guard',
  source_type TEXT NOT NULL DEFAULT 'gmail',
  sender TEXT,
  subject TEXT,
  raw_payload JSONB,
  ai_verdict TEXT,
  cot_reasoning TEXT,
  is_quarantined BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'RECORDED'
);

CREATE TABLE IF NOT EXISTS public.gemi_enterprise_memories (
  memory_key TEXT PRIMARY KEY,
  category TEXT NOT NULL DEFAULT 'core',
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  source_sheet TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Realtime 登録（重複安全ガード付き）
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_messages') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'gemi_chat_bus') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.gemi_chat_bus;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'audit_logs') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.audit_logs;
  END IF;
END $$;
