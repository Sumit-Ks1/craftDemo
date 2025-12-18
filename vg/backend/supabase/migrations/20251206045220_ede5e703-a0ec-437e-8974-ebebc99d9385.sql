-- Enable realtime for verification_requests table
ALTER PUBLICATION supabase_realtime ADD TABLE public.verification_requests;

-- Also add documents table to realtime for syncing
ALTER PUBLICATION supabase_realtime ADD TABLE public.documents;

-- Make the documents bucket public so files can be viewed
UPDATE storage.buckets SET public = true WHERE id = 'documents';