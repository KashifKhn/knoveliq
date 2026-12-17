let epoch = 0;

export function currentVaultEpoch(): number {
  return epoch;
}

export function bumpVaultEpoch(): void {
  epoch += 1;
}
