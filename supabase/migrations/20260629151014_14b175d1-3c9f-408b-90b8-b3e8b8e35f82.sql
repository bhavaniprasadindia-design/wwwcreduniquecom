CREATE TABLE public.studio_publish_targets (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id uuid NOT NULL REFERENCES public.studio_posts(id) ON DELETE CASCADE,
  platform text NOT NULL,
  mode text NOT NULL DEFAULT 'manual',
  status text NOT NULL DEFAULT 'pending',
  platform_post_id text,
  permalink text,
  tracked_url text,
  error text,
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 3,
  scheduled_at timestamp with time zone,
  last_attempt_at timestamp with time zone,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (post_id, platform)
);

CREATE INDEX idx_studio_publish_targets_post ON public.studio_publish_targets(post_id);
CREATE INDEX idx_studio_publish_targets_status ON public.studio_publish_targets(status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_publish_targets TO authenticated;
GRANT ALL ON public.studio_publish_targets TO service_role;

ALTER TABLE public.studio_publish_targets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage publish targets"
  ON public.studio_publish_targets
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER set_studio_publish_targets_updated_at
  BEFORE UPDATE ON public.studio_publish_targets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();