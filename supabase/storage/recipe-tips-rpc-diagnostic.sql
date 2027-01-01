-- SQL103A – Verify Historical RPC Fingerprint Serialization
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL row_security = off;

WITH rpc AS (
  SELECT p.*, pg_get_functiondef(p.oid) AS original_definition,
    replace(p.prosrc,chr(13)||chr(10),chr(10)) AS normalized_body,
    CASE p.proname WHEN 'create_recipe' THEN 1 WHEN 'delete_recipe' THEN 2 WHEN 'update_recipe' THEN 4 END AS bit
  FROM pg_proc p
  WHERE p.oid IN ('public.create_recipe(jsonb,text)'::regprocedure,'public.update_recipe(text,jsonb,text)'::regprocedure,'public.delete_recipe(text)'::regprocedure)
), previous AS (
  -- Återskapa tidigare funktionskroppar i minnet. Ingen funktion exekveras eller ändras.
  SELECT rpc.*, CASE WHEN proname='delete_recipe' THEN normalized_body ELSE
    replace(replace(replace(replace(normalized_body,
    replace($guard$    -- Kontrollera JSON-typen innan PostgreSQL konverterar värdet till text.
    IF p_recipe ? 'tips' AND pg_catalog.jsonb_typeof(p_recipe -> 'tips') NOT IN ('string', 'null') THEN
        RAISE EXCEPTION 'Tips måste anges som text.' USING ERRCODE = '22023';
    END IF;
$guard$,chr(13)||chr(10),chr(10)), ''),
    $input$p_recipe - 'tag_ids' - 'tips'$input$, $input$p_recipe - 'tag_ids'$input$),
    replace($normalization$    v_input.tips := NULLIF(pg_catalog.regexp_replace(p_recipe ->> 'tips', '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
$normalization$,chr(13)||chr(10),chr(10)), ''),
    replace($update$        -- En klient som utelämnar tips bevarar befintligt innehåll.
        tips = CASE WHEN p_recipe ? 'tips' THEN v_input.tips ELSE recipes.tips END,
$update$,chr(13)||chr(10),chr(10)), '') END AS previous_body
  FROM rpc
), candidates AS (
  -- Testa alla åtta kombinationer av LF/CRLF i de tre tidigare funktionskropparna.
  -- PostgreSQLs genererade funktionshuvuden och aktuella ägare/ACL behålls exakt.
  SELECT mask, encode(sha256(convert_to(jsonb_agg(jsonb_build_array(
    p.oid::regprocedure::text,
    replace(p.original_definition,p.prosrc,CASE WHEN (mask & p.bit)<>0
      THEN replace(p.previous_body,chr(10),chr(13)||chr(10)) ELSE p.previous_body END),
    p.proowner,p.proacl::text
  ) ORDER BY p.oid::regprocedure::text)::text,'UTF8')),'hex') AS fingerprint
  FROM previous p CROSS JOIN generate_series(0,7) AS masks(mask)
  GROUP BY mask
), diagnostic AS (
  SELECT p.*, encode(sha256(convert_to(previous_body,'UTF8')),'hex') AS previous_body_sha256
  FROM previous p
)
SELECT '01_rpc_attributes' AS control, jsonb_build_object(
  'read_only',current_setting('transaction_read_only')='on',
  'functions',jsonb_agg(jsonb_build_object(
    'signature',p.oid::regprocedure::text,
    'owner',pg_get_userbyid(p.proowner),
    'owner_oid',p.proowner,
    'acl',p.proacl::text,
    'security_invoker',NOT p.prosecdef,
    'volatility',p.provolatile,
    'parallel',p.proparallel,
    'strict',p.proisstrict,
    'configuration',p.proconfig,
    'definition_contains_body',position(p.prosrc IN p.original_definition)>0,
    'previous_body_matches_migration',CASE p.proname
      WHEN 'create_recipe' THEN p.previous_body_sha256='476809500ff6abf046901fe642d1aec3e922965091cb7c4455e9cac34d173956'
      WHEN 'update_recipe' THEN p.previous_body_sha256='2b04da74801c25fb6426fb94f78450b997a90eefc78c8a09e51ee04eea13a837'
      WHEN 'delete_recipe' THEN p.previous_body_sha256='abb1daa059feb0bb8f476b4b1e5381de25f8f83891ee2b914a677f04c8062e19'
      ELSE false END,
    'previous_body_sha256',p.previous_body_sha256,
    'current_body_has_crlf',position(chr(13)||chr(10) IN p.prosrc)>0
  ) ORDER BY p.oid::regprocedure::text)
) AS result FROM diagnostic p
UNION ALL SELECT '02_reference_candidates',jsonb_build_object(
  'candidate_count',count(*),
  'matching_count',count(*) FILTER (WHERE fingerprint='440b046e6b98d0abdeb04d3a16e181aaa626fe93d184100cfc942cadde0d5a9a'),
  'candidates',jsonb_agg(jsonb_build_object(
    'create_line_endings',CASE WHEN (mask & 1)<>0 THEN 'CRLF' ELSE 'LF' END,
    'delete_line_endings',CASE WHEN (mask & 2)<>0 THEN 'CRLF' ELSE 'LF' END,
    'update_line_endings',CASE WHEN (mask & 4)<>0 THEN 'CRLF' ELSE 'LF' END,
    'sha256',fingerprint,
    'matches_sql100',fingerprint='440b046e6b98d0abdeb04d3a16e181aaa626fe93d184100cfc942cadde0d5a9a'
  ) ORDER BY mask)
) FROM candidates
ORDER BY control;

ROLLBACK;
