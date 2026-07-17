ALTER TABLE public.studio_brand_profile
  ADD COLUMN IF NOT EXISTS logo_horizontal_path text,
  ADD COLUMN IF NOT EXISTS logo_white_horizontal_path text;