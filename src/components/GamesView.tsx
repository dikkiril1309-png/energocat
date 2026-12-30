import { useMemo, useState } from 'react';
import { Crown, Dices, Flame, RotateCcw, Sparkles, Swords, Trophy } from 'lucide-react';
import { CanItem } from '../types';
import { COLOR_MAP, COLOR_PALETTE } from '../data/constants';
import { CanArt } from './CanArt';

interface GamesViewProps {
  cans: CanItem[];
  readOnly: boolean;
  onCrownWinner: (id: string) => void;
}

type GameTab = 'wheel' | 'battle' | 'quiz';

export function GamesView({ cans, readOnly, onCrownWinner }: GamesViewProps) {
  const [gameTab, setGameTab] = useState<GameTab>('wheel');
  const pool = useMemo(() => cans.filter((c) => c.status !== 'wishlist'), [cans]);

  return (
    <section className="games-section">
      <div className="section-hero-row">
        <div>
          <h2>Ігрова зона ⚡</h2>
          <p className="muted">Крути колесо, влаштовуй батли смаків і перевіряй пам’ять по своїй полиці</p>
        </div>
      </div>

      <div className="status-tabs">
        <button className={`status-tab ${gameTab === 'wheel' ? 'active' : ''}`} onClick={() => setGameTab('wheel')}>
          <Dices size={15} /> Рулетка «Що випити?»
        </button>
        <button className={`status-tab ${gameTab === 'battle' ? 'active' : ''}`} onClick={() => setGameTab('battle')}>
          <Swords size={15} /> Батл Смаків
        </button>
        <button className={`status-tab ${gameTab === 'quiz' ? 'active' : ''}`} onClick={() => setGameTab('quiz')}>
          <Sparkles size={15} /> Вгадай колір
        </button>
      </div>

      {pool.length < 2 ? (
        <div className="empty-shelf">
          <Sparkles size={34} />
          <h3>Треба хоча б 2 банки в колекції</h3>
          <p>Додай більше енергетиків на полицю, щоб запускати міні-ігри!</p>
        </div>
      ) : gameTab === 'wheel' ? (
        <WheelGame pool={pool} />
      ) : gameTab === 'battle' ? (
        <BattleGame pool={pool} readOnly={readOnly} onCrownWinner={onCrownWinner} />
      ) : (
        <ColorQuizGame pool={pool} />
      )}
    </section>
  );
}

/* ---------- 1. WHEEL ---------- */
function WheelGame({ pool }: { pool: CanItem[] }) {
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<CanItem | null>(null);

  const items = useMemo(() => {
    const base = onlyFavorites ? pool.filter((c) => c.reaction === 'crown' || c.reaction === 'like') : pool;
    return base.length >= 2 ? base.slice(0, 12) : pool.slice(0, 12);
  }, [pool, onlyFavorites]);

  const sliceAngle = 360 / items.length;

  const spin = () => {
    if (spinning) return;
    setWinner(null);
    setSpinning(true);
    const winnerIndex = Math.floor(Math.random() * items.length);
    const extraSpins = 5 + Math.floor(Math.random() * 3);
    // Target so pointer at top (0 deg / -90 deg in SVG) lands on winnerIndex center
    const sliceCenter = winnerIndex * sliceAngle + sliceAngle / 2;
    const currentNorm = ((rotation % 360) + 360) % 360;
    const delta = extraSpins * 360 + (360 - sliceCenter) - currentNorm;
    const nextRotation = rotation + delta;
    setRotation(nextRotation);

    setTimeout(() => {
      setSpinning(false);
      setWinner(items[winnerIndex]);
    }, 3600);
  };

  return (
    <div className="game-panel">
      <div className="wheel-layout">
        <div className="wheel-container">
          <div className="wheel-pointer">▼</div>
          <svg
            viewBox="0 0 300 300"
            className="wheel-svg"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: spinning ? 'transform 3.5s cubic-bezier(0.15, 0.85, 0.2, 1)' : 'none',
            }}
          >
            {items.map((can, i) => {
              const startAngle = (i * sliceAngle - 90) * (Math.PI / 180);
              const endAngle = ((i + 1) * sliceAngle - 90) * (Math.PI / 180);
              const x1 = 150 + 140 * Math.cos(startAngle);
              const y1 = 150 + 140 * Math.sin(startAngle);
              const x2 = 150 + 140 * Math.cos(endAngle);
              const y2 = 150 + 140 * Math.sin(endAngle);
              const largeArc = sliceAngle > 180 ? 1 : 0;
              const col = can.accentHex || COLOR_MAP[can.color].hex;
              const midAngle = ((i + 0.5) * sliceAngle - 90) * (Math.PI / 180);
              const tx = 150 + 88 * Math.cos(midAngle);
              const ty = 150 + 88 * Math.sin(midAngle);
              const textRot = (i + 0.5) * sliceAngle;

              return (
                <g key={can.id}>
                  <path
                    d={`M150,150 L${x1},${y1} A140,140 0 ${largeArc},1 ${x2},${y2} Z`}
                    fill={col}
                    fillOpacity="0.28"
                    stroke={col}
                    strokeWidth="2"
                  />
                  <text
                    x={tx}
                    y={ty}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={items.length > 8 ? '8.5' : '10'}
                    fontWeight="700"
                    fill="#f8fafc"
                    transform={`rotate(${textRot}, ${tx}, ${ty})`}
                  >
                    {can.name.slice(0, 12)}
                  </text>
                </g>
              );
            })}
            <circle cx="150" cy="150" r="24" fill="#0b0e18" stroke="#39ff14" strokeWidth="3" />
            <text x="150" y="155" textAnchor="middle" fontSize="18">⚡</text>
          </svg>
        </div>

        <div className="wheel-side">
          <h3>Який енергетик сьогодні?</h3>
          <p className="muted">Довірся неоновій рулетці! Вона вибере баночку з твоєї колекції.</p>

          <label className="check-row">
            <input
              type="checkbox"
              checked={onlyFavorites}
              onChange={(e) => setOnlyFavorites(e.target.checked)}
            />
            Тільки улюблені (👑 та ❤️)
          </label>

          <button className="btn btn-primary btn-lg" onClick={spin} disabled={spinning}>
            <Dices size={18} />
            {spinning ? 'Крутиться...' : 'Крутити колесо!'}
          </button>

          {winner && (
            <div className="winner-card" style={{ '--can-accent': winner.accentHex || COLOR_MAP[winner.color].hex } as React.CSSProperties}>
              <CanArt can={winner} size="sm" />
              <div>
                <span className="winner-tag">🎉 Сьогодні твій вибір:</span>
                <h4>{winner.brand} — {winner.name}</h4>
                <p>{winner.flavor || 'Освіжаючий заряд!'}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- 2. BATTLE TOURNAMENT ---------- */
function BattleGame({
  pool,
  readOnly,
  onCrownWinner,
}: {
  pool: CanItem[];
  readOnly: boolean;
  onCrownWinner: (id: string) => void;
}) {
  const shuffle = (arr: CanItem[]) => [...arr].sort(() => Math.random() - 0.5);

  const [queue, setQueue] = useState<CanItem[]>(() => shuffle(pool).slice(0, Math.min(8, pool.length)));
  const [nextRound, setNextRound] = useState<CanItem[]>([]);
  const [champion, setChampion] = useState<CanItem | null>(null);
  const [crownedId, setCrownedId] = useState<string | null>(null);

  const pair = queue.length >= 2 ? [queue[0], queue[1]] : null;

  const restart = () => {
    setQueue(shuffle(pool).slice(0, Math.min(8, pool.length)));
    setNextRound([]);
    setChampion(null);
    setCrownedId(null);
  };

  const pick = (chosen: CanItem) => {
    const rest = queue.slice(2);
    const updatedNext = [...nextRound, chosen];

    if (rest.length === 1) {
      // Bye goes to next round
      updatedNext.push(rest[0]);
      setQueue(updatedNext);
      setNextRound([]);
    } else if (rest.length === 0) {
      if (updatedNext.length === 1) {
        setChampion(updatedNext[0]);
        setQueue([]);
        setNextRound([]);
      } else {
        setQueue(updatedNext);
        setNextRound([]);
      }
    } else {
      setQueue(rest);
      setNextRound(updatedNext);
    }
  };

  if (champion) {
    return (
      <div className="game-panel champion-panel">
        <Trophy size={42} color="#f5b942" />
        <h3>Чемпіон Батлу!</h3>
        <div
          className="champion-stage"
          style={{ '--can-accent': champion.accentHex || COLOR_MAP[champion.color].hex } as React.CSSProperties}
        >
          <CanArt can={champion} size="lg" />
          <div className="champion-info">
            <span className="can-brand">{champion.brand}</span>
            <h2>{champion.name}</h2>
            <p className="muted">{champion.flavor}</p>
          </div>
        </div>
        <div className="champion-actions">
          {!readOnly && champion.reaction !== 'crown' && crownedId !== champion.id && (
            <button
              className="btn btn-primary"
              onClick={() => {
                onCrownWinner(champion.id);
                setCrownedId(champion.id);
              }}
            >
              <Crown size={16} /> Дати Корону 👑
            </button>
          )}
          {crownedId === champion.id && <span className="hero-pill">👑 Короновано!</span>}
          <button className="btn btn-secondary" onClick={restart}>
            <RotateCcw size={16} /> Новий турнір
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="game-panel">
      <div className="battle-header">
        <div>
          <h3>Хто крутіший? Обери свого фаворита!</h3>
          <p className="muted">Залишилось претендентів у раунді: {queue.length + nextRound.length}</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={restart}>
          <RotateCcw size={14} /> Перемішати
        </button>
      </div>

      {pair && (
        <div className="battle-arena">
          <button
            className="battle-card"
            style={{ '--can-accent': pair[0].accentHex || COLOR_MAP[pair[0].color].hex } as React.CSSProperties}
            onClick={() => pick(pair[0])}
          >
            <CanArt can={pair[0]} size="md" />
            <span className="can-brand">{pair[0].brand}</span>
            <strong>{pair[0].name}</strong>
            <small>{pair[0].flavor || `${pair[0].volumeMl} мл`}</small>
          </button>

          <div className="battle-vs">
            <Flame size={22} />
            <span>VS</span>
          </div>

          <button
            className="battle-card"
            style={{ '--can-accent': pair[1].accentHex || COLOR_MAP[pair[1].color].hex } as React.CSSProperties}
            onClick={() => pick(pair[1])}
          >
            <CanArt can={pair[1]} size="md" />
            <span className="can-brand">{pair[1].brand}</span>
            <strong>{pair[1].name}</strong>
            <small>{pair[1].flavor || `${pair[1].volumeMl} мл`}</small>
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- 3. COLOR QUIZ ---------- */
function ColorQuizGame({ pool }: { pool: CanItem[] }) {
  const [target, setTarget] = useState<CanItem>(() => pool[Math.floor(Math.random() * pool.length)]);
  const [picked, setPicked] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);

  const options = useMemo(() => {
    const correct = COLOR_MAP[target.color];
    const others = COLOR_PALETTE.filter((c) => c.id !== target.color)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    return [correct, ...others].sort(() => Math.random() - 0.5);
  }, [target]);

  const handleGuess = (colorId: string) => {
    if (picked) return;
    setPicked(colorId);
    if (colorId === target.color) {
      const next = streak + 1;
      setStreak(next);
      setBest((b) => Math.max(b, next));
    } else {
      setStreak(0);
    }
  };

  const nextRound = () => {
    const candidates = pool.filter((c) => c.id !== target.id);
    setTarget(candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0]);
    setPicked(null);
  };

  return (
    <div className="game-panel quiz-panel">
      <div className="quiz-top">
        <div>
          <h3>Вгадай колір банки!</h3>
          <p className="muted">Наскільки добре ти пам’ятаєш власну полицю?</p>
        </div>
        <div className="quiz-scores">
          <span className="hero-pill">🔥 Серія: {streak}</span>
          <span className="hero-pill">🏆 Рекорд: {best}</span>
        </div>
      </div>

      <div className="quiz-question-box">
        <span className="quiz-brand">{target.brand}</span>
        <h2>{target.name}</h2>
        <p className="muted">{target.flavor || `${target.volumeMl} мл • ${target.country}`}</p>
      </div>

      <div className="quiz-options">
        {options.map((opt) => {
          const isCorrect = opt.id === target.color;
          const isPicked = picked === opt.id;
          let cls = 'quiz-opt';
          if (picked) {
            if (isCorrect) cls += ' correct';
            else if (isPicked) cls += ' wrong';
          }
          return (
            <button key={opt.id} className={cls} onClick={() => handleGuess(opt.id)} disabled={Boolean(picked)}>
              <span className="color-dot" style={{ background: opt.hex, boxShadow: `0 0 12px ${opt.hex}` }} />
              {opt.label}
            </button>
          );
        })}
      </div>

      {picked && (
        <div className="quiz-feedback">
          <span>
            {picked === target.color
              ? '🎯 Точно в яблучко! Пам’ять топ!'
              : `😅 Майже! Правильний колір — ${COLOR_MAP[target.color].label}`}
          </span>
          <button className="btn btn-primary btn-sm" onClick={nextRound}>
            Далі →
          </button>
        </div>
      )}
    </div>
  );
}
