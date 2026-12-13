export type ClassifiedText = { body: string; restricted: boolean };

export function permittedText(value: ClassifiedText | undefined): string | undefined {
  return value && !value.restricted ? value.body : undefined;
}

export function permittedFacts(values: readonly ClassifiedText[]): string[] {
  return values.filter((value) => !value.restricted).map((value) => value.body);
}
