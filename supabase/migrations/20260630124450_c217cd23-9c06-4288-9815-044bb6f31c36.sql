ALTER TABLE public.studio_assets
  ADD COLUMN IF NOT EXISTS director_score integer,
  ADD COLUMN IF NOT EXISTS director_pass boolean,
  ADD COLUMN IF NOT EXISTS director_status text NOT NULL DEFAULT 'approved',
  ADD COLUMN IF NOT EXISTS director_report jsonb,
  ADD COLUMN IF NOT EXISTS director_reviewed_at timestamptz;

-- Backfill: existing assets predate the gate, keep them visible as approved.
UPDATE public.studio_assets
  SET director_status = 'approved'
  WHERE director_status IS NULL;

CREATE INDEX IF NOT EXISTS studio_assets_director_status_idx
  ON public.studio_assets (director_status);