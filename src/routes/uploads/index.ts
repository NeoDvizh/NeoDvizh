import { Elysia, t } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { bearer } from '@elysiajs/bearer';
import { env } from '../../shared/config/env';
import { validateUser } from '../../features/auth/service';
import { uploadFile, getSignedDownloadUrl, getPublicUrl } from '../../shared/lib/s3';
import { UnauthorizedError, ValidationError } from '../../shared/lib/errors';
import { createLogger } from '../../shared/lib/logger';
import { randomUUID } from 'crypto';

const logger = createLogger('uploads');

// Allowed image types
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-msvideo'];
const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_VIDEO_SIZE = 100 * 1024 * 1024; // 100MB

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

// Generate storage path for user uploads
const generateUploadPath = (userId: string, filename: string, type: 'image' | 'video'): string => {
  const ext = filename.split('.').pop() || (type === 'video' ? 'mp4' : 'jpg');
  const uniqueId = randomUUID();
  return `uploads/${userId}/${type}s/${uniqueId}.${ext}`;
};

export const uploadRoutes = new Elysia({ prefix: '/uploads' })
  .use(authDecorator)
  // POST /uploads/image - Upload an image
  .post(
    '/image',
    async ({ user, body }) => {
      const file = body.file;
      
      if (!file) {
        throw new ValidationError('No file provided');
      }

      // Check file type
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        throw new ValidationError('Invalid file type. Allowed: JPEG, PNG, WebP, GIF');
      }

      // Check file size
      if (file.size > MAX_IMAGE_SIZE) {
        throw new ValidationError('File too large. Maximum size: 10MB');
      }

      // Read file as buffer
      const buffer = Buffer.from(await file.arrayBuffer());
      
      // Generate unique path
      const key = generateUploadPath(user.id, file.name, 'image');
      
      // Upload to S3/MinIO
      await uploadFile(key, buffer, file.type);
      
      // Get public URL for the uploaded file (bucket is configured as public)
      const url = getPublicUrl(key);
      
      logger.info({ userId: user.id, key, size: file.size }, 'Image uploaded');

      return {
        success: true,
        data: {
          key,
          url,
          filename: file.name,
          size: file.size,
          contentType: file.type,
        },
      };
    },
    {
      body: t.Object({
        file: t.File(),
      }),
    }
  )
  // POST /uploads/video - Upload a video
  .post(
    '/video',
    async ({ user, body }) => {
      const file = body.file;
      
      if (!file) {
        throw new ValidationError('No file provided');
      }

      // Check file type
      if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
        throw new ValidationError('Invalid file type. Allowed: MP4, MOV, WebM, AVI');
      }

      // Check file size
      if (file.size > MAX_VIDEO_SIZE) {
        throw new ValidationError('File too large. Maximum size: 100MB');
      }

      // Read file as buffer
      const buffer = Buffer.from(await file.arrayBuffer());
      
      // Generate unique path
      const key = generateUploadPath(user.id, file.name, 'video');
      
      // Upload to S3/MinIO
      await uploadFile(key, buffer, file.type);
      
      // Get public URL for the uploaded file (bucket is configured as public)
      const url = getPublicUrl(key);
      
      logger.info({ userId: user.id, key, size: file.size }, 'Video uploaded');

      return {
        success: true,
        data: {
          key,
          url,
          filename: file.name,
          size: file.size,
          contentType: file.type,
        },
      };
    },
    {
      body: t.Object({
        file: t.File(),
      }),
    }
  )
  // GET /uploads/:key - Get signed URL for an uploaded file
  .get(
    '/:key',
    async ({ user, params }) => {
      // Verify the file belongs to this user
      if (!params.key.startsWith(`uploads/${user.id}/`)) {
        throw new UnauthorizedError('Access denied');
      }

      const url = await getSignedDownloadUrl(params.key, 3600);

      return {
        success: true,
        data: { url },
      };
    },
    {
      params: t.Object({
        key: t.String(),
      }),
    }
  );
