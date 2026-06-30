ALTER TABLE public.studio_assets_library
  DROP CONSTRAINT IF EXISTS studio_assets_library_category_check;

ALTER TABLE public.studio_assets_library
  ADD CONSTRAINT studio_assets_library_category_check
  CHECK (category = ANY (ARRAY['loan'::text, 'industry'::text, 'city'::text, 'language'::text, 'offer'::text, 'campaign_type'::text, 'audience'::text]));