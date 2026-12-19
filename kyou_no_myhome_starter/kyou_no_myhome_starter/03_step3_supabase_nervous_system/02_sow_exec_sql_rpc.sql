-- STEP 3 補助: SQL over Web (SoW) 用 exec_sql(query) RPC
CREATE OR REPLACE FUNCTION public.exec_sql(query text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result_json jsonb;
  cmd_tag text;
BEGIN
  IF query IS NULL OR trim(query) = '' THEN
    RAISE EXCEPTION 'SQL query is empty';
  END IF;

  IF regexp_replace(upper(trim(query)), '^(/\*.*?\*/\s*|--[^\n]*\n\s*)*', '') ~ '^(SELECT|WITH|SHOW|EXPLAIN)' THEN
    EXECUTE format('SELECT COALESCE(jsonb_agg(row_to_json(t)), ''[]''::jsonb) FROM (%s) t', regexp_replace(query, ';\s*$', ''))
      INTO result_json;
    RETURN result_json;
  ELSE
    EXECUTE query;
    GET DIAGNOSTICS cmd_tag = ROW_COUNT;
    RETURN jsonb_build_array(jsonb_build_object('status', 'OK', 'affected_rows', cmd_tag));
  END IF;
END;
$$;
