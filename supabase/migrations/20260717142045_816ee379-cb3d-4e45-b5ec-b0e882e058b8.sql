
CREATE TABLE public.studio_asset_activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES public.studio_assets(id) ON DELETE CASCADE,
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE INDEX studio_asset_activity_log_asset_idx
  ON public.studio_asset_activity_log (asset_id, created_at DESC);
GRANT SELECT, INSERT ON public.studio_asset_activity_log TO authenticated;
GRANT ALL ON public.studio_asset_activity_log TO service_role;
ALTER TABLE public.studio_asset_activity_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage asset activity log"
  ON public.studio_asset_activity_log
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
