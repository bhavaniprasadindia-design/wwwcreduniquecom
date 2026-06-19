-- Counter table for atomic per-year case reference sequences
CREATE TABLE public.credit_resolution_counters (
  year integer PRIMARY KEY,
  last_seq integer NOT NULL DEFAULT 0
);

GRANT ALL ON public.credit_resolution_counters TO service_role;
ALTER TABLE public.credit_resolution_counters ENABLE ROW LEVEL SECURITY;
-- No policies: only the SECURITY DEFINER trigger and service_role touch this table.

-- Main credit resolution requests table
CREATE TABLE public.credit_resolution_requests (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  full_name text NOT NULL,
  contact_number text NOT NULL,
  email_address text NOT NULL,
  city text,
  occupation text,
  employment_type text,
  monthly_income_range text,
  funding_objective text,
  preferred_contact_time text,
  credit_score_range text,
  has_overdues boolean,
  credit_challenges text[],
  report_path text,
  consent boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'new',
  lead_priority text,
  case_reference text UNIQUE,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  referrer text,
  landing_page text,
  email_notified_at timestamptz,
  ack_sent_at timestamptz,
  sheet_synced_at timestamptz
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.credit_resolution_requests TO authenticated;
GRANT ALL ON public.credit_resolution_requests TO service_role;

ALTER TABLE public.credit_resolution_requests ENABLE ROW LEVEL SECURITY;

-- Reuse existing has_role() helper; mirror the leads table access model.
CREATE POLICY "Admins and staff can view credit resolution requests"
  ON public.credit_resolution_requests FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role));

CREATE POLICY "Admins and staff can update credit resolution requests"
  ON public.credit_resolution_requests FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role));

CREATE POLICY "Admins can delete credit resolution requests"
  ON public.credit_resolution_requests FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Only service role can insert credit resolution requests"
  ON public.credit_resolution_requests FOR INSERT
  TO anon, authenticated
  WITH CHECK (false);

-- updated_at trigger (reuse existing set_updated_at function)
CREATE TRIGGER set_credit_resolution_updated_at
  BEFORE UPDATE ON public.credit_resolution_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Atomic case reference generation: CR-YYYY-XXXX
CREATE OR REPLACE FUNCTION public.set_credit_resolution_case_reference()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  yr integer := EXTRACT(YEAR FROM now())::int;
  seq integer;
BEGIN
  IF NEW.case_reference IS NOT NULL THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.credit_resolution_counters (year, last_seq)
    VALUES (yr, 1)
    ON CONFLICT (year)
    DO UPDATE SET last_seq = public.credit_resolution_counters.last_seq + 1
    RETURNING last_seq INTO seq;
  NEW.case_reference := 'CR-' || yr::text || '-' || lpad(seq::text, 4, '0');
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_credit_resolution_case_reference_trigger
  BEFORE INSERT ON public.credit_resolution_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_credit_resolution_case_reference();