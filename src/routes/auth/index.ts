import { Elysia, t } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { env } from '../../shared/config/env';
import {
  register,
  login,
  refreshTokens,
  logout,
  verifyEmail,
  requestPasswordReset,
  performPasswordReset,
} from '../../features/auth/service';
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../../features/auth/schemas';
import { ValidationError } from '../../shared/lib/errors';

export const authRoutes = new Elysia({ prefix: '/auth' })
  .use(
    jwt({
      name: 'jwt',
      secret: env.JWT_ACCESS_SECRET,
      exp: env.JWT_ACCESS_EXPIRES_IN,
    })
  )
  .post(
    '/register',
    async ({ body, jwt, request }) => {
      const parsed = registerSchema.safeParse(body);
      if (!parsed.success) {
        throw new ValidationError('Validation failed', {
          errors: parsed.error.flatten().fieldErrors,
        });
      }

      const deviceInfo = request.headers.get('user-agent') || undefined;
      const ipAddress = request.headers.get('x-forwarded-for') || undefined;

      const result = await register(
        parsed.data,
        (payload) => jwt.sign(payload),
        deviceInfo,
        ipAddress
      );

      return {
        success: true,
        data: {
          user: result.user,
          tokens: result.tokens,
        },
      };
    },
    {
      body: t.Object({
        email: t.String(),
        password: t.String(),
        name: t.Optional(t.String()),
      }),
    }
  )
  .post(
    '/login',
    async ({ body, jwt, request }) => {
      const parsed = loginSchema.safeParse(body);
      if (!parsed.success) {
        throw new ValidationError('Validation failed', {
          errors: parsed.error.flatten().fieldErrors,
        });
      }

      const deviceInfo = request.headers.get('user-agent') || undefined;
      const ipAddress = request.headers.get('x-forwarded-for') || undefined;

      const result = await login(
        parsed.data,
        (payload) => jwt.sign(payload),
        deviceInfo,
        ipAddress
      );

      return {
        success: true,
        data: {
          user: result.user,
          tokens: result.tokens,
        },
      };
    },
    {
      body: t.Object({
        email: t.String(),
        password: t.String(),
      }),
    }
  )
  .post(
    '/refresh',
    async ({ body, jwt, request }) => {
      const parsed = refreshTokenSchema.safeParse(body);
      if (!parsed.success) {
        throw new ValidationError('Validation failed', {
          errors: parsed.error.flatten().fieldErrors,
        });
      }

      const deviceInfo = request.headers.get('user-agent') || undefined;
      const ipAddress = request.headers.get('x-forwarded-for') || undefined;

      const result = await refreshTokens(
        parsed.data.refreshToken,
        (payload) => jwt.sign(payload),
        deviceInfo,
        ipAddress
      );

      return {
        success: true,
        data: {
          user: result.user,
          tokens: result.tokens,
        },
      };
    },
    {
      body: t.Object({
        refreshToken: t.String(),
      }),
    }
  )
  .post(
    '/logout',
    async ({ body }) => {
      const parsed = refreshTokenSchema.safeParse(body);
      if (!parsed.success) {
        throw new ValidationError('Validation failed');
      }

      await logout(parsed.data.refreshToken);

      return {
        success: true,
        data: { message: 'Logged out successfully' },
      };
    },
    {
      body: t.Object({
        refreshToken: t.String(),
      }),
    }
  )
  .post(
    '/verify',
    async ({ body }) => {
      const parsed = verifyEmailSchema.safeParse(body);
      if (!parsed.success) {
        throw new ValidationError('Validation failed');
      }

      await verifyEmail(parsed.data.token);

      return {
        success: true,
        data: { message: 'Email verified successfully' },
      };
    },
    {
      body: t.Object({
        token: t.String(),
      }),
    }
  )
  .post(
    '/forgot',
    async ({ body }) => {
      const parsed = forgotPasswordSchema.safeParse(body);
      if (!parsed.success) {
        throw new ValidationError('Validation failed');
      }

      await requestPasswordReset(parsed.data.email);

      // Always return success to prevent email enumeration
      return {
        success: true,
        data: { message: 'If the email exists, a reset link has been sent' },
      };
    },
    {
      body: t.Object({
        email: t.String(),
      }),
    }
  )
  .post(
    '/reset',
    async ({ body }) => {
      const parsed = resetPasswordSchema.safeParse(body);
      if (!parsed.success) {
        throw new ValidationError('Validation failed');
      }

      await performPasswordReset(parsed.data.token, parsed.data.password);

      return {
        success: true,
        data: { message: 'Password reset successfully' },
      };
    },
    {
      body: t.Object({
        token: t.String(),
        password: t.String(),
      }),
    }
  );
