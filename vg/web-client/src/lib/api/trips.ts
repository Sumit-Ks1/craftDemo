import { api } from '../api-client';
import { Booking } from './bookings';
import { Driver } from './drivers';
import { Vehicle } from './vehicles';

// Types
export type TripStatus =
  | 'assigned'
  | 'driver_enroute_pickup'
  | 'at_pickup'
  | 'in_transit'
  | 'at_dropoff'
  | 'completed'
  | 'cancelled';

export interface Trip {
  id: string;
  booking_id: string;
  assigned_driver_id: string | null;
  assigned_vehicle_id: string | null;
  status: TripStatus;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  booking?: Booking;
  driver?: Driver;
  vehicle?: Vehicle;
}

export interface CreateTripData {
  bookingId: string;
  driverId?: string;
  vehicleId?: string;
}

// Trip API
export const tripApi = {
  getAll: () => api.get<Trip[]>('/trips'),
  
  getById: (id: string) => api.get<Trip>(`/trips/${id}`),
  
  getByBooking: (bookingId: string) => api.get<Trip[]>(`/trips/booking/${bookingId}`),
  
  getByDriver: (driverId: string) => api.get<Trip[]>(`/trips/driver/${driverId}`),
  
  create: (data: CreateTripData) => api.post<Trip>('/trips', data),
  
  updateStatus: (id: string, status: TripStatus) =>
    api.patch<Trip>(`/trips/${id}/status`, { status }),
  
  assignDriver: (id: string, driverId: string, vehicleId?: string) =>
    api.patch<Trip>(`/trips/${id}/assign`, { driverId, vehicleId }),
  
  delete: (id: string) => api.delete(`/trips/${id}`),
};
