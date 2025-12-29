import { Elysia, t } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { bearer } from '@elysiajs/bearer';
import { env } from '../../shared/config/env';
import { validateUser } from '../../features/auth/service';
import {
  createVideo,
  getVideoStatus,
  getVideo,
  listVideos,
  cancelVideo,
  deleteVideo,
  getDownloadUrl,
  subscribeToNotification,
  createVideoSchema,
  listVideosSchema,
  checkKieAiTaskStatus,
  downloadAndStoreVideo,
  saveUploadedVideo,
} from '../../features/video/service';
import { ProviderService } from '../../entities/providers/service';
import { UnauthorizedError, ValidationError } from '../../shared/lib/errors';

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

export const videoRoutes = new Elysia({ prefix: '/videos' })
  .use(authDecorator)
  // POST /videos - Create a new video
  .post(
    '/',
    async ({ user, body }) => {
      const parsed = createVideoSchema.safeParse(body);
      if (!parsed.success) {
        throw new ValidationError('Validation failed', {
          errors: parsed.error.flatten().fieldErrors,
        });
      }

      const video = await createVideo(user.id, parsed.data);

      return {
        success: true,
        data: video,
      };

    },
    {
      body: t.Object({
        prompt: t.String(),
        model: t.Optional(t.String()),
        aspectRatio: t.Optional(t.String()),
        imageUrls: t.Optional(t.Array(t.String())),
        notifyOnComplete: t.Optional(t.Boolean()),
        // Runway-specific options
        duration: t.Optional(t.String()),
        quality: t.Optional(t.String()),
        watermark: t.Optional(t.String()),
        seeds: t.Optional(t.Number()),
        enableTranslation: t.Optional(t.Boolean()),
        mode: t.Optional(t.String()),
      }),
    }
  )
  .get(
    '/',
    async ({ user, query }) => {
      const parsed = listVideosSchema.safeParse(query);
      if (!parsed.success) {
        throw new ValidationError('Validation failed');
      }

      const videos = await listVideos(user.id, parsed.data);

      return {
        success: true,
        data: videos.items,
        meta: videos.meta,
      };
    },
    {
      query: t.Object({
        page: t.Optional(t.String()),
        limit: t.Optional(t.String()),
        status: t.Optional(t.String()),
      }),
    }
  )
  .get('/status/:id', async ({ user, params }) => {
    const status = await getVideoStatus(user.id, params.id);

    return {
      success: true,
      data: status,
    };
  })
  .get('/:id', async ({ user, params }) => {
    const video = await getVideo(user.id, params.id);

    return {
      success: true,
      data: video,
    };
  })
  .post('/:id/cancel', async ({ user, params }) => {
    const result = await cancelVideo(user.id, params.id);

    return {
      success: true,
      data: result,
    };
  })
  .delete('/:id', async ({ user, params }) => {
    await deleteVideo(user.id, params.id);

    return {
      success: true,
      data: { message: 'Video deleted successfully' },
    };
  })
  .get('/:id/download', async ({ user, params }) => {
    const result = await getDownloadUrl(user.id, params.id);

    return {
      success: true,
      data: result,
    };
  })
  .post('/:id/notify', async ({ user, params }) => {
    const result = await subscribeToNotification(user.id, params.id);

    return {
      success: true,
      data: result,
    };
  })
  .post('/:id/thumbnail/regenerate', async ({ user, params }) => {
    // Placeholder for thumbnail regeneration
    return {
      success: true,
      data: { message: 'Thumbnail regeneration queued', videoId: params.id },
    };
  })
  // Check KIE AI task status
  .get('/:id/kie-status', async ({ user, params }) => {
    const result = await checkKieAiTaskStatus(user.id, params.id);

    return {
      success: true,
      data: result,
    };
  })
  // Download and store video from KIE AI
  .post('/:id/store', async ({ user, params }) => {
    const result = await downloadAndStoreVideo(user.id, params.id);

    return {
      success: true,
      data: result,
    };
  })
  // Upload a video file
  .post(
    '/upload',
    async ({ user, body }) => {
      const { file, title, description } = body;
      
      if (!file) {
        throw new ValidationError('No file provided');
      }

      const result = await saveUploadedVideo(user.id, file, { title, description });

      return {
        success: true,
        data: result,
      };
    },
    {
      body: t.Object({
        file: t.File({ 
          maxSize: 500 * 1024 * 1024, // 500MB max
          type: ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-msvideo'],
        }),
        title: t.Optional(t.String()),
        description: t.Optional(t.String()),
      }),
    }
  );
