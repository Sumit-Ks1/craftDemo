import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import { bookingApi, VehicleType, PaymentMethod } from '@/lib/api/bookings';

export default function NewBooking() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [form, setForm] = useState({
    pickup_address: '', dropoff_address: '', cargo_description: '',
    vehicle_type: 'van' as VehicleType, payment_method: 'cash' as PaymentMethod,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.pickup_address || !form.dropoff_address) {
      toast({ title: 'Error', description: 'Please fill in pickup and dropoff addresses', variant: 'destructive' });
      return;
    }
    setIsLoading(true);
    try {
      await bookingApi.create({
        pickupAddress: form.pickup_address,
        dropoffAddress: form.dropoff_address,
        cargoDescription: form.cargo_description,
        vehicleType: form.vehicle_type,
        paymentMethod: form.payment_method,
      });
      toast({ title: 'Success', description: 'Booking created successfully' });
      navigate('/customer/bookings');
    } catch (error: any) {
      console.error('Error creating booking:', error);
      toast({ title: 'Error', description: error.message || 'Failed to create booking', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader><CardTitle>Create New Booking</CardTitle><CardDescription>Fill in the details for your delivery</CardDescription></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2"><Label>Pickup Address</Label><Input value={form.pickup_address} onChange={(e) => setForm({ ...form, pickup_address: e.target.value })} placeholder="Enter pickup location" required /></div>
              <div className="space-y-2"><Label>Dropoff Address</Label><Input value={form.dropoff_address} onChange={(e) => setForm({ ...form, dropoff_address: e.target.value })} placeholder="Enter delivery location" required /></div>
              <div className="space-y-2"><Label>Cargo Description</Label><Textarea value={form.cargo_description} onChange={(e) => setForm({ ...form, cargo_description: e.target.value })} placeholder="Describe what you're shipping" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Vehicle Type</Label>
                  <Select value={form.vehicle_type} onValueChange={(v: VehicleType) => setForm({ ...form, vehicle_type: v })}><SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="bike">Bike</SelectItem><SelectItem value="van">Van</SelectItem><SelectItem value="truck">Truck</SelectItem><SelectItem value="trailer">Trailer</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label>Payment Method</Label>
                  <Select value={form.payment_method} onValueChange={(v: PaymentMethod) => setForm({ ...form, payment_method: v })}><SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="cash">Cash</SelectItem><SelectItem value="mpesa">M-Pesa</SelectItem><SelectItem value="credit">Credit</SelectItem></SelectContent>
                  </Select>
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating...</> : 'Create Booking'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
