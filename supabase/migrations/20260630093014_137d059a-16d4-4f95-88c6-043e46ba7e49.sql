-- Assets library: a central, reusable taxonomy referenced by every Studio module.
CREATE TABLE public.studio_assets_library (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  category text NOT NULL CHECK (category IN ('loan','industry','city','language','offer','campaign_type')),
  name text NOT NULL,
  emoji text,
  description text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  is_favorite boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category, name)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_assets_library TO authenticated;
GRANT ALL ON public.studio_assets_library TO service_role;

ALTER TABLE public.studio_assets_library ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage assets library"
  ON public.studio_assets_library
  FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER set_studio_assets_library_updated_at
  BEFORE UPDATE ON public.studio_assets_library
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX idx_studio_assets_library_category ON public.studio_assets_library (category, sort_order);

-- Seed the default CredUnique asset library.
INSERT INTO public.studio_assets_library (category, name, emoji, sort_order) VALUES
  ('loan','Business Loan','🏢',1),
  ('loan','Working Capital','💼',2),
  ('loan','Loan Against Property','🏡',3),
  ('loan','Housing Loan','🏠',4),
  ('loan','Personal Loan','👤',5),
  ('loan','Vehicle Loan','🚗',6),
  ('loan','Vehicle Refinance','🔄',7),
  ('industry','Trader','🏬',1),
  ('industry','Manufacturer','🏭',2),
  ('industry','Retailer','🛍',3),
  ('industry','Doctor','👨‍⚕',4),
  ('industry','Contractor','🏗',5),
  ('industry','Pharmacy','💊',6),
  ('industry','Restaurant','🍽',7),
  ('industry','Distributor','📦',8),
  ('city','Hyderabad','📍',1),
  ('city','Warangal','📍',2),
  ('city','Karimnagar','📍',3),
  ('city','Khammam','📍',4),
  ('language','English','🇬🇧',1),
  ('language','Telugu','🇮🇳',2),
  ('offer','Free Consultation','🎁',1),
  ('offer','Eligibility Check','✅',2),
  ('offer','Documentation Support','📑',3),
  ('campaign_type','Educational','📚',1),
  ('campaign_type','Lead Generation','🎯',2),
  ('campaign_type','Awareness','📢',3),
  ('campaign_type','Festival','🎉',4),
  ('campaign_type','Testimonial','💬',5),
  ('campaign_type','FAQ','❓',6),
  ('campaign_type','Case Study','📈',7);