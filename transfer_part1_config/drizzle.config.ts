import type { Config } from 'drizzle-kit';

export default {
  schema: [
    './src/entities/**/schema.ts',           // существующие схемы
    './src/entities/providers/schema.ts',    // новая схема поставщиков
  ],
  out: './drizzle/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  verbose: true,
  strict: true,
} satisfies Config;
