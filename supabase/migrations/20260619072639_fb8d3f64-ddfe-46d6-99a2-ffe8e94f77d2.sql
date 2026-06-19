-- 1. Storage RLS for the private 'credit-reports' bucket.
-- Service role (used by the server upload handler) bypasses RLS, so no INSERT
-- policy is needed for uploads. We deliberately add NO policy for authenticated
-- INSERT, so regular users cannot upload.

CREATE POLICY "Admins and staff can view credit report files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'credit-reports'
  AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'staff'::app_role))
);

CREATE POLICY "Admins can delete credit report files"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'credit-reports'
  AND public.has_role(auth.uid(), 'admin'::app_role)
);

-- 2. Document intent on the internal counter table: only the service role may
-- access it via the Data API. The case-reference trigger is SECURITY DEFINER
-- and bypasses RLS, so normal operation is unaffected.
CREATE POLICY "Service role can manage credit resolution counters"
ON public.credit_resolution_counters
FOR ALL
TO public
USING (auth.role() = 'service_role'::text)
WITH CHECK (auth.role() = 'service_role'::text);