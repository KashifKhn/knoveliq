export type DocumentRow = { id: number; name: string; body: string; original: Uint8Array; hash: string; local_only: number; mime: string; revision: number; created_at: number; updated_at: number };
export type RevisionRow = { id: number; document_id: number; revision: number; body: string; original: Uint8Array; hash: string; mime: string; created_at: number };
export type CollectionRow = { id: number; name: string; local_only: number; created_at: number };
export type MembershipRow = { collection_id: number; document_id: number };
export type ChatRow = { id: number; title: string; mode: string; model_id: string | null; persona_id: number | null; created_at: number; updated_at: number; pinned: number; archived: number; source_chat_id?: number | null; source_message_id?: number | null };
export type ScopeRow = { chat_id: number; document_id: number | null; collection_id: number | null };
export type MessageRow = { id: number; chat_id: number; role: string; content: string; state: string; model: string | null; destination: string | null; restricted: number; evidence: string; retrieved: string; created_at: number };
export type BookmarkRow = { id: number; document_id: number; locator: number; excerpt: string; created_at: number };
export type HighlightRow = { id: number; document_id: number; start: number; finish: number; excerpt: string; created_at: number };
export type PromptRow = { id: number; title: string; body: string; created_at: number };
export type NoteRow = { id: number; title: string; body: string; document_id: number | null; restricted: number; created_at: number; updated_at: number };
export type FlashcardRow = { id: number; deck: string; front: string; back: string; created_at: number };
export type QuizRow = { id: number; deck: string; question: string; answer: string; created_at: number };
export type PersonaRow = { id: number; name: string; body: string; restricted: number; created_at: number };
export type MemoryRow = { id: number; body: string; restricted: number; created_at: number };

export type BackupData = {
  magic: 'knoveliq-content-v1';
  createdAt: string;
  tables: {
    documents: (Omit<DocumentRow, 'original'> & { original: string })[];
    documentRevisions: (Omit<RevisionRow, 'original'> & { original: string })[];
    collections: CollectionRow[];
    memberships: MembershipRow[];
    chats: ChatRow[];
    chatScopes: ScopeRow[];
    messages: MessageRow[];
    bookmarks: BookmarkRow[];
    highlights: HighlightRow[];
    prompts: PromptRow[];
    notes: NoteRow[];
    flashcards: FlashcardRow[];
    quizItems: QuizRow[];
    personas: PersonaRow[];
    memories: MemoryRow[];
  };
};

export const BACKUP_KEYS = ['documents', 'documentRevisions', 'collections', 'memberships', 'chats', 'chatScopes', 'messages', 'bookmarks', 'highlights', 'prompts', 'notes', 'flashcards', 'quizItems', 'personas', 'memories'];

type Field = 'number' | 'string' | 'numberOrNull' | 'stringOrNull' | 'optionalNumber';
type Spec = Record<string, Field>;

const SPECS: Record<(typeof BACKUP_KEYS)[number], Spec> = {
  documents: { id: 'number', name: 'string', body: 'string', original: 'string', hash: 'string', local_only: 'number', mime: 'string', revision: 'number', created_at: 'number', updated_at: 'number' },
  documentRevisions: { id: 'number', document_id: 'number', revision: 'number', body: 'string', original: 'string', hash: 'string', mime: 'string', created_at: 'number' },
  collections: { id: 'number', name: 'string', local_only: 'number', created_at: 'number' },
  memberships: { collection_id: 'number', document_id: 'number' },
  chats: { id: 'number', title: 'string', mode: 'string', model_id: 'stringOrNull', persona_id: 'numberOrNull', created_at: 'number', updated_at: 'number', pinned: 'number', archived: 'number', source_chat_id: 'optionalNumber', source_message_id: 'optionalNumber' },
  chatScopes: { chat_id: 'number', document_id: 'numberOrNull', collection_id: 'numberOrNull' },
  messages: { id: 'number', chat_id: 'number', role: 'string', content: 'string', state: 'string', model: 'stringOrNull', destination: 'stringOrNull', restricted: 'number', evidence: 'string', retrieved: 'string', created_at: 'number' },
  bookmarks: { id: 'number', document_id: 'number', locator: 'number', excerpt: 'string', created_at: 'number' },
  highlights: { id: 'number', document_id: 'number', start: 'number', finish: 'number', excerpt: 'string', created_at: 'number' },
  prompts: { id: 'number', title: 'string', body: 'string', created_at: 'number' },
  notes: { id: 'number', title: 'string', body: 'string', document_id: 'numberOrNull', restricted: 'number', created_at: 'number', updated_at: 'number' },
  flashcards: { id: 'number', deck: 'string', front: 'string', back: 'string', created_at: 'number' },
  quizItems: { id: 'number', deck: 'string', question: 'string', answer: 'string', created_at: 'number' },
  personas: { id: 'number', name: 'string', body: 'string', restricted: 'number', created_at: 'number' },
  memories: { id: 'number', body: 'string', restricted: 'number', created_at: 'number' },
};

const MAX_ROWS = 200_000;
const MAX_CHARS = 200_000_000;

function matches(value: unknown, field: Field): boolean {
  if (field === 'number') return typeof value === 'number';
  if (field === 'string') return typeof value === 'string';
  if (field === 'numberOrNull') return value === null || typeof value === 'number';
  if (field === 'stringOrNull') return value === null || typeof value === 'string';
  return value === undefined || value === null || typeof value === 'number';
}

function isRow(value: unknown, spec: Spec): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const row = value as Record<string, unknown>;
  return Object.entries(spec).every(([key, field]) => matches(row[key], field));
}

function totalChars(value: unknown): number {
  if (typeof value === 'string') return value.length;
  if (typeof value === 'number') return 0;
  if (Array.isArray(value)) return value.reduce((sum, item) => sum + totalChars(item), 0);
  if (typeof value === 'object' && value !== null) return Object.values(value).reduce((sum, item) => sum + totalChars(item), 0);
  return 0;
}

export function isBackup(value: unknown): value is BackupData {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.magic !== 'knoveliq-content-v1') return false;
  const tables = candidate.tables;
  if (typeof tables !== 'object' || tables === null) return false;
  const entries = tables as Record<string, unknown>;
  let rows = 0;
  for (const key of BACKUP_KEYS) {
    const spec = SPECS[key];
    const table = entries[key];
    if (!spec || !Array.isArray(table)) return false;
    rows += table.length;
    if (rows > MAX_ROWS) return false;
    if (!table.every((row) => isRow(row, spec))) return false;
  }
  return totalChars(candidate) <= MAX_CHARS;
}
