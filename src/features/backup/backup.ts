import { database } from '@/database/open';
import { prepareKeywordIndex } from '@/rag/indexer';
import { fromBase64, toBase64 } from './crypto';

type DocumentRow = { id: number; name: string; body: string; original: Uint8Array; hash: string; local_only: number; mime: string };
type CollectionRow = { id: number; name: string; local_only: number; created_at: number };
type MembershipRow = { collection_id: number; document_id: number };
type ChatRow = { id: number; title: string; mode: string; model_id: string | null; created_at: number; updated_at: number; pinned: number; archived: number };
type ScopeRow = { chat_id: number; document_id: number | null; collection_id: number | null };
type MessageRow = { id: number; chat_id: number; role: string; content: string; state: string; model: string | null; destination: string | null; restricted: number; evidence: string; created_at: number };
type BookmarkRow = { id: number; document_id: number; locator: number; excerpt: string; created_at: number };
type HighlightRow = { id: number; document_id: number; start: number; finish: number; excerpt: string; created_at: number };
type PromptRow = { id: number; title: string; body: string; created_at: number };
type NoteRow = { id: number; title: string; body: string; document_id: number | null; created_at: number; updated_at: number };
type FlashcardRow = { id: number; deck: string; front: string; back: string; created_at: number };
type QuizRow = { id: number; deck: string; question: string; answer: string; created_at: number };

export type BackupData = {
  magic: 'knoveliq-content-v1';
  createdAt: string;
  tables: {
    documents: (Omit<DocumentRow, 'original'> & { original: string })[];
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
  };
};

export type RestoreSummary = { documents: number; chats: number; messages: number; notes: number; prompts: number; cards: number; quiz: number };

const DOCUMENT_COLUMNS = 'id, name, body, original, hash, local_only, mime';
const DELETE_ORDER = ['messages', 'chat_scopes', 'chats', 'bookmarks', 'highlights', 'embeddings', 'chunks', 'memberships', 'collections', 'documents', 'prompts', 'notes', 'flashcards', 'quiz_items'];

export async function collectBackup(): Promise<BackupData> {
  const db = await database();
  const [documents, collections, memberships, chats, scopes, messages, bookmarks, highlights, prompts, notes, flashcards, quiz] = await Promise.all([
    db.getAllAsync<DocumentRow>(`SELECT ${DOCUMENT_COLUMNS} FROM documents`),
    db.getAllAsync<CollectionRow>('SELECT id, name, local_only, created_at FROM collections'),
    db.getAllAsync<MembershipRow>('SELECT collection_id, document_id FROM memberships'),
    db.getAllAsync<ChatRow>('SELECT id, title, mode, model_id, created_at, updated_at, pinned, archived FROM chats'),
    db.getAllAsync<ScopeRow>('SELECT chat_id, document_id, collection_id FROM chat_scopes'),
    db.getAllAsync<MessageRow>('SELECT id, chat_id, role, content, state, model, destination, restricted, evidence, created_at FROM messages'),
    db.getAllAsync<BookmarkRow>('SELECT id, document_id, locator, excerpt, created_at FROM bookmarks'),
    db.getAllAsync<HighlightRow>('SELECT id, document_id, start, finish, excerpt, created_at FROM highlights'),
    db.getAllAsync<PromptRow>('SELECT id, title, body, created_at FROM prompts'),
    db.getAllAsync<NoteRow>('SELECT id, title, body, document_id, created_at, updated_at FROM notes'),
    db.getAllAsync<FlashcardRow>('SELECT id, deck, front, back, created_at FROM flashcards'),
    db.getAllAsync<QuizRow>('SELECT id, deck, question, answer, created_at FROM quiz_items'),
  ]);

  return {
    magic: 'knoveliq-content-v1',
    createdAt: new Date().toISOString(),
    tables: {
      documents: documents.map((document) => ({ ...document, original: toBase64(new Uint8Array(document.original)) })),
      collections,
      memberships,
      chats,
      chatScopes: scopes,
      messages,
      bookmarks,
      highlights,
      prompts,
      notes,
      flashcards,
      quizItems: quiz,
    },
  };
}

export async function restoreBackup(data: BackupData): Promise<RestoreSummary> {
  if (!isBackup(data)) throw new Error('This backup is not valid or comes from an unsupported version.');
  const db = await database();
  const tables = data.tables;

  await db.withTransactionAsync(async () => {
    for (const table of DELETE_ORDER) await db.runAsync(`DELETE FROM ${table}`);

    const restoredAt = Date.now();
    for (const document of tables.documents) {
      await db.runAsync(
        'INSERT INTO documents (id, name, body, original, hash, local_only, mime, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        document.id, document.name, document.body, fromBase64(document.original), document.hash, document.local_only, document.mime, restoredAt, restoredAt);
    }
    for (const collection of tables.collections) {
      await db.runAsync('INSERT INTO collections (id, name, local_only, created_at) VALUES (?, ?, ?, ?)',
        collection.id, collection.name, collection.local_only, collection.created_at);
    }
    for (const membership of tables.memberships) {
      await db.runAsync('INSERT INTO memberships (collection_id, document_id) VALUES (?, ?)', membership.collection_id, membership.document_id);
    }
    for (const chat of tables.chats) {
      await db.runAsync('INSERT INTO chats (id, title, mode, model_id, created_at, updated_at, pinned, archived) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        chat.id, chat.title, chat.mode, chat.model_id, chat.created_at, chat.updated_at, chat.pinned, chat.archived);
    }
    for (const scope of tables.chatScopes) {
      await db.runAsync('INSERT INTO chat_scopes (chat_id, document_id, collection_id) VALUES (?, ?, ?)',
        scope.chat_id, scope.document_id, scope.collection_id);
    }
    for (const message of tables.messages) {
      await db.runAsync('INSERT INTO messages (id, chat_id, role, content, state, model, destination, restricted, evidence, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        message.id, message.chat_id, message.role, message.content, message.state, message.model, message.destination, message.restricted, message.evidence, message.created_at);
    }
    for (const bookmark of tables.bookmarks) {
      await db.runAsync('INSERT INTO bookmarks (id, document_id, locator, excerpt, created_at) VALUES (?, ?, ?, ?, ?)',
        bookmark.id, bookmark.document_id, bookmark.locator, bookmark.excerpt, bookmark.created_at);
    }
    for (const highlight of tables.highlights) {
      await db.runAsync('INSERT INTO highlights (id, document_id, start, finish, excerpt, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        highlight.id, highlight.document_id, highlight.start, highlight.finish, highlight.excerpt, highlight.created_at);
    }
    for (const prompt of tables.prompts) {
      await db.runAsync('INSERT INTO prompts (id, title, body, created_at) VALUES (?, ?, ?, ?)', prompt.id, prompt.title, prompt.body, prompt.created_at);
    }
    for (const note of tables.notes) {
      await db.runAsync('INSERT INTO notes (id, title, body, document_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        note.id, note.title, note.body, note.document_id, note.created_at, note.updated_at);
    }
    for (const card of tables.flashcards) {
      await db.runAsync('INSERT INTO flashcards (id, deck, front, back, created_at) VALUES (?, ?, ?, ?, ?)', card.id, card.deck, card.front, card.back, card.created_at);
    }
    for (const item of tables.quizItems) {
      await db.runAsync('INSERT INTO quiz_items (id, deck, question, answer, created_at) VALUES (?, ?, ?, ?, ?)', item.id, item.deck, item.question, item.answer, item.created_at);
    }
  });

  for (const document of tables.documents) await prepareKeywordIndex(document.id).catch(() => undefined);

  return {
    documents: tables.documents.length,
    chats: tables.chats.length,
    messages: tables.messages.length,
    notes: tables.notes.length,
    prompts: tables.prompts.length,
    cards: tables.flashcards.length,
    quiz: tables.quizItems.length,
  };
}

function isBackup(value: unknown): value is BackupData {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.magic !== 'knoveliq-content-v1') return false;
  const tables = candidate.tables;
  if (typeof tables !== 'object' || tables === null) return false;
  const entries = tables as Record<string, unknown>;
  for (const key of ['documents', 'collections', 'memberships', 'chats', 'chatScopes', 'messages', 'bookmarks', 'highlights', 'prompts', 'notes', 'flashcards', 'quizItems']) {
    if (!Array.isArray(entries[key])) return false;
  }
  return true;
}
