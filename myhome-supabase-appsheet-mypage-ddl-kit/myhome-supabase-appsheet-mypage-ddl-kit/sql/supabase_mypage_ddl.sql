-- ============================================================================
-- MYHOME マイページ用 Supabase (PostgreSQL) DDL & 初期データセット
-- AppSheet (PostgreSQL Data Source) / GAS / 単一HTML 共通テーブル定義
-- ============================================================================

-- 1. ログインユーザー台帳 (mypage_users)
CREATE TABLE IF NOT EXISTS public.mypage_users (
  user_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  passcode TEXT NOT NULL,
  avatar_emoji TEXT NOT NULL DEFAULT '🏠',
  department TEXT DEFAULT 'MYHOME',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. マイページ明細・案件/タスク台帳 (mypage_items)
-- ※ AppSheet の Key 列には item_id を指定してください
CREATE TABLE IF NOT EXISTS public.mypage_items (
  item_id TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL REFERENCES public.mypage_users(email) ON UPDATE CASCADE ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '業務連絡',
  status TEXT NOT NULL DEFAULT '未着手',
  priority TEXT NOT NULL DEFAULT '中',
  memo TEXT DEFAULT '',
  due_date DATE,
  appsheet_sync_status TEXT NOT NULL DEFAULT 'SYNCED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mypage_items_owner_email
  ON public.mypage_items(owner_email, updated_at DESC);

-- 3. ログイン・操作監査ログ (mypage_activity_logs)
CREATE TABLE IF NOT EXISTS public.mypage_activity_logs (
  log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL,
  action TEXT NOT NULL,
  via TEXT NOT NULL DEFAULT 'WEB',
  detail TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mypage_activity_logs_email
  ON public.mypage_activity_logs(user_email, created_at DESC);

-- 4. updated_at 自動更新トリガー
CREATE OR REPLACE FUNCTION public.set_mypage_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_mypage_users_updated_at ON public.mypage_users;
CREATE TRIGGER trg_mypage_users_updated_at
  BEFORE UPDATE ON public.mypage_users
  FOR EACH ROW EXECUTE FUNCTION public.set_mypage_updated_at();

DROP TRIGGER IF EXISTS trg_mypage_items_updated_at ON public.mypage_items;
CREATE TRIGGER trg_mypage_items_updated_at
  BEFORE UPDATE ON public.mypage_items
  FOR EACH ROW EXECUTE FUNCTION public.set_mypage_updated_at();

-- 5. テスト用初期ユーザー投入
INSERT INTO public.mypage_users (email, display_name, role, passcode, avatar_emoji, department)
VALUES
  ('darling@bpmchat.com', 'ダーリン（オーナー）', 'owner', '1234', '👨', 'MYHOME本部'),
  ('guest@bpmchat.com', 'ゲストユーザー', 'member', '0000', '🌱', '体験ルーム')
ON CONFLICT (email) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  role = EXCLUDED.role,
  passcode = EXCLUDED.passcode,
  avatar_emoji = EXCLUDED.avatar_emoji;

-- 6. テスト用初期データ投入
INSERT INTO public.mypage_items (item_id, owner_email, title, category, status, priority, memo, due_date)
VALUES
  ('MY-1001', 'darling@bpmchat.com', 'AppSheet × Supabase マイページ疎通確認', 'システム設定', '進行中', '高', 'DDL作成後、AppSheetのデータソースにSupabaseを接続してKey=item_idを設定する。', CURRENT_DATE + 2),
  ('MY-1002', 'darling@bpmchat.com', 'Googleサイト ポータルへのマイページ埋め込み', '案件', '未着手', '中', 'MYHOMEログイン枠から1HTMLまたはGAS WebアプリURLを開く導線を確認。', CURRENT_DATE + 5),
  ('MY-1003', 'darling@bpmchat.com', 'ほっこりリビング画像パス確認', '業務連絡', '完了', '低', 'images/*.jpg への切り替え完了済み。', CURRENT_DATE),
  ('MY-2001', 'guest@bpmchat.com', '【体験用】マイページ表示テスト', 'お知らせ', '進行中', '中', 'ゲストアカウントでログインしたときにだけ見えるデータです。', CURRENT_DATE + 3)
ON CONFLICT (item_id) DO NOTHING;
