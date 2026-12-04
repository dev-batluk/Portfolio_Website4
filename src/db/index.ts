import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { Pool } from '@neondatabase/serverless';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { drizzle as drizzleNeon } from 'drizzle-orm/neon-serverless';
import { sql } from 'drizzle-orm';
import * as schema from './schema';
import { runSchemaDdl, seedDatabase, type AppDb } from './bootstrap';

interface GlobalDbState {
  db?: AppDb;
  initPromise?: Promise<AppDb>;
  pgliteClient?: PGlite;
  neonPool?: Pool;
  dateLocks: Map<string, Promise<void>>;
}

const globalForDb = globalThis as unknown as { __smolaDbState?: GlobalDbState };

function getState(): GlobalDbState {
  if (!globalForDb.__smolaDbState) {
    globalForDb.__smolaDbState = {
      dateLocks: new Map<string, Promise<void>>(),
    };
  }
  return globalForDb.__smolaDbState;
}

async function createPgliteClient(): Promise<PGlite> {
  if (process.env.VERCEL) {
    try {
      const tmpDir = path.join('/tmp', 'smola-pglite');
      fs.mkdirSync(tmpDir, { recursive: true });
      const client = new PGlite(tmpDir);
      await client.waitReady;
      return client;
    } catch {
      const memClient = new PGlite();
      await memClient.waitReady;
      return memClient;
    }
  }

  const dataDir = path.join(process.cwd(), '.data', 'smola-pglite');
  fs.mkdirSync(dataDir, { recursive: true });
  const client = new PGlite(dataDir);
  await client.waitReady;
  return client;
}

async function createDbInstance(): Promise<AppDb> {
  const state = getState();
  const databaseUrl = process.env.DATABASE_URL?.trim();

  let db: AppDb;
  if (databaseUrl) {
    const pool = new Pool({ connectionString: databaseUrl });
    state.neonPool = pool;
    db = drizzleNeon(pool, { schema }) as unknown as AppDb;
  } else {
    const client = await createPgliteClient();
    state.pgliteClient = client;
    db = drizzlePglite(client, { schema });
  }

  await runSchemaDdl(db);
  await seedDatabase(db, false);
  state.db = db;
  return db;
}

export async function getDb(): Promise<AppDb> {
  const state = getState();
  if (state.db) return state.db;
  if (!state.initPromise) {
    state.initPromise = createDbInstance().catch((err) => {
      state.initPromise = undefined;
      throw err;
    });
  }
  return state.initPromise;
}

export async function withDateLock<T>(
  date: string,
  fn: (tx: AppDb) => Promise<T>
): Promise<T> {
  const state = getState();
  const db = await getDb();

  const previous = state.dateLocks.get(date) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => current);
  state.dateLocks.set(date, chained);

  await previous;
  try {
    return await db.transaction(async (tx) => {
      if (process.env.DATABASE_URL?.trim()) {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${date}))`);
      }
      return await fn(tx as unknown as AppDb);
    });
  } finally {
    release();
    if (state.dateLocks.get(date) === chained) {
      state.dateLocks.delete(date);
    }
  }
}

export { schema };
