import { BackgroundPreset } from '../types';

export interface ExtractedPalette {
  primary: string;
  secondary: string;
  isMonochrome: boolean;
}

export const PRESET_PALETTES: Partial<Record<BackgroundPreset, ExtractedPalette>> = {
  'sakura-eyes': { primary: '#ff4fa8', secondary: '#ff90c8', isMonochrome: false },
  'eclipse-void': { primary: '#e2e8f0', secondary: '#94a3b8', isMonochrome: true },
  'anime-rooftop': { primary: '#38bdf8', secondary: '#94a3b8', isMonochrome: false },
  'anime-penthouse': { primary: '#818cf8', secondary: '#f5b942', isMonochrome: false },
  'obsidian-minimal': { primary: '#e2e8f0', secondary: '#64748b', isMonochrome: true },
};

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0,
    g = 0,
    b = 0;

  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Extracts a harmonious dark-UI accent color pair from any image URL or dataURL.
 */
export function extractPaletteFromImage(src: string): Promise<ExtractedPalette> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 64;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ primary: '#e2e8f0', secondary: '#94a3b8', isMonochrome: true });
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        // 24 hue buckets (15 degrees each)
        const buckets = Array.from({ length: 24 }, () => ({
          weight: 0,
          hueSum: 0,
          satSum: 0,
          lightSum: 0,
          count: 0,
        }));

        let vibrantPixels = 0;
        let totalPixels = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;
          totalPixels++;

          const [h, s, l] = rgbToHsl(r, g, b);
          // Skip shadows, blown highlights, and washed-out greys
          if (l < 0.14 || l > 0.9 || s < 0.22) continue;

          vibrantPixels++;
          const idx = Math.floor(h / 15) % 24;
          const weight = s * (1 - Math.abs(l - 0.55));
          buckets[idx].weight += weight;
          buckets[idx].hueSum += h * weight;
          buckets[idx].satSum += s * weight;
          buckets[idx].lightSum += l * weight;
          buckets[idx].count++;
        }

        // If the wallpaper is mostly black & white / monochrome, use sleek silver-white accent
        if (vibrantPixels < Math.max(12, totalPixels * 0.015)) {
          resolve({ primary: '#e2e8f0', secondary: '#94a3b8', isMonochrome: true });
          return;
        }

        const ranked = buckets
          .map((bk, idx) => ({ ...bk, idx }))
          .filter((bk) => bk.weight > 0)
          .sort((a, b) => b.weight - a.weight);

        const top = ranked[0];
        const primaryHue = top.hueSum / top.weight;
        const rawSat = top.satSum / top.weight;
        // Clamp saturation and lightness so UI stays crisp, vibrant & readable on dark glass
        const primarySat = Math.min(0.95, Math.max(0.68, rawSat));
        const primary = hslToHex(primaryHue, primarySat, 0.64);

        // Pick a second distinct hue if available, else lighter analogous tone
        const second = ranked.find((bk) => {
          const h = bk.hueSum / bk.weight;
          const diff = Math.min(Math.abs(h - primaryHue), 360 - Math.abs(h - primaryHue));
          return diff >= 28;
        });

        const secondary = second
          ? hslToHex(second.hueSum / second.weight, Math.min(0.9, Math.max(0.55, second.satSum / second.weight)), 0.7)
          : hslToHex(primaryHue + 20, Math.max(0.5, primarySat - 0.12), 0.76);

        resolve({ primary, secondary, isMonochrome: false });
      } catch {
        resolve({ primary: '#e2e8f0', secondary: '#94a3b8', isMonochrome: true });
      }
    };
    img.onerror = () => resolve({ primary: '#e2e8f0', secondary: '#94a3b8', isMonochrome: true });
    img.src = src;
  });
}
