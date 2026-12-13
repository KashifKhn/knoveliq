import { bundledExtensions, type SQLiteDatabase } from 'expo-sqlite';

export type VectorEngineStatus = { ready: true } | { ready: false; reason: 'not-bundled' | 'load-failed' };

const PROBE = "SELECT vec_distance_cosine(vec_f32('[1,0,0,0]'), vec_f32('[1,0,0,0]')) AS distance";
const statuses = new WeakMap<SQLiteDatabase, Promise<VectorEngineStatus>>();

async function load(db: SQLiteDatabase): Promise<VectorEngineStatus> {
  const extension = bundledExtensions['sqlite-vec'];
  if (!extension) return { ready: false, reason: 'not-bundled' };
  try {
    await db.loadExtensionAsync(extension.libPath, extension.entryPoint);
    const probe = await db.getFirstAsync<{ distance: number }>(PROBE);
    if (!probe || Math.abs(probe.distance) > 1e-6) return { ready: false, reason: 'load-failed' };
    return { ready: true };
  } catch {
    return { ready: false, reason: 'load-failed' };
  }
}

export function vectorEngineStatus(db: SQLiteDatabase): Promise<VectorEngineStatus> {
  const existing = statuses.get(db);
  if (existing) return existing;
  const pending = load(db).then((status) => {
    if (!status.ready) statuses.delete(db);
    return status;
  });
  statuses.set(db, pending);
  return pending;
}
