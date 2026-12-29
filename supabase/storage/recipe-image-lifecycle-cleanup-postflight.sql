-- SQL99 – Verify Synthetic Recipe Image Cleanup and Permanent Path Block
BEGIN READ ONLY;
SET LOCAL row_security = off;

WITH inventory AS MATERIALIZED (
  SELECT public.recipe_image_manage('list','{}'::jsonb) AS data
), checks AS (
  SELECT
    current_setting('transaction_read_only') = 'on' AS read_only,
    (SELECT count(*) FROM storage.objects WHERE bucket_id='recipe-images') AS bucket_object_count,
    NOT EXISTS (SELECT 1 FROM storage.objects WHERE id='1267aaac-2fe8-41e2-8b58-0dd144c194c1'::uuid OR (bucket_id='recipe-images' AND name='recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp')) AS target_object_absent,
    (SELECT count(*) FROM recipe_image_internal.paths) AS registry_count,
    (SELECT count(*)=1 FROM recipe_image_internal.paths WHERE path='recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp' AND object_id='1267aaac-2fe8-41e2-8b58-0dd144c194c1'::uuid AND state='deleted' AND operation_id IS NOT NULL AND changed_at>='2026-12-29T11:44:49.088047+00:00'::timestamptz) AS permanent_path_block_ok,
    (SELECT count(*) FROM recipe_image_internal.detachments) AS detachment_count,
    (SELECT count(*) FROM public.recipes WHERE recipe_image_internal.references_path(image_url,'recipes/b9324b77-2f55-4c60-a2ef-2dcc8b423012.webp')) AS reference_count,
    (SELECT count(*) FROM public.recipes WHERE recipe_image_internal.ambiguous_reference(image_url)) AS ambiguous_reference_count,
    (SELECT data->>'total'='0' AND data->>'used'='0' AND data->>'unused'='0' AND data->>'totalBytes'='0' AND data->>'sizeComplete'='true' AND jsonb_array_length(data->'images')=0 FROM inventory) AS inventory_empty
)
SELECT *, coalesce(read_only AND bucket_object_count=0 AND target_object_absent AND registry_count=1 AND permanent_path_block_ok AND detachment_count=0 AND reference_count=0 AND ambiguous_reference_count=0 AND inventory_empty,false) AS cleanup_verified
FROM checks;

ROLLBACK;
