-- Add business_customer to verification_entity_type enum
ALTER TYPE public.verification_entity_type ADD VALUE IF NOT EXISTS 'business_customer';