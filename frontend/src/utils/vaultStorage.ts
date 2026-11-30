import * as SQLite from 'expo-sqlite';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

export type VaultDocument = {
  id: string;
  name: string;
  mimeType: string;
  uri: string;
  createdAt: string;
};

let databasePromise: Promise<SQLite.SQLiteDatabase> | undefined;
const WEB_DRAFT_PREFIX = 'pathready.applicationDraft.';

function parseDraft(raw: string) {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Saved application draft is invalid.');
  }
  return Object.fromEntries(
    Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
}

async function getDatabase() {
  databasePromise ??= SQLite.openDatabaseAsync('pathready-local.db').then(async (database) => {
    await database.execAsync(`
      CREATE TABLE IF NOT EXISTS vault_documents (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        mimeType TEXT NOT NULL,
        uri TEXT NOT NULL,
        createdAt TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS application_drafts (
        id TEXT PRIMARY KEY NOT NULL,
        draftData TEXT NOT NULL,
        updatedAt TEXT NOT NULL
      );
    `);
    return database;
  });
  return databasePromise;
}

export async function getApplicationDraft(id: string) {
  if (Platform.OS === 'web') {
    const raw = globalThis.localStorage?.getItem(`${WEB_DRAFT_PREFIX}${id}`);
    return raw ? parseDraft(raw) : null;
  }
  const database = await getDatabase();
  const record = await database.getFirstAsync<{ draftData: string }>(
    'SELECT draftData FROM application_drafts WHERE id = ?',
    id,
  );
  if (!record) return null;
  return parseDraft(record.draftData);
}

export async function saveApplicationDraft(id: string, values: Record<string, string>) {
  if (Platform.OS === 'web') {
    if (typeof globalThis.localStorage === 'undefined') {
      throw new Error('Local draft storage is unavailable in this browser.');
    }
    globalThis.localStorage.setItem(`${WEB_DRAFT_PREFIX}${id}`, JSON.stringify(values));
    return;
  }
  const database = await getDatabase();
  await database.runAsync(
    `INSERT INTO application_drafts (id, draftData, updatedAt) VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET draftData = excluded.draftData, updatedAt = excluded.updatedAt`,
    id,
    JSON.stringify(values),
    new Date().toISOString(),
  );
}

export async function listVaultDocuments() {
  const database = await getDatabase();
  return database.getAllAsync<VaultDocument>(
    'SELECT id, name, mimeType, uri, createdAt FROM vault_documents ORDER BY createdAt DESC',
  );
}

export async function addVaultDocument(
  sourceUri: string,
  name: string,
  mimeType: string,
) {
  const directory = new Directory(Paths.document, 'pathready-vault');
  directory.create({ idempotent: true, intermediates: true });

  const safeName = name.replace(/[^a-zA-Z0-9._-]/g, '_') || 'document';
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const destination = new File(directory, `${id}-${safeName}`);
  await new File(sourceUri).copy(destination);

  const document: VaultDocument = {
    id,
    name,
    mimeType,
    uri: destination.uri,
    createdAt: new Date().toISOString(),
  };
  const database = await getDatabase();
  await database.runAsync(
    'INSERT INTO vault_documents (id, name, mimeType, uri, createdAt) VALUES (?, ?, ?, ?, ?)',
    document.id,
    document.name,
    document.mimeType,
    document.uri,
    document.createdAt,
  );
  return document;
}

export async function exportLocalData() {
  if (Platform.OS === 'web') {
    const drafts: Record<string, Record<string, string>> = {};
    if (typeof globalThis.localStorage !== 'undefined') {
      for (let index = 0; index < globalThis.localStorage.length; index += 1) {
        const key = globalThis.localStorage.key(index);
        if (!key?.startsWith(WEB_DRAFT_PREFIX)) continue;
        const raw = globalThis.localStorage.getItem(key);
        if (raw) drafts[key.slice(WEB_DRAFT_PREFIX.length)] = parseDraft(raw);
      }
    }
    return { vaultDocuments: [], applicationDrafts: drafts };
  }
  const database = await getDatabase();
  const [vaultDocuments, draftRecords] = await Promise.all([
    listVaultDocuments(),
    database.getAllAsync<{ id: string; draftData: string; updatedAt: string }>(
      'SELECT id, draftData, updatedAt FROM application_drafts ORDER BY updatedAt DESC',
    ),
  ]);
  return {
    vaultDocuments: vaultDocuments.map(({ id, name, mimeType, createdAt }) => ({ id, name, mimeType, createdAt })),
    applicationDrafts: Object.fromEntries(draftRecords.map(({ id, draftData }) => [id, parseDraft(draftData)])),
  };
}

export async function removeVaultDocument(document: VaultDocument) {
  const file = new File(document.uri);
  if (file.exists) file.delete();
  const database = await getDatabase();
  await database.runAsync('DELETE FROM vault_documents WHERE id = ?', document.id);
}

export async function clearVaultDocuments() {
  if (Platform.OS === 'web') return;
  const documents = await listVaultDocuments();
  for (const document of documents) {
    await removeVaultDocument(document);
  }
}

export async function clearLocalPersonalData() {
  await clearVaultDocuments();
  if (Platform.OS === 'web') {
    if (typeof globalThis.localStorage !== 'undefined') {
      const keys = Array.from({ length: globalThis.localStorage.length }, (_, index) =>
        globalThis.localStorage.key(index)).filter(
        (key): key is string => Boolean(key?.startsWith(WEB_DRAFT_PREFIX)),
      );
      keys.forEach((key) => globalThis.localStorage.removeItem(key));
    }
    return;
  }
  const database = await getDatabase();
  await database.runAsync('DELETE FROM application_drafts');
  const cacheDirectory = new Directory(Paths.cache);
  for (const entry of cacheDirectory.list()) {
    if (entry.name.startsWith('pathready-data-export-')) entry.delete();
  }
}
