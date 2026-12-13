export type DocumentRow = { id: number; name: string; body: string; original: Uint8Array; hash: string; local_only: number; mime: string; revision: number; created_at: number; updated_at: number };
export type RevisionRow = { id: number; document_id: number; revision: number; body: string; original: Uint8Array; hash: string; mime: string; created_at: number };
export type CollectionRow = { id: number; name: string; local_only: number; created_at: number };
export type MembershipRow = { collection_id: number; document_id: number };
export type ChatRow = { id: number; title: string; mode: string; model_id: string | null; persona_id: number | null; created_at: number; updated_at: number; pinned: number; archived: number };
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

export function isBackup(value: unknown): value is BackupData {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.magic !== 'knoveliq-content-v1') return false;
  const tables = candidate.tables;
  if (typeof tables !== 'object' || tables === null) return false;
  const entries = tables as Record<string, unknown>;
  return BACKUP_KEYS.every((key) => Array.isArray(entries[key]));
}
