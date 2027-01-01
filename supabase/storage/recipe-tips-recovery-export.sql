-- SQL101 – Capture Recipe Image Lifecycle Recovery Metadata
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL row_security = off;
SET LOCAL timezone = 'UTC';

WITH canonical AS (
  SELECT
    (SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY path),'[]'::jsonb)::text FROM recipe_image_internal.paths p) AS paths,
    (SELECT coalesce(jsonb_agg(to_jsonb(d) ORDER BY id),'[]'::jsonb)::text FROM recipe_image_internal.detachments d) AS detachments,
    (SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY id),'[]'::jsonb)::text FROM recipe_image_internal.coordination c) AS coordination
), fingerprints AS (
  SELECT *,
    encode(sha256(convert_to(paths,'UTF8')),'hex') AS paths_sha256,
    encode(sha256(convert_to(detachments,'UTF8')),'hex') AS detachments_sha256,
    encode(sha256(convert_to(coordination,'UTF8')),'hex') AS coordination_sha256
  FROM canonical
)
SELECT jsonb_build_object(
  'format', 'kingas-recipe-image-lifecycle-recovery-v1',
  'read_only', current_setting('transaction_read_only')='on',
  'session_timezone', current_setting('TimeZone'),
  'server_version_num', current_setting('server_version_num')::integer,
  'paths', paths, 'detachments', detachments, 'coordination', coordination,
  'paths_sha256', paths_sha256, 'detachments_sha256', detachments_sha256,
  'coordination_sha256', coordination_sha256,
  'matches_sql100', paths_sha256='4bb98da3e70ef87347908b1261e9668a5245f2b441bdafecc54d761e98928b0b'
    AND detachments_sha256='4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945'
    AND coordination_sha256='15e66d6053e905a06ad0535b29779f491e958d27bf2ca104dd41fb8f04587cc0'
) AS recovery_metadata
FROM fingerprints;

ROLLBACK;
