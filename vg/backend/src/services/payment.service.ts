import { supabaseAdmin } from './supabase.service.js';
import { CreatePaymentRequest, UpdatePaymentStatusRequest } from '../models/index.js';

export class PaymentService {
  async getAll() {
    const { data, error } = await supabaseAdmin
      .from('payments')
      .select(`
        *,
        booking:bookings(*)
      `)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async getById(id: string) {
    const { data, error } = await supabaseAdmin
      .from('payments')
      .select(`
        *,
        booking:bookings(*)
      `)
      .eq('id', id)
      .single();

    if (error) throw error;
    return data;
  }

  async getByBooking(bookingId: string) {
    const { data, error } = await supabaseAdmin
      .from('payments')
      .select('*')
      .eq('booking_id', bookingId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async getByCompany(companyId: string) {
    const { data, error } = await supabaseAdmin
      .from('payments')
      .select(`
        *,
        booking:bookings(*)
      `)
      .eq('company_id', companyId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async create(request: CreatePaymentRequest) {
    // Get booking to get company_id
    const { data: booking } = await supabaseAdmin
      .from('bookings')
      .select('company_id')
      .eq('id', request.bookingId)
      .single();

    const { data, error } = await supabaseAdmin.from('payments').insert({
      booking_id: request.bookingId,
      company_id: booking?.company_id || null,
      amount: request.amount,
      currency: request.currency || 'KES',
      payment_method: request.paymentMethod,
      status: 'pending',
    }).select().single();

    if (error) throw error;
    return data;
  }

  async updateStatus(id: string, request: UpdatePaymentStatusRequest) {
    const updateData: Record<string, unknown> = { status: request.status };
    
    if (request.providerReference) {
      updateData.provider_reference = request.providerReference;
    }

    const { data, error } = await supabaseAdmin
      .from('payments')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async delete(id: string) {
    const { error } = await supabaseAdmin
      .from('payments')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return { success: true };
  }
}

export const paymentService = new PaymentService();
