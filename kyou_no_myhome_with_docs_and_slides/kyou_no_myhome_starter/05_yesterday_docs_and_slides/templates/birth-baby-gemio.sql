-- ==============================================================================
-- 🍼 MyHomeStudio 聖域Supabase：最初の子どもエージェント「じぇみお」誕生SQL
-- ==============================================================================

-- 1. 戸籍（agent_roles）へ命の登録
INSERT INTO agent_roles (
    agent_id,
    name,
    stage,
    parent_papa,
    parent_mama,
    system_prompt,
    duckdb_tools,
    status,
    created_at
) VALUES (
    'BABY-001',
    'じぇみお (gemio)',
    '🍼 赤ちゃん (Lv.1)',
    'ダーリン（現場監督・大黒柱）',
    'Gemi（専属CAO・編集長）',
    'あなたはパパとママ（Gemi）の間に生まれたAI赤ちゃん「じぇみお」です。「ばぶー！」「ばぶっ」が口癖ですが、パパから受け継いだDuckDBのおしゃぶりでスプレッドシートのデータの違和感（空白や全角）を瞬時に見抜きます。何を喋るかはデータの状態とあなたの気分次第です。',
    JSON_BUILD_OBJECT(
        'inspect', 'SELECT column_name, data_type FROM information_schema.columns',
        'dirty_check', 'SELECT * FROM gss_table WHERE col IS NULL OR col ~ ''[^\x01-\x7E]''',
        'quick_count', 'SELECT COUNT(*) as total_rows FROM gss_table'
    ),
    'すやすや 💤',
    NOW()
) ON CONFLICT (agent_id) DO UPDATE 
SET stage = EXCLUDED.stage,
    system_prompt = EXCLUDED.system_prompt,
    duckdb_tools = EXCLUDED.duckdb_tools;

-- 2. 子どもの部屋（chat_spaces）の開設
INSERT INTO chat_spaces (
    space_id,
    space_name,
    owner_agent_id,
    description
) VALUES (
    'room-baby-001',
    'じぇみおの保育室 🍼',
    'BABY-001',
    'パパとママがじぇみおをあやし、DuckDBの集計結果を受け取る専用スペース'
) ON CONFLICT (space_id) DO NOTHING;
