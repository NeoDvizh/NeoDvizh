import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '../config/env';
import { dbLogger } from './logger';

// Create postgres connection
const connection = postgres(env.DATABASE_URL, {
  max: 20,
  idle_timeout: 20,
  connect_timeout: 10,
  onnotice: () => {}, // Suppress notices
});

// Create drizzle instance
export const db = drizzle(connection, {
  logger: {
    logQuery: (query, params) => {
      dbLogger.debug({ query, params }, 'Database query');
    },
  },
});

// Health check for database
export const checkDatabaseHealth = async (): Promise<boolean> => {
  try {
    await connection`SELECT 1`;
    return true;
  } catch (error) {
    dbLogger.error({ error }, 'Database health check failed');
    return false;
  }
};

// Graceful shutdown
export const closeDatabaseConnection = async (): Promise<void> => {
  await connection.end();
  dbLogger.info('Database connection closed');
};
