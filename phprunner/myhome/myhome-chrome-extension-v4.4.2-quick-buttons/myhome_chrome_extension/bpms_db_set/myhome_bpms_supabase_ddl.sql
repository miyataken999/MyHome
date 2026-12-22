-- ============================================================================
-- MYHOME 自律型BPMS System 統合DBセット (Supabase / PostgreSQL)
-- 1. bpms_processes : プロセス定義・プロセス内容・BPMN XML
-- 2. bpms_tasks     : タスクごとの担当家族・サイト/GeminiチャットURL・タスク内容
-- 3. bpms_task_logs : 実行/ステータス変更履歴
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.bpms_processes (
  process_id TEXT PRIMARY KEY,
  process_name TEXT NOT NULL,
  process_description TEXT DEFAULT '',
  owner_family TEXT DEFAULT 'gemi_mama',
  status TEXT DEFAULT '稼働中',
  bpmn_xml TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.bpms_tasks (
  id BIGSERIAL PRIMARY KEY,
  process_id TEXT NOT NULL REFERENCES public.bpms_processes(process_id) ON DELETE CASCADE,
  task_id TEXT NOT NULL,
  task_order INT DEFAULT 1,
  task_name TEXT NOT NULL,
  node_type TEXT DEFAULT 'task',
  assignee_family TEXT DEFAULT 'gemi_a',
  site_label TEXT DEFAULT '',
  site_url TEXT DEFAULT '',
  task_content TEXT DEFAULT '',
  status TEXT DEFAULT '未着手',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (process_id, task_id)
);

CREATE TABLE IF NOT EXISTS public.bpms_task_logs (
  id BIGSERIAL PRIMARY KEY,
  process_id TEXT NOT NULL,
  task_id TEXT NOT NULL,
  actor_family TEXT DEFAULT 'ダーリン',
  action TEXT NOT NULL,
  detail TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bpms_tasks_process ON public.bpms_tasks(process_id);
CREATE INDEX IF NOT EXISTS idx_bpms_tasks_assignee ON public.bpms_tasks(assignee_family);

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.bpms_processes;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.bpms_tasks;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
