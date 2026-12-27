BEGIN;
CREATE POLICY "Admin can upload recipe images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'recipe-images' AND (SELECT auth.uid()) = :'test_admin_id'::uuid AND name ~ '^recipes/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.]webp$');
CREATE POLICY "Admin can read recipe image metadata" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'recipe-images' AND (SELECT auth.uid()) = :'test_admin_id'::uuid);
COMMIT;
