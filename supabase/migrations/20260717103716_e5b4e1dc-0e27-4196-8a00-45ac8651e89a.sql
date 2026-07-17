
CREATE TABLE public.studio_website_gallery (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES public.studio_assets(id) ON DELETE CASCADE,
  added_at timestamptz NOT NULL DEFAULT now(),
  added_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  UNIQUE (asset_id)
);

GRANT SELECT ON public.studio_website_gallery TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_website_gallery TO authenticated;
GRANT ALL ON public.studio_website_gallery TO service_role;

ALTER TABLE public.studio_website_gallery ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view gallery"
  ON public.studio_website_gallery
  FOR SELECT
  USING (true);

CREATE POLICY "Admins manage gallery"
  ON public.studio_website_gallery
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE INDEX studio_website_gallery_added_at_idx ON public.studio_website_gallery (added_at);
