
-- Role check function (security definer, admin-only gate for Studio)
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Additive: tag leads by source (existing flows unchanged; default 'website')
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS lead_source text NOT NULL DEFAULT 'website';

-- ============ Knowledge Base ============
CREATE TABLE public.studio_knowledge_base (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_type text NOT NULL DEFAULT 'services',
  title text NOT NULL,
  content text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_knowledge_base TO authenticated;
GRANT ALL ON public.studio_knowledge_base TO service_role;
ALTER TABLE public.studio_knowledge_base ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage knowledge base" ON public.studio_knowledge_base
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============ Calendar Themes ============
CREATE TABLE public.studio_calendar_themes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day_of_week int NOT NULL UNIQUE,
  theme text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_calendar_themes TO authenticated;
GRANT ALL ON public.studio_calendar_themes TO service_role;
ALTER TABLE public.studio_calendar_themes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage calendar themes" ON public.studio_calendar_themes
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============ Trend Reports ============
CREATE TABLE public.studio_trend_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT 'Research run',
  source text NOT NULL DEFAULT 'ai',
  status text NOT NULL DEFAULT 'completed',
  recommendations jsonb NOT NULL DEFAULT '[]'::jsonb,
  raw_signals jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_trend_reports TO authenticated;
GRANT ALL ON public.studio_trend_reports TO service_role;
ALTER TABLE public.studio_trend_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage trend reports" ON public.studio_trend_reports
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============ Posts ============
CREATE TABLE public.studio_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT 'Untitled post',
  status text NOT NULL DEFAULT 'draft',
  variants jsonb NOT NULL DEFAULT '{}'::jsonb,
  platforms text[] NOT NULL DEFAULT '{}',
  language text NOT NULL DEFAULT 'en',
  theme text,
  schedule_at timestamptz,
  campaign_name text,
  destination_url text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  asset_ids uuid[] NOT NULL DEFAULT '{}',
  source_post_id uuid,
  trend_report_id uuid,
  review_notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_posts TO authenticated;
GRANT ALL ON public.studio_posts TO service_role;
ALTER TABLE public.studio_posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage posts" ON public.studio_posts
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============ Assets ============
CREATE TABLE public.studio_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_type text NOT NULL DEFAULT 'image',
  storage_path text NOT NULL,
  mime_type text,
  width int,
  height int,
  source text NOT NULL DEFAULT 'ai',
  title text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_assets TO authenticated;
GRANT ALL ON public.studio_assets TO service_role;
ALTER TABLE public.studio_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage assets" ON public.studio_assets
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============ Publish Log ============
CREATE TABLE public.studio_publish_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid,
  action text NOT NULL,
  platform text,
  status text,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  actor uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_publish_log TO authenticated;
GRANT ALL ON public.studio_publish_log TO service_role;
ALTER TABLE public.studio_publish_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage publish log" ON public.studio_publish_log
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============ Post Metrics ============
CREATE TABLE public.studio_post_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid,
  platform text,
  reach int NOT NULL DEFAULT 0,
  likes int NOT NULL DEFAULT 0,
  comments int NOT NULL DEFAULT 0,
  shares int NOT NULL DEFAULT 0,
  clicks int NOT NULL DEFAULT 0,
  leads_count int NOT NULL DEFAULT 0,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_post_metrics TO authenticated;
GRANT ALL ON public.studio_post_metrics TO service_role;
ALTER TABLE public.studio_post_metrics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage post metrics" ON public.studio_post_metrics
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- updated_at triggers (reuse existing set_updated_at)
CREATE TRIGGER trg_kb_updated BEFORE UPDATE ON public.studio_knowledge_base FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_themes_updated BEFORE UPDATE ON public.studio_calendar_themes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_trend_updated BEFORE UPDATE ON public.studio_trend_reports FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_posts_updated BEFORE UPDATE ON public.studio_posts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_metrics_updated BEFORE UPDATE ON public.studio_post_metrics FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Seed default weekly theme map
INSERT INTO public.studio_calendar_themes (day_of_week, theme) VALUES
  (1, 'Business Loans'),
  (2, 'Home Loans'),
  (3, 'Credit Score / CIBIL'),
  (4, 'MSME & Banking'),
  (5, 'Customer Education'),
  (6, 'Case Studies'),
  (0, 'Founder Insights')
ON CONFLICT (day_of_week) DO NOTHING;
