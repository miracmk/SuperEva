export type ThemeId = 'meadow' | 'cave' | 'sky' | 'castle';

export interface LevelTheme {
  id: ThemeId;
  skyTop: string;
  skyBottom: string;
  hillColor: string;
  groundTop: string;
  groundBody: string;
  brickColor: string;
  accentColor: string;
}

export interface PlatformDef {
  x: number;
  y: number;
  width: number;
  height: number;
  style?: 'ground' | 'ledge';
}

export interface BreakableBrickDef {
  x: number;
  y: number;
  hasStar?: boolean;
}

export interface MovingPlatformDef {
  x: number;
  y: number;
  width: number;
  axis: 'x' | 'y';
  range: number;
  speed: number;
  startOffset?: number;
}

export interface CoinDef {
  x: number;
  y: number;
  value?: number;
}

export interface BouncePadDef {
  x: number;
  y: number;
  power?: number;
}

export interface SpeedRingDef {
  x: number;
  y: number;
}

export type PowerUpType = 'star_power' | 'shield' | 'heart';

export interface PowerUpDef {
  x: number;
  y: number;
  type: PowerUpType;
}

export interface HazardDef {
  x: number;
  y: number;
  count?: number;
}

export interface CrumblePlatformDef {
  x: number;
  y: number;
  width?: number;
}

export interface CheckpointDef {
  x: number;
  y: number;
}

export interface BossDef {
  x: number;
  y: number;
  minX: number;
  maxX: number;
}

export interface EnemyDef {
  x: number;
  y: number;
  minX: number;
  maxX: number;
  speed: number;
  variant?: 'bug' | 'spirit' | 'cloud' | 'phantom';
  flying?: boolean;
  amplitude?: number;
}

export type GoalDef =
  | { type: 'portal'; x: number; y: number }
  | { type: 'princess'; x: number; y: number };

export interface LevelData {
  id: number;
  name: string;
  subtitle: string;
  theme: LevelTheme;
  worldWidth: number;
  worldHeight: number;
  spawns: {
    mirac: { x: number; y: number };
    elis_eva: { x: number; y: number };
  };
  platforms: PlatformDef[];
  breakableBricks: BreakableBrickDef[];
  movingPlatforms: MovingPlatformDef[];
  crumblePlatforms: CrumblePlatformDef[];
  bouncePads: BouncePadDef[];
  speedRings: SpeedRingDef[];
  powerUps: PowerUpDef[];
  hazards: HazardDef[];
  checkpoints: CheckpointDef[];
  coins: CoinDef[];
  enemies: EnemyDef[];
  boss?: BossDef;
  goal: GoalDef;
}
