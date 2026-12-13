type Turn = { role: 'user' | 'assistant'; content: string };

const FOLLOW_UP = /^(and|also|what about|how about|why|when|where|who|which|does|do|is|are|can|could|would|should)\b/i;
const PRONOUN = /\b(it|its|this|that|these|those|they|them|their|he|she|him|her|one|ones|previous|same|above)\b/i;

export function resolveQuery(question: string, history: readonly Turn[]): string {
  const trimmed = question.trim();
  if (!trimmed) return trimmed;
  const words = trimmed.split(/\s+/).length;
  if (words > 10) return trimmed;
  if (!FOLLOW_UP.test(trimmed) && !PRONOUN.test(trimmed)) return trimmed;
  const lastUser = [...history].reverse().find((turn) => turn.role === 'user');
  if (!lastUser || !lastUser.content.trim()) return trimmed;
  return `${lastUser.content.trim()} ${trimmed}`;
}
