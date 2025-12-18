import { useEffect, useState, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useToast } from '@/hooks/use-toast';
import { Plus, CheckCircle, XCircle, Trash2, Upload, User, FileText, Eye, AlertCircle, Users, Truck, Weight, Ruler, UserPlus } from 'lucide-react';
import { vehicleApi, Vehicle, VehicleType, VehicleDocumentType } from '@/lib/api/vehicles';
import { driverApi, DriverDocumentType } from '@/lib/api/drivers';
import { verificationApi } from '@/lib/api/verifications';

// Document upload state for batch upload
interface DocumentUpload {
  type: string;
  file: File | null;
}

export default function AdminVehicles() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [driverDialogOpen, setDriverDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [docUploadOpen, setDocUploadOpen] = useState(false);
  const [rejectionNotes, setRejectionNotes] = useState('');
  const [rejectTarget, setRejectTarget] = useState<{ type: 'vehicle' | 'driver'; id: string } | null>(null);
  const [uploadTarget, setUploadTarget] = useState<{ type: 'vehicle' | 'driver'; id: string } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  
  // For batch document upload
  const [batchDocuments, setBatchDocuments] = useState<DocumentUpload[]>([
    { type: 'registration_certificate', file: null },
    { type: 'insurance', file: null },
    { type: 'inspection_certificate', file: null },
  ]);
  
  // For single driver document upload
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadDocType, setUploadDocType] = useState<string>('');
  
  // Vehicle to add driver to
  const [selectedVehicleForDriver, setSelectedVehicleForDriver] = useState<string>('');
  
  const [newVehicle, setNewVehicle] = useState({
    plate_number: '',
    make: '',
    model: '',
    year: '',
    type: 'van' as VehicleType,
    dimensions: '',
    weight_capacity: '',
  });
  
  const [newDriver, setNewDriver] = useState({
    full_name: '',
    phone: '',
    driver_role: 'primary' as 'primary' | 'secondary' | 'substitute',
  });
  
  const { toast } = useToast();

  const fetchVehicles = useCallback(async () => {
    try {
      const data = await vehicleApi.getAll();
      // Show all vehicles (both VG-owned and contracted, regardless of verification status)
      setVehicles(data);
    } catch (error: unknown) {
      const err = error as { message?: string };
      console.error('Error fetching vehicles:', error);
      toast({ title: 'Error', description: err.message || 'Failed to load vehicles', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchVehicles();

    // Subscribe to realtime changes
    const vehiclesChannel = supabase
      .channel('admin-vehicles-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vehicles' }, () => fetchVehicles())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'drivers' }, () => fetchVehicles())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vehicle_documents' }, () => fetchVehicles())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'driver_documents' }, () => fetchVehicles())
      .subscribe();

    return () => {
      supabase.removeChannel(vehiclesChannel);
    };
  }, [fetchVehicles]);

  const handleAddVehicle = async () => {
    if (!newVehicle.plate_number || !newVehicle.make || !newVehicle.model) {
      toast({ title: 'Error', description: 'Please fill in plate number, make, and model', variant: 'destructive' });
      return;
    }
    try {
      await vehicleApi.create({
        plateNumber: newVehicle.plate_number,
        make: newVehicle.make,
        model: newVehicle.model,
        year: newVehicle.year ? parseInt(newVehicle.year) : undefined,
        type: newVehicle.type,
        ownershipType: 'vg_owned', // Admin always creates VG-owned vehicles
        dimensions: newVehicle.dimensions || undefined,
        weightCapacity: newVehicle.weight_capacity ? parseFloat(newVehicle.weight_capacity) : undefined,
      });
      toast({ title: 'Success', description: 'Vehicle added successfully. Please upload required documents.' });
      setDialogOpen(false);
      setNewVehicle({ plate_number: '', make: '', model: '', year: '', type: 'van', dimensions: '', weight_capacity: '' });
      fetchVehicles();
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast({ title: 'Error', description: err.message || 'Failed to add vehicle', variant: 'destructive' });
    }
  };

  const handleAddDriver = async () => {
    if (!newDriver.full_name) {
      toast({ title: 'Error', description: 'Please enter driver name', variant: 'destructive' });
      return;
    }
    if (!selectedVehicleForDriver) {
      toast({ title: 'Error', description: 'No vehicle selected', variant: 'destructive' });
      return;
    }
    try {
      await driverApi.create({
        fullName: `${newDriver.full_name} (${newDriver.driver_role})`,
        phone: newDriver.phone || undefined,
        vehicleId: selectedVehicleForDriver,
      });
      toast({ title: 'Success', description: 'Driver added successfully. Please upload required documents.' });
      setDriverDialogOpen(false);
      setNewDriver({ full_name: '', phone: '', driver_role: 'primary' });
      setSelectedVehicleForDriver('');
      fetchVehicles();
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast({ title: 'Error', description: err.message || 'Failed to add driver', variant: 'destructive' });
    }
  };

  const handleApproveVehicle = async (id: string) => {
    try {
      await vehicleApi.approve(id);
      toast({ title: 'Success', description: 'Vehicle approved' });
      fetchVehicles();
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast({ title: 'Error', description: err.message || 'Failed to approve vehicle', variant: 'destructive' });
    }
  };

  const handleApproveDriver = async (id: string) => {
    try {
      await driverApi.approve(id);
      toast({ title: 'Success', description: 'Driver approved' });
      fetchVehicles();
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast({ title: 'Error', description: err.message || 'Failed to approve driver', variant: 'destructive' });
    }
  };

  const handleReject = async () => {
    if (!rejectTarget || !rejectionNotes.trim()) {
      toast({ title: 'Error', description: 'Please provide rejection notes', variant: 'destructive' });
      return;
    }
    try {
      if (rejectTarget.type === 'vehicle') {
        await vehicleApi.reject(rejectTarget.id, rejectionNotes);
      } else {
        await driverApi.reject(rejectTarget.id, rejectionNotes);
      }
      toast({ title: 'Success', description: `${rejectTarget.type === 'vehicle' ? 'Vehicle' : 'Driver'} rejected` });
      setRejectDialogOpen(false);
      setRejectionNotes('');
      setRejectTarget(null);
      fetchVehicles();
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast({ title: 'Error', description: err.message || 'Failed to reject', variant: 'destructive' });
    }
  };

  const handleDeleteVehicle = async (id: string) => {
    if (!confirm('Are you sure you want to delete this vehicle? This will also remove all associated drivers.')) return;
    try {
      await vehicleApi.delete(id);
      toast({ title: 'Success', description: 'Vehicle deleted' });
      fetchVehicles();
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast({ title: 'Error', description: err.message || 'Failed to delete vehicle', variant: 'destructive' });
    }
  };

  const handleDeleteDriver = async (id: string) => {
    if (!confirm('Are you sure you want to delete this driver?')) return;
    try {
      await driverApi.delete(id);
      toast({ title: 'Success', description: 'Driver deleted' });
      fetchVehicles();
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast({ title: 'Error', description: err.message || 'Failed to delete driver', variant: 'destructive' });
    }
  };

  // Batch upload all vehicle documents at once
  const handleBatchDocumentUpload = async () => {
    if (!uploadTarget || uploadTarget.type !== 'vehicle') {
      toast({ title: 'Error', description: 'Invalid upload target', variant: 'destructive' });
      return;
    }

    const docsToUpload = batchDocuments.filter(d => d.file !== null);
    if (docsToUpload.length === 0) {
      toast({ title: 'Error', description: 'Please select at least one document to upload', variant: 'destructive' });
      return;
    }

    setIsUploading(true);
    try {
      for (const doc of docsToUpload) {
        if (!doc.file) continue;
        
        // Read and upload each file
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const result = reader.result as string;
            resolve(result.split(',')[1]);
          };
          reader.onerror = reject;
          reader.readAsDataURL(doc.file!);
        });
        
        const uploadResult = await verificationApi.uploadFile(doc.file.name, base64, doc.file.type);
        
        await vehicleApi.addDocument({
          vehicleId: uploadTarget.id,
          documentType: doc.type as VehicleDocumentType,
          fileName: doc.file.name,
          fileUrl: uploadResult.publicUrl,
        });
      }
      
      toast({ title: 'Success', description: `${docsToUpload.length} document(s) uploaded successfully` });
      setDocUploadOpen(false);
      setBatchDocuments([
        { type: 'registration_certificate', file: null },
        { type: 'insurance', file: null },
        { type: 'inspection_certificate', file: null },
      ]);
      setUploadTarget(null);
      fetchVehicles();
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast({ title: 'Error', description: err.message || 'Failed to upload documents', variant: 'destructive' });
    } finally {
      setIsUploading(false);
    }
  };

  // Single document upload for drivers
  const handleDriverDocumentUpload = async () => {
    if (!uploadTarget || uploadTarget.type !== 'driver' || !uploadFile || !uploadDocType) {
      toast({ title: 'Error', description: 'Please select a file and document type', variant: 'destructive' });
      return;
    }

    setIsUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const base64 = (reader.result as string).split(',')[1];
          const uploadResult = await verificationApi.uploadFile(uploadFile.name, base64, uploadFile.type);
          
          await driverApi.addDocument({
            driverId: uploadTarget.id,
            documentType: uploadDocType as DriverDocumentType,
            fileName: uploadFile.name,
            fileUrl: uploadResult.publicUrl,
          });
          
          toast({ title: 'Success', description: 'Document uploaded successfully' });
          setDocUploadOpen(false);
          setUploadFile(null);
          setUploadDocType('');
          setUploadTarget(null);
          fetchVehicles();
        } catch (error: unknown) {
          const err = error as { message?: string };
          toast({ title: 'Error', description: err.message || 'Failed to upload document', variant: 'destructive' });
        } finally {
          setIsUploading(false);
        }
      };
      reader.readAsDataURL(uploadFile);
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast({ title: 'Error', description: err.message || 'Failed to read file', variant: 'destructive' });
      setIsUploading(false);
    }
  };

  const handleApproveDocument = async (docId: string, type: 'vehicle' | 'driver') => {
    try {
      if (type === 'vehicle') {
        await vehicleApi.updateDocumentStatus(docId, { status: 'approved' });
      } else {
        await driverApi.updateDocumentStatus(docId, { status: 'approved' });
      }
      toast({ title: 'Success', description: 'Document approved' });
      fetchVehicles();
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast({ title: 'Error', description: err.message || 'Failed to approve document', variant: 'destructive' });
    }
  };

  const handleRejectDocument = async (docId: string, type: 'vehicle' | 'driver', note: string) => {
    try {
      if (type === 'vehicle') {
        await vehicleApi.updateDocumentStatus(docId, { status: 'rejected', rejectionNote: note });
      } else {
        await driverApi.updateDocumentStatus(docId, { status: 'rejected', rejectionNote: note });
      }
      toast({ title: 'Success', description: 'Document rejected' });
      fetchVehicles();
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast({ title: 'Error', description: err.message || 'Failed to reject document', variant: 'destructive' });
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, 'default' | 'secondary' | 'destructive'> = {
      pending_verification: 'secondary',
      pending: 'secondary',
      approved: 'default',
      rejected: 'destructive',
    };
    const labels: Record<string, string> = {
      pending_verification: 'Pending',
      pending: 'Pending',
      approved: 'Approved',
      rejected: 'Rejected',
    };
    return <Badge variant={variants[status] || 'secondary'}>{labels[status] || status}</Badge>;
  };

  const getActiveStatusBadge = (vehicle: Vehicle) => {
    const isActive = vehicle.status === 'approved' && vehicle.documents_verified && vehicle.has_approved_driver;
    return (
      <Badge variant={isActive ? 'default' : 'secondary'} className={isActive ? 'bg-green-500' : ''}>
        {isActive ? 'Active' : 'Inactive'}
      </Badge>
    );
  };

  const vehicleDocumentTypes = [
    { value: 'registration_certificate', label: 'Registration Certificate (RC)' },
    { value: 'insurance', label: 'Insurance' },
    { value: 'inspection_certificate', label: 'Vehicle Inspection Certificate' },
  ];

  const driverDocumentTypes = [
    { value: 'driving_license', label: 'Driving License' },
    { value: 'national_id', label: 'National ID' },
    { value: 'passport', label: 'Passport' },
  ];

  // Calculate stats
  const vgOwnedVehicles = vehicles.filter(v => v.ownership_type === 'vg_owned');
  const contractedVehicles = vehicles.filter(v => v.ownership_type === 'contracted');
  const activeVgOwned = vgOwnedVehicles.filter(v => v.status === 'approved' && v.documents_verified && v.has_approved_driver);
  const activeContracted = contractedVehicles.filter(v => v.status === 'approved' && v.documents_verified && v.has_approved_driver);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Fleet Management</h1>
            <p className="text-muted-foreground">Manage VG-owned vehicles and verified contracted vehicles</p>
          </div>
          <div className="flex gap-2">
            {/* Add Vehicle Dialog - VG Owned Only */}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button><Plus className="mr-2 h-4 w-4" />Add VG Vehicle</Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Add VG-Owned Vehicle</DialogTitle>
                  <DialogDescription>Add a new vehicle owned by VG Global</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
                  <div className="space-y-2">
                    <Label>Plate Number *</Label>
                    <Input value={newVehicle.plate_number} onChange={(e) => setNewVehicle({ ...newVehicle, plate_number: e.target.value })} placeholder="KAA 123A" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Make *</Label>
                      <Input value={newVehicle.make} onChange={(e) => setNewVehicle({ ...newVehicle, make: e.target.value })} placeholder="Toyota" />
                    </div>
                    <div className="space-y-2">
                      <Label>Model *</Label>
                      <Input value={newVehicle.model} onChange={(e) => setNewVehicle({ ...newVehicle, model: e.target.value })} placeholder="Hilux" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Year</Label>
                      <Input value={newVehicle.year} onChange={(e) => setNewVehicle({ ...newVehicle, year: e.target.value })} placeholder="2023" type="number" />
                    </div>
                    <div className="space-y-2">
                      <Label>Type</Label>
                      <Select value={newVehicle.type} onValueChange={(v: VehicleType) => setNewVehicle({ ...newVehicle, type: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="bike">Bike</SelectItem>
                          <SelectItem value="van">Van</SelectItem>
                          <SelectItem value="truck">Truck</SelectItem>
                          <SelectItem value="trailer">Trailer</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="flex items-center gap-1"><Ruler className="h-4 w-4" /> Dimensions</Label>
                      <Input value={newVehicle.dimensions} onChange={(e) => setNewVehicle({ ...newVehicle, dimensions: e.target.value })} placeholder="2m x 1.5m x 1.2m" />
                    </div>
                    <div className="space-y-2">
                      <Label className="flex items-center gap-1"><Weight className="h-4 w-4" /> Weight Capacity (kg)</Label>
                      <Input value={newVehicle.weight_capacity} onChange={(e) => setNewVehicle({ ...newVehicle, weight_capacity: e.target.value })} placeholder="1000" type="number" />
                    </div>
                  </div>
                  <Button onClick={handleAddVehicle} className="w-full">Add Vehicle</Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Stats Cards - VG Owned and Contracted counts */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">VG-Owned Vehicles</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{vgOwnedVehicles.length}</div>
              <p className="text-xs text-muted-foreground">{activeVgOwned.length} active</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Contracted Vehicles</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{contractedVehicles.length}</div>
              <p className="text-xs text-muted-foreground">{activeContracted.length} active</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Active</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                {activeVgOwned.length + activeContracted.length}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Drivers</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {vehicles.reduce((acc, v) => acc + (v.drivers?.length || 0), 0)}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Vehicles List */}
        <Card>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="text-center py-8">Loading...</div>
            ) : vehicles.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">No vehicles found. Add your first VG-owned vehicle.</div>
            ) : (
              <Accordion type="multiple" className="w-full">
                {vehicles.map((vehicle) => (
                  <AccordionItem key={vehicle.id} value={vehicle.id}>
                    <AccordionTrigger className="px-4 hover:no-underline">
                      <div className="flex items-center justify-between w-full pr-4">
                        <div className="flex items-center gap-4">
                          <Truck className="h-5 w-5 text-muted-foreground" />
                          <div className="text-left">
                            <div className="font-medium">{vehicle.plate_number}</div>
                            <div className="text-sm text-muted-foreground">{vehicle.make} {vehicle.model} {vehicle.year && `(${vehicle.year})`}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="capitalize">{vehicle.type}</Badge>
                          <Badge variant={vehicle.ownership_type === 'vg_owned' ? 'default' : 'secondary'}>
                            {vehicle.ownership_type === 'vg_owned' ? 'VG Owned' : 'Contracted'}
                          </Badge>
                          {getStatusBadge(vehicle.status)}
                          {getActiveStatusBadge(vehicle)}
                          {vehicle.drivers && vehicle.drivers.length > 0 && (
                            <Badge variant="outline"><Users className="h-3 w-3 mr-1" />{vehicle.drivers.length}</Badge>
                          )}
                        </div>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="px-4 pb-4">
                      <Tabs defaultValue="details" className="w-full">
                        <TabsList>
                          <TabsTrigger value="details">Details</TabsTrigger>
                          <TabsTrigger value="documents">Documents ({vehicle.documents?.length || 0})</TabsTrigger>
                          <TabsTrigger value="drivers">Drivers ({vehicle.drivers?.length || 0})</TabsTrigger>
                        </TabsList>
                        
                        {/* Details Tab */}
                        <TabsContent value="details" className="space-y-4">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-muted/50 rounded-lg">
                            <div>
                              <Label className="text-xs text-muted-foreground">Dimensions</Label>
                              <p className="font-medium">{vehicle.dimensions || 'Not specified'}</p>
                            </div>
                            <div>
                              <Label className="text-xs text-muted-foreground">Weight Capacity</Label>
                              <p className="font-medium">{vehicle.weight_capacity ? `${vehicle.weight_capacity} kg` : 'Not specified'}</p>
                            </div>
                            <div>
                              <Label className="text-xs text-muted-foreground">Documents Verified</Label>
                              <p className="font-medium">{vehicle.documents_verified ? '✅ Yes' : '❌ No'}</p>
                            </div>
                            <div>
                              <Label className="text-xs text-muted-foreground">Has Approved Driver</Label>
                              <p className="font-medium">{vehicle.has_approved_driver ? '✅ Yes' : '❌ No'}</p>
                            </div>
                          </div>
                          
                          {vehicle.rejection_notes && (
                            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                              <Label className="text-xs text-red-600 flex items-center gap-1"><AlertCircle className="h-3 w-3" /> Rejection Notes</Label>
                              <p className="text-red-800">{vehicle.rejection_notes}</p>
                            </div>
                          )}
                          
                          <div className="flex gap-2">
                            {vehicle.status === 'pending_verification' && vehicle.documents_verified && (
                              <Button size="sm" onClick={() => handleApproveVehicle(vehicle.id)}>
                                <CheckCircle className="h-4 w-4 mr-1" /> Approve Vehicle
                              </Button>
                            )}
                            {vehicle.status === 'pending_verification' && (
                              <Button size="sm" variant="destructive" onClick={() => { setRejectTarget({ type: 'vehicle', id: vehicle.id }); setRejectDialogOpen(true); }}>
                                <XCircle className="h-4 w-4 mr-1" /> Reject
                              </Button>
                            )}
                            {/* Only show upload for VG-owned vehicles */}
                            {vehicle.ownership_type === 'vg_owned' && (
                              <Button size="sm" variant="outline" onClick={() => { setUploadTarget({ type: 'vehicle', id: vehicle.id }); setDocUploadOpen(true); }}>
                                <Upload className="h-4 w-4 mr-1" /> Upload Documents
                              </Button>
                            )}
                            <Button size="sm" variant="destructive" onClick={() => handleDeleteVehicle(vehicle.id)}>
                              <Trash2 className="h-4 w-4 mr-1" /> Delete
                            </Button>
                          </div>
                        </TabsContent>
                        
                        {/* Documents Tab */}
                        <TabsContent value="documents">
                          {vehicle.documents && vehicle.documents.length > 0 ? (
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>Type</TableHead>
                                  <TableHead>File</TableHead>
                                  <TableHead>Status</TableHead>
                                  <TableHead>Actions</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {vehicle.documents.map((doc) => (
                                  <TableRow key={doc.id}>
                                    <TableCell className="capitalize">{doc.document_type.replace(/_/g, ' ')}</TableCell>
                                    <TableCell>
                                      <a href={doc.file_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-1">
                                        <Eye className="h-3 w-3" /> {doc.file_name}
                                      </a>
                                    </TableCell>
                                    <TableCell>{getStatusBadge(doc.status)}</TableCell>
                                    <TableCell>
                                      {doc.status === 'pending' && (
                                        <div className="flex gap-2">
                                          <Button size="sm" variant="outline" onClick={() => handleApproveDocument(doc.id, 'vehicle')}>
                                            <CheckCircle className="h-4 w-4 text-green-500" />
                                          </Button>
                                          <Button size="sm" variant="outline" onClick={() => {
                                            const note = prompt('Rejection reason:');
                                            if (note) handleRejectDocument(doc.id, 'vehicle', note);
                                          }}>
                                            <XCircle className="h-4 w-4 text-red-500" />
                                          </Button>
                                        </div>
                                      )}
                                      {doc.rejection_note && <span className="text-xs text-red-500 ml-2">{doc.rejection_note}</span>}
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          ) : (
                            <div className="text-center py-4 text-muted-foreground">No documents uploaded yet</div>
                          )}
                          <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm">
                            <strong>Required Documents:</strong> Registration Certificate (RC), Insurance, Vehicle Inspection Certificate
                          </div>
                        </TabsContent>
                        
                        {/* Drivers Tab */}
                        <TabsContent value="drivers">
                          {/* Add Driver Button for this specific vehicle */}
                          {vehicle.ownership_type === 'vg_owned' && (
                            <div className="mb-4">
                              <Button 
                                size="sm" 
                                onClick={() => { 
                                  setSelectedVehicleForDriver(vehicle.id); 
                                  setDriverDialogOpen(true); 
                                }}
                              >
                                <UserPlus className="h-4 w-4 mr-1" /> Add Driver to this Vehicle
                              </Button>
                            </div>
                          )}
                          
                          {vehicle.drivers && vehicle.drivers.length > 0 ? (
                            <div className="space-y-4">
                              {vehicle.drivers.map((driver) => {
                                const hasDocuments = driver.documents && driver.documents.length > 0;
                                
                                return (
                                  <Card key={driver.id}>
                                    <CardContent className="p-4">
                                      <div className="flex items-center justify-between mb-3">
                                        <div className="flex items-center gap-4">
                                          <User className="h-8 w-8 text-muted-foreground bg-muted rounded-full p-1" />
                                          <div>
                                            <div className="font-medium">{driver.full_name}</div>
                                            <div className="text-sm text-muted-foreground">{driver.phone || 'No phone'}</div>
                                          </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                          {getStatusBadge(driver.status)}
                                          <Badge variant={driver.documents_verified ? 'default' : 'secondary'}>
                                            <FileText className="h-3 w-3 mr-1" />
                                            {driver.documents_verified ? 'Docs Verified' : 'Docs Pending'}
                                          </Badge>
                                          {driver.status === 'pending_verification' && driver.documents_verified && (
                                            <Button size="sm" onClick={() => handleApproveDriver(driver.id)}>
                                              <CheckCircle className="h-4 w-4 mr-1" /> Approve
                                            </Button>
                                          )}
                                          {/* Only allow upload for VG-owned vehicle drivers that haven't uploaded docs yet */}
                                          {vehicle.ownership_type === 'vg_owned' && !hasDocuments && (
                                            <Button size="sm" variant="outline" onClick={() => { setUploadTarget({ type: 'driver', id: driver.id }); setDocUploadOpen(true); }}>
                                              <Upload className="h-4 w-4" />
                                            </Button>
                                          )}
                                          <Button size="sm" variant="destructive" onClick={() => handleDeleteDriver(driver.id)}>
                                            <Trash2 className="h-4 w-4" />
                                          </Button>
                                        </div>
                                      </div>
                                      
                                      {/* Show driver documents */}
                                      {hasDocuments && (
                                        <div className="mt-3 pt-3 border-t">
                                          <Label className="text-xs text-muted-foreground mb-2 block">Submitted Documents</Label>
                                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                            {driver.documents!.map((doc) => (
                                              <div key={doc.id} className="flex items-center justify-between p-2 bg-muted/50 rounded-lg text-sm">
                                                <div className="flex items-center gap-2 min-w-0">
                                                  <FileText className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                                  <span className="capitalize truncate">{doc.document_type.replace(/_/g, ' ')}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                  {getStatusBadge(doc.status)}
                                                  <a href={doc.file_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                                                    <Eye className="h-4 w-4" />
                                                  </a>
                                                  {/* Admin can approve/reject individual documents */}
                                                  {doc.status === 'pending' && (
                                                    <>
                                                      <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => handleApproveDocument(doc.id, 'driver')}>
                                                        <CheckCircle className="h-4 w-4 text-green-600" />
                                                      </Button>
                                                      <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => handleRejectDocument(doc.id, 'driver', 'Document rejected by admin')}>
                                                        <XCircle className="h-4 w-4 text-red-600" />
                                                      </Button>
                                                    </>
                                                  )}
                                                </div>
                                              </div>
                                            ))}
                                          </div>
                                          {/* Show re-upload button if any document was rejected (for VG-owned only) */}
                                          {vehicle.ownership_type === 'vg_owned' && driver.documents!.some(d => d.status === 'rejected') && (
                                            <Button size="sm" variant="outline" className="mt-2" onClick={() => { setUploadTarget({ type: 'driver', id: driver.id }); setDocUploadOpen(true); }}>
                                              <Upload className="h-4 w-4 mr-1" /> Re-upload Documents
                                            </Button>
                                          )}
                                        </div>
                                      )}
                                    </CardContent>
                                  </Card>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="text-center py-4 text-muted-foreground">
                              No drivers assigned to this vehicle
                            </div>
                          )}
                          <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm">
                            <strong>Required Driver Documents:</strong> Driving License, National ID, Passport, Police Clearance, Medical Certificate
                          </div>
                        </TabsContent>
                      </Tabs>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add Driver Dialog */}
      <Dialog open={driverDialogOpen} onOpenChange={setDriverDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Driver</DialogTitle>
            <DialogDescription>Add a driver to the selected vehicle</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Full Name *</Label>
              <Input value={newDriver.full_name} onChange={(e) => setNewDriver({ ...newDriver, full_name: e.target.value })} placeholder="John Doe" />
            </div>
            <div className="space-y-2">
              <Label>Phone Number</Label>
              <Input value={newDriver.phone} onChange={(e) => setNewDriver({ ...newDriver, phone: e.target.value })} placeholder="+254 700 000 000" />
            </div>
            <div className="space-y-2">
              <Label>Driver Role</Label>
              <Select value={newDriver.driver_role} onValueChange={(v: 'primary' | 'secondary' | 'substitute') => setNewDriver({ ...newDriver, driver_role: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="primary">Primary Driver</SelectItem>
                  <SelectItem value="secondary">Secondary Driver</SelectItem>
                  <SelectItem value="substitute">Substitute Driver</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleAddDriver} className="w-full">Add Driver</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject {rejectTarget?.type === 'vehicle' ? 'Vehicle' : 'Driver'}</DialogTitle>
            <DialogDescription>Please provide a reason for rejection. This will be visible to the owner.</DialogDescription>
          </DialogHeader>
          <Textarea 
            value={rejectionNotes} 
            onChange={(e) => setRejectionNotes(e.target.value)} 
            placeholder="Enter rejection reason..."
            rows={4}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleReject}>Reject</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Document Upload Dialog */}
      <Dialog open={docUploadOpen} onOpenChange={setDocUploadOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Upload Documents</DialogTitle>
            <DialogDescription>
              {uploadTarget?.type === 'vehicle' 
                ? 'Upload all required vehicle documents together' 
                : 'Upload a document for this driver'}
            </DialogDescription>
          </DialogHeader>
          
          {uploadTarget?.type === 'vehicle' ? (
            // Batch upload for vehicles
            <div className="space-y-4">
              {vehicleDocumentTypes.map((docType, index) => (
                <div key={docType.value} className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    {docType.label} *
                  </Label>
                  <Input 
                    type="file" 
                    accept="image/*,.pdf"
                    onChange={(e) => {
                      const newBatch = [...batchDocuments];
                      newBatch[index] = { ...newBatch[index], file: e.target.files?.[0] || null };
                      setBatchDocuments(newBatch);
                    }}
                  />
                  {batchDocuments[index]?.file && (
                    <p className="text-xs text-green-600">✓ {batchDocuments[index].file!.name}</p>
                  )}
                </div>
              ))}
              <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm">
                <strong>Note:</strong> All three documents are required for verification.
              </div>
            </div>
          ) : (
            // Single upload for drivers
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Document Type</Label>
                <Select value={uploadDocType} onValueChange={setUploadDocType}>
                  <SelectTrigger><SelectValue placeholder="Select document type" /></SelectTrigger>
                  <SelectContent>
                    {driverDocumentTypes.map(dt => (
                      <SelectItem key={dt.value} value={dt.value}>{dt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>File</Label>
                <Input type="file" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} accept="image/*,.pdf" />
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setDocUploadOpen(false)}>Cancel</Button>
            <Button 
              onClick={uploadTarget?.type === 'vehicle' ? handleBatchDocumentUpload : handleDriverDocumentUpload} 
              disabled={isUploading}
            >
              {isUploading ? 'Uploading...' : 'Upload'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
