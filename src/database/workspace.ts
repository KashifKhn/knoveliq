import { closeWorkspace, createWorkspaceVault, removeWorkspaceVault, switchWorkspaceVault, wipeWorkspace, WorkspaceError } from './open';
import { activeVault, currentProviderKeyRef, listVaults, renameVault, type VaultMeta } from './vaults';
import { audit, bookmarks, chunks, chats, collections, documents, embeddings, flashcards, highlights, memories, messages, models, notes, personas, prompts, providers, quizItems, settings, stats } from './repositories';
import { enqueueWrite } from './write-queue';

export { WorkspaceError, wipeWorkspace, closeWorkspace };
export type { BookmarkRow, BranchFamily, BranchRow, ChatRow, CollectionRow, DocumentHistory, DocumentRow, DocumentStatus, FlashcardRow, HighlightRow, MemoryRow, MessageRow, NoteRow, OutboundOutcome, OutboundRow, PersonaRow, PromptRow, ProviderConfig, QuizItemRow, RevisionContent, RevisionSummary, StoredModel } from './repositories';
export type { VaultMeta } from './vaults';

type AsyncMethod = (...args: never[]) => Promise<unknown>;

function queuedModule<M extends Record<string, unknown>>(module: M, names: readonly (keyof M & string)[]): M {
  const copy = { ...module };
  for (const name of names) {
    const method = module[name];
    if (typeof method !== 'function') continue;
    copy[name] = ((...args: unknown[]) => enqueueWrite(() => (method as AsyncMethod)(...(args as never[])))) as M[keyof M & string];
  }
  return copy;
}

const queuedSettings = queuedModule(settings, ['save']);
const queuedDocuments = queuedModule(documents, ['import', 'setLocalOnly', 'delete', 'restoreRevision']);
const queuedCollections = queuedModule(collections, ['create', 'rename', 'setLocalOnly', 'delete', 'addDocument', 'removeDocument']);
const queuedChats = queuedModule(chats, ['create', 'touch', 'setModel', 'setPersona', 'branch', 'setPinned', 'setArchived', 'delete', 'setScope']);
const queuedMessages = queuedModule(messages, ['add', 'addMany', 'updateContent', 'deleteFrom']);
const queuedBookmarks = queuedModule(bookmarks, ['add', 'remove']);
const queuedHighlights = queuedModule(highlights, ['add', 'remove']);
const queuedPrompts = queuedModule(prompts, ['create', 'update', 'remove']);
const queuedNotes = queuedModule(notes, ['create', 'update', 'remove']);
const queuedFlashcards = queuedModule(flashcards, ['create', 'remove']);
const queuedQuiz = queuedModule(quizItems, ['create', 'remove']);
const queuedModels = queuedModule(models, ['install', 'remove']);
const queuedProviders = queuedModule(providers, ['save', 'clear']);
const queuedPersonas = queuedModule(personas, ['create', 'update', 'remove']);
const queuedMemories = queuedModule(memories, ['create', 'update', 'remove']);
const queuedAudit = queuedModule(audit, ['add', 'clear']);
const queuedChunks = queuedModule(chunks, ['replace']);
const queuedEmbeddings = queuedModule(embeddings, ['upsert']);

export const workspace = {
  ...queuedSettings,
  documents: queuedDocuments,
  collections: queuedCollections,
  chats: queuedChats,
  bookmarks: queuedBookmarks,
  highlights: queuedHighlights,
  prompts: queuedPrompts,
  notes: queuedNotes,
  flashcards: queuedFlashcards,
  quizItems: queuedQuiz,
  messages: queuedMessages,
  models: queuedModels,
  providers: queuedProviders,
  personas: queuedPersonas,
  memories: queuedMemories,
  audit: queuedAudit,
  chunks: queuedChunks,
  embeddings: queuedEmbeddings,
  stats,
  vaults: {
    list: listVaults,
    active: activeVault,
    create: createWorkspaceVault,
    switch: switchWorkspaceVault,
    remove: removeWorkspaceVault,
    rename: renameVault,
    providerKeyRef: currentProviderKeyRef,
  },
  wipe: () => enqueueWrite(() => wipeWorkspace()),
  importDocument: queuedDocuments.import,
  list: documents.list,
  open: documents.open,
  preferences: settings.all,
  savePreference: queuedSettings.save,
};
