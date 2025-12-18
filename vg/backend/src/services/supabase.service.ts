import { createClient, SupabaseClient, User, Session } from '@supabase/supabase-js';
import { config } from '../config/index.js';

// Service role client for admin operations - bypasses RLS
export const supabaseAdmin = createClient(
  config.supabase.url,
  config.supabase.serviceRoleKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    db: {
      schema: 'public',
    },
    global: {
      headers: {
        // Explicitly set Authorization header with service role key
        Authorization: `Bearer ${config.supabase.serviceRoleKey}`,
      },
    },
  }
);

// Public client (anon key) for operations that should trigger Supabase's built-in email
export const supabaseClient = createClient(
  config.supabase.url,
  config.supabase.anonKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

// Create a client with a user's access token for RLS
export function createUserClient(accessToken: string): SupabaseClient {
  return createClient(config.supabase.url, config.supabase.anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

// Verify and get user from access token
export async function verifyToken(accessToken: string): Promise<{ user: User; session: Session } | null> {
  try {
    const { data: { user }, error } = await supabaseAdmin.auth.getUser(accessToken);
    
    if (error || !user) {
      return null;
    }

    // Return user with a mock session (we don't need full session for API calls)
    return {
      user,
      session: {
        access_token: accessToken,
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: '',
        user,
      },
    };
  } catch {
    return null;
  }
}

// Get user profile and role
export async function getUserProfileAndRole(userId: string) {
  const [profileResult, roleResult] = await Promise.all([
    supabaseAdmin.from('profiles').select('*').eq('id', userId).single(),
    supabaseAdmin.from('user_roles').select('role').eq('user_id', userId).single(),
  ]);

  return {
    profile: profileResult.data,
    role: roleResult.data?.role,
    error: profileResult.error || roleResult.error,
  };
}

export type { SupabaseClient, User, Session };
