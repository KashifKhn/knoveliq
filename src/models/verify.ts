export type FileState = { exists: boolean; size?: number };
export type ArtifactMetadata = { sha256: string; size: number };

export function artifactMatches(file: FileState, expectedSize: number): boolean {
  return file.exists && file.size === expectedSize;
}

export function metadataMatches(row: ArtifactMetadata | undefined, expected: ArtifactMetadata): boolean {
  return Boolean(row && row.sha256 === expected.sha256 && row.size === expected.size);
}
