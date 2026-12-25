import Phaser from 'phaser';

export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;
export const TILE_SIZE = 40;
export const GRAVITY = 980;

export const PHYSICS_CONSTANTS = {
  maxFallSpeed: 760,
  jumpCutMultiplier: 0.52,
  stompBounceVelocity: -410,
  invulnerabilityMs: 1600,
  respawnInvulnerabilityMs: 1400,
  respawnDelayMs: 3000,
  respawnHearts: 2,
  brickBumpVelocity: -120,
} as const;

export const COOP_CONSTANTS = {
  cameraLerpX: 0.08,
  cameraLerpY: 0.08,
  minZoom: 0.82,
  maxZoom: 1.0,
  zoomStartDistance: 420,
  zoomMaxDistance: 840,
  maxLagDistance: 640,
  pitMargin: 80,
} as const;

export const SCORE_VALUES = {
  coin: 100,
  bonusStar: 250,
  brickBreak: 50,
  enemyStomp: 200,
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
    pixelArt: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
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
