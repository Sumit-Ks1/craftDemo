-- Add unique constraint on user_id for phone_verifications to support upsert
ALTER TABLE public.phone_verifications 
ADD CONSTRAINT phone_verifications_user_id_key UNIQUE (user_id);