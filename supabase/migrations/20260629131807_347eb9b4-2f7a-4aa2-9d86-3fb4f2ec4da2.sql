
CREATE POLICY "Admins read studio assets" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'studio-assets' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins upload studio assets" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'studio-assets' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update studio assets" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'studio-assets' AND public.has_role(auth.uid(), 'admin'))
  WITH CHECK (bucket_id = 'studio-assets' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete studio assets" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'studio-assets' AND public.has_role(auth.uid(), 'admin'));
