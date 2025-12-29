import { eq, and, sql, lt, isNull } from 'drizzle-orm';
import { db } from '../../shared/lib/database';
import { refreshTokens, type RefreshToken } from './schema';
import { generateId, generateToken } from '../../shared/lib/utils';

// Create refresh token
export const createRefreshToken = async (data: {
  userId: string;
  expiresIn: number; // seconds
  deviceInfo?: string;
  ipAddress?: string;
}): Promise<string> => {
  const id = generateId();
  const token = generateToken();
  const expiresAt = new Date(Date.now() + data.expiresIn * 1000);

  await db.insert(refreshTokens).values({
    id,
    userId: data.userId,
    token,
    expiresAt,
    deviceInfo: data.deviceInfo,
    ipAddress: data.ipAddress,
  });

  return token;
};

// Find valid refresh token
export const findValidRefreshToken = async (token: string): Promise<RefreshToken | null> => {
  const result = await db
    .select()
    .from(refreshTokens)
    .where(
      and(
        eq(refreshTokens.token, token),
        isNull(refreshTokens.revokedAt),
        sql`${refreshTokens.expiresAt} > NOW()`
      )
    )
    .limit(1);
  
  return result[0] || null;
};

// Revoke refresh token
export const revokeRefreshToken = async (token: string): Promise<void> => {
  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(eq(refreshTokens.token, token));
};

// Revoke all user refresh tokens
export const revokeAllUserRefreshTokens = async (userId: string): Promise<void> => {
  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(refreshTokens.userId, userId),
        isNull(refreshTokens.revokedAt)
      )
    );
};

// Rotate refresh token (revoke old, create new)
export const rotateRefreshToken = async (
  oldToken: string,
  data: {
    userId: string;
    expiresIn: number;
    deviceInfo?: string;
    ipAddress?: string;
  }
): Promise<string> => {
  await revokeRefreshToken(oldToken);
  return createRefreshToken(data);
};

// Clean up expired tokens (can be run periodically)
export const cleanupExpiredTokens = async (): Promise<number> => {
  const result = await db
    .delete(refreshTokens)
    .where(lt(refreshTokens.expiresAt, new Date()));
  
  // Return 0 as drizzle doesn't return count
  return 0;
};

// Get user's active sessions
export const getUserActiveSessions = async (userId: string): Promise<RefreshToken[]> => {
  return db
    .select()
    .from(refreshTokens)
    .where(
      and(
        eq(refreshTokens.userId, userId),
        isNull(refreshTokens.revokedAt),
        sql`${refreshTokens.expiresAt} > NOW()`
      )
    );
};
