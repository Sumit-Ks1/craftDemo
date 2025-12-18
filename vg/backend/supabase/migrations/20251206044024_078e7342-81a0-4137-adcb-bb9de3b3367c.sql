-- Allow users to insert their own verification requests
CREATE POLICY "Users can create own verification requests"
ON public.verification_requests
FOR INSERT
WITH CHECK (entity_id = auth.uid());