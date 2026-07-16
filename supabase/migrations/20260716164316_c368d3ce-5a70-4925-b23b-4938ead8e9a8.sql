
ALTER TABLE public.studio_assets
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'pending';

ALTER TABLE public.studio_assets
  DROP CONSTRAINT IF EXISTS studio_assets_review_status_check;

ALTER TABLE public.studio_assets
  ADD CONSTRAINT studio_assets_review_status_check
  CHECK (review_status IN ('pending','approved','rejected'));

CREATE INDEX IF NOT EXISTS studio_assets_review_status_idx
  ON public.studio_assets(review_status);
