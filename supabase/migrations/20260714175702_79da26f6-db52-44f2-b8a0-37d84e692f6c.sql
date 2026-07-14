
CREATE TABLE public.meta_lead_sync_state (
  meta_lead_id text PRIMARY KEY,
  source_sheet text NOT NULL,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  synced_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.meta_lead_sync_state TO service_role;

ALTER TABLE public.meta_lead_sync_state ENABLE ROW LEVEL SECURITY;

CREATE POLICY "service role only" ON public.meta_lead_sync_state
  FOR ALL TO authenticated USING (false) WITH CHECK (false);
