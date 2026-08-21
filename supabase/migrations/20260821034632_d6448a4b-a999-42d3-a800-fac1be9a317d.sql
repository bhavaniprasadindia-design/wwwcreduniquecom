CREATE TABLE public.studio_source_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_path text NOT NULL UNIQUE,
  origin text NOT NULL DEFAULT 'creative',
  origin_asset_id uuid,
  title text,
  repurpose_count integer NOT NULL DEFAULT 0,
  last_repurposed_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.studio_source_photos TO authenticated;
GRANT ALL ON public.studio_source_photos TO service_role;

ALTER TABLE public.studio_source_photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage source photos"
  ON public.studio_source_photos FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE INDEX studio_source_photos_created_at_idx ON public.studio_source_photos (created_at DESC);

INSERT INTO public.studio_source_photos (storage_path, origin, origin_asset_id, title, created_at, created_by)
SELECT DISTINCT ON (a.metadata->>'source_photo_path')
  a.metadata->>'source_photo_path',
  'creative',
  a.id,
  a.title,
  a.created_at,
  a.created_by
FROM public.studio_assets a
WHERE coalesce(a.metadata->>'source_photo_path', '') <> ''
ORDER BY a.metadata->>'source_photo_path', a.created_at ASC
ON CONFLICT (storage_path) DO NOTHING;

ALTER TABLE public.studio_assets ADD COLUMN IF NOT EXISTS file_deleted_at timestamptz;