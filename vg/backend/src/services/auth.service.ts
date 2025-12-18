import { supabaseAdmin, supabaseClient, getUserProfileAndRole } from './supabase.service.js';
import { SignUpRequest, SignInRequest, UserRole } from '../models/index.js';
import { config } from '../config/index.js';

export class AuthService {
  async signUp(data: SignUpRequest) {
    const { email, password, fullName, companyName, role } = data;

    // Use direct HTTP call to Supabase Auth API for signup
    // This is more reliable for triggering confirmation emails from a backend
    const signupResponse = await fetch(`${config.supabase.url}/auth/v1/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': config.supabase.anonKey,
      },
      body: JSON.stringify({
        email,
        password,
        data: {
          full_name: fullName,
          company_name: companyName,
          role,
        },
        gotrue_meta_security: {},
        code_challenge: null,
        code_challenge_method: null,
      }),
    });

    const signUpResult = await signupResponse.json();

    if (!signupResponse.ok) {
      throw new Error(signUpResult.error_description || signUpResult.msg || 'Failed to create user');
    }

    if (!signUpResult.id) {
      throw new Error('Failed to create user');
    }

    // Note: The database trigger handle_new_user will create the profile and company
    // based on the user_metadata

    return { 
      user: signUpResult,
      message: 'Please check your email to confirm your account'
    };
  }

  async signIn(data: SignInRequest) {
    const { email, password } = data;

    const { data: authData, error } = await supabaseAdmin.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw error;
    }

    if (!authData.user) {
      throw new Error('Authentication failed');
    }

    // Get profile and role
    const { profile, role, error: profileError } = await getUserProfileAndRole(authData.user.id);

    if (profileError) {
      throw new Error('Failed to load user profile');
    }

    return {
      user: authData.user,
      session: authData.session,
      profile,
      role,
    };
  }

  async signOut(accessToken: string) {
    // In a real implementation, you might want to invalidate the token
    // For now, we just return success as the client will clear the token
    return { success: true };
  }

  async refreshSession(refreshToken: string) {
    const { data, error } = await supabaseAdmin.auth.refreshSession({ refresh_token: refreshToken });

    if (error) {
      throw error;
    }

    if (!data.user || !data.session) {
      throw new Error('Failed to refresh session');
    }

    const { profile, role } = await getUserProfileAndRole(data.user.id);

    return {
      user: data.user,
      session: data.session,
      profile,
      role,
    };
  }

  async getMe(userId: string) {
    const { profile, role, error } = await getUserProfileAndRole(userId);

    if (error) {
      throw error;
    }

    return { profile, role };
  }

  async checkRole(userId: string, allowedRoles: UserRole[]): Promise<boolean> {
    const { data, error } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .single();

    if (error || !data) {
      return false;
    }

    return allowedRoles.includes(data.role as UserRole);
  }

  async resendConfirmationEmail(email: string) {
    // Use direct HTTP call to Supabase Auth API for resending confirmation
    const resendResponse = await fetch(`${config.supabase.url}/auth/v1/resend`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': config.supabase.anonKey,
      },
      body: JSON.stringify({
        type: 'signup',
        email,
      }),
    });

    const result = await resendResponse.json();

    if (!resendResponse.ok) {
      throw new Error(result.error_description || result.msg || 'Failed to resend confirmation email');
    }

    return { 
      success: true,
      message: 'Confirmation email sent. Please check your inbox.'
    };
  }
}

export const authService = new AuthService();
