-- Creative Director Intelligence: persist the divergence-checked Art Director
-- shot brief per asset. Additive, nullable — no impact on the existing engine.
ALTER TABLE public.studio_assets
  ADD COLUMN IF NOT EXISTS visual_brief jsonb;

COMMENT ON COLUMN public.studio_assets.visual_brief IS
  'Finalized, divergence-checked Art Director shot brief (subject, setting, composition, camera, lighting, palette, medium, archetype, routed model) for this concept.';