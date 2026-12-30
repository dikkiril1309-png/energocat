import { useState } from 'react';
import { Award, CheckCircle2, Lock } from 'lucide-react';
import { CollectionStats } from '../types';
import { ACHIEVEMENTS } from '../data/constants';

interface AchievementsViewProps {
  stats: CollectionStats;
}

const RARITY_LABELS = {
  common: 'Звичайна',
  rare: 'Рідкісна',
  epic: 'Епічна',
  legendary: 'Легендарна',
};

export function AchievementsView({ stats }: AchievementsViewProps) {
  const [filter, setFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

  const items = ACHIEVEMENTS.map((a) => {
    const p = a.progress(stats);
    const unlocked = p.current >= p.target;
    const pct = Math.min(100, Math.round((p.current / p.target) * 100));
    return { ...a, current: Math.min(p.current, p.target), target: p.target, unlocked, pct };
  });

  const unlockedCount = items.filter((i) => i.unlocked).length;
  const totalPct = Math.round((unlockedCount / items.length) * 100);

  const visible = items.filter((i) => {
    if (filter === 'unlocked') return i.unlocked;
    if (filter === 'locked') return !i.unlocked;
    return true;
  });

  return (
    <section className="achievements-section">
      <div className="glass-panel ach-hero">
        <div className="ach-hero-left">
          <Award size={36} className="ach-trophy" />
          <div>
            <h2>Ачівки колекціонера</h2>
            <p className="muted">
              Відкрито <strong>{unlockedCount}</strong> з <strong>{items.length}</strong> ({totalPct}%)
            </p>
          </div>
        </div>
        <div className="ach-master-bar">
          <div className="ach-master-fill" style={{ width: `${totalPct}%` }} />
        </div>
      </div>

      <div className="status-tabs">
        {[
          { id: 'all', label: `Усі (${items.length})` },
          { id: 'unlocked', label: `Відкриті (${unlockedCount})` },
          { id: 'locked', label: `У процесі (${items.length - unlockedCount})` },
        ].map((t) => (
          <button
            key={t.id}
            className={`status-tab ${filter === t.id ? 'active' : ''}`}
            onClick={() => setFilter(t.id as 'all' | 'unlocked' | 'locked')}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="ach-grid">
        {visible.map((ach) => (
          <article
            key={ach.id}
            className={`ach-card rarity-${ach.rarity} ${ach.unlocked ? 'unlocked' : 'locked'}`}
          >
            <div className="ach-top">
              <div className="ach-emoji">{ach.emoji}</div>
              <span className={`rarity-badge rarity-badge-${ach.rarity}`}>
                {RARITY_LABELS[ach.rarity]}
              </span>
            </div>
            <h3>{ach.title}</h3>
            <p>{ach.description}</p>
            <div className="ach-progress-row">
              <div className="bar-track">
                <div className="bar-fill ach-fill" style={{ width: `${ach.pct}%` }} />
              </div>
              <span className="ach-count">
                {ach.unlocked ? (
                  <>
                    <CheckCircle2 size={14} /> Готово!
                  </>
                ) : (
                  <>
                    <Lock size={12} /> {ach.current}/{ach.target}
                  </>
                )}
              </span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
