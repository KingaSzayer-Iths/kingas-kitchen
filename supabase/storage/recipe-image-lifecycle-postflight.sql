-- SQL97 – Verify Recipe Image Lifecycle Installation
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
), api_roles AS (
  SELECT oid,rolname FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role')
), internal_tables AS (
  SELECT c.oid,c.relname,c.relowner FROM pg_class c WHERE c.relnamespace='recipe_image_internal'::regnamespace AND c.relkind='r'
), internal_functions AS (
  SELECT p.oid,p.proname,p.proowner,p.proconfig,p.prosecdef FROM pg_proc p WHERE p.pronamespace='recipe_image_internal'::regnamespace
), management AS (
  SELECT * FROM pg_proc WHERE oid='public.recipe_image_manage(text,jsonb)'::regprocedure
), management_acl AS (
  SELECT x.* FROM management m CROSS JOIN LATERAL aclexplode(m.proacl) x
), inventory AS MATERIALIZED (
  SELECT public.recipe_image_manage('list','{}'::jsonb) AS data
), item AS (
  SELECT x AS data FROM inventory CROSS JOIN LATERAL jsonb_array_elements(inventory.data->'images') x
  WHERE x->>'path'='recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp'
)
SELECT '01_summary' AS control, jsonb_build_object(
  'read_only', current_setting('transaction_read_only') = 'on',
  'server_version_num', current_setting('server_version_num')::integer,
  'private_schema_owner_ok', (SELECT nspowner=current_user::regrole::oid FROM pg_namespace WHERE oid='recipe_image_internal'::regnamespace),
  'internal_tables_ok', (SELECT count(*)=3 AND bool_and(relname IN ('coordination','paths','detachments') AND relowner=current_user::regrole::oid) FROM internal_tables),
  'internal_functions_ok', (SELECT count(*)=9 AND bool_and(proname IN ('lock_references','canonical_path','reference_text','ambiguous_reference','references_path','guard_statement','guard_row','review_token','inventory') AND proowner=current_user::regrole::oid) FROM internal_functions),
  'internal_schema_private', (SELECT count(*)=3 AND bool_and(NOT has_schema_privilege(oid,'recipe_image_internal','USAGE') AND NOT has_schema_privilege(oid,'recipe_image_internal','CREATE')) FROM api_roles),
  'internal_tables_private', NOT EXISTS (SELECT 1 FROM api_roles r CROSS JOIN internal_tables t WHERE has_table_privilege(r.oid,t.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')),
  'internal_functions_private', NOT EXISTS (SELECT 1 FROM api_roles r CROSS JOIN internal_functions f WHERE has_function_privilege(r.oid,f.oid,'EXECUTE')),
  'management_function_ok', (SELECT count(*)=1 AND bool_and(proowner=current_user::regrole::oid AND prosecdef AND provolatile='v' AND proconfig @> ARRAY['search_path=""','row_security=off']) FROM management),
  'management_acl_ok', (SELECT count(*)=2 AND count(*) FILTER(WHERE grantee='service_role'::regrole::oid AND NOT is_grantable)=1 AND bool_and(privilege_type='EXECUTE' AND grantor=current_user::regrole::oid AND grantee IN (current_user::regrole::oid,'service_role'::regrole::oid)) FROM management_acl),
  'management_client_blocked', NOT has_function_privilege('anon','public.recipe_image_manage(text,jsonb)','EXECUTE') AND NOT has_function_privilege('authenticated','public.recipe_image_manage(text,jsonb)','EXECUTE'),
  'management_service_allowed', has_function_privilege('service_role','public.recipe_image_manage(text,jsonb)','EXECUTE'),
  'statement_guard_ok', (SELECT count(*)=1 FROM pg_trigger WHERE tgrelid='public.recipes'::regclass AND tgname='recipe_image_guard_statement' AND tgfoid='recipe_image_internal.guard_statement()'::regprocedure AND tgenabled='O' AND tgtype=30 AND tgqual IS NULL AND tgnargs=0),
  'row_guard_ok', (SELECT count(*)=1 FROM pg_trigger WHERE tgrelid='public.recipes'::regclass AND tgname='recipe_image_guard_row' AND tgfoid='recipe_image_internal.guard_row()'::regprocedure AND tgenabled='O' AND tgtype=31 AND tgqual IS NULL AND tgnargs=0 AND tgattr::text=(SELECT attnum::text FROM pg_attribute WHERE attrelid='public.recipes'::regclass AND attname='image_url' AND NOT attisdropped)),
  'origin_https', (SELECT count(*)=1 AND bool_and(id=1 AND origin ~ '^https://[a-zA-Z0-9.-]+$') FROM recipe_image_internal.coordination),
  'origin_sha256', (SELECT encode(sha256(convert_to(origin,'UTF8')),'hex') FROM recipe_image_internal.coordination WHERE id=1),
  'recipe_count', (SELECT count(*) FROM public.recipes),
  'private_source_count', (SELECT count(*) FROM public.recipe_sources),
  'bucket_object_count', (SELECT count(*) FROM target),
  'target_identity_ok', (SELECT count(*)=1 FROM target WHERE id='1267aaac-2fe8-41e2-8b58-0dd144c194c1'::uuid AND name='recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp' AND metadata->>'size'='82' AND metadata->>'mimetype'='image/webp'),
  'registered_path_count', (SELECT count(*) FROM recipe_image_internal.paths),
  'target_registration_ok', (SELECT count(*)=1 FROM recipe_image_internal.paths p JOIN target o ON o.id=p.object_id AND o.name=p.path WHERE p.path='recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp' AND p.state='available' AND p.operation_id IS NULL AND p.changed_at=coalesce(o.updated_at,o.created_at)),
  'detachment_count', (SELECT count(*) FROM recipe_image_internal.detachments),
  'target_reference_count', (SELECT count(*) FROM public.recipes WHERE recipe_image_internal.references_path(image_url,'recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp')),
  'ambiguous_reference_count', (SELECT count(*) FROM public.recipes WHERE recipe_image_internal.ambiguous_reference(image_url)),
  'inventory_ok', (SELECT data->>'total'='1' AND data->>'used'='0' AND data->>'unused'='1' AND data->>'totalBytes'='82' AND data->>'sizeComplete'='true' AND jsonb_array_length(data->'images')=1 FROM inventory),
  'image_status', (SELECT data->>'status' FROM item),
  'protection_until', (SELECT data->>'protectionUntil' FROM item),
  'status_matches_protection', (SELECT data->>'status'=CASE WHEN (data->>'protectionUntil')::timestamptz>now() THEN 'protected' ELSE 'ready' END FROM item),
  'service_role_recipe_select', has_table_privilege('service_role','public.recipes','SELECT'),
  'service_role_id_select', has_column_privilege('service_role'::name,'public.recipes'::regclass::oid,(SELECT attnum FROM pg_attribute WHERE attrelid='public.recipes'::regclass AND attname='id' AND NOT attisdropped),'SELECT'),
  'service_role_image_url_select', has_column_privilege('service_role'::name,'public.recipes'::regclass::oid,(SELECT attnum FROM pg_attribute WHERE attrelid='public.recipes'::regclass AND attname='image_url' AND NOT attisdropped),'SELECT')
) AS result
UNION ALL SELECT '02_reference_fingerprints', to_jsonb(fingerprints) FROM fingerprints
ORDER BY control;

ROLLBACK;
