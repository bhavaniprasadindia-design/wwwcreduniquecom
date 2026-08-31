CREATE TABLE public.whatsapp_timing_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT 'whatsapp-chat',
  kind TEXT NOT NULL,
  received_at TIMESTAMPTZ NOT NULL,
  generated_at TIMESTAMPTZ,
  responded_at TIMESTAMPTZ NOT NULL,
  duration_ms INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_whatsapp_timing_log_session ON public.whatsapp_timing_log (session_id, received_at DESC);
GRANT ALL ON public.whatsapp_timing_log TO service_role;
ALTER TABLE public.whatsapp_timing_log ENABLE ROW LEVEL SECURITY;