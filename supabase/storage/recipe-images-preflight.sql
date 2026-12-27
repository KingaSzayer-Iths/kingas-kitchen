-- 3D.1D: skrivskyddad produktionsförkontroll. Endast katalog- och kontrollvärden visas.
BEGIN READ ONLY;

WITH expected AS (
  SELECT '52c2c5d402ffd1946fb7f1d7f1c03d41a98547456c93d900f8475f4067e118c4'::text AS admin_hash
),
admin_policies AS (
  SELECT c.relname, pg_get_expr(p.polqual, p.polrelid) AS using_expression,
         pg_get_expr(p.polwithcheck, p.polrelid) AS check_expression
  FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname IN ('recipes', 'recipe_sources') AND p.polcmd = '*'
),
rpc AS (
  SELECT p.proname, pg_get_functiondef(p.oid) AS definition
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname IN ('create_recipe', 'update_recipe', 'delete_recipe')
),
admin_sources AS (
  SELECT 'policy:' || relname AS source, coalesce(using_expression, '') || ' ' || coalesce(check_expression, '') AS definition FROM admin_policies
  UNION ALL SELECT 'rpc:' || proname, definition FROM rpc
),
matched AS (
  SELECT s.source, lower(match_result.parts[1]) AS admin_id
  FROM admin_sources s CROSS JOIN LATERAL regexp_matches(s.definition, '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})', 'gi') AS match_result(parts)
),
identity_check AS (
  SELECT count(DISTINCT source) AS sources_with_id, count(DISTINCT admin_id) AS distinct_ids,
         coalesce(bool_and(encode(sha256(convert_to(admin_id, 'UTF8')), 'hex') = (SELECT admin_hash FROM expected)), false) AS matches_local
  FROM matched
),
role_matrix AS (
  SELECT r.rolname, r.rolsuper, r.rolbypassrls, r.rolcanlogin,
         CASE WHEN r.rolname IN ('anon', 'authenticated') THEN pg_has_role(r.rolname, 'service_role', 'SET') ELSE false END AS can_set_service_role,
         CASE WHEN r.rolname IN ('anon', 'authenticated') THEN pg_has_role(r.rolname, 'postgres', 'SET') ELSE false END AS can_set_postgres
  FROM pg_roles r WHERE r.rolname IN ('anon', 'authenticated', 'service_role', 'authenticator')
),
storage_tables AS (
  SELECT c.relname, c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS force_rls,
         pg_get_userbyid(c.relowner) AS owner
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'storage' AND c.relname IN ('objects', 'buckets')
),
storage_policies AS (
  SELECT tablename, policyname, permissive, roles, cmd,
         position('recipe-images' IN coalesce(qual, '') || ' ' || coalesce(with_check, '')) > 0 AS mentions_target_bucket,
         encode(sha256(convert_to(coalesce(qual, '') || chr(10) || coalesce(with_check, ''), 'UTF8')), 'hex') AS definition_sha256
  FROM pg_policies WHERE schemaname = 'storage' AND tablename IN ('objects', 'buckets')
),
privileges AS (
  SELECT r.rolname, t.relname, privilege,
         has_table_privilege(r.rolname, format('storage.%I', t.relname), privilege) AS allowed,
         has_table_privilege(r.rolname, format('storage.%I', t.relname), privilege || ' WITH GRANT OPTION') AS grant_option
  FROM role_matrix r CROSS JOIN storage_tables t
  CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) AS perms(privilege)
  WHERE r.rolname IN ('anon','authenticated','service_role')
)
SELECT '01_summary' AS control, jsonb_build_object(
  'read_only', current_setting('transaction_read_only') = 'on',
  'postgres_version', current_setting('server_version'),
  'target_bucket_count', (SELECT count(*) FROM storage.buckets WHERE id = 'recipe-images' OR name = 'recipe-images'),
  'target_object_count', (SELECT count(*) FROM storage.objects WHERE bucket_id = 'recipe-images'),
  'storage_table_count', (SELECT count(*) FROM storage_tables),
  'both_storage_tables_rls', (SELECT count(*) = 2 AND bool_and(rls_enabled) FROM storage_tables),
  'target_policy_name_conflicts', (SELECT count(*) FROM storage_policies WHERE policyname IN (
    'Recipe images block client insert','Recipe images block client update','Recipe images block client delete',
    'Recipe images restrict client inventory','Recipe images allow admin inventory',
    'Recipe images block client bucket insert','Recipe images block client bucket update','Recipe images block client bucket delete')),
  'target_policy_references', (SELECT count(*) FROM storage_policies WHERE mentions_target_bucket),
  'storage_policy_count', (SELECT count(*) FROM storage_policies),
  'storage_bucket_count', (SELECT count(*) FROM storage.buckets),
  'admin_policy_count', (SELECT count(*) FROM admin_policies),
  'admin_rpc_count', (SELECT count(*) FROM rpc),
  'admin_sources_with_id', (SELECT sources_with_id FROM identity_check),
  'distinct_admin_id_count', (SELECT distinct_ids FROM identity_check),
  'admin_identity_matches_local', (SELECT matches_local FROM identity_check),
  'admin_auth_user_exists_and_active', (SELECT count(*) = 1 FROM auth.users u
    WHERE encode(sha256(convert_to(lower(u.id::text), 'UTF8')), 'hex') = (SELECT admin_hash FROM expected)
      AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until < now())),
  'client_roles_safe', (SELECT count(*) = 2 AND bool_and(NOT rolsuper AND NOT rolbypassrls AND NOT can_set_service_role AND NOT can_set_postgres) FROM role_matrix WHERE rolname IN ('anon','authenticated')),
  'service_role_bypasses_rls', (SELECT rolbypassrls FROM role_matrix WHERE rolname = 'service_role'),
  'admin_can_list_objects', (SELECT allowed FROM privileges WHERE rolname = 'authenticated' AND relname = 'objects' AND privilege = 'SELECT'),
  'client_grant_options', (SELECT count(*) FROM privileges WHERE rolname IN ('anon','authenticated') AND grant_option)
) AS result
UNION ALL SELECT '02_storage_tables', coalesce(jsonb_agg(to_jsonb(t) ORDER BY relname), '[]'::jsonb) FROM storage_tables t
UNION ALL SELECT '03_storage_policies', coalesce(jsonb_agg(to_jsonb(p) ORDER BY tablename, policyname), '[]'::jsonb) FROM storage_policies p
UNION ALL SELECT '04_roles', coalesce(jsonb_agg(to_jsonb(r) ORDER BY rolname), '[]'::jsonb) FROM role_matrix r
UNION ALL SELECT '05_table_privileges', coalesce(jsonb_agg(to_jsonb(p) ORDER BY rolname, relname, privilege), '[]'::jsonb) FROM privileges p
ORDER BY control;

ROLLBACK;
