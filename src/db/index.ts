import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const nextPool = new Pool({
      host: process.env['SQL_HOST'],
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      max: 10,
      idleTimeoutMillis: 15000,
      connectionTimeoutMillis: 15000,
    });

    nextPool.on('error', (err) => {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('Connection terminated') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ENOENT')
      ) {
        if (global._postgresPool === nextPool) {
          global._postgresPool = undefined;
          void nextPool.end().catch(() => {});
        }
        return;
      }
      console.error('Unexpected error on idle SQL pool client:', msg);
    });

    global._postgresPool = nextPool;
  }
  return global._postgresPool;
};

export async function resetPool(): Promise<void> {
  const stale = global._postgresPool;
  global._postgresPool = undefined;
  if (stale) {
    try {
      await stale.end();
    } catch {
      // ignore close errors on stale socket
    }
  }
}

export const getDb = () => drizzle(createPool(), { schema });
export const db = getDb();

