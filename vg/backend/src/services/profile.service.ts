import { supabaseAdmin, createUserClient } from './supabase.service.js';
import { UpdateProfileRequest } from '../models/index.js';

export class ProfileService {
  async getById(id: string) {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return data;
  }

  async getAll() {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select(`
        *,
        user_roles(role),
        company:companies(*)
      `)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async update(id: string, request: UpdateProfileRequest, accessToken: string) {
    const client = createUserClient(accessToken);
    const updateData: Record<string, unknown> = {};
    
    if (request.fullName !== undefined) updateData.full_name = request.fullName;
    if (request.phoneNumber !== undefined) updateData.phone_number = request.phoneNumber;

    const { data, error } = await client
      .from('profiles')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateStatus(id: string, status: 'pending_verification' | 'active' | 'disabled') {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .update({ status })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }
}

export const profileService = new ProfileService();
