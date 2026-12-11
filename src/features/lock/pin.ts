export const MIN_PIN = 4;
export const MAX_PIN = 8;

export function isValidPin(pin: string): boolean {
  return /^\d{4,8}$/.test(pin);
}
