-- Add OTP columns to phone_verifications table
ALTER TABLE public.phone_verifications 
ADD COLUMN IF NOT EXISTS otp_code TEXT,
ADD COLUMN IF NOT EXISTS otp_expires_at TIMESTAMP WITH TIME ZONE;

-- Allow service role to manage phone verifications (for edge functions)
CREATE POLICY "Service role can manage all phone verifications"
ON public.phone_verifications
FOR ALL
USING (true)
WITH CHECK (true);
