import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import { AppSettings, CanItem, SupabaseConfig } from '../types';

export const SUPABASE_SQL_SCHEMA = `-- ЕнергоКіт: готова схема бази даних Supabase (Postgres + RLS + Realtime)
-- Скопіюй ВСЕ це і натисни "Run" у SQL Editor твого Supabase проєкту

create table if not exists public.collections (
  id text primary key,
  name text not null default 'ЕнергоКіт',
  guest_token text not null,
  owner_email text not null,
  settings jsonb default '{}'::jsonb,
  updated_at timestamptz default now(),
  created_at timestamptz default now()
);

create table if not exists public.collection_members (
  id uuid default gen_random_uuid() primary key,
  collection_id text not null references public.collections(id) on delete cascade,
  email text not null,
  name text not null default '',
  role text not null check (role in ('owner', 'editor')),
  created_at timestamptz default now(),
  unique (collection_id, email)
);

create table if not exists public.cans (
  id text primary key,
  collection_id text not null references public.collections(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz default now()
);

-- Перевірка доступу редактора (без рекурсії в RLS)
create or replace function public.is_collection_editor(col_id text)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.collections c
    where c.id = col_id
      and lower(c.owner_email) = lower(coalesce(auth.jwt()->>'email', ''))
  ) or exists (
    select 1 from public.collection_members m
    where m.collection_id = col_id
      and lower(m.email) = lower(coalesce(auth.jwt()->>'email', ''))
      and m.role in ('owner', 'editor')
  );
$$;

-- Перевірка власника
create or replace function public.is_collection_owner(col_id text)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.collections c
    where c.id = col_id
      and lower(c.owner_email) = lower(coalesce(auth.jwt()->>'email', ''))
  );
$$;

alter table public.collections enable row level security;
alter table public.collection_members enable row level security;
alter table public.cans enable row level security;

-- Очищаємо старі політики, щоб скрипт можна було запускати повторно
drop policy if exists "Public read collections" on public.collections;
drop policy if exists "Auth insert collection" on public.collections;
drop policy if exists "Owner update collection" on public.collections;

drop policy if exists "Read members" on public.collection_members;
drop policy if exists "Owner manage members" on public.collection_members;

drop policy if exists "Public read cans by collection" on public.cans;
drop policy if exists "Editors can manage cans" on public.cans;

-- COLLECTIONS: усі можуть читати публічну інфу (назва/тема), змінювати — лише власник
create policy "Public read collections"
  on public.collections for select
  using (true);

create policy "Auth insert collection"
  on public.collections for insert
  to authenticated
  with check (lower(owner_email) = lower(auth.jwt()->>'email'));

create policy "Owner update collection"
  on public.collections for update
  to authenticated
  using (public.is_collection_owner(id))
  with check (public.is_collection_owner(id));

-- MEMBERS: редактори бачать список, додає/видаляє лише власник
create policy "Read members"
  on public.collection_members for select
  to authenticated
  using (public.is_collection_editor(collection_id));

create policy "Owner manage members"
  on public.collection_members for all
  to authenticated
  using (public.is_collection_owner(collection_id))
  with check (public.is_collection_owner(collection_id));

-- CANS: гості (anon) тільки дивляться, власник і запрошені друзі можуть додавати/редагувати/видаляти
create policy "Public read cans by collection"
  on public.cans for select
  using (true);

create policy "Editors can manage cans"
  on public.cans for all
  to authenticated
  using (public.is_collection_editor(collection_id))
  with check (public.is_collection_editor(collection_id));

-- Вмикаємо Realtime-оновлення між ПК і телефоном
alter publication supabase_realtime add table public.cans;
`;

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export function getEnvSupabaseDefaults(): { url: string; anonKey: string } {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  return {
    url: env.VITE_SUPABASE_URL?.trim() ?? '',
    anonKey: env.VITE_SUPABASE_ANON_KEY?.trim() ?? '',
  };
}

export function getSupabaseClient(cfg: SupabaseConfig): SupabaseClient | null {
  if (!cfg.enabled || !cfg.url.trim() || !cfg.anonKey.trim()) return null;
  const sig = `${cfg.url.trim()}|${cfg.anonKey.trim()}`;
  if (cachedClient && cachedKey === sig) return cachedClient;
  cachedClient = createClient(cfg.url.trim(), cfg.anonKey.trim(), {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  cachedKey = sig;
  return cachedClient;
}

export async function getCurrentCloudUser(cfg: SupabaseConfig): Promise<User | null> {
  const client = getSupabaseClient(cfg);
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user ?? null;
}

export async function signInWithEmailPassword(
  cfg: SupabaseConfig,
  email: string,
  password: string
): Promise<User> {
  const client = getSupabaseClient(cfg);
  if (!client) throw new Error('Спочатку введи URL і Anon Key Supabase та увімкни синхронізацію.');
  const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
  if (!data.user) throw new Error('Не вдалося увійти.');
  return data.user;
}

export async function signUpWithEmailPassword(
  cfg: SupabaseConfig,
  email: string,
  password: string
): Promise<{ user: User | null; needsConfirm: boolean }> {
  const client = getSupabaseClient(cfg);
  if (!client) throw new Error('Спочатку введи URL і Anon Key Supabase та увімкни синхронізацію.');
  const { data, error } = await client.auth.signUp({ email: email.trim(), password });
  if (error) throw error;
  return { user: data.user ?? null, needsConfirm: !data.session };
}

export async function sendMagicLink(cfg: SupabaseConfig, email: string): Promise<void> {
  const client = getSupabaseClient(cfg);
  if (!client) throw new Error('Спочатку введи URL і Anon Key Supabase та увімкни синхронізацію.');
  const { error } = await client.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: `${window.location.origin}${window.location.pathname}` },
  });
  if (error) throw error;
}

export async function signOutCloud(cfg: SupabaseConfig): Promise<void> {
  const client = getSupabaseClient(cfg);
  if (!client) return;
  await client.auth.signOut();
}

export async function testCloudConnection(cfg: SupabaseConfig): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient(cfg);
  if (!client) return { ok: false, message: 'Введи URL, Anon Key і постав галочку «Увімкнути».' };
  const { error } = await client.from('collections').select('id').limit(1);
  if (error) {
    if (error.message.includes('does not exist')) {
      return { ok: false, message: 'Підключення є, але SQL-схема ще не запущена в SQL Editor!' };
    }
    return { ok: false, message: `Помилка: ${error.message}` };
  }
  return { ok: true, message: 'Зв’язок із Supabase працює ідеально! ☁️✅' };
}

export async function ensureCollectionExists(
  client: SupabaseClient,
  settings: AppSettings,
  userEmail: string
): Promise<void> {
  const { supabase } = settings;
  const { data: existing, error: selErr } = await client
    .from('collections')
    .select('id, owner_email')
    .eq('id', supabase.collectionId)
    .maybeSingle();

  if (selErr) throw selErr;
  if (!existing) {
    const { error: insErr } = await client.from('collections').insert({
      id: supabase.collectionId,
      name: settings.collectionName,
      guest_token: supabase.guestToken,
      owner_email: userEmail.toLowerCase(),
      settings: {
        theme: settings.theme,
        collectionName: settings.collectionName,
      },
    });
    if (insErr) throw insErr;
  }
}

export async function pullCansFromCloud(cfg: SupabaseConfig): Promise<CanItem[] | null> {
  const client = getSupabaseClient(cfg);
  if (!client) return null;
  const { data, error } = await client
    .from('cans')
    .select('data')
    .eq('collection_id', cfg.collectionId);
  if (error) throw error;
  return (data ?? []).map((row) => row.data as CanItem);
}

export async function pushCansToCloud(
  settings: AppSettings,
  cans: CanItem[]
): Promise<{ syncedCount: number; deletedCount: number }> {
  const cfg = settings.supabase;
  const client = getSupabaseClient(cfg);
  if (!client) throw new Error('Supabase не налаштовано.');

  const { data: userData } = await client.auth.getUser();
  const user = userData.user;
  if (!user?.email) {
    throw new Error('Спочатку увійди в акаунт (нижче у блоці «Вхід у хмару»), щоб зберігати зміни!');
  }

  await ensureCollectionExists(client, settings, user.email);

  // Sync current cans
  if (cans.length > 0) {
    const rows = cans.map((can) => ({
      id: can.id,
      collection_id: cfg.collectionId,
      data: can,
      updated_at: new Date().toISOString(),
    }));
    const { error: upErr } = await client.from('cans').upsert(rows, { onConflict: 'id' });
    if (upErr) throw upErr;
  }

  // Delete cloud cans that were removed locally
  const { data: remoteIds, error: idErr } = await client
    .from('cans')
    .select('id')
    .eq('collection_id', cfg.collectionId);
  if (idErr) throw idErr;

  const localSet = new Set(cans.map((c) => c.id));
  const toDelete = (remoteIds ?? []).map((r) => r.id as string).filter((id) => !localSet.has(id));
  if (toDelete.length > 0) {
    const { error: delErr } = await client
      .from('cans')
      .delete()
      .eq('collection_id', cfg.collectionId)
      .in('id', toDelete);
    if (delErr) throw delErr;
  }

  return { syncedCount: cans.length, deletedCount: toDelete.length };
}

export async function syncCollaboratorToCloud(
  cfg: SupabaseConfig,
  email: string,
  name: string,
  action: 'add' | 'remove'
): Promise<void> {
  const client = getSupabaseClient(cfg);
  if (!client) return;
  const { data: userData } = await client.auth.getUser();
  if (!userData.user) return;

  if (action === 'add') {
    const { error } = await client.from('collection_members').upsert(
      {
        collection_id: cfg.collectionId,
        email: email.trim().toLowerCase(),
        name: name.trim(),
        role: 'editor',
      },
      { onConflict: 'collection_id,email' }
    );
    if (error) throw error;
  } else {
    const { error } = await client
      .from('collection_members')
      .delete()
      .eq('collection_id', cfg.collectionId)
      .eq('email', email.trim().toLowerCase());
    if (error) throw error;
  }
}

export type SyncResult =
  | { ok: true }
  | { ok: false; reason: 'disabled' | 'not-signed-in' | 'error'; message: string };

export async function collectionExistsInCloud(cfg: SupabaseConfig): Promise<boolean> {
  const client = getSupabaseClient(cfg);
  if (!client) return false;
  const { data } = await client
    .from('collections')
    .select('id')
    .eq('id', cfg.collectionId)
    .maybeSingle();
  return Boolean(data);
}

export async function upsertSingleCanCloud(settings: AppSettings, can: CanItem): Promise<SyncResult> {
  const cfg = settings.supabase;
  const client = getSupabaseClient(cfg);
  if (!client) return { ok: false, reason: 'disabled', message: 'Хмара не налаштована' };
  const { data: userData } = await client.auth.getUser();
  const user = userData.user;
  if (!user?.email) {
    return {
      ok: false,
      reason: 'not-signed-in',
      message: 'Збережено локально. Увійди у вкладці «Хмара», щоб синхронізувалось автоматично!',
    };
  }
  try {
    await ensureCollectionExists(client, settings, user.email);
    const { error } = await client.from('cans').upsert(
      {
        id: can.id,
        collection_id: cfg.collectionId,
        data: can,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    if (error) return { ok: false, reason: 'error', message: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: 'error', message: (err as Error).message };
  }
}

export async function deleteSingleCanCloud(cfg: SupabaseConfig, id: string): Promise<SyncResult> {
  const client = getSupabaseClient(cfg);
  if (!client) return { ok: false, reason: 'disabled', message: 'Хмара не налаштована' };
  const { data: userData } = await client.auth.getUser();
  if (!userData.user) {
    return {
      ok: false,
      reason: 'not-signed-in',
      message: 'Видалено локально. Увійди у вкладці «Хмара», щоб видалити і в хмарі!',
    };
  }
  try {
    const { error } = await client
      .from('cans')
      .delete()
      .eq('collection_id', cfg.collectionId)
      .eq('id', id);
    if (error) return { ok: false, reason: 'error', message: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: 'error', message: (err as Error).message };
  }
}

export function subscribeToCollectionCans(
  cfg: SupabaseConfig,
  onChange: () => void
): () => void {
  const client = getSupabaseClient(cfg);
  if (!client) return () => {};
  const channel = client
    .channel(`cans-${cfg.collectionId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'cans',
        filter: `collection_id=eq.${cfg.collectionId}`,
      },
      () => onChange()
    )
    .subscribe();
  return () => {
    void client.removeChannel(channel);
  };
}

export function buildGuestShareUrl(collectionId: string, guestToken: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams({
    mode: 'guest',
    collection: collectionId,
    token: guestToken,
  });
  return `${base}?${params.toString()}`;
}
