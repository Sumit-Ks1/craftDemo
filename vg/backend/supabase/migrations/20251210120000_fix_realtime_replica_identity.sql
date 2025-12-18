-- Fix Realtime: Set REPLICA IDENTITY FULL for verification_requests and documents
-- This is required for Supabase Realtime to send complete row data on UPDATE/DELETE

-- Set replica identity to FULL for verification_requests
ALTER TABLE public.verification_requests REPLICA IDENTITY FULL;

-- Set replica identity to FULL for documents
ALTER TABLE public.documents REPLICA IDENTITY FULL;

-- Also set for profiles since it's related to verification status
ALTER TABLE public.profiles REPLICA IDENTITY FULL;

-- Verify tables are in the realtime publication (idempotent - won't fail if already added)
DO $$
BEGIN
  -- Check if verification_requests is in publication
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND schemaname = 'public' 
    AND tablename = 'verification_requests'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.verification_requests;
  END IF;

  -- Check if documents is in publication
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND schemaname = 'public' 
    AND tablename = 'documents'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.documents;
  END IF;

  -- Check if profiles is in publication
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND schemaname = 'public' 
    AND tablename = 'profiles'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
  END IF;
END $$;

-- Grant realtime access (for RLS bypass on realtime)
GRANT SELECT ON public.verification_requests TO authenticated;
GRANT SELECT ON public.documents TO authenticated;
GRANT SELECT ON public.profiles TO authenticated;
