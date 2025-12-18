import { api } from '../api-client';
import { Booking, PaymentMethod } from './bookings';

// Types
export type PaymentStatus = 'pending' | 'success' | 'failed';

export interface Payment {
  id: string;
  booking_id: string;
  company_id: string | null;
  amount: number;
  currency: string;
  payment_method: PaymentMethod;
  status: PaymentStatus;
  provider_reference: string | null;
  created_at: string;
  updated_at: string;
  booking?: Booking;
}

export interface CreatePaymentData {
  bookingId: string;
  amount: number;
  currency?: string;
  paymentMethod: PaymentMethod;
}

// Payment API
export const paymentApi = {
  getAll: () => api.get<Payment[]>('/payments'),
  
  getById: (id: string) => api.get<Payment>(`/payments/${id}`),
  
  getByBooking: (bookingId: string) => api.get<Payment[]>(`/payments/booking/${bookingId}`),
  
  getByCompany: (companyId: string) => api.get<Payment[]>(`/payments/company/${companyId}`),
  
  create: (data: CreatePaymentData) => api.post<Payment>('/payments', data),
  
  updateStatus: (id: string, status: PaymentStatus, providerReference?: string) =>
    api.patch<Payment>(`/payments/${id}/status`, { status, providerReference }),
  
  delete: (id: string) => api.delete(`/payments/${id}`),
};
