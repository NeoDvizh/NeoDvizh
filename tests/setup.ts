// Test setup file
import { beforeAll, afterAll, vi } from 'vitest';

// Mock environment variables
process.env.NODE_ENV = 'test';
process.env.PORT = '3001';
process.env.HOST = '127.0.0.1';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-min-32-characters-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-min-32-characters-long';
process.env.KIE_AI_API_KEY = 'test-kie-api-key';
process.env.RESEND_API_KEY = 'test-resend-api-key';
process.env.S3_ENDPOINT = 'https://test.s3.com';
process.env.S3_BUCKET = 'test-bucket';
process.env.S3_ACCESS_KEY = 'test-access-key';
process.env.S3_SECRET_KEY = 'test-secret-key';
process.env.API_BASE_URL = 'http://localhost:3001';

// Mock fetch for external API calls
vi.stubGlobal('fetch', vi.fn());

beforeAll(async () => {
  // Setup before all tests
  console.log('Test suite starting...');
});

afterAll(async () => {
  // Cleanup after all tests
  console.log('Test suite finished.');
});
