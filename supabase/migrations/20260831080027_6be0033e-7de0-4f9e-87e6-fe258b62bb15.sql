CREATE TABLE public.whatsapp_file_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
CREATE INDEX idx_whatsapp_file_events_session ON public.whatsapp_file_events (session_id, created_at DESC);
GRANT ALL ON public.whatsapp_file_events TO service_role;
ALTER TABLE public.whatsapp_file_events ENABLE ROW LEVEL SECURITY;