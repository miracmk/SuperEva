export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;
export const TILE_SIZE = 40;
export const GRAVITY = 980;

/** 3D motor dönüşüm sabitleri (40px seviye verisi = 1.0 3D metre) */
export const WORLD_SCALE = 1 / 40;
export const WORLD_HEIGHT_PX = 720;
export const GRAVITY_3D = -26.5;
export const PLATFORM_DEPTH = 3.6;

export function pxToX(px: number): number {
  return px * WORLD_SCALE;
}

export function pxToY(py: number): number {
  return (WORLD_HEIGHT_PX - py) * WORLD_SCALE;
}

export const PHYSICS_CONSTANTS = {
  maxFallSpeed: 760,
  jumpCutMultiplier: 0.52,
  stompBounceVelocity: -410,
  bouncePadVelocity: -760,
  speedBoostDurationMs: 3000,
  speedBoostMultiplier: 1.48,
  starPowerDurationMs: 8000,
  shieldDurationMs: 12000,
  starPowerSpeedMultiplier: 1.42,
  starPowerJumpMultiplier: 1.1,
  crumbleDelayMs: 650,
  crumbleRespawnMs: 3200,
  bossMaxHp: 3,
  doubleJumpMiracMultiplier: 0.88,
  doubleJumpElisMultiplier: 0.94,
  highFiveCooldownMs: 6000,
  highFiveRadius: 64,
  invulnerabilityMs: 1600,
  respawnInvulnerabilityMs: 1400,
  respawnDelayMs: 3000,
  respawnHearts: 2,
  brickBumpVelocity: -120,
} as const;

export const COOP_CONSTANTS = {
  cameraLerpX: 0.08,
  cameraLerpY: 0.06,
  minZoom: 1.0,
  maxZoom: 1.0,
  maxLagDistance: 540,
  pitMargin: 80,
} as const;

export const SCORE_VALUES = {
  coin: 100,
  bonusStar: 250,
  brickBreak: 50,
  enemyStomp: 200,
  starSmashBonus: 300,
  powerUpBonus: 200,
  speedRingBonus: 150,
  highFiveBonus: 50,
  bossDefeatBonus: 1000,
  levelClearBonus: 500,
} as const;
