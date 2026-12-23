import type { DownloadPauseState } from 'expo-file-system';
import { workspace } from '@/database/workspace';
import { catalogEntry, type CatalogEntry } from './catalog';
import {
  discardPartialDownload,
  downloadModel,
  installedFile,
  modelsDiskBytes,
  type DownloadControl,
  type DownloadPhase,
} from './downloader';
import { reindexEmbeddings } from '@/rag/indexer';
import { notifyModelDownloaded, notifyStorageThreshold } from '@/features/notifications/local';

type Job = {
  phase: DownloadPhase;
  pauseState?: DownloadPauseState;
  control?: DownloadControl;
  cancelRequested: boolean;
  running: boolean;
  active: Promise<void>;
};

export type DownloadSnapshot = {
  phases: Readonly<Record<string, DownloadPhase>>;
  errors: Readonly<Record<string, string>>;
};

const PREFERENCE_KEY = 'modelDownloads';
const jobs = new Map<string, Job>();
const errors = new Map<string, string>();
const listeners = new Set<() => void>();
let snapshot: DownloadSnapshot = { phases: {}, errors: {} };
let activeVaultId: string | null = null;

function emit(): void {
  const phases: Record<string, DownloadPhase> = {};
  for (const [id, job] of jobs) phases[id] = job.phase;
  snapshot = { phases, errors: Object.fromEntries(errors) };
  for (const listener of listeners) listener();
}

export function subscribeDownloads(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getDownloadSnapshot(): DownloadSnapshot {
  return snapshot;
}

function parsePauseState(value: unknown): DownloadPauseState | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.url !== 'string' || typeof candidate.fileUri !== 'string' || typeof candidate.isDirectory !== 'boolean') return undefined;
  if (candidate.resumeData !== undefined && typeof candidate.resumeData !== 'string') return undefined;
  if (candidate.headers !== undefined) {
    if (typeof candidate.headers !== 'object' || candidate.headers === null || Array.isArray(candidate.headers)) return undefined;
    for (const header of Object.values(candidate.headers)) if (typeof header !== 'string') return undefined;
  }
  return value as DownloadPauseState;
}

function pausedPayload(): Record<string, { state: DownloadPauseState; received: number }> {
  const payload: Record<string, { state: DownloadPauseState; received: number }> = {};
  for (const [id, job] of jobs) {
    if (job.phase.status !== 'paused' || !job.pauseState) continue;
    payload[id] = { state: job.pauseState, received: job.phase.received };
  }
  return payload;
}

async function persistPaused(): Promise<void> {
  try {
    await workspace.savePreference(PREFERENCE_KEY, JSON.stringify(pausedPayload()));
  } catch {}
}

export async function restorePausedDownloads(vaultId: string): Promise<void> {
  if (activeVaultId === vaultId) return;
  if ([...jobs.values()].some((job) => job.running)) return;
  activeVaultId = vaultId;
  jobs.clear();
  errors.clear();
  try {
    const preferences = await workspace.preferences();
    const raw = preferences.get(PREFERENCE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        for (const [id, value] of Object.entries(parsed)) {
          const entry = catalogEntry(id);
          if (!entry || typeof value !== 'object' || value === null) continue;
          const record = value as { state?: unknown; received?: unknown };
          const state = parsePauseState(record.state);
          if (!state) continue;
          const received = typeof record.received === 'number' && Number.isFinite(record.received) && record.received >= 0 ? record.received : 0;
          jobs.set(id, {
            phase: { status: 'paused', received },
            pauseState: state,
            cancelRequested: false,
            running: false,
            active: Promise.resolve(),
          });
        }
      }
    }
  } catch {
    // A corrupt preference must not block the model screen.
  }
  emit();
}

async function runDownload(entry: CatalogEntry, job: Job, resumed: DownloadPauseState | undefined, resumedReceived: number): Promise<void> {
  job.pauseState = undefined;
  await persistPaused();
  const beforeBytes = await modelsDiskBytes().catch(() => 0);
  try {
    const outcome = await downloadModel({
      entry,
      resumed,
      resumedReceived,
      isCancelled: () => job.cancelRequested,
      onPhase: (phase) => {
        job.phase = phase;
        emit();
      },
      register: (control) => { job.control = control; },
    });
    if (outcome.status === 'paused') {
      job.phase = { status: 'paused', received: outcome.received };
      job.pauseState = outcome.state;
      job.control = undefined;
      await persistPaused();
      emit();
      return;
    }
    job.phase = { status: 'idle' };
    job.pauseState = undefined;
    job.control = undefined;
    if (!installedFile(entry).exists) {
      errors.set(entry.id, 'The downloaded model could not be verified.');
    } else {
      const afterBytes = await modelsDiskBytes().catch(() => beforeBytes);
      void notifyModelDownloaded(entry.name);
      void notifyStorageThreshold({ beforeBytes, afterBytes });
      if (entry.purpose === 'embedding') void reindexEmbeddings({}).catch(() => undefined);
    }
    await persistPaused();
    emit();
  } catch (error) {
    job.control = undefined;
    job.pauseState = undefined;
    if (job.cancelRequested) {
      job.phase = { status: 'idle' };
      discardPartialDownload(entry);
    } else {
      const message = error instanceof Error ? error.message : 'The download failed.';
      job.phase = { status: 'error', message };
      errors.set(entry.id, message);
    }
    await persistPaused();
    emit();
  } finally {
    job.running = false;
  }
}

export function startDownload(entry: CatalogEntry): Promise<void> {
  const current = jobs.get(entry.id);
  if (current?.running) return current.active;
  const resumed = current?.pauseState;
  const resumedReceived = current?.phase.status === 'paused' ? current.phase.received : 0;
  const job: Job = {
    phase: { status: 'downloading', received: resumedReceived, total: entry.size },
    pauseState: resumed,
    cancelRequested: false,
    running: true,
    active: Promise.resolve(),
  };
  jobs.set(entry.id, job);
  errors.delete(entry.id);
  emit();
  const run = runDownload(entry, job, resumed, resumedReceived);
  job.active = run;
  return run;
}

export async function pauseDownload(entry: CatalogEntry): Promise<void> {
  const job = jobs.get(entry.id);
  if (!job?.control || job.phase.status !== 'downloading') return;
  await job.control.pause().catch(() => undefined);
}

export async function cancelDownload(entry: CatalogEntry): Promise<void> {
  const job = jobs.get(entry.id);
  if (!job) return;
  job.cancelRequested = true;
  errors.delete(entry.id);
  if (job.phase.status === 'paused') {
    discardPartialDownload(entry);
    job.phase = { status: 'idle' };
    job.pauseState = undefined;
    await persistPaused();
  } else {
    job.control?.cancel();
  }
  emit();
}

export async function pauseAllDownloads(): Promise<void> {
  const active = [...jobs.values()].filter((job) => job.running && job.phase.status === 'downloading' && job.control);
  await Promise.all(active.map((job) => job.control?.pause().catch(() => undefined)));
}

export async function cancelAllDownloads(): Promise<void> {
  const running = [...jobs.values()].filter((job) => job.running);
  for (const job of running) {
    job.cancelRequested = true;
    job.control?.cancel();
  }
  await Promise.all(running.map((job) => job.active.catch(() => undefined)));
  for (const id of [...jobs.keys()]) {
    const job = jobs.get(id);
    const entry = catalogEntry(id);
    if (!entry || !job) continue;
    if (job.phase.status === 'paused' || job.phase.status === 'downloading' || job.phase.status === 'verifying') {
      await cancelDownload(entry);
    }
  }
}

export function clearDownloadErrors(): void {
  if (errors.size === 0) return;
  errors.clear();
  emit();
}
