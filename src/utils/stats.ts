import { CanItem, CollectionStats, MascotAction, MascotEmotion, MascotStage } from '../types';
import { ACHIEVEMENTS, MASCOT_GREETINGS, MASCOT_STAGES } from '../data/constants';

export function resolveMascotVisual(
  stage: MascotStage,
  action: MascotAction,
  emotion: MascotEmotion,
  outfitId: string
): { src: string; isDedicatedArt: boolean; isDedicatedAction: boolean } {
  if (action !== 'idle' && stage.actionImages?.[action]) {
    return { src: stage.actionImages[action]!, isDedicatedArt: true, isDedicatedAction: true };
  }
  if (emotion !== 'happy' && stage.emotionImages?.[emotion]) {
    return { src: stage.emotionImages[emotion]!, isDedicatedArt: true, isDedicatedAction: false };
  }
  if (stage.outfitImages?.[outfitId]) {
    return { src: stage.outfitImages[outfitId], isDedicatedArt: true, isDedicatedAction: false };
  }
  return { src: stage.image, isDedicatedArt: false, isDedicatedAction: false };
}

export function computeStats(cans: CanItem[]): CollectionStats {
  const brandCounts: Record<string, number> = {};
  const colorCounts: Record<string, number> = {};
  const countryCounts: Record<string, number> = {};

  let totalCollectedUnique = 0;
  let totalCollectedUnits = 0;
  let totalDuplicates = 0;
  let totalWishlist = 0;
  let totalLiters = 0;
  let totalSpentUah = 0;
  let totalCaffeineMg = 0;
  let crownsCount = 0;
  let likesCount = 0;
  let dislikesCount = 0;
  let sugarFreeCount = 0;
  let limitedCount = 0;
  let monsterCount = 0;
  let redBullCount = 0;
  let burnCount = 0;
  let nonStopCount = 0;
  let hasPhotoCount = 0;

  for (const can of cans) {
    if (can.status === 'wishlist') {
      totalWishlist += 1;
      continue;
    }

    const qty = Math.max(1, can.quantity || 1);
    totalCollectedUnique += 1;
    totalCollectedUnits += qty;
    if (can.status === 'duplicate' || qty > 1) {
      totalDuplicates += Math.max(can.status === 'duplicate' ? 1 : 0, qty - 1);
    }

    totalLiters += ((can.volumeMl || 0) * qty) / 1000;
    if (can.priceUah) totalSpentUah += can.priceUah * qty;
    if (can.caffeineMg) totalCaffeineMg += can.caffeineMg * qty;

    const brand = (can.brand || 'Інший').trim();
    brandCounts[brand] = (brandCounts[brand] ?? 0) + 1;
    colorCounts[can.color] = (colorCounts[can.color] ?? 0) + 1;

    const country = (can.country || 'Невідомо').trim();
    countryCounts[country] = (countryCounts[country] ?? 0) + 1;

    const lowerBrand = brand.toLowerCase();
    if (lowerBrand.includes('monster')) monsterCount += 1;
    if (lowerBrand.includes('red bull')) redBullCount += 1;
    if (lowerBrand.includes('burn')) burnCount += 1;
    if (lowerBrand.includes('non stop')) nonStopCount += 1;

    if (can.reaction === 'crown') crownsCount += 1;
    if (can.reaction === 'like') likesCount += 1;
    if (can.reaction === 'dislike') dislikesCount += 1;
    if (can.sugarFree) sugarFreeCount += 1;
    if (can.limitedEdition) limitedCount += 1;
    if (can.imageDataUrl) hasPhotoCount += 1;
  }

  return {
    totalCollectedUnique,
    totalCollectedUnits,
    totalDuplicates,
    totalWishlist,
    totalLiters: Number(totalLiters.toFixed(2)),
    totalSpentUah: Math.round(totalSpentUah),
    totalCaffeineMg: Math.round(totalCaffeineMg),
    uniqueBrands: Object.keys(brandCounts).length,
    uniqueCountries: Object.keys(countryCounts).length,
    uniqueColors: Object.keys(colorCounts).length,
    crownsCount,
    likesCount,
    dislikesCount,
    sugarFreeCount,
    limitedCount,
    monsterCount,
    redBullCount,
    burnCount,
    nonStopCount,
    brandCounts,
    colorCounts,
    countryCounts,
    hasPhotoCount,
  };
}

export function getMascotStageForCount(count: number): {
  current: MascotStage;
  next: MascotStage | null;
  progressPct: number;
  remaining: number;
} {
  let idx = 0;
  for (let i = 0; i < MASCOT_STAGES.length; i++) {
    if (count >= MASCOT_STAGES[i].minCans) idx = i;
  }
  const current = MASCOT_STAGES[idx];
  const next = MASCOT_STAGES[idx + 1] ?? null;
  if (!next) {
    return { current, next: null, progressPct: 100, remaining: 0 };
  }
  const span = next.minCans - current.minCans;
  const progressPct = Math.min(100, Math.max(0, Math.round(((count - current.minCans) / span) * 100)));
  return { current, next, progressPct, remaining: Math.max(0, next.minCans - count) };
}

export function getUnlockedAchievementsCount(stats: CollectionStats): number {
  return ACHIEVEMENTS.filter((a) => {
    const p = a.progress(stats);
    return p.current >= p.target;
  }).length;
}

export function pickMascotGreeting(stats: CollectionStats, stage: MascotStage, isGuest: boolean): string {
  if (isGuest) {
    return 'Ого, гість! Вітаю на нашій неоновій полиці 🐱✨ Дивись, які тут скарби — тільки руками не ламати!';
  }

  const hour = new Date().getHours();
  const bucket =
    hour >= 6 && hour < 12
      ? MASCOT_GREETINGS.morning
      : hour >= 12 && hour < 18
      ? MASCOT_GREETINGS.day
      : hour >= 18 && hour < 23
      ? MASCOT_GREETINGS.evening
      : MASCOT_GREETINGS.night;

  const dynamicLines: string[] = [...bucket];

  if (stats.totalCollectedUnique > 0) {
    dynamicLines.push(
      `У нас вже ${stats.totalCollectedUnique} унікальних банок (${stats.totalLiters} л)! Непогано заряджаємось!`
    );
  }
  if (stats.totalWishlist > 0) {
    dynamicLines.push(
      `У вішлісті чекають ${stats.totalWishlist} баночок. Коли підемо на полювання? 🎯`
    );
  }
  if (stats.monsterCount >= 3) {
    dynamicLines.push(`Бачу ${stats.monsterCount} банок Monster — одобряю смак, мурр! 🦖`);
  }
  if (stage.id === 'legend') {
    dynamicLines.push('100+ банок! Офіційно можеш міняти мені костюми та корони — я в твоєму розпорядженні 👑');
  } else {
    const { next, remaining } = getMascotStageForCount(stats.totalCollectedUnique);
    if (next) {
      dynamicLines.push(`До моєї форми «${next.name}» залишилось всього ${remaining} банок! Погнали!`);
    }
  }

  return dynamicLines[Math.floor(Math.random() * dynamicLines.length)];
}
