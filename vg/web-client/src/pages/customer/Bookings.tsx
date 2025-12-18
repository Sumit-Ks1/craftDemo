import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { bookingApi, Booking } from '@/lib/api/bookings';

export default function CustomerBookings() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => { 
    if (user) fetchBookings(); 
    
    // Subscribe to realtime changes for user's bookings
    const bookingsChannel = supabase
      .channel('my-bookings')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `customer_id=eq.${user?.id}` },
        (payload) => {
          console.log('Booking realtime update:', payload);
          if (payload.eventType === 'INSERT') {
            setBookings(prev => [payload.new as Booking, ...prev]);
          } else if (payload.eventType === 'UPDATE') {
            setBookings(prev => prev.map(b => b.id === payload.new.id ? payload.new as Booking : b));
            // Show toast if status changed
            if (payload.old.status !== payload.new.status) {
              toast({ 
                title: 'Booking Updated', 
                description: `Your booking status is now: ${payload.new.status.replace('_', ' ')}` 
              });
            }
          } else if (payload.eventType === 'DELETE') {
            setBookings(prev => prev.filter(b => b.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(bookingsChannel);
    };
  }, [user]);

  const fetchBookings = async () => {
    try {
      const data = await bookingApi.getMyBookings();
      setBookings(data);
    } catch (error: any) {
      console.error('Error fetching bookings:', error);
      toast({ title: 'Error', description: error.message || 'Failed to load bookings', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const v: Record<string, { variant: 'default' | 'secondary' | 'destructive'; label: string }> = {
      pending_review: { variant: 'secondary', label: 'Pending' }, approved: { variant: 'default', label: 'Approved' },
      assigned: { variant: 'default', label: 'Assigned' }, in_progress: { variant: 'default', label: 'In Progress' },
      completed: { variant: 'default', label: 'Completed' }, rejected: { variant: 'destructive', label: 'Rejected' },
    };
    return <Badge variant={v[status]?.variant || 'secondary'}>{v[status]?.label || status}</Badge>;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold text-foreground">My Bookings</h1></div>
          <Button onClick={() => navigate('/customer/bookings/new')}><Plus className="mr-2 h-4 w-4" />New Booking</Button>
        </div>
        <Card><CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Pickup</TableHead><TableHead>Dropoff</TableHead><TableHead>Vehicle</TableHead><TableHead>Status</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
            <TableBody>
              {isLoading ? <TableRow><TableCell colSpan={5} className="text-center py-8">Loading...</TableCell></TableRow>
              : bookings.length === 0 ? <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No bookings yet</TableCell></TableRow>
              : bookings.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="max-w-32 truncate">{b.pickup_address}</TableCell>
                  <TableCell className="max-w-32 truncate">{b.dropoff_address}</TableCell>
                  <TableCell className="capitalize">{b.vehicle_type}</TableCell>
                  <TableCell>{getStatusBadge(b.status)}</TableCell>
                  <TableCell>{format(new Date(b.created_at), 'MMM d, yyyy')}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
      </div>
    </DashboardLayout>
  );
}
