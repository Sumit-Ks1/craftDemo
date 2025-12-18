import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { tripApi, Trip, TripStatus } from '@/lib/api/trips';

export default function AdminTrips() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => { 
    fetchTrips();
    
    // Subscribe to realtime changes for trips
    const tripsChannel = supabase
      .channel('admin-trips')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'trips' },
        (payload) => {
          console.log('Trip realtime update:', payload);
          // Refresh data on any change to get related data
          fetchTrips();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(tripsChannel);
    };
  }, [statusFilter]);

  const fetchTrips = async () => {
    try {
      const data = await tripApi.getAll();
      // Filter by status if not 'all'
      const filtered = statusFilter !== 'all' 
        ? data.filter(t => t.status === statusFilter)
        : data;
      setTrips(filtered);
    } catch (error: any) {
      console.error('Error fetching trips:', error);
      toast({ title: 'Error', description: error.message || 'Failed to load trips', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; label: string }> = {
      assigned: { variant: 'secondary', label: 'Assigned' }, driver_enroute_pickup: { variant: 'outline', label: 'En Route' },
      at_pickup: { variant: 'default', label: 'At Pickup' }, in_transit: { variant: 'default', label: 'In Transit' },
      at_dropoff: { variant: 'default', label: 'At Dropoff' }, completed: { variant: 'default', label: 'Completed' },
      cancelled: { variant: 'destructive', label: 'Cancelled' },
    };
    return <Badge variant={variants[status]?.variant || 'secondary'}>{variants[status]?.label || status}</Badge>;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold text-foreground">Trips Management</h1><p className="text-muted-foreground">Track all active and completed trips</p></div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-48"><SelectValue placeholder="Filter by status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Trips</SelectItem>
              <SelectItem value="assigned">Assigned</SelectItem>
              <SelectItem value="in_transit">In Transit</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Card><CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Booking ID</TableHead><TableHead>Driver ID</TableHead><TableHead>Vehicle ID</TableHead><TableHead>Status</TableHead><TableHead>Started</TableHead></TableRow></TableHeader>
            <TableBody>
              {isLoading ? <TableRow><TableCell colSpan={5} className="text-center py-8">Loading...</TableCell></TableRow>
              : trips.length === 0 ? <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No trips found</TableCell></TableRow>
              : trips.map((trip) => (
                <TableRow key={trip.id}>
                  <TableCell className="font-mono text-xs">{trip.booking_id?.slice(0, 8)}...</TableCell>
                  <TableCell className="font-mono text-xs">{trip.assigned_driver_id?.slice(0, 8) || 'N/A'}...</TableCell>
                  <TableCell className="font-mono text-xs">{trip.assigned_vehicle_id?.slice(0, 8) || 'N/A'}...</TableCell>
                  <TableCell>{getStatusBadge(trip.status)}</TableCell>
                  <TableCell>{trip.started_at ? format(new Date(trip.started_at), 'MMM d, HH:mm') : '-'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
      </div>
    </DashboardLayout>
  );
}
