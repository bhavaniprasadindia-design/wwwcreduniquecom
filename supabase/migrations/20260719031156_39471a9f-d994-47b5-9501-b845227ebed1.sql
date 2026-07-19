
-- Restrict anon access to studio_website_gallery: hide added_by column via a view.
REVOKE SELECT ON public.studio_website_gallery FROM anon;

DROP POLICY IF EXISTS "Public can view gallery" ON public.studio_website_gallery;

-- Replace with authenticated-only SELECT policy (authenticated admin surfaces).
CREATE POLICY "Authenticated can view gallery"
  ON public.studio_website_gallery
  FOR SELECT
  TO authenticated
  USING (true);

-- Public view excludes internal identifiers (added_by).
CREATE OR REPLACE VIEW public.studio_website_gallery_public
WITH (security_invoker = on) AS
  SELECT id, asset_id, added_at
  FROM public.studio_website_gallery;

GRANT SELECT ON public.studio_website_gallery_public TO anon, authenticated;
