import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { CheckCircle, XCircle, Eye, User, FileText, Car, Users, Filter } from 'lucide-react';
import { verificationApi, VerificationRequest, Document, EntityDocument, VerificationStatus, VerificationFilter } from '@/lib/api/verifications';

export default function AdminVerifications() {
  const [verifications, setVerifications] = useState<VerificationRequest[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [entityDocuments, setEntityDocuments] = useState<Record<string, EntityDocument[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [selectedVerification, setSelectedVerification] = useState<VerificationRequest | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [filters, setFilters] = useState<VerificationFilter>({});
  const { toast } = useToast();

  useEffect(() => { 
    fetchData();
    
    // Subscribe to realtime changes for verification_requests
    // Realtime still uses Supabase client directly (minimal cost, efficient for live updates)
    const verificationsChannel = supabase
      .channel('admin-verifications', {
        config: {
          broadcast: { self: true },
          presence: { key: 'admin' },
        },
      })
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'verification_requests' },
        (payload) => {
          console.log('Verification INSERT:', payload);
          setVerifications(prev => [payload.new as VerificationRequest, ...prev]);
          toast({ title: 'New Verification', description: 'A new verification request has been submitted' });
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'verification_requests' },
        (payload) => {
          console.log('Verification UPDATE:', payload);
          setVerifications(prev => prev.map(v => v.id === payload.new.id ? payload.new as VerificationRequest : v));
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'verification_requests' },
        (payload) => {
          console.log('Verification DELETE:', payload);
          setVerifications(prev => prev.filter(v => v.id !== payload.old.id));
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'documents' },
        (payload) => {
          console.log('Document INSERT:', payload);
          setDocuments(prev => [payload.new as Document, ...prev]);
          toast({ title: 'New Document', description: 'A new document has been uploaded' });
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'documents' },
        (payload) => {
          console.log('Document UPDATE:', payload);
          setDocuments(prev => prev.map(d => d.id === payload.new.id ? payload.new as Document : d));
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'documents' },
        (payload) => {
          console.log('Document DELETE:', payload);
          setDocuments(prev => prev.filter(d => d.id !== payload.old.id));
        }
      )
      .subscribe((status, err) => {
        console.log('Realtime subscription status:', status);
        if (err) {
          console.error('Realtime subscription error:', err);
        }
        if (status === 'SUBSCRIBED') {
          console.log('✅ Realtime connected - listening for verification updates');
        }
      });

    return () => {
      console.log('Cleaning up realtime subscription');
      supabase.removeChannel(verificationsChannel);
    };
  }, [toast]);

  // Refetch when filters change
  useEffect(() => {
    fetchData();
  }, [filters]);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      // Use backend API with filters
      const hasFilters = filters.entityType || filters.status || filters.ownershipType;
      const [verificationsData, documentsData] = await Promise.all([
        hasFilters 
          ? verificationApi.getVerificationRequestsFiltered(filters)
          : verificationApi.getVerificationRequests(),
        verificationApi.getDocuments(),
      ]);
      setVerifications(verificationsData);
      setDocuments(documentsData);
      
      // Fetch entity-specific documents for vehicles and drivers
      const entityDocsMap: Record<string, EntityDocument[]> = {};
      for (const v of verificationsData) {
        if (v.entity_type === 'vehicle' || v.entity_type === 'driver') {
          try {
            const entityDocs = await verificationApi.getDocumentsByEntityType(v.entity_type, v.entity_id);
            entityDocsMap[v.entity_id] = entityDocs;
          } catch (err) {
            console.error(`Failed to fetch docs for ${v.entity_type} ${v.entity_id}:`, err);
            entityDocsMap[v.entity_id] = [];
          }
        }
      }
      setEntityDocuments(entityDocsMap);
    } catch (error: any) {
      console.error('Error fetching data:', error);
      toast({ title: 'Error loading data', description: error.message || 'Failed to load data', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const clearFilters = () => {
    setFilters({});
  };

  const handleVerificationStatus = async (id: string, entityId: string, entityType: string, newStatus: VerificationStatus) => {
    try {
      // Use backend API
      await verificationApi.updateVerificationStatus(id, entityId, entityType, newStatus);
      toast({ title: 'Success', description: `Verification ${newStatus}` }); 
      fetchData();
      setIsSheetOpen(false);
    } catch (error: any) {
      console.error('Error updating verification:', error);
      toast({ title: 'Error', description: error.message || 'Failed to update', variant: 'destructive' });
    }
  };

  const handleDocumentStatus = async (id: string, newStatus: VerificationStatus, entityType?: string) => {
    try {
      // Use backend API with entity type to update the correct table
      await verificationApi.updateDocumentStatus(id, newStatus, (entityType as 'vehicle' | 'driver' | 'profile') || 'profile');
      toast({ title: 'Success', description: `Document ${newStatus}` });
      fetchData();
    } catch (error: any) {
      console.error('Error updating document:', error);
      toast({ title: 'Error', description: error.message || 'Failed to update', variant: 'destructive' });
    }
  };

  const getStatusBadge = (status: string) => {
    const v: Record<string, { variant: 'default' | 'secondary' | 'destructive'; label: string }> = {
      pending: { variant: 'secondary', label: 'Pending' }, approved: { variant: 'default', label: 'Approved' }, rejected: { variant: 'destructive', label: 'Rejected' },
    };
    return <Badge variant={v[status]?.variant || 'secondary'}>{v[status]?.label || status}</Badge>;
  };

  const openVerificationDetails = (verification: any) => {
    setSelectedVerification(verification);
    setIsSheetOpen(true);
  };

  const getDocumentsForVerification = (entityId: string, entityType: string): (Document | EntityDocument)[] => {
    // For vehicles and drivers, use entity-specific documents from vehicle_documents/driver_documents tables
    if (entityType === 'vehicle' || entityType === 'driver') {
      return entityDocuments[entityId] || [];
    }
    // For profiles/users, use documents from the documents table
    return documents.filter(d => d.entity_id === entityId || d.user_id === entityId);
  };

  const getEntityIcon = (entityType: string) => {
    switch (entityType) {
      case 'vehicle':
        return <Car className="h-4 w-4" />;
      case 'driver':
        return <Users className="h-4 w-4" />;
      default:
        return <User className="h-4 w-4" />;
    }
  };

  const hasActiveFilters = filters.entityType || filters.status || filters.ownershipType;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div><h1 className="text-2xl font-bold text-foreground">Verifications</h1><p className="text-muted-foreground">Review and approve verification requests</p></div>
        
        {/* Filter Section */}
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Filter className="h-4 w-4" />
                <span>Filters:</span>
              </div>
              
              <Select 
                value={filters.entityType || ''} 
                onValueChange={(value) => setFilters(prev => ({ ...prev, entityType: (value || undefined) as VerificationFilter['entityType'] }))}
              >
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Entity Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="vehicle">Vehicle</SelectItem>
                  <SelectItem value="driver">Driver</SelectItem>
                  <SelectItem value="customer">Customer</SelectItem>
                  <SelectItem value="agent">Agent</SelectItem>
                  <SelectItem value="business_customer">Business</SelectItem>
                </SelectContent>
              </Select>

              <Select 
                value={filters.status || ''} 
                onValueChange={(value) => setFilters(prev => ({ ...prev, status: (value || undefined) as VerificationFilter['status'] }))}
              >
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>

              <Select 
                value={filters.ownershipType || ''} 
                onValueChange={(value) => setFilters(prev => ({ ...prev, ownershipType: (value || undefined) as VerificationFilter['ownershipType'] }))}
              >
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Ownership" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="vg_owned">VG Owned</SelectItem>
                  <SelectItem value="contracted">Contracted</SelectItem>
                </SelectContent>
              </Select>

              {hasActiveFilters && (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  Clear Filters
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
        
        <Card><CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>Status</TableHead><TableHead>Documents</TableHead><TableHead>Submitted</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
            <TableBody>
              {isLoading ? <TableRow><TableCell colSpan={5} className="text-center py-8">Loading...</TableCell></TableRow>
              : verifications.length === 0 ? <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">{hasActiveFilters ? 'No verification requests match the filters' : 'No verification requests'}</TableCell></TableRow>
              : verifications.map((v) => {
                const userDocs = getDocumentsForVerification(v.entity_id, v.entity_type);
                return (
                  <TableRow key={v.id} className="cursor-pointer hover:bg-muted/50" onClick={() => openVerificationDetails(v)}>
                    <TableCell className="capitalize flex items-center gap-2">{getEntityIcon(v.entity_type)}{v.entity_type}</TableCell>
                    <TableCell>{getStatusBadge(v.status)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <span>{userDocs.length} document{userDocs.length !== 1 ? 's' : ''}</span>
                      </div>
                    </TableCell>
                    <TableCell>{format(new Date(v.created_at), 'MMM d, yyyy')}</TableCell>
                    <TableCell>
                      <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); openVerificationDetails(v); }}>
                        <Eye className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent></Card>

        <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
          <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
            {selectedVerification && (
              <>
                <SheetHeader>
                  <SheetTitle className="capitalize">{selectedVerification.entity_type} Verification</SheetTitle>
                  <SheetDescription>Review documents and approve or reject this verification request</SheetDescription>
                </SheetHeader>
                
                <div className="mt-6 space-y-6">
                  <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                    <div>
                      <p className="text-sm text-muted-foreground">Status</p>
                      <div className="mt-1">{getStatusBadge(selectedVerification.status)}</div>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Submitted</p>
                      <p className="mt-1 font-medium">{format(new Date(selectedVerification.created_at), 'MMM d, yyyy')}</p>
                    </div>
                  </div>

                  {selectedVerification.status === 'pending' && (
                    <div className="flex gap-2">
                      <Button className="flex-1" onClick={() => handleVerificationStatus(selectedVerification.id, selectedVerification.entity_id, selectedVerification.entity_type, 'approved')}>
                        <CheckCircle className="h-4 w-4 mr-2" /> Approve
                      </Button>
                      <Button variant="destructive" className="flex-1" onClick={() => handleVerificationStatus(selectedVerification.id, selectedVerification.entity_id, selectedVerification.entity_type, 'rejected')}>
                        <XCircle className="h-4 w-4 mr-2" /> Reject
                      </Button>
                    </div>
                  )}

                  <div>
                    <h3 className="font-semibold mb-3">Uploaded Documents</h3>
                    {getDocumentsForVerification(selectedVerification.entity_id, selectedVerification.entity_type).length === 0 ? (
                      <p className="text-sm text-muted-foreground">No documents uploaded</p>
                    ) : (
                      <div className="space-y-3">
                        {getDocumentsForVerification(selectedVerification.entity_id, selectedVerification.entity_type).map((doc) => (
                          <div key={doc.id} className="flex items-center justify-between p-3 border rounded-lg">
                            <div className="flex-1 min-w-0">
                              <p className="font-medium truncate">{doc.document_type}</p>
                              <p className="text-sm text-muted-foreground truncate">{doc.file_name}</p>
                            </div>
                            <div className="flex items-center gap-2 ml-2">
                              {getStatusBadge(doc.status)}
                              <Button size="sm" variant="outline" onClick={() => window.open(doc.file_url, '_blank')}>
                                <Eye className="h-4 w-4" />
                              </Button>
                              {doc.status === 'pending' && (
                                <>
                                  <Button size="sm" variant="outline" onClick={() => handleDocumentStatus(doc.id, 'approved', selectedVerification.entity_type)}>
                                    <CheckCircle className="h-4 w-4 text-green-500" />
                                  </Button>
                                  <Button size="sm" variant="outline" onClick={() => handleDocumentStatus(doc.id, 'rejected', selectedVerification.entity_type)}>
                                    <XCircle className="h-4 w-4 text-red-500" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </SheetContent>
        </Sheet>
      </div>
    </DashboardLayout>
  );
}