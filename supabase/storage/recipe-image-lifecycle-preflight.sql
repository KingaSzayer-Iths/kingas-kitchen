-- SQL95 – Verify Recipe Image Lifecycle Prerequisites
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
  'can_create_schema', has_database_privilege(current_user,current_database(),'CREATE'),
  'can_create_public_function', has_schema_privilege(current_user,'public','CREATE'),
  'can_create_recipe_trigger', has_table_privilege(current_user,'public.recipes','TRIGGER'),
  'can_lock_recipe_table', pg_has_role(current_user::regrole::oid,(SELECT relowner FROM pg_class WHERE oid='public.recipes'::regclass),'USAGE') OR has_table_privilege(current_user,'public.recipes','UPDATE') OR has_table_privilege(current_user,'public.recipes','DELETE') OR has_table_privilege(current_user,'public.recipes','TRUNCATE'),
  'full_metadata_read', (SELECT count(*)=4 AND bool_and(has_schema_privilege(current_user,nspname,'USAGE') AND has_table_privilege(current_user,oid,'SELECT') AND NOT row_security_active(oid)) FROM existing_tables),
  'internal_schema_absent', to_regnamespace('recipe_image_internal') IS NULL,
  'management_rpc_absent', to_regprocedure('public.recipe_image_manage(text,jsonb)') IS NULL,
  'target_triggers_absent', NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.recipes'::regclass AND tgname IN ('recipe_image_guard_statement','recipe_image_guard_row')),
  'recipe_count', (SELECT count(*) FROM public.recipes),
  'private_source_count', (SELECT count(*) FROM public.recipe_sources),
  'bucket_ok', (SELECT count(*)=1 FROM storage.buckets WHERE id='recipe-images' AND name='recipe-images' AND public AND file_size_limit=1000000 AND allowed_mime_types=ARRAY['image/webp']::text[]),
  'storage_rls_active', (SELECT count(*)=2 AND bool_and(relrowsecurity) FROM existing_tables WHERE nspname='storage'),
  'storage_policy_count', (SELECT count(*) FROM pg_policies WHERE schemaname='storage' AND tablename IN ('objects','buckets')),
  'bucket_object_count', (SELECT count(*) FROM target),
  'target_identity_ok', (SELECT count(*)=1 FROM target WHERE id='1267aaac-2fe8-41e2-8b58-0dd144c194c1'::uuid AND name='recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp' AND metadata->>'size'='82' AND metadata->>'mimetype'='image/webp'),
  'target_reference_count', (SELECT count(*) FROM public.recipes WHERE position('b9324b77-2f55-4c60-a2ef-2dcc8b423012' IN lower(image_url))>0),
  'bucket_name_mentions', (SELECT count(*) FROM public.recipes WHERE position('recipe-images' IN lower(image_url))>0),
  'encoded_image_urls', (SELECT count(*) FROM public.recipes WHERE image_url ~ '%[0-9a-fA-F]{2}'),
  'storage_created_at', (SELECT created_at FROM target WHERE id='1267aaac-2fe8-41e2-8b58-0dd144c194c1'::uuid),
  'storage_protection_until', (SELECT greatest(created_at,updated_at)+interval '24 hours' FROM target WHERE id='1267aaac-2fe8-41e2-8b58-0dd144c194c1'::uuid),
  'service_role_recipe_select', has_table_privilege('service_role','public.recipes','SELECT'),
  'service_role_id_select', has_column_privilege('service_role'::name,'public.recipes'::regclass::oid,(SELECT attnum FROM pg_attribute WHERE attrelid='public.recipes'::regclass AND attname='id' AND NOT attisdropped),'SELECT'),
  'service_role_image_url_select', has_column_privilege('service_role'::name,'public.recipes'::regclass::oid,(SELECT attnum FROM pg_attribute WHERE attrelid='public.recipes'::regclass AND attname='image_url' AND NOT attisdropped),'SELECT')
) AS result
UNION ALL SELECT '02_reference_fingerprints', to_jsonb(fingerprints) FROM fingerprints
ORDER BY control;

ROLLBACK;
