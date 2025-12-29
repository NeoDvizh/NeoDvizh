import { Elysia, t } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { bearer } from '@elysiajs/bearer';
import { env } from '../../shared/config/env';
import { validateUser } from '../../features/auth/service';
import {
  generateTextToImage,
  generateImageToImage,
  upscaleImage,
  removeImageBackground,
  getImageStatusService,
  getImage,
  listImages,
  cancelImage,
  deleteImage,
  getImageDownloadUrls,
  textToImageSchema,
  imageToImageSchema,
  upscaleSchema,
  removeBackgroundSchema,
  listImagesSchema,
} from '../../features/image/service';
import { UnauthorizedError, ValidationError } from '../../shared/lib/errors';

import { createLogger } from '../../shared/lib/logger';
import { findImageTaskByKieTaskId, updateImageTask } from '../../entities/image-task/repository';
const authDecorator = (app: Elysia) =>
  app
    .use(bearer())
    .use(jwt({ name: 'jwt', secret: env.JWT_ACCESS_SECRET }))
    .derive(async ({ bearer, jwt }) => {
      if (!bearer) throw new UnauthorizedError('Missing authorization token');
      const payload = await jwt.verify(bearer);
      if (!payload || typeof payload !== 'object') throw new UnauthorizedError('Invalid token');
      const user = await validateUser({ id: (payload as any).id, email: (payload as any).email || "", role: (payload as any).role || "user" });
      return { user };
    });

export const imageRoutes = new Elysia({ prefix: '/images' })
  .use(authDecorator)

  .post('/text-to-image', async ({ user, body }) => {
    console.log("Received body:", JSON.stringify(body));
    const parsed = textToImageSchema.safeParse(body);
    if (!parsed.success) throw new ValidationError('Validation failed', { errors: parsed.error.flatten().fieldErrors });
    const result = await generateTextToImage(user.id, parsed.data);
    return { success: true, data: result };
  }, {
    body: t.Object({
      prompt: t.String(),
      model: t.Optional(t.String()),
      aspectRatio: t.Optional(t.String()),
      resolution: t.Optional(t.String()),
      numImages: t.Optional(t.Number()),
      negativePrompt: t.Optional(t.String()),
      seed: t.Optional(t.Number()),
      guidanceScale: t.Optional(t.Number()),
      quality: t.Optional(t.String()),
      maxImages: t.Optional(t.Number()),
      outputFormat: t.Optional(t.String()),
      imageSize: t.Optional(t.String()),
      numInferenceSteps: t.Optional(t.Number()),
      acceleration: t.Optional(t.String()),
      enableTranslation: t.Optional(t.Boolean()),
      promptUpsampling: t.Optional(t.Boolean()),
      safetyTolerance: t.Optional(t.Number()),
    }),
  })

  .post('/image-to-image', async ({ user, body }) => {
    const parsed = imageToImageSchema.safeParse(body);
    if (!parsed.success) throw new ValidationError('Validation failed', { errors: parsed.error.flatten().fieldErrors });
    const result = await generateImageToImage(user.id, parsed.data);
    return { success: true, data: result };
  }, {
    body: t.Object({
      prompt: t.String(),
      imageUrls: t.Array(t.String()),
      model: t.Optional(t.String()),
      aspectRatio: t.Optional(t.String()),
      resolution: t.Optional(t.String()),
      numImages: t.Optional(t.Number()),
      seed: t.Optional(t.Number()),
      negativePrompt: t.Optional(t.String()),
      guidanceScale: t.Optional(t.Number()),
      quality: t.Optional(t.String()),
      maxImages: t.Optional(t.Number()),
      outputFormat: t.Optional(t.String()),
      imageSize: t.Optional(t.String()),
      strength: t.Optional(t.Number()),
      numInferenceSteps: t.Optional(t.Number()),
      acceleration: t.Optional(t.String()),
      enableTranslation: t.Optional(t.Boolean()),
      promptUpsampling: t.Optional(t.Boolean()),
      safetyTolerance: t.Optional(t.Number()),
    }),
  })

  .post('/upscale', async ({ user, body }) => {
    const parsed = upscaleSchema.safeParse(body);
    if (!parsed.success) throw new ValidationError('Validation failed', { errors: parsed.error.flatten().fieldErrors });
    const result = await upscaleImage(user.id, parsed.data);
    return { success: true, data: result };
  }, {
    body: t.Object({
      imageUrl: t.String(),
      model: t.Optional(t.String()),
      upscaleFactor: t.Optional(t.String()),
    }),
  })

  .post('/remove-background', async ({ user, body }) => {
    const parsed = removeBackgroundSchema.safeParse(body);
    if (!parsed.success) throw new ValidationError('Validation failed', { errors: parsed.error.flatten().fieldErrors });
    const result = await removeImageBackground(user.id, parsed.data);
    return { success: true, data: result };
  }, {
    body: t.Object({ imageUrl: t.String() }),
  })

  .get('/', async ({ user, query }) => {
    const parsed = listImagesSchema.safeParse(query);
    if (!parsed.success) throw new ValidationError('Validation failed');
    const images = await listImages(user.id, parsed.data);
    return { success: true, data: images.items, meta: images.meta };
  }, {
    query: t.Object({
      page: t.Optional(t.String()),
      limit: t.Optional(t.String()),
      status: t.Optional(t.String()),
      operation: t.Optional(t.String()),
    }),
  })

  .get('/status/:id', async ({ user, params }) => {
    const status = await getImageStatusService(user.id, params.id);
    return { success: true, data: status };
  })

  .get('/:id', async ({ user, params }) => {
    const image = await getImage(user.id, params.id);
    return { success: true, data: image };
  })

  .post('/:id/cancel', async ({ user, params }) => {
    const result = await cancelImage(user.id, params.id);
    return { success: true, data: result };
  })

  .delete('/:id', async ({ user, params }) => {
    await deleteImage(user.id, params.id);
    return { success: true, data: { message: 'Image deleted successfully' } };
  })

  .get('/:id/download', async ({ user, params }) => {
    const result = await getImageDownloadUrls(user.id, params.id);
    return { success: true, data: result };
  });



const webhookLogger = createLogger('image-webhook');

export const imageWebhookRoutes = new Elysia({ prefix: '/webhooks/images' })
  .post('/kie-callback', async ({ body }) => {
    try {
      const data = body as any;
      webhookLogger.info({ taskId: data.taskId, state: data.state }, 'Received KIE webhook');
      
      if (!data.taskId) return { success: false, error: 'Missing taskId' };
      
      const task = await findImageTaskByKieTaskId(data.taskId);
      if (!task) {
        webhookLogger.warn({ taskId: data.taskId }, 'Task not found');
        return { success: false, error: 'Task not found' };
      }

      if (data.state === 'success') {
        let imageUrls: string[] = [];
        if (data.resultJson) {
          try { imageUrls = JSON.parse(data.resultJson).resultUrls || []; } catch {}
        }
        await updateImageTask(task.id, { status: 'completed', resultImageUrls: imageUrls, completedAt: new Date() });
        webhookLogger.info({ taskId: task.id }, 'Task completed');
      } else if (data.state === 'fail') {
        await updateImageTask(task.id, { status: 'failed', errorMessage: data.failMsg || 'Failed', errorCode: data.failCode });
      }
      return { success: true };
    } catch (error: any) {
      webhookLogger.error({ error: error.message }, 'Webhook error');
      return { success: false, error: error.message };
    }
  });
