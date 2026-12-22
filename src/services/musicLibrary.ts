import { TrackItem } from '../types';

const DB_NAME = 'cardiag_music_db';
const DB_VERSION = 1;
const STORE_TRACKS = 'tracks';
const STORE_HANDLES = 'handles';
const FOLDER_KEY = 'music_folder';

export const AUDIO_EXT_REGEX = /\.(mp3|wav|ogg|m4a|aac|flac|wma|opus|3gp|webm)$/i;

interface StoredTrackRecord {
  id: string;
  title: string;
  artist: string;
  durationSec: number;
  blob: Blob;
  addedAt: number;
}

function openMusicDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_TRACKS)) {
        db.createObjectStore(STORE_TRACKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_HANDLES)) {
        db.createObjectStore(STORE_HANDLES);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open DB'));
  });
}

export async function saveTrackToLibrary(track: TrackItem, file: Blob): Promise<boolean> {
  try {
    const db = await openMusicDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_TRACKS, 'readwrite');
      const store = tx.objectStore(STORE_TRACKS);
      const record: StoredTrackRecord = {
        id: track.id,
        title: track.title,
        artist: track.artist,
        durationSec: track.durationSec,
        blob: file,
        addedAt: Date.now(),
      };
      store.put(record);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    });
  } catch {
    return false;
  }
}

export async function loadTracksFromLibrary(): Promise<TrackItem[]> {
  try {
    const db = await openMusicDb();
    const records: StoredTrackRecord[] = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_TRACKS, 'readonly');
      const store = tx.objectStore(STORE_TRACKS);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result || []) as StoredTrackRecord[]);
      req.onerror = () => reject(req.error);
    });
    db.close();

    records.sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0));
    return records.map((r) => ({
      id: r.id,
      title: r.title,
      artist: r.artist || 'حافظه ذخیره‌شده دستگاه',
      durationSec: r.durationSec || 240,
      source: 'local',
      url: URL.createObjectURL(r.blob),
    }));
  } catch {
    return [];
  }
}

export async function removeTrackFromLibrary(id: string): Promise<void> {
  try {
    const db = await openMusicDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_TRACKS, 'readwrite');
      tx.objectStore(STORE_TRACKS).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // ignore
  }
}

export async function clearLibraryTracks(): Promise<void> {
  try {
    const db = await openMusicDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_TRACKS, 'readwrite');
      tx.objectStore(STORE_TRACKS).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // ignore
  }
}

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && typeof (window as any).showDirectoryPicker === 'function';
}

async function saveFolderHandle(handle: any): Promise<void> {
  try {
    const db = await openMusicDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_HANDLES, 'readwrite');
      tx.objectStore(STORE_HANDLES).put(handle, FOLDER_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // ignore
  }
}

export async function loadSavedFolderHandle(): Promise<any | null> {
  try {
    const db = await openMusicDb();
    const handle = await new Promise<any>((resolve) => {
      const tx = db.transaction(STORE_HANDLES, 'readonly');
      const req = tx.objectStore(STORE_HANDLES).get(FOLDER_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
    db.close();
    return handle;
  } catch {
    return null;
  }
}

async function collectAudioFilesFromDir(dirHandle: any, out: File[], maxDepth = 4): Promise<void> {
  if (maxDepth < 0) return;
  for await (const entry of dirHandle.values()) {
    try {
      if (entry.kind === 'file') {
        if (AUDIO_EXT_REGEX.test(entry.name || '')) {
          const f: File = await entry.getFile();
          out.push(f);
        }
      } else if (entry.kind === 'directory') {
        await collectAudioFilesFromDir(entry, out, maxDepth - 1);
      }
    } catch {
      // skip unreadable file
    }
  }
}

export async function pickAndScanMusicFolder(): Promise<{ folderName: string; files: File[] } | null> {
  if (!supportsDirectoryPicker()) return null;
  const dirHandle = await (window as any).showDirectoryPicker({ mode: 'read' });
  await saveFolderHandle(dirHandle);
  const files: File[] = [];
  await collectAudioFilesFromDir(dirHandle, files, 4);
  return { folderName: dirHandle.name || 'پوشه موسیقی', files };
}

export async function rescanSavedMusicFolder(): Promise<{ folderName: string; files: File[] } | null> {
  const dirHandle = await loadSavedFolderHandle();
  if (!dirHandle) return null;
  try {
    const perm = await dirHandle.queryPermission({ mode: 'read' });
    if (perm !== 'granted') {
      const reqPerm = await dirHandle.requestPermission({ mode: 'read' });
      if (reqPerm !== 'granted') return null;
    }
    const files: File[] = [];
    await collectAudioFilesFromDir(dirHandle, files, 4);
    return { folderName: dirHandle.name || 'پوشه موسیقی', files };
  } catch {
    return null;
  }
}
