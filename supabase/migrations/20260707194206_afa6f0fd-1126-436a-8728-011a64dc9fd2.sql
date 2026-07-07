
CREATE POLICY "training-resources read authenticated" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'training-resources');

CREATE POLICY "training-resources upload own folder" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'training-resources' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "training-resources update own" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'training-resources' AND owner = auth.uid())
  WITH CHECK (bucket_id = 'training-resources' AND owner = auth.uid());

CREATE POLICY "training-resources delete own" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'training-resources' AND owner = auth.uid());
