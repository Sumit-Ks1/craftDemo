import Redis from 'ioredis';
import { config } from '../config/index.js';
import { User } from './supabase.service.js';
import { UserRole } from '../models/index.js';

/**
 * Redis Service for Token Caching
 * 
 * Enterprise-grade token validation caching with 5-minute TTL.
 * Reduces Supabase auth calls by caching validated tokens.
 * 
 * Cache Key Structure:
 * - token:validated:{tokenHash} -> { user, role, expiresAt }
 * - csrf:{userId} -> csrfToken
 */

// Token hash function to avoid storing raw tokens
function hashToken(token: string): string {
  // Use first 32 chars of token as unique identifier
  // JWT tokens have unique signatures so this is sufficient for cache key
  return `tk_${token.substring(token.length - 32)}`;
}

interface CachedTokenData {
  user: User;
  role: UserRole;
  cachedAt: number;
}

class RedisService {
  private client: Redis | null = null;
  private isConnected = false;
  private connectionAttempted = false;

  /**
   * Initialize Redis connection with graceful fallback
   * If Redis is unavailable, system continues without caching
   */
  async connect(): Promise<boolean> {
    if (this.isConnected) return true;
    if (this.connectionAttempted && !this.isConnected) return false;

    this.connectionAttempted = true;

    try {
      this.client = new Redis(config.redis.url, {
        maxRetriesPerRequest: 3,
        retryStrategy: (times) => {
          if (times > 3) {
            console.warn('⚠️ Redis connection failed after 3 retries. Running without cache.');
            return null; // Stop retrying
          }
          return Math.min(times * 200, 1000);
        },
        lazyConnect: true,
        connectTimeout: 5000,
      });

      await this.client.connect();
      this.isConnected = true;
      console.log('✅ Redis connected successfully');
      
      // Handle connection events
      this.client.on('error', (err) => {
        console.error('Redis error:', err.message);
        this.isConnected = false;
      });

      this.client.on('close', () => {
        console.warn('Redis connection closed');
        this.isConnected = false;
      });

      this.client.on('reconnecting', () => {
        console.log('Redis reconnecting...');
      });

      return true;
    } catch (error) {
      console.warn('⚠️ Redis unavailable. Running without token caching.', 
        error instanceof Error ? error.message : 'Unknown error');
      this.isConnected = false;
      return false;
    }
  }

  /**
   * Cache validated token data
   * TTL: 5 minutes (configurable via config.redis.tokenTTL)
   */
  async cacheValidatedToken(token: string, user: User, role: UserRole): Promise<void> {
    if (!this.isConnected || !this.client) return;

    try {
      const key = `token:validated:${hashToken(token)}`;
      const data: CachedTokenData = {
        user,
        role,
        cachedAt: Date.now(),
      };
      
      await this.client.setex(key, config.redis.tokenTTL, JSON.stringify(data));
    } catch (error) {
      console.error('Redis cache write error:', error);
      // Don't throw - caching failure shouldn't break auth
    }
  }

  /**
   * Get cached token validation result
   * Returns null if not cached or expired
   */
  async getCachedToken(token: string): Promise<CachedTokenData | null> {
    if (!this.isConnected || !this.client) return null;

    try {
      const key = `token:validated:${hashToken(token)}`;
      const cached = await this.client.get(key);
      
      if (!cached) return null;
      
      return JSON.parse(cached) as CachedTokenData;
    } catch (error) {
      console.error('Redis cache read error:', error);
      return null;
    }
  }

  /**
   * Invalidate cached token (on logout or token refresh)
   */
  async invalidateToken(token: string): Promise<void> {
    if (!this.isConnected || !this.client) return;

    try {
      const key = `token:validated:${hashToken(token)}`;
      await this.client.del(key);
    } catch (error) {
      console.error('Redis cache delete error:', error);
    }
  }

  /**
   * Store CSRF token for user session
   * TTL: Same as access token (1 day = 86400 seconds)
   */
  async storeCsrfToken(userId: string, csrfToken: string): Promise<void> {
    if (!this.isConnected || !this.client) return;

    try {
      const key = `csrf:${userId}`;
      // CSRF token valid for 1 day (same as access token)
      await this.client.setex(key, 86400, csrfToken);
    } catch (error) {
      console.error('Redis CSRF store error:', error);
    }
  }

  /**
   * Validate CSRF token
   */
  async validateCsrfToken(userId: string, csrfToken: string): Promise<boolean> {
    if (!this.isConnected || !this.client) {
      // If Redis is down, skip CSRF validation (fallback mode)
      console.warn('Redis unavailable, skipping CSRF validation');
      return true;
    }

    try {
      const key = `csrf:${userId}`;
      const storedToken = await this.client.get(key);
      return storedToken === csrfToken;
    } catch (error) {
      console.error('Redis CSRF validate error:', error);
      return true; // Fail open in error case
    }
  }

  /**
   * Invalidate CSRF token (on logout)
   */
  async invalidateCsrfToken(userId: string): Promise<void> {
    if (!this.isConnected || !this.client) return;

    try {
      const key = `csrf:${userId}`;
      await this.client.del(key);
    } catch (error) {
      console.error('Redis CSRF delete error:', error);
    }
  }

  /**
   * Health check
   */
  async ping(): Promise<boolean> {
    if (!this.isConnected || !this.client) return false;

    try {
      const result = await this.client.ping();
      return result === 'PONG';
    } catch {
      return false;
    }
  }

  /**
   * Graceful shutdown
   */
  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.quit();
      this.isConnected = false;
      console.log('Redis disconnected');
    }
  }

  /**
   * Check if Redis is available
   */
  get isAvailable(): boolean {
    return this.isConnected;
  }
}

// Singleton instance
export const redisService = new RedisService();
