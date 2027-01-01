-- SQL103 - Verify Recipe Tips Schema, RPC and Image Lifecycle After Migration
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL row_security = off;
SET LOCAL timezone = 'UTC';

WITH target AS (
  SELECT * FROM storage.objects WHERE bucket_id = 'recipe-images'
), existing_tables AS (
  SELECT c.oid, n.nspname, c.relname, c.relowner, c.relacl, c.relrowsecurity, c.relforcerowsecurity
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE (n.nspname, c.relname) IN (('public','recipes'), ('public','recipe_sources'), ('storage','objects'), ('storage','buckets'))
), rpc AS (
  SELECT p.*, pg_get_functiondef(p.oid) AS original_definition,
    replace(pg_get_functiondef(p.oid),chr(13)||chr(10),chr(10)) AS definition,
    encode(sha256(convert_to(replace(p.prosrc,chr(13)||chr(10),chr(10)),'UTF8')),'hex') AS body_sha256
  FROM pg_proc p WHERE p.oid IN ('public.create_recipe(jsonb,text)'::regprocedure,'public.update_recipe(text,jsonb,text)'::regprocedure,'public.delete_recipe(text)'::regprocedure)
), reconstructed AS (
  -- Bevara DELETE:s ursprungliga radslut i den historiska kontrollsumman.
  SELECT rpc.*, CASE WHEN proname='delete_recipe' THEN original_definition ELSE
    replace(replace(replace(replace(definition, $guard$    -- Kontrollera JSON-typen innan PostgreSQL konverterar värdet till text.
    IF p_recipe ? 'tips' AND pg_catalog.jsonb_typeof(p_recipe -> 'tips') NOT IN ('string', 'null') THEN
        RAISE EXCEPTION 'Tips måste anges som text.' USING ERRCODE = '22023';
    END IF;
$guard$, ''),
    $input$p_recipe - 'tag_ids' - 'tips'$input$, $input$p_recipe - 'tag_ids'$input$),
    $normalization$    v_input.tips := NULLIF(pg_catalog.regexp_replace(p_recipe ->> 'tips', '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
$normalization$, ''),
    $update$        -- En klient som utelämnar tips bevarar befintligt innehåll.
        tips = CASE WHEN p_recipe ? 'tips' THEN v_input.tips ELSE recipes.tips END,
$update$, '') END AS previous_definition
  FROM rpc
), fingerprints AS (
  SELECT
    (SELECT encode(sha256(convert_to(jsonb_agg(jsonb_build_array(nspname,relname,relowner,relacl::text,relrowsecurity,relforcerowsecurity) ORDER BY nspname,relname)::text,'UTF8')),'hex') FROM existing_tables) AS table_acl_sha256,
    (SELECT encode(sha256(convert_to(jsonb_agg(jsonb_build_array(t.nspname,t.relname,a.attnum,a.attname,a.attacl::text) ORDER BY t.nspname,t.relname,a.attnum)::text,'UTF8')),'hex') FROM existing_tables t JOIN pg_attribute a ON a.attrelid=t.oid WHERE a.attnum>0 AND NOT a.attisdropped AND NOT (t.nspname='public' AND t.relname='recipes' AND a.attname='tips')) AS column_acl_sha256,
    (SELECT encode(sha256(convert_to(jsonb_agg(jsonb_build_array(p.oid::regprocedure::text,p.previous_definition,p.proowner,p.proacl::text) ORDER BY p.oid::regprocedure::text)::text,'UTF8')),'hex') FROM reconstructed p) AS reconstructed_pre_migration_rpc_sha256,
    (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.schemaname,p.tablename,p.policyname),'[]'::jsonb)::text,'UTF8')),'hex') FROM pg_policies p WHERE (p.schemaname,p.tablename) IN (('public','recipes'),('public','recipe_sources'),('storage','objects'),('storage','buckets'))) AS policies_sha256
)
SELECT '01_summary' AS control, jsonb_build_object(
  'read_only', current_setting('transaction_read_only') = 'on',
  'server_version_num', current_setting('server_version_num')::integer,
  'installation_role_is_postgres', current_user = 'postgres',
  'recipe_column_count', (SELECT count(*) FROM pg_attribute WHERE attrelid='public.recipes'::regclass AND attnum>0 AND NOT attisdropped),
  'tips_column_ok', (SELECT count(*)=1 FROM pg_attribute WHERE attrelid='public.recipes'::regclass AND attname='tips' AND attnum=22 AND atttypid='text'::regtype AND NOT attnotnull AND NOT atthasdef AND NOT attisdropped AND attacl IS NULL),
  'null_tips_count', (SELECT count(*) FROM public.recipes WHERE tips IS NULL),
  'non_null_tips_count', (SELECT count(*) FROM public.recipes WHERE tips IS NOT NULL),
  'recipe_count', (SELECT count(*) FROM public.recipes),
  'private_source_count', (SELECT count(*) FROM public.recipe_sources),
  'bucket_ok', (SELECT count(*)=1 FROM storage.buckets WHERE id='recipe-images' AND name='recipe-images' AND public AND file_size_limit=1000000 AND allowed_mime_types=ARRAY['image/webp']::text[]),
  'storage_rls_active', (SELECT count(*)=2 AND bool_and(relrowsecurity) FROM existing_tables WHERE nspname='storage'),
  'storage_policy_count', (SELECT count(*) FROM pg_policies WHERE schemaname='storage' AND tablename IN ('objects','buckets')),
  'bucket_object_count', (SELECT count(*) FROM target),
  'registry_count', (SELECT count(*) FROM recipe_image_internal.paths),
  'active_path_count', (SELECT count(*) FROM recipe_image_internal.paths WHERE state IN ('uploading','reserved','deleting')),
  'detachment_count', (SELECT count(*) FROM recipe_image_internal.detachments),
  'pending_review_count', (SELECT count(*) FROM recipe_image_internal.detachments WHERE verified_at IS NULL),
  'permanent_path_block_ok', (SELECT count(*)=1 FROM recipe_image_internal.paths WHERE path='recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp' AND object_id='1267aaac-2fe8-41e2-8b58-0dd144c194c1'::uuid AND state='deleted' AND operation_id IS NOT NULL AND changed_at>='2026-12-29T11:44:49.088047+00:00'::timestamptz),
  'target_object_absent', NOT EXISTS (SELECT 1 FROM storage.objects WHERE id='1267aaac-2fe8-41e2-8b58-0dd144c194c1'::uuid OR (bucket_id='recipe-images' AND name='recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp')),
  'reference_count', (SELECT count(*) FROM public.recipes WHERE recipe_image_internal.references_path(image_url,'recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp')),
  'ambiguous_reference_count', (SELECT count(*) FROM public.recipes WHERE recipe_image_internal.ambiguous_reference(image_url)),
  'coordination_count', (SELECT count(*) FROM recipe_image_internal.coordination WHERE id=1),
  'lifecycle_trigger_count', (SELECT count(*) FROM pg_trigger WHERE tgrelid='public.recipes'::regclass AND tgname IN ('recipe_image_guard_statement','recipe_image_guard_row') AND tgenabled='O'),
  'service_role_recipe_select', has_table_privilege('service_role','public.recipes','SELECT'),
  'anon_tips_select', has_column_privilege('anon','public.recipes','tips','SELECT'),
  'anon_tips_insert', has_column_privilege('anon','public.recipes','tips','INSERT'),
  'anon_tips_update', has_column_privilege('anon','public.recipes','tips','UPDATE'),
  'authenticated_tips_select', has_column_privilege('authenticated','public.recipes','tips','SELECT'),
  'authenticated_tips_insert', has_column_privilege('authenticated','public.recipes','tips','INSERT'),
  'authenticated_tips_update', has_column_privilege('authenticated','public.recipes','tips','UPDATE'),
  'service_role_tips_select', has_column_privilege('service_role','public.recipes','tips','SELECT')
) AS result
UNION ALL SELECT '02_reference_fingerprints', to_jsonb(fingerprints) FROM fingerprints
UNION ALL SELECT '03_lifecycle_fingerprints', jsonb_build_object(
  'paths_sha256', (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(p) ORDER BY path),'[]'::jsonb)::text,'UTF8')),'hex') FROM recipe_image_internal.paths p),
  'detachments_sha256', (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(d) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM recipe_image_internal.detachments d),
  'coordination_sha256', (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(c) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM recipe_image_internal.coordination c)
)
UNION ALL SELECT '04_rpc_definitions', coalesce(jsonb_agg(jsonb_build_object(
  'signature', p.oid::regprocedure::text, 'owner', pg_get_userbyid(p.proowner),
  'security_invoker', NOT p.prosecdef, 'body_sha256', p.body_sha256,
  'body_matches_migration', CASE p.proname
    WHEN 'create_recipe' THEN p.body_sha256='8fc6a70fd6a8ea9b633fb4ca4d73867787c4cd4063d2ab5541305034d7d3588b'
    WHEN 'update_recipe' THEN p.body_sha256='b8c7c11348661aef1b019a826c10de41df7d4602115a52682e1830995ac52bf2'
    WHEN 'delete_recipe' THEN p.body_sha256='abb1daa059feb0bb8f476b4b1e5381de25f8f83891ee2b914a677f04c8062e19'
    ELSE false END,
  'anon_execute', has_function_privilege('anon',p.oid,'EXECUTE'),
  'authenticated_execute', has_function_privilege('authenticated',p.oid,'EXECUTE'),
  'service_role_execute', has_function_privilege('service_role',p.oid,'EXECUTE')
) ORDER BY p.oid::regprocedure::text),'[]'::jsonb) FROM rpc p
ORDER BY control;
ROLLBACK;
