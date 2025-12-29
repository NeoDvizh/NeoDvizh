import { eq, and, sql, desc } from 'drizzle-orm';
import { db } from '../../shared/lib/database';
import { users, type User, type NewUser } from './schema';
import { generateId, hashPassword, generateToken } from '../../shared/lib/utils';
import { TOKEN_EXPIRY } from '../../shared/config/constants';
import { NotFoundError, ConflictError } from '../../shared/lib/errors';
import { env } from '../../shared/config/env';
import { logger } from '../../shared/lib/logger';

// Find user by ID
export const findUserById = async (id: string): Promise<User | null> => {
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result[0] || null;
};

// Find user by email
export const findUserByEmail = async (email: string): Promise<User | null> => {
  const result = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
  return result[0] || null;
};

// Find user by verification token
export const findUserByVerificationToken = async (token: string): Promise<User | null> => {
  const result = await db
    .select()
    .from(users)
    .where(
      and(
        eq(users.emailVerificationToken, token),
        sql`${users.emailVerificationExpires} > NOW()`
      )
    )
    .limit(1);
  return result[0] || null;
};

// Find user by password reset token
export const findUserByPasswordResetToken = async (token: string): Promise<User | null> => {
  const result = await db
    .select()
    .from(users)
    .where(
      and(
        eq(users.passwordResetToken, token),
        sql`${users.passwordResetExpires} > NOW()`
      )
    )
    .limit(1);
  return result[0] || null;
};

// Create new user
export const createUser = async (data: {
  email: string;
  password: string;
  name?: string;
}): Promise<User> => {
  const existing = await findUserByEmail(data.email);
  if (existing) {
    throw new ConflictError('User with this email already exists');
  }

  const id = generateId();
  const passwordHash = await hashPassword(data.password);
  const verificationToken = generateToken();
  const verificationExpires = new Date(Date.now() + TOKEN_EXPIRY.EMAIL_VERIFICATION * 1000);

  const [user] = await db
    .insert(users)
    .values({
      id,
      email: data.email.toLowerCase(),
      passwordHash,
      name: data.name,
      emailVerificationToken: verificationToken,
      emailVerificationExpires: verificationExpires,
    })
    .returning();

  return user;
};

// Verify user email
export const verifyUserEmail = async (token: string): Promise<User> => {
  const user = await findUserByVerificationToken(token);
  if (!user) {
    throw new NotFoundError('Invalid or expired verification token');
  }

  const [updated] = await db
    .update(users)
    .set({
      emailVerified: true,
      emailVerificationToken: null,
      emailVerificationExpires: null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id))
    .returning();

  return updated;
};

// Create password reset token
export const createPasswordResetToken = async (email: string): Promise<string | null> => {
  const user = await findUserByEmail(email);
  if (!user) {
    return null;
  }

  const token = generateToken();
  const expires = new Date(Date.now() + TOKEN_EXPIRY.PASSWORD_RESET * 1000);

  await db
    .update(users)
    .set({
      passwordResetToken: token,
      passwordResetExpires: expires,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id));

  return token;
};

// Reset password
export const resetPassword = async (token: string, newPassword: string): Promise<User> => {
  const user = await findUserByPasswordResetToken(token);
  if (!user) {
    throw new NotFoundError('Invalid or expired reset token');
  }

  const passwordHash = await hashPassword(newPassword);

  const [updated] = await db
    .update(users)
    .set({
      passwordHash,
      passwordResetToken: null,
      passwordResetExpires: null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id))
    .returning();

  return updated;
};

// Update user
export const updateUser = async (
  id: string,
  data: Partial<Pick<User, 'name' | 'avatarUrl' | 'timezone' | 'emailNotifications'>>
): Promise<User> => {
  const [updated] = await db
    .update(users)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(users.id, id))
    .returning();

  if (!updated) {
    throw new NotFoundError('User');
  }

  return updated;
};

// Update last login
export const updateLastLogin = async (id: string): Promise<void> => {
  await db
    .update(users)
    .set({
      lastLoginAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(users.id, id));
};

// Deduct credits
export const deductCredits = async (id: string, amount: number = 1): Promise<boolean> => {
  const user = await findUserById(id);
  if (!user) {
    throw new NotFoundError('User');
  }

  const currentCredits = parseInt(user.credits, 10);
  if (currentCredits < amount) {
    return false;
  }

  await db
    .update(users)
    .set({
      credits: String(currentCredits - amount),
      updatedAt: new Date(),
    })
    .where(eq(users.id, id));

  return true;
};

// Add credits
export const addCredits = async (id: string, amount: number): Promise<void> => {
  const user = await findUserById(id);
  if (!user) {
    throw new NotFoundError('User');
  }

  const currentCredits = parseInt(user.credits, 10);
  
  await db
    .update(users)
    .set({
      credits: String(currentCredits + amount),
      updatedAt: new Date(),
    })
    .where(eq(users.id, id));
};

// Disable user (admin)
export const disableUser = async (id: string, reason?: string): Promise<User> => {
  const [updated] = await db
    .update(users)
    .set({
      isActive: false,
      disabledAt: new Date(),
      disabledReason: reason,
      updatedAt: new Date(),
    })
    .where(eq(users.id, id))
    .returning();

  if (!updated) {
    throw new NotFoundError('User');
  }

  return updated;
};

// Enable user (admin)
export const enableUser = async (id: string): Promise<User> => {
  const [updated] = await db
    .update(users)
    .set({
      isActive: true,
      disabledAt: null,
      disabledReason: null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, id))
    .returning();

  if (!updated) {
    throw new NotFoundError('User');
  }

  return updated;
};

// Delete user
export const deleteUser = async (id: string): Promise<void> => {
  const result = await db.delete(users).where(eq(users.id, id));
  // Drizzle doesn't return count, so we just proceed
};

// Get all users (admin) with pagination
export const getAllUsers = async (params: {
  page: number;
  limit: number;
  search?: string;
}) => {
  const { page, limit, search } = params;
  const offset = (page - 1) * limit;

  let query = db.select().from(users);
  
  if (search) {
    query = query.where(
      sql`${users.email} ILIKE ${'%' + search + '%'} OR ${users.name} ILIKE ${'%' + search + '%'}`
    ) as typeof query;
  }

  const items = await query.orderBy(desc(users.createdAt)).limit(limit).offset(offset);

  const countResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(users);
  const total = countResult[0]?.count || 0;

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

// Seed admin user on startup
export const seedAdminUser = async (): Promise<void> => {
  const adminEmail = env.ADMIN_EMAIL;
  const adminPassword = env.ADMIN_PASSWORD;

  const existing = await findUserByEmail(adminEmail);
  if (existing) {
    // Update to admin role if not already
    if (existing.role !== 'admin' && existing.role !== 'superadmin') {
      await db
        .update(users)
        .set({ role: 'admin', updatedAt: new Date() })
        .where(eq(users.id, existing.id));
      logger.info({ email: adminEmail }, 'Existing user promoted to admin');
    } else {
      logger.debug({ email: adminEmail }, 'Admin user already exists');
    }
    return;
  }

  const id = generateId();
  const passwordHash = await hashPassword(adminPassword);

  await db.insert(users).values({
    id,
    email: adminEmail.toLowerCase(),
    passwordHash,
    name: 'System Admin',
    role: 'admin',
    plan: 'enterprise',
    emailVerified: true,
    credits: '999999',
  });

  logger.info({ email: adminEmail }, 'Admin user created');
};

// --- Tariff functions ---
import { tariffs, type Tariff } from './schema';

export const getAllTariffs = async (): Promise<Tariff[]> => {
  return db.select().from(tariffs).where(eq(tariffs.isActive, true));
};

export const findTariffById = async (id: string): Promise<Tariff | null> => {
  const [tariff] = await db.select().from(tariffs).where(eq(tariffs.id, id));
  return tariff || null;
};

export const findTariffBySlug = async (slug: string): Promise<Tariff | null> => {
  const [tariff] = await db.select().from(tariffs).where(eq(tariffs.slug, slug));
  return tariff || null;
};

export const updateUserTariff = async (userId: string, tariffId: string, subscriptionId: string, expiresAt: Date): Promise<void> => {
  await db.update(users).set({
    tariffId, subscriptionId,
    subscriptionId,
    tariffExpiresAt: expiresAt,
    updatedAt: new Date(),
  }).where(eq(users.id, userId));
};
