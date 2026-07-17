CREATE TABLE public.studio_landing_hero (
  slug text PRIMARY KEY,
  asset_id uuid REFERENCES public.studio_assets(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.studio_landing_hero TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_landing_hero TO authenticated;
GRANT ALL ON public.studio_landing_hero TO service_role;

ALTER TABLE public.studio_landing_hero ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Landing hero is publicly readable"
  ON public.studio_landing_hero FOR SELECT
  USING (true);

CREATE POLICY "Admins can manage landing hero"
  ON public.studio_landing_hero FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER set_studio_landing_hero_updated_at
  BEFORE UPDATE ON public.studio_landing_hero
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();