import { wipeWorkspace, WorkspaceError } from './open';
import { audit, bookmarks, chunks, chats, collections, documents, embeddings, flashcards, highlights, memories, messages, models, notes, personas, prompts, providers, quizItems, settings, stats } from './repositories';

export { WorkspaceError, wipeWorkspace };
export type { BookmarkRow, BranchFamily, BranchRow, ChatRow, CollectionRow, DocumentHistory, DocumentRow, DocumentStatus, FlashcardRow, HighlightRow, MemoryRow, MessageRow, NoteRow, OutboundOutcome, OutboundRow, PersonaRow, PromptRow, ProviderConfig, QuizItemRow, RevisionContent, RevisionSummary, StoredModel } from './repositories';

export const workspace = {
  ...settings,
  documents,
  collections,
  chats,
  bookmarks,
  highlights,
  prompts,
  notes,
  flashcards,
  quizItems,
  messages,
  models,
  providers,
  personas,
  memories,
  audit,
  chunks,
  embeddings,
  stats,
  wipe: wipeWorkspace,
  importDocument: documents.import,
  list: documents.list,
  open: documents.open,
  preferences: settings.all,
  savePreference: settings.save,
};
