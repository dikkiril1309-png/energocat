import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Database,
  Download,
  Eye,
  KeyRound,
  Link2,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Wifi,
} from 'lucide-react';
import { AppSettings, CanItem, Collaborator } from '../types';
import { exportBackupJson } from '../utils/storage';
import {
  buildGuestShareUrl,
  getCurrentCloudUser,
  pullCansFromCloud,
  pushCansToCloud,
  sendMagicLink,
  signInWithEmailPassword,
  signOutCloud,
  signUpWithEmailPassword,
  SUPABASE_SQL_SCHEMA,
  syncCollaboratorToCloud,
  testCloudConnection,
} from '../utils/supabaseSync';

interface ShareCloudViewProps {
  cans: CanItem[];
  settings: AppSettings;
  isGuest: boolean;
  cloudStatus: 'idle' | 'syncing' | 'synced' | 'auth-required' | 'error';
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onReplaceCans: (nextCans: CanItem[], msg: string) => void;
  onResetDemo: () => void;
  onCloudAuthChanged: () => void;
  onToggleGuestPreview: (guest: boolean) => void;
  onNotify: (msg: string) => void;
}

export function ShareCloudView({
  cans,
  settings,
  isGuest,
  cloudStatus,
  onUpdateSettings,
  onReplaceCans,
  onResetDemo,
  onCloudAuthChanged,
  onToggleGuestPreview,
  onNotify,
}: ShareCloudViewProps) {
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [showSql, setShowSql] = useState(true);
  const [connStatus, setConnStatus] = useState<{ ok: boolean; message: string } | null>(null);

  // Auth state
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authLoading, setAuthLoading] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void getCurrentCloudUser(settings.supabase).then((u) => {
      setUserEmail(u?.email ?? null);
    });
  }, [settings.supabase.enabled, settings.supabase.url, settings.supabase.anonKey]);

  const guestUrl = buildGuestShareUrl(settings.supabase.collectionId, settings.supabase.guestToken);

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify('Скопійовано в буфер обміну!');
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      onNotify('Не вдалося скопіювати автоматично — виділи текст вручну.');
    }
  };

  const handleTestConnection = async () => {
    setSyncing(true);
    try {
      const res = await testCloudConnection(settings.supabase);
      setConnStatus(res);
      onNotify(res.message);
    } finally {
      setSyncing(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail.trim() || !authPass.trim()) return;
    setAuthLoading(true);
    try {
      if (authMode === 'login') {
        const u = await signInWithEmailPassword(settings.supabase, authEmail, authPass);
        setUserEmail(u.email ?? null);
        onCloudAuthChanged();
        onNotify(`Увійшли як ${u.email}! Колекція синхронізується автоматично ☁️`);
      } else {
        const res = await signUpWithEmailPassword(settings.supabase, authEmail, authPass);
        if (res.needsConfirm) {
          onNotify('Перевір пошту й підтверди реєстрацію — потім натисни «Увійти»!');
        } else {
          setUserEmail(res.user?.email ?? null);
          onCloudAuthChanged();
          onNotify(`Акаунт створено! Вітаємо, ${res.user?.email} ⚡`);
        }
      }
      setAuthPass('');
    } catch (err) {
      onNotify(`Помилка входу: ${(err as Error).message}`);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleMagicLink = async () => {
    if (!authEmail.trim()) {
      onNotify('Спочатку впиши свою пошту вище.');
      return;
    }
    setAuthLoading(true);
    try {
      await sendMagicLink(settings.supabase, authEmail);
      onNotify('Посилання для входу надіслано на пошту! ✉️');
    } catch (err) {
      onNotify(`Не вдалося надіслати лист: ${(err as Error).message}`);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutCloud(settings.supabase);
    setUserEmail(null);
    onCloudAuthChanged();
    onNotify('Ти вийшов із хмарного акаунту.');
  };

  const handleAddCollaborator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest || !inviteEmail.trim()) return;
    const next: Collaborator = {
      id: `col-${Date.now()}`,
      name: inviteName.trim() || inviteEmail.split('@')[0],
      email: inviteEmail.trim().toLowerCase(),
      role: 'editor',
      addedAt: new Date().toISOString(),
    };
    onUpdateSettings({
      collaborators: [...settings.collaborators, next],
    });
    if (settings.supabase.enabled && userEmail) {
      try {
        await syncCollaboratorToCloud(settings.supabase, next.email, next.name, 'add');
        onNotify(`Редактора ${next.name} додано в базу Supabase! ✅`);
      } catch (err) {
        onNotify(`Локально додано, але в хмару не записалось: ${(err as Error).message}`);
      }
    } else {
      onNotify(`Додано редактора: ${next.name}`);
    }
    setInviteName('');
    setInviteEmail('');
  };

  const handleRemoveCollaborator = async (c: Collaborator) => {
    onUpdateSettings({
      collaborators: settings.collaborators.filter((item) => item.id !== c.id),
    });
    if (settings.supabase.enabled && userEmail) {
      try {
        await syncCollaboratorToCloud(settings.supabase, c.email, c.name, 'remove');
      } catch {
        // ignore if not synced yet
      }
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : parsed.cans;
      if (!Array.isArray(list)) throw new Error('Невірний формат файлу');
      onReplaceCans(list as CanItem[], `Імпортовано ${list.length} банок із резервної копії!`);
    } catch {
      onNotify('Помилка: файл пошкоджений або не від ЕнергоКота.');
    } finally {
      e.target.value = '';
    }
  };

  const handlePushCloud = async () => {
    setSyncing(true);
    try {
      const res = await pushCansToCloud(settings, cans);
      onNotify(
        `Синхронізовано ${res.syncedCount} банок` +
          (res.deletedCount > 0 ? ` (видалено старих: ${res.deletedCount})` : '') +
          ' ☁️✅'
      );
    } catch (err) {
      onNotify(`Помилка відправки в хмару: ${(err as Error).message}`);
    } finally {
      setSyncing(false);
    }
  };

  const handlePullCloud = async () => {
    setSyncing(true);
    try {
      const remote = await pullCansFromCloud(settings.supabase);
      if (!remote) {
        onNotify('Спочатку введи URL і Anon Key Supabase та увімкни синхронізацію.');
        return;
      }
      onReplaceCans(remote, `Завантажено ${remote.length} банок із хмари! ☁️`);
    } catch (err) {
      onNotify(`Помилка завантаження з хмари: ${(err as Error).message}`);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <section className="share-section">
      <div className="section-hero-row">
        <div>
          <h2>Хмара Supabase, друзі та гості ☁️</h2>
          <p className="muted">
            Повна синхронізація між ПК і телефоном у реальному часі + спільне редагування + режим гостя
          </p>
        </div>
        {settings.supabase.enabled && (
          <div className="hero-pill">
            {cloudStatus === 'syncing'
              ? '⏳ Синхронізація...'
              : cloudStatus === 'synced'
              ? '✅ Автосинхронізація активна'
              : cloudStatus === 'auth-required'
              ? '🔒 Увійди нижче для автозапису'
              : cloudStatus === 'error'
              ? '⚠️ Помилка хмари'
              : '☁️ Хмара підключена'}
          </div>
        )}
      </div>

      {/* Step-by-step Setup Guide */}
      <div className="glass-panel">
        <div className="panel-head">
          <Database size={18} color="var(--user-accent)" />
          <h3>Як підключити за 2 хвилини (безкоштовно)</h3>
        </div>
        <ol style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13.5px', color: 'var(--text-muted)' }}>
          <li>Зайди на <a href="https://supabase.com" target="_blank" rel="noreferrer" style={{ color: 'var(--user-accent)' }}>supabase.com</a> → <strong>Start your project</strong> → створи безкоштовний проєкт.</li>
          <li>У лівому меню відкрий <strong>SQL Editor</strong> → натисни <strong>New query</strong> → скопіюй SQL-код нижче і натисни <strong>Run</strong>.</li>
          <li>Зайди в <strong>Project Settings → API</strong> і скопіюй сюди <strong>Project URL</strong> та <strong>anon public key</strong>.</li>
          <li>Увімкни галочку синхронізації, натисни <strong>«Перевірити зв’язок»</strong> → зареєструйся нижче → <strong>«Відправити в хмару»</strong>!</li>
        </ol>
      </div>

      {/* Supabase Config */}
      <div className="glass-panel">
        <div className="panel-head">
          <Cloud size={18} color="var(--user-accent)" />
          <h3>Підключення бази даних Supabase</h3>
        </div>

        <div className="field-grid-2">
          <div className="field-block">
            <label className="field-label">Supabase Project URL</label>
            <input
              className="input"
              disabled={isGuest}
              placeholder="https://xxxxx.supabase.co"
              value={settings.supabase.url}
              onChange={(e) =>
                onUpdateSettings({ supabase: { ...settings.supabase, url: e.target.value } })
              }
            />
          </div>
          <div className="field-block">
            <label className="field-label">Supabase Anon Public Key</label>
            <input
              className="input"
              disabled={isGuest}
              placeholder="eyJhbGciOiJIUzI1NiIs..."
              value={settings.supabase.anonKey}
              onChange={(e) =>
                onUpdateSettings({ supabase: { ...settings.supabase, anonKey: e.target.value } })
              }
            />
          </div>
        </div>

        <div className="field-grid-2">
          <div className="field-block">
            <label className="field-label">ID колекції (однаковий на ПК і телефоні)</label>
            <input
              className="input"
              disabled={isGuest}
              value={settings.supabase.collectionId}
              onChange={(e) =>
                onUpdateSettings({ supabase: { ...settings.supabase, collectionId: e.target.value } })
              }
            />
          </div>
          <div className="field-block cloud-toggle-wrap">
            <label className="check-row">
              <input
                type="checkbox"
                disabled={isGuest}
                checked={settings.supabase.enabled}
                onChange={(e) =>
                  onUpdateSettings({ supabase: { ...settings.supabase, enabled: e.target.checked } })
                }
              />
              Увімкнути хмарну синхронізацію + Realtime
            </label>
          </div>
        </div>

        {connStatus && (
          <div
            style={{
              marginTop: 12,
              padding: '10px 14px',
              borderRadius: 12,
              fontSize: 13,
              border: `1px solid ${connStatus.ok ? 'rgba(57,255,20,0.45)' : 'rgba(255,71,101,0.45)'}`,
              background: connStatus.ok ? 'rgba(57,255,20,0.1)' : 'rgba(255,71,101,0.12)',
              color: connStatus.ok ? '#b9ffab' : '#ff9eb0',
            }}
          >
            {connStatus.message}
          </div>
        )}

        <div className="cloud-actions">
          <button
            className="btn btn-secondary btn-sm"
            disabled={syncing}
            onClick={handleTestConnection}
          >
            <Wifi size={15} /> Перевірити зв’язок
          </button>
          <button
            className="btn btn-primary btn-sm"
            disabled={syncing || !settings.supabase.enabled || isGuest}
            onClick={handlePushCloud}
          >
            <Upload size={15} /> {syncing ? 'Синхронізація...' : 'Відправити в хмару'}
          </button>
          <button
            className="btn btn-secondary btn-sm"
            disabled={syncing || !settings.supabase.enabled}
            onClick={handlePullCloud}
          >
            <RefreshCw size={15} /> Завантажити з хмари
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => setShowSql((v) => !v)}>
            <Database size={15} /> {showSql ? 'Сховати SQL-схему' : 'Показати SQL-схему'}
          </button>
        </div>

        {showSql && (
          <div className="sql-box">
            <button className="btn btn-secondary btn-sm sql-copy" onClick={() => copyText(SUPABASE_SQL_SCHEMA, 'sql')}>
              {copiedKey === 'sql' ? <Check size={14} /> : <Copy size={14} />} Копіювати SQL
            </button>
            <pre>{SUPABASE_SQL_SCHEMA}</pre>
          </div>
        )}
      </div>

      {/* Cloud Auth (Owner / Editors sign-in) */}
      {!isGuest && (
        <div className="glass-panel">
          <div className="panel-head">
            <KeyRound size={18} color="#f5b942" />
            <h3>Вхід у хмару (для тебе й друзів-редакторів)</h3>
          </div>
          {userEmail ? (
            <div className="guest-preview-bar" style={{ marginTop: 0 }}>
              <ShieldCheck size={16} color="#39ff14" />
              <span>
                Авторизовано як: <strong>{userEmail}</strong> — зміни синхронізуються автоматично!
              </span>
              <button className="btn btn-ghost btn-sm" onClick={handleSignOut}>
                <LogOut size={14} /> Вийти
              </button>
            </div>
          ) : (
            <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="segmented-control" style={{ maxWidth: 280 }}>
                <button
                  type="button"
                  className={`seg-btn ${authMode === 'login' ? 'active' : ''}`}
                  onClick={() => setAuthMode('login')}
                >
                  Увійти
                </button>
                <button
                  type="button"
                  className={`seg-btn ${authMode === 'signup' ? 'active' : ''}`}
                  onClick={() => setAuthMode('signup')}
                >
                  Реєстрація
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  onClick={handleMagicLink}
                  title="Увійти через лист на пошту"
                >
                  Magic Link
                </button>
              </div>
              <div className="field-grid-2">
                <input
                  className="input"
                  type="email"
                  required
                  placeholder="Твій email"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                />
                <input
                  className="input"
                  type="password"
                  required
                  minLength={6}
                  placeholder="Пароль (мінімум 6 символів)"
                  value={authPass}
                  onChange={(e) => setAuthPass(e.target.value)}
                />
              </div>
              <div className="cloud-actions" style={{ marginTop: 2 }}>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={authLoading || !settings.supabase.enabled}
                >
                  <LogIn size={15} />
                  {authLoading ? 'Зачекай...' : authMode === 'login' ? 'Увійти' : 'Створити акаунт'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={authLoading || !settings.supabase.enabled}
                  onClick={handleMagicLink}
                >
                  <Mail size={15} /> Надіслати посилання на пошту
                </button>
              </div>
              {!settings.supabase.enabled && (
                <p className="muted small-note">Спочатку введи URL і Anon Key вище та увімкни синхронізацію.</p>
              )}
            </form>
          )}
        </div>
      )}

      {/* Collaborators */}
      <div className="glass-panel">
        <div className="panel-head">
          <Users size={18} color="#a855f7" />
          <h3>Спільна колекція (Друзі-редактори)</h3>
        </div>
        <p className="muted">
          Додай email друга — коли він зареєструється з цією поштою й відкриє твій <code>ID колекції</code>, зможе додавати й редагувати банки разом з тобою!
        </p>

        {!isGuest && (
          <form className="invite-form" onSubmit={handleAddCollaborator}>
            <input
              className="input"
              placeholder="Нік друга"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
            />
            <input
              className="input"
              type="email"
              required
              placeholder="friend@gmail.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
            />
            <button type="submit" className="btn btn-primary">
              <UserPlus size={16} /> Запросити
            </button>
          </form>
        )}

        {settings.collaborators.length === 0 ? (
          <p className="muted small-note">Поки що збираєш колекцію соло. Додай друга вище, коли захочеш!</p>
        ) : (
          <div className="collab-list">
            {settings.collaborators.map((c) => (
              <div key={c.id} className="collab-row">
                <div>
                  <strong>{c.name}</strong>
                  <span>{c.email}</span>
                </div>
                <div className="collab-right">
                  <span className="hero-pill">Редактор</span>
                  {!isGuest && (
                    <button className="icon-btn" onClick={() => void handleRemoveCollaborator(c)} title="Видалити">
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Guest read-only link */}
      <div className="glass-panel">
        <div className="panel-head">
          <Eye size={18} color="#00f0ff" />
          <h3>Режим гостя (посилання тільки на перегляд)</h3>
        </div>
        <p className="muted">
          Скинь це посилання другу — він побачить твою полицю, фільтри, статистику й маскота, але <strong>не зможе нічого видалити чи змінити</strong> (захищено і в інтерфейсі, і правилами бази даних RLS).
        </p>
        <div className="copy-link-row">
          <input className="input" value={guestUrl} readOnly />
          <button className="btn btn-primary" onClick={() => copyText(guestUrl, 'guest')}>
            {copiedKey === 'guest' ? <Check size={16} /> : <Copy size={16} />}
            {copiedKey === 'guest' ? 'Готово' : 'Копіювати'}
          </button>
        </div>
        <div className="guest-preview-bar">
          <ShieldCheck size={16} color={isGuest ? '#00f0ff' : '#39ff14'} />
          <span>
            Зараз активний режим: <strong>{isGuest ? 'Гість (Тільки перегляд)' : 'Власник (Повний доступ)'}</strong>
          </span>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => onToggleGuestPreview(!isGuest)}
          >
            <Link2 size={14} />
            {isGuest ? 'Вийти з режиму гостя' : 'Протестувати як гість'}
          </button>
        </div>
      </div>

      {/* Backup & Restore */}
      <div className="glass-panel">
        <div className="panel-head">
          <Download size={18} color="#f5b942" />
          <h3>Резервна копія (JSON з усіма фото)</h3>
        </div>
        <div className="cloud-actions">
          <button className="btn btn-secondary btn-sm" onClick={() => exportBackupJson(cans, settings)}>
            <Download size={15} /> Експортувати бекап
          </button>
          {!isGuest && (
            <>
              <input ref={fileRef} type="file" accept="application/json" onChange={handleImportFile} hidden />
              <button className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
                <Upload size={15} /> Імпортувати бекап
              </button>
              <button className="btn btn-danger-ghost btn-sm" onClick={onResetDemo}>
                Скинути до демо-набору
              </button>
            </>
          )}
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => {
              void (async () => {
                try {
                  if ('serviceWorker' in navigator) {
                    const regs = await navigator.serviceWorker.getRegistrations();
                    await Promise.all(regs.map((r) => r.unregister()));
                  }
                  if ('caches' in window) {
                    const keys = await caches.keys();
                    await Promise.all(keys.map((k) => caches.delete(k)));
                  }
                } finally {
                  window.location.reload();
                }
              })();
            }}
          >
            <RefreshCw size={15} /> Оновити версію (скинути кеш)
          </button>
        </div>
      </div>
    </section>
  );
}
