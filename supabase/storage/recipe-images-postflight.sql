-- Skrivskyddad kontroll efter en separat godkänd installation.
BEGIN READ ONLY;

WITH target_policies AS (
  SELECT tablename, policyname, permissive, roles, cmd, qual, with_check
  FROM pg_policies
  WHERE schemaname = 'storage' AND tablename IN ('objects', 'buckets')
    AND policyname IN (
      'Recipe images block client insert', 'Recipe images block client update',
      'Recipe images block client delete', 'Recipe images restrict client inventory',
      'Recipe images allow admin inventory', 'Recipe images block client bucket insert',
      'Recipe images block client bucket update', 'Recipe images block client bucket delete')
),
identities AS (
  SELECT lower(m.parts[1]) AS admin_id
  FROM target_policies p CROSS JOIN LATERAL regexp_matches(
    coalesce(p.qual, '') || ' ' || coalesce(p.with_check, ''),
    '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})', 'gi') AS m(parts)
),
other_policies AS (
  SELECT tablename, policyname, permissive, roles, cmd,
    encode(sha256(convert_to(coalesce(qual, '') || chr(10) || coalesce(with_check, ''), 'UTF8')), 'hex') AS definition_sha256
  FROM pg_policies p WHERE schemaname = 'storage' AND tablename IN ('objects', 'buckets')
    AND NOT EXISTS (SELECT 1 FROM target_policies t WHERE t.tablename = p.tablename AND t.policyname = p.policyname)
)
SELECT '01_summary' AS control, jsonb_build_object(
  'read_only', current_setting('transaction_read_only') = 'on',
  'bucket_ok', (SELECT count(*) = 1 FROM storage.buckets WHERE id = 'recipe-images' AND name = 'recipe-images'
    AND public AND file_size_limit = 1000000 AND allowed_mime_types = ARRAY['image/webp']::text[]),
  'target_object_count', (SELECT count(*) FROM storage.objects WHERE bucket_id = 'recipe-images'),
  'both_storage_tables_rls', (SELECT count(*) = 2 AND bool_and(c.relrowsecurity)
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'storage' AND c.relname IN ('objects', 'buckets')),
  'target_policy_count', (SELECT count(*) FROM target_policies),
  'restrictive_policy_count', (SELECT count(*) FROM target_policies WHERE permissive = 'RESTRICTIVE'),
  'permissive_policy_count', (SELECT count(*) FROM target_policies WHERE permissive = 'PERMISSIVE'),
  'admin_identity_count', (SELECT count(DISTINCT admin_id) FROM identities),
  'admin_identity_mentions', (SELECT count(*) FROM identities),
  'admin_identity_matches_local', (SELECT coalesce(bool_and(encode(sha256(convert_to(admin_id, 'UTF8')), 'hex') = '52c2c5d402ffd1946fb7f1d7f1c03d41a98547456c93d900f8475f4067e118c4'), false) FROM identities)
) AS result
UNION ALL SELECT '02_target_policies', coalesce(jsonb_agg(jsonb_build_object(
  'table', tablename, 'name', policyname, 'permissive', permissive, 'roles', roles, 'command', cmd,
  'using', regexp_replace(qual, '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', '[ADMIN-ID]', 'gi'),
  'with_check', regexp_replace(with_check, '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', '[ADMIN-ID]', 'gi')
) ORDER BY tablename, policyname), '[]'::jsonb) FROM target_policies
UNION ALL SELECT '03_other_policies', coalesce(jsonb_agg(to_jsonb(p) ORDER BY tablename, policyname), '[]'::jsonb) FROM other_policies p
ORDER BY control;

ROLLBACK;
