-- MYHOME 拡張機能コンシェルジュ DuckDB / SQLite 共通スキーマ（実Extension 16タブ対応）
CREATE TABLE IF NOT EXISTS extension_tabs (
    tab_id VARCHAR PRIMARY KEY,
    tab_order INTEGER NOT NULL,
    tab_label VARCHAR NOT NULL,
    summary VARCHAR,
    default_edition VARCHAR DEFAULT '公開版'
);

CREATE TABLE IF NOT EXISTS extension_features (
    feature_id VARCHAR PRIMARY KEY,
    tab_id VARCHAR NOT NULL,
    tab_order INTEGER NOT NULL DEFAULT 0,
    major_category VARCHAR NOT NULL,
    minor_category VARCHAR NOT NULL,
    feature_name VARCHAR NOT NULL,
    edition VARCHAR NOT NULL,
    description VARCHAR,
    ui_entry VARCHAR,
    tech_stack VARCHAR,
    doc_url VARCHAR,
    mermaid_sample VARCHAR,
    is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS quick_questions (
    question_id VARCHAR PRIMARY KEY,
    group_key VARCHAR NOT NULL,
    group_label VARCHAR NOT NULL,
    edition VARCHAR NOT NULL,
    sort_order INTEGER DEFAULT 0,
    question_text VARCHAR NOT NULL,
    answer_summary VARCHAR NOT NULL,
    feature_ids VARCHAR,
    mermaid_sample VARCHAR,
    doc_url VARCHAR,
    is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS biz_needs_catalog (
    need_id VARCHAR PRIMARY KEY,
    category VARCHAR NOT NULL,
    tab_label VARCHAR,
    pain_text VARCHAR NOT NULL,
    solution_text VARCHAR NOT NULL,
    demo_url VARCHAR,
    issue_tab VARCHAR
);
