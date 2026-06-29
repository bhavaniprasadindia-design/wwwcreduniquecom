
ALTER TABLE public.studio_assets
  ADD COLUMN IF NOT EXISTS creative_type text,
  ADD COLUMN IF NOT EXISTS prompt text,
  ADD COLUMN IF NOT EXISTS aspect text,
  ADD COLUMN IF NOT EXISTS size_bytes bigint,
  ADD COLUMN IF NOT EXISTS original_name text,
  ADD COLUMN IF NOT EXISTS post_id uuid REFERENCES public.studio_posts(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS studio_assets_post_id_idx ON public.studio_assets(post_id);
CREATE INDEX IF NOT EXISTS studio_assets_created_by_idx ON public.studio_assets(created_by);
