
DROP POLICY IF EXISTS "Authenticated users can view all custom topics" ON public.studio_custom_topics;
CREATE POLICY "Admins can view custom topics"
  ON public.studio_custom_topics
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Authenticated can view gallery" ON public.studio_website_gallery;
CREATE POLICY "Admins can view gallery"
  ON public.studio_website_gallery
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));
