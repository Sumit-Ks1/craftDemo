import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { Plus, CheckCircle, XCircle } from 'lucide-react';
import { driverApi, Driver, DriverStatus } from '@/lib/api/drivers';

export default function AdminDrivers() {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newDriver, setNewDriver] = useState({ full_name: '', phone: '' });
  const { toast } = useToast();

  useEffect(() => { 
    fetchDrivers();
    
    // Subscribe to realtime changes for drivers
    const driversChannel = supabase
      .channel('admin-drivers')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'drivers' },
        (payload) => {
          console.log('Driver realtime update:', payload);
          if (payload.eventType === 'INSERT') {
            setDrivers(prev => [payload.new as Driver, ...prev]);
          } else if (payload.eventType === 'UPDATE') {
            setDrivers(prev => prev.map(d => d.id === payload.new.id ? payload.new as Driver : d));
          } else if (payload.eventType === 'DELETE') {
            setDrivers(prev => prev.filter(d => d.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(driversChannel);
    };
  }, []);

  const fetchDrivers = async () => {
    try {
      const data = await driverApi.getAll();
      setDrivers(data);
    } catch (error: any) {
      console.error('Error fetching drivers:', error);
      toast({ title: 'Error', description: error.message || 'Failed to load drivers', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddDriver = async () => {
    if (!newDriver.full_name) { toast({ title: 'Error', description: 'Please enter driver name', variant: 'destructive' }); return; }
    try {
      await driverApi.create({ fullName: newDriver.full_name, phone: newDriver.phone || undefined });
      toast({ title: 'Success', description: 'Driver added' });
      setDialogOpen(false);
      setNewDriver({ full_name: '', phone: '' });
      fetchDrivers();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message || 'Failed to add driver', variant: 'destructive' });
    }
  };

  const handleStatusUpdate = async (id: string, status: DriverStatus) => {
    try {
      await driverApi.update(id, { status });
      toast({ title: 'Success', description: `Driver ${status}` });
      fetchDrivers();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message || 'Failed to update status', variant: 'destructive' });
    }
  };

  const getStatusBadge = (status: string) => {
    const v: Record<string, { variant: 'default' | 'secondary' | 'destructive'; label: string }> = {
      pending_verification: { variant: 'secondary', label: 'Pending' }, approved: { variant: 'default', label: 'Approved' }, rejected: { variant: 'destructive', label: 'Rejected' },
    };
    return <Badge variant={v[status]?.variant || 'secondary'}>{v[status]?.label || status}</Badge>;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold text-foreground">Drivers Management</h1></div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild><Button><Plus className="mr-2 h-4 w-4" />Add Driver</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add New Driver</DialogTitle></DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2"><Label>Full Name</Label><Input value={newDriver.full_name} onChange={(e) => setNewDriver({ ...newDriver, full_name: e.target.value })} placeholder="John Doe" /></div>
                <div className="space-y-2"><Label>Phone</Label><Input value={newDriver.phone} onChange={(e) => setNewDriver({ ...newDriver, phone: e.target.value })} placeholder="+254 700 000 000" /></div>
                <Button onClick={handleAddDriver} className="w-full">Add Driver</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
        <Card><CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>Status</TableHead><TableHead>Joined</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
            <TableBody>
              {isLoading ? <TableRow><TableCell colSpan={5} className="text-center py-8">Loading...</TableCell></TableRow>
              : drivers.length === 0 ? <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No drivers found</TableCell></TableRow>
              : drivers.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium">{d.full_name}</TableCell>
                  <TableCell>{d.phone || '-'}</TableCell>
                  <TableCell>{getStatusBadge(d.status)}</TableCell>
                  <TableCell>{format(new Date(d.created_at), 'MMM d, yyyy')}</TableCell>
                  <TableCell>
                    {d.status === 'pending_verification' && (
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => handleStatusUpdate(d.id, 'approved')}><CheckCircle className="h-4 w-4 text-green-500" /></Button>
                        <Button size="sm" variant="outline" onClick={() => handleStatusUpdate(d.id, 'rejected')}><XCircle className="h-4 w-4 text-red-500" /></Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
      </div>
    </DashboardLayout>
  );
}
