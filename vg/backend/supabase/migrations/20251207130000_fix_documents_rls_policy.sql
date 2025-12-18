-- Fix RLS policies for documents table to properly allow INSERT

-- Drop the existing policy that doesn't work for INSERT
DROP POLICY IF EXISTS "Users can manage own documents" ON public.documents;

-- Create separate policies for each operation

-- Users can SELECT their own documents
CREATE POLICY "Users can view own documents"
ON public.documents
FOR SELECT
USING (user_id = auth.uid());

-- Users can INSERT documents where user_id matches their auth.uid()
CREATE POLICY "Users can insert own documents"
ON public.documents
FOR INSERT
WITH CHECK (user_id = auth.uid());

-- Users can UPDATE their own documents
CREATE POLICY "Users can update own documents"
ON public.documents
FOR UPDATE
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Users can DELETE their own documents
CREATE POLICY "Users can delete own documents"
ON public.documents
FOR DELETE
USING (user_id = auth.uid());
