import { fromBase64, toBase64 } from './crypto.ts';
import { chunkText, CHUNKER_VERSION } from '../../rag/chunker.ts';
import {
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
} from './model.ts';

export type BackupQuery = <T>(sql: string) => Promise<T[]>;
export type RestoreSql = (sql: string, ...params: (string | number | null | Uint8Array)[]) => Promise<unknown>;

const DOCUMENT_COLUMNS = 'id, name, body, original, hash, local_only, mime, revision, created_at, updated_at';
const REVISION_COLUMNS = 'id, document_id, revision, body, original, hash, mime, created_at';
const DELETE_ORDER = ['messages', 'chat_scopes', 'chats', 'bookmarks', 'highlights', 'embeddings', 'chunks', 'memberships', 'collections', 'document_revisions', 'documents', 'prompts', 'notes', 'flashcards', 'quiz_items', 'personas', 'memories'];

export async function readBackupTables(query: BackupQuery): Promise<BackupData['tables']> {
  const [documents, revisions, collections, memberships, chats, scopes, messages, bookmarks, highlights, prompts, notes, flashcards, quiz, personas, memories] = await Promise.all([
    query<DocumentRow>(`SELECT ${DOCUMENT_COLUMNS} FROM documents`),
    query<RevisionRow>(`SELECT ${REVISION_COLUMNS} FROM document_revisions`),
    query<CollectionRow>('SELECT id, name, local_only, created_at FROM collections'),
    query<MembershipRow>('SELECT collection_id, document_id FROM memberships'),
    query<ChatRow>('SELECT id, title, mode, model_id, persona_id, created_at, updated_at, pinned, archived, source_chat_id, source_message_id FROM chats'),
    query<ScopeRow>('SELECT chat_id, document_id, collection_id FROM chat_scopes'),
    query<MessageRow>('SELECT id, chat_id, role, content, state, model, destination, restricted, evidence, retrieved, created_at FROM messages'),
    query<BookmarkRow>('SELECT id, document_id, locator, excerpt, created_at FROM bookmarks'),
    query<HighlightRow>('SELECT id, document_id, start, finish, excerpt, created_at FROM highlights'),
    query<PromptRow>('SELECT id, title, body, created_at FROM prompts'),
    query<NoteRow>('SELECT id, title, body, document_id, restricted, created_at, updated_at FROM notes'),
    query<FlashcardRow>('SELECT id, deck, front, back, created_at FROM flashcards'),
    query<QuizRow>('SELECT id, deck, question, answer, created_at FROM quiz_items'),
    query<PersonaRow>('SELECT id, name, body, restricted, created_at FROM personas'),
    query<MemoryRow>('SELECT id, body, restricted, created_at FROM memories'),
  ]);

  return {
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
  };
}

export async function restoreTables(run: RestoreSql, tables: BackupData['tables']): Promise<void> {
  for (const table of DELETE_ORDER) await run(`DELETE FROM ${table}`);

  for (const persona of tables.personas) {
    await run('INSERT INTO personas (id, name, body, restricted, created_at) VALUES (?, ?, ?, ?, ?)',
      persona.id, persona.name, persona.body, persona.restricted ?? 1, persona.created_at);
  }
  for (const memory of tables.memories) {
    await run('INSERT INTO memories (id, body, restricted, created_at) VALUES (?, ?, ?, ?)',
      memory.id, memory.body, memory.restricted ?? 1, memory.created_at);
  }
  for (const document of tables.documents) {
    await run(
      'INSERT INTO documents (id, name, body, original, hash, local_only, mime, revision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      document.id, document.name, document.body, fromBase64(document.original), document.hash, document.local_only, document.mime, document.revision, document.created_at, document.updated_at);
    for (const chunk of chunkText(document.body)) {
      await run(
        'INSERT INTO chunks (document_id, seq, locator, text, chunker, revision) VALUES (?, ?, ?, ?, ?, ?)',
        document.id, chunk.seq, chunk.locator, chunk.text, CHUNKER_VERSION, document.revision);
    }
  }
  for (const revision of tables.documentRevisions) {
    await run(
      'INSERT INTO document_revisions (id, document_id, revision, body, original, hash, mime, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      revision.id, revision.document_id, revision.revision, revision.body, fromBase64(revision.original), revision.hash, revision.mime, revision.created_at);
  }
  for (const collection of tables.collections) {
    await run('INSERT INTO collections (id, name, local_only, created_at) VALUES (?, ?, ?, ?)',
      collection.id, collection.name, collection.local_only, collection.created_at);
  }
  for (const membership of tables.memberships) {
    await run('INSERT INTO memberships (collection_id, document_id) VALUES (?, ?)', membership.collection_id, membership.document_id);
  }
  for (const chat of tables.chats) {
    await run('INSERT INTO chats (id, title, mode, model_id, persona_id, created_at, updated_at, pinned, archived, source_chat_id, source_message_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      chat.id, chat.title, chat.mode, chat.model_id, chat.persona_id, chat.created_at, chat.updated_at, chat.pinned, chat.archived,
      chat.source_chat_id ?? null, chat.source_message_id ?? null);
  }
  for (const scope of tables.chatScopes) {
    await run('INSERT INTO chat_scopes (chat_id, document_id, collection_id) VALUES (?, ?, ?)',
      scope.chat_id, scope.document_id, scope.collection_id);
  }
  for (const message of tables.messages) {
    await run('INSERT INTO messages (id, chat_id, role, content, state, model, destination, restricted, evidence, retrieved, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      message.id, message.chat_id, message.role, message.content, message.state, message.model, message.destination, message.restricted, message.evidence, message.retrieved, message.created_at);
  }
  for (const bookmark of tables.bookmarks) {
    await run('INSERT INTO bookmarks (id, document_id, locator, excerpt, created_at) VALUES (?, ?, ?, ?, ?)',
      bookmark.id, bookmark.document_id, bookmark.locator, bookmark.excerpt, bookmark.created_at);
  }
  for (const highlight of tables.highlights) {
    await run('INSERT INTO highlights (id, document_id, start, finish, excerpt, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      highlight.id, highlight.document_id, highlight.start, highlight.finish, highlight.excerpt, highlight.created_at);
  }
  for (const prompt of tables.prompts) {
    await run('INSERT INTO prompts (id, title, body, created_at) VALUES (?, ?, ?, ?)', prompt.id, prompt.title, prompt.body, prompt.created_at);
  }
  for (const note of tables.notes) {
    await run('INSERT INTO notes (id, title, body, document_id, restricted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      note.id, note.title, note.body, note.document_id, note.restricted ?? 1, note.created_at, note.updated_at);
  }
  for (const card of tables.flashcards) {
    await run('INSERT INTO flashcards (id, deck, front, back, created_at) VALUES (?, ?, ?, ?, ?)', card.id, card.deck, card.front, card.back, card.created_at);
  }
  for (const item of tables.quizItems) {
    await run('INSERT INTO quiz_items (id, deck, question, answer, created_at) VALUES (?, ?, ?, ?, ?)', item.id, item.deck, item.question, item.answer, item.created_at);
  }
}
