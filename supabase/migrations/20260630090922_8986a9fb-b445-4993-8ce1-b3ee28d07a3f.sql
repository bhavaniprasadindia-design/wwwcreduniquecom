CREATE TABLE public.studio_brand_profile (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  logo_path text,
  logo_white_path text,
  watermark_path text,
  qr_path text,
  colors jsonb NOT NULL DEFAULT '{}'::jsonb,
  fonts jsonb NOT NULL DEFAULT '[]'::jsonb,
  brand_voice text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  footer_text text NOT NULL DEFAULT '',
  disclaimer text NOT NULL DEFAULT '',
  cta_library jsonb NOT NULL DEFAULT '[]'::jsonb,
  social_links jsonb NOT NULL DEFAULT '{}'::jsonb,
  icon_style text NOT NULL DEFAULT '',
  human_image_style text NOT NULL DEFAULT '',
  layout_style text NOT NULL DEFAULT '',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_brand_profile TO authenticated;
GRANT ALL ON public.studio_brand_profile TO service_role;

ALTER TABLE public.studio_brand_profile ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage brand profile" ON public.studio_brand_profile
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER set_studio_brand_profile_updated_at
  BEFORE UPDATE ON public.studio_brand_profile
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();