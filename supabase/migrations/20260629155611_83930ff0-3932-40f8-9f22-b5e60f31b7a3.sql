CREATE TABLE public.studio_platform_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  platform text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'disconnected',
  credentials_encrypted text,
  field_names text[] NOT NULL DEFAULT '{}',
  identity text,
  last_tested_at timestamptz,
  last_error text,
  token_expires_at timestamptz,
  auto_publish boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.studio_platform_connections TO service_role;

ALTER TABLE public.studio_platform_connections ENABLE ROW LEVEL SECURITY;

-- Intentionally NO policies for anon/authenticated: this table stores encrypted
-- platform secrets and is reached only via the service role inside server
-- functions that first verify the caller has the admin role.

CREATE TRIGGER set_studio_platform_connections_updated_at
BEFORE UPDATE ON public.studio_platform_connections
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();