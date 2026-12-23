export type FileState = { exists: boolean; size?: number };
export type ArtifactMetadata = { sha256: string; size: number };

export type PausedTransfer = { url: string; fileUri: string };

export function artifactMatches(file: FileState, expectedSize: number): boolean {
  return file.exists && file.size === expectedSize;
}

export function metadataMatches(row: ArtifactMetadata | undefined, expected: ArtifactMetadata): boolean {
  return Boolean(row && row.sha256 === expected.sha256 && row.size === expected.size);
}

export function pauseStateMatches(
  state: PausedTransfer,
  expected: { url: string; fileUri: string; partialSize?: number; received?: number },
): boolean {
  if (state.url !== expected.url || state.fileUri !== expected.fileUri) return false;
  if (expected.partialSize !== undefined && expected.received !== undefined && expected.partialSize !== expected.received) return false;
  return true;
}
