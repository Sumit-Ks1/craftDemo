import { Request, Response, NextFunction } from 'express';
import { verifyToken, getUserProfileAndRole, User } from '../services/supabase.service.js';
import { redisService } from '../services/redis.service.js';
import { UserRole } from '../models/index.js';
import { config } from '../config/index.js';

/**
 * Cookie names for authentication tokens
 * Must match the names used in auth.controller.ts
 */
const COOKIE_NAMES = {
  ACCESS_TOKEN: config.isProduction ? '__Host-access_token' : 'access_token',
  REFRESH_TOKEN: config.isProduction ? '__Host-refresh_token' : 'refresh_token',
  CSRF_TOKEN: 'csrf_token',
} as const;

/**
 * CSRF header name - client must send this header with the token value from cookie
 */
const CSRF_HEADER = 'x-csrf-token';

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      user?: User;
      accessToken?: string;
      userRole?: UserRole;
    }
  }
}

/**
 * Extract access token from request
 * Priority: 1. Cookie (secure) 2. Authorization header (backward compatibility)
 */
function extractAccessToken(req: Request): string | null {
  // Prefer httpOnly cookie
  const cookieToken = req.cookies?.[COOKIE_NAMES.ACCESS_TOKEN];
  if (cookieToken) {
    return cookieToken;
  }

  // Fallback to Authorization header for backward compatibility
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }

  return null;
}

/**
 * Validate CSRF token for state-changing requests
 * Only validates for non-GET/HEAD/OPTIONS requests when using cookies
 */
async function validateCsrf(req: Request): Promise<boolean> {
  // Skip CSRF for safe methods
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return true;
  }

  // Only validate CSRF when using cookie-based auth
  const usingCookieAuth = !!req.cookies?.[COOKIE_NAMES.ACCESS_TOKEN];
  if (!usingCookieAuth) {
    return true; // Skip CSRF for token-based auth
  }

  const csrfFromHeader = req.headers[CSRF_HEADER] as string | undefined;
  const csrfFromCookie = req.cookies?.[COOKIE_NAMES.CSRF_TOKEN];

  // Both must be present and match (double-submit pattern)
  if (!csrfFromHeader || !csrfFromCookie) {
    return false;
  }

  if (csrfFromHeader !== csrfFromCookie) {
    return false;
  }

  // If Redis is available, also validate against stored token
  if (req.user?.id && redisService.isAvailable) {
    return await redisService.validateCsrfToken(req.user.id, csrfFromHeader);
  }

  return true;
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  try {
    const accessToken = extractAccessToken(req);

    if (!accessToken) {
      res.status(401).json({ error: 'Missing authentication credentials' });
      return;
    }

    // Check Redis cache first (5 min TTL)
    const cachedData = await redisService.getCachedToken(accessToken);
    
    if (cachedData) {
      // Use cached data - skip Supabase call
      req.user = cachedData.user;
      req.accessToken = accessToken;
      req.userRole = cachedData.role;
    } else {
      // Cache miss - verify with Supabase
      const result = await verifyToken(accessToken);

      if (!result) {
        res.status(401).json({ error: 'Invalid or expired token' });
        return;
      }

      req.user = result.user;
      req.accessToken = accessToken;

      // Get user role
      const { role } = await getUserProfileAndRole(result.user.id);
      req.userRole = role as UserRole;

      // Cache the validated token for future requests
      await redisService.cacheValidatedToken(accessToken, result.user, role as UserRole);
    }

    // Validate CSRF token for state-changing requests
    const csrfValid = await validateCsrf(req);
    if (!csrfValid) {
      res.status(403).json({ error: 'Invalid CSRF token' });
      return;
    }

    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(401).json({ error: 'Authentication failed' });
  }
}

export function requireRoles(...roles: UserRole[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    if (!req.userRole || !roles.includes(req.userRole)) {
      res.status(403).json({ error: 'Insufficient permissions' });
      return;
    }

    next();
  };
}

// Optional auth - doesn't fail if no token, but adds user if present
export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const accessToken = extractAccessToken(req);

    if (accessToken) {
      // Check Redis cache first
      const cachedData = await redisService.getCachedToken(accessToken);
      
      if (cachedData) {
        req.user = cachedData.user;
        req.accessToken = accessToken;
        req.userRole = cachedData.role;
      } else {
        const result = await verifyToken(accessToken);

        if (result) {
          req.user = result.user;
          req.accessToken = accessToken;

          const { role } = await getUserProfileAndRole(result.user.id);
          req.userRole = role as UserRole;

          // Cache for future requests
          await redisService.cacheValidatedToken(accessToken, result.user, role as UserRole);
        }
      }
    }

    next();
  } catch {
    // Continue without auth
    next();
  }
}
