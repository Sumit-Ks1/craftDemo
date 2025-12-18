import { api } from '../api-client';
import { Profile, UserRole } from './auth';

// Types
export interface ProfileWithRole extends Profile {
  user_roles?: { role: UserRole }[];
  company?: {
    id: string;
    name: string;
    type: string;
  };
}

export interface UpdateProfileData {
  fullName?: string;
  phoneNumber?: string;
}

// Profile API
export const profileApi = {
  getAll: () => api.get<ProfileWithRole[]>('/profiles'),
  
  getById: (id: string) => api.get<Profile>(`/profiles/${id}`),
  
  getMyProfile: () => api.get<Profile>('/profiles/me'),
  
  update: (id: string, data: UpdateProfileData) => 
    api.patch<Profile>(`/profiles/${id}`, data),
  
  updateMyProfile: (data: UpdateProfileData) =>
    api.patch<Profile>('/profiles/me', data),
  
  updateStatus: (id: string, status: 'pending_verification' | 'active' | 'disabled') =>
    api.patch<Profile>(`/profiles/${id}/status`, { status }),
};
