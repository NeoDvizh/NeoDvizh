import { describe, it, expect } from 'vitest';
import {
  generateId,
  generateShortId,
  generateToken,
  parsePagination,
  formatFileSize,
  formatDuration,
  sanitizeString,
  calculateDuration,
  extractErrorMessage,
} from '../src/shared/lib/utils';

describe('Utils', () => {
  describe('generateId', () => {
    it('should generate a unique ID', () => {
      const id1 = generateId();
      const id2 = generateId();
      
      expect(id1).toBeDefined();
      expect(id1.length).toBe(21);
      expect(id1).not.toBe(id2);
    });

    it('should generate ID with custom length', () => {
      const id = generateId(10);
      expect(id.length).toBe(10);
    });
  });

  describe('generateShortId', () => {
    it('should generate a short ID', () => {
      const id = generateShortId();
      expect(id.length).toBe(12);
    });
  });

  describe('generateToken', () => {
    it('should generate a 32-character token', () => {
      const token = generateToken();
      expect(token.length).toBe(32);
    });
  });

  describe('parsePagination', () => {
    it('should parse valid pagination params', () => {
      const result = parsePagination('2', '50');
      expect(result.page).toBe(2);
      expect(result.limit).toBe(50);
      expect(result.offset).toBe(50);
    });

    it('should use defaults for missing params', () => {
      const result = parsePagination();
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.offset).toBe(0);
    });

    it('should clamp limit to max 100', () => {
      const result = parsePagination('1', '200');
      expect(result.limit).toBe(100);
    });

    it('should ensure page is at least 1', () => {
      const result = parsePagination('-1', '20');
      expect(result.page).toBe(1);
    });
  });

  describe('formatFileSize', () => {
    it('should format bytes correctly', () => {
      expect(formatFileSize(500)).toBe('500.00 B');
      expect(formatFileSize(1024)).toBe('1.00 KB');
      expect(formatFileSize(1024 * 1024)).toBe('1.00 MB');
      expect(formatFileSize(1024 * 1024 * 1024)).toBe('1.00 GB');
    });
  });

  describe('formatDuration', () => {
    it('should format seconds correctly', () => {
      expect(formatDuration(30)).toBe('30s');
      expect(formatDuration(90)).toBe('1m 30s');
      expect(formatDuration(3661)).toBe('1h 1m');
    });
  });

  describe('sanitizeString', () => {
    it('should remove angle brackets', () => {
      expect(sanitizeString('<script>alert("xss")</script>')).toBe('scriptalert("xss")/script');
    });

    it('should trim whitespace', () => {
      expect(sanitizeString('  hello  ')).toBe('hello');
    });

    it('should limit length to 10000 characters', () => {
      const longString = 'a'.repeat(15000);
      expect(sanitizeString(longString).length).toBe(10000);
    });
  });

  describe('calculateDuration', () => {
    it('should calculate duration between dates', () => {
      const start = new Date('2024-01-01T10:00:00Z');
      const end = new Date('2024-01-01T10:01:30Z');
      expect(calculateDuration(start, end)).toBe(90);
    });
  });

  describe('extractErrorMessage', () => {
    it('should extract message from Error', () => {
      expect(extractErrorMessage(new Error('Test error'))).toBe('Test error');
    });

    it('should return string as-is', () => {
      expect(extractErrorMessage('Simple error')).toBe('Simple error');
    });

    it('should return unknown for other types', () => {
      expect(extractErrorMessage(null)).toBe('Unknown error');
      expect(extractErrorMessage(123)).toBe('Unknown error');
    });
  });
});
