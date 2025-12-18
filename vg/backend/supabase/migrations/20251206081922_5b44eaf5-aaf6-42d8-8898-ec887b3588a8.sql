-- Add business_customer to user_role enum
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'business_customer';

-- Add phone_number column to profiles table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone_number text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone_verified boolean DEFAULT false;

-- Add document_category column to documents table to categorize documents
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS document_category text;

-- Create table to store phone verification attempts
CREATE TABLE IF NOT EXISTS public.phone_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  phone_number text NOT NULL,
  verified boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS on phone_verifications
ALTER TABLE public.phone_verifications ENABLE ROW LEVEL SECURITY;

-- RLS policies for phone_verifications
CREATE POLICY "Users can view own phone verifications"
  ON public.phone_verifications FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own phone verifications"
  ON public.phone_verifications FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own phone verifications"
  ON public.phone_verifications FOR UPDATE
  USING (user_id = auth.uid());

-- Add trigger for updated_at
CREATE TRIGGER update_phone_verifications_updated_at
  BEFORE UPDATE ON public.phone_verifications
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Update handle_new_user function to handle business_customer role
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _company_id UUID;
  _role user_role;
BEGIN
  -- Get role from metadata or default to customer
  _role := COALESCE((NEW.raw_user_meta_data->>'role')::user_role, 'customer');
  
  -- Create company if needed (for business_customer and agent)
  IF NEW.raw_user_meta_data->>'company_name' IS NOT NULL AND NEW.raw_user_meta_data->>'company_name' != 'Individual' THEN
    INSERT INTO public.companies (name, type)
    VALUES (
      NEW.raw_user_meta_data->>'company_name',
      CASE _role 
        WHEN 'agent' THEN 'agent'::company_type
        ELSE 'customer'::company_type
      END
    )
    RETURNING id INTO _company_id;
  END IF;
  
  -- Create profile
  INSERT INTO public.profiles (id, email, full_name, company_id, status)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    _company_id,
    'pending_verification'
  );
  
  -- Create user role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, _role);
  
  RETURN NEW;
END;
$$;