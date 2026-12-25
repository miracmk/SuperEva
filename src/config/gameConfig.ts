import Phaser from 'phaser';

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;
export const TILE_SIZE = 40;
export const GRAVITY = 980;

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
  highFiveRadius: 60,
  invulnerabilityMs: 1600,
  respawnInvulnerabilityMs: 1400,
  respawnDelayMs: 3000,
  respawnHearts: 2,
  brickBumpVelocity: -120,
} as const;

export const COOP_CONSTANTS = {
  cameraLerpX: 0.09,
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

export function createPhaserConfig(
  scenes: Phaser.Types.Scenes.SceneType[],
): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent: 'app',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#0d1021',
    pixelArt: false,
    antialias: true,
    roundPixels: false,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.NO_CENTER,
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: GRAVITY },
        debug: false,
      },
    },
    scene: scenes,
  };
}
