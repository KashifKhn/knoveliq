import { database } from '@/database/open';
import { enqueueWrite } from '@/database/write-queue';
import { prepareKeywordIndex, reindexEmbeddings } from '@/rag/indexer';
import { beginHeavyWork, endHeavyWork } from '@/resources/activity';
import { isBackup, type BackupData } from './model';
import { readBackupTables, restoreTables } from './tables';

export type { BackupData } from './model';
export type { BackupQuery, RestoreSql } from './tables';
export { readBackupTables, restoreTables } from './tables';

export type RestoreSummary = { documents: number; chats: number; messages: number; notes: number; prompts: number; cards: number; quiz: number; memories: number; personas: number };

export async function collectBackup(): Promise<BackupData> {
  beginHeavyWork();
  try {
    const db = await database();
    const tables = await readBackupTables(<T>(sql: string) => db.getAllAsync<T>(sql));
    return { magic: 'knoveliq-content-v1', createdAt: new Date().toISOString(), tables };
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
      await restoreTables((sql, ...params) => db.runAsync(sql, ...params), tables);
    }));

    const failedIndexes: number[] = [];
    for (const document of tables.documents) {
      try {
        await prepareKeywordIndex(document.id);
      } catch {
        failedIndexes.push(document.id);
      }
    }
    if (failedIndexes.length > 0) {
      throw new Error(`${failedIndexes.length} restored document${failedIndexes.length === 1 ? '' : 's'} could not be indexed. Re-index from Library.`);
    }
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
