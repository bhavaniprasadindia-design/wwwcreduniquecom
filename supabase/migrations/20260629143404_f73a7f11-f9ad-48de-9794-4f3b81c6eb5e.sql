-- De-duplicate any existing rows first (keep the most recently recorded).
DELETE FROM public.studio_post_metrics a
USING public.studio_post_metrics b
WHERE a.post_id = b.post_id
  AND a.platform = b.platform
  AND a.recorded_at < b.recorded_at;

ALTER TABLE public.studio_post_metrics
  ADD CONSTRAINT studio_post_metrics_post_platform_key UNIQUE (post_id, platform);