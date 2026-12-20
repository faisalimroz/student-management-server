import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const isTestEnv = process.env.NODE_ENV === 'test';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  // No hardcoded localhost fallback — validated strictly when connecting to DB
  MONGODB_URI: z.string().trim().optional(),
  JWT_SECRET: isTestEnv
    ? z.string().min(16).default('test-only-jwt-secret-key-at-least-16')
    : z.string().min(16, 'JWT_SECRET is required and must be at least 16 characters long'),
  JWT_EXPIRES_IN: z.string().min(1).default('7d'),
  CLIENT_URL: z.string().default(''),
  BOOTSTRAP_SETUP_KEY: z.string().trim().optional().default(''),
  SEED_SUPERADMIN_NAME: z.string().trim().default('Super Administrator'),
  SEED_SUPERADMIN_EMAIL: z.string().email().default('superadmin@bteb-sms.edu.bd'),
  SEED_SUPERADMIN_PASSWORD: z.string().min(8).default('SuperAdmin@123456'),
  SEED_CREATE_DEMO_USERS: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  SEED_ADMIN_NAME: z.string().trim().default('Academic Administrator'),
  SEED_ADMIN_EMAIL: z.string().email().default('admin@bteb-sms.edu.bd'),
  SEED_ADMIN_PASSWORD: z.string().min(6).default('Admin@123456'),
  SEED_STUDENT_EMAIL: z.string().email().default('student@bteb-sms.edu.bd'),
  SEED_STUDENT_PASSWORD: z.string().min(6).default('Student@123456'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
