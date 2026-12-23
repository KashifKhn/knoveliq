export const workspaceSchema = `
  BEGIN IMMEDIATE;
  CREATE TABLE preferences (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  CREATE TABLE documents (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    body TEXT NOT NULL,
    original BLOB NOT NULL,
    hash TEXT NOT NULL UNIQUE
  );
  CREATE VIRTUAL TABLE document_search USING fts5(
    name, body, content='documents', content_rowid='id', tokenize='unicode61'
  );
  CREATE TRIGGER documents_insert AFTER INSERT ON documents BEGIN
    INSERT INTO document_search(rowid, name, body) VALUES (new.id, new.name, new.body);
  END;
  CREATE TRIGGER documents_delete AFTER DELETE ON documents BEGIN
    INSERT INTO document_search(document_search, rowid, name, body) VALUES ('delete', old.id, old.name, old.body);
  END;
  PRAGMA user_version = 1;
  COMMIT;
`;

export const collectionsSchema = `
  BEGIN IMMEDIATE;
  ALTER TABLE documents ADD COLUMN local_only INTEGER NOT NULL DEFAULT 0;
  CREATE TABLE collections (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    local_only INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE memberships (
    collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    UNIQUE (collection_id, document_id)
  );
  CREATE TABLE chats (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    mode TEXT NOT NULL DEFAULT 'general',
    model_id TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE chat_scopes (
    chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    document_id INTEGER REFERENCES documents(id) ON DELETE CASCADE,
    collection_id INTEGER REFERENCES collections(id) ON DELETE CASCADE,
    UNIQUE (chat_id, document_id, collection_id)
  );
  CREATE TABLE messages (
    id INTEGER PRIMARY KEY,
    chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    state TEXT NOT NULL,
    model TEXT,
    destination TEXT,
    restricted INTEGER NOT NULL DEFAULT 0,
    evidence TEXT NOT NULL DEFAULT '[]',
    created_at INTEGER NOT NULL
  );
  CREATE INDEX messages_chat ON messages(chat_id, id);
  CREATE TABLE models (
    id TEXT PRIMARY KEY,
    purpose TEXT NOT NULL,
    path TEXT NOT NULL,
    sha256 TEXT NOT NULL,
    size INTEGER NOT NULL,
    installed_at INTEGER NOT NULL
  );
  CREATE TABLE providers (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    label TEXT NOT NULL,
    base_url TEXT NOT NULL,
    model TEXT NOT NULL,
    api_key_ref TEXT NOT NULL
  );
  CREATE TABLE chunks (
    id INTEGER PRIMARY KEY,
    document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    seq INTEGER NOT NULL,
    locator INTEGER NOT NULL,
    text TEXT NOT NULL,
    chunker TEXT NOT NULL,
    UNIQUE (document_id, seq)
  );
  CREATE INDEX chunks_document ON chunks(document_id, seq);
  CREATE VIRTUAL TABLE chunk_search USING fts5(text, content='chunks', content_rowid='id', tokenize='unicode61');
  CREATE TRIGGER chunks_insert AFTER INSERT ON chunks BEGIN
    INSERT INTO chunk_search(rowid, text) VALUES (new.id, new.text);
  END;
  CREATE TRIGGER chunks_delete AFTER DELETE ON chunks BEGIN
    INSERT INTO chunk_search(chunk_search, rowid, text) VALUES ('delete', old.id, old.text);
  END;
  CREATE TABLE embeddings (
    chunk_id INTEGER PRIMARY KEY REFERENCES chunks(id) ON DELETE CASCADE,
    model_id TEXT NOT NULL,
    dim INTEGER NOT NULL,
    vector BLOB NOT NULL
  );
  PRAGMA user_version = 2;
  COMMIT;
`;

export const documentFormatSchema = `
  BEGIN IMMEDIATE;
  ALTER TABLE documents ADD COLUMN mime TEXT NOT NULL DEFAULT 'text/plain';
  PRAGMA user_version = 3;
  COMMIT;
`;

export const chatOrganizationSchema = `
  BEGIN IMMEDIATE;
  ALTER TABLE chats ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE chats ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
  PRAGMA user_version = 4;
  COMMIT;
`;

export const bookmarksSchema = `
  BEGIN IMMEDIATE;
  CREATE TABLE bookmarks (
    id INTEGER PRIMARY KEY,
    document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    locator INTEGER NOT NULL,
    excerpt TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX bookmarks_document ON bookmarks(document_id, locator);
  PRAGMA user_version = 5;
  COMMIT;
`;

export const studySchema = `
  BEGIN IMMEDIATE;
  CREATE TABLE highlights (
    id INTEGER PRIMARY KEY,
    document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    start INTEGER NOT NULL,
    finish INTEGER NOT NULL,
    excerpt TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX highlights_document ON highlights(document_id, start);
  CREATE TABLE prompts (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE notes (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    document_id INTEGER REFERENCES documents(id) ON DELETE SET NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE flashcards (
    id INTEGER PRIMARY KEY,
    deck TEXT NOT NULL,
    front TEXT NOT NULL,
    back TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE quiz_items (
    id INTEGER PRIMARY KEY,
    deck TEXT NOT NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  PRAGMA user_version = 6;
  COMMIT;
`;

export const revisionsSchema = `
  BEGIN IMMEDIATE;
  ALTER TABLE documents ADD COLUMN revision INTEGER NOT NULL DEFAULT 1;
  CREATE TABLE document_revisions (
    id INTEGER PRIMARY KEY,
    document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    revision INTEGER NOT NULL,
    body TEXT NOT NULL,
    original BLOB NOT NULL,
    hash TEXT NOT NULL,
    mime TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    UNIQUE (document_id, revision)
  );
  PRAGMA user_version = 7;
  COMMIT;
`;

export const documentSearchSyncSchema = `
  BEGIN IMMEDIATE;
  CREATE TRIGGER documents_update AFTER UPDATE ON documents BEGIN
    INSERT INTO document_search(document_search, rowid, name, body) VALUES ('delete', old.id, old.name, old.body);
    INSERT INTO document_search(rowid, name, body) VALUES (new.id, new.name, new.body);
  END;
  INSERT INTO document_search(document_search) VALUES ('rebuild');
  PRAGMA user_version = 8;
  COMMIT;
`;

export const auditSchema = `
  BEGIN IMMEDIATE;
  CREATE TABLE outbound_log (
    id INTEGER PRIMARY KEY,
    destination TEXT NOT NULL,
    provider_label TEXT,
    model TEXT,
    digest TEXT,
    outcome TEXT NOT NULL,
    status INTEGER,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX outbound_log_created ON outbound_log(created_at DESC);
  PRAGMA user_version = 9;
  COMMIT;
`;

export const personasSchema = `
  BEGIN IMMEDIATE;
  CREATE TABLE personas (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  ALTER TABLE chats ADD COLUMN persona_id INTEGER REFERENCES personas(id) ON DELETE SET NULL;
  PRAGMA user_version = 10;
  COMMIT;
`;

export const memorySchema = `
  BEGIN IMMEDIATE;
  CREATE TABLE memories (
    id INTEGER PRIMARY KEY,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  PRAGMA user_version = 11;
  COMMIT;
`;

export const retrievedSourcesSchema = `
  BEGIN IMMEDIATE;
  ALTER TABLE messages ADD COLUMN retrieved TEXT NOT NULL DEFAULT '[]';
  PRAGMA user_version = 12;
  COMMIT;
`;

export const revisionTimestampsSchema = `
  BEGIN IMMEDIATE;
  ALTER TABLE documents ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE documents ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0;
  UPDATE documents SET
    created_at = COALESCE((SELECT MIN(created_at) FROM document_revisions WHERE document_id = documents.id), CAST(strftime('%s','now') AS INTEGER) * 1000),
    updated_at = COALESCE((SELECT MAX(created_at) FROM document_revisions WHERE document_id = documents.id), CAST(strftime('%s','now') AS INTEGER) * 1000);
  PRAGMA user_version = 13;
  COMMIT;
`;

export const chunkSearchSyncSchema = `
  BEGIN IMMEDIATE;
  CREATE TRIGGER chunks_update AFTER UPDATE ON chunks BEGIN
    INSERT INTO chunk_search(chunk_search, rowid, text) VALUES ('delete', old.id, old.text);
    INSERT INTO chunk_search(rowid, text) VALUES (new.id, new.text);
  END;
  INSERT INTO chunk_search(chunk_search) VALUES ('rebuild');
  PRAGMA user_version = 14;
  COMMIT;
`;

export const embeddingVersionSchema = `
  BEGIN IMMEDIATE;
  CREATE TABLE embeddings_v15 (
    chunk_id INTEGER NOT NULL REFERENCES chunks(id) ON DELETE CASCADE,
    model_id TEXT NOT NULL,
    dim INTEGER NOT NULL,
    vector BLOB NOT NULL,
    PRIMARY KEY (chunk_id, model_id)
  );
  INSERT INTO embeddings_v15 (chunk_id, model_id, dim, vector) SELECT chunk_id, model_id, dim, vector FROM embeddings;
  DROP TABLE embeddings;
  ALTER TABLE embeddings_v15 RENAME TO embeddings;
  CREATE INDEX embeddings_model ON embeddings(model_id);
  PRAGMA user_version = 15;
  COMMIT;
`;

export const chatBranchSchema = `
  BEGIN IMMEDIATE;
  ALTER TABLE chats ADD COLUMN source_chat_id INTEGER;
  ALTER TABLE chats ADD COLUMN source_message_id INTEGER;
  PRAGMA user_version = 16;
  COMMIT;
`;

export const chunkRevisionSchema = `
  BEGIN IMMEDIATE;
  ALTER TABLE chunks ADD COLUMN revision INTEGER NOT NULL DEFAULT 1;
  UPDATE chunks SET revision = COALESCE(
    (SELECT d.revision FROM documents d WHERE d.id = chunks.document_id), 1);
  PRAGMA user_version = 17;
  COMMIT;
`;

export const derivativeProvenanceSchema = `
  BEGIN IMMEDIATE;
  ALTER TABLE notes ADD COLUMN restricted INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE memories ADD COLUMN restricted INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE personas ADD COLUMN restricted INTEGER NOT NULL DEFAULT 1;
  PRAGMA user_version = 18;
  COMMIT;
`;

export const providerFormatSchema = `
  BEGIN IMMEDIATE;
  ALTER TABLE providers ADD COLUMN format TEXT NOT NULL DEFAULT 'openai';
  PRAGMA user_version = 19;
  COMMIT;
`;

export const migrations: readonly string[] = [workspaceSchema, collectionsSchema, documentFormatSchema, chatOrganizationSchema, bookmarksSchema, studySchema, revisionsSchema, documentSearchSyncSchema, auditSchema, personasSchema, memorySchema, retrievedSourcesSchema, revisionTimestampsSchema, chunkSearchSyncSchema, embeddingVersionSchema, chatBranchSchema, chunkRevisionSchema, derivativeProvenanceSchema, providerFormatSchema];

export const memoryListQuery = `
  SELECT id, body, restricted, created_at AS createdAt FROM memories ORDER BY created_at DESC`;

export const outboundLogQuery = `
  SELECT id, destination, provider_label AS providerLabel, model, digest, outcome, status, created_at AS createdAt
  FROM outbound_log ORDER BY id DESC LIMIT ?`;

export const personaListQuery = `
  SELECT id, name, body, restricted, created_at AS createdAt FROM personas ORDER BY created_at DESC`;

export const chatBranchSourceQuery = `
  SELECT title, mode, model_id AS modelId, persona_id AS personaId FROM chats WHERE id = ?`;

export const chatBranchFamilyQuery = `
  WITH RECURSIVE descendants(id) AS (
    SELECT id FROM chats WHERE id = ?
    UNION ALL
    SELECT c.id FROM chats c JOIN descendants d ON c.source_chat_id = d.id
  )
  SELECT c.id, c.title, c.mode, c.model_id AS modelId, c.updated_at AS updatedAt, c.source_message_id AS sourceMessageId,
    (SELECT COUNT(*) FROM messages m WHERE m.chat_id = c.id) AS messageCount,
    (SELECT content FROM messages m WHERE m.chat_id = c.id ORDER BY m.id DESC LIMIT 1) AS lastMessage
  FROM chats c JOIN descendants d ON d.id = c.id
  ORDER BY c.id`;

export const chatForkMessageQuery = `
  SELECT content FROM messages WHERE id = ?`;

export const chatBranchMessagesQuery = `
  INSERT INTO messages (chat_id, role, content, state, model, destination, restricted, evidence, retrieved, created_at)
  SELECT ?, role, content, state, model, destination, restricted, evidence, retrieved, created_at
  FROM messages WHERE chat_id = ? AND id <= ? ORDER BY id`;

export const searchDocuments = `
  SELECT rowid AS id, name, snippet(document_search, -1, '', '', '…', 20) AS excerpt
  FROM document_search WHERE document_search MATCH ? ORDER BY rank, rowid DESC LIMIT 50
`;

export const documentRevisionUpdateQuery = `
  UPDATE documents SET body = ?, original = ?, hash = ?, mime = ?, revision = ?, updated_at = ?,
    local_only = CASE WHEN ? = 1 THEN 1 ELSE local_only END
  WHERE id = ?`;

export const staleChunkDocumentsQuery = `
  SELECT id FROM documents WHERE NOT EXISTS (SELECT 1 FROM chunks c WHERE c.document_id = documents.id)
  UNION
  SELECT DISTINCT document_id AS id FROM chunks WHERE chunker <> ?
  ORDER BY id`;

const chunkColumns = 'c.id AS chunkId, c.document_id AS documentId, d.name AS documentName, c.revision AS revision, c.locator AS locator, c.text AS text';

export function searchChunksQuery(match: string, scopeIds: readonly number[]): { sql: string; params: (string | number)[] } {
  const filter = scopeIds.length === 0 ? '' : ` AND c.document_id IN (${scopeIds.map(() => '?').join(', ')})`;
  return {
    sql: `SELECT ${chunkColumns} FROM chunk_search f JOIN chunks c ON c.id = f.rowid JOIN documents d ON d.id = c.document_id WHERE chunk_search MATCH ?${filter} ORDER BY rank LIMIT 12`,
    params: [match, ...scopeIds],
  };
}

export function restrictedDocumentsQuery(ids: readonly number[]): { sql: string; params: number[] } {
  const placeholders = ids.map(() => '?').join(', ');
  return {
    sql: `SELECT DISTINCT d.id FROM documents d
      LEFT JOIN memberships m ON m.document_id = d.id
      LEFT JOIN collections c ON c.id = m.collection_id
      WHERE d.id IN (${placeholders}) AND (d.local_only = 1 OR c.local_only = 1)`,
    params: [...ids],
  };
}

export const embeddingsQuery = `
  SELECT e.chunk_id AS chunkId, e.vector AS vector, c.document_id AS documentId
  FROM embeddings e JOIN chunks c ON c.id = e.chunk_id
  WHERE e.model_id = ? AND e.dim = ?`;

export const embeddingsUpsertQuery = `
  INSERT INTO embeddings (chunk_id, model_id, dim, vector) VALUES (?, ?, ?, ?)
  ON CONFLICT(chunk_id, model_id) DO UPDATE SET dim = excluded.dim, vector = excluded.vector`;

export const missingEmbeddingsQuery = `
  SELECT c.id AS chunkId, c.text AS text
  FROM chunks c LEFT JOIN embeddings e ON e.chunk_id = c.id AND e.model_id = ? AND e.dim = ?
  WHERE e.chunk_id IS NULL ORDER BY c.id`;

export const documentStatusQuery = `
  SELECT d.id, d.name, d.mime, d.revision, d.local_only AS localOnly,
    (SELECT COUNT(*) FROM chunks c WHERE c.document_id = d.id) AS chunks,
    (SELECT COUNT(*) FROM embeddings e JOIN chunks c2 ON c2.id = e.chunk_id
      WHERE c2.document_id = d.id AND e.model_id = ?) AS embedded
  FROM documents d ORDER BY d.id DESC LIMIT 200`;

export const collectionListQuery = `
  SELECT c.id, c.name, c.local_only AS localOnly, COUNT(m.document_id) AS documents
  FROM collections c LEFT JOIN memberships m ON m.collection_id = c.id
  GROUP BY c.id ORDER BY c.id DESC`;

export const chatListQuery = `
  SELECT c.id, c.title, c.mode, c.model_id AS modelId, c.persona_id AS personaId, c.updated_at AS updatedAt,
    c.pinned AS pinned, c.archived AS archived,
    (SELECT COUNT(*) FROM messages m WHERE m.chat_id = c.id) AS messageCount,
    (SELECT content FROM messages m WHERE m.chat_id = c.id ORDER BY m.id DESC LIMIT 1) AS lastMessage
  FROM chats c ORDER BY c.pinned DESC, c.updated_at DESC LIMIT 100`;

export const messageListQuery = `
  SELECT id, role, content, state, model, destination, restricted, evidence, retrieved, created_at AS createdAt
  FROM messages WHERE chat_id = ? ORDER BY id`;

export const documentScopeQuery = `
  SELECT document_id AS documentId FROM chat_scopes WHERE chat_id = ? AND document_id IS NOT NULL`;

export const collectionScopeQuery = `
  SELECT DISTINCT m.document_id AS documentId FROM chat_scopes s
  JOIN memberships m ON m.collection_id = s.collection_id
  WHERE s.chat_id = ? AND s.collection_id IS NOT NULL`;

export const chatScopeEntriesQuery = `
  SELECT document_id AS documentId, collection_id AS collectionId FROM chat_scopes WHERE chat_id = ?`;

export const storageQuery = `
  SELECT (SELECT COUNT(*) FROM documents) AS documents,
    (SELECT COUNT(*) FROM chunks) AS chunks,
    (SELECT COUNT(*) FROM chats) AS chats,
    (SELECT COUNT(*) FROM messages) AS messages`;

export const documentExportQuery = `
  SELECT id, name, mime, local_only AS localOnly, body FROM documents ORDER BY id`;

export const documentNameIndexQuery = `SELECT id, name, revision FROM documents`;

export const chatExportQuery = `
  SELECT id, title, mode, model_id AS modelId, persona_id AS personaId, updated_at AS updatedAt, pinned, archived
  FROM chats ORDER BY pinned DESC, updated_at DESC`;
