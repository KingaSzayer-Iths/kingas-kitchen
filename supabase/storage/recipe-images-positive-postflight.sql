-- SQL92: skrivskyddad kontroll av det enda syntetiska objektet och RLS.
BEGIN READ ONLY;

DO $$
BEGIN
  IF (SELECT count(*) FROM storage.objects WHERE bucket_id = 'recipe-images') <> 1
     OR NOT EXISTS (
       SELECT 1 FROM storage.objects WHERE bucket_id = 'recipe-images'
         AND name ~ '^recipes/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$'
     ) OR EXISTS (SELECT 1 FROM auth.users WHERE id = '00000000-0000-4000-8000-000000000001'::uuid) THEN
    RAISE EXCEPTION 'Unexpected synthetic test state';
  END IF;
END $$;

SELECT id AS object_id, name AS object_path,
       metadata->>'size' AS byte_count, metadata->>'mimetype' AS mime_type,
       created_at,
       (SELECT count(*) FROM public.recipes r WHERE position(o.name IN r.image_url) > 0) AS recipe_reference_count,
       current_setting('transaction_read_only') = 'on' AS read_only
FROM storage.objects o
WHERE bucket_id = 'recipe-images';

-- Simuleringen är avgränsad till transaktionen. Ingen Auth-användare skapas.
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';

SELECT current_user = 'authenticated' AS authenticated_role_ok,
       auth.uid() = '00000000-0000-4000-8000-000000000001'::uuid AS synthetic_uid_ok,
       row_security_active('storage.objects'::regclass) AS rls_active,
       count(*) AS visible_object_count,
       current_setting('transaction_read_only') = 'on' AS read_only
FROM storage.objects WHERE bucket_id = 'recipe-images';

ROLLBACK;
