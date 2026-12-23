type Turn = { role: 'user' | 'assistant'; content: string };

const EXPLICIT_FOLLOW_UP = /^(and|also|what about|how about)\b/i;
const FRAGMENT_FOLLOW_UP = /^(why|when|where|who|which|what|how|does|do|is|are|can|could|would|should)\b(?:\s+\S+){0,2}\s*\??$/i;
const PRONOUN = /\b(it|its|this|that|these|those|they|them|their|he|she|him|her|one|ones|previous|same|above)\b/i;

export function resolveQuery(question: string, history: readonly Turn[]): string {
  const trimmed = question.trim();
  if (!trimmed) return trimmed;
  const words = trimmed.split(/\s+/).length;
  if (words > 10) return trimmed;
  const followUp = PRONOUN.test(trimmed) || EXPLICIT_FOLLOW_UP.test(trimmed) || FRAGMENT_FOLLOW_UP.test(trimmed);
  if (!followUp) return trimmed;
  const lastUser = [...history].reverse().find((turn) => turn.role === 'user');
  if (!lastUser || !lastUser.content.trim()) return trimmed;
  const prior = lastUser.content.trim();
  const budget = 240 - trimmed.length - 1;
  if (budget <= 0) return trimmed;
  const context = prior.length > budget ? prior.slice(prior.length - budget).trimStart() : prior;
  return `${context} ${trimmed}`.trim();
}
