import { Elysia, t } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { bearer } from '@elysiajs/bearer';
import { env } from '../../shared/config/env';
import { validateUser } from '../../features/auth/service';
import {
  getUserPresets,
  createPreset,
  updatePreset,
  deletePreset,
  findPresetByIdAndUser,
} from '../../entities/preset/repository';
import { UnauthorizedError, NotFoundError, ValidationError } from '../../shared/lib/errors';
import { z } from 'zod';

// Preset schemas
const createPresetSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
  promptTemplate: z.string().min(10).max(5000),
  model: z.enum(['sora-2-text-to-video', 'sora-2-image-to-video']).optional(),
  aspectRatio: z.enum(['landscape', 'portrait', 'square']).optional(),
  nFrames: z.string().optional(),
  removeWatermark: z.boolean().optional(),
  isPublic: z.boolean().optional(),
});

const updatePresetSchema = createPresetSchema.partial();

// Auth middleware decorator
const authDecorator = (app: Elysia) =>
  app
    .use(bearer())
    .use(
      jwt({
        name: 'jwt',
        secret: env.JWT_ACCESS_SECRET,
      })
    )
    .derive(async ({ bearer, jwt }) => {
      if (!bearer) {
        throw new UnauthorizedError('Missing authorization token');
      }

      const payload = await jwt.verify(bearer);
      if (!payload || typeof payload !== 'object') {
        throw new UnauthorizedError('Invalid token');
      }

      const user = await validateUser({ id: (payload as any).id, email: (payload as any).email || "", role: (payload as any).role || "user" });
      return { user };
    });

export const presetRoutes = new Elysia({ prefix: '/presets' })
  .use(authDecorator)
  .get('/', async ({ user }) => {
    const presets = await getUserPresets(user.id);

    return {
      success: true,
      data: presets.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        promptTemplate: p.promptTemplate,
        model: p.model,
        aspectRatio: p.aspectRatio,
        isSystem: p.isSystem,
        isPublic: p.isPublic,
        usageCount: p.usageCount,
        createdAt: p.createdAt,
      })),
    };
  })
  .get('/:id', async ({ user, params }) => {
    const preset = await findPresetByIdAndUser(params.id, user.id);
    if (!preset) {
      throw new NotFoundError('Preset');
    }

    return {
      success: true,
      data: preset,
    };
  })
  .post(
    '/',
    async ({ user, body }) => {
      const parsed = createPresetSchema.safeParse(body);
      if (!parsed.success) {
        throw new ValidationError('Validation failed', {
          errors: parsed.error.flatten().fieldErrors,
        });
      }

      const preset = await createPreset({
        userId: user.id,
        ...parsed.data,
        model: parsed.data.model as any,
        aspectRatio: parsed.data.aspectRatio as any,
      });

      return {
        success: true,
        data: preset,
      };
    },
    {
      body: t.Object({
        name: t.String(),
        description: t.Optional(t.String()),
        promptTemplate: t.String(),
        model: t.Optional(t.String()),
        aspectRatio: t.Optional(t.String()),
        nFrames: t.Optional(t.String()),
        removeWatermark: t.Optional(t.Boolean()),
        isPublic: t.Optional(t.Boolean()),
      }),
    }
  )
  .put(
    '/:id',
    async ({ user, params, body }) => {
      const parsed = updatePresetSchema.safeParse(body);
      if (!parsed.success) {
        throw new ValidationError('Validation failed', {
          errors: parsed.error.flatten().fieldErrors,
        });
      }

      const preset = await updatePreset(params.id, user.id, {
        ...parsed.data,
        model: parsed.data.model as any,
        aspectRatio: parsed.data.aspectRatio as any,
      });

      return {
        success: true,
        data: preset,
      };
    },
    {
      body: t.Object({
        name: t.Optional(t.String()),
        description: t.Optional(t.String()),
        promptTemplate: t.Optional(t.String()),
        model: t.Optional(t.String()),
        aspectRatio: t.Optional(t.String()),
        nFrames: t.Optional(t.String()),
        removeWatermark: t.Optional(t.Boolean()),
        isPublic: t.Optional(t.Boolean()),
      }),
    }
  )
  .delete('/:id', async ({ user, params }) => {
    await deletePreset(params.id, user.id);

    return {
      success: true,
      data: { message: 'Preset deleted successfully' },
    };
  });
