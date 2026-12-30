import { Crown, Flame, Globe, Palette, Sparkles, Tag, Wallet, Zap } from 'lucide-react';
import { CanItem, CollectionStats } from '../types';
import { COLOR_MAP, COLOR_PALETTE } from '../data/constants';
import { CanArt } from './CanArt';

interface StatsViewProps {
  cans: CanItem[];
  stats: CollectionStats;
  onSelectCan: (can: CanItem) => void;
}

export function StatsView({ cans, stats, onSelectCan }: StatsViewProps) {
  const topBrands = Object.entries(stats.brandCounts).sort((a, b) => b[1] - a[1]);
  const maxBrand = topBrands[0]?.[1] ?? 1;

  const topCountries = Object.entries(stats.countryCounts).sort((a, b) => b[1] - a[1]);
  const maxCountry = topCountries[0]?.[1] ?? 1;

  const colorEntries = COLOR_PALETTE.map((c) => ({
    ...c,
    count: stats.colorCounts[c.id] ?? 0,
  })).filter((c) => c.count > 0);
  const totalColored = colorEntries.reduce((acc, c) => acc + c.count, 0) || 1;

  const crownedCans = cans.filter((c) => c.status !== 'wishlist' && c.reaction === 'crown');
  const coffeeEquiv = Math.round(stats.totalCaffeineMg / 90);
  const avgPrice =
    stats.totalCollectedUnits > 0 ? Math.round(stats.totalSpentUah / stats.totalCollectedUnits) : 0;

  return (
    <section className="stats-section">
      <div className="section-hero-row">
        <div>
          <h2>Статистика колекції</h2>
          <p className="muted">Скільки енергії, літрів, грошей та брендів вже підкорено</p>
        </div>
        <div className="hero-pill">
          <Sparkles size={15} /> ≈ {coffeeEquiv} чашок кави кофеїну
        </div>
      </div>

      {/* Main KPI Grid */}
      <div className="stats-kpi-grid">
        <div className="stat-tile accent-lime">
          <Zap size={20} />
          <div>
            <span>Унікальних / Усього</span>
            <strong>{stats.totalCollectedUnique} / {stats.totalCollectedUnits} шт.</strong>
          </div>
        </div>
        <div className="stat-tile accent-cyan">
          <Flame size={20} />
          <div>
            <span>Випито / зібрано літрів</span>
            <strong>{stats.totalLiters} л</strong>
          </div>
        </div>
        <div className="stat-tile accent-gold">
          <Wallet size={20} />
          <div>
            <span>Витрачено (орієнтовно)</span>
            <strong>{stats.totalSpentUah.toLocaleString('uk-UA')} ₴</strong>
            <small>≈ {avgPrice} ₴ за банку</small>
          </div>
        </div>
        <div className="stat-tile accent-purple">
          <Tag size={20} />
          <div>
            <span>Брендів / Країн</span>
            <strong>{stats.uniqueBrands} / {stats.uniqueCountries}</strong>
          </div>
        </div>
      </div>

      {/* Color Spectrum */}
      <div className="glass-panel">
        <div className="panel-head">
          <Palette size={18} />
          <h3>Спектр кольорів полиці</h3>
        </div>
        {colorEntries.length === 0 ? (
          <p className="muted">Додай банки, щоб побачити веселку кольорів!</p>
        ) : (
          <>
            <div className="spectrum-bar">
              {colorEntries.map((c) => (
                <div
                  key={c.id}
                  className="spectrum-seg"
                  title={`${c.label}: ${c.count}`}
                  style={{
                    width: `${(c.count / totalColored) * 100}%`,
                    background: c.hex,
                    boxShadow: `0 0 12px ${c.hex}88`,
                  }}
                />
              ))}
            </div>
            <div className="spectrum-legend">
              {colorEntries
                .sort((a, b) => b.count - a.count)
                .map((c) => (
                  <span key={c.id} className="legend-chip">
                    <i style={{ background: c.hex, boxShadow: `0 0 8px ${c.hex}` }} />
                    {c.label}: <strong>{c.count}</strong>
                  </span>
                ))}
            </div>
          </>
        )}
      </div>

      {/* Brands + Countries */}
      <div className="stats-two-col">
        <div className="glass-panel">
          <div className="panel-head">
            <Tag size={18} />
            <h3>Топ брендів</h3>
          </div>
          <div className="bars-list">
            {topBrands.length === 0 ? (
              <p className="muted">Поки що порожньо</p>
            ) : (
              topBrands.map(([brand, count], idx) => (
                <div key={brand} className="bar-item">
                  <div className="bar-label-row">
                    <span>
                      <em className="rank-num">#{idx + 1}</em> {brand}
                    </span>
                    <strong>{count}</strong>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${(count / maxBrand) * 100}%`,
                        background:
                          idx === 0
                            ? 'linear-gradient(90deg,#39ff14,#00f0ff)'
                            : idx === 1
                            ? 'linear-gradient(90deg,#00f0ff,#3b82f6)'
                            : 'linear-gradient(90deg,#a855f7,#ff3ea5)',
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="glass-panel">
          <div className="panel-head">
            <Globe size={18} />
            <h3>Географія колекції</h3>
          </div>
          <div className="bars-list">
            {topCountries.length === 0 ? (
              <p className="muted">Поки що порожньо</p>
            ) : (
              topCountries.map(([country, count]) => (
                <div key={country} className="bar-item">
                  <div className="bar-label-row">
                    <span>{country}</span>
                    <strong>{count}</strong>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${(count / maxCountry) * 100}%`,
                        background: 'linear-gradient(90deg,#f5b942,#ff7b00)',
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Reaction summary + Hall of Fame */}
      <div className="glass-panel">
        <div className="panel-head">
          <Crown size={18} color="#f5b942" />
          <h3>Зала Слави (твої Корони)</h3>
        </div>
        <div className="reaction-summary-row">
          <span className="rs-pill gold">👑 Корона: {stats.crownsCount}</span>
          <span className="rs-pill pink">❤️ Зайшло: {stats.likesCount}</span>
          <span className="rs-pill red">👎 Не дуже: {stats.dislikesCount}</span>
          <span className="rs-pill cyan">🧊 Zero: {stats.sugarFreeCount}</span>
          <span className="rs-pill purple">💎 Лімітки: {stats.limitedCount}</span>
        </div>

        {crownedCans.length === 0 ? (
          <p className="muted">Постав 👑 на улюблені банки на полиці, і вони з’являться тут!</p>
        ) : (
          <div className="hall-grid">
            {crownedCans.map((can) => {
              const accent = can.accentHex || COLOR_MAP[can.color].hex;
              return (
                <button
                  key={can.id}
                  className="hall-card"
                  style={{ '--can-accent': accent } as React.CSSProperties}
                  onClick={() => onSelectCan(can)}
                >
                  <CanArt can={can} size="sm" />
                  <div className="hall-meta">
                    <span className="hall-brand">{can.brand}</span>
                    <strong>{can.name}</strong>
                    <small>{can.flavor}</small>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
