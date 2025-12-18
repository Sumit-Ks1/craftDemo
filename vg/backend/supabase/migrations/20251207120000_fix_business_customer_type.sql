-- Fix handle_new_user function to correctly set company type for business_customer
-- Previously, business_customer was incorrectly stored as 'customer' in companies.type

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
        WHEN 'business_customer' THEN 'business_customer'::company_type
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

-- Fix existing incorrect data where business_customer was stored as customer

-- Update companies where user is business_customer but type shows customer
UPDATE companies c
SET type = 'business_customer'
FROM user_roles ur
JOIN profiles p ON ur.user_id = p.id
WHERE p.company_id = c.id 
AND ur.role = 'business_customer' 
AND c.type = 'customer';

-- Update documents where user is business_customer but entity_type shows customer
UPDATE documents d
SET entity_type = 'business_customer'
FROM user_roles ur
WHERE d.user_id = ur.user_id 
AND ur.role = 'business_customer' 
AND d.entity_type = 'customer';

-- Update verification_requests where user is business_customer but entity_type shows customer
UPDATE verification_requests vr
SET entity_type = 'business_customer'
FROM user_roles ur
WHERE vr.entity_id = ur.user_id 
AND ur.role = 'business_customer' 
AND vr.entity_type = 'customer';
