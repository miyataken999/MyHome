-- =====================================================================
-- STEP 2: ローカル DuckDB 書斎初期化＆シナリオ・集計 SQL
-- =====================================================================
CREATE TABLE IF NOT EXISTS local_runs (
  run_id VARCHAR PRIMARY KEY,
  agent_name VARCHAR NOT NULL,
  tool_used VARCHAR,
  status VARCHAR,
  summary VARCHAR,
  hop_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO local_runs (run_id, agent_name, tool_used, status, summary, hop_count) VALUES
  ('init-gemi', 'gemi', 'NotebookLM, Supabase, DuckDB', 'ready', 'Gemi mama ready', 0),
  ('init-gemio', 'gemio', 'AI Studio, DuckDB, WebGPU', 'ready', 'gemio architect ready', 0),
  ('init-audit', 'audit_guard', 'DuckDB, Gemini-Flash, GmailAPI', 'ready', 'audit_guard ready', 0),
  ('init-duck', 'duck_reporter', 'GSS, DuckDB-Wasm, SQL', 'ready', 'duck_reporter ready', 0);

CREATE TABLE IF NOT EXISTS mh_scenarios (
  scenario_id VARCHAR PRIMARY KEY,
  title VARCHAR NOT NULL,
  description VARCHAR
);

CREATE TABLE IF NOT EXISTS mh_scenario_steps (
  step_id VARCHAR PRIMARY KEY,
  scenario_id VARCHAR NOT NULL,
  step_order INTEGER NOT NULL,
  speaker VARCHAR NOT NULL,
  line_text VARCHAR NOT NULL
);

INSERT OR IGNORE INTO mh_scenarios (scenario_id, title, description) VALUES
  ('sc-tea-3lines', '🍵 お茶出し AI-to-AI 本音トーク', '丸投げ防止の3行整理パスで穏やかに着地するシナリオ'),
  ('sc-1day-1item', '📱 1日1個チャレンジ：0円可視化', 'GSS更新から1タップ承認まで1周回すシナリオ');
