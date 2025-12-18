import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { Package, Truck, CheckCircle, Plus, Building2, Users } from 'lucide-react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import { bookingApi, Booking } from '@/lib/api/bookings';

export default function BusinessDashboard() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [stats, setStats] = useState({ total: 0, completed: 0, inProgress: 0, pending: 0 });
  const [recentBookings, setRecentBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => { 
    if (user) fetchData();
    
    // Subscribe to realtime changes for user's bookings
    const bookingsChannel = supabase
      .channel('business-dashboard-bookings')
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
        inProgress: data.filter(b => ['assigned', 'in_progress'].includes(b.status)).length,
        pending: data.filter(b => b.status === 'pending_review').length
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
      pending_review: { variant: 'secondary', label: 'Pending' }, 
      approved: { variant: 'default', label: 'Approved' },
      assigned: { variant: 'default', label: 'Assigned' }, 
      in_progress: { variant: 'default', label: 'In Progress' },
      completed: { variant: 'default', label: 'Completed' }, 
      rejected: { variant: 'destructive', label: 'Rejected' },
    };
    return <Badge variant={v[status]?.variant || 'secondary'}>{v[status]?.label || status}</Badge>;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Building2 className="h-6 w-6 text-primary" />
              <h1 className="text-2xl font-bold text-foreground">Business Dashboard</h1>
            </div>
            <p className="text-muted-foreground">
              Welcome back{profile?.full_name ? `, ${profile.full_name}` : ''}!
            </p>
          </div>
          <Button onClick={() => navigate('/business/bookings/new')}>
            <Plus className="mr-2 h-4 w-4" />
            New Booking
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Bookings</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
              <p className="text-xs text-muted-foreground">All time bookings</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Pending Review</CardTitle>
              <Package className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.pending}</div>
              <p className="text-xs text-muted-foreground">Awaiting approval</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">In Progress</CardTitle>
              <Truck className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.inProgress}</div>
              <p className="text-xs text-muted-foreground">Active shipments</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Completed</CardTitle>
              <CheckCircle className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.completed}</div>
              <p className="text-xs text-muted-foreground">Successfully delivered</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Bookings</CardTitle>
            <Button variant="outline" size="sm" onClick={() => navigate('/business/bookings')}>
              View All
            </Button>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-center py-8 text-muted-foreground">Loading...</p>
            ) : recentBookings.length === 0 ? (
              <div className="text-center py-8">
                <Package className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground">No bookings yet</p>
                <Button className="mt-4" onClick={() => navigate('/business/bookings/new')}>
                  Create Your First Booking
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {recentBookings.map((b) => (
                  <div key={b.id} className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-muted/50 transition-colors">
                    <div className="space-y-1">
                      <p className="font-medium">{b.pickup_address.slice(0, 40)}...</p>
                      <p className="text-sm text-muted-foreground">→ {b.dropoff_address.slice(0, 40)}...</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="capitalize">{b.vehicle_type}</span>
                        <span>•</span>
                        <span>{b.payment_method}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      {getStatusBadge(b.status)}
                      <p className="text-xs text-muted-foreground mt-1">
                        {format(new Date(b.created_at), 'MMM d, yyyy')}
                      </p>
                      {b.quoted_price && (
                        <p className="text-sm font-medium mt-1">
                          KES {b.quoted_price.toLocaleString()}
                        </p>
                      )}
                    </div>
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