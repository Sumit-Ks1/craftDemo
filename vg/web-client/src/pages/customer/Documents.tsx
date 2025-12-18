import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/hooks/use-toast';
import { Upload, FileText, CheckCircle2 } from 'lucide-react';
import { verificationApi, Document, VerificationEntityType } from '@/lib/api/verifications';

export default function CustomerDocuments() {
  const { user, role } = useAuth();
  const { toast } = useToast();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [uploading, setUploading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [newDoc, setNewDoc] = useState({ type: '', file: null as File | null });

  useEffect(() => { 
    if (user) fetchDocuments(); 
    
    // Subscribe to realtime changes for documents (user's own documents)
    const documentsChannel = supabase
      .channel('my-documents')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'documents', filter: `user_id=eq.${user?.id}` },
        (payload) => {
          console.log('Document realtime update:', payload);
          if (payload.eventType === 'INSERT') {
            setDocuments(prev => [payload.new as Document, ...prev]);
          } else if (payload.eventType === 'UPDATE') {
            setDocuments(prev => prev.map(d => d.id === payload.new.id ? payload.new as Document : d));
            // Show toast if status changed
            if (payload.old.status !== payload.new.status) {
              toast({ 
                title: 'Document Status Updated', 
                description: `Your document has been ${payload.new.status}` 
              });
            }
          } else if (payload.eventType === 'DELETE') {
            setDocuments(prev => prev.filter(d => d.id !== payload.old.id));
          }
        }
      )
      .subscribe((status) => {
        console.log('Documents realtime subscription status:', status);
      });

    return () => {
      supabase.removeChannel(documentsChannel);
    };
  }, [user]);

  const fetchDocuments = async () => {
    try {
      setIsLoading(true);
      const data = await verificationApi.getMyDocuments();
      setDocuments(data);
    } catch (error: any) {
      console.error('Error fetching documents:', error);
      toast({ title: 'Error', description: error.message || 'Failed to load documents', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpload = async () => {
    if (!newDoc.file || !newDoc.type) { 
      toast({ title: 'Error', description: 'Please select a file and document type', variant: 'destructive' }); 
      return; 
    }
    setUploading(true);
    try {
      const { file, type: docType } = newDoc;
      
      // Get file extension
      const fileExt = file.name.split('.').pop() || 'pdf';
      const fileName = `${docType}.${fileExt}`;

      // Upload file directly through backend (bypasses storage RLS)
      const { publicUrl } = await verificationApi.uploadFile(fileName, file);
      
      // Create document record via backend API
      const entityType: VerificationEntityType = role === 'agent' ? 'agent' : role === 'business_customer' ? 'business_customer' : 'customer';
      await verificationApi.createDocument({
        entityType,
        entityId: user?.id || '',
        documentType: newDoc.type,
        fileName: newDoc.file.name,
        fileUrl: publicUrl,
      });
      
      toast({ title: 'Success', description: 'Document uploaded successfully' });
      setNewDoc({ type: '', file: null }); 
      fetchDocuments();
    } catch (error: any) { 
      console.error('Upload error:', error);
      toast({ title: 'Error', description: error.message || 'Failed to upload document', variant: 'destructive' }); 
    }
    setUploading(false);
  };

  const getStatusBadge = (status: string) => {
    const v: Record<string, { variant: 'default' | 'secondary' | 'destructive'; label: string }> = {
      pending: { variant: 'secondary', label: 'Pending' }, approved: { variant: 'default', label: 'Approved' }, rejected: { variant: 'destructive', label: 'Rejected' },
    };
    return <Badge variant={v[status]?.variant || 'secondary'}>{v[status]?.label || status}</Badge>;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div><h1 className="text-2xl font-bold text-foreground">My Documents</h1><p className="text-muted-foreground">Upload and manage your verification documents</p></div>
        <Card>
          <CardHeader><CardTitle>Upload Document</CardTitle><CardDescription>Add a new document for verification</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2"><Label>Document Type</Label><Input value={newDoc.type} onChange={(e) => setNewDoc({ ...newDoc, type: e.target.value })} placeholder="e.g., ID Document, Business License" /></div>
            <div className="space-y-2"><Label>File</Label><Input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setNewDoc({ ...newDoc, file: e.target.files?.[0] || null })} /></div>
            <Button onClick={handleUpload} disabled={uploading}>{uploading ? 'Uploading...' : <><Upload className="mr-2 h-4 w-4" />Upload</>}</Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Uploaded Documents</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-center text-muted-foreground py-8">Loading documents...</p>
            ) : documents.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No documents uploaded</p>
            ) : (
              <div className="space-y-4">
                {documents.map((d) => (
                  <div key={d.id} className="flex items-center justify-between p-4 rounded-lg border border-border">
                    <div className="flex items-center gap-3"><FileText className="h-8 w-8 text-primary" /><div><p className="font-medium">{d.document_type}</p><p className="text-sm text-muted-foreground">{d.file_name}</p></div></div>
                    <div className="flex items-center gap-2">{getStatusBadge(d.status)}<Button size="sm" variant="outline" onClick={() => window.open(d.file_url, '_blank')}>View</Button></div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
