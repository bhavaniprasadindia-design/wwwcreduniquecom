ALTER TABLE public.studio_assets
  ADD COLUMN IF NOT EXISTS publish_checked_at timestamptz,
  ADD COLUMN IF NOT EXISTS publish_public_url text;

CREATE INDEX IF NOT EXISTS studio_publish_log_action_status_idx
  ON public.studio_publish_log (action, status, created_at DESC);