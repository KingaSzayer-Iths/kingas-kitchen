-- SQL98 – Verify Synthetic Recipe Image Cleanup Eligibility
BEGIN READ ONLY;
SET LOCAL row_security = off;

WITH target AS (
  SELECT * FROM storage.objects WHERE bucket_id = 'recipe-images'
), inventory AS MATERIALIZED (
  SELECT public.recipe_image_manage('list','{}'::jsonb) AS data
), item AS (
  SELECT x AS data FROM inventory CROSS JOIN LATERAL jsonb_array_elements(inventory.data->'images') x
  WHERE x->>'path'='recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp'
), checks AS (
  SELECT
    current_setting('transaction_read_only') = 'on' AS read_only,
    now() AS server_time,
    (SELECT count(*) FROM target) AS bucket_object_count,
    (SELECT count(*)=1 FROM target WHERE id='1267aaac-2fe8-41e2-8b58-0dd144c194c1'::uuid AND name='recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp' AND metadata->>'size'='82' AND metadata->>'mimetype'='image/webp') AS target_identity_ok,
    (SELECT count(*)=1 FROM recipe_image_internal.paths p JOIN target o ON o.id=p.object_id AND o.name=p.path WHERE p.path='recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp' AND p.state='available' AND p.operation_id IS NULL) AS target_registration_ok,
    (SELECT count(*) FROM public.recipes WHERE recipe_image_internal.references_path(image_url,'recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp')) AS reference_count,
    (SELECT count(*) FROM public.recipes WHERE recipe_image_internal.ambiguous_reference(image_url)) AS ambiguous_reference_count,
    (SELECT count(*) FROM recipe_image_internal.detachments WHERE path='recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp' AND verified_at IS NULL) AS pending_review_count,
    (SELECT data->>'total'='1' AND data->>'used'='0' AND data->>'unused'='1' AND data->>'totalBytes'='82' AND data->>'sizeComplete'='true' AND jsonb_array_length(data->'images')=1 FROM inventory) AS inventory_ok,
    (SELECT data->>'status' FROM item) AS image_status,
    (SELECT (data->>'protectionUntil')::timestamptz FROM item) AS protection_until,
    (SELECT (data->>'protectionUntil')::timestamptz='2026-12-29T11:44:49.088047+00:00'::timestamptz FROM item) AS protection_until_matches,
    (SELECT (data->>'protectionUntil')::timestamptz<=now() FROM item) AS protection_elapsed,
    (SELECT data->>'objectId'='1267aaac-2fe8-41e2-8b58-0dd144c194c1' AND data->>'registeredId'='1267aaac-2fe8-41e2-8b58-0dd144c194c1' AND data->>'size'='82' AND jsonb_array_length(data->'recipes')=0 AND jsonb_array_length(data->'reviews')=0 AND data->>'canResume'='false' AND data->>'canRecoverUpload'='false' FROM item) AS inventory_identity_ok
)
SELECT *, coalesce(read_only AND bucket_object_count=1 AND target_identity_ok AND target_registration_ok AND reference_count=0 AND ambiguous_reference_count=0 AND pending_review_count=0 AND inventory_ok AND inventory_identity_ok AND image_status='ready' AND protection_until_matches AND protection_elapsed,false) AS eligible_for_separate_cleanup_approval
FROM checks;

ROLLBACK;
