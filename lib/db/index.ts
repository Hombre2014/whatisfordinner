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
  return drizzle({ client: new Pool({ connectionString }), schema });
};

let db: ReturnType<typeof createDb> | undefined;

/**
 * Returns the shared Drizzle client, creating it on first use. Creating it
 * lazily keeps `next build` and tests from needing a database connection.
 * Server only: never import this from a Client Component.
 */
export const getDb = () => (db ??= createDb());
