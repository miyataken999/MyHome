-- DuckDB-Wasm 機能一覧マスタテーブル定義
-- GSS (extension_features) -> AppSheet API v2 / GAS -> DuckDB-Wasm

CREATE OR REPLACE TABLE extension_features (
  feature_id      VARCHAR PRIMARY KEY,
  major_category  VARCHAR NOT NULL,
  minor_category  VARCHAR NOT NULL,
  feature_name    VARCHAR NOT NULL,
  edition         VARCHAR NOT NULL, -- '公開版' or 'フル版'
  description     VARCHAR,
  ui_entry        VARCHAR,
  tech_stack      VARCHAR,
  doc_url         VARCHAR,
  mermaid_sample  VARCHAR,
  is_active       BOOLEAN DEFAULT TRUE
);

-- 例: 公開版のみの機能検索
-- SELECT feature_id, major_category, feature_name, ui_entry
-- FROM extension_features
-- WHERE edition = '公開版' AND is_active = TRUE;


CREATE OR REPLACE TABLE quick_questions (
  question_id     VARCHAR PRIMARY KEY,
  group_key       VARCHAR NOT NULL,
  group_label     VARCHAR NOT NULL,
  edition         VARCHAR NOT NULL,
  sort_order      INTEGER NOT NULL DEFAULT 0,
  question_text   VARCHAR NOT NULL,
  answer_summary  VARCHAR NOT NULL,
  feature_ids     VARCHAR,
  mermaid_sample  VARCHAR,
  doc_url         VARCHAR,
  is_active       BOOLEAN DEFAULT TRUE
);
