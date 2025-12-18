import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { CheckCircle, XCircle, Truck } from 'lucide-react';
import { bookingApi, Booking, BookingStatus } from '@/lib/api/bookings';
import { driverApi, Driver } from '@/lib/api/drivers';
import { vehicleApi, Vehicle } from '@/lib/api/vehicles';
import { tripApi } from '@/lib/api/trips';

export default function AdminBookings() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState('');
  const [selectedVehicle, setSelectedVehicle] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchBookings();
    fetchDriversAndVehicles();
    
    // Subscribe to realtime changes for bookings
    const bookingsChannel = supabase
      .channel('admin-bookings-list')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings' },
        (payload) => {
          console.log('Booking realtime update:', payload);
          if (payload.eventType === 'INSERT') {
            setBookings(prev => [payload.new as Booking, ...prev]);
            toast({ title: 'New Booking', description: 'A new booking has been submitted' });
          } else if (payload.eventType === 'UPDATE') {
            setBookings(prev => prev.map(b => b.id === payload.new.id ? payload.new as Booking : b));
          } else if (payload.eventType === 'DELETE') {
            setBookings(prev => prev.filter(b => b.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(bookingsChannel);
    };
  }, [statusFilter]);

  const fetchBookings = async () => {
    try {
      const data = await bookingApi.getAll();
      // Filter by status if not 'all'
      const filtered = statusFilter !== 'all' 
        ? data.filter(b => b.status === statusFilter)
        : data;
      setBookings(filtered);
    } catch (error: any) {
      console.error('Error fetching bookings:', error);
      toast({ title: 'Error', description: error.message || 'Failed to load bookings', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchDriversAndVehicles = async () => {
    try {
      const [driversData, vehiclesData] = await Promise.all([
        driverApi.getAll(),
        vehicleApi.getAll(),
      ]);
      // Filter only approved drivers and vehicles
      setDrivers(driversData.filter(d => d.status === 'approved'));
      setVehicles(vehiclesData.filter(v => v.status === 'approved'));
    } catch (error: any) {
      console.error('Error fetching drivers/vehicles:', error);
    }
  };

  const handleStatusUpdate = async (bookingId: string, newStatus: BookingStatus) => {
    try {
      await bookingApi.updateStatus(bookingId, newStatus);
      toast({ title: 'Success', description: `Booking ${newStatus}` });
      fetchBookings();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message || 'Failed to update status', variant: 'destructive' });
    }
  };

  const handleAssign = async () => {
    if (!selectedBooking || !selectedDriver || !selectedVehicle) {
      toast({ title: 'Error', description: 'Please select driver and vehicle', variant: 'destructive' });
      return;
    }
    try {
      await tripApi.create({
        bookingId: selectedBooking.id,
        driverId: selectedDriver,
        vehicleId: selectedVehicle,
      });
      await bookingApi.updateStatus(selectedBooking.id, 'assigned');
      toast({ title: 'Success', description: 'Driver and vehicle assigned' });
      setAssignDialogOpen(false);
      setSelectedDriver('');
      setSelectedVehicle('');
      fetchBookings();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message || 'Failed to assign', variant: 'destructive' });
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; label: string }> = {
      pending_review: { variant: 'secondary', label: 'Pending' }, approved: { variant: 'default', label: 'Approved' },
      assigned: { variant: 'outline', label: 'Assigned' }, in_progress: { variant: 'default', label: 'In Progress' },
      completed: { variant: 'default', label: 'Completed' }, cancelled: { variant: 'destructive', label: 'Cancelled' },
      rejected: { variant: 'destructive', label: 'Rejected' },
    };
    const config = variants[status] || { variant: 'secondary' as const, label: status };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold text-foreground">Bookings Management</h1><p className="text-muted-foreground">Manage all booking requests</p></div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-48"><SelectValue placeholder="Filter by status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Bookings</SelectItem>
              <SelectItem value="pending_review">Pending Review</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="assigned">Assigned</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Card><CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Pickup</TableHead><TableHead>Dropoff</TableHead><TableHead>Vehicle</TableHead><TableHead>Status</TableHead><TableHead>Date</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
            <TableBody>
              {isLoading ? <TableRow><TableCell colSpan={6} className="text-center py-8">Loading...</TableCell></TableRow>
              : bookings.length === 0 ? <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No bookings found</TableCell></TableRow>
              : bookings.map((booking) => (
                <TableRow key={booking.id}>
                  <TableCell className="max-w-32 truncate">{booking.pickup_address}</TableCell>
                  <TableCell className="max-w-32 truncate">{booking.dropoff_address}</TableCell>
                  <TableCell className="capitalize">{booking.vehicle_type}</TableCell>
                  <TableCell>{getStatusBadge(booking.status)}</TableCell>
                  <TableCell>{format(new Date(booking.created_at), 'MMM d, yyyy')}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {booking.status === 'pending_review' && (<>
                        <Button size="sm" variant="outline" onClick={() => handleStatusUpdate(booking.id, 'approved')}><CheckCircle className="h-4 w-4 text-green-500" /></Button>
                        <Button size="sm" variant="outline" onClick={() => handleStatusUpdate(booking.id, 'rejected')}><XCircle className="h-4 w-4 text-red-500" /></Button>
                      </>)}
                      {booking.status === 'approved' && (
                        <Button size="sm" variant="outline" onClick={() => { setSelectedBooking(booking); setAssignDialogOpen(true); }}><Truck className="h-4 w-4 mr-1" />Assign</Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
        <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Assign Driver & Vehicle</DialogTitle><DialogDescription>Select a driver and vehicle for this booking</DialogDescription></DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2"><label className="text-sm font-medium">Driver</label>
                <Select value={selectedDriver} onValueChange={setSelectedDriver}><SelectTrigger><SelectValue placeholder="Select driver" /></SelectTrigger>
                  <SelectContent>{drivers.map((d) => <SelectItem key={d.id} value={d.id}>{d.full_name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2"><label className="text-sm font-medium">Vehicle</label>
                <Select value={selectedVehicle} onValueChange={setSelectedVehicle}><SelectTrigger><SelectValue placeholder="Select vehicle" /></SelectTrigger>
                  <SelectContent>{vehicles.map((v) => <SelectItem key={v.id} value={v.id}>{v.plate_number} - {v.make} {v.model}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <Button onClick={handleAssign} className="w-full">Assign & Create Trip</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
