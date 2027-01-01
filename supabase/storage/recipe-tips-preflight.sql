-- SQL100 – Verify Recipe Tips Migration Prerequisites
BEGIN READ ONLY;
SET LOCAL row_security = off;

WITH target AS (
  SELECT * FROM storage.objects WHERE bucket_id = 'recipe-images'
), existing_tables AS (
  SELECT c.oid, n.nspname, c.relname, c.relowner, c.relacl, c.relrowsecurity, c.relforcerowsecurity
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE (n.nspname, c.relname) IN (('public','recipes'), ('public','recipe_sources'), ('storage','objects'), ('storage','buckets'))
), fingerprints AS (
  SELECT
    (SELECT encode(sha256(convert_to(jsonb_agg(jsonb_build_array(nspname,relname,relowner,relacl::text,relrowsecurity,relforcerowsecurity) ORDER BY nspname,relname)::text,'UTF8')),'hex') FROM existing_tables) AS table_acl_sha256,
    (SELECT encode(sha256(convert_to(jsonb_agg(jsonb_build_array(t.nspname,t.relname,a.attnum,a.attname,a.attacl::text) ORDER BY t.nspname,t.relname,a.attnum)::text,'UTF8')),'hex') FROM existing_tables t JOIN pg_attribute a ON a.attrelid=t.oid WHERE a.attnum>0 AND NOT a.attisdropped) AS column_acl_sha256,
    (SELECT encode(sha256(convert_to(jsonb_agg(jsonb_build_array(p.oid::regprocedure::text,pg_get_functiondef(p.oid),p.proowner,p.proacl::text) ORDER BY p.oid::regprocedure::text)::text,'UTF8')),'hex') FROM pg_proc p WHERE p.oid IN ('public.create_recipe(jsonb,text)'::regprocedure,'public.update_recipe(text,jsonb,text)'::regprocedure,'public.delete_recipe(text)'::regprocedure)) AS recipe_rpc_sha256,
    (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.schemaname,p.tablename,p.policyname),'[]'::jsonb)::text,'UTF8')),'hex') FROM pg_policies p WHERE (p.schemaname,p.tablename) IN (('public','recipes'),('public','recipe_sources'),('storage','objects'),('storage','buckets'))) AS policies_sha256
)
SELECT '01_summary' AS control, jsonb_build_object(
  'read_only', current_setting('transaction_read_only') = 'on',
  'server_version_num', current_setting('server_version_num')::integer,
  'installation_role_is_postgres', current_user = 'postgres',
  'recipe_column_count', (SELECT count(*) FROM pg_attribute WHERE attrelid='public.recipes'::regclass AND attnum>0 AND NOT attisdropped),
  'tips_absent', NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid='public.recipes'::regclass AND attname='tips' AND NOT attisdropped),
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
  'service_role_recipe_select', has_table_privilege('service_role','public.recipes','SELECT')
) AS result
UNION ALL SELECT '02_reference_fingerprints', to_jsonb(fingerprints) FROM fingerprints
UNION ALL SELECT '03_lifecycle_fingerprints', jsonb_build_object(
  'paths_sha256', (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(p) ORDER BY path),'[]'::jsonb)::text,'UTF8')),'hex') FROM recipe_image_internal.paths p),
  'detachments_sha256', (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(d) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM recipe_image_internal.detachments d),
  'coordination_sha256', (SELECT encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(c) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') FROM recipe_image_internal.coordination c)
)
ORDER BY control;
ROLLBACK;
