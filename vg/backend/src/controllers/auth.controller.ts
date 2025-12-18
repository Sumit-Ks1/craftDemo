import { Request, Response } from 'express';
import crypto from 'crypto';
import { authService } from '../services/auth.service.js';
import { redisService } from '../services/redis.service.js';
import { SignUpValidator, SignInValidator, RefreshTokenValidator } from '../models/index.js';
import { config } from '../config/index.js';
import { z } from 'zod';

const ResendEmailValidator = z.object({
  email: z.string().email('Invalid email address'),
});

/**
 * Cookie names for authentication tokens
 * Using __Host- prefix for enhanced security (requires HTTPS, no domain, path=/)
 */
const COOKIE_NAMES = {
  ACCESS_TOKEN: config.isProduction ? '__Host-access_token' : 'access_token',
  REFRESH_TOKEN: config.isProduction ? '__Host-refresh_token' : 'refresh_token',
  CSRF_TOKEN: 'csrf_token', // Not httpOnly - needs to be read by JS
} as const;

/**
 * Helper to set authentication cookies
 */
function setAuthCookies(
  res: Response, 
  accessToken: string, 
  refreshToken: string,
  csrfToken: string
): void {
  const cookieOptions = {
    httpOnly: true,
    secure: config.cookie.secure,
    sameSite: config.cookie.sameSite,
    path: '/',
    ...(config.cookie.domain && !config.isDevelopment ? { domain: config.cookie.domain } : {}),
  };

  // Access token cookie (1 hour)
  res.cookie(COOKIE_NAMES.ACCESS_TOKEN, accessToken, {
    ...cookieOptions,
    maxAge: config.cookie.accessTokenMaxAge,
  });

  // Refresh token cookie (7 days)
  res.cookie(COOKIE_NAMES.REFRESH_TOKEN, refreshToken, {
    ...cookieOptions,
    maxAge: config.cookie.refreshTokenMaxAge,
  });

  // CSRF token cookie (NOT httpOnly - readable by JavaScript)
  res.cookie(COOKIE_NAMES.CSRF_TOKEN, csrfToken, {
    httpOnly: false, // Must be readable by JS
    secure: config.cookie.secure,
    sameSite: config.cookie.sameSite,
    path: '/',
    maxAge: config.cookie.accessTokenMaxAge,
    ...(config.cookie.domain && !config.isDevelopment ? { domain: config.cookie.domain } : {}),
  });
}

/**
 * Helper to clear authentication cookies
 */
function clearAuthCookies(res: Response): void {
  const clearOptions = {
    httpOnly: true,
    secure: config.cookie.secure,
    sameSite: config.cookie.sameSite,
    path: '/',
    ...(config.cookie.domain && !config.isDevelopment ? { domain: config.cookie.domain } : {}),
  };

  res.clearCookie(COOKIE_NAMES.ACCESS_TOKEN, clearOptions);
  res.clearCookie(COOKIE_NAMES.REFRESH_TOKEN, clearOptions);
  res.clearCookie(COOKIE_NAMES.CSRF_TOKEN, { ...clearOptions, httpOnly: false });
}

/**
 * Generate cryptographically secure CSRF token
 */
function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export class AuthController {
  async signUp(req: Request, res: Response) {
    const data = SignUpValidator.parse(req.body);
    const result = await authService.signUp(data);
    res.status(201).json(result);
  }

  async signIn(req: Request, res: Response) {
    const data = SignInValidator.parse(req.body);
    const result = await authService.signIn(data);
    
    // Generate CSRF token
    const csrfToken = generateCsrfToken();
    
    // Set httpOnly cookies for tokens
    if (result.session?.access_token && result.session?.refresh_token) {
      setAuthCookies(
        res, 
        result.session.access_token, 
        result.session.refresh_token,
        csrfToken
      );

      // Store CSRF token in Redis for validation
      await redisService.storeCsrfToken(result.session.user.id, csrfToken);
    }

    // Return response WITHOUT tokens in body (they're in httpOnly cookies)
    // BUT include access_token for Supabase Realtime client (it needs to authenticate)
    res.json({
      user: result.session?.user,
      profile: result.profile,
      role: result.role,
      // Include CSRF token in response for initial setup
      csrfToken,
      // Include access token for Supabase Realtime only (not for API calls)
      // API calls use httpOnly cookies, but Realtime needs the token
      realtimeToken: result.session?.access_token,
      // Session metadata (without actual tokens)
      session: result.session ? {
        expiresAt: result.session.expires_at,
        expiresIn: result.session.expires_in,
      } : null,
    });
  }

  async signOut(req: Request, res: Response) {
    const result = await authService.signOut(req.accessToken!);
    
    // Invalidate token cache
    if (req.accessToken) {
      await redisService.invalidateToken(req.accessToken);
    }
    
    // Invalidate CSRF token
    if (req.user?.id) {
      await redisService.invalidateCsrfToken(req.user.id);
    }

    // Clear cookies
    clearAuthCookies(res);
    
    res.json(result);
  }

  async refresh(req: Request, res: Response) {
    // Get refresh token from cookie (preferred) or body (fallback for backward compatibility)
    const refreshTokenFromCookie = req.cookies?.[COOKIE_NAMES.REFRESH_TOKEN];
    const bodyData = RefreshTokenValidator.safeParse(req.body);
    const refreshToken = refreshTokenFromCookie || bodyData.data?.refreshToken;

    if (!refreshToken) {
      res.status(401).json({ error: 'Refresh token required' });
      return;
    }

    const result = await authService.refreshSession(refreshToken);

    // Invalidate old access token cache if present
    if (req.accessToken) {
      await redisService.invalidateToken(req.accessToken);
    }

    // Generate new CSRF token
    const csrfToken = generateCsrfToken();

    // Set new cookies - tokens are inside session object
    if (result.session?.access_token && result.session?.refresh_token) {
      setAuthCookies(res, result.session.access_token, result.session.refresh_token, csrfToken);

      // Store new CSRF token
      if (result.user?.id) {
        await redisService.storeCsrfToken(result.user.id, csrfToken);
      }
    }

    // Return response without tokens (httpOnly cookies handle auth)
    // But include realtimeToken for Supabase Realtime client
    res.json({
      user: result.user,
      csrfToken,
      realtimeToken: result.session?.access_token,
      session: result.session ? {
        expiresAt: result.session.expires_at,
        expiresIn: result.session.expires_in,
      } : null,
    });
  }

  async me(req: Request, res: Response) {
    const result = await authService.getMe(req.user!.id);
    res.json({
      user: {
        id: req.user!.id,
        email: req.user!.email,
      },
      ...result,
    });
  }

  async resendConfirmation(req: Request, res: Response) {
    const { email } = ResendEmailValidator.parse(req.body);
    const result = await authService.resendConfirmationEmail(email);
    res.json(result);
  }
}

export const authController = new AuthController();

