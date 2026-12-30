import React, { useState } from 'react';
import {
  Camera,
  Check,
  Crown,
  Heart,
  ImagePlus,
  Meh,
  Minus,
  Plus,
  Sparkles,
  Star,
  ThumbsDown,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CanColor, CanItem, CanReaction, CanStatus } from '../types';
import { COLOR_MAP, COLOR_PALETTE, POPULAR_BRANDS, POPULAR_COUNTRIES, VOLUMES } from '../data/constants';
import { compressImageFile } from '../utils/storage';
import { CanArt } from './CanArt';

interface CanModalProps {
  initialCan: CanItem | null;
  readOnly: boolean;
  ownerName: string;
  onClose: () => void;
  onSave: (can: CanItem) => void;
  onDelete?: (id: string) => void;
}

const EMPTY_CAN: Omit<CanItem, 'id' | 'dateAdded' | 'addedBy'> = {
  brand: 'Monster Energy',
  name: '',
  flavor: '',
  volumeMl: 500,
  country: 'Україна',
  priceUah: 70,
  color: 'green',
  accentHex: '#39ff14',
  status: 'collected',
  quantity: 1,
  reaction: 'like',
  rating: 4,
  sugarFree: false,
  limitedEdition: false,
  caffeineMg: 160,
  notes: '',
  imageDataUrl: null,
};

export function CanModal({ initialCan, readOnly, ownerName, onClose, onSave, onDelete }: CanModalProps) {
  const [form, setForm] = useState<CanItem>(() =>
    initialCan
      ? { ...initialCan }
      : {
          ...EMPTY_CAN,
          id: `can-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          dateAdded: new Date().toISOString(),
          addedBy: ownerName,
        }
  );
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const isEditing = Boolean(initialCan);
  const currentColor = COLOR_MAP[form.color] ?? COLOR_MAP.green;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const dataUrl = await compressImageFile(file, 760, 0.78);
      setForm((prev) => ({ ...prev, imageDataUrl: dataUrl }));
    } catch (err) {
      setError((err as Error).message || 'Не вдалося завантажити фото. Спробуй інший файл (JPG/PNG/WebP).');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleColorPick = (colorId: CanColor) => {
    const meta = COLOR_MAP[colorId];
    setForm((prev) => ({ ...prev, color: colorId, accentHex: meta.hex }));
  };

  const handleStatusChange = (status: CanStatus) => {
    setForm((prev) => ({
      ...prev,
      status,
      quantity: status === 'wishlist' ? 0 : status === 'duplicate' ? Math.max(2, prev.quantity) : Math.max(1, prev.quantity),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!form.name.trim()) {
      setError('Вкажи назву банки (наприклад, Mango Loco або Blue Edition)');
      return;
    }
    onSave({
      ...form,
      brand: form.brand.trim() || 'Інший',
      name: form.name.trim(),
      flavor: form.flavor.trim(),
      country: form.country.trim() || 'Невідомо',
      notes: form.notes.trim(),
    });
  };

  const reactions: { id: Exclude<CanReaction, null>; label: string; icon: React.ReactNode; color: string }[] = [
    { id: 'crown', label: 'Корона!', icon: <Crown size={18} />, color: '#f5b942' },
    { id: 'like', label: 'Зайшло', icon: <Heart size={18} />, color: '#ff3ea5' },
    { id: 'neutral', label: 'Ок', icon: <Meh size={18} />, color: '#00f0ff' },
    { id: 'dislike', label: 'Не дуже', icon: <ThumbsDown size={18} />, color: '#ff5252' },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ '--modal-glow': currentColor.glow } as React.CSSProperties}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2>
              {readOnly ? 'Перегляд банки' : isEditing ? 'Редагувати банку' : 'Нова банка на полицю'}
            </h2>
            <p className="modal-subtitle">
              {readOnly ? 'Режим гостя — тільки перегляд' : 'Налаштуй колір, статус, реакцію та додай фото'}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрити">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          {/* Live Neon Preview + Photo Upload */}
          <div className="modal-preview-panel">
            <div
              className="preview-stage"
              style={{ boxShadow: `inset 0 0 60px ${currentColor.hex}22, 0 0 28px ${currentColor.hex}22` }}
            >
              <CanArt can={form} size="lg" />
              <div className="preview-shelf-bar" style={{ background: `linear-gradient(90deg, transparent, ${currentColor.hex}, transparent)` }} />
            </div>

            {!readOnly && (
              <div className="upload-actions">
                <div className="upload-btn-row">
                  <label className={`btn btn-secondary btn-sm upload-label-btn ${uploading ? 'is-disabled' : ''}`}>
                    <input
                      type="file"
                      accept="image/*,.heic,.heif,.webp,.jpg,.jpeg,.png"
                      onChange={handleFile}
                      disabled={uploading}
                      className="sr-only-input"
                    />
                    {uploading ? <Sparkles size={15} /> : <ImagePlus size={15} />}
                    {uploading ? 'Обробка...' : form.imageDataUrl ? 'З галереї' : 'Галерея / Файл'}
                  </label>
                  <label className={`btn btn-secondary btn-sm upload-label-btn ${uploading ? 'is-disabled' : ''}`}>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleFile}
                      disabled={uploading}
                      className="sr-only-input"
                    />
                    <Camera size={15} />
                    Камера
                  </label>
                </div>
                {form.imageDataUrl && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setForm((prev) => ({ ...prev, imageDataUrl: null }))}
                  >
                    Прибрати фото
                  </button>
                )}
                {error && <div className="form-error">{error}</div>}
              </div>
            )}

            {/* Color picker */}
            <div className="field-block">
              <label className="field-label">Колір банки (для підсвітки й фільтра)</label>
              <div className="color-picker-row">
                {COLOR_PALETTE.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    disabled={readOnly}
                    className={`color-swatch ${form.color === c.id ? 'active' : ''}`}
                    style={{ background: c.hex, boxShadow: form.color === c.id ? `0 0 14px ${c.hex}` : undefined }}
                    title={c.label}
                    onClick={() => handleColorPick(c.id)}
                  >
                    {form.color === c.id && <Check size={12} color="#090b12" strokeWidth={3} />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Fields */}
          <div className="modal-fields">
            {/* Status */}
            <div className="field-block">
              <label className="field-label">Статус</label>
              <div className="segmented-control">
                {[
                  { id: 'collected', label: 'В колекції' },
                  { id: 'wishlist', label: 'Хочу знайти' },
                  { id: 'duplicate', label: 'Дублікат' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={readOnly}
                    className={`seg-btn ${form.status === opt.id ? 'active' : ''}`}
                    onClick={() => handleStatusChange(opt.id as CanStatus)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-grid-2">
              <div className="field-block">
                <label className="field-label">Бренд</label>
                <input
                  list="brand-options"
                  className="input"
                  value={form.brand}
                  disabled={readOnly}
                  onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))}
                  placeholder="Monster Energy..."
                />
                <datalist id="brand-options">
                  {POPULAR_BRANDS.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </div>
              <div className="field-block">
                <label className="field-label">Назва серії *</label>
                <input
                  className="input"
                  value={form.name}
                  disabled={readOnly}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Mango Loco, Ultra White..."
                />
              </div>
            </div>

            <div className="field-block">
              <label className="field-label">Смак / опис</label>
              <input
                className="input"
                value={form.flavor}
                disabled={readOnly}
                onChange={(e) => setForm((p) => ({ ...p, flavor: e.target.value }))}
                placeholder="Тропічне манго, виноград, класика..."
              />
            </div>

            <div className="field-grid-3">
              <div className="field-block">
                <label className="field-label">Об’єм (мл)</label>
                <input
                  list="volume-options"
                  type="number"
                  min={50}
                  max={2000}
                  className="input"
                  value={form.volumeMl}
                  disabled={readOnly}
                  onChange={(e) => setForm((p) => ({ ...p, volumeMl: Number(e.target.value) || 0 }))}
                />
                <datalist id="volume-options">
                  {VOLUMES.map((v) => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
              </div>

              <div className="field-block">
                <label className="field-label">Ціна (₴)</label>
                <input
                  type="number"
                  min={0}
                  className="input"
                  value={form.priceUah ?? ''}
                  disabled={readOnly}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, priceUah: e.target.value === '' ? null : Number(e.target.value) }))
                  }
                  placeholder="70"
                />
              </div>

              <div className="field-block">
                <label className="field-label">Кофеїн (мг)</label>
                <input
                  type="number"
                  min={0}
                  className="input"
                  value={form.caffeineMg ?? ''}
                  disabled={readOnly}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, caffeineMg: e.target.value === '' ? null : Number(e.target.value) }))
                  }
                  placeholder="160"
                />
              </div>
            </div>

            <div className="field-grid-2">
              <div className="field-block">
                <label className="field-label">Країна</label>
                <input
                  list="country-options"
                  className="input"
                  value={form.country}
                  disabled={readOnly}
                  onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
                  placeholder="Україна, Польща, США..."
                />
                <datalist id="country-options">
                  {POPULAR_COUNTRIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              {form.status !== 'wishlist' && (
                <div className="field-block">
                  <label className="field-label">Кількість банок</label>
                  <div className="qty-stepper">
                    <button
                      type="button"
                      className="icon-btn"
                      disabled={readOnly || form.quantity <= 1}
                      onClick={() => setForm((p) => ({ ...p, quantity: Math.max(1, p.quantity - 1) }))}
                    >
                      <Minus size={16} />
                    </button>
                    <span>{form.quantity} шт.</span>
                    <button
                      type="button"
                      className="icon-btn"
                      disabled={readOnly}
                      onClick={() => setForm((p) => ({ ...p, quantity: p.quantity + 1 }))}
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Reaction */}
            <div className="field-block">
              <label className="field-label">Враження / реакція</label>
              <div className="reaction-picker">
                {reactions.map((r) => {
                  const active = form.reaction === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      disabled={readOnly}
                      className={`reaction-btn ${active ? 'active' : ''}`}
                      style={active ? { borderColor: r.color, color: r.color, boxShadow: `0 0 16px ${r.color}44` } : undefined}
                      onClick={() => setForm((p) => ({ ...p, reaction: active ? null : r.id }))}
                    >
                      {r.icon}
                      <span>{r.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stars + Tags */}
            <div className="field-grid-2">
              <div className="field-block">
                <label className="field-label">Оцінка</label>
                <div className="stars-row">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={readOnly}
                      className={`star-btn ${form.rating >= n ? 'filled' : ''}`}
                      onClick={() => setForm((p) => ({ ...p, rating: p.rating === n ? 0 : n }))}
                    >
                      <Star size={20} fill={form.rating >= n ? '#ffe600' : 'none'} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-block">
                <label className="field-label">Особливості</label>
                <div className="toggle-chips">
                  <button
                    type="button"
                    disabled={readOnly}
                    className={`chip-toggle ${form.sugarFree ? 'active cyan' : ''}`}
                    onClick={() => setForm((p) => ({ ...p, sugarFree: !p.sugarFree }))}
                  >
                    🧊 Zero Sugar
                  </button>
                  <button
                    type="button"
                    disabled={readOnly}
                    className={`chip-toggle ${form.limitedEdition ? 'active gold' : ''}`}
                    onClick={() => setForm((p) => ({ ...p, limitedEdition: !p.limitedEdition }))}
                  >
                    💎 Лімітка
                  </button>
                </div>
              </div>
            </div>

            <div className="field-block">
              <label className="field-label">Нотатка (де знайшов, з чим зайшло...)</label>
              <textarea
                className="input textarea"
                rows={3}
                value={form.notes}
                disabled={readOnly}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Наприклад: брав вночі в АТБ, крижаний просто вогонь!"
              />
            </div>

            {error && <div className="form-error">{error}</div>}

            <div className="modal-footer">
              {!readOnly && isEditing && onDelete && (
                <button
                  type="button"
                  className={`btn btn-danger-ghost ${confirmDelete ? 'confirm' : ''}`}
                  onClick={() => {
                    if (!confirmDelete) {
                      setConfirmDelete(true);
                      return;
                    }
                    onDelete(form.id);
                  }}
                >
                  <Trash2 size={16} />
                  {confirmDelete ? 'Точно видалити?' : 'Видалити'}
                </button>
              )}
              <div className="modal-footer-right">
                <button type="button" className="btn btn-ghost" onClick={onClose}>
                  {readOnly ? 'Закрити' : 'Скасувати'}
                </button>
                {!readOnly && (
                  <button type="submit" className="btn btn-primary">
                    <Upload size={16} />
                    {isEditing ? 'Зберегти зміни' : 'Додати на полицю'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
