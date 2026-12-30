import { useMemo, useState } from 'react';
import {
  Crown,
  Filter,
  Grid2X2,
  Heart,
  List,
  Meh,
  Plus,
  Search,
  Sparkles,
  Star,
  ThumbsDown,
  X,
} from 'lucide-react';
import { CanColor, CanItem, CanReaction, CanStatus, CollectionStats } from '../types';
import { COLOR_MAP, COLOR_PALETTE } from '../data/constants';
import { CanArt } from './CanArt';

interface ShelfViewProps {
  cans: CanItem[];
  stats: CollectionStats;
  readOnly: boolean;
  onAddNew: () => void;
  onSelectCan: (can: CanItem) => void;
  onQuickReaction: (id: string, reaction: CanReaction) => void;
  onMoveWishlistToCollected: (id: string) => void;
}

type StatusFilter = 'all' | CanStatus;
type SortMode = 'newest' | 'brand' | 'color' | 'rating' | 'price-desc' | 'volume-desc';

const REACTION_META: Record<Exclude<CanReaction, null>, { icon: JSX.Element; label: string; color: string }> = {
  crown: { icon: <Crown size={13} />, label: 'Корона', color: '#f5b942' },
  like: { icon: <Heart size={13} />, label: 'Лайк', color: '#ff3ea5' },
  neutral: { icon: <Meh size={13} />, label: 'Ок', color: '#00f0ff' },
  dislike: { icon: <ThumbsDown size={13} />, label: 'Не дуже', color: '#ff5252' },
};

export function ShelfView({
  cans,
  stats,
  readOnly,
  onAddNew,
  onSelectCan,
  onQuickReaction,
  onMoveWishlistToCollected,
}: ShelfViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [brandFilter, setBrandFilter] = useState<string>('ALL');
  const [colorFilter, setColorFilter] = useState<CanColor | 'ALL'>('ALL');
  const [reactionFilter, setReactionFilter] = useState<Exclude<CanReaction, null> | 'ALL'>('ALL');
  const [sugarFreeOnly, setSugarFreeOnly] = useState(false);
  const [limitedOnly, setLimitedOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const availableBrands = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of cans) {
      map.set(c.brand, (map.get(c.brand) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [cans]);

  const availableColors = useMemo(() => {
    const set = new Set<CanColor>(cans.map((c) => c.color));
    return COLOR_PALETTE.filter((c) => set.has(c.id));
  }, [cans]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = cans.filter((can) => {
      if (statusFilter === 'collected' && can.status === 'wishlist') return false;
      if (statusFilter === 'wishlist' && can.status !== 'wishlist') return false;
      if (statusFilter === 'duplicate' && can.status !== 'duplicate' && can.quantity <= 1) return false;
      if (brandFilter !== 'ALL' && can.brand !== brandFilter) return false;
      if (colorFilter !== 'ALL' && can.color !== colorFilter) return false;
      if (reactionFilter !== 'ALL' && can.reaction !== reactionFilter) return false;
      if (sugarFreeOnly && !can.sugarFree) return false;
      if (limitedOnly && !can.limitedEdition) return false;
      if (q) {
        const hay = `${can.brand} ${can.name} ${can.flavor} ${can.country} ${can.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const colorOrder = COLOR_PALETTE.map((c) => c.id);
    return [...list].sort((a, b) => {
      switch (sortMode) {
        case 'brand':
          return a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name);
        case 'color':
          return colorOrder.indexOf(a.color) - colorOrder.indexOf(b.color);
        case 'rating':
          return (b.rating || 0) - (a.rating || 0);
        case 'price-desc':
          return (b.priceUah || 0) - (a.priceUah || 0);
        case 'volume-desc':
          return (b.volumeMl || 0) - (a.volumeMl || 0);
        case 'newest':
        default:
          return new Date(b.dateAdded).getTime() - new Date(a.dateAdded).getTime();
      }
    });
  }, [cans, statusFilter, brandFilter, colorFilter, reactionFilter, sugarFreeOnly, limitedOnly, search, sortMode]);

  const activeFiltersCount =
    (brandFilter !== 'ALL' ? 1 : 0) +
    (colorFilter !== 'ALL' ? 1 : 0) +
    (reactionFilter !== 'ALL' ? 1 : 0) +
    (sugarFreeOnly ? 1 : 0) +
    (limitedOnly ? 1 : 0) +
    (search.trim() ? 1 : 0);

  const resetFilters = () => {
    setBrandFilter('ALL');
    setColorFilter('ALL');
    setReactionFilter('ALL');
    setSugarFreeOnly(false);
    setLimitedOnly(false);
    setSearch('');
  };

  return (
    <section className="shelf-section">
      {/* KPI strip */}
      <div className="kpi-strip">
        <div className="kpi-card neon-lime">
          <span className="kpi-label">Унікальних</span>
          <strong className="kpi-value">{stats.totalCollectedUnique}</strong>
        </div>
        <div className="kpi-card neon-cyan">
          <span className="kpi-label">Літрів усього</span>
          <strong className="kpi-value">{stats.totalLiters} л</strong>
        </div>
        <div className="kpi-card neon-gold">
          <span className="kpi-label">Корон (Топ)</span>
          <strong className="kpi-value">{stats.crownsCount}</strong>
        </div>
        <div className="kpi-card neon-pink">
          <span className="kpi-label">Вішліст</span>
          <strong className="kpi-value">{stats.totalWishlist}</strong>
        </div>
      </div>

      {/* Status tabs + Search + Sort */}
      <div className="shelf-toolbar">
        <div className="status-tabs">
          {[
            { id: 'all', label: `Усі (${cans.length})` },
            { id: 'collected', label: `В колекції (${stats.totalCollectedUnique})` },
            { id: 'wishlist', label: `Вішліст (${stats.totalWishlist})` },
            { id: 'duplicate', label: `Дублі (${stats.totalDuplicates})` },
          ].map((tab) => (
            <button
              key={tab.id}
              className={`status-tab ${statusFilter === tab.id ? 'active' : ''}`}
              onClick={() => setStatusFilter(tab.id as StatusFilter)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="toolbar-controls">
          <div className="search-box">
            <Search size={16} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Пошук бренду, смаку, країни..."
            />
            {search && (
              <button className="search-clear" onClick={() => setSearch('')} aria-label="Очистити">
                <X size={14} />
              </button>
            )}
          </div>

          <select
            className="select-input"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
          >
            <option value="newest">Спочатку нові</option>
            <option value="brand">За брендом</option>
            <option value="color">За кольором</option>
            <option value="rating">За оцінкою</option>
            <option value="price-desc">За ціною ↓</option>
            <option value="volume-desc">За об’ємом ↓</option>
          </select>

          <div className="view-toggle">
            <button
              className={viewMode === 'grid' ? 'active' : ''}
              onClick={() => setViewMode('grid')}
              title="Сітка полиці"
            >
              <Grid2X2 size={16} />
            </button>
            <button
              className={viewMode === 'list' ? 'active' : ''}
              onClick={() => setViewMode('list')}
              title="Список"
            >
              <List size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Filter panel: Brands + Color Palette + Reactions */}
      <div className="filter-panel">
        <div className="filter-row">
          <span className="filter-tag">
            <Filter size={13} /> Бренд
          </span>
          <div className="chip-scroll">
            <button
              className={`filter-chip ${brandFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => setBrandFilter('ALL')}
            >
              Усі бренди
            </button>
            {availableBrands.map(([brand, count]) => (
              <button
                key={brand}
                className={`filter-chip ${brandFilter === brand ? 'active' : ''}`}
                onClick={() => setBrandFilter(brandFilter === brand ? 'ALL' : brand)}
              >
                {brand} <span className="chip-count">{count}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="filter-row">
          <span className="filter-tag">🎨 Колір</span>
          <div className="color-filter-dots">
            <button
              className={`filter-chip ${colorFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => setColorFilter('ALL')}
            >
              Усі
            </button>
            {availableColors.map((col) => {
              const active = colorFilter === col.id;
              return (
                <button
                  key={col.id}
                  className={`color-pill ${active ? 'active' : ''}`}
                  style={
                    active
                      ? { borderColor: col.hex, boxShadow: `0 0 14px ${col.hex}66`, color: '#fff' }
                      : undefined
                  }
                  onClick={() => setColorFilter(active ? 'ALL' : col.id)}
                >
                  <span className="color-dot" style={{ background: col.hex, boxShadow: `0 0 8px ${col.hex}` }} />
                  {col.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="filter-row filter-row-compact">
          <div className="chip-scroll">
            {(Object.keys(REACTION_META) as Exclude<CanReaction, null>[]).map((rk) => {
              const meta = REACTION_META[rk];
              const active = reactionFilter === rk;
              return (
                <button
                  key={rk}
                  className={`filter-chip reaction-chip ${active ? 'active' : ''}`}
                  style={active ? { borderColor: meta.color, color: meta.color, boxShadow: `0 0 12px ${meta.color}44` } : undefined}
                  onClick={() => setReactionFilter(active ? 'ALL' : rk)}
                >
                  {meta.icon} {meta.label}
                </button>
              );
            })}
            <button
              className={`filter-chip ${sugarFreeOnly ? 'active cyan' : ''}`}
              onClick={() => setSugarFreeOnly((v) => !v)}
            >
              🧊 Zero Sugar
            </button>
            <button
              className={`filter-chip ${limitedOnly ? 'active gold' : ''}`}
              onClick={() => setLimitedOnly((v) => !v)}
            >
              💎 Лімітки
            </button>
          </div>
          {activeFiltersCount > 0 && (
            <button className="reset-filters-btn" onClick={resetFilters}>
              <X size={13} /> Скинути ({activeFiltersCount})
            </button>
          )}
        </div>
      </div>

      {/* Empty state */}
      {filtered.length === 0 ? (
        <div className="empty-shelf">
          <Sparkles size={36} className="empty-icon" />
          <h3>Полиця поки порожня під цей фільтр</h3>
          <p>Спробуй скинути фільтри або додай нову баночку в колекцію!</p>
          <div className="empty-actions">
            {activeFiltersCount > 0 && (
              <button className="btn btn-secondary" onClick={resetFilters}>
                Скинути фільтри
              </button>
            )}
            {!readOnly && (
              <button className="btn btn-primary" onClick={onAddNew}>
                <Plus size={16} /> Додати банку
              </button>
            )}
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="cans-grid">
          {filtered.map((can) => {
            const cMeta = COLOR_MAP[can.color] ?? COLOR_MAP.green;
            const accent = can.accentHex || cMeta.hex;
            const isWishlist = can.status === 'wishlist';
            return (
              <article
                key={can.id}
                className={`can-card ${isWishlist ? 'is-wishlist' : ''}`}
                style={{ '--can-accent': accent } as React.CSSProperties}
                onClick={() => onSelectCan(can)}
              >
                <div className="can-card-badges">
                  {can.limitedEdition && <span className="mini-badge badge-gold">💎 Ліміт</span>}
                  {isWishlist && <span className="mini-badge badge-pink">🎯 Вішліст</span>}
                  {!isWishlist && can.quantity > 1 && <span className="mini-badge badge-cyan">×{can.quantity}</span>}
                </div>

                <div className="can-card-stage">
                  <CanArt can={can} size="md" />
                  <div className="shelf-led-bar" />
                </div>

                <div className="can-card-info">
                  <span className="can-brand">{can.brand}</span>
                  <h3 className="can-name">{can.name}</h3>
                  <p className="can-flavor">{can.flavor || 'Без опису смаку'}</p>

                  <div className="can-meta-row">
                    <span>{can.volumeMl} мл</span>
                    <span>•</span>
                    <span>{can.country}</span>
                    {can.priceUah ? (
                      <>
                        <span>•</span>
                        <span>{can.priceUah} ₴</span>
                      </>
                    ) : null}
                  </div>

                  <div className="can-card-footer" onClick={(e) => e.stopPropagation()}>
                    {isWishlist ? (
                      !readOnly ? (
                        <button
                          className="btn btn-sm btn-wishlist-grab"
                          onClick={() => onMoveWishlistToCollected(can.id)}
                        >
                          ✅ Знайшов! На полицю
                        </button>
                      ) : (
                        <span className="wishlist-tag">У пошуку</span>
                      )
                    ) : (
                      <div className="quick-reactions">
                        {(Object.keys(REACTION_META) as Exclude<CanReaction, null>[]).map((rk) => {
                          const meta = REACTION_META[rk];
                          const active = can.reaction === rk;
                          return (
                            <button
                              key={rk}
                              disabled={readOnly}
                              title={meta.label}
                              className={`qr-btn ${active ? 'active' : ''}`}
                              style={active ? { color: meta.color, borderColor: meta.color, background: `${meta.color}22` } : undefined}
                              onClick={() => onQuickReaction(can.id, active ? null : rk)}
                            >
                              {meta.icon}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {can.rating > 0 && (
                      <span className="rating-pill">
                        <Star size={11} fill="#ffe600" color="#ffe600" /> {can.rating}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="cans-list">
          {filtered.map((can) => {
            const cMeta = COLOR_MAP[can.color] ?? COLOR_MAP.green;
            const accent = can.accentHex || cMeta.hex;
            return (
              <article
                key={can.id}
                className="can-list-row"
                style={{ '--can-accent': accent } as React.CSSProperties}
                onClick={() => onSelectCan(can)}
              >
                <span className="list-color-strip" style={{ background: accent, boxShadow: `0 0 12px ${accent}` }} />
                <div className="list-thumb">
                  <CanArt can={can} size="sm" />
                </div>
                <div className="list-main">
                  <div className="list-title-row">
                    <strong>{can.brand} — {can.name}</strong>
                    {can.status === 'wishlist' && <span className="mini-badge badge-pink">Вішліст</span>}
                    {can.limitedEdition && <span className="mini-badge badge-gold">Ліміт</span>}
                    {can.sugarFree && <span className="mini-badge badge-cyan">Zero</span>}
                  </div>
                  <span className="list-sub">{can.flavor || '—'} • {can.country} • {can.volumeMl} мл</span>
                </div>
                <div className="list-right">
                  {can.priceUah && <span className="list-price">{can.priceUah} ₴</span>}
                  {can.reaction && (
                    <span className="list-reaction" style={{ color: REACTION_META[can.reaction].color }}>
                      {REACTION_META[can.reaction].icon}
                    </span>
                  )}
                  {can.rating > 0 && (
                    <span className="rating-pill">
                      <Star size={11} fill="#ffe600" color="#ffe600" /> {can.rating}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
