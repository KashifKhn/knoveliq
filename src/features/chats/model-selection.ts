export function chooseGenerationModel<T extends { id: string; purpose: string }>(
  installed: readonly T[],
  chatModelId?: string | null,
  defaultModelId?: string,
): T | undefined {
  return installed.find((row) => row.id === chatModelId)
    ?? installed.find((row) => row.id === defaultModelId)
    ?? installed.find((row) => row.purpose === 'generation');
}
