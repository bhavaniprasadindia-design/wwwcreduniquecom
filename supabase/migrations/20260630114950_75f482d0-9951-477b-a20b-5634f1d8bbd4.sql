CREATE TABLE public.studio_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  objective text NOT NULL,
  priority text NOT NULL DEFAULT 'Medium',
  inputs jsonb NOT NULL DEFAULT '{}'::jsonb,
  brief jsonb,
  stages jsonb NOT NULL DEFAULT '{}'::jsonb,
  health jsonb,
  recommendation text,
  status text NOT NULL DEFAULT 'brief',
  trend_report_id uuid,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_campaigns TO authenticated;
GRANT ALL ON public.studio_campaigns TO service_role;

ALTER TABLE public.studio_campaigns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage campaigns" ON public.studio_campaigns
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER set_studio_campaigns_updated_at
  BEFORE UPDATE ON public.studio_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.studio_posts ADD COLUMN IF NOT EXISTS campaign_id uuid;