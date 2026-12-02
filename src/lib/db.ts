import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * Prisma's default pool is (CPUs × 2 + 1) connections per process. `next build`
 * prerenders pages in several worker processes at once, so on a many-core build
 * server that multiplies into hundreds of connections and a direct Postgres
 * (e.g. Supabase on :5432) refuses them with "too many clients already".
 * Cap the pool unless the URL already sets connection_limit explicitly.
 */
function databaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (!url.searchParams.has('connection_limit')) {
      const building = process.env.NEXT_PHASE === 'phase-production-build';
      url.searchParams.set('connection_limit', building ? '1' : '5');
    }
    return url.toString();
  } catch {
    return raw;
  }
}

const url = databaseUrl();

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(url ? { datasources: { db: { url } } } : {}),
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
