ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS meta_event_id text;

ALTER TABLE public.credit_resolution_requests
  ADD COLUMN IF NOT EXISTS meta_event_id text;