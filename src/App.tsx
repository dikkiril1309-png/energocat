import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  Cat,
  Cloud,
  Download,
  Eye,
  Gamepad2,
  LayoutGrid,
  Palette,
  Plus,
  Sparkles,
} from 'lucide-react';
import { AppSettings, CanItem, CanReaction, TabId, ThemeSettings } from './types';
import { DEFAULT_SETTINGS, SEED_CANS } from './data/seed';
import { MASCOT_STAGES } from './data/constants';
import { loadCans, loadSettings, saveCans, saveSettings } from './utils/storage';
import { computeStats, getMascotStageForCount, getUnlockedAchievementsCount, resolveMascotVisual } from './utils/stats';
import { ShelfView } from './components/ShelfView';
import { StatsView } from './components/StatsView';
import { AchievementsView } from './components/AchievementsView';
import { GamesView } from './components/GamesView';
import { CornerMascotWidget, MascotGreetingModal, MascotView } from './components/MascotView';
import { ShareCloudView } from './components/ShareCloudView';
import { CanModal } from './components/CanModal';
import { ThemeDrawer, WALLPAPER_OPTIONS } from './components/ThemeDrawer';
import { extractPaletteFromImage, PRESET_PALETTES } from './utils/extractColor';
import {
  collectionExistsInCloud,
  deleteSingleCanCloud,
  getCurrentCloudUser,
  pullCansFromCloud,
  pushCansToCloud,
  subscribeToCollectionCans,
  upsertSingleCanCloud,
} from './utils/supabaseSync';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [ready, setReady] = useState(false);
  const [cans, setCans] = useState<CanItem[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [activeTab, setActiveTab] = useState<TabId>('shelf');
  const [isGuest, setIsGuest] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'guest';
  });

  const [modalCan, setModalCan] = useState<CanItem | null | undefined>(undefined); // undefined = closed, null = new
  const [showWelcome, setShowWelcome] = useState(false);
  const [showThemeDrawer, setShowThemeDrawer] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [cloudStatus, setCloudStatus] = useState<'idle' | 'syncing' | 'synced' | 'auth-required' | 'error'>('idle');
  const logoTapsRef = useRef<{ count: number; last: number }>({ count: 0, last: 0 });
  const settingsRef = useRef<AppSettings>(DEFAULT_SETTINGS);
  settingsRef.current = settings;

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  useEffect(() => {
    Promise.all([loadCans(), loadSettings()]).then(([loadedCans, loadedSettings]) => {
      const now = new Date();
      const lastMs = loadedSettings.lastVisitedAt ? new Date(loadedSettings.lastVisitedAt).getTime() : now.getTime();
      const hoursAway = (now.getTime() - lastMs) / (1000 * 60 * 60);
      const hour = now.getHours();

      let autoAction = loadedSettings.mascotAction;
      let autoEmotion = loadedSettings.mascotEmotion;
      if (hoursAway >= 6) {
        autoAction = 'miss';
        autoEmotion = 'lonely';
      } else if (hour >= 1 && hour < 6) {
        autoAction = 'sleep';
        autoEmotion = 'sleepy';
      }

      let nextTheme = loadedSettings.theme;
      // Auto-harmonize accent color with the active wallpaper when autoPalette is enabled
      if (nextTheme.autoPalette) {
        const presetPal = PRESET_PALETTES[nextTheme.backgroundPreset];
        if (presetPal) {
          nextTheme = { ...nextTheme, accentColor: presetPal.primary, accentColor2: presetPal.secondary };
        }
      }

      const params = new URLSearchParams(window.location.search);
      const urlCollection = params.get('collection');
      const urlToken = params.get('token');
      const effectiveSupabase =
        urlCollection && urlCollection.trim()
          ? {
              ...loadedSettings.supabase,
              collectionId: urlCollection.trim(),
              ...(urlToken ? { guestToken: urlToken } : {}),
            }
          : loadedSettings.supabase;

      const updated: AppSettings = {
        ...loadedSettings,
        mascotAction: autoAction,
        mascotEmotion: autoEmotion,
        lastVisitedAt: now.toISOString(),
        theme: nextTheme,
        supabase: effectiveSupabase,
      };
      setCans(loadedCans);
      setSettings(updated);
      void saveSettings(updated);
      setReady(true);
      if (updated.mascotEnabledOnLaunch) {
        setShowWelcome(true);
      }

      // If Supabase cloud is configured, silently pull latest collection
      if (effectiveSupabase.enabled && effectiveSupabase.url && effectiveSupabase.anonKey) {
        void (async () => {
          try {
            const exists = await collectionExistsInCloud(effectiveSupabase);
            const remote = await pullCansFromCloud(effectiveSupabase);
            if (remote && (remote.length > 0 || exists)) {
              setCans(remote);
              void saveCans(remote);
            }
            const user = await getCurrentCloudUser(effectiveSupabase);
            setCloudStatus(user ? 'synced' : 'auth-required');
          } catch {
            setCloudStatus('error');
          }
        })();
      }

      if (nextTheme.autoPalette && (nextTheme.backgroundPreset === 'custom' || nextTheme.backgroundPreset === 'mascot-current')) {
        const src = nextTheme.backgroundPreset === 'custom' ? nextTheme.customBackgroundUrl : MASCOT_STAGES[0].image;
        if (src) {
          void extractPaletteFromImage(src).then((pal) => {
            setSettings((prev) => {
              const synced = { ...prev, theme: { ...prev.theme, accentColor: pal.primary, accentColor2: pal.secondary } };
              void saveSettings(synced);
              return synced;
            });
          });
        }
      }
    });
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    if (!ready || !settings.supabase.enabled || !settings.supabase.url || !settings.supabase.anonKey) {
      return;
    }
    const pullLatest = async () => {
      try {
        const cfg = settingsRef.current.supabase;
        const exists = await collectionExistsInCloud(cfg);
        const remote = await pullCansFromCloud(cfg);
        if (remote && (remote.length > 0 || exists)) {
          setCans(remote);
          void saveCans(remote);
        }
      } catch {
        // keep local cache while offline
      }
    };

    const unsub = subscribeToCollectionCans(settings.supabase, () => {
      void pullLatest();
    });

    const onFocus = () => void pullLatest();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void pullLatest();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      unsub();
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [ready, settings.supabase.enabled, settings.supabase.url, settings.supabase.anonKey, settings.supabase.collectionId]);

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const res = await deferredPrompt.userChoice;
    if (res.outcome === 'accepted') {
      notify('ЕнергоКіт встановлено як застосунок! ⚡');
    }
    setDeferredPrompt(null);
  };

  const stats = useMemo(() => computeStats(cans), [cans]);
  const evo = useMemo(() => getMascotStageForCount(stats.totalCollectedUnique), [stats.totalCollectedUnique]);
  const unlockedAch = useMemo(() => getUnlockedAchievementsCount(stats), [stats]);

  const activeMascotStage =
    settings.mascotStageOverride === 'auto'
      ? evo.current
      : MASCOT_STAGES.find((s) => s.id === settings.mascotStageOverride) ?? evo.current;

  const activeMascotVisual = useMemo(
    () =>
      resolveMascotVisual(
        activeMascotStage,
        settings.mascotAction,
        settings.mascotEmotion,
        settings.mascotEquipped.outfit
      ),
    [activeMascotStage, settings.mascotAction, settings.mascotEmotion, settings.mascotEquipped.outfit]
  );

  const persistCans = (next: CanItem[]) => {
    setCans(next);
    void saveCans(next);
  };

  const updateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void saveSettings(next);
      return next;
    });
  };

  const updateTheme = (patch: Partial<ThemeSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, theme: { ...prev.theme, ...patch } };
      void saveSettings(next);
      return next;
    });
  };

  const resolvedWallpaperUrl = useMemo(() => {
    const preset = settings.theme.backgroundPreset;
    if (preset === 'obsidian-minimal') return null;
    if (preset === 'custom') return settings.theme.customBackgroundUrl;
    if (preset === 'mascot-current') return activeMascotVisual.src;
    return WALLPAPER_OPTIONS.find((w) => w.id === preset)?.image ?? '/wallpapers/anime-rooftop.jpg';
  }, [settings.theme.backgroundPreset, settings.theme.customBackgroundUrl, activeMascotVisual.src]);

  const autoUpsertCan = async (can: CanItem) => {
    const cur = settingsRef.current;
    if (!cur.supabase.enabled) return;
    setCloudStatus('syncing');
    const res = await upsertSingleCanCloud(cur, can);
    if (res.ok) {
      setCloudStatus('synced');
    } else if (res.reason === 'not-signed-in') {
      setCloudStatus('auth-required');
      notify(res.message);
    } else if (res.reason === 'error') {
      setCloudStatus('error');
      notify(`⚠️ Хмара: ${res.message}`);
    }
  };

  const autoDeleteCan = async (id: string) => {
    const cur = settingsRef.current;
    if (!cur.supabase.enabled) return;
    setCloudStatus('syncing');
    const res = await deleteSingleCanCloud(cur.supabase, id);
    if (res.ok) {
      setCloudStatus('synced');
    } else if (res.reason === 'not-signed-in') {
      setCloudStatus('auth-required');
      notify(res.message);
    } else if (res.reason === 'error') {
      setCloudStatus('error');
      notify(`⚠️ Хмара: ${res.message}`);
    }
  };

  const autoPushAll = async (nextCans: CanItem[]) => {
    const cur = settingsRef.current;
    if (!cur.supabase.enabled) return;
    setCloudStatus('syncing');
    try {
      await pushCansToCloud(cur, nextCans);
      setCloudStatus('synced');
    } catch (err) {
      const msg = (err as Error).message;
      setCloudStatus(msg.includes('увійди') ? 'auth-required' : 'error');
      notify(`⚠️ Хмара: ${msg}`);
    }
  };

  const handleSaveCan = (saved: CanItem) => {
    if (isGuest) return;
    const prevEvo = getMascotStageForCount(stats.totalCollectedUnique).current.id;
    const exists = cans.some((c) => c.id === saved.id);
    const next = exists ? cans.map((c) => (c.id === saved.id ? saved : c)) : [saved, ...cans];
    persistCans(next);
    setModalCan(undefined);
    void autoUpsertCan(saved);

    const nextStats = computeStats(next);
    const nextEvo = getMascotStageForCount(nextStats.totalCollectedUnique).current;
    if (nextEvo.id !== prevEvo && nextEvo.minCans > evo.current.minCans) {
      notify(`🎉 ЕВОЛЮЦІЯ! Відкрито форму маскота: ${nextEvo.name}!`);
      setShowWelcome(true);
    } else {
      notify(exists ? 'Зміни збережено!' : `Додано: ${saved.brand} ${saved.name} ⚡`);
    }
  };

  const handleDeleteCan = (id: string) => {
    if (isGuest) return;
    persistCans(cans.filter((c) => c.id !== id));
    setModalCan(undefined);
    void autoDeleteCan(id);
    notify('Банку прибрано з полиці.');
  };

  const handleQuickReaction = (id: string, reaction: CanReaction) => {
    if (isGuest) return;
    const next = cans.map((c) => (c.id === id ? { ...c, reaction } : c));
    persistCans(next);
    const updated = next.find((c) => c.id === id);
    if (updated) void autoUpsertCan(updated);
  };

  const handleLogoTap = () => {
    setActiveTab('shelf');
    const now = Date.now();
    if (now - logoTapsRef.current.last > 1800) {
      logoTapsRef.current = { count: 1, last: now };
      return;
    }
    logoTapsRef.current.count += 1;
    logoTapsRef.current.last = now;
    if (logoTapsRef.current.count >= 5) {
      logoTapsRef.current = { count: 0, last: 0 };
      const nextDev = !settings.devMode;
      updateSettings({ devMode: nextDev });
      notify(nextDev ? '🔓 DEV-режим увімкнено! Усі костюми й форми відкрито' : 'DEV-режим вимкнено');
    }
  };

  const handleAddTestCans = (count: number) => {
    const brands = ['Monster Energy', 'Red Bull', 'Non Stop', 'Burn', 'Ghost', 'Prime', 'Hell Energy'];
    const colors: CanItem['color'][] = ['green', 'cyan', 'blue', 'purple', 'pink', 'red', 'orange', 'yellow', 'gold', 'white', 'black'];
    const colorHex: Record<CanItem['color'], string> = {
      green: '#39ff14', cyan: '#00f0ff', blue: '#3b82f6', purple: '#a855f7', pink: '#ff3ea5',
      red: '#ff3b5c', orange: '#ff7b00', yellow: '#ffe600', gold: '#f5b942', white: '#e8edf7',
      silver: '#94a3b8', black: '#525b70',
    };
    const countries = ['Україна', 'Польща', 'США', 'Японія', 'Австрія', 'Німеччина'];
    const generated: CanItem[] = Array.from({ length: count }, (_, i) => {
      const color = colors[Math.floor(Math.random() * colors.length)];
      const brand = brands[Math.floor(Math.random() * brands.length)];
      const idx = cans.length + i + 1;
      return {
        id: `dev-can-${Date.now()}-${i}`,
        brand,
        name: `Test Edition #${idx}`,
        flavor: 'Тестовий смак (DEV)',
        volumeMl: i % 3 === 0 ? 250 : 500,
        country: countries[Math.floor(Math.random() * countries.length)],
        priceUah: 45 + Math.floor(Math.random() * 110),
        color,
        accentHex: colorHex[color],
        status: 'collected',
        quantity: 1,
        reaction: i % 5 === 0 ? 'crown' : i % 2 === 0 ? 'like' : 'neutral',
        rating: 3 + (i % 3),
        sugarFree: i % 4 === 0,
        limitedEdition: i % 6 === 0,
        caffeineMg: 150,
        dateAdded: new Date(Date.now() - i * 60000).toISOString(),
        notes: 'Додано в режимі розробника',
        imageDataUrl: null,
        addedBy: 'DEV',
      };
    });
    const nextList = [...generated, ...cans];
    persistCans(nextList);
    void autoPushAll(nextList);
    notify(`⚡ Додано ${count} тест-банок!`);
  };

  const handleMoveWishlistToCollected = (id: string) => {
    if (isGuest) return;
    const next = cans.map((c) =>
      c.id === id
        ? { ...c, status: 'collected' as const, quantity: 1, reaction: c.reaction ?? ('like' as const), dateAdded: new Date().toISOString() }
        : c
    );
    persistCans(next);
    const updated = next.find((c) => c.id === id);
    if (updated) void autoUpsertCan(updated);
    notify('Красава! Банка переїхала з вішліста на полицю! 🎉');
  };

  const navItems: { id: TabId; label: string; icon: JSX.Element; badge?: string }[] = [
    { id: 'shelf', label: 'Полиця', icon: <LayoutGrid size={18} /> },
    { id: 'stats', label: 'Статистика', icon: <BarChart3 size={18} /> },
    { id: 'achievements', label: 'Ачівки', icon: <Award size={18} />, badge: `${unlockedAch}` },
    { id: 'games', label: 'Ігри', icon: <Gamepad2 size={18} /> },
    { id: 'mascot', label: 'Маскот', icon: <Cat size={18} /> },
    { id: 'share', label: 'Хмара', icon: <Cloud size={18} /> },
  ];

  if (!ready) {
    return (
      <div className="splash-screen">
        <div className="splash-logo">⚡</div>
        <p>Заряджаємо неонову полицю...</p>
      </div>
    );
  }

  const shellStyle = {
    '--user-accent': settings.theme.accentColor,
    '--user-accent-2': settings.theme.accentColor2 || settings.theme.accentColor,
    '--card-alpha': String(settings.theme.cardOpacity / 100),
    '--bg-dim': String(settings.theme.dimOpacity / 100),
    '--bg-blur': `${settings.theme.blurPx}px`,
  } as React.CSSProperties;

  return (
    <div className="app-shell" style={shellStyle}>
      {/* Custom Anime / Photo Backdrop Layer */}
      <div className="app-bg-layer" aria-hidden="true">
        {resolvedWallpaperUrl && (
          <img
            src={resolvedWallpaperUrl}
            alt=""
            className={`app-bg-img ${settings.theme.backgroundPreset === 'mascot-current' ? 'pos-top' : ''}`}
          />
        )}
        <div className="app-bg-dim" />
      </div>

      {/* Top Header */}
      <header className="app-header">
        <div className="header-inner">
          <button className="brand-btn" onClick={handleLogoTap}>
            <img src="/favicon.svg" alt="ЕнергоКіт" className="brand-logo" />
            <div className="brand-text">
              <span className="brand-title">
                {settings.collectionName}
                {settings.devMode && <em style={{ fontStyle: 'normal', fontSize: 10, marginLeft: 6, padding: '2px 6px', borderRadius: 99, background: 'var(--user-accent)', color: '#090b12', verticalAlign: 'middle' }}>DEV</em>}
              </span>
              <span className="brand-sub">Energy Can Vault</span>
            </div>
          </button>

          {/* Desktop nav */}
          <nav className="desktop-nav" aria-label="Головна навігація">
            {navItems.map((item) => (
              <button
                key={item.id}
                className={`nav-btn ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge && <em className="nav-badge">{item.badge}</em>}
              </button>
            ))}
          </nav>

          <div className="header-actions">
            {deferredPrompt && (
              <button className="btn btn-secondary btn-sm install-btn" onClick={handleInstallPwa}>
                <Download size={15} /> Встановити
              </button>
            )}
            <button
              className="icon-btn theme-header-btn"
              onClick={() => setShowThemeDrawer(true)}
              title="Налаштувати задній фон і стиль"
              aria-label="Персоналізація фону"
            >
              <Palette size={17} />
            </button>
            <button
              className="mascot-chip-btn"
              onClick={() => setShowWelcome(true)}
              title="Поговорити з ЕнергоКіцею"
            >
              <img src={activeMascotVisual.src} alt={activeMascotStage.name} />
              <span className="mascot-chip-dot" />
            </button>
            {!isGuest ? (
              <button className="btn btn-primary btn-sm add-header-btn" onClick={() => setModalCan(null)}>
                <Plus size={16} /> <span>Додати</span>
              </button>
            ) : (
              <span className="guest-pill">
                <Eye size={14} /> Гість
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Guest banner */}
      {isGuest && (
        <div className="guest-banner">
          <div className="guest-banner-inner">
            <span>
              <Eye size={15} /> Ти переглядаєш колекцію в <strong>режимі гостя</strong> (тільки перегляд, редагування вимкнено).
            </span>
            <button className="btn btn-ghost btn-sm" onClick={() => setIsGuest(false)}>
              Повернутись у режим власника
            </button>
          </div>
        </div>
      )}

      {/* Main content */}
      <main className="app-main">
        {activeTab === 'shelf' && (
          <ShelfView
            cans={cans}
            stats={stats}
            readOnly={isGuest}
            onAddNew={() => setModalCan(null)}
            onSelectCan={(c) => setModalCan(c)}
            onQuickReaction={handleQuickReaction}
            onMoveWishlistToCollected={handleMoveWishlistToCollected}
          />
        )}
        {activeTab === 'stats' && (
          <StatsView cans={cans} stats={stats} onSelectCan={(c) => setModalCan(c)} />
        )}
        {activeTab === 'achievements' && <AchievementsView stats={stats} />}
        {activeTab === 'games' && (
          <GamesView
            cans={cans}
            readOnly={isGuest}
            onCrownWinner={(id) => {
              handleQuickReaction(id, 'crown');
              notify('👑 Чемпіон отримав Корону!');
            }}
          />
        )}
        {activeTab === 'mascot' && (
          <MascotView
            stats={stats}
            settings={settings}
            readOnly={isGuest}
            onUpdateSettings={updateSettings}
            onActivateDevMode={() => {
              updateSettings({ devMode: true });
              notify('🔓 Секретний код прийнято! DEV-режим увімкнено');
            }}
            onAddTestCans={handleAddTestCans}
            onNotify={notify}
          />
        )}
        {activeTab === 'share' && (
          <ShareCloudView
            cans={cans}
            settings={settings}
            isGuest={isGuest}
            cloudStatus={cloudStatus}
            onUpdateSettings={updateSettings}
            onReplaceCans={(nextCans, msg) => {
              persistCans(nextCans);
              void autoPushAll(nextCans);
              notify(msg);
            }}
            onResetDemo={() => {
              persistCans(SEED_CANS);
              void autoPushAll(SEED_CANS);
              notify('Повернуто демо-колекцію!');
            }}
            onCloudAuthChanged={() => {
              void (async () => {
                const cur = settingsRef.current;
                if (!cur.supabase.enabled) return;
                const user = await getCurrentCloudUser(cur.supabase);
                if (!user) {
                  setCloudStatus('auth-required');
                  return;
                }
                setCloudStatus('syncing');
                try {
                  const exists = await collectionExistsInCloud(cur.supabase);
                  const remote = await pullCansFromCloud(cur.supabase);
                  if (exists && remote) {
                    setCans(remote);
                    void saveCans(remote);
                  } else if (cans.length > 0) {
                    await pushCansToCloud(cur, cans);
                  }
                  setCloudStatus('synced');
                } catch {
                  setCloudStatus('error');
                }
              })();
            }}
            onToggleGuestPreview={(guest) => {
              setIsGuest(guest);
              notify(guest ? 'Увімкнено режим гостя (тільки перегляд)' : 'Повернуто повний доступ власника');
            }}
            onNotify={notify}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Мобільна навігація">
        {navItems.map((item) => (
          <button
            key={item.id}
            className={`mob-nav-btn ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => setActiveTab(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Mobile Floating Add Button */}
      {!isGuest && activeTab === 'shelf' && (
        <button className="fab-add" onClick={() => setModalCan(null)} aria-label="Додати банку">
          <Plus size={24} />
        </button>
      )}

      {/* Add / Edit / Inspect Can Modal */}
      {modalCan !== undefined && (
        <CanModal
          initialCan={modalCan}
          readOnly={isGuest}
          ownerName={settings.ownerName}
          onClose={() => setModalCan(undefined)}
          onSave={handleSaveCan}
          onDelete={handleDeleteCan}
        />
      )}

      {/* Welcome Mascot Modal */}
      {showWelcome && (
        <MascotGreetingModal
          stats={stats}
          settings={settings}
          isGuest={isGuest}
          onClose={() => setShowWelcome(false)}
          onOpenMascotTab={() => setActiveTab('mascot')}
          onDisableLaunch={() => {
            updateSettings({ mascotEnabledOnLaunch: false });
            setShowWelcome(false);
            notify('Привітання вимкнено. Можна викликати кліком на іконку котика зверху!');
          }}
        />
      )}

      {/* Corner Companion Mascot Widget (Desktop / wide screens) */}
      {settings.theme.showCornerMascot && activeTab !== 'mascot' && !showWelcome && (
        <CornerMascotWidget
          stage={activeMascotStage}
          equipped={settings.mascotEquipped}
          action={settings.mascotAction}
          emotion={settings.mascotEmotion}
          stats={stats}
          isGuest={isGuest}
          onOpenMascotTab={() => setActiveTab('mascot')}
          onHide={() => {
            updateTheme({ showCornerMascot: false });
            notify('Маскота сховано. Повернути можна в меню «Фон» 🎨');
          }}
        />
      )}

      {/* Background Personalization Drawer */}
      {showThemeDrawer && (
        <ThemeDrawer
          theme={settings.theme}
          activeMascot={activeMascotStage}
          onChange={updateTheme}
          onClose={() => setShowThemeDrawer(false)}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="toast" role="status">
          <Sparkles size={15} /> {toast}
        </div>
      )}
    </div>
  );
}

export default App;
