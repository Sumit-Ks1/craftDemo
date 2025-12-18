import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { Package, Truck, CheckCircle, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import { bookingApi, Booking } from '@/lib/api/bookings';

export default function CustomerDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [stats, setStats] = useState({ total: 0, completed: 0, inProgress: 0 });
  const [recentBookings, setRecentBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => { 
    if (user) fetchData(); 
    
    // Subscribe to realtime changes for user's bookings
    const bookingsChannel = supabase
      .channel('customer-dashboard-bookings')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `customer_id=eq.${user?.id}` },
        (payload) => {
          console.log('Booking realtime update:', payload);
          fetchData(); // Refresh data to update stats
          if (payload.eventType === 'UPDATE' && payload.old.status !== payload.new.status) {
            toast({ 
              title: 'Booking Updated', 
              description: `Your booking status is now: ${payload.new.status.replace('_', ' ')}` 
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(bookingsChannel);
    };
  }, [user]);

  const fetchData = async () => {
    try {
      const data = await bookingApi.getMyBookings();
      setStats({ 
        total: data.length, 
        completed: data.filter(b => b.status === 'completed').length, 
        inProgress: data.filter(b => ['assigned', 'in_progress'].includes(b.status)).length 
      });
      setRecentBookings(data.slice(0, 5));
    } catch (error: any) {
      console.error('Error fetching data:', error);
      toast({ title: 'Error', description: error.message || 'Failed to load data', variant: 'destructive' });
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
          <div><h1 className="text-2xl font-bold text-foreground">Dashboard</h1><p className="text-muted-foreground">Welcome back!</p></div>
          <Button onClick={() => navigate('/customer/bookings/new')}><Plus className="mr-2 h-4 w-4" />New Booking</Button>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <Card><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-sm font-medium">Total Bookings</CardTitle><Package className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{stats.total}</div></CardContent></Card>
          <Card><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-sm font-medium">In Progress</CardTitle><Truck className="h-4 w-4 text-blue-500" /></CardHeader><CardContent><div className="text-2xl font-bold">{stats.inProgress}</div></CardContent></Card>
          <Card><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-sm font-medium">Completed</CardTitle><CheckCircle className="h-4 w-4 text-green-500" /></CardHeader><CardContent><div className="text-2xl font-bold">{stats.completed}</div></CardContent></Card>
        </div>
        <Card>
          <CardHeader><CardTitle>Recent Bookings</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <p className="text-center py-8">Loading...</p> : recentBookings.length === 0 ? <p className="text-center text-muted-foreground py-8">No bookings yet</p> : (
              <div className="space-y-4">
                {recentBookings.map((b) => (
                  <div key={b.id} className="flex items-center justify-between p-4 rounded-lg border border-border">
                    <div><p className="font-medium">{b.pickup_address.slice(0, 30)}...</p><p className="text-sm text-muted-foreground">→ {b.dropoff_address.slice(0, 30)}...</p></div>
                    <div className="text-right">{getStatusBadge(b.status)}<p className="text-xs text-muted-foreground mt-1">{format(new Date(b.created_at), 'MMM d, yyyy')}</p></div>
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
