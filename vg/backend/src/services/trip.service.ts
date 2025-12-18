import { supabaseAdmin } from './supabase.service.js';
import { CreateTripRequest, UpdateTripStatusRequest } from '../models/index.js';

export class TripService {
  async getAll() {
    const { data, error } = await supabaseAdmin
      .from('trips')
      .select(`
        *,
        booking:bookings(*),
        driver:drivers(*),
        vehicle:vehicles(*)
      `)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async getById(id: string) {
    const { data, error } = await supabaseAdmin
      .from('trips')
      .select(`
        *,
        booking:bookings(*),
        driver:drivers(*),
        vehicle:vehicles(*)
      `)
      .eq('id', id)
      .single();

    if (error) throw error;
    return data;
  }

  async getByBooking(bookingId: string) {
    const { data, error } = await supabaseAdmin
      .from('trips')
      .select(`
        *,
        booking:bookings(*),
        driver:drivers(*),
        vehicle:vehicles(*)
      `)
      .eq('booking_id', bookingId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async getByDriver(driverId: string) {
    const { data, error } = await supabaseAdmin
      .from('trips')
      .select(`
        *,
        booking:bookings(*),
        vehicle:vehicles(*)
      `)
      .eq('assigned_driver_id', driverId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async create(request: CreateTripRequest) {
    const { data, error } = await supabaseAdmin.from('trips').insert({
      booking_id: request.bookingId,
      assigned_driver_id: request.assignedDriverId || null,
      assigned_vehicle_id: request.assignedVehicleId || null,
      status: 'assigned',
    }).select().single();

    if (error) throw error;

    // Update booking status to assigned
    await supabaseAdmin
      .from('bookings')
      .update({ status: 'assigned' })
      .eq('id', request.bookingId);

    return data;
  }

  async updateStatus(id: string, request: UpdateTripStatusRequest) {
    const updateData: Record<string, unknown> = { status: request.status };

    // Set timestamps based on status
    if (request.status === 'in_transit') {
      updateData.started_at = new Date().toISOString();
    } else if (request.status === 'completed') {
      updateData.completed_at = new Date().toISOString();
    }

    const { data, error } = await supabaseAdmin
      .from('trips')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    // Update booking status based on trip status
    if (data) {
      let bookingStatus = 'assigned';
      if (request.status === 'in_transit' || request.status === 'at_pickup' || request.status === 'driver_enroute_pickup') {
        bookingStatus = 'in_progress';
      } else if (request.status === 'completed') {
        bookingStatus = 'completed';
      } else if (request.status === 'cancelled') {
        bookingStatus = 'cancelled';
      }

      await supabaseAdmin
        .from('bookings')
        .update({ status: bookingStatus })
        .eq('id', data.booking_id);
    }

    return data;
  }

  async assignDriver(id: string, driverId: string, vehicleId?: string) {
    const updateData: Record<string, unknown> = {
      assigned_driver_id: driverId,
    };

    if (vehicleId) {
      updateData.assigned_vehicle_id = vehicleId;
    }

    const { data, error } = await supabaseAdmin
      .from('trips')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async delete(id: string) {
    const { error } = await supabaseAdmin
      .from('trips')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return { success: true };
  }
}

export const tripService = new TripService();
