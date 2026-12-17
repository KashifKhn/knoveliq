import { currentVaultEpoch } from './vault-epoch.ts';

export class StaleVaultWriteError extends Error {}

let tail: Promise<void> = Promise.resolve();

export function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
  const epoch = currentVaultEpoch();
  const guarded = () => {
    if (currentVaultEpoch() !== epoch) {
      throw new StaleVaultWriteError('The workspace changed before this write completed.');
    }
    return task();
  };
  const run = tail.then(guarded, guarded);
  tail = run.then(() => undefined, () => undefined);
  return run;
}
