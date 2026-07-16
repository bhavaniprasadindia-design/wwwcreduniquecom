ALTER TABLE public.studio_assets
  ADD COLUMN IF NOT EXISTS publish_status text NOT NULL DEFAULT 'not_connected',
  ADD COLUMN IF NOT EXISTS scheduled_at timestamptz,
  ADD COLUMN IF NOT EXISTS published_at timestamptz,
  ADD COLUMN IF NOT EXISTS publish_error text;

ALTER TABLE public.studio_assets
  DROP CONSTRAINT IF EXISTS studio_assets_publish_status_check;

ALTER TABLE public.studio_assets
  ADD CONSTRAINT studio_assets_publish_status_check
  CHECK (publish_status IN ('not_connected','ready','scheduled','published','failed'));

CREATE INDEX IF NOT EXISTS studio_assets_publish_status_idx
  ON public.studio_assets (publish_status);

CREATE INDEX IF NOT EXISTS studio_assets_scheduled_at_idx
  ON public.studio_assets (scheduled_at)
  WHERE scheduled_at IS NOT NULL;