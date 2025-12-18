import { api, hasValidSession } from '../api-client';
import { supabase } from '@/integrations/supabase/client';

// Types
export type UserRole = 'admin' | 'customer' | 'business_customer' | 'agent';
export type UserStatus = 'pending_verification' | 'active' | 'disabled';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  company_id: string | null;
  status: UserStatus;
  phone_number?: string | null;
  phone_verified?: boolean;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: string;
  email: string;
}

// Session metadata (tokens are now in httpOnly cookies)
export interface SessionMeta {
  expiresIn: number;
  expiresAt: number;
}

// Updated response - tokens are in cookies, not in response body
export interface AuthResponse {
  user: User;
  profile: Profile;
  role: UserRole;
  csrfToken: string;
  realtimeToken?: string; // For Supabase Realtime authentication
  session: SessionMeta | null;
}

export interface MeResponse {
  user: User;
  profile: Profile;
  role: UserRole;
}

// Storage key for realtime token (NOT for API auth - that uses httpOnly cookies)
const REALTIME_TOKEN_KEY = 'vg_realtime_token';

// Set the Supabase client session for Realtime
async function setRealtimeSession(accessToken: string): Promise<void> {
  try {
    // Store for later use (e.g., page refresh)
    localStorage.setItem(REALTIME_TOKEN_KEY, accessToken);
    
    // Set the session on Supabase client for Realtime
    await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: '', // Not needed for realtime
    });
    console.log('✅ Supabase Realtime session set');
  } catch (error) {
    console.error('Failed to set Supabase realtime session:', error);
  }
}

// Clear the Supabase realtime session
async function clearRealtimeSession(): Promise<void> {
  localStorage.removeItem(REALTIME_TOKEN_KEY);
  await supabase.auth.signOut();
}

// Initialize realtime session from stored token
export async function initializeRealtimeSession(): Promise<void> {
  const storedToken = localStorage.getItem(REALTIME_TOKEN_KEY);
  if (storedToken) {
    await setRealtimeSession(storedToken);
  }
}

// Auth API
export const authApi = {
  signUp: async (data: {
    email: string;
    password: string;
    fullName: string;
    companyName: string;
    role: UserRole;
  }) => {
    return api.post<{ user: User }>('/auth/signup', data);
  },

  signIn: async (email: string, password: string): Promise<AuthResponse> => {
    // Tokens are set as httpOnly cookies by the server
    // Response contains user data and CSRF token
    const response = await api.post<AuthResponse>('/auth/signin', { email, password });
    
    // Set Supabase session for Realtime if token provided
    if (response.realtimeToken) {
      await setRealtimeSession(response.realtimeToken);
    }
    
    return response;
  },

  signOut: async () => {
    // Clear realtime session
    await clearRealtimeSession();
    // Server clears httpOnly cookies
    await api.post('/auth/signout');
  },

  getMe: async (): Promise<MeResponse> => {
    return api.get<MeResponse>('/auth/me');
  },

  isAuthenticated: () => hasValidSession(),

  // Deprecated - tokens are now in httpOnly cookies
  getAccessToken: () => {
    console.warn('getAccessToken is deprecated - tokens are in httpOnly cookies');
    return null;
  },
};

// OTP API
export const otpApi = {
  sendOtp: (phoneNumber: string) => 
    api.post<{ success: boolean; message: string }>('/otp/send', { phoneNumber }),

  verifyOtp: (otpCode: string) => 
    api.post<{ success: boolean; message: string }>('/otp/verify', { otpCode }),
};
