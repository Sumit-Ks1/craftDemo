import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { Package, Truck, DollarSign, Clock, CheckCircle2, AlertCircle, TrendingUp } from 'lucide-react';
import { format } from 'date-fns';
import { bookingApi, Booking } from '@/lib/api/bookings';
import { paymentApi, Payment } from '@/lib/api/payments';
import { useToast } from '@/hooks/use-toast';

interface BookingStats {
  total: number;
  pending: number;
  approved: number;
  assigned: number;
  inProgress: number;
  completed: number;
}

export default function AdminDashboard() {
  const { toast } = useToast();
  const [stats, setStats] = useState<BookingStats>({
    total: 0,
    pending: 0,
    approved: 0,
    assigned: 0,
    inProgress: 0,
    completed: 0,
  });
  const [recentBookings, setRecentBookings] = useState<Booking[]>([]);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
    
    // Subscribe to realtime changes for bookings
    const bookingsChannel = supabase
      .channel('admin-bookings')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings' },
        (payload) => {
          console.log('Booking realtime update:', payload);
          if (payload.eventType === 'INSERT') {
            toast({ title: 'New Booking', description: 'A new booking has been submitted' });
            fetchDashboardData(); // Refresh data
          } else if (payload.eventType === 'UPDATE') {
            fetchDashboardData(); // Refresh data
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(bookingsChannel);
    };
  }, []);

  const fetchDashboardData = async () => {
    try {
      // Fetch bookings via backend API
      const bookings = await bookingApi.getAll();

      setStats({
        total: bookings.length,
        pending: bookings.filter(b => b.status === 'pending_review').length,
        approved: bookings.filter(b => b.status === 'approved').length,
        assigned: bookings.filter(b => b.status === 'assigned').length,
        inProgress: bookings.filter(b => b.status === 'in_progress').length,
        completed: bookings.filter(b => b.status === 'completed').length,
      });

      setRecentBookings(bookings.slice(0, 5));

      // Fetch payments via backend API
      const payments = await paymentApi.getAll();
      const successfulPayments = payments.filter(p => p.status === 'success');
      setTotalRevenue(successfulPayments.reduce((sum, p) => sum + Number(p.amount), 0));
    } catch (error: any) {
      console.error('Error fetching dashboard data:', error);
      toast({ title: 'Error', description: error.message || 'Failed to load dashboard data', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; label: string }> = {
      pending_review: { variant: 'secondary', label: 'Pending' },
      approved: { variant: 'default', label: 'Approved' },
      assigned: { variant: 'outline', label: 'Assigned' },
      in_progress: { variant: 'default', label: 'In Progress' },
      completed: { variant: 'default', label: 'Completed' },
      cancelled: { variant: 'destructive', label: 'Cancelled' },
      rejected: { variant: 'destructive', label: 'Rejected' },
    };
    const config = variants[status] || { variant: 'secondary' as const, label: status };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Admin Dashboard</h1>
          <p className="text-muted-foreground">Overview of your logistics operations</p>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Bookings</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
              <p className="text-xs text-muted-foreground">All time</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Pending Review</CardTitle>
              <Clock className="h-4 w-4 text-amber-500" />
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
              <div className="text-2xl font-bold">{stats.inProgress + stats.assigned}</div>
              <p className="text-xs text-muted-foreground">Active deliveries</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">KES {totalRevenue.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">From completed payments</p>
            </CardContent>
          </Card>
        </div>

        {/* Status Breakdown */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          {[
            { label: 'Pending', value: stats.pending, color: 'bg-amber-500' },
            { label: 'Approved', value: stats.approved, color: 'bg-blue-500' },
            { label: 'Assigned', value: stats.assigned, color: 'bg-purple-500' },
            { label: 'In Progress', value: stats.inProgress, color: 'bg-indigo-500' },
            { label: 'Completed', value: stats.completed, color: 'bg-green-500' },
          ].map((item) => (
            <Card key={item.label}>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${item.color}`} />
                  <div>
                    <p className="text-2xl font-bold">{item.value}</p>
                    <p className="text-sm text-muted-foreground">{item.label}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Recent Bookings */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Bookings</CardTitle>
            <CardDescription>Latest booking requests</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentBookings.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No bookings yet</p>
              ) : (
                recentBookings.map((booking) => (
                  <div
                    key={booking.id}
                    className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-accent/50 transition-colors"
                  >
                    <div className="space-y-1">
                      <p className="font-medium text-foreground">
                        {booking.pickup_address.slice(0, 30)}...
                      </p>
                      <p className="text-sm text-muted-foreground">
                        → {booking.dropoff_address.slice(0, 30)}...
                      </p>
                      {booking.company_name && (
                        <p className="text-xs text-muted-foreground">{booking.company_name}</p>
                      )}
                    </div>
                    <div className="text-right space-y-1">
                      {getStatusBadge(booking.status)}
                      <p className="text-xs text-muted-foreground">
                        {format(new Date(booking.created_at), 'MMM d, yyyy')}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
