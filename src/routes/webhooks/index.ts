import { Elysia, t } from 'elysia';
import { processKieAiWebhook } from '../../features/webhooks/kie-ai';
import { createLogger } from '../../shared/lib/logger';

const logger = createLogger('webhooks');

export const webhookRoutes = new Elysia({ prefix: '/webhooks' })
  .post(
    '/kie-ai',
    async ({ body, request }) => {
      const rawBody = JSON.stringify(body);
      const signature = request.headers.get('x-webhook-signature') || undefined;

      logger.info({ taskId: (body as any).taskId }, 'Received KIE AI webhook');

      const result = await processKieAiWebhook(body as any, rawBody, signature);

      return {
        success: result.success,
        message: result.message,
      };
    },
    {
      body: t.Object({
        taskId: t.String(),
        status: t.String(),
        result: t.Optional(
          t.Object({
            video_url: t.String(),
            thumbnail_url: t.Optional(t.String()),
            duration: t.Optional(t.Number()),
            width: t.Optional(t.Number()),
            height: t.Optional(t.Number()),
          })
        ),
        error: t.Optional(
          t.Object({
            code: t.String(),
            message: t.String(),
          })
        ),
      }),
    }
  );
