import { database, WorkspaceError } from './open';
import {
  chatBranchSourceQuery,
  chatBranchMessagesQuery,
  chatBranchFamilyQuery,
  chatForkMessageQuery,
  chatScopeEntriesQuery,
  chatExportQuery,
  documentExportQuery,
  documentNameIndexQuery,
  documentRevisionUpdateQuery,
  embeddingsUpsertQuery,
  missingEmbeddingsQuery,
  chatListQuery,
  collectionListQuery,
  collectionScopeQuery,
  documentScopeQuery,
  documentStatusQuery,
  embeddingsQuery,
  memoryListQuery,
  messageListQuery,
  outboundLogQuery,
  personaListQuery,
  restrictedDocumentsQuery,
  searchChunksQuery,
  searchDocuments,
  staleChunkDocumentsQuery,
  storageQuery,
} from './schema';
import { keywordQuery } from '@/features/library/text';
import type { ApiFormat } from '@/providers/wire';
import type { Chunk } from '@/rag/chunker';
import type { Evidence } from '@/rag/citations';
import { beginHeavyWork, endHeavyWork } from '@/resources/activity';
import { nativeVectorSearchQuery, scopeBatches } from '@/rag/vector';

export type DocumentRow = { id: number; name: string; excerpt: string | null };
export type DocumentStatus = {
  id: number;
  name: string;
  mime: string;
  revision: number;
  localOnly: boolean;
  chunks: number;
  embedded: number;
};
export type RevisionSummary = { revision: number; createdAt: number; wordCount: number };
export type DocumentHistory = {
  id: number;
  name: string;
  mime: string;
  currentRevision: number;
  currentUpdatedAt: number;
  currentWordCount: number;
  currentPreview: string;
  revisions: RevisionSummary[];
};
export type RevisionContent = { revision: number; body: string; mime: string; createdAt: number; current: boolean };
export type CollectionRow = { id: number; name: string; localOnly: boolean; documents: number };
export type ChatRow = {
  id: number;
  title: string;
  mode: string;
  modelId: string | null;
  personaId: number | null;
  updatedAt: number;
  messageCount: number;
  lastMessage: string | null;
  pinned: boolean;
  archived: boolean;
};
export type BranchRow = {
  id: number;
  title: string;
  mode: string;
  modelId: string | null;
  updatedAt: number;
  sourceMessageId: number | null;
  messageCount: number;
  lastMessage: string | null;
};
export type BranchFamily = {
  rootId: number;
  rootTitle: string;
  forkMessageId: number | null;
  forkExcerpt: string | null;
  branches: BranchRow[];
};
export type OutboundOutcome = 'sent' | 'denied' | 'failed' | 'sealed';
export type OutboundRow = {
  id: number;
  destination: string;
  providerLabel: string | null;
  model: string | null;
  digest: string | null;
  outcome: OutboundOutcome;
  status: number | null;
  createdAt: number;
};
export type PersonaRow = { id: number; name: string; body: string; restricted: boolean; createdAt: number };
export type MemoryRow = { id: number; body: string; restricted: boolean; createdAt: number };
export type BookmarkRow = { id: number; documentId: number; locator: number; excerpt: string; createdAt: number };
export type HighlightRow = { id: number; documentId: number; start: number; finish: number; excerpt: string; createdAt: number };
export type PromptRow = { id: number; title: string; body: string; createdAt: number };
export type NoteRow = { id: number; title: string; body: string; documentId: number | null; restricted: boolean; createdAt: number; updatedAt: number };
export type FlashcardRow = { id: number; deck: string; front: string; back: string; createdAt: number };
export type QuizItemRow = { id: number; deck: string; question: string; answer: string; createdAt: number };
export type MessageRow = {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  state: 'complete' | 'stopped' | 'failed';
  model: string | null;
  destination: string | null;
  restricted: boolean;
  evidence: Evidence[];
  retrieved: Evidence[];
  createdAt: number;
};
export type StoredModel = { id: string; purpose: 'generation' | 'embedding' | 'speech'; path: string; sha256: string; size: number; installedAt: number };
export type ProviderConfig = { kind: 'cloud' | 'home'; format: ApiFormat; label: string; baseUrl: string; model: string; apiKeyRef: string };
export type ImportData = { name: string; text: string; bytes: Uint8Array; hash: string; mime: string; localOnly?: boolean; chunks: readonly Chunk[]; chunker?: string; collectionId?: number };
export type ExportDocument = { id: number; name: string; mime: string; localOnly: boolean; body: string };
export type ExportChat = { id: number; title: string; mode: string; modelId: string | null; personaId: number | null; updatedAt: number; pinned: boolean; archived: boolean };

type RawMessage = Omit<MessageRow, 'evidence' | 'retrieved' | 'restricted' | 'role' | 'state'> & {
  role: string;
  state: string;
  restricted: number;
  evidence: string;
  retrieved: string;
};

const now = () => Date.now();

const wordCountSql = (column: string) => {
  const normalized = `replace(replace(trim(${column}), char(10), ' '), char(13), ' ')`;
  return `(CASE WHEN ${normalized} = '' THEN 0 ELSE 1 + length(${normalized}) - length(replace(${normalized}, ' ', '')) END)`;
};

function parseEvidence(value: string): Evidence[] {
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter((entry): entry is Evidence =>
      typeof entry === 'object' && entry !== null && 'id' in entry && 'documentId' in entry && 'excerpt' in entry);
  } catch {
    return [];
  }
  return [];
}

function toMessage(row: RawMessage): MessageRow {
  return {
    ...row,
    role: row.role === 'assistant' ? 'assistant' : 'user',
    state: row.state === 'complete' || row.state === 'stopped' ? row.state : 'failed',
    restricted: row.restricted === 1,
    evidence: parseEvidence(row.evidence),
    retrieved: parseEvidence(row.retrieved),
  };
}

export const settings = {
  async all(): Promise<Map<string, string>> {
    const rows = await (await database()).getAllAsync<{ key: string; value: string }>('SELECT key, value FROM preferences');
    return new Map(rows.map(({ key, value }) => [key, value]));
  },
  async save(key: string, value: string) {
    await (await database()).runAsync('INSERT INTO preferences VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, value);
  },
};

async function importDocument(input: ImportData): Promise<number | null> {
  if (input.chunks.length === 0) throw new WorkspaceError('This document has no searchable passages.');
  beginHeavyWork();
  try {
  const db = await database();
  const duplicate = await db.getFirstAsync<{ id: number }>('SELECT id FROM documents WHERE hash = ?', input.hash)
    ?? await db.getFirstAsync<{ id: number }>('SELECT id FROM document_revisions WHERE hash = ?', input.hash);
  if (duplicate) return null;

  const existing = await db.getFirstAsync<{
    id: number;
    revision: number;
    body: string;
    original: Uint8Array;
    hash: string;
    mime: string;
    updatedAt: number;
  }>('SELECT id, revision, body, original, hash, mime, updated_at AS updatedAt FROM documents WHERE name = ?', input.name);
  const timestamp = now();
  const revision = existing ? existing.revision + 1 : 1;
  let documentId = existing?.id ?? 0;

  await db.withTransactionAsync(async () => {
    if (existing) {
      await db.runAsync(
        'INSERT OR IGNORE INTO document_revisions (document_id, revision, body, original, hash, mime, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        existing.id, existing.revision, existing.body, existing.original, existing.hash, existing.mime, existing.updatedAt);
      await db.runAsync(
        documentRevisionUpdateQuery,
        input.text, input.bytes, input.hash, input.mime, revision, timestamp, input.localOnly ? 1 : 0, existing.id);
      documentId = existing.id;
    } else {
      const result = await db.runAsync(
        'INSERT INTO documents (name, body, original, hash, local_only, mime, revision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)',
        input.name, input.text, input.bytes, input.hash, input.localOnly ? 1 : 0, input.mime, timestamp, timestamp,
      );
      documentId = Number(result.lastInsertRowId);
    }
    await db.runAsync('DELETE FROM chunks WHERE document_id = ?', documentId);
    for (const chunk of input.chunks) {
      await db.runAsync(
        'INSERT INTO chunks (document_id, seq, locator, text, chunker, revision) VALUES (?, ?, ?, ?, ?, ?)',
        documentId, chunk.seq, chunk.locator, chunk.text, input.chunker ?? 'paragraph-v1', revision);
    }
    if (input.collectionId) {
      await db.runAsync(
        'INSERT INTO memberships (collection_id, document_id) VALUES (?, ?) ON CONFLICT DO NOTHING',
        input.collectionId, documentId);
    }
  });
  return documentId;
  } finally {
    endHeavyWork();
  }
}

export const documents = {
  async import(input: ImportData) {
    return importDocument(input);
  },
  async list(query: string) {
    const db = await database();
    const match = keywordQuery(query);
    if (match) return db.getAllAsync<DocumentRow>(searchDocuments, match);
    if (query.trim()) return [];
    return db.getAllAsync<DocumentRow>('SELECT id, name, NULL AS excerpt FROM documents ORDER BY id DESC LIMIT 50');
  },
  async listWithStatus(embeddingModelId: string) {
    return (await database()).getAllAsync<DocumentStatus>(documentStatusQuery, embeddingModelId);
  },
  async exportAll(): Promise<ExportDocument[]> {
    const rows = await (await database()).getAllAsync<Omit<ExportDocument, 'localOnly'> & { localOnly: number }>(documentExportQuery);
    return rows.map((row) => ({ ...row, localOnly: row.localOnly === 1 }));
  },
  async nameIndex(): Promise<Map<string, { id: number; revision: number }>> {
    const rows = await (await database()).getAllAsync<{ id: number; name: string; revision: number }>(documentNameIndexQuery);
    return new Map(rows.map((row) => [row.name, { id: row.id, revision: row.revision }]));
  },
  async open(id: number) {
    return (await database()).getFirstAsync<{ name: string; body: string; mime: string; revision: number }>(
      'SELECT name, body, mime, revision FROM documents WHERE id = ?', id);
  },
  async openAt(id: number, revision?: number) {
    const db = await database();
    const current = await db.getFirstAsync<{ name: string; body: string; mime: string; revision: number }>(
      'SELECT name, body, mime, revision FROM documents WHERE id = ?', id);
    if (!current) return null;
    if (revision === undefined || revision === current.revision) return { ...current, currentRevision: current.revision };
    const content = await db.getFirstAsync<{ body: string; mime: string; revision: number }>(
      'SELECT body, mime, revision FROM document_revisions WHERE document_id = ? AND revision = ?', id, revision);
    return content
      ? { name: current.name, body: content.body, mime: content.mime, revision: content.revision, currentRevision: current.revision }
      : null;
  },
  async history(id: number): Promise<DocumentHistory | null> {
    const db = await database();
    const current = await db.getFirstAsync<Omit<DocumentHistory, 'revisions'>>(
      `SELECT id, name, mime, revision AS currentRevision, updated_at AS currentUpdatedAt,
        ${wordCountSql('body')} AS currentWordCount, substr(body, 1, 600) AS currentPreview
       FROM documents WHERE id = ?`, id);
    if (!current) return null;
    const revisions = await db.getAllAsync<RevisionSummary>(
      `SELECT revision, created_at AS createdAt, ${wordCountSql('body')} AS wordCount
       FROM document_revisions WHERE document_id = ? ORDER BY revision DESC`, id);
    return { ...current, revisions };
  },
  async revisionContent(id: number, revision?: number): Promise<RevisionContent | null> {
    const db = await database();
    const current = await db.getFirstAsync<{ revision: number; body: string; mime: string; updatedAt: number }>(
      'SELECT revision, body, mime, updated_at AS updatedAt FROM documents WHERE id = ?', id);
    if (!current) return null;
    const target = revision ?? current.revision;
    if (target === current.revision) {
      return { revision: current.revision, body: current.body, mime: current.mime, createdAt: current.updatedAt, current: true };
    }
    const row = await db.getFirstAsync<{ revision: number; body: string; mime: string; createdAt: number }>(
      'SELECT revision, body, mime, created_at AS createdAt FROM document_revisions WHERE document_id = ? AND revision = ?',
      id, target);
    return row ? { ...row, current: false } : null;
  },
  async restoreRevision(id: number, revision: number, chunks: readonly Chunk[], chunker: string): Promise<number> {
    if (chunks.length === 0) throw new WorkspaceError('This revision has no searchable text.');
    const db = await database();
    let restored = revision;
    await db.withTransactionAsync(async () => {
      const current = await db.getFirstAsync<{
        revision: number;
        body: string;
        original: Uint8Array;
        hash: string;
        mime: string;
        updatedAt: number;
      }>('SELECT revision, body, original, hash, mime, updated_at AS updatedAt FROM documents WHERE id = ?', id);
      if (!current) throw new Error('Document not found.');
      if (current.revision === revision) {
        restored = current.revision;
        return;
      }
      const target = await db.getFirstAsync<{ body: string; original: Uint8Array; hash: string; mime: string }>(
        'SELECT body, original, hash, mime FROM document_revisions WHERE document_id = ? AND revision = ?', id, revision);
      if (!target) throw new Error('Revision not found.');
      const timestamp = now();
      const nextRevision = current.revision + 1;
      await db.runAsync(
        'INSERT OR IGNORE INTO document_revisions (document_id, revision, body, original, hash, mime, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        id, current.revision, current.body, current.original, current.hash, current.mime, current.updatedAt);
      await db.runAsync(
        'UPDATE documents SET body = ?, original = ?, hash = ?, mime = ?, revision = ?, updated_at = ? WHERE id = ?',
        target.body, target.original, target.hash, target.mime, nextRevision, timestamp, id);
      await db.runAsync('DELETE FROM chunks WHERE document_id = ?', id);
      for (const chunk of chunks) {
        await db.runAsync(
          'INSERT INTO chunks (document_id, seq, locator, text, chunker, revision) VALUES (?, ?, ?, ?, ?, ?)',
          id, chunk.seq, chunk.locator, chunk.text, chunker, nextRevision);
      }
      restored = nextRevision;
    });
    return restored;
  },
  async original(id: number, revision?: number) {
    const db = await database();
    const current = await db.getFirstAsync<{ revision: number }>('SELECT revision FROM documents WHERE id = ?', id);
    if (!current) return null;
    if (revision === undefined || revision === current.revision) {
      return db.getFirstAsync<{ name: string; original: Uint8Array; mime: string }>(
        'SELECT name, original, mime FROM documents WHERE id = ?', id);
    }
    return db.getFirstAsync<{ name: string; original: Uint8Array; mime: string }>(
      `SELECT d.name, r.original, r.mime FROM documents d
       JOIN document_revisions r ON r.document_id = d.id AND r.revision = ? WHERE d.id = ?`,
      revision, id);
  },
  async setLocalOnly(id: number, localOnly: boolean) {
    await (await database()).runAsync('UPDATE documents SET local_only = ? WHERE id = ?', localOnly ? 1 : 0, id);
  },
  async delete(id: number) {
    await (await database()).runAsync('DELETE FROM documents WHERE id = ?', id);
  },
  async body(id: number) {
    return (await database()).getFirstAsync<{ body: string; revision: number }>('SELECT body, revision FROM documents WHERE id = ?', id);
  },
  async localOnly(ids: readonly number[]) {
    if (ids.length === 0) return new Set<number>();
    const { sql, params } = restrictedDocumentsQuery(ids);
    const rows = await (await database()).getAllAsync<{ id: number }>(sql, ...params);
    return new Set(rows.map((row) => row.id));
  },
  async names(ids: readonly number[]) {
    if (ids.length === 0) return new Map<number, string>();
    const rows = await (await database()).getAllAsync<{ id: number; name: string }>(
      `SELECT id, name FROM documents WHERE id IN (${ids.map(() => '?').join(', ')})`, ...ids);
    return new Map(rows.map((row) => [row.id, row.name]));
  },
  async currentRevisions(ids: readonly number[]) {
    if (ids.length === 0) return new Map<number, number>();
    const rows = await (await database()).getAllAsync<{ id: number; revision: number }>(
      `SELECT id, revision FROM documents WHERE id IN (${ids.map(() => '?').join(', ')})`, ...ids);
    return new Map(rows.map((row) => [row.id, row.revision]));
  },
};

export const collections = {
  async create(name: string, localOnly: boolean) {
    const result = await (await database()).runAsync(
      'INSERT INTO collections (name, local_only, created_at) VALUES (?, ?, ?)', name, localOnly ? 1 : 0, now());
    return result.lastInsertRowId;
  },
  async list() {
    return (await database()).getAllAsync<CollectionRow>(collectionListQuery);
  },
  async rename(id: number, name: string) {
    await (await database()).runAsync('UPDATE collections SET name = ? WHERE id = ?', name, id);
  },
  async setLocalOnly(id: number, localOnly: boolean) {
    await (await database()).runAsync('UPDATE collections SET local_only = ? WHERE id = ?', localOnly ? 1 : 0, id);
  },
  async delete(id: number) {
    await (await database()).runAsync('DELETE FROM collections WHERE id = ?', id);
  },
  async addDocument(collectionId: number, documentId: number) {
    await (await database()).runAsync(
      'INSERT INTO memberships (collection_id, document_id) VALUES (?, ?) ON CONFLICT DO NOTHING', collectionId, documentId);
  },
  async removeDocument(collectionId: number, documentId: number) {
    await (await database()).runAsync('DELETE FROM memberships WHERE collection_id = ? AND document_id = ?', collectionId, documentId);
  },
  async documents(collectionId: number) {
    return (await database()).getAllAsync<DocumentRow>(
      'SELECT d.id, d.name, NULL AS excerpt FROM documents d JOIN memberships m ON m.document_id = d.id WHERE m.collection_id = ? ORDER BY d.name', collectionId);
  },
  async membershipsOf(documentId: number) {
    const rows = await (await database()).getAllAsync<{ collectionId: number }>(
      'SELECT collection_id AS collectionId FROM memberships WHERE document_id = ?', documentId);
    return rows.map((row) => row.collectionId);
  },
  async membershipsAll() {
    return (await database()).getAllAsync<{ collectionId: number; documentId: number }>(
      'SELECT collection_id AS collectionId, document_id AS documentId FROM memberships');
  },
};

export const chats = {
  async create(input: { title: string; mode: 'general' | 'documents' | 'mixed'; modelId?: string | null }) {
    const db = await database();
    const result = await db.runAsync(
      'INSERT INTO chats (title, mode, model_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
      input.title, input.mode, input.modelId ?? null, now(), now());
    return Number(result.lastInsertRowId);
  },
  async list() {
    const rows = await (await database()).getAllAsync<Omit<ChatRow, 'pinned' | 'archived'> & { pinned: number; archived: number }>(chatListQuery);
    return rows.map((row) => ({ ...row, pinned: row.pinned === 1, archived: row.archived === 1 }));
  },
  async exportAll(): Promise<ExportChat[]> {
    const rows = await (await database()).getAllAsync<Omit<ExportChat, 'pinned' | 'archived'> & { pinned: number; archived: number }>(chatExportQuery);
    return rows.map((row) => ({ ...row, pinned: row.pinned === 1, archived: row.archived === 1 }));
  },
  async get(id: number) {
    const row = await (await database()).getFirstAsync<{ id: number; title: string; mode: 'general' | 'documents' | 'mixed'; modelId: string | null; personaId: number | null; pinned: number; archived: number; sourceChatId: number | null; sourceMessageId: number | null }>(
      'SELECT id, title, mode, model_id AS modelId, persona_id AS personaId, pinned, archived, source_chat_id AS sourceChatId, source_message_id AS sourceMessageId FROM chats WHERE id = ?', id);
    return row ? { ...row, pinned: row.pinned === 1, archived: row.archived === 1 } : row;
  },
  async touch(id: number, title?: string) {
    if (title) await (await database()).runAsync('UPDATE chats SET updated_at = ?, title = ? WHERE id = ?', now(), title, id);
    else await (await database()).runAsync('UPDATE chats SET updated_at = ? WHERE id = ?', now(), id);
  },
  async setModel(id: number, modelId: string) {
    await (await database()).runAsync('UPDATE chats SET model_id = ? WHERE id = ?', modelId, id);
  },
  async setPersona(id: number, personaId: number | null) {
    await (await database()).runAsync('UPDATE chats SET persona_id = ? WHERE id = ?', personaId, id);
  },
  async branch(chatId: number, upToMessageId: number | null, title: string): Promise<number | null> {
    const db = await database();
    const source = await db.getFirstAsync<{ title: string; mode: string; modelId: string | null; personaId: number | null }>(chatBranchSourceQuery, chatId);
    if (!source) return null;
    const upperBound = upToMessageId ?? Number.MAX_SAFE_INTEGER;
    let newId = 0;
    await db.withTransactionAsync(async () => {
      const result = await db.runAsync(
        'INSERT INTO chats (title, mode, model_id, persona_id, source_chat_id, source_message_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        title, source.mode, source.modelId, source.personaId, chatId, upToMessageId, now(), now());
      newId = Number(result.lastInsertRowId);
      await db.runAsync(
        'INSERT INTO chat_scopes (chat_id, document_id, collection_id) SELECT ?, document_id, collection_id FROM chat_scopes WHERE chat_id = ?',
        newId, chatId);
      await db.runAsync(
        chatBranchMessagesQuery,
        newId, chatId, upperBound);
    });
    return newId;
  },
  async family(chatId: number): Promise<BranchFamily | null> {
    const db = await database();
    const current = await db.getFirstAsync<{ id: number; sourceChatId: number | null; sourceMessageId: number | null }>(
      'SELECT id, source_chat_id AS sourceChatId, source_message_id AS sourceMessageId FROM chats WHERE id = ?', chatId);
    if (!current) return null;
    let rootId = current.id;
    const seen = new Set<number>();
    while (!seen.has(rootId)) {
      seen.add(rootId);
      const parent = await db.getFirstAsync<{ sourceChatId: number | null }>(
        'SELECT source_chat_id AS sourceChatId FROM chats WHERE id = ?', rootId);
      if (!parent?.sourceChatId) break;
      rootId = parent.sourceChatId;
    }
    const root = await db.getFirstAsync<{ title: string }>('SELECT title FROM chats WHERE id = ?', rootId);
    const branches = await db.getAllAsync<BranchRow>(chatBranchFamilyQuery, rootId);
    const forkMessageId = current.sourceMessageId ?? branches.find((branch) => branch.sourceMessageId !== null)?.sourceMessageId ?? null;
    const fork = forkMessageId ? await db.getFirstAsync<{ content: string }>(chatForkMessageQuery, forkMessageId) : null;
    return {
      rootId,
      rootTitle: root?.title ?? 'Conversation',
      forkMessageId,
      forkExcerpt: fork ? fork.content.slice(0, 180) : null,
      branches,
    };
  },
  async setPinned(id: number, pinned: boolean) {
    await (await database()).runAsync('UPDATE chats SET pinned = ? WHERE id = ?', pinned ? 1 : 0, id);
  },
  async setArchived(id: number, archived: boolean) {
    await (await database()).runAsync('UPDATE chats SET archived = ? WHERE id = ?', archived ? 1 : 0, id);
  },
  async delete(id: number) {
    const db = await database();
    await db.withTransactionAsync(async () => {
      await db.runAsync('UPDATE chats SET source_chat_id = NULL, source_message_id = NULL WHERE source_chat_id = ?', id);
      await db.runAsync('DELETE FROM chats WHERE id = ?', id);
    });
  },
  async setScope(chatId: number, documentIds: readonly number[], collectionIds: readonly number[]) {
    const db = await database();
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM chat_scopes WHERE chat_id = ?', chatId);
      for (const documentId of documentIds) {
        await db.runAsync('INSERT INTO chat_scopes (chat_id, document_id) VALUES (?, ?)', chatId, documentId);
      }
      for (const collectionId of collectionIds) {
        await db.runAsync('INSERT INTO chat_scopes (chat_id, collection_id) VALUES (?, ?)', chatId, collectionId);
      }
    });
  },
  async scopeDocumentIds(chatId: number): Promise<number[]> {
    const db = await database();
    const direct = await db.getAllAsync<{ documentId: number }>(documentScopeQuery, chatId);
    const viaCollections = await db.getAllAsync<{ documentId: number }>(collectionScopeQuery, chatId);
    return [...new Set([...direct, ...viaCollections].map((row) => row.documentId))];
  },
  async scopeEntries(chatId: number): Promise<{ documentIds: number[]; collectionIds: number[] }> {
    const rows = await (await database()).getAllAsync<{ documentId: number | null; collectionId: number | null }>(chatScopeEntriesQuery, chatId);
    return {
      documentIds: rows.map((row) => row.documentId).filter((id): id is number => typeof id === 'number'),
      collectionIds: rows.map((row) => row.collectionId).filter((id): id is number => typeof id === 'number'),
    };
  },
  async scopeSummary(chatId: number) {
    const db = await database();
    const documents = await db.getAllAsync<{ count: number }>('SELECT COUNT(*) AS count FROM chat_scopes WHERE chat_id = ? AND document_id IS NOT NULL', chatId);
    const collections = await db.getAllAsync<{ count: number }>('SELECT COUNT(*) AS count FROM chat_scopes WHERE chat_id = ? AND collection_id IS NOT NULL', chatId);
    const total = (documents[0]?.count ?? 0) + (collections[0]?.count ?? 0);
    return total;
  },
  async messages(chatId: number): Promise<MessageRow[]> {
    const rows = await (await database()).getAllAsync<RawMessage>(messageListQuery, chatId);
    return rows.map(toMessage);
  },
};

export const bookmarks = {
  async add(documentId: number, locator: number, excerpt: string) {
    const result = await (await database()).runAsync(
      'INSERT INTO bookmarks (document_id, locator, excerpt, created_at) VALUES (?, ?, ?, ?)',
      documentId, locator, excerpt, now());
    return Number(result.lastInsertRowId);
  },
  async list(documentId: number): Promise<BookmarkRow[]> {
    return (await database()).getAllAsync<BookmarkRow>(
      'SELECT id, document_id AS documentId, locator, excerpt, created_at AS createdAt FROM bookmarks WHERE document_id = ? ORDER BY locator, id', documentId);
  },
  async remove(id: number) {
    await (await database()).runAsync('DELETE FROM bookmarks WHERE id = ?', id);
  },
};

export const highlights = {
  async add(documentId: number, start: number, finish: number, excerpt: string) {
    const result = await (await database()).runAsync(
      'INSERT INTO highlights (document_id, start, finish, excerpt, created_at) VALUES (?, ?, ?, ?, ?)',
      documentId, start, finish, excerpt, now());
    return Number(result.lastInsertRowId);
  },
  async list(documentId: number): Promise<HighlightRow[]> {
    return (await database()).getAllAsync<HighlightRow>(
      'SELECT id, document_id AS documentId, start, finish, excerpt, created_at AS createdAt FROM highlights WHERE document_id = ? ORDER BY start, id', documentId);
  },
  async remove(id: number) {
    await (await database()).runAsync('DELETE FROM highlights WHERE id = ?', id);
  },
};

export const prompts = {
  async create(title: string, body: string) {
    const result = await (await database()).runAsync(
      'INSERT INTO prompts (title, body, created_at) VALUES (?, ?, ?)', title, body, now());
    return Number(result.lastInsertRowId);
  },
  async list(): Promise<PromptRow[]> {
    return (await database()).getAllAsync<PromptRow>('SELECT id, title, body, created_at AS createdAt FROM prompts ORDER BY created_at DESC');
  },
  async update(id: number, title: string, body: string) {
    await (await database()).runAsync('UPDATE prompts SET title = ?, body = ? WHERE id = ?', title, body, id);
  },
  async remove(id: number) {
    await (await database()).runAsync('DELETE FROM prompts WHERE id = ?', id);
  },
};

export const notes = {
  async create(title: string, body: string, documentId?: number, restricted = false) {
    const timestamp = now();
    const result = await (await database()).runAsync(
      'INSERT INTO notes (title, body, document_id, restricted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
      title, body, documentId ?? null, restricted ? 1 : 0, timestamp, timestamp);
    return Number(result.lastInsertRowId);
  },
  async list(): Promise<NoteRow[]> {
    return (await (await database()).getAllAsync<{ id: number; title: string; body: string; documentId: number | null; restricted: number; createdAt: number; updatedAt: number }>(
      'SELECT id, title, body, document_id AS documentId, restricted, created_at AS createdAt, updated_at AS updatedAt FROM notes ORDER BY updated_at DESC'))
      .map((row) => ({ ...row, restricted: row.restricted === 1 }));
  },
  async update(id: number, title: string, body: string) {
    await (await database()).runAsync('UPDATE notes SET title = ?, body = ?, updated_at = ? WHERE id = ?', title, body, now(), id);
  },
  async remove(id: number) {
    await (await database()).runAsync('DELETE FROM notes WHERE id = ?', id);
  },
};

export const flashcards = {
  async create(deck: string, front: string, back: string) {
    const result = await (await database()).runAsync(
      'INSERT INTO flashcards (deck, front, back, created_at) VALUES (?, ?, ?, ?)', deck, front, back, now());
    return Number(result.lastInsertRowId);
  },
  async list(): Promise<FlashcardRow[]> {
    return (await database()).getAllAsync<FlashcardRow>('SELECT id, deck, front, back, created_at AS createdAt FROM flashcards ORDER BY deck, id');
  },
  async remove(id: number) {
    await (await database()).runAsync('DELETE FROM flashcards WHERE id = ?', id);
  },
};

export const quizItems = {
  async create(deck: string, question: string, answer: string) {
    const result = await (await database()).runAsync(
      'INSERT INTO quiz_items (deck, question, answer, created_at) VALUES (?, ?, ?, ?)', deck, question, answer, now());
    return Number(result.lastInsertRowId);
  },
  async list(): Promise<QuizItemRow[]> {
    return (await database()).getAllAsync<QuizItemRow>('SELECT id, deck, question, answer, created_at AS createdAt FROM quiz_items ORDER BY deck, id');
  },
  async remove(id: number) {
    await (await database()).runAsync('DELETE FROM quiz_items WHERE id = ?', id);
  },
};

type Database = Awaited<ReturnType<typeof database>>;

async function insertMessage(db: Database, chatId: number, input: Omit<MessageRow, 'id'>): Promise<number> {
  const result = await db.runAsync(
    'INSERT INTO messages (chat_id, role, content, state, model, destination, restricted, evidence, retrieved, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    chatId, input.role, input.content, input.state, input.model, input.destination, input.restricted ? 1 : 0,
    JSON.stringify(input.evidence ?? []), JSON.stringify(input.retrieved ?? []), input.createdAt);
  return Number(result.lastInsertRowId);
}

export const messages = {
  async add(chatId: number, input: Omit<MessageRow, 'id'>) {
    return insertMessage(await database(), chatId, input);
  },
  async addMany(chatId: number, inputs: readonly Omit<MessageRow, 'id'>[]): Promise<number[]> {
    const db = await database();
    const ids: number[] = [];
    await db.withTransactionAsync(async () => {
      for (const input of inputs) ids.push(await insertMessage(db, chatId, input));
    });
    return ids;
  },
  async updateContent(id: number, content: string, state: MessageRow['state'], extra?: { model?: string; destination?: string; restricted?: boolean; evidence?: Evidence[] }) {
    await (await database()).runAsync(
      'UPDATE messages SET content = ?, state = ?, model = COALESCE(?, model), destination = COALESCE(?, destination), restricted = COALESCE(?, restricted), evidence = COALESCE(?, evidence) WHERE id = ?',
      content, state, extra?.model ?? null, extra?.destination ?? null,
      extra?.restricted === undefined ? null : extra.restricted ? 1 : 0,
      extra?.evidence === undefined ? null : JSON.stringify(extra.evidence), id);
  },
  async deleteFrom(chatId: number, id: number) {
    await (await database()).runAsync('DELETE FROM messages WHERE chat_id = ? AND id >= ?', chatId, id);
  },
  async get(id: number) {
    const row = await (await database()).getFirstAsync<RawMessage>('SELECT id, role, content, state, model, destination, restricted, evidence, retrieved, created_at AS createdAt FROM messages WHERE id = ?', id);
    return row ? toMessage(row) : undefined;
  },
};

export const models = {
  async install(input: StoredModel) {
    await (await database()).runAsync(
      'INSERT INTO models (id, purpose, path, sha256, size, installed_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET purpose=excluded.purpose, path=excluded.path, sha256=excluded.sha256, size=excluded.size, installed_at=excluded.installed_at',
      input.id, input.purpose, input.path, input.sha256, input.size, input.installedAt);
  },
  async remove(id: string) {
    const db = await database();
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM embeddings WHERE model_id = ?', id);
      await db.runAsync('DELETE FROM models WHERE id = ?', id);
    });
  },
  async list(): Promise<StoredModel[]> {
    const rows = await (await database()).getAllAsync<Omit<StoredModel, 'installedAt'> & { installed_at: number }>(
      'SELECT id, purpose, path, sha256, size, installed_at FROM models');
    return rows.map(({ installed_at, ...row }) => ({ ...row, installedAt: installed_at }));
  },
  async get(id: string) {
    return (await models.list()).find((row) => row.id === id);
  },
};

export const providers = {
  async save(input: ProviderConfig) {
    await (await database()).runAsync(
      'INSERT INTO providers (id, kind, format, label, base_url, model, api_key_ref) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET kind=excluded.kind, format=excluded.format, label=excluded.label, base_url=excluded.base_url, model=excluded.model, api_key_ref=excluded.api_key_ref',
      'active', input.kind, input.format, input.label, input.baseUrl, input.model, input.apiKeyRef);
  },
  async get(): Promise<ProviderConfig | undefined> {
    const row = await (await database()).getFirstAsync<ProviderConfig>(
      'SELECT kind, format, label, base_url AS baseUrl, model, api_key_ref AS apiKeyRef FROM providers WHERE id = ?', 'active');
    return row ?? undefined;
  },
  async clear() {
    await (await database()).runAsync('DELETE FROM providers WHERE id = ?', 'active');
  },
};

export const chunks = {
  async replace(documentId: number, list: readonly Chunk[], chunker: string, revision: number) {
    const db = await database();
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM chunks WHERE document_id = ?', documentId);
      for (const chunk of list) {
        await db.runAsync('INSERT INTO chunks (document_id, seq, locator, text, chunker, revision) VALUES (?, ?, ?, ?, ?, ?)',
          documentId, chunk.seq, chunk.locator, chunk.text, chunker, revision);
      }
    });
  },
  async documentChunks(documentId: number) {
    return (await database()).getAllAsync<{ chunkId: number; seq: number; locator: number; text: string }>(
      'SELECT id AS chunkId, seq, locator, text FROM chunks WHERE document_id = ? ORDER BY seq', documentId);
  },
  async staleDocuments(chunker: string) {
    return (await database()).getAllAsync<{ id: number }>(staleChunkDocumentsQuery, chunker);
  },
  async count(documentId: number) {
    const row = await (await database()).getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM chunks WHERE document_id = ?', documentId);
    return row?.count ?? 0;
  },
  async embeddedCount(documentId: number, modelId: string) {
    const row = await (await database()).getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM embeddings e JOIN chunks c ON c.id = e.chunk_id WHERE c.document_id = ? AND e.model_id = ?', documentId, modelId);
    return row?.count ?? 0;
  },
  async missingEmbeddings(modelId: string, dim: number) {
    return (await database()).getAllAsync<{ chunkId: number; text: string }>(missingEmbeddingsQuery, modelId, dim);
  },
  async keywordSearch(match: string, scopeIds: readonly number[]) {
    const { sql, params } = searchChunksQuery(match, scopeIds);
    return (await database()).getAllAsync<{ chunkId: number; documentId: number; documentName: string; revision: number; locator: number; text: string }>(sql, ...params);
  },
  async chunkText(chunkId: number) {
    return (await database()).getFirstAsync<{ text: string; locator: number; revision: number }>(
      'SELECT text, locator, revision FROM chunks WHERE id = ?', chunkId);
  },
};

export const embeddings = {
  async upsert(chunkId: number, modelId: string, dim: number, vector: Float32Array) {
    const bytes = new Uint8Array(vector.buffer, vector.byteOffset, vector.byteLength);
    await (await database()).runAsync(embeddingsUpsertQuery, chunkId, modelId, dim, bytes);
  },
  async load(modelId: string, dim: number, scopeIds: readonly number[]) {
    const filter = scopeIds.length === 0 ? '' : ` AND c.document_id IN (${scopeIds.map(() => '?').join(', ')})`;
    const rows = await (await database()).getAllAsync<{ chunkId: number; documentId: number; vector: Uint8Array }>(
      `${embeddingsQuery}${filter}`, modelId, dim, ...scopeIds);
    return rows.map((row) => {
      const bytes = new Uint8Array(row.vector);
      const vector = new Float32Array(bytes.buffer, 0, Math.floor(bytes.byteLength / 4));
      return { chunkId: row.chunkId, documentId: row.documentId, vector };
    });
  },
  async count(modelId: string, dim: number, scopeIds: readonly number[]) {
    const filter = scopeIds.length === 0 ? '' : ` AND c.document_id IN (${scopeIds.map(() => '?').join(', ')})`;
    const row = await (await database()).getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) AS count FROM embeddings e JOIN chunks c ON c.id = e.chunk_id
       WHERE e.model_id = ? AND e.dim = ?${filter}`, modelId, dim, ...scopeIds);
    return row?.count ?? 0;
  },
  async nativeSearch(input: { modelId: string; dim: number; vector: Float32Array; scopeIds: readonly number[]; maxDistance: number; limit: number }) {
    const db = await database();
    const bytes = new Uint8Array(input.vector.buffer, input.vector.byteOffset, input.vector.byteLength);
    const batches = input.scopeIds.length === 0 ? [[]] : scopeBatches(input.scopeIds);
    const rows: { chunkId: number; documentId: number; distance: number }[] = [];
    for (const scopeIds of batches) {
      rows.push(...await db.getAllAsync<{ chunkId: number; documentId: number; distance: number }>(
        nativeVectorSearchQuery(scopeIds),
        bytes, input.modelId, input.dim, ...scopeIds, input.maxDistance, input.limit));
    }
    return rows
      .sort((a, b) => a.distance - b.distance || a.chunkId - b.chunkId)
      .slice(0, input.limit);
  },
};

export const audit = {
  async add(input: { destination: string; providerLabel?: string | null; model?: string | null; digest?: string | null; outcome: OutboundOutcome; status?: number | null }) {
    const db = await database();
    await db.runAsync(
      'INSERT INTO outbound_log (destination, provider_label, model, digest, outcome, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      input.destination, input.providerLabel ?? null, input.model ?? null, input.digest ? input.digest.slice(0, 16) : null, input.outcome, input.status ?? null, now());
    await db.runAsync('DELETE FROM outbound_log WHERE id NOT IN (SELECT id FROM outbound_log ORDER BY id DESC LIMIT 500)');
  },
  async list(limit = 100): Promise<OutboundRow[]> {
    return (await database()).getAllAsync<OutboundRow>(outboundLogQuery, limit);
  },
  async clear() {
    await (await database()).runAsync('DELETE FROM outbound_log');
  },
};

type RawPersona = Omit<PersonaRow, 'restricted'> & { restricted: number };
type RawMemory = Omit<MemoryRow, 'restricted'> & { restricted: number };

export const personas = {
  async create(name: string, body: string, restricted = true) {
    const result = await (await database()).runAsync(
      'INSERT INTO personas (name, body, restricted, created_at) VALUES (?, ?, ?, ?)', name, body, restricted ? 1 : 0, now());
    return Number(result.lastInsertRowId);
  },
  async list(): Promise<PersonaRow[]> {
    return (await (await database()).getAllAsync<RawPersona>(personaListQuery))
      .map((row) => ({ ...row, restricted: row.restricted === 1 }));
  },
  async get(id: number) {
    const row = await (await database()).getFirstAsync<RawPersona>(
      'SELECT id, name, body, restricted, created_at AS createdAt FROM personas WHERE id = ?', id);
    return row ? { ...row, restricted: row.restricted === 1 } : null;
  },
  async update(id: number, name: string, body: string, restricted: boolean) {
    await (await database()).runAsync('UPDATE personas SET name = ?, body = ?, restricted = ? WHERE id = ?', name, body, restricted ? 1 : 0, id);
  },
  async remove(id: number) {
    await (await database()).runAsync('DELETE FROM personas WHERE id = ?', id);
  },
};

export const memories = {
  async create(body: string, restricted = true) {
    const result = await (await database()).runAsync(
      'INSERT INTO memories (body, restricted, created_at) VALUES (?, ?, ?)', body, restricted ? 1 : 0, now());
    return Number(result.lastInsertRowId);
  },
  async list(): Promise<MemoryRow[]> {
    return (await (await database()).getAllAsync<RawMemory>(memoryListQuery))
      .map((row) => ({ ...row, restricted: row.restricted === 1 }));
  },
  async update(id: number, body: string, restricted: boolean) {
    await (await database()).runAsync('UPDATE memories SET body = ?, restricted = ? WHERE id = ?', body, restricted ? 1 : 0, id);
  },
  async remove(id: number) {
    await (await database()).runAsync('DELETE FROM memories WHERE id = ?', id);
  },
};

export const stats = {
  async storage() {
    return (await database()).getFirstAsync<{ documents: number; chunks: number; chats: number; messages: number }>(storageQuery) ??
      { documents: 0, chunks: 0, chats: 0, messages: 0 };
  },
};
