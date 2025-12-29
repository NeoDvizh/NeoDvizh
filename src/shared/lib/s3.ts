import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env';
import { createLogger } from './logger';

const logger = createLogger('s3');

// Check if using ngrok endpoint
const isNgrokEndpoint = env.S3_ENDPOINT.includes('ngrok');

// Create S3 client (works with Cloudflare R2)
export const s3Client = new S3Client({
  endpoint: env.S3_ENDPOINT,
  region: env.S3_REGION,
  credentials: {
    accessKeyId: env.S3_ACCESS_KEY,
    secretAccessKey: env.S3_SECRET_KEY,
  },
  forcePathStyle: true,
  // Add custom headers for ngrok to skip browser warning
  ...(isNgrokEndpoint && {
    customUserAgent: 'MoyAI-S3-Client',
  }),
});

// Add middleware to skip ngrok browser warning
if (isNgrokEndpoint) {
  s3Client.middlewareStack.add(
    (next: any) => async (args: any) => {
      if (args.request?.headers) {
        args.request.headers['ngrok-skip-browser-warning'] = 'true';
        args.request.headers['User-Agent'] = 'MoyAI-S3-Client/1.0';
      }
      return next(args);
    },
    {
      step: 'build',
      name: 'ngrokSkipWarning',
    }
  );
}

// Upload file to S3/R2
export const uploadFile = async (
  key: string,
  body: Buffer | ReadableStream,
  contentType: string
): Promise<string> => {
  try {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
        Body: body,
        ContentType: contentType,
      })
    );
    
    logger.info({ key }, 'File uploaded to S3');
    return key;
  } catch (error) {
    logger.error({ error, key }, 'Failed to upload file to S3');
    throw error;
  }
};

// Get signed download URL
export const getSignedDownloadUrl = async (
  key: string,
  expiresIn: number = 3600 // 1 hour default
): Promise<string> => {
  const command = new GetObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: key,
  });

  let url = await getSignedUrl(s3Client, command, { expiresIn });
  
  // Replace localhost with public URL if configured
  if (env.S3_PUBLIC_URL && (url.includes('127.0.0.1') || url.includes('localhost'))) {
    const publicBase = env.S3_PUBLIC_URL.replace(/\/$/, '');
    url = url.replace(/https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/[^/]+/, publicBase);
  }
  
  return url;
};

// Get signed upload URL
export const getSignedUploadUrl = async (
  key: string,
  contentType: string,
  expiresIn: number = 3600
): Promise<string> => {
  const command = new PutObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: key,
    ContentType: contentType,
  });
  
  return getSignedUrl(s3Client, command, { expiresIn });
};

// Delete file from S3/R2
export const deleteFile = async (key: string): Promise<void> => {
  try {
    await s3Client.send(
      new DeleteObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
      })
    );
    
    logger.info({ key }, 'File deleted from S3');
  } catch (error) {
    logger.error({ error, key }, 'Failed to delete file from S3');
    throw error;
  }
};

// Check if file exists
export const fileExists = async (key: string): Promise<boolean> => {
  try {
    await s3Client.send(
      new HeadObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
      })
    );
    return true;
  } catch {
    return false;
  }
};

// Generate storage path for video
export const generateVideoPath = (userId: string, videoId: string, extension: string = 'mp4'): string => {
  return `videos/${userId}/${videoId}.${extension}`;
};

// Generate storage path for thumbnail
export const generateThumbnailPath = (userId: string, videoId: string): string => {
  return `thumbnails/${userId}/${videoId}.jpg`;
};

// Get public URL for a file (for publicly accessible buckets)
// Uses S3_PUBLIC_URL if set, otherwise falls back to S3_ENDPOINT
export const getPublicUrl = (key: string): string => {
  const baseUrl = env.S3_PUBLIC_URL || `${env.S3_ENDPOINT}/${env.S3_BUCKET}`;
  // Remove trailing slash from baseUrl if present
  const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  return `${cleanBase}/${key}`;
};

// Check if public URLs are externally accessible (not localhost)
export const isPublicUrlAccessible = (): boolean => {
  const publicUrl = env.S3_PUBLIC_URL || env.S3_ENDPOINT;
  return !publicUrl.includes('localhost') && !publicUrl.includes('127.0.0.1');
};

// Generate storage path for image
export const generateImagePath = (userId: string, imageId: string, extension: string = 'png'): string => {
  return `images/${userId}/${imageId}.${extension}`;
};

