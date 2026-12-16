import { Prisma, PrismaClient } from '@prisma/client';

// One shared connection pool for the whole server.
export const prisma = new PrismaClient();

/**
 * A moment for use inside raw SQL. Prisma stores UTC in columns that have no
 * time zone, so without this PostgreSQL would compare them in its own zone and
 * a report could include the wrong hours.
 */
export const sqlTime = (date) => Prisma.sql`(${date}::timestamptz AT TIME ZONE 'UTC')`;
