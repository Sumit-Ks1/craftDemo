import { useEffect, useState, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { useToast } from '@/hooks/use-toast';
import { Plus, Upload, User, FileText, Eye, AlertCircle, Users, Truck, Weight, Ruler, Trash2, UserPlus } from 'lucide-react';
import { vehicleApi, Vehicle, VehicleType } from '@/lib/api/vehicles';
import { driverApi } from '@/lib/api/drivers';
import { DocumentUploadDialog } from '@/components/vehicles/DocumentUploadDialog';

export default function AgentVehicles() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [driverDialogOpen, setDriverDialogOpen] = useState(false);
  
  // Vehicle to add driver to
  const [selectedVehicleForDriver, setSelectedVehicleForDriver] = useState<string>('');
  
  // New document upload dialog state
  const [docUploadOpen, setDocUploadOpen] = useState(false);
  const [uploadTarget, setUploadTarget] = useState<{ 
    type: 'vehicle' | 'driver'; 
    id: string; 
    name: string;
    existingDocs?: Array<{ document_type: string; status: string }>;
  } | null>(null);
  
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
      const data = await vehicleApi.getMy();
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
      .channel('agent-vehicles-realtime')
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
        ownershipType: 'contracted', // Agents always create contracted vehicles
        dimensions: newVehicle.dimensions || undefined,
        weightCapacity: newVehicle.weight_capacity ? parseFloat(newVehicle.weight_capacity) : undefined,
      });
      toast({ title: 'Success', description: 'Vehicle added successfully. Please upload required documents for verification.' });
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
        fullName: newDriver.full_name,
        phone: newDriver.phone || undefined,
        vehicleId: selectedVehicleForDriver,
      });
      toast({ title: 'Success', description: `${newDriver.driver_role.charAt(0).toUpperCase() + newDriver.driver_role.slice(1)} driver added successfully. Please upload required documents for verification.` });
      setDriverDialogOpen(false);
      setNewDriver({ full_name: '', phone: '', driver_role: 'primary' });
      setSelectedVehicleForDriver('');
      fetchVehicles();
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast({ title: 'Error', description: err.message || 'Failed to add driver', variant: 'destructive' });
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

  // Open document upload dialog for vehicle or driver
  const openDocumentUpload = (
    type: 'vehicle' | 'driver', 
    id: string, 
    name: string,
    existingDocs?: Array<{ document_type: string; status: string }>
  ) => {
    setUploadTarget({ type, id, name, existingDocs });
    setDocUploadOpen(true);
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, 'default' | 'secondary' | 'destructive'> = {
      pending_verification: 'secondary',
      pending: 'secondary',
      approved: 'default',
      rejected: 'destructive',
    };
    const labels: Record<string, string> = {
      pending_verification: 'Pending Verification',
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

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">My Vehicles</h1>
            <p className="text-muted-foreground">Manage your contracted vehicles and drivers</p>
          </div>
          <div className="flex gap-2">
            {/* Add Vehicle Dialog */}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button><Plus className="mr-2 h-4 w-4" />Add Vehicle</Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Add New Vehicle</DialogTitle>
                  <DialogDescription>Register a contracted vehicle for your fleet</DialogDescription>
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
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm">
                    <strong>Note:</strong> After adding your vehicle, you will need to upload the following documents for verification:
                    <ul className="list-disc ml-4 mt-1">
                      <li>Registration Certificate (RC)</li>
                      <li>Insurance</li>
                      <li>Vehicle Inspection Certificate</li>
                    </ul>
                  </div>
                  <Button onClick={handleAddVehicle} className="w-full">Add Vehicle</Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Vehicles</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{vehicles.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Active Vehicles</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                {vehicles.filter(v => v.status === 'approved' && v.documents_verified && v.has_approved_driver).length}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Pending Verification</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">
                {vehicles.filter(v => v.status === 'pending_verification').length}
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
              <div className="text-center py-8 text-muted-foreground">
                <Truck className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                <p>No vehicles registered yet.</p>
                <p className="text-sm">Add your first vehicle to get started.</p>
              </div>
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
                              <Label className="text-xs text-red-600 flex items-center gap-1"><AlertCircle className="h-3 w-3" /> Rejection Notes from Admin</Label>
                              <p className="text-red-800">{vehicle.rejection_notes}</p>
                            </div>
                          )}
                          
                          <div className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => openDocumentUpload('vehicle', vehicle.id, `${vehicle.plate_number} - ${vehicle.make} ${vehicle.model}`, vehicle.documents?.map(d => ({ document_type: d.document_type, status: d.status })))}>
                              <Upload className="h-4 w-4 mr-1" /> Upload Documents
                            </Button>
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
                                  <TableHead>Note</TableHead>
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
                                      {doc.rejection_note && <span className="text-xs text-red-500">{doc.rejection_note}</span>}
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
                          <Button size="sm" className="mt-2" onClick={() => openDocumentUpload('vehicle', vehicle.id, `${vehicle.plate_number} - ${vehicle.make} ${vehicle.model}`, vehicle.documents?.map(d => ({ document_type: d.document_type, status: d.status })))}>
                            <Upload className="h-4 w-4 mr-1" /> Upload Documents
                          </Button>
                        </TabsContent>
                        
                        {/* Drivers Tab */}
                        <TabsContent value="drivers">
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
                                          {!hasDocuments && (
                                            <Button size="sm" variant="outline" onClick={() => openDocumentUpload('driver', driver.id, driver.full_name)}>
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
                                                </div>
                                              </div>
                                            ))}
                                          </div>
                                          {/* Show upload button if any document was rejected */}
                                          {driver.documents!.some(d => d.status === 'rejected') && (
                                            <Button size="sm" variant="outline" className="mt-2" onClick={() => openDocumentUpload('driver', driver.id, driver.full_name, driver.documents?.map(d => ({ document_type: d.document_type, status: d.status })))}>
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
                            <div className="text-center py-4 text-muted-foreground">No drivers assigned to this vehicle</div>
                          )}
                          <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm">
                            <strong>Required Driver Documents:</strong> Driving License, National ID, Passport, Police Clearance, Medical Certificate
                          </div>
                          <Button 
                            size="sm" 
                            className="mt-2" 
                            onClick={() => {
                              setSelectedVehicleForDriver(vehicle.id);
                              setDriverDialogOpen(true);
                            }}
                          >
                            <UserPlus className="h-4 w-4 mr-1" /> Add Driver
                          </Button>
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
            <DialogDescription>Add a driver to this vehicle</DialogDescription>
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
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm">
              <strong>Note:</strong> After adding a driver, you will need to upload the following documents for verification:
              <ul className="list-disc ml-4 mt-1">
                <li>Driving License</li>
                <li>National ID</li>
                <li>Passport</li>
                <li>Police Clearance</li>
                <li>Medical Certificate</li>
              </ul>
            </div>
            <Button onClick={handleAddDriver} className="w-full">Add Driver</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Enhanced Document Upload Dialog */}
      {uploadTarget && (
        <DocumentUploadDialog
          open={docUploadOpen}
          onOpenChange={setDocUploadOpen}
          entityType={uploadTarget.type}
          entityId={uploadTarget.id}
          entityName={uploadTarget.name}
          existingDocuments={uploadTarget.existingDocs}
          onSuccess={fetchVehicles}
        />
      )}
    </DashboardLayout>
  );
}
