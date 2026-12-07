import { wipeWorkspace, WorkspaceError } from './open';
import { bookmarks, chunks, chats, collections, documents, embeddings, flashcards, highlights, messages, models, notes, prompts, providers, quizItems, settings, stats } from './repositories';

export { WorkspaceError, wipeWorkspace };
export type { BookmarkRow, ChatRow, CollectionRow, DocumentRow, DocumentStatus, FlashcardRow, HighlightRow, MessageRow, NoteRow, PromptRow, ProviderConfig, QuizItemRow, StoredModel } from './repositories';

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
