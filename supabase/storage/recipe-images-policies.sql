-- Granskningsunderlag. Körs endast i en isolerad miljö före separat produktionsgodkännande.
-- Bucketen skapas via Storage API. test/produktions-ID sätts separat med psql-variabel.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'recipe-images' AND name = 'recipe-images' AND public
      AND file_size_limit = 1000000
      AND allowed_mime_types = ARRAY['image/webp']::text[]
  ) OR 2 <> (
    SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'storage' AND c.relname IN ('objects', 'buckets') AND c.relrowsecurity
  ) THEN
    RAISE EXCEPTION 'Storage bucket or RLS configuration differs';
  END IF;
END $$;

-- Restriktiva regler skyddar bucketen även om andra tillåtande policyer finns.
CREATE POLICY "Recipe images block client insert"
ON storage.objects AS RESTRICTIVE FOR INSERT TO anon, authenticated
WITH CHECK (bucket_id <> 'recipe-images');

CREATE POLICY "Recipe images block client update"
ON storage.objects AS RESTRICTIVE FOR UPDATE TO anon, authenticated
USING (bucket_id <> 'recipe-images') WITH CHECK (bucket_id <> 'recipe-images');

CREATE POLICY "Recipe images block client delete"
ON storage.objects AS RESTRICTIVE FOR DELETE TO anon, authenticated
USING (bucket_id <> 'recipe-images');

CREATE POLICY "Recipe images restrict client inventory"
ON storage.objects AS RESTRICTIVE FOR SELECT TO anon, authenticated
USING (bucket_id <> 'recipe-images' OR (SELECT auth.uid()) = :'recipe_image_admin_id'::uuid);

CREATE POLICY "Recipe images allow admin inventory"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'recipe-images' AND (SELECT auth.uid()) = :'recipe_image_admin_id'::uuid);

-- Endast server-/plattformshantering får ändra den skyddade bucketens konfiguration.
CREATE POLICY "Recipe images block client bucket insert"
ON storage.buckets AS RESTRICTIVE FOR INSERT TO anon, authenticated
WITH CHECK (id <> 'recipe-images' AND name <> 'recipe-images');

CREATE POLICY "Recipe images block client bucket update"
ON storage.buckets AS RESTRICTIVE FOR UPDATE TO anon, authenticated
USING (id <> 'recipe-images' AND name <> 'recipe-images')
WITH CHECK (id <> 'recipe-images' AND name <> 'recipe-images');

CREATE POLICY "Recipe images block client bucket delete"
ON storage.buckets AS RESTRICTIVE FOR DELETE TO anon, authenticated
USING (id <> 'recipe-images' AND name <> 'recipe-images');

COMMIT;
