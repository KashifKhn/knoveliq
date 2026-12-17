import { database } from '@/database/open';
import { enqueueWrite } from '@/database/write-queue';
import { prepareKeywordIndex, reindexEmbeddings } from '@/rag/indexer';
import { beginHeavyWork, endHeavyWork } from '@/resources/activity';
import { fromBase64, toBase64 } from './crypto';
import {
  isBackup,
  type BackupData,
  type BookmarkRow,
  type ChatRow,
  type CollectionRow,
  type DocumentRow,
  type FlashcardRow,
  type HighlightRow,
  type MemoryRow,
  type MembershipRow,
  type MessageRow,
  type NoteRow,
  type PersonaRow,
  type PromptRow,
  type QuizRow,
  type RevisionRow,
  type ScopeRow,
} from './model';

export type { BackupData } from './model';

export type RestoreSummary = { documents: number; chats: number; messages: number; notes: number; prompts: number; cards: number; quiz: number; memories: number; personas: number };

const DOCUMENT_COLUMNS = 'id, name, body, original, hash, local_only, mime, revision, created_at, updated_at';
const REVISION_COLUMNS = 'id, document_id, revision, body, original, hash, mime, created_at';
const DELETE_ORDER = ['messages', 'chat_scopes', 'chats', 'bookmarks', 'highlights', 'embeddings', 'chunks', 'memberships', 'collections', 'document_revisions', 'documents', 'prompts', 'notes', 'flashcards', 'quiz_items', 'personas', 'memories'];

export async function collectBackup(): Promise<BackupData> {
  beginHeavyWork();
  try {
  const db = await database();
  const [documents, revisions, collections, memberships, chats, scopes, messages, bookmarks, highlights, prompts, notes, flashcards, quiz, personas, memories] = await Promise.all([
    db.getAllAsync<DocumentRow>(`SELECT ${DOCUMENT_COLUMNS} FROM documents`),
    db.getAllAsync<RevisionRow>(`SELECT ${REVISION_COLUMNS} FROM document_revisions`),
    db.getAllAsync<CollectionRow>('SELECT id, name, local_only, created_at FROM collections'),
    db.getAllAsync<MembershipRow>('SELECT collection_id, document_id FROM memberships'),
    db.getAllAsync<ChatRow>('SELECT id, title, mode, model_id, persona_id, created_at, updated_at, pinned, archived, source_chat_id, source_message_id FROM chats'),
    db.getAllAsync<ScopeRow>('SELECT chat_id, document_id, collection_id FROM chat_scopes'),
    db.getAllAsync<MessageRow>('SELECT id, chat_id, role, content, state, model, destination, restricted, evidence, retrieved, created_at FROM messages'),
    db.getAllAsync<BookmarkRow>('SELECT id, document_id, locator, excerpt, created_at FROM bookmarks'),
    db.getAllAsync<HighlightRow>('SELECT id, document_id, start, finish, excerpt, created_at FROM highlights'),
    db.getAllAsync<PromptRow>('SELECT id, title, body, created_at FROM prompts'),
    db.getAllAsync<NoteRow>('SELECT id, title, body, document_id, restricted, created_at, updated_at FROM notes'),
    db.getAllAsync<FlashcardRow>('SELECT id, deck, front, back, created_at FROM flashcards'),
    db.getAllAsync<QuizRow>('SELECT id, deck, question, answer, created_at FROM quiz_items'),
    db.getAllAsync<PersonaRow>('SELECT id, name, body, restricted, created_at FROM personas'),
    db.getAllAsync<MemoryRow>('SELECT id, body, restricted, created_at FROM memories'),
  ]);

  return {
    magic: 'knoveliq-content-v1',
    createdAt: new Date().toISOString(),
    tables: {
      documents: documents.map((document) => ({ ...document, original: toBase64(new Uint8Array(document.original)) })),
      documentRevisions: revisions.map((revision) => ({ ...revision, original: toBase64(new Uint8Array(revision.original)) })),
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
      personas,
      memories,
    },
  };
  } finally {
    endHeavyWork();
  }
}

export async function restoreBackup(data: BackupData): Promise<RestoreSummary> {
  if (!isBackup(data)) throw new Error('This backup is not valid or comes from an unsupported version.');
  beginHeavyWork();
  try {
  const db = await database();
  const tables = data.tables;

  await enqueueWrite(() => db.withTransactionAsync(async () => {
    for (const table of DELETE_ORDER) await db.runAsync(`DELETE FROM ${table}`);

    for (const persona of tables.personas) {
      await db.runAsync('INSERT INTO personas (id, name, body, restricted, created_at) VALUES (?, ?, ?, ?, ?)',
        persona.id, persona.name, persona.body, persona.restricted ?? 1, persona.created_at);
    }
    for (const memory of tables.memories) {
      await db.runAsync('INSERT INTO memories (id, body, restricted, created_at) VALUES (?, ?, ?, ?)',
        memory.id, memory.body, memory.restricted ?? 1, memory.created_at);
    }
    for (const document of tables.documents) {
      await db.runAsync(
        'INSERT INTO documents (id, name, body, original, hash, local_only, mime, revision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        document.id, document.name, document.body, fromBase64(document.original), document.hash, document.local_only, document.mime, document.revision, document.created_at, document.updated_at);
    }
    for (const revision of tables.documentRevisions) {
      await db.runAsync(
        'INSERT INTO document_revisions (id, document_id, revision, body, original, hash, mime, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        revision.id, revision.document_id, revision.revision, revision.body, fromBase64(revision.original), revision.hash, revision.mime, revision.created_at);
    }
    for (const collection of tables.collections) {
      await db.runAsync('INSERT INTO collections (id, name, local_only, created_at) VALUES (?, ?, ?, ?)',
        collection.id, collection.name, collection.local_only, collection.created_at);
    }
    for (const membership of tables.memberships) {
      await db.runAsync('INSERT INTO memberships (collection_id, document_id) VALUES (?, ?)', membership.collection_id, membership.document_id);
    }
    for (const chat of tables.chats) {
      await db.runAsync('INSERT INTO chats (id, title, mode, model_id, persona_id, created_at, updated_at, pinned, archived, source_chat_id, source_message_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        chat.id, chat.title, chat.mode, chat.model_id, chat.persona_id, chat.created_at, chat.updated_at, chat.pinned, chat.archived,
        chat.source_chat_id ?? null, chat.source_message_id ?? null);
    }
    for (const scope of tables.chatScopes) {
      await db.runAsync('INSERT INTO chat_scopes (chat_id, document_id, collection_id) VALUES (?, ?, ?)',
        scope.chat_id, scope.document_id, scope.collection_id);
    }
    for (const message of tables.messages) {
      await db.runAsync('INSERT INTO messages (id, chat_id, role, content, state, model, destination, restricted, evidence, retrieved, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        message.id, message.chat_id, message.role, message.content, message.state, message.model, message.destination, message.restricted, message.evidence, message.retrieved, message.created_at);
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
      await db.runAsync('INSERT INTO notes (id, title, body, document_id, restricted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        note.id, note.title, note.body, note.document_id, note.restricted ?? 1, note.created_at, note.updated_at);
    }
    for (const card of tables.flashcards) {
      await db.runAsync('INSERT INTO flashcards (id, deck, front, back, created_at) VALUES (?, ?, ?, ?, ?)', card.id, card.deck, card.front, card.back, card.created_at);
    }
    for (const item of tables.quizItems) {
      await db.runAsync('INSERT INTO quiz_items (id, deck, question, answer, created_at) VALUES (?, ?, ?, ?, ?)', item.id, item.deck, item.question, item.answer, item.created_at);
    }
  }));

  for (const document of tables.documents) await prepareKeywordIndex(document.id).catch(() => undefined);
  void reindexEmbeddings({}).catch(() => undefined);

  return {
    documents: tables.documents.length,
    chats: tables.chats.length,
    messages: tables.messages.length,
    notes: tables.notes.length,
    prompts: tables.prompts.length,
    cards: tables.flashcards.length,
    quiz: tables.quizItems.length,
    memories: tables.memories.length,
    personas: tables.personas.length,
  };
  } finally {
    endHeavyWork();
  }
}
