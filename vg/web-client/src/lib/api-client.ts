/**
 * VG Logistics API Client
 * 
 * Enterprise-grade HTTP client with:
 * - httpOnly cookie-based authentication (XSS-protected)
 * - CSRF token protection for state-changing requests
 * - Automatic token refresh via secure cookies
 * - Graceful session expiry handling
 */

// API Response types
export interface ApiError {
  error: string;
  details?: { path: string; message: string }[];
}

// Cookie name for CSRF token (must match backend)
const CSRF_COOKIE_NAME = 'csrf_token';
const CSRF_HEADER_NAME = 'X-CSRF-Token';

// API base URL
const API_URL = import.meta.env.VITE_API_URL || '/api';

/**
 * Get CSRF token from cookie
 * The backend sets this as a non-httpOnly cookie so JS can read it
 */
function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  
  const cookies = document.cookie.split(';');
  for (const cookie of cookies) {
    const [name, value] = cookie.trim().split('=');
    if (name === CSRF_COOKIE_NAME) {
      return decodeURIComponent(value);
    }
  }
  return null;
}

/**
 * Check if user has an active session (by checking for CSRF cookie)
 * Note: We can't check httpOnly cookies, so we use CSRF cookie as proxy
 */
export function hasValidSession(): boolean {
  return getCsrfToken() !== null;
}

/**
 * Clear auth state (called on logout)
 * Cookies are cleared by the server, but we can trigger a refresh
 */
export function clearAuthState(): void {
  // CSRF cookie will be cleared by the signout API call
  // Dispatch event so auth context can update
  window.dispatchEvent(new CustomEvent('auth-state-cleared'));
}

// Legacy exports for backward compatibility during transition
export function clearTokens(): void {
  clearAuthState();
}

export function hasValidToken(): boolean {
  return hasValidSession();
}

// These are deprecated but kept for backward compatibility
export function getAccessToken(): string | null {
  console.warn('getAccessToken is deprecated - tokens are now in httpOnly cookies');
  return null;
}

export function getRefreshToken(): string | null {
  console.warn('getRefreshToken is deprecated - tokens are now in httpOnly cookies');
  return null;
}

export function setTokens(_access: string, _refresh: string): void {
  console.warn('setTokens is deprecated - tokens are now set via httpOnly cookies');
}

/**
 * HTTP request function with cookie-based auth and CSRF protection
 */
async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_URL}${endpoint}`;
  
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  // Add CSRF token for state-changing requests
  const method = (options.method || 'GET').toUpperCase();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrfToken = getCsrfToken();
    if (csrfToken) {
      (headers as Record<string, string>)[CSRF_HEADER_NAME] = csrfToken;
    }
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include', // Critical: send cookies with requests
  });

  // Handle 401 - try to refresh token via cookie
  if (response.status === 401) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      // Retry the original request - cookies are automatically included
      const retryHeaders: HeadersInit = {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      };
      
      // Get fresh CSRF token after refresh
      if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
        const newCsrfToken = getCsrfToken();
        if (newCsrfToken) {
          (retryHeaders as Record<string, string>)[CSRF_HEADER_NAME] = newCsrfToken;
        }
      }
      
      const retryResponse = await fetch(url, { 
        ...options, 
        headers: retryHeaders,
        credentials: 'include',
      });
      
      if (!retryResponse.ok) {
        const error = await retryResponse.json().catch(() => ({ error: 'Request failed' }));
        throw error;
      }
      
      return retryResponse.json();
    } else {
      // Refresh failed, redirect to auth
      clearAuthState();
      window.location.href = '/auth';
      throw { error: 'Session expired. Please sign in again.' };
    }
  }

  // Handle 403 CSRF error
  if (response.status === 403) {
    const errorData = await response.json().catch(() => ({ error: 'Forbidden' }));
    if (errorData.error?.includes('CSRF')) {
      // Try to refresh and get new CSRF token
      const refreshed = await tryRefreshToken();
      if (refreshed) {
        // Retry with new CSRF token
        return request<T>(endpoint, options);
      }
    }
    throw errorData;
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw error;
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return {} as T;
  }

  return response.json();
}

/**
 * Try to refresh the session using the refresh token cookie
 */
async function tryRefreshToken(): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include', // Send refresh token cookie
      body: JSON.stringify({}), // Empty body - refresh token is in cookie
    });

    if (!response.ok) return false;

    // New tokens are set as cookies by the server
    // New CSRF token is also set
    return true;
  } catch {
    return false;
  }
}

// HTTP methods
export const api = {
  get: <T>(endpoint: string) => request<T>(endpoint, { method: 'GET' }),
  
  post: <T>(endpoint: string, data?: unknown) =>
    request<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    }),
  
  patch: <T>(endpoint: string, data?: unknown) =>
    request<T>(endpoint, {
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    }),
  
  put: <T>(endpoint: string, data?: unknown) =>
    request<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    }),
  
  delete: <T>(endpoint: string) => request<T>(endpoint, { method: 'DELETE' }),
};
