import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from 'ws';
import * as schema from './schema';

// Node has no global WebSocket for Neon's driver to use.
neonConfig.webSocketConstructor = ws;

const createDb = () => {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }
  // The WebSocket Pool driver (not the HTTP one) supports transactions.
  const pool = new Pool({ connectionString });
  // An idle connection that drops emits `error` on the pool; without a
  // listener Node treats it as an uncaught exception and ends the process.
  // The message is generic on purpose: the error can carry connection details.
  pool.on('error', () => {
    console.error('Idle database connection failed.');
  });
  return drizzle({ client: pool, schema });
};

let db: ReturnType<typeof createDb> | undefined;

/**
 * Returns the shared Drizzle client, creating it on first use. Creating it
 * lazily keeps `next build` and tests from needing a database connection.
 * Server only: never import this from a Client Component.
 */
export const getDb = () => (db ??= createDb());
