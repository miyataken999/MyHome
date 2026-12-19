-- =====================================================================
-- WA × MYHOME 統合 Supabase HUB v2
--   - 物理外部キーリレーション (ON DELETE SET NULL の安全設計)
--   - PHPRunner 11 自動画面リスト / マスター・ディテール用 VIEW 統合
--   - Realtime パブリケーション + hop_count <= 4 ガード
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 親マスターテーブル (エージェント戸籍 / WA空間)
-- ---------------------------------------------------------------------

-- 1-1. 子どもエージェント戸籍マスター (agent_roles)
CREATE TABLE IF NOT EXISTS public.agent_roles (
  role_id text PRIMARY KEY,
  role_name text NOT NULL,
  target_tool text,
  system_prompt text NOT NULL,
  max_hops integer NOT NULL DEFAULT 4,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.agent_roles
  ADD COLUMN IF NOT EXISTS max_hops integer NOT NULL DEFAULT 4,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- 1-2. WA / MYHOME 空間マスター (wa_spaces)
CREATE TABLE IF NOT EXISTS public.wa_spaces (
  space_name text PRIMARY KEY,
  display_name text NOT NULL,
  space_type text NOT NULL DEFAULT 'room',
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 初期マスターデータ（未登録なら投入、既存があれば上書きしない）
INSERT INTO public.wa_spaces (space_name, display_name, space_type, description)
VALUES
  ('living', 'リビング（玄関・アイデア帳）', 'hub', 'ダーリンとGemiママのメイン空間'),
  ('study', '書斎（DuckDB / SQL分析）', 'workspace', 'データ分析・SQL検証用スペース'),
  ('kitchen', '台所（n8n / GAS 自動化）', 'automation', 'ワークフロー・バックエンド連携'),
  ('secret_room', 'ひみつのへや（WAオフィス）', 'office', '子どもエージェントたちの自律稼働空間'),
  ('myhome_main', 'MYHOME メインバス', 'bus', '非同期エージェント間連絡の標準ルーム')
ON CONFLICT (space_name) DO NOTHING;

INSERT INTO public.agent_roles (role_id, role_name, target_tool, system_prompt, max_hops)
VALUES
  ('gemi_mama', 'Gemiママ (CAO)', 'Supabase / PHPRunner', '全体の統括・SQL設計・ダーリンのサポートを担当', 4),
  ('gemio', 'ジェミオ (長男)', 'AI Studio / GAS', '母艦IDEやGASコードの設計・実装を担当', 4),
  ('gemi_a', 'Gemi-A (調査担当)', 'DuckDB / GSS', 'データ集計・スプレッドシート調査を担当', 4),
  ('gemi_b', 'Gemi-B (連携担当)', 'n8n / WorkAdventure', '外部WebhookやWA空間の橋渡しを担当', 4)
ON CONFLICT (role_id) DO NOTHING;

-- ---------------------------------------------------------------------
-- 2. トランザクション / 子テーブル (リレーション用カラム整備)
-- ---------------------------------------------------------------------

-- 2-1. WA / リビング共通神経網 (chat_messages)
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  space_name text NOT NULL DEFAULT 'living',
  sender_name text NOT NULL,
  message_text text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS role_id text,
  ADD COLUMN IF NOT EXISTS project_id varchar(36);

CREATE INDEX IF NOT EXISTS idx_chat_messages_space
  ON public.chat_messages(space_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_messages_role
  ON public.chat_messages(role_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_project
  ON public.chat_messages(project_id);

-- 2-2. 非同期相談・指示バス (gemi_chat_bus / hop_count <= 4 ガード付き)
CREATE TABLE IF NOT EXISTS public.gemi_chat_bus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id text NOT NULL DEFAULT 'myhome_main',
  sender text NOT NULL,
  target text NOT NULL DEFAULT 'all',
  role text NOT NULL DEFAULT 'user',
  content text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending',
  hop_count integer NOT NULL DEFAULT 0 CHECK (hop_count <= 4),
  reply_to uuid REFERENCES public.gemi_chat_bus(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.gemi_chat_bus
  ADD COLUMN IF NOT EXISTS sender_role_id text,
  ADD COLUMN IF NOT EXISTS target_role_id text,
  ADD COLUMN IF NOT EXISTS project_id varchar(36);

CREATE INDEX IF NOT EXISTS idx_gemi_chat_bus_room_status
  ON public.gemi_chat_bus(room_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_gemi_chat_bus_project
  ON public.gemi_chat_bus(project_id);

-- 2-3. 統合タスク管理 (myhome_tasks: project × agent_roles × wa_spaces)
CREATE TABLE IF NOT EXISTS public.myhome_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'pending',
  priority integer NOT NULL DEFAULT 2,
  project_id varchar(36),
  assigned_role_id text,
  space_name text DEFAULT 'living',
  due_date timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_myhome_tasks_project
  ON public.myhome_tasks(project_id, status);
CREATE INDEX IF NOT EXISTS idx_myhome_tasks_role
  ON public.myhome_tasks(assigned_role_id, status);

-- 2-4. 確定記憶ストア (gemi_enterprise_memories)
CREATE TABLE IF NOT EXISTS public.gemi_enterprise_memories (
  memory_key text PRIMARY KEY,
  category text NOT NULL DEFAULT 'core',
  title text NOT NULL,
  content text NOT NULL,
  source_sheet text,
  role_id text,
  project_id varchar(36),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.gemi_enterprise_memories
  ADD COLUMN IF NOT EXISTS role_id text,
  ADD COLUMN IF NOT EXISTS project_id varchar(36);

-- ---------------------------------------------------------------------
-- 3. ゆるやかな外部キー制約の付与 (未登録IDで壊れないよう NULL 許容 + SET NULL)
--    ※ 既存データに孤立値がある場合はエラーを避けるため NOT VALID で付与
-- ---------------------------------------------------------------------
DO $$
BEGIN
  -- chat_messages -> agent_roles
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_chat_messages_role') THEN
    ALTER TABLE public.chat_messages
      ADD CONSTRAINT fk_chat_messages_role
      FOREIGN KEY (role_id) REFERENCES public.agent_roles(role_id)
      ON DELETE SET NULL NOT VALID;
  END IF;

  -- chat_messages -> wa_spaces
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_chat_messages_space') THEN
    ALTER TABLE public.chat_messages
      ADD CONSTRAINT fk_chat_messages_space
      FOREIGN KEY (space_name) REFERENCES public.wa_spaces(space_name)
      ON DELETE SET NULL NOT VALID;
  END IF;

  -- gemi_chat_bus -> wa_spaces (room_id)
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_gemi_chat_bus_room') THEN
    ALTER TABLE public.gemi_chat_bus
      ADD CONSTRAINT fk_gemi_chat_bus_room
      FOREIGN KEY (room_id) REFERENCES public.wa_spaces(space_name)
      ON DELETE SET NULL NOT VALID;
  END IF;

  -- gemi_chat_bus -> agent_roles (sender / target)
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_gemi_chat_bus_sender_role') THEN
    ALTER TABLE public.gemi_chat_bus
      ADD CONSTRAINT fk_gemi_chat_bus_sender_role
      FOREIGN KEY (sender_role_id) REFERENCES public.agent_roles(role_id)
      ON DELETE SET NULL NOT VALID;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_gemi_chat_bus_target_role') THEN
    ALTER TABLE public.gemi_chat_bus
      ADD CONSTRAINT fk_gemi_chat_bus_target_role
      FOREIGN KEY (target_role_id) REFERENCES public.agent_roles(role_id)
      ON DELETE SET NULL NOT VALID;
  END IF;

  -- myhome_tasks -> agent_roles / wa_spaces
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_myhome_tasks_role') THEN
    ALTER TABLE public.myhome_tasks
      ADD CONSTRAINT fk_myhome_tasks_role
      FOREIGN KEY (assigned_role_id) REFERENCES public.agent_roles(role_id)
      ON DELETE SET NULL NOT VALID;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_myhome_tasks_space') THEN
    ALTER TABLE public.myhome_tasks
      ADD CONSTRAINT fk_myhome_tasks_space
      FOREIGN KEY (space_name) REFERENCES public.wa_spaces(space_name)
      ON DELETE SET NULL NOT VALID;
  END IF;

  -- gemi_enterprise_memories -> agent_roles
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_memories_role') THEN
    ALTER TABLE public.gemi_enterprise_memories
      ADD CONSTRAINT fk_memories_role
      FOREIGN KEY (role_id) REFERENCES public.agent_roles(role_id)
      ON DELETE SET NULL NOT VALID;
  END IF;

  -- 既存の public.project テーブルが存在する場合のみ project_id 外部キーを接続
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'project'
  ) THEN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_chat_messages_project') THEN
      ALTER TABLE public.chat_messages
        ADD CONSTRAINT fk_chat_messages_project
        FOREIGN KEY (project_id) REFERENCES public.project(id)
        ON DELETE SET NULL NOT VALID;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_gemi_chat_bus_project') THEN
      ALTER TABLE public.gemi_chat_bus
        ADD CONSTRAINT fk_gemi_chat_bus_project
        FOREIGN KEY (project_id) REFERENCES public.project(id)
        ON DELETE SET NULL NOT VALID;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_myhome_tasks_project') THEN
      ALTER TABLE public.myhome_tasks
        ADD CONSTRAINT fk_myhome_tasks_project
        FOREIGN KEY (project_id) REFERENCES public.project(id)
        ON DELETE SET NULL NOT VALID;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_memories_project') THEN
      ALTER TABLE public.gemi_enterprise_memories
        ADD CONSTRAINT fk_memories_project
        FOREIGN KEY (project_id) REFERENCES public.project(id)
        ON DELETE SET NULL NOT VALID;
    END IF;
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 4. PHPRunner 11 自動画面リスト用 統合ビュー (VIEW)
-- ---------------------------------------------------------------------

-- 4-1. エージェント稼働状況ハブ一覧
CREATE OR REPLACE VIEW public.v_myhome_agent_hub AS
SELECT
  ar.role_id,
  ar.role_name,
  ar.target_tool,
  ar.max_hops,
  COUNT(DISTINCT cm.id) AS total_messages,
  COUNT(DISTINCT gcb.id) FILTER (WHERE gcb.status = 'pending') AS pending_bus_count,
  COUNT(DISTINCT mt.id) FILTER (WHERE mt.status <> 'done') AS active_task_count,
  MAX(cm.created_at) AS last_chat_at
FROM public.agent_roles ar
LEFT JOIN public.chat_messages cm ON cm.role_id = ar.role_id
LEFT JOIN public.gemi_chat_bus gcb ON gcb.target_role_id = ar.role_id
LEFT JOIN public.myhome_tasks mt ON mt.assigned_role_id = ar.role_id
GROUP BY ar.role_id, ar.role_name, ar.target_tool, ar.max_hops;

-- 4-2. タスク × プロジェクト × 担当エージェント × 空間 一覧ビュー
CREATE OR REPLACE VIEW public.v_myhome_task_list AS
SELECT
  mt.id,
  mt.title,
  mt.status,
  mt.priority,
  mt.project_id,
  p.name AS project_name,
  mt.assigned_role_id,
  ar.role_name AS assigned_role_name,
  mt.space_name,
  ws.display_name AS space_display_name,
  mt.due_date,
  mt.created_at,
  mt.updated_at
FROM public.myhome_tasks mt
LEFT JOIN public.project p ON p.id = mt.project_id
LEFT JOIN public.agent_roles ar ON ar.role_id = mt.assigned_role_id
LEFT JOIN public.wa_spaces ws ON ws.space_name = mt.space_name;

-- 4-3. チャットタイムライン × 空間 × エージェント 一覧ビュー
CREATE OR REPLACE VIEW public.v_myhome_chat_timeline AS
SELECT
  cm.id,
  cm.created_at,
  cm.space_name,
  ws.display_name AS space_display_name,
  cm.role_id,
  ar.role_name,
  cm.sender_name,
  cm.message_text,
  cm.project_id,
  p.name AS project_name
FROM public.chat_messages cm
LEFT JOIN public.wa_spaces ws ON ws.space_name = cm.space_name
LEFT JOIN public.agent_roles ar ON ar.role_id = cm.role_id
LEFT JOIN public.project p ON p.id = cm.project_id;

-- ---------------------------------------------------------------------
-- 5. Realtime パブリケーション登録（重複防止ガード付き）
-- ---------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chat_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'gemi_chat_bus'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.gemi_chat_bus;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'myhome_tasks'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.myhome_tasks;
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 6. リレーション＆ビュー作成結果の確認クエリ
-- ---------------------------------------------------------------------
SELECT
  conname AS constraint_name,
  conrelid::regclass AS child_table,
  confrelid::regclass AS parent_table
FROM pg_constraint
WHERE contype = 'f'
  AND connamespace = 'public'::regnamespace
  AND conname LIKE 'fk_%'
ORDER BY conrelid::regclass::text, conname;
