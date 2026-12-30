import { AppSettings, CanItem } from '../types';
import { DEFAULT_SETTINGS, SEED_CANS } from '../data/seed';
import { getEnvSupabaseDefaults } from './supabaseSync';

const DB_NAME = 'energocat_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const CANS_KEY = 'cans';
const SETTINGS_KEY = 'settings';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
  } catch {
    const raw = localStorage.getItem(`energocat_${key}`);
    return raw ? (JSON.parse(raw) as T) : undefined;
  }
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    localStorage.setItem(`energocat_${key}`, JSON.stringify(value));
  }
}

export async function loadCans(): Promise<CanItem[]> {
  const stored = await idbGet<CanItem[]>(CANS_KEY);
  if (stored && Array.isArray(stored)) return stored;
  await idbSet(CANS_KEY, SEED_CANS);
  return SEED_CANS;
}

export async function saveCans(cans: CanItem[]): Promise<void> {
  await idbSet(CANS_KEY, cans);
}

export async function loadSettings(): Promise<AppSettings> {
  const envDefaults = getEnvSupabaseDefaults();
  const hasEnv = Boolean(envDefaults.url && envDefaults.anonKey);
  const stored = await idbGet<Partial<AppSettings>>(SETTINGS_KEY);
  if (!stored) {
    const fresh: AppSettings = {
      ...DEFAULT_SETTINGS,
      supabase: {
        ...DEFAULT_SETTINGS.supabase,
        ...(hasEnv ? { url: envDefaults.url, anonKey: envDefaults.anonKey, enabled: true } : {}),
      },
    };
    await idbSet(SETTINGS_KEY, fresh);
    return fresh;
  }
  const userHadCustomCreds = Boolean(stored.supabase?.url?.trim() && stored.supabase?.anonKey?.trim());
  const mergedUrl = stored.supabase?.url?.trim() || envDefaults.url;
  const mergedKey = stored.supabase?.anonKey?.trim() || envDefaults.anonKey;
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    mascotAction: stored.mascotAction ?? DEFAULT_SETTINGS.mascotAction,
    mascotEmotion: stored.mascotEmotion ?? DEFAULT_SETTINGS.mascotEmotion,
    lastVisitedAt: stored.lastVisitedAt ?? DEFAULT_SETTINGS.lastVisitedAt,
    devMode: Boolean(stored.devMode),
    mascotEquipped: {
      ...DEFAULT_SETTINGS.mascotEquipped,
      ...(stored.mascotEquipped ?? {}),
    },
    theme: {
      ...DEFAULT_SETTINGS.theme,
      ...(stored.theme ?? {}),
    },
    supabase: {
      ...DEFAULT_SETTINGS.supabase,
      ...(stored.supabase ?? {}),
      url: mergedUrl,
      anonKey: mergedKey,
      enabled: userHadCustomCreds ? Boolean(stored.supabase?.enabled) : hasEnv ? true : Boolean(stored.supabase?.enabled),
    },
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await idbSet(SETTINGS_KEY, settings);
}

export function compressImageFile(file: File, maxDim = 900, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height / width) * maxDim);
            width = maxDim;
          } else {
            width = Math.round((width / height) * maxDim);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Не вдалося обробити зображення'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Не вдалося прочитати файл'));
    reader.readAsDataURL(file);
  });
}

export function exportBackupJson(cans: CanItem[], settings: AppSettings): void {
  const payload = {
    app: 'ЕнергоКіт',
    version: 1,
    exportedAt: new Date().toISOString(),
    cans,
    settings,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `energocat-backup-${dateStr}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
