ALTER TABLE public.studio_posts
  ADD COLUMN IF NOT EXISTS format text,
  ADD COLUMN IF NOT EXISTS cta_label text;

COMMENT ON COLUMN public.studio_posts.format IS 'Content format for learning analytics: image, carousel, reel, video, article, text, story.';
COMMENT ON COLUMN public.studio_posts.cta_label IS 'Primary call-to-action used, for learning analytics.';