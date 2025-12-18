import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { authApi, otpApi, Profile, User, UserRole, clearTokens, hasValidSession, initializeRealtimeSession } from '@/lib/api';

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  role: UserRole | null;
  isLoading: boolean;
  isInitialized: boolean;
  authError: string | null;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string, companyName: string, role: UserRole) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  sendOtp: (phoneNumber: string) => Promise<{ error: Error | null }>;
  verifyOtp: (otpCode: string) => Promise<{ error: Error | null }>;
  refetchProfile: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const clearAuthState = useCallback(() => {
    setUser(null);
    setProfile(null);
    setRole(null);
    clearTokens(); // This now just dispatches an event - actual tokens cleared by server
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const fetchUserData = useCallback(async (): Promise<boolean> => {
    try {
      const data = await authApi.getMe();
      setUser(data.user);
      setProfile(data.profile);
      setRole(data.role);
      return true;
    } catch (error) {
      console.error('Error fetching user data:', error);
      return false;
    }
  }, []);

  const refetchProfile = useCallback(async () => {
    // With cookie-based auth, we can always try to fetch
    // The server will validate the httpOnly cookie
    await fetchUserData();
  }, [fetchUserData]);

  // Initialize auth on mount
  useEffect(() => {
    const initializeAuth = async () => {
      // Try to fetch user data - if cookies are valid, this will work
      // hasValidSession checks for CSRF cookie as a proxy for auth state
      if (hasValidSession()) {
        const success = await fetchUserData();
        if (!success) {
          clearAuthState();
        }
      }
      setIsLoading(false);
      setIsInitialized(true);
    };

    initializeAuth();
    
    // Listen for auth state cleared events (e.g., from 401 redirects)
    const handleAuthCleared = () => {
      clearAuthState();
    };
    
    window.addEventListener('auth-state-cleared', handleAuthCleared);
    return () => {
      window.removeEventListener('auth-state-cleared', handleAuthCleared);
    };
  }, [fetchUserData, clearAuthState]);

  const signIn = async (email: string, password: string) => {
    setAuthError(null);
    setIsLoading(true);

    try {
      const response = await authApi.signIn(email, password);
      // Tokens are now set as httpOnly cookies by the server
      // We receive user data in the response body
      setUser({ id: response.user.id, email: response.user.email });
      setProfile(response.profile);
      setRole(response.role);
      setIsLoading(false);
      return { error: null };
    } catch (error: unknown) {
      setIsLoading(false);
      const err = error as { error?: string };
      return { error: new Error(err.error || 'Sign in failed') };
    }
  };

  const signUp = async (
    email: string,
    password: string,
    fullName: string,
    companyName: string,
    role: UserRole
  ) => {
    setAuthError(null);
    setIsLoading(true);

    try {
      await authApi.signUp({ email, password, fullName, companyName, role });
      setIsLoading(false);
      return { error: null };
    } catch (error: unknown) {
      setIsLoading(false);
      const err = error as { error?: string };
      return { error: new Error(err.error || 'Sign up failed') };
    }
  };

  const signOut = async () => {
    setIsLoading(true);
    try {
      await authApi.signOut();
      // Server clears httpOnly cookies
    } catch (error) {
      console.error('Sign out error:', error);
    } finally {
      clearAuthState();
      setIsLoading(false);
    }
  };

  const sendOtp = async (phoneNumber: string) => {
    try {
      await otpApi.sendOtp(phoneNumber);
      return { error: null };
    } catch (error: unknown) {
      const err = error as { error?: string };
      return { error: new Error(err.error || 'Failed to send OTP') };
    }
  };

  const verifyOtp = async (otpCode: string) => {
    try {
      await otpApi.verifyOtp(otpCode);
      // Refetch profile to get updated phone_verified status
      await refetchProfile();
      return { error: null };
    } catch (error: unknown) {
      const err = error as { error?: string };
      return { error: new Error(err.error || 'Failed to verify OTP') };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        role,
        isLoading,
        isInitialized,
        authError,
        signIn,
        signUp,
        signOut,
        sendOtp,
        verifyOtp,
        refetchProfile,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
