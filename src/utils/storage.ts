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

function drawToJpegDataUrl(
  source: CanvasImageSource,
  rawW: number,
  rawH: number,
  maxDim: number,
  quality: number
): string {
  let width = rawW;
  let height = rawH;
  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.max(1, Math.round((height / width) * maxDim));
      width = maxDim;
    } else {
      width = Math.max(1, Math.round((width / height) * maxDim));
      height = maxDim;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Не вдалося створити полотно для стискання фото');
  ctx.drawImage(source, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Не вдалося прочитати файл'));
    reader.readAsDataURL(file);
  });
}

export async function compressImageFile(file: File, maxDim = 760, quality = 0.78): Promise<string> {
  // Fast low-memory path via ObjectURL (much safer on mobile phones for big camera shots)
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = objectUrl;
    });
    return drawToJpegDataUrl(img, img.naturalWidth || img.width, img.naturalHeight || img.height, maxDim, quality);
  } catch {
    // Fallback via createImageBitmap when available (handles some mobile orientation/formats better)
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file);
        try {
          return drawToJpegDataUrl(bitmap, bitmap.width, bitmap.height, maxDim, quality);
        } finally {
          bitmap.close();
        }
      } catch {
        // continue to dataURL fallback
      }
    }
    // Last fallback: if it's already a small browser-supported image, store directly
    if (file.size <= 2.5 * 1024 * 1024 && file.type.startsWith('image/')) {
      return readAsDataUrl(file);
    }
    throw new Error('Цей формат або розмір фото не підтримується (спробуй JPG/PNG/WebP).');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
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
