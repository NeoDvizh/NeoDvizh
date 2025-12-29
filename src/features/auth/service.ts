import { env } from '../../shared/config/env';
import {
  findUserByEmail,
  findUserById,
  createUser,
  verifyUserEmail,
  createPasswordResetToken,
  resetPassword,
  updateLastLogin,
} from '../../entities/user/repository';
import {
  createRefreshToken,
  findValidRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
  revokeAllUserRefreshTokens,
} from '../../entities/refresh-token/repository';
import { verifyPassword } from '../../shared/lib/utils';
import { UnauthorizedError, ForbiddenError } from '../../shared/lib/errors';
import { sendVerificationEmail, sendPasswordResetEmail } from '../../shared/lib/email';
import { authLogger } from '../../shared/lib/logger';
import type { TokenPair, UserPayload } from '../../shared/types';

// Parse JWT expiry string to seconds
const parseExpiryToSeconds = (expiry: string): number => {
  const match = expiry.match(/^(\d+)([smhd])$/);
  if (!match) return 3600; // Default 1 hour

  const [, num, unit] = match;
  const multipliers: Record<string, number> = {
    s: 1,
    m: 60,
    h: 3600,
    d: 86400,
  };

  return parseInt(num, 10) * (multipliers[unit] || 3600);
};

export interface AuthResult {
  user: UserPayload;
  tokens: TokenPair;
}

// JWT Payload type for signing
type JwtSignPayload = Record<string, string | number | boolean>;

// Generate JWT tokens
export const generateTokenPair = async (
  user: UserPayload,
  jwtSign: (payload: JwtSignPayload) => Promise<string>,
  deviceInfo?: string,
  ipAddress?: string
): Promise<TokenPair> => {
  const accessToken = await jwtSign({
    id: user.id,
    email: user.email,
    role: user.role,
    type: 'access',
  });

  const refreshExpirySeconds = parseExpiryToSeconds(env.JWT_REFRESH_EXPIRES_IN);
  const refreshToken = await createRefreshToken({
    userId: user.id,
    expiresIn: refreshExpirySeconds,
    deviceInfo,
    ipAddress,
  });

  return { accessToken, refreshToken };
};

// Register new user
export const register = async (
  data: { email: string; password: string; name?: string },
  jwtSign: (payload: JwtSignPayload) => Promise<string>,
  deviceInfo?: string,
  ipAddress?: string
): Promise<AuthResult> => {
  authLogger.info({ email: data.email }, 'Registration attempt');

  const user = await createUser(data);

  // Send verification email
  if (user.emailVerificationToken) {
    await sendVerificationEmail(user.email, user.emailVerificationToken);
  }

  const tokens = await generateTokenPair(
    { id: user.id, email: user.email, role: user.role },
    jwtSign,
    deviceInfo,
    ipAddress
  );

  authLogger.info({ userId: user.id, email: user.email }, 'User registered');

  return {
    user: { id: user.id, email: user.email, role: user.role, plan: user.plan || 'free', credits: parseInt(user.credits, 10) || 0 },
    tokens,
  };
};

// Login user
export const login = async (
  data: { email: string; password: string },
  jwtSign: (payload: JwtSignPayload) => Promise<string>,
  deviceInfo?: string,
  ipAddress?: string
): Promise<AuthResult> => {
  authLogger.info({ email: data.email }, 'Login attempt');

  const user = await findUserByEmail(data.email);
  if (!user) {
    authLogger.warn({ email: data.email }, 'Login failed: user not found');
    throw new UnauthorizedError('Invalid email or password');
  }

  if (!user.isActive) {
    authLogger.warn({ userId: user.id }, 'Login failed: account disabled');
    throw new ForbiddenError('Account is disabled');
  }

  const isValid = await verifyPassword(data.password, user.passwordHash);
  if (!isValid) {
    authLogger.warn({ email: data.email }, 'Login failed: invalid password');
    throw new UnauthorizedError('Invalid email or password');
  }

  await updateLastLogin(user.id);

  const tokens = await generateTokenPair(
    { id: user.id, email: user.email, role: user.role },
    jwtSign,
    deviceInfo,
    ipAddress
  );

  authLogger.info({ userId: user.id }, 'User logged in');

  return {
    user: { id: user.id, email: user.email, role: user.role, plan: user.plan || 'free', credits: parseInt(user.credits, 10) || 0 },
    tokens,
  };
};

// Refresh tokens
export const refreshTokens = async (
  refreshToken: string,
  jwtSign: (payload: JwtSignPayload) => Promise<string>,
  deviceInfo?: string,
  ipAddress?: string
): Promise<AuthResult> => {
  const storedToken = await findValidRefreshToken(refreshToken);
  if (!storedToken) {
    throw new UnauthorizedError('Invalid or expired refresh token');
  }

  const user = await findUserById(storedToken.userId);
  if (!user || !user.isActive) {
    await revokeRefreshToken(refreshToken);
    throw new UnauthorizedError('User not found or disabled');
  }

  // Rotate refresh token
  const refreshExpirySeconds = parseExpiryToSeconds(env.JWT_REFRESH_EXPIRES_IN);
  const newRefreshToken = await rotateRefreshToken(refreshToken, {
    userId: user.id,
    expiresIn: refreshExpirySeconds,
    deviceInfo,
    ipAddress,
  });

  const accessToken = await jwtSign({
    id: user.id,
    email: user.email,
    role: user.role,
    type: 'access',
  });

  authLogger.debug({ userId: user.id }, 'Tokens refreshed');

  return {
    user: { id: user.id, email: user.email, role: user.role, plan: user.plan || 'free', credits: parseInt(user.credits, 10) || 0 },
    tokens: { accessToken, refreshToken: newRefreshToken },
  };
};

// Logout (revoke refresh token)
export const logout = async (refreshToken: string): Promise<void> => {
  await revokeRefreshToken(refreshToken);
  authLogger.debug('User logged out');
};

// Logout all sessions
export const logoutAll = async (userId: string): Promise<void> => {
  await revokeAllUserRefreshTokens(userId);
  authLogger.info({ userId }, 'All sessions revoked');
};

// Verify email
export const verifyEmail = async (token: string): Promise<void> => {
  const user = await verifyUserEmail(token);
  authLogger.info({ userId: user.id }, 'Email verified');
};

// Request password reset
export const requestPasswordReset = async (email: string): Promise<void> => {
  const token = await createPasswordResetToken(email);
  
  if (token) {
    await sendPasswordResetEmail(email, token);
    authLogger.info({ email }, 'Password reset requested');
  }
  // Don't reveal if user exists or not
};

// Reset password
export const performPasswordReset = async (
  token: string,
  newPassword: string
): Promise<void> => {
  const user = await resetPassword(token, newPassword);
  await revokeAllUserRefreshTokens(user.id);
  authLogger.info({ userId: user.id }, 'Password reset completed');
};

// Validate user from JWT payload
export const validateUser = async (
  payload: { id: string; email: string; role: string }
): Promise<UserPayload> => {
  const user = await findUserById(payload.id);
  
  if (!user) {
    throw new UnauthorizedError('User not found');
  }
  
  if (!user.isActive) {
    throw new ForbiddenError('Account is disabled');
  }

  return { id: user.id, email: user.email, role: user.role };
};
