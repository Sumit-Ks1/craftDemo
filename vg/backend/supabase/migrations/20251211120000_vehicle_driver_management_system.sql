-- ============================================================
-- Vehicle & Driver Management System Migration
-- ============================================================
-- This migration implements:
-- 1. Enhanced vehicles table with dimensions, weight, owner tracking
-- 2. Driver-Vehicle association (many drivers per vehicle)
-- 3. Separate document tables for vehicles and drivers
-- 4. Enhanced verification workflow with rejection notes
-- ============================================================

-- Add new columns to vehicles table
ALTER TABLE public.vehicles 
ADD COLUMN IF NOT EXISTS owner_user_id UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS dimensions TEXT, -- e.g., "2m x 1.5m x 1.2m"
ADD COLUMN IF NOT EXISTS weight_capacity DECIMAL(10, 2), -- in kg
ADD COLUMN IF NOT EXISTS documents_verified BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS has_approved_driver BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS rejection_notes TEXT,
ADD COLUMN IF NOT EXISTS photos JSONB DEFAULT '[]'::jsonb; -- Array of photo URLs

-- Update drivers table for vehicle association
ALTER TABLE public.drivers
ADD COLUMN IF NOT EXISTS vehicle_id UUID REFERENCES public.vehicles(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS owner_user_id UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS photo_url TEXT,
ADD COLUMN IF NOT EXISTS rejection_notes TEXT,
ADD COLUMN IF NOT EXISTS documents_verified BOOLEAN DEFAULT false;

-- Create vehicle_documents table for specific vehicle documents
CREATE TABLE IF NOT EXISTS public.vehicle_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL, -- 'registration_certificate', 'insurance', 'inspection_certificate', 'photo'
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  status verification_status NOT NULL DEFAULT 'pending',
  rejection_note TEXT,
  uploaded_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create driver_documents table for specific driver documents
CREATE TABLE IF NOT EXISTS public.driver_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES public.drivers(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL, -- 'driving_license', 'national_id', 'passport', 'photo'
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  status verification_status NOT NULL DEFAULT 'pending',
  rejection_note TEXT,
  uploaded_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Add verification_type to verification_requests for filtering
ALTER TABLE public.verification_requests
ADD COLUMN IF NOT EXISTS verification_type TEXT DEFAULT 'general', -- 'vehicle_documents', 'driver_documents', 'general'
ADD COLUMN IF NOT EXISTS rejection_notes TEXT;

-- Enable RLS on new tables
ALTER TABLE public.vehicle_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.driver_documents ENABLE ROW LEVEL SECURITY;

-- Set REPLICA IDENTITY FULL for realtime
ALTER TABLE public.vehicle_documents REPLICA IDENTITY FULL;
ALTER TABLE public.driver_documents REPLICA IDENTITY FULL;

-- Add to realtime publication
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'vehicle_documents'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.vehicle_documents;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND tablename = 'driver_documents'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.driver_documents;
  END IF;
END $$;

-- RLS Policies for vehicle_documents
CREATE POLICY "Service role bypass for vehicle_documents" ON public.vehicle_documents
  FOR ALL USING (true);

-- RLS Policies for driver_documents
CREATE POLICY "Service role bypass for driver_documents" ON public.driver_documents
  FOR ALL USING (true);

-- Update triggers for updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_vehicle_documents_updated_at ON public.vehicle_documents;
CREATE TRIGGER update_vehicle_documents_updated_at
  BEFORE UPDATE ON public.vehicle_documents
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_driver_documents_updated_at ON public.driver_documents;
CREATE TRIGGER update_driver_documents_updated_at
  BEFORE UPDATE ON public.driver_documents
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Grant permissions to service_role (bypasses RLS)
GRANT ALL ON public.vehicle_documents TO service_role;
GRANT ALL ON public.driver_documents TO service_role;
GRANT ALL ON public.vehicles TO service_role;
GRANT ALL ON public.drivers TO service_role;
GRANT ALL ON public.verification_requests TO service_role;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_vehicle_documents_vehicle_id ON public.vehicle_documents(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_vehicle_documents_status ON public.vehicle_documents(status);
CREATE INDEX IF NOT EXISTS idx_driver_documents_driver_id ON public.driver_documents(driver_id);
CREATE INDEX IF NOT EXISTS idx_driver_documents_status ON public.driver_documents(status);
CREATE INDEX IF NOT EXISTS idx_drivers_vehicle_id ON public.drivers(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_owner_user_id ON public.vehicles(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_drivers_owner_user_id ON public.drivers(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_verification_requests_type ON public.verification_requests(verification_type);

-- Function to check if all vehicle documents are approved
CREATE OR REPLACE FUNCTION public.check_vehicle_documents_verified(p_vehicle_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  total_docs INT;
  approved_docs INT;
BEGIN
  SELECT COUNT(*), COUNT(*) FILTER (WHERE status = 'approved')
  INTO total_docs, approved_docs
  FROM public.vehicle_documents
  WHERE vehicle_id = p_vehicle_id;
  
  -- Require at least 3 documents (RC, Insurance, Inspection)
  RETURN total_docs >= 3 AND total_docs = approved_docs;
END;
$$ LANGUAGE plpgsql;

-- Function to check if driver has approved documents
CREATE OR REPLACE FUNCTION public.check_driver_documents_verified(p_driver_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  total_docs INT;
  approved_docs INT;
BEGIN
  SELECT COUNT(*), COUNT(*) FILTER (WHERE status = 'approved')
  INTO total_docs, approved_docs
  FROM public.driver_documents
  WHERE driver_id = p_driver_id;
  
  -- Require at least 2 documents (License, ID/Passport)
  RETURN total_docs >= 2 AND total_docs = approved_docs;
END;
$$ LANGUAGE plpgsql;

-- Function to check if vehicle has at least one approved driver
CREATE OR REPLACE FUNCTION public.check_vehicle_has_approved_driver(p_vehicle_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.drivers
    WHERE vehicle_id = p_vehicle_id 
    AND status = 'approved'
    AND documents_verified = true
  );
END;
$$ LANGUAGE plpgsql;
