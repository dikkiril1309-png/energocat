import React, { useState } from 'react';
import { ImagePlus, Palette, RotateCcw, Sparkles, Wand2, X } from 'lucide-react';
import { BackgroundPreset, MascotStage, ThemeSettings } from '../types';
import { DEFAULT_SETTINGS } from '../data/seed';
import { compressImageFile } from '../utils/storage';
import { extractPaletteFromImage, PRESET_PALETTES } from '../utils/extractColor';

export interface WallpaperOption {
  id: BackgroundPreset;
  label: string;
  subtitle: string;
  image?: string;
}

export const WALLPAPER_OPTIONS: WallpaperOption[] = [
  {
    id: 'sakura-eyes',
    label: 'Сакура Блейд',
    subtitle: 'Рожеві очі й катана — темний вайб',
    image: '/wallpapers/sakura-eyes.jpg',
  },
  {
    id: 'eclipse-void',
    label: 'Затемнення (Ч/Б)',
    subtitle: 'Атмосферний монохром у стилі манги',
    image: '/wallpapers/eclipse-void.jpg',
  },
  {
    id: 'anime-rooftop',
    label: 'Нічний Токіо',
    subtitle: 'Аніме-тянка під дощем на балконі',
    image: '/wallpapers/anime-rooftop.jpg',
  },
  {
    id: 'anime-penthouse',
    label: 'Пентхаус Lounge',
    subtitle: 'Кіця біля вікна на нічне місто',
    image: '/wallpapers/anime-penthouse.jpg',
  },
  {
    id: 'mascot-current',
    label: 'Мій маскот',
    subtitle: 'Поточна форма ЕнергоКіці на весь фон',
  },
  {
    id: 'obsidian-minimal',
    label: 'Матовий обсидіан',
    subtitle: 'Чистий дорослий мінімалізм',
  },
];

const ACCENT_PRESETS = [
  { label: 'Лайм', hex: '#39ff14' },
  { label: 'Лід', hex: '#00f0ff' },
  { label: 'Вишня', hex: '#ff3b5c' },
  { label: 'Сакура', hex: '#ff4fa8' },
  { label: 'Золото', hex: '#f5b942' },
  { label: 'Аметист', hex: '#a855f7' },
];

interface ThemeDrawerProps {
  theme: ThemeSettings;
  activeMascot: MascotStage;
  onChange: (patch: Partial<ThemeSettings>) => void;
  onClose: () => void;
}

export function ThemeDrawer({ theme, activeMascot, onChange, onClose }: ThemeDrawerProps) {
  const [uploading, setUploading] = useState(false);

  const handleSelectPreset = async (id: BackgroundPreset) => {
    const patch: Partial<ThemeSettings> = { backgroundPreset: id };
    if (theme.autoPalette) {
      if (id === 'mascot-current') {
        const pal = await extractPaletteFromImage(activeMascot.image);
        patch.accentColor = pal.primary;
        patch.accentColor2 = pal.secondary;
      } else if (PRESET_PALETTES[id]) {
        patch.accentColor = PRESET_PALETTES[id]!.primary;
        patch.accentColor2 = PRESET_PALETTES[id]!.secondary;
      }
    }
    onChange(patch);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressImageFile(file, 1600, 0.85);
      const patch: Partial<ThemeSettings> = {
        backgroundPreset: 'custom',
        customBackgroundUrl: dataUrl,
      };
      if (theme.autoPalette) {
        const pal = await extractPaletteFromImage(dataUrl);
        patch.accentColor = pal.primary;
        patch.accentColor2 = pal.secondary;
      }
      onChange(patch);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleResyncPalette = async () => {
    const src =
      theme.backgroundPreset === 'custom'
        ? theme.customBackgroundUrl
        : theme.backgroundPreset === 'mascot-current'
        ? activeMascot.image
        : WALLPAPER_OPTIONS.find((w) => w.id === theme.backgroundPreset)?.image ?? null;

    if (!src) {
      const p = PRESET_PALETTES[theme.backgroundPreset];
      if (p) onChange({ accentColor: p.primary, accentColor2: p.secondary });
      return;
    }
    const pal = await extractPaletteFromImage(src);
    onChange({ accentColor: pal.primary, accentColor2: pal.secondary });
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="theme-drawer" onClick={(e) => e.stopPropagation()} aria-label="Персоналізація фону">
        <div className="drawer-header">
          <div className="drawer-title">
            <Palette size={20} color={theme.accentColor} />
            <div>
              <h3>Фон і стиль</h3>
              <p className="muted">Налаштуй атмосферу полиці під себе</p>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Закрити">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {/* Wallpapers */}
          <div className="drawer-section">
            <label className="field-label">Задній фон</label>
            <div className="wallpaper-grid">
              {WALLPAPER_OPTIONS.map((opt) => {
                const thumb = opt.id === 'mascot-current' ? activeMascot.image : opt.image;
                const active = theme.backgroundPreset === opt.id;
                return (
                  <button
                    key={opt.id}
                    className={`wp-card ${active ? 'active' : ''}`}
                    onClick={() => void handleSelectPreset(opt.id)}
                  >
                    <div className="wp-thumb">
                      {thumb ? (
                        <img src={thumb} alt={opt.label} />
                      ) : (
                        <div className="wp-minimal-swatch" />
                      )}
                      {active && <span className="wp-active-dot">✓</span>}
                    </div>
                    <div className="wp-meta">
                      <strong>{opt.label}</strong>
                      <small>{opt.subtitle}</small>
                    </div>
                  </button>
                );
              })}

              {/* Custom Upload Tile */}
              <label
                className={`wp-card wp-upload ${theme.backgroundPreset === 'custom' ? 'active' : ''}`}
                style={{ cursor: uploading ? 'wait' : 'pointer' }}
              >
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUpload}
                  disabled={uploading}
                  className="sr-only-input"
                />
                <div className="wp-thumb wp-thumb-upload">
                  {theme.customBackgroundUrl ? (
                    <img src={theme.customBackgroundUrl} alt="Свій фон" />
                  ) : (
                    <ImagePlus size={24} />
                  )}
                  {theme.backgroundPreset === 'custom' && <span className="wp-active-dot">✓</span>}
                </div>
                <div className="wp-meta">
                  <strong>{uploading ? 'Завантаження...' : 'Своя картинка'}</strong>
                  <small>Завантаж будь-який арт чи фото</small>
                </div>
              </label>
            </div>
          </div>

          {/* Sliders */}
          <div className="drawer-section">
            <div className="slider-block">
              <div className="slider-head">
                <span>Затемнення фону</span>
                <strong>{theme.dimOpacity}%</strong>
              </div>
              <input
                type="range"
                min={10}
                max={92}
                value={theme.dimOpacity}
                onChange={(e) => onChange({ dimOpacity: Number(e.target.value) })}
                className="neon-slider"
              />
            </div>

            <div className="slider-block">
              <div className="slider-head">
                <span>Розмиття фону (blur)</span>
                <strong>{theme.blurPx} px</strong>
              </div>
              <input
                type="range"
                min={0}
                max={16}
                value={theme.blurPx}
                onChange={(e) => onChange({ blurPx: Number(e.target.value) })}
                className="neon-slider"
              />
            </div>

            <div className="slider-block">
              <div className="slider-head">
                <span>Щільність скла карток</span>
                <strong>{theme.cardOpacity}%</strong>
              </div>
              <input
                type="range"
                min={45}
                max={96}
                value={theme.cardOpacity}
                onChange={(e) => onChange({ cardOpacity: Number(e.target.value) })}
                className="neon-slider"
              />
            </div>
          </div>

          {/* Accent Color */}
          <div className="drawer-section">
            <div className="accent-head-row">
              <label className="field-label">Акцентний колір сайту</label>
              <button
                type="button"
                className="btn btn-ghost btn-sm auto-sync-btn"
                onClick={() => void handleResyncPalette()}
              >
                <Wand2 size={13} /> Підібрати з фону
              </button>
            </div>
            <label className="check-card auto-palette-card">
              <div>
                <strong>Авто-палітра під фон</strong>
                <small>Сам підбирає колір кнопок під твої обої</small>
              </div>
              <input
                type="checkbox"
                checked={theme.autoPalette}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  onChange({ autoPalette: enabled });
                  if (enabled) void handleResyncPalette();
                }}
              />
            </label>
            <div className="accent-row">
              {ACCENT_PRESETS.map((ac) => {
                const active = theme.accentColor.toLowerCase() === ac.hex.toLowerCase();
                return (
                  <button
                    key={ac.hex}
                    className={`accent-pill ${active ? 'active' : ''}`}
                    style={
                      active
                        ? { borderColor: ac.hex, boxShadow: `0 0 14px ${ac.hex}66`, color: '#fff' }
                        : undefined
                    }
                    onClick={() => onChange({ accentColor: ac.hex, accentColor2: ac.hex, autoPalette: false })}
                  >
                    <i style={{ background: ac.hex, boxShadow: `0 0 8px ${ac.hex}` }} />
                    {ac.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Corner Mascot Toggle */}
          <div className="drawer-section">
            <label className="check-card">
              <div>
                <strong>
                  <Sparkles size={14} /> Показувати маскота в кутку
                </strong>
                <small>Велика жива ЕнергоКіця стоїть збоку на екрані</small>
              </div>
              <input
                type="checkbox"
                checked={theme.showCornerMascot}
                onChange={(e) => onChange({ showCornerMascot: e.target.checked })}
              />
            </label>
          </div>
        </div>

        <div className="drawer-footer">
          <button
            className="btn btn-ghost btn-sm"
            onClick={() =>
              onChange({
                backgroundPreset: DEFAULT_SETTINGS.theme.backgroundPreset,
                dimOpacity: DEFAULT_SETTINGS.theme.dimOpacity,
                blurPx: DEFAULT_SETTINGS.theme.blurPx,
                cardOpacity: DEFAULT_SETTINGS.theme.cardOpacity,
                accentColor: DEFAULT_SETTINGS.theme.accentColor,
                showCornerMascot: DEFAULT_SETTINGS.theme.showCornerMascot,
              })
            }
          >
            <RotateCcw size={14} /> Скинути стиль
          </button>
          <button className="btn btn-primary btn-sm" onClick={onClose}>
            Готово
          </button>
        </div>
      </aside>
    </div>
  );
}
