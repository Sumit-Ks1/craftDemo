import { api } from '../api-client';

// Types
export type VehicleType = 'bike' | 'van' | 'truck' | 'trailer';
export type PaymentMethod = 'cash' | 'mpesa' | 'credit';
export type BookingStatus = 
  | 'pending_review'
  | 'rejected'
  | 'approved'
  | 'assigned'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface Booking {
  id: string;
  customer_id: string;
  company_id: string | null;
  created_by_user_id: string;
  pickup_address: string;
  pickup_lat: number | null;
  pickup_lng: number | null;
  dropoff_address: string;
  dropoff_lat: number | null;
  dropoff_lng: number | null;
  cargo_description: string | null;
  vehicle_type: VehicleType;
  status: BookingStatus;
  payment_method: PaymentMethod;
  quoted_price: number | null;
  created_at: string;
  updated_at: string;
}

export interface CreateBookingData {
  pickupAddress: string;
  pickupLat?: number;
  pickupLng?: number;
  dropoffAddress: string;
  dropoffLat?: number;
  dropoffLng?: number;
  cargoDescription?: string;
  vehicleType: VehicleType;
  paymentMethod: PaymentMethod;
}

// Booking API
export const bookingApi = {
  getAll: () => api.get<Booking[]>('/bookings'),
  
  getMyBookings: () => api.get<Booking[]>('/bookings/my'),
  
  getById: (id: string) => api.get<Booking>(`/bookings/${id}`),
  
  create: (data: CreateBookingData) => api.post<Booking>('/bookings', data),
  
  updateStatus: (id: string, status: BookingStatus, quotedPrice?: number) =>
    api.patch<Booking>(`/bookings/${id}/status`, { status, quotedPrice }),
  
  delete: (id: string) => api.delete(`/bookings/${id}`),
};
