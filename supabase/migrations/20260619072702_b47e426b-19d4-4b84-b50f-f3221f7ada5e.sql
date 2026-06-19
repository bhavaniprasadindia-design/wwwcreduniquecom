-- The case-reference trigger function is SECURITY DEFINER and must only run via
-- the BEFORE INSERT trigger, never be callable directly through the API.
REVOKE EXECUTE ON FUNCTION public.set_credit_resolution_case_reference() FROM PUBLIC, anon, authenticated;