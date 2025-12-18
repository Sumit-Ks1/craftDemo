-- Update handle_new_user function to NOT create verification_request on registration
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
  
  -- Create company if needed
  IF NEW.raw_user_meta_data->>'company_name' IS NOT NULL THEN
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
  
  -- NOTE: Verification request is now created when user uploads documents, not on registration
  
  RETURN NEW;
END;
$$;