export type SpriteMode = 'head-avatar' | 'full-sprite';
export type CharacterId = 'mirac' | 'elis_eva' | 'feleksan';
export type PlayableCharacterId = 'mirac' | 'elis_eva';

/**
 * Tek satırda tüm karakterlerin çizim modunu değiştirebilirsiniz:
 * - 'head-avatar': PNG fotoğrafı yuvarlak kırpıp animasyonlu piksel gövdenin üstüne koyar.
 * - 'full-sprite': PNG görselini tam boy karakter sprite'ı olarak çizer.
 */
export const DEFAULT_SPRITE_MODE: SpriteMode = 'head-avatar';

export interface CharacterPalette {
  primary: string;
  secondary: string;
  accent: string;
  skin: string;
  hair: string;
  outline: string;
}

export interface ControlBinding {
  left: readonly string[];
  right: readonly string[];
  jump: readonly string[];
}

export interface CharacterConfig {
  id: CharacterId;
  displayName: string;
  imagePath: string;
  rawTextureKey: string;
  sheetKey: string;
  spriteMode: SpriteMode;
  maxHearts: number;
  moveSpeed: number;
  acceleration: number;
  drag: number;
  jumpVelocity: number;
  coyoteTimeMs: number;
  jumpBufferMs: number;
  palette: CharacterPalette;
  controls?: ControlBinding;
}

export const CHARACTER_CONFIGS: Record<CharacterId, CharacterConfig> = {
  mirac: {
    id: 'mirac',
    displayName: 'Miraç',
    imagePath: './assets/characters/mirac.png',
    rawTextureKey: 'raw_mirac',
    sheetKey: 'mirac_sheet',
    spriteMode: DEFAULT_SPRITE_MODE,
    maxHearts: 3,
    moveSpeed: 255,
    acceleration: 1550,
    drag: 1650,
    jumpVelocity: -555,
    coyoteTimeMs: 120,
    jumpBufferMs: 125,
    palette: {
      primary: '#2563eb',
      secondary: '#1e3a8a',
      accent: '#facc15',
      skin: '#f6c8a8',
      hair: '#2b1d14',
      outline: '#0f172a',
    },
    controls: {
      left: ['LEFT'],
      right: ['RIGHT'],
      jump: ['UP', 'SPACE'],
    },
  },
  elis_eva: {
    id: 'elis_eva',
    displayName: 'Elis Eva',
    imagePath: './assets/characters/elis_eva.png',
    rawTextureKey: 'raw_elis_eva',
    sheetKey: 'elis_eva_sheet',
    spriteMode: DEFAULT_SPRITE_MODE,
    maxHearts: 3,
    moveSpeed: 250,
    acceleration: 1450,
    drag: 1550,
    // Çocuk oyuncu dostu: biraz daha güçlü ve toleranslı zıplama
    jumpVelocity: -600,
    coyoteTimeMs: 185,
    jumpBufferMs: 175,
    palette: {
      primary: '#ec4899',
      secondary: '#a855f7',
      accent: '#fde047',
      skin: '#fad4b8',
      hair: '#6b3e26',
      outline: '#2e1065',
    },
    controls: {
      left: ['A'],
      right: ['D'],
      jump: ['W'],
    },
  },
  feleksan: {
    id: 'feleksan',
    displayName: 'Feleksan',
    imagePath: './assets/characters/feleksan.png',
    rawTextureKey: 'raw_feleksan',
    sheetKey: 'feleksan_sheet',
    spriteMode: DEFAULT_SPRITE_MODE,
    maxHearts: 3,
    moveSpeed: 0,
    acceleration: 0,
    drag: 0,
    jumpVelocity: 0,
    coyoteTimeMs: 0,
    jumpBufferMs: 0,
    palette: {
      primary: '#7c3aed',
      secondary: '#10b981',
      accent: '#fbbf24',
      skin: '#f8d2b8',
      hair: '#3b2016',
      outline: '#1e1b4b',
    },
  },
};

export const CHARACTER_LIST: readonly CharacterConfig[] = [
  CHARACTER_CONFIGS.mirac,
  CHARACTER_CONFIGS.elis_eva,
  CHARACTER_CONFIGS.feleksan,
];

export const PLAYABLE_CHARACTER_IDS: readonly PlayableCharacterId[] = ['mirac', 'elis_eva'];
