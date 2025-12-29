import { z } from 'zod';

const envSchema = z.object({
  // Server
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  HOST: z.string().default('0.0.0.0'),
  API_BASE_URL: z.string().default('http://localhost:3000'),

  // Database
  DATABASE_URL: z.string(),

  // Redis
  REDIS_URL: z.string().default('redis://localhost:6379'),

  // JWT
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

  // KIE AI
  KIE_AI_API_KEY: z.string().default(''),
  KIE_AI_API_URL: z.string().default('https://api.kie.ai'),
  KIE_AI_WEBHOOK_SECRET: z.string().optional(),

  // Resend (Email)
  RESEND_API_KEY: z.string().default(''),
  EMAIL_FROM: z.string().default('noreply@moy-ai.ru'),

  // S3/R2 Storage
  S3_ENDPOINT: z.string().default(''),
  S3_BUCKET: z.string().default(''),
  S3_ACCESS_KEY: z.string().default(''),
  S3_SECRET_KEY: z.string().default(''),
  S3_REGION: z.string().default('auto'),
  S3_PUBLIC_URL: z.string().optional(),

  // Admin User
  ADMIN_EMAIL: z.string().email().default('admin@moy-ai.ru'),
  ADMIN_PASSWORD: z.string().min(8).default('AdminPass123!'),

  // Rate Limiting
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(100),

  // Video Generation
  DEFAULT_VIDEO_CREDITS: z.coerce.number().default(10),
  MAX_VIDEO_CREDITS_FREE: z.coerce.number().default(50),
  MAX_VIDEO_CREDITS_PRO: z.coerce.number().default(500),

  // File Storage
  UPLOAD_DIR: z.string().default('./uploads'),
  VIDEOS_DIR: z.string().default('./videos'),

  // YooKassa Payment
  YOOKASSA_SHOP_ID: z.string().default(''),
  YOOKASSA_SECRET_KEY: z.string().default(''),
  YOOKASSA_RETURN_URL: z.string().default('https://moy-ai.ru/payment/callback'),
});

export type Env = z.infer<typeof envSchema>;

const parseEnv = (): Env => {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    console.error('❌ Invalid environment variables:');
    console.error(parsed.error.flatten().fieldErrors);
    throw new Error('Invalid environment configuration');
  }

  return parsed.data;
};

export const env = parseEnv();
