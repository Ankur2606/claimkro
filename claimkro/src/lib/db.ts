/**
 * One Prisma client per process, and none at all on a deployment that runs on
 * the fixture. A route that needs rows says so plainly rather than pretending
 * an empty database is the merchant's data.
 */
import { PrismaClient } from '@prisma/client';

let client: PrismaClient | null = null;

export function database(): PrismaClient | null {
  if (!process.env.DATABASE_URL) return null;
  client ??= new PrismaClient();
  return client;
}
