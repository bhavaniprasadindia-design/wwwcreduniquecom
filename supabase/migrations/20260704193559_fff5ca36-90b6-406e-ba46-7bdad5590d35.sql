ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS session_id text;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS chat_tracked_at timestamptz;
CREATE INDEX IF NOT EXISTS leads_session_id_idx ON public.leads (session_id) WHERE session_id IS NOT NULL;