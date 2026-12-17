/**
 * One Prisma client per process, and none at all on a deployment that runs on
 * the fixture. A route that needs rows says so plainly rather than pretending
 * an empty database is the merchant's data.
 *
 * Two things matter on a serverless host and both were wrong. The client lives
 * on globalThis, because a module scoped variable is rebuilt on every cold start
 * and on every hot reload, and each rebuild opens its own connections. And the
 * connection string carries an explicit limit, because the pooler behind it
 * allows fifteen sessions in total: a function that asks for the default opens
 * more than its share and takes the whole site down with it, which is what
 * happened tonight when a script and a page were both reading.
 */
import { PrismaClient } from '@prisma/client';

// The transaction pooler shares a few server connections among many clients, so
// three per function instance is safe there. With one, every Promise.all on a page
// ran its queries one after another, and each query here costs most of a second.
const CONNECTION_LIMIT = 3;

const holder = globalThis as unknown as { __claimkroPrisma?: PrismaClient };

/**
 * The app talks to the transaction pooler, not the session pooler.
 *
 * The session pooler allows fifteen clients in total across the whole project,
 * and a serverless host opens a client per function instance, so a page and a
 * script reading at the same moment take the site down: that is what happened
 * tonight. The transaction pooler on 6543 multiplexes many clients over a few
 * server connections, which is what a function should use. Scripts keep the
 * session pooler, because they run one at a time and want a plain session.
 */
function pooled(url: string): string {
  if (!/:5432\//.test(url)) return url;
  const swapped = url.replace(':5432/', ':6543/');
  const join = swapped.includes('?') ? '&' : '?';
  return `${swapped}${join}pgbouncer=true&connection_limit=${CONNECTION_LIMIT}&pool_timeout=10`;
}

export function database(): PrismaClient | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  holder.__claimkroPrisma ??= new PrismaClient({ datasources: { db: { url: pooled(url) } } });
  return holder.__claimkroPrisma;
}

/**
 * A connection that ran out is not a merchant's problem, so a page that meets
 * one waits and asks again rather than showing an error.
 */
export async function withDatabase<T>(work: (db: PrismaClient) => Promise<T>, attempts = 3): Promise<T | null> {
  const db = database();
  if (!db) return null;
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await work(db);
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      const transient = /max clients|pool|timed out|ECONNRESET|connection/i.test(message);
      if (!transient || attempt === attempts) break;
      await new Promise((r) => setTimeout(r, 250 * attempt));
    }
  }
  throw lastError;
}
