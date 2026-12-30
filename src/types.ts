export type CanStatus = 'collected' | 'wishlist' | 'duplicate';

export type CanReaction = 'crown' | 'like' | 'neutral' | 'dislike' | null;

export type CanColor =
  | 'black'
  | 'green'
  | 'blue'
  | 'red'
  | 'pink'
  | 'purple'
  | 'orange'
  | 'yellow'
  | 'white'
  | 'gold'
  | 'silver'
  | 'cyan';

export interface CanItem {
  id: string;
  brand: string;
  name: string;
  flavor: string;
  volumeMl: number;
  country: string;
  priceUah: number | null;
  color: CanColor;
  accentHex: string;
  status: CanStatus;
  quantity: number;
  reaction: CanReaction;
  rating: number; // 1..5
  sugarFree: boolean;
  limitedEdition: boolean;
  caffeineMg: number | null;
  dateAdded: string; // ISO string
  notes: string;
  imageDataUrl: string | null; // base64 or remote URL
  addedBy: string;
}

export interface ColorMeta {
  id: CanColor;
  label: string;
  hex: string;
  glow: string;
}

export interface MascotStage {
  id: 'chibi' | 'neko' | 'gamer' | 'legend';
  name: string;
  title: string;
  minCans: number;
  maxCans: number | null;
  image: string;
  accent: string;
  description: string;
  actionImages?: Partial<Record<MascotAction, string>>;
  emotionImages?: Partial<Record<MascotEmotion, string>>;
  outfitImages?: Record<string, string>;
}

export interface MascotAccessory {
  id: string;
  label: string;
  category: 'outfit' | 'aura' | 'accessory' | 'background';
  emoji: string;
  unlockRequirement: string;
  isUnlocked: (stats: CollectionStats) => boolean;
  cssClass: string;
  color?: string;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  emoji: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  progress: (stats: CollectionStats) => { current: number; target: number };
}

export interface CollectionStats {
  totalCollectedUnique: number;
  totalCollectedUnits: number;
  totalDuplicates: number;
  totalWishlist: number;
  totalLiters: number;
  totalSpentUah: number;
  totalCaffeineMg: number;
  uniqueBrands: number;
  uniqueCountries: number;
  uniqueColors: number;
  crownsCount: number;
  likesCount: number;
  dislikesCount: number;
  sugarFreeCount: number;
  limitedCount: number;
  monsterCount: number;
  redBullCount: number;
  burnCount: number;
  nonStopCount: number;
  brandCounts: Record<string, number>;
  colorCounts: Record<string, number>;
  countryCounts: Record<string, number>;
  hasPhotoCount: number;
}

export type AccessRole = 'owner' | 'editor' | 'guest';

export interface Collaborator {
  id: string;
  name: string;
  email: string;
  role: AccessRole;
  addedAt: string;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  collectionId: string;
  guestToken: string;
  enabled: boolean;
}

export type BackgroundPreset =
  | 'sakura-eyes'
  | 'eclipse-void'
  | 'anime-rooftop'
  | 'anime-penthouse'
  | 'mascot-current'
  | 'obsidian-minimal'
  | 'custom';

export type MascotAction = 'idle' | 'sleep' | 'walk' | 'miss' | 'hype';

export type MascotEmotion =
  | 'happy'
  | 'smug'
  | 'shy'
  | 'sleepy'
  | 'lonely'
  | 'fierce'
  | 'royal'
  | 'playful';

export interface ThemeSettings {
  backgroundPreset: BackgroundPreset;
  customBackgroundUrl: string | null;
  dimOpacity: number; // 0..90 (%)
  blurPx: number; // 0..18 (px)
  cardOpacity: number; // 45..95 (%)
  accentColor: string; // hex
  accentColor2: string; // hex
  autoPalette: boolean;
  showCornerMascot: boolean;
}

export interface MascotActionMeta {
  id: MascotAction;
  label: string;
  emoji: string;
  statusText: string;
  accent: string;
  linesByStage: Record<MascotStage['id'], string[]>;
}

export interface MascotEmotionMeta {
  id: MascotEmotion;
  label: string;
  emoji: string;
  accent: string;
  particle: string;
  legendOnly?: boolean;
  lines: string[];
}

export interface AppSettings {
  collectionName: string;
  ownerName: string;
  role: AccessRole;
  mascotEnabledOnLaunch: boolean;
  mascotStageOverride: 'auto' | 'chibi' | 'neko' | 'gamer' | 'legend';
  mascotAction: MascotAction;
  mascotEmotion: MascotEmotion;
  lastVisitedAt: string;
  devMode: boolean;
  mascotEquipped: {
    outfit: string;
    aura: string;
    accessory: string;
    background: string;
  };
  theme: ThemeSettings;
  collaborators: Collaborator[];
  supabase: SupabaseConfig;
}

export type TabId = 'shelf' | 'stats' | 'achievements' | 'games' | 'mascot' | 'share';
