import { z } from 'zod';
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  PORT: z.string().default('3001'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_MESSAGING_SERVICE_SID: z.string().optional(),
  // Redis configuration
  REDIS_URL: z.string().optional().default('redis://localhost:6379'),
  // Cookie configuration
  COOKIE_SECRET: z.string().optional(),
  COOKIE_DOMAIN: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  console.error(JSON.stringify(parsed.error.format(), null, 2));
  process.exit(1);
}

export const config = {
  port: parseInt(parsed.data.PORT, 10),
  nodeEnv: parsed.data.NODE_ENV,
  isProduction: parsed.data.NODE_ENV === 'production',
  isDevelopment: parsed.data.NODE_ENV === 'development',
  frontendUrl: parsed.data.FRONTEND_URL,
  supabase: {
    url: parsed.data.SUPABASE_URL,
    anonKey: parsed.data.SUPABASE_ANON_KEY,
    serviceRoleKey: parsed.data.SUPABASE_SERVICE_ROLE_KEY,
  },
  twilio: {
    accountSid: parsed.data.TWILIO_ACCOUNT_SID,
    authToken: parsed.data.TWILIO_AUTH_TOKEN,
    messagingServiceSid: parsed.data.TWILIO_MESSAGING_SERVICE_SID,
  },
  redis: {
    url: parsed.data.REDIS_URL,
    tokenTTL: 300, // 5 minutes in seconds
  },
  cookie: {
    // Generate a secure random secret if not provided (development only)
    secret: parsed.data.COOKIE_SECRET || (parsed.data.NODE_ENV === 'development' 
      ? crypto.randomBytes(32).toString('hex') 
      : (() => { throw new Error('COOKIE_SECRET is required in production'); })()),
    domain: parsed.data.COOKIE_DOMAIN,
    // Cookie settings - Updated for longer session duration
    accessTokenMaxAge: 24 * 60 * 60 * 1000, // 1 day in milliseconds (86,400,000)
    refreshTokenMaxAge: 30 * 24 * 60 * 60 * 1000, // 30 days (1 month) in milliseconds
    sameSite: parsed.data.NODE_ENV === 'production' ? 'strict' as const : 'lax' as const,
    secure: parsed.data.NODE_ENV === 'production',
  },
} as const;

export type Config = typeof config;
