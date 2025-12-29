import { Elysia } from 'elysia';
import { cors } from '@elysiajs/cors';
import { env } from '../shared/config/env';
import { logger, httpLogger } from '../shared/lib/logger';
import { AppError } from '../shared/lib/errors';
import { connectRedis, closeRedisConnection } from '../shared/lib/redis';
import { closeDatabaseConnection } from '../shared/lib/database';
import { seedSystemPresets } from '../entities/preset/repository';
import { seedAdminUser } from '../entities/user/repository';
import { startImageStatusWorker } from '../workers/image-status-worker';
import { startSubscriptionWorker } from '../workers/subscription-worker';

// Import routes
import { linkRoutes } from "../routes/user/link";
import { showcaseRoutes } from '../routes/models/showcase';
import {
  vkAuthRoutes,
  phoneAuthRoutes,
  telegramAuthRoutes,
  telegramBotAuthRoutes,
  authRoutes,
  userRoutes,
  userQuotaRoutes,
  videoRoutes,
  imageRoutes,
  imageWebhookRoutes,
  webhookRoutes,
  presetRoutes,
  adminRoutes,
  providersRoutes,
  logsRoutes,
  pricesRoutes,
  analyticsRoutes,
  healthRoutes,
  uploadRoutes,
  watermarkRoutes,
  upscalerRoutes,
  paymentRoutes,
  tariffRoutes,
  subscriptionRoutes,
  promoRoutes,
  priceCalculateRoutes,
  promocodesRoutes,
} from '../routes';

// Rate limiting state (simple in-memory for demo, use Redis in production)
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

// Rate limiting middleware
const rateLimit = (windowMs: number, maxRequests: number) => {
  return (app: Elysia) =>
    app.derive(({ request }) => {
      const ip = request.headers.get('x-forwarded-for') || 'unknown';
      const now = Date.now();
      
      let record = rateLimitStore.get(ip);
      
      if (!record || record.resetAt < now) {
        record = { count: 1, resetAt: now + windowMs };
        rateLimitStore.set(ip, record);
      } else {
        record.count++;
      }

      const remaining = Math.max(0, maxRequests - record.count);
      const isRateLimited = record.count > maxRequests;

      return {
        rateLimit: {
          remaining,
          isLimited: isRateLimited,
          resetAt: record.resetAt,
        },
      };
    });
};

// Create the main app
const createApp = () => {
  const app = new Elysia()
    // Global error handling
    .onError(({ error, code, set }) => {
      if (error instanceof AppError) {
        set.status = error.statusCode;
        return error.toJSON();
      }

      // Handle Elysia validation errors (body/query/params validation)
      if (code === 'VALIDATION') {
        set.status = 400;
        
        // Extract validation error details
        let details: unknown = error.message;
        const errorObj = error as unknown as Record<string, unknown>;
        if (errorObj.all && Array.isArray(errorObj.all)) {
          details = (errorObj.all as Array<{ path?: string; message?: string }>).map((e) => ({
            path: e.path || '',
            message: e.message || 'Validation error',
          }));
        }
        
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Request validation failed',
            details,
          },
        };
      }

      // Handle Elysia/Zod validation errors
      const err = error as Error & { name?: string; message?: string };
      
      if (err.name === 'ZodError') {
        set.status = 400;
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Validation failed',
            details: error,
          },
        };
      }

      // Handle 400 Bad Request errors (parse errors, etc.)
      if (code === 'PARSE' || err.message === 'Bad Request') {
        set.status = 400;
        return {
          success: false,
          error: {
            code: 'BAD_REQUEST',
            message: 'Invalid request body',
          },
        };
      }

      // Handle other errors
      httpLogger.error({ error: err.message, stack: err.stack }, 'Unhandled error');
      
      set.status = 500;
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: env.NODE_ENV === 'production' 
            ? 'Internal server error' 
            : err.message || 'Unknown error',
        },
      };
    })
    // CORS
    .use(
      cors({
        origin: env.NODE_ENV === 'production' 
          ? ['https://moy-ai.ru', 'https://www.moy-ai.ru']
          : true,
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
      })
    )
    // Request logging
    .onRequest(({ request }) => {
      httpLogger.info({
        method: request.method,
        url: request.url,
      }, 'Incoming request');
    })
    .onAfterHandle(({ request, set }) => {
      httpLogger.info({
        method: request.method,
        url: request.url,
        status: set.status || 200,
      }, 'Request completed');
    })
    // Rate limiting
    .use(rateLimit(env.RATE_LIMIT_WINDOW_MS, env.RATE_LIMIT_MAX_REQUESTS))
    .derive(({ rateLimit, set }) => {
      if (rateLimit.isLimited) {
        set.status = 429;
        set.headers['Retry-After'] = String(Math.ceil((rateLimit.resetAt - Date.now()) / 1000));
        throw new AppError('Too many requests', 429, 'TOO_MANY_REQUESTS');
      }
      
      set.headers['X-RateLimit-Remaining'] = String(rateLimit.remaining);
      set.headers['X-RateLimit-Reset'] = String(rateLimit.resetAt);
      
      return {};
    })
    // Security headers
    .onAfterHandle(({ set }) => {
      set.headers['X-Content-Type-Options'] = 'nosniff';
      set.headers['X-Frame-Options'] = 'DENY';
      set.headers['X-XSS-Protection'] = '1; mode=block';
      set.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin';
    })
    // Root endpoint
    .get('/', () => ({
      name: 'MoyAI Video Generation API',
      version: '1.0.0',
      documentation: '/docs',
    }))
    // Mount routes
    .use(healthRoutes)
    .use(authRoutes)
    .use(vkAuthRoutes)
    .use(phoneAuthRoutes)
    .use(telegramAuthRoutes)
    .use(telegramBotAuthRoutes)
    .use(linkRoutes)
    .use(showcaseRoutes)
    .use(userRoutes)
    .use(userQuotaRoutes)
    .use(videoRoutes)
    .use(imageRoutes)
    .use(imageWebhookRoutes)
    .use(webhookRoutes)
    .use(presetRoutes)
    .use(uploadRoutes)
    .use(adminRoutes)
    .use(providersRoutes)
    .use(pricesRoutes)
    .use(logsRoutes)
    .use(analyticsRoutes)
    .use(watermarkRoutes)
    .use(upscalerRoutes)
    .use(paymentRoutes)
    .use(tariffRoutes)
    .use(subscriptionRoutes)
    .use(promoRoutes)
    .use(promocodesRoutes)
    .use(priceCalculateRoutes);

  return app;
};

// Initialize and start server
const startServer = async () => {
  try {
    // Connect to Redis
    await connectRedis();
    logger.info('Redis connected');

    // Seed admin user
    await seedAdminUser();
    logger.info('Admin user initialized');

    // Seed system presets
    await seedSystemPresets();
    logger.info('System presets initialized');

    // Start background workers
    startImageStatusWorker();
    startSubscriptionWorker();

    // Create and start app
    const app = createApp();

    app.listen({
      hostname: env.HOST,
      port: env.PORT,
    });

    logger.info({
      host: env.HOST,
      port: env.PORT,
      env: env.NODE_ENV,
    }, '🦊 MoyAI Video API is running');

    // Graceful shutdown
    const shutdown = async () => {
      logger.info('Shutting down gracefully...');
      
      await closeRedisConnection();
      await closeDatabaseConnection();
      
      logger.info('Shutdown complete');
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);

    return app;
  } catch (error) {
    logger.error({ error }, 'Failed to start server');
    process.exit(1);
  }
};

// Start the server
startServer();

export { createApp };
