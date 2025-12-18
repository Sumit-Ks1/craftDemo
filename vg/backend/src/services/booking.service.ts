import { supabaseAdmin, createUserClient } from './supabase.service.js';
import { CreateBookingRequest, UpdateBookingStatusRequest } from '../models/index.js';

export class BookingService {
  async getAll(accessToken: string) {
    const client = createUserClient(accessToken);
    const { data, error } = await client
      .from('bookings')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async getByCustomer(customerId: string, accessToken: string) {
    const client = createUserClient(accessToken);
    const { data, error } = await client
      .from('bookings')
      .select('*')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async getById(id: string, accessToken: string) {
    const client = createUserClient(accessToken);
    const { data, error } = await client
      .from('bookings')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return data;
  }

  async create(userId: string, request: CreateBookingRequest, accessToken: string) {
    const client = createUserClient(accessToken);
    
    // Get user's company ID
    const { data: profile } = await client
      .from('profiles')
      .select('company_id')
      .eq('id', userId)
      .single();

    const { data, error } = await client.from('bookings').insert({
      customer_id: userId,
      created_by_user_id: userId,
      company_id: profile?.company_id || null,
      pickup_address: request.pickupAddress,
      pickup_lat: request.pickupLat || null,
      pickup_lng: request.pickupLng || null,
      dropoff_address: request.dropoffAddress,
      dropoff_lat: request.dropoffLat || null,
      dropoff_lng: request.dropoffLng || null,
      cargo_description: request.cargoDescription || null,
      vehicle_type: request.vehicleType,
      payment_method: request.paymentMethod,
      status: 'pending_review',
    }).select().single();

    if (error) throw error;
    return data;
  }

  async updateStatus(id: string, request: UpdateBookingStatusRequest) {
    const updateData: Record<string, unknown> = { status: request.status };
    
    if (request.quotedPrice !== undefined) {
      updateData.quoted_price = request.quotedPrice;
    }

    const { data, error } = await supabaseAdmin
      .from('bookings')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async delete(id: string) {
    const { error } = await supabaseAdmin
      .from('bookings')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return { success: true };
  }
}

export const bookingService = new BookingService();
