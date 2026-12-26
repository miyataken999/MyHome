-- 🧩 案件 × Extension 機能 検索用 SQL サンプル（DuckDB / Supabase 共通）
SELECT case_id, case_title, recommended_commands, solution_summary
FROM case_feature_matrix
WHERE case_title ILIKE '%転記%' OR pain_point ILIKE '%転記%' OR solution_summary ILIKE '%転記%';

SELECT case_id, case_title, recommended_commands
FROM case_feature_matrix
WHERE feat_webrtc_slide_vids = 'TRUE';

SELECT COUNT(*) AS matched_count
FROM case_feature_matrix
WHERE status = 'READY' AND (case_title ILIKE '%キーワード%' OR pain_point ILIKE '%キーワード%');
