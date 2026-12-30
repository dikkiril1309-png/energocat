import { useState } from 'react';
import { Lock, MessageCircle, Sparkles, X } from 'lucide-react';
import {
  AppSettings,
  CollectionStats,
  MascotAccessory,
  MascotAction,
  MascotEmotion,
  MascotStage,
} from '../types';
import {
  MASCOT_ACCESSORIES,
  MASCOT_ACTIONS,
  MASCOT_EMOTIONS,
  MASCOT_STAGES,
} from '../data/constants';
import { getMascotStageForCount, pickMascotGreeting, resolveMascotVisual } from '../utils/stats';

function getMoodLine(stageId: MascotStage['id'], action: MascotAction, emotion: MascotEmotion): string {
  const act = MASCOT_ACTIONS.find((a) => a.id === action);
  const emo = MASCOT_EMOTIONS.find((e) => e.id === emotion);
  if (action !== 'idle' && act) {
    const pool = act.linesByStage[stageId];
    return pool[Math.floor(Math.random() * pool.length)];
  }
  if (emo) {
    return emo.lines[Math.floor(Math.random() * emo.lines.length)];
  }
  return 'Мурр~ Я тут і охороняю твої банки!';
}

interface MascotAvatarProps {
  stage: MascotStage;
  equipped: AppSettings['mascotEquipped'];
  action?: MascotAction;
  emotion?: MascotEmotion;
  size?: 'modal' | 'hero' | 'corner';
  onClick?: () => void;
}

export function MascotAvatar({
  stage,
  equipped,
  action = 'idle',
  emotion = 'happy',
  size = 'hero',
  onClick,
}: MascotAvatarProps) {
  const outfit = MASCOT_ACCESSORIES.find((a) => a.id === equipped.outfit);
  const aura = MASCOT_ACCESSORIES.find((a) => a.id === equipped.aura);
  const acc = MASCOT_ACCESSORIES.find((a) => a.id === equipped.accessory);
  const bg = MASCOT_ACCESSORIES.find((a) => a.id === equipped.background);
  const actMeta = MASCOT_ACTIONS.find((a) => a.id === action) ?? MASCOT_ACTIONS[0];
  const emoMeta = MASCOT_EMOTIONS.find((e) => e.id === emotion) ?? MASCOT_EMOTIONS[0];
  const visual = resolveMascotVisual(stage, action, emotion, equipped.outfit);

  const particleChars =
    action === 'sleep'
      ? ['Z', 'z', '💤', '🌙']
      : action === 'miss'
      ? ['💧', '☁', '💧', '🥺']
      : action === 'hype'
      ? ['⚡', '🔥', '✨', '⚡']
      : action === 'walk'
      ? ['✦', '🐾', '✨', '🐾']
      : acc?.id === 'acc-sakura'
      ? ['🌸', '❀', '🌸', '💮']
      : acc?.id === 'acc-blood-petals'
      ? ['🌹', '🩸', '✦', '🌹']
      : acc?.id === 'acc-bats'
      ? ['🦇', '✦', '🦇', '🌙']
      : [emoMeta.particle, '✦', emoMeta.particle, '✧'];

  return (
    <div
      className={`mascot-stage-box mascot-size-${size} ${bg?.cssClass ?? 'bg-obsidian'} ${aura?.cssClass ?? 'aura-none'} action-${action} emotion-${emotion} ${visual.isDedicatedArt ? 'has-dedicated-art' : ''}`}
      style={
        {
          '--mascot-accent': action !== 'idle' ? actMeta.accent : emoMeta.accent || aura?.color || stage.accent,
        } as React.CSSProperties
      }
      onClick={onClick}
    >
      <div className="mascot-aura-ring" />
      <div className="mascot-mood-tint" />

      <img
        src={visual.src}
        alt={stage.name}
        className={`mascot-img ${visual.isDedicatedArt ? '' : outfit?.cssClass ?? 'skin-default'} ${visual.isDedicatedAction ? `img-dedicated-${action}` : `img-action-${action}`}`}
      />

      {/* Falling / floating atmospheric particles */}
      <div className="mascot-particles" aria-hidden="true">
        {particleChars.map((ch, idx) => (
          <span key={`${ch}-${idx}`} className={`mp mp-${idx + 1} ${action === 'sleep' ? 'mp-sleep' : action === 'miss' ? 'mp-drop' : ''}`}>
            {ch}
          </span>
        ))}
      </div>

      {/* Classic fixed accessory sticker */}
      {acc && ['acc-crown', 'acc-glasses', 'acc-sparkle', 'acc-wings'].includes(acc.id) && (
        <span className={`mascot-acc-overlay ${acc.cssClass}`} aria-hidden="true">
          {acc.emoji}
        </span>
      )}

      {/* Status badge pill on Hero/Modal */}
      {size !== 'corner' && (
        <div className="mascot-live-badge">
          <span>{action !== 'idle' ? actMeta.emoji : emoMeta.emoji}</span>
          <em>{action !== 'idle' ? actMeta.statusText : emoMeta.label}</em>
        </div>
      )}
    </div>
  );
}

/* ---------- CORNER COMPANION WIDGET ---------- */
interface CornerMascotWidgetProps {
  stage: MascotStage;
  equipped: AppSettings['mascotEquipped'];
  action: MascotAction;
  emotion: MascotEmotion;
  stats: CollectionStats;
  isGuest: boolean;
  onOpenMascotTab: () => void;
  onHide: () => void;
}

export function CornerMascotWidget({
  stage,
  equipped,
  action,
  emotion,
  stats,
  isGuest,
  onOpenMascotTab,
  onHide,
}: CornerMascotWidgetProps) {
  const [line, setLine] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);

  const talk = () => {
    const nextLine =
      Math.random() > 0.45
        ? getMoodLine(stage.id, action, emotion)
        : pickMascotGreeting(stats, stage, isGuest);
    setLine(nextLine);
    setTimeout(() => {
      setLine((prev) => (prev === nextLine ? null : prev));
    }, 5200);
  };

  if (collapsed) {
    return (
      <button className="corner-mascot-restore" onClick={() => setCollapsed(false)} title="Повернути маскота">
        <img src={stage.image} alt={stage.name} />
      </button>
    );
  }

  const actMeta = MASCOT_ACTIONS.find((a) => a.id === action) ?? MASCOT_ACTIONS[0];

  return (
    <div className="corner-mascot-widget">
      {line && (
        <div className="corner-speech-bubble" onClick={() => setLine(null)}>
          {line}
        </div>
      )}
      <div className="corner-mascot-controls">
        <button className="corner-mini-btn" onClick={onOpenMascotTab} title="Гардероб і дії маскота">
          <Sparkles size={13} />
        </button>
        <button className="corner-mini-btn" onClick={() => setCollapsed(true)} title="Згорнути">
          <X size={13} />
        </button>
        <button className="corner-mini-btn" onClick={onHide} title="Вимкнути (повертається в меню Фон)">
          —
        </button>
      </div>
      <div className="corner-mascot-frame" onClick={talk} title="Натисни, щоб поговорити!">
        <MascotAvatar stage={stage} equipped={equipped} action={action} emotion={emotion} size="corner" />
        <div className="corner-mascot-label">
          {actMeta.emoji} {stage.name}
        </div>
      </div>
    </div>
  );
}

/* ---------- WELCOME GREETING MODAL ---------- */
interface MascotGreetingModalProps {
  stats: CollectionStats;
  settings: AppSettings;
  isGuest: boolean;
  onClose: () => void;
  onOpenMascotTab: () => void;
  onDisableLaunch: () => void;
}

export function MascotGreetingModal({
  stats,
  settings,
  isGuest,
  onClose,
  onOpenMascotTab,
  onDisableLaunch,
}: MascotGreetingModalProps) {
  const evo = getMascotStageForCount(stats.totalCollectedUnique);
  const activeStage =
    settings.mascotStageOverride === 'auto'
      ? evo.current
      : MASCOT_STAGES.find((s) => s.id === settings.mascotStageOverride) ?? evo.current;

  const [phrase, setPhrase] = useState(() =>
    settings.mascotAction !== 'idle'
      ? getMoodLine(activeStage.id, settings.mascotAction, settings.mascotEmotion)
      : pickMascotGreeting(stats, activeStage, isGuest)
  );

  return (
    <div className="modal-backdrop mascot-welcome-backdrop" onClick={onClose}>
      <div className="mascot-welcome-card" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn welcome-close" onClick={onClose} aria-label="Закрити">
          <X size={18} />
        </button>

        <MascotAvatar
          stage={activeStage}
          equipped={settings.mascotEquipped}
          action={settings.mascotAction}
          emotion={settings.mascotEmotion}
          size="modal"
          onClick={() => setPhrase(getMoodLine(activeStage.id, settings.mascotAction, settings.mascotEmotion))}
        />

        <div className="welcome-content">
          <span className="hero-pill" style={{ borderColor: activeStage.accent, color: activeStage.accent }}>
            {activeStage.title} • {activeStage.name}
          </span>
          <div className="speech-bubble">
            <p>{phrase}</p>
          </div>
          <div className="welcome-actions">
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setPhrase(getMoodLine(activeStage.id, settings.mascotAction, settings.mascotEmotion))}
            >
              <MessageCircle size={15} /> Ще фразу
            </button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                onClose();
                onOpenMascotTab();
              }}
            >
              <Sparkles size={15} /> Дії та костюми
            </button>
            <button className="btn btn-primary btn-sm" onClick={onClose}>
              На полицю →
            </button>
          </div>
          {!isGuest && (
            <button className="welcome-mute-link" onClick={onDisableLaunch}>
              Не показувати автоматично при вході
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- FULL MASCOT EVOLUTION, ACTIONS, EMOTIONS & WARDROBE ---------- */
interface MascotViewProps {
  stats: CollectionStats;
  settings: AppSettings;
  readOnly: boolean;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onActivateDevMode: () => void;
  onAddTestCans: (count: number) => void;
  onNotify: (msg: string) => void;
}

export function MascotView({
  stats,
  settings,
  readOnly,
  onUpdateSettings,
  onActivateDevMode,
  onAddTestCans,
  onNotify,
}: MascotViewProps) {
  const evo = getMascotStageForCount(stats.totalCollectedUnique);
  const [wardrobeCat, setWardrobeCat] = useState<MascotAccessory['category']>('outfit');
  const [previewStageId, setPreviewStageId] = useState<MascotStage['id'] | null>(null);
  const [promo, setPromo] = useState('');
  const devMode = settings.devMode;

  const displayedStage = previewStageId
    ? MASCOT_STAGES.find((s) => s.id === previewStageId) ?? evo.current
    : settings.mascotStageOverride === 'auto'
    ? evo.current
    : MASCOT_STAGES.find((s) => s.id === settings.mascotStageOverride) ?? evo.current;

  const isPreviewLocked = !devMode && displayedStage.minCans > stats.totalCollectedUnique;

  const [bubble, setBubble] = useState(() =>
    getMoodLine(displayedStage.id, settings.mascotAction, settings.mascotEmotion)
  );

  const handlePromoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = promo.trim().toLowerCase();
    if (!code) return;
    if (code === 'кіріл' || code === 'кирил' || code === 'kiril') {
      onActivateDevMode();
      setBubble('🔓 Секретний код прийнято! Режим розробника активовано — усе відкрито для тесту! 👑');
      setPromo('');
      return;
    }
    onNotify('Такого промокоду немає 😅 Спробуй інший!');
    setPromo('');
  };

  const handleActionPick = (actionId: MascotAction) => {
    const meta = MASCOT_ACTIONS.find((a) => a.id === actionId)!;
    const pool = meta.linesByStage[displayedStage.id];
    setBubble(pool[Math.floor(Math.random() * pool.length)]);
    if (!readOnly) onUpdateSettings({ mascotAction: actionId });
  };

  const handleEmotionPick = (emotionId: MascotEmotion) => {
    const meta = MASCOT_EMOTIONS.find((e) => e.id === emotionId)!;
    setBubble(meta.lines[Math.floor(Math.random() * meta.lines.length)]);
    if (!readOnly) onUpdateSettings({ mascotEmotion: emotionId, mascotAction: 'idle' });
  };

  const handleEquip = (item: MascotAccessory) => {
    if (readOnly) return;
    if (!devMode && !item.isUnlocked(stats)) return;
    const hasDedicatedOutfit = item.category === 'outfit' && Boolean(displayedStage.outfitImages?.[item.id]);
    onUpdateSettings({
      ...(hasDedicatedOutfit ? { mascotAction: 'idle', mascotEmotion: 'happy' } : {}),
      mascotEquipped: {
        ...settings.mascotEquipped,
        [item.category]: item.id,
      },
    });
    setBubble(
      hasDedicatedOutfit
        ? `Ооо, новий образ «${item.label}»! Унікальний арт активовано — заціни ✨`
        : `Ооо, «${item.label}» мені реально личить! Мурр~ ✨`
    );
  };

  const catItems = MASCOT_ACCESSORIES.filter((a) => a.category === wardrobeCat);

  return (
    <section className="mascot-section">
      <div className="mascot-hero-grid">
        {/* Left: Live Animated Mascot Stage */}
        <div className="glass-panel mascot-showcase-card">
          <MascotAvatar
            stage={displayedStage}
            equipped={settings.mascotEquipped}
            action={settings.mascotAction}
            emotion={settings.mascotEmotion}
            size="hero"
            onClick={() => setBubble(getMoodLine(displayedStage.id, settings.mascotAction, settings.mascotEmotion))}
          />
          <div className="speech-bubble">
            <p>{bubble}</p>
          </div>
          <div className="mascot-showcase-meta">
            <div>
              <span className="hero-pill" style={{ borderColor: displayedStage.accent, color: displayedStage.accent }}>
                {displayedStage.title}
              </span>
              <h3>{displayedStage.name}</h3>
              <p className="muted">{displayedStage.description}</p>
            </div>
            {isPreviewLocked && (
              <div className="locked-preview-banner">
                <Lock size={14} /> Прев’ю! Відкриється на {displayedStage.minCans} банках (зараз {stats.totalCollectedUnique})
              </div>
            )}
          </div>
          {!readOnly && (
            <label className="check-row">
              <input
                type="checkbox"
                checked={settings.mascotEnabledOnLaunch}
                onChange={(e) => onUpdateSettings({ mascotEnabledOnLaunch: e.target.checked })}
              />
              Вітати мене при вході на сайт
            </label>
          )}
        </div>

        {/* Right: Actions + Emotions + Evolution + Wardrobe */}
        <div className="mascot-side-stack">
          {/* Living Actions */}
          <div className="glass-panel">
            <div className="panel-head">
              <h3>🎭 Дії та стани ({displayedStage.actionImages ? 'унікальні арти!' : 'працює для всіх форм'})</h3>
            </div>
            <p className="muted small-mb">
              Коли довго не заходиш (&gt;6 год), вона автоматично сумує. Уночі (01:00–06:00) — засинає сама!
            </p>
            <div className="mood-pills-grid">
              {MASCOT_ACTIONS.map((act) => {
                const active = settings.mascotAction === act.id;
                const hasArt = Boolean(displayedStage.actionImages?.[act.id]);
                return (
                  <button
                    key={act.id}
                    className={`mood-pill ${active ? 'active' : ''}`}
                    style={
                      active
                        ? { borderColor: act.accent, background: `${act.accent}22`, color: '#fff', boxShadow: `0 0 16px ${act.accent}44` }
                        : undefined
                    }
                    onClick={() => handleActionPick(act.id)}
                  >
                    <span className="mood-emoji">{act.emoji}</span>
                    <strong>{act.label}</strong>
                    {hasArt && <small style={{ fontSize: 9, color: act.accent, fontWeight: 700 }}>АРТ ✨</small>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 8 Emotions Pack */}
          <div className="glass-panel">
            <div className="panel-head">
              <h3>💫 Емоції ({displayedStage.emotionImages ? 'усі 8 з артами Королеви!' : '8 емоцій'})</h3>
            </div>
            <div className="emotions-grid">
              {MASCOT_EMOTIONS.map((em) => {
                const active = settings.mascotAction === 'idle' && settings.mascotEmotion === em.id;
                const hasArt = Boolean(displayedStage.emotionImages?.[em.id]);
                return (
                  <button
                    key={em.id}
                    className={`emotion-btn ${active ? 'active' : ''}`}
                    style={
                      active
                        ? { borderColor: em.accent, background: `${em.accent}22`, color: '#fff', boxShadow: `0 0 14px ${em.accent}44` }
                        : undefined
                    }
                    onClick={() => handleEmotionPick(em.id)}
                  >
                    <span>{em.emoji}</span>
                    <small>{em.label}{hasArt ? ' ✨' : ''}</small>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Evolution Roadmap */}
          <div className="glass-panel">
            <div className="panel-head">
              <Sparkles size={18} color={evo.current.accent} />
              <h3>Еволюція ЕнергоКіці</h3>
            </div>
            <div className="evo-progress-info">
              <span>
                Зараз: <strong>{stats.totalCollectedUnique}</strong> банок
              </span>
              <span>
                {evo.next
                  ? `До «${evo.next.name}»: ще ${evo.remaining} шт.`
                  : '🏆 Максимальна форма досягнута!'}
              </span>
            </div>
            <div className="bar-track evo-track">
              <div
                className="bar-fill"
                style={{
                  width: `${evo.progressPct}%`,
                  background: `linear-gradient(90deg, ${evo.current.accent}, ${evo.next?.accent ?? '#f5b942'})`,
                }}
              />
            </div>

            <div className="evo-cards">
              {MASCOT_STAGES.map((st) => {
                const unlocked = devMode || stats.totalCollectedUnique >= st.minCans;
                const active = displayedStage.id === st.id;
                return (
                  <button
                    key={st.id}
                    className={`evo-card ${active ? 'active' : ''} ${unlocked ? 'unlocked' : 'locked'}`}
                    style={{ '--stage-accent': st.accent } as React.CSSProperties}
                    onClick={() => {
                      setPreviewStageId(st.id);
                      if (!readOnly && unlocked) {
                        onUpdateSettings({ mascotStageOverride: st.id });
                      }
                      setBubble(
                        unlocked
                          ? `Форма «${st.name}» активована!`
                          : `Це мій вигляд на ${st.minCans}+ банок! Ще трошки і відкриємо ✨`
                      );
                    }}
                  >
                    <img src={st.image} alt={st.name} />
                    <div className="evo-card-info">
                      <strong>{st.name}</strong>
                      <span>{st.maxCans ? `${st.minCans}–${st.maxCans}` : `${st.minCans}+`} банок</span>
                      {!unlocked && <Lock size={12} className="evo-lock-icon" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Wardrobe */}
          <div className="glass-panel">
            <div className="panel-head">
              <h3>👗 Костюми, скіни, аури та атмосфера</h3>
            </div>
            <div className="status-tabs wardrobe-tabs">
              {[
                { id: 'outfit', label: '🎨 Костюми' },
                { id: 'aura', label: '⚡ Аури' },
                { id: 'accessory', label: '🌸 Ефекти' },
                { id: 'background', label: '🌑 Фони' },
              ].map((t) => (
                <button
                  key={t.id}
                  className={`status-tab ${wardrobeCat === t.id ? 'active' : ''}`}
                  onClick={() => setWardrobeCat(t.id as MascotAccessory['category'])}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="wardrobe-grid">
              {catItems.map((item) => {
                const unlocked = devMode || item.isUnlocked(stats);
                const equipped = settings.mascotEquipped[item.category] === item.id;
                const hasArt = item.category === 'outfit' && Boolean(displayedStage.outfitImages?.[item.id]);
                return (
                  <button
                    key={item.id}
                    className={`wardrobe-item ${equipped ? 'equipped' : ''} ${unlocked ? 'unlocked' : 'locked'}`}
                    disabled={readOnly || !unlocked}
                    onClick={() => handleEquip(item)}
                  >
                    <span className="wardrobe-emoji">{item.emoji}</span>
                    <strong>{item.label}{hasArt ? ' ✨' : ''}</strong>
                    <small>{equipped ? '✅ Одягнено' : unlocked ? (hasArt ? 'Унікальний арт' : 'Надіти') : `🔒 ${item.unlockRequirement}`}</small>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Disguised Promo Code / Secret Developer Mode */}
          {!readOnly && (
            <div className="glass-panel">
              <div className="panel-head">
                <h3>🎁 Промокод на костюми</h3>
              </div>
              {devMode ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div className="hero-pill" style={{ alignSelf: 'flex-start' }}>
                    🔓 РЕЖИМ РОЗРОБНИКА АКТИВНИЙ — усе відкрито!
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => onAddTestCans(10)}>
                      +10 тест-банок
                    </button>
                    <button className="btn btn-secondary btn-sm" onClick={() => onAddTestCans(30)}>
                      +30 тест-банок
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        handleActionPick('miss');
                        onNotify('Тест стану «Скучає»!');
                      }}
                    >
                      Тест: Скучає
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        handleActionPick('sleep');
                        onNotify('Тест стану «Спить»!');
                      }}
                    >
                      Тест: Спить
                    </button>
                    <button
                      className="btn btn-danger-ghost btn-sm"
                      onClick={() => {
                        onUpdateSettings({ devMode: false });
                        setPreviewStageId(null);
                        onNotify('Режим розробника вимкнено');
                      }}
                    >
                      Вимкнути DEV
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handlePromoSubmit}
                  style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}
                >
                  <input
                    className="input"
                    style={{ flex: '1 1 180px' }}
                    value={promo}
                    onChange={(e) => setPromo(e.target.value)}
                    placeholder="Введи промокод..."
                  />
                  <button type="submit" className="btn btn-primary btn-sm">
                    Активувати
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
