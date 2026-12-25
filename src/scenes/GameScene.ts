import Phaser from 'phaser';
import { CHARACTER_CONFIGS } from '../config/characterConfig';
import { GAME_HEIGHT, GAME_WIDTH, PHYSICS_CONSTANTS, SCORE_VALUES } from '../config/gameConfig';
import { Boss } from '../entities/Boss';
import { Enemy } from '../entities/Enemy';
import { Player, type ActivePowerHud, type PlayerInputState } from '../entities/Player';
import { Princess } from '../entities/Princess';
import { LEVELS } from '../levels';
import type {
  CrumblePlatformDef,
  LevelData,
  MovingPlatformDef,
  PowerUpType,
} from '../levels/LevelTypes';
import { audioSystem } from '../systems/AudioSystem';
import { CoopCameraSystem } from '../systems/CoopCameraSystem';

export interface GameSceneInitData {
  levelIndex?: number;
  score?: number;
  spawnOverride?: { x: number; y: number };
}

export interface HudSnapshot {
  levelId: number;
  totalLevels: number;
  levelName: string;
  score: number;
  muted: boolean;
  miracHearts: number;
  miracMaxHearts: number;
  miracRespawnSec: number;
  miracPower: ActivePowerHud | null;
  elisHearts: number;
  elisMaxHearts: number;
  elisRespawnSec: number;
  elisPower: ActivePowerHud | null;
  bossHp: number;
  bossMaxHp: number;
}

interface MovingPlatformRuntime {
  sprite: Phaser.Physics.Arcade.Image;
  def: MovingPlatformDef;
  originX: number;
  originY: number;
  prevX: number;
  prevY: number;
  phase: number;
}

interface CrumblePlatformRuntime {
  sprite: Phaser.Physics.Arcade.Sprite;
  def: CrumblePlatformDef;
  state: 'solid' | 'shaking' | 'gone';
  timerMs: number;
  originX: number;
  originY: number;
}

interface CheckpointRuntime {
  sprite: Phaser.Physics.Arcade.Sprite;
  x: number;
  y: number;
  activated: boolean;
}

export class GameScene extends Phaser.Scene {
  private levelIndex = 0;
  private levelData!: LevelData;
  private score = 0;
  private levelCleared = false;
  private elapsedSec = 0;
  private spawnOverride: { x: number; y: number } | undefined;
  private activeCheckpoint: { x: number; y: number } | null = null;
  private cubePowerToggle = 0;
  private bossBarrierWarnCooldownMs = 0;

  private mirac!: Player;
  private elisEva!: Player;
  private coopCamera!: CoopCameraSystem;
  private princess: Princess | null = null;
  private goalPortal: Phaser.Physics.Arcade.Sprite | null = null;
  private boss: Boss | null = null;
  private highFiveCooldownMs = 0;

  private solidPlatforms!: Phaser.Physics.Arcade.StaticGroup;
  private breakableBricks!: Phaser.Physics.Arcade.StaticGroup;
  private bouncePads!: Phaser.Physics.Arcade.StaticGroup;
  private hazards!: Phaser.Physics.Arcade.StaticGroup;
  private speedRings!: Phaser.Physics.Arcade.Group;
  private powerUps!: Phaser.Physics.Arcade.Group;
  private movingPlatforms: MovingPlatformRuntime[] = [];
  private crumblePlatforms: CrumblePlatformRuntime[] = [];
  private checkpoints: CheckpointRuntime[] = [];
  private coins!: Phaser.Physics.Arcade.Group;
  private enemies: Enemy[] = [];

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private spaceKey!: Phaser.Input.Keyboard.Key;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyM!: Phaser.Input.Keyboard.Key;
  private keyR!: Phaser.Input.Keyboard.Key;
  private keyEsc!: Phaser.Input.Keyboard.Key;

  private lastHudEmitMs = 0;

  constructor() {
    super('GameScene');
  }

  public init(data: GameSceneInitData): void {
    this.levelIndex = Phaser.Math.Clamp(data.levelIndex ?? 0, 0, LEVELS.length - 1);
    this.score = data.score ?? 0;
    this.spawnOverride = data.spawnOverride;
    this.activeCheckpoint = data.spawnOverride ?? null;
    this.levelData = LEVELS[this.levelIndex];
    this.levelCleared = false;
    this.elapsedSec = 0;
    this.cubePowerToggle = 0;
    this.bossBarrierWarnCooldownMs = 0;
    this.movingPlatforms = [];
    this.crumblePlatforms = [];
    this.checkpoints = [];
    this.enemies = [];
    this.princess = null;
    this.goalPortal = null;
    this.boss = null;
    this.highFiveCooldownMs = 0;
    this.lastHudEmitMs = 0;
  }

  public create(): void {
    this.physics.world.setBounds(0, 0, this.levelData.worldWidth, this.levelData.worldHeight + 240);

    this.drawBackground();
    this.drawForegroundSilhouettes();
    this.spawnAmbientMotes();
    this.buildPlatforms();
    this.buildBreakableBricks();
    this.buildBouncePads();
    this.buildSpeedRings();
    this.buildPowerUps();
    this.buildHazards();
    this.buildCheckpoints();
    this.buildMovingPlatforms();
    this.buildCrumblePlatforms();
    this.buildCoins();
    this.buildEnemies();
    this.buildBoss();
    this.buildGoal();
    this.buildPlayers();
    this.setupCollisions();
    this.setupInput();

    const startX = (this.mirac.x + this.elisEva.x) / 2;
    const startY = Math.min(this.mirac.y, this.elisEva.y) - 40;
    this.coopCamera = new CoopCameraSystem(
      this.cameras.main,
      this.levelData.worldWidth,
      this.levelData.worldHeight,
      startX,
      startY,
    );

    if (!this.scene.isActive('UIScene')) {
      this.scene.launch('UIScene');
    }
    this.emitHud(true);

    this.showBanner(
      `Bölüm ${this.levelData.id}: ${this.levelData.name}`,
      this.levelData.subtitle,
      1900,
    );

    this.events.once('shutdown', this.handleShutdown, this);
  }

  private drawBackground(): void {
    const theme = this.levelData.theme;
    const topColor = Phaser.Display.Color.HexStringToColor(theme.skyTop).color;
    const bottomColor = Phaser.Display.Color.HexStringToColor(theme.skyBottom).color;
    const hillColor = Phaser.Display.Color.HexStringToColor(theme.hillColor).color;

    const sky = this.add.graphics().setScrollFactor(0).setDepth(-12);
    sky.fillGradientStyle(topColor, topColor, bottomColor, bottomColor, 1);
    sky.fillRect(-120, -120, GAME_WIDTH + 240, GAME_HEIGHT + 240);

    const farLayer = this.add.graphics().setScrollFactor(0.14).setDepth(-8);
    const nearLayer = this.add.graphics().setScrollFactor(0.28).setDepth(-6);
    const maxParallaxX = Math.ceil(this.levelData.worldWidth * 0.45) + 700;

    if (theme.id === 'meadow') {
      const sun = this.add.graphics().setScrollFactor(0.05).setDepth(-10);
      sun.fillStyle(0xfef08a, 0.25);
      sun.fillCircle(1040, 145, 96);
      sun.fillStyle(0xfde047, 0.94);
      sun.fillCircle(1040, 145, 48);

      const clouds = this.add.graphics().setScrollFactor(0.18).setDepth(-9);
      for (let x = 90; x < maxParallaxX; x += 290) {
        const y = 115 + ((x * 13) % 85);
        clouds.fillStyle(0xffffff, 0.9);
        clouds.fillRoundedRect(x, y, 120, 34, 17);
        clouds.fillCircle(x + 36, y, 24);
        clouds.fillCircle(x + 70, y - 6, 30);
      }

      this.drawRollingHill(farLayer, maxParallaxX, 495, 58, 0.0045, 0x38bdf8, 0.35, 0);
      this.drawRollingHill(farLayer, maxParallaxX, 520, 48, 0.0052, 0x4ade80, 0.72, 1.4);
      this.drawRollingHill(nearLayer, maxParallaxX, 565, 34, 0.0075, hillColor, 0.92, 0.8);

      for (let x = 110; x < maxParallaxX; x += 220) {
        const baseY = 565 + Math.sin(x * 0.0075 + 0.8) * 34;
        nearLayer.fillStyle(0x78350f, 0.9);
        nearLayer.fillRect(x - 5, baseY - 26, 10, 30);
        nearLayer.fillStyle(0x15803d, 0.95);
        nearLayer.fillCircle(x, baseY - 38, 22);
        nearLayer.fillStyle(0x4ade80, 0.7);
        nearLayer.fillCircle(x - 6, baseY - 44, 10);
      }
    } else if (theme.id === 'cave') {
      this.drawRollingHill(farLayer, maxParallaxX, 470, 62, 0.006, 0x1e293b, 0.88, 0.4);
      this.drawRollingHill(nearLayer, maxParallaxX, 540, 42, 0.0085, 0x334155, 0.95, 1.9);
      for (let x = 80; x < maxParallaxX; x += 190) {
        nearLayer.fillStyle(0x0f172a, 0.85);
        nearLayer.fillTriangle(x - 28, 0, x + 28, 0, x, 95 + (x % 60));
        const glowColor = x % 2 === 0 ? 0x22d3ee : 0xc084fc;
        nearLayer.fillStyle(glowColor, 0.7);
        nearLayer.fillTriangle(x - 10, 560, x + 10, 560, x, 485 - (x % 40));
        const gem = this.add
          .circle(x, 495 - (x % 40), 11, glowColor, 0.28)
          .setScrollFactor(0.28)
          .setDepth(-5);
        this.tweens.add({
          targets: gem,
          alpha: { from: 0.14, to: 0.48 },
          duration: 1100 + (x % 400),
          yoyo: true,
          repeat: -1,
        });
      }
    } else if (theme.id === 'sky') {
      const rainbow = this.add.graphics().setScrollFactor(0).setDepth(-10);
      const bands = [0xf472b6, 0xfb923c, 0xfacc15, 0x4ade80, 0x38bdf8, 0xc084fc];
      bands.forEach((col, i) => {
        rainbow.lineStyle(14, col, 0.24);
        rainbow.beginPath();
        rainbow.arc(GAME_WIDTH / 2, GAME_HEIGHT + 70, 560 - i * 16, Math.PI, Math.PI * 2);
        rainbow.strokePath();
      });
      this.drawRollingHill(farLayer, maxParallaxX, 550, 32, 0.008, 0xe0f2fe, 0.78, 0.2);
      this.drawRollingHill(nearLayer, maxParallaxX, 610, 26, 0.011, 0xffffff, 0.9, 1.3);
      for (let x = 140; x < maxParallaxX; x += 340) {
        const y = 155 + ((x * 7) % 180);
        farLayer.fillStyle(x % 2 === 0 ? 0xf472b6 : 0xfacc15, 0.8);
        farLayer.fillCircle(x, y, 24);
        farLayer.fillStyle(0x78350f, 0.85);
        farLayer.fillRect(x - 6, y + 28, 12, 10);
        farLayer.lineStyle(1.5, 0x475569, 0.7);
        farLayer.lineBetween(x - 8, y + 18, x - 4, y + 28);
        farLayer.lineBetween(x + 8, y + 18, x + 4, y + 28);
      }
    } else {
      const moon = this.add.graphics().setScrollFactor(0.05).setDepth(-10);
      moon.fillStyle(0xfef08a, 0.22);
      moon.fillCircle(980, 150, 78);
      moon.fillStyle(0xfef9c3, 0.94);
      moon.fillCircle(980, 150, 38);

      this.drawRollingHill(farLayer, maxParallaxX, 510, 44, 0.006, 0x1e1b4b, 0.88, 0.7);
      for (let x = 60; x < maxParallaxX; x += 210) {
        nearLayer.fillStyle(0x1f2937, 0.92);
        nearLayer.fillRect(x, 120, 52, GAME_HEIGHT - 120);
        nearLayer.fillRect(x - 10, 114, 72, 22);
        nearLayer.fillStyle(0x7c3aed, 0.35);
        nearLayer.fillRoundedRect(x + 14, 175, 24, 58, { tl: 12, tr: 12, bl: 0, br: 0 });
        const torch = this.add
          .circle(x + 26, 265, 16, 0xc084fc, 0.55)
          .setScrollFactor(0.28)
          .setDepth(-4);
        this.tweens.add({
          targets: torch,
          alpha: { from: 0.25, to: 0.72 },
          scale: { from: 0.88, to: 1.25 },
          duration: 600 + (x % 300),
          yoyo: true,
          repeat: -1,
        });
      }
      const lava = this.add.graphics().setScrollFactor(0).setDepth(-4);
      lava.fillGradientStyle(0xef4444, 0xef4444, 0x7f1d1d, 0x7f1d1d, 0.58);
      lava.fillRect(-120, GAME_HEIGHT - 54, GAME_WIDTH + 240, 120);
    }
  }

  private drawForegroundSilhouettes(): void {
    const fg = this.add.graphics().setScrollFactor(1.12).setDepth(19);
    const maxFgX = Math.ceil(this.levelData.worldWidth * 1.12) + 300;
    const tint =
      this.levelData.theme.id === 'meadow'
        ? 0x052e16
        : this.levelData.theme.id === 'cave'
          ? 0x090d16
          : this.levelData.theme.id === 'sky'
            ? 0xe0f2fe
            : 0x09090b;
    const alpha = this.levelData.theme.id === 'sky' ? 0.28 : 0.22;
    fg.fillStyle(tint, alpha);
    for (let x = 0; x < maxFgX; x += 260) {
      fg.fillCircle(x, GAME_HEIGHT + 16, 52 + (x % 24));
    }
  }

  private spawnAmbientMotes(): void {
    const tint =
      this.levelData.theme.id === 'meadow'
        ? 0xfef08a
        : this.levelData.theme.id === 'cave'
          ? 0x67e8f9
          : this.levelData.theme.id === 'sky'
            ? 0xffffff
            : 0xfb923c;
    const emitter = this.add.particles(0, 0, 'ambient_mote', {
      x: { min: 0, max: GAME_WIDTH },
      y: { min: 60, max: GAME_HEIGHT - 60 },
      speedX: { min: -18, max: 18 },
      speedY: { min: -22, max: -6 },
      scale: { start: 0.45, end: 0.05 },
      alpha: { start: 0.65, end: 0 },
      lifespan: 3400,
      frequency: 190,
      tint,
    });
    emitter.setScrollFactor(0).setDepth(-2);
  }

  private drawRollingHill(
    g: Phaser.GameObjects.Graphics,
    maxX: number,
    baseY: number,
    amplitude: number,
    freq: number,
    color: number,
    alpha: number,
    phase: number,
  ): void {
    g.fillStyle(color, alpha);
    g.beginPath();
    g.moveTo(-200, GAME_HEIGHT + 120);
    for (let x = -200; x <= maxX; x += 28) {
      const y =
        baseY +
        Math.sin(x * freq + phase) * amplitude +
        Math.cos(x * freq * 0.45) * (amplitude * 0.35);
      g.lineTo(x, y);
    }
    g.lineTo(maxX, GAME_HEIGHT + 120);
    g.closePath();
    g.fillPath();
  }

  /**
   * 2.5D bevel derinlikli, üst yüzü aydınlık platformlar.
   */
  private buildPlatforms(): void {
    this.solidPlatforms = this.physics.add.staticGroup();
    const theme = this.levelData.theme;
    const bodyColor = Phaser.Display.Color.HexStringToColor(theme.groundBody).color;
    const topColor = Phaser.Display.Color.HexStringToColor(theme.groundTop).color;
    const bodyDark = Phaser.Display.Color.IntegerToColor(bodyColor).darken(26).color;
    const bodyLight = Phaser.Display.Color.IntegerToColor(bodyColor).brighten(16).color;
    const topLight = Phaser.Display.Color.IntegerToColor(topColor).brighten(28).color;

    for (const p of this.levelData.platforms) {
      const g = this.add.graphics().setDepth(2);
      const radius = p.style === 'ledge' ? 12 : 8;
      const bottomRadius = p.style === 'ledge' ? radius : 0;

      // Hafif 2.5D yan/alt gölge
      g.fillStyle(0x0f172a, 0.28);
      g.fillRoundedRect(p.x + 5, p.y + 7, p.width, p.height, {
        tl: radius,
        tr: radius,
        bl: bottomRadius,
        br: bottomRadius,
      });

      // Ana gövde (dikey ışık geçişi)
      g.fillGradientStyle(bodyLight, bodyLight, bodyDark, bodyDark, 1);
      g.fillRoundedRect(p.x, p.y, p.width, p.height, {
        tl: radius,
        tr: radius,
        bl: bottomRadius,
        br: bottomRadius,
      });

      // İç dekoratif taş / toprak detayları
      g.fillStyle(bodyDark, 0.36);
      for (let sx = p.x + 22; sx < p.x + p.width - 22; sx += 58) {
        for (let sy = p.y + 34; sy < p.y + p.height - 14; sy += 34) {
          const offset = ((sy * 3) % 20) - 10;
          g.fillRoundedRect(sx + offset, sy, 20, 9, 4);
        }
      }

      // Üst kabuk altı Ambient Occlusion gölgesi
      const crustH = p.style === 'ledge' ? 14 : 18;
      g.fillStyle(0x0f172a, 0.24);
      g.fillRect(p.x + 2, p.y + crustH, p.width - 4, 8);

      // 2.5D aydınlık üst kabuk (çayır/kristal/bulut/taş)
      g.fillStyle(topColor, 1);
      g.fillRoundedRect(p.x, p.y, p.width, crustH, { tl: radius, tr: radius, bl: 4, br: 4 });
      g.fillStyle(topLight, 0.9);
      g.fillRoundedRect(p.x + 4, p.y + 2, p.width - 8, 6, 3);

      if (theme.id === 'meadow') {
        g.fillStyle(topColor, 1);
        for (let tx = p.x + 12; tx < p.x + p.width - 14; tx += 28) {
          g.fillTriangle(tx - 6, p.y + crustH - 2, tx + 6, p.y + crustH - 2, tx, p.y + crustH + 8);
        }
      } else if (theme.id === 'sky') {
        g.fillStyle(0xffffff, 0.96);
        for (let cx = p.x + 18; cx < p.x + p.width - 18; cx += 34) {
          g.fillCircle(cx, p.y + 8, 12);
        }
      } else if (theme.id === 'castle') {
        g.fillStyle(0x94a3b8, 0.52);
        for (let bx = p.x + 10; bx < p.x + p.width - 18; bx += 36) {
          g.fillRect(bx, p.y + 3, 20, 6);
        }
      }

      g.lineStyle(2.5, 0x0f172a, 0.68);
      g.strokeRoundedRect(p.x, p.y, p.width, p.height, {
        tl: radius,
        tr: radius,
        bl: bottomRadius,
        br: bottomRadius,
      });

      const collider = this.add.rectangle(
        p.x + p.width / 2,
        p.y + p.height / 2,
        p.width,
        p.height,
        0x000000,
        0,
      );
      this.physics.add.existing(collider, true);
      this.solidPlatforms.add(collider);
    }
  }

  private buildBreakableBricks(): void {
    this.breakableBricks = this.physics.add.staticGroup();
    for (const b of this.levelData.breakableBricks) {
      const key = b.hasStar ? 'brick_question' : 'brick_breakable';
      const brick = this.breakableBricks.create(
        b.x + 22,
        b.y + 22,
        key,
      ) as Phaser.Physics.Arcade.Sprite;
      brick.setDepth(3);
      brick.setData('hasStar', Boolean(b.hasStar));
      brick.refreshBody();
    }
  }

  private buildBouncePads(): void {
    this.bouncePads = this.physics.add.staticGroup();
    for (const bp of this.levelData.bouncePads) {
      const pad = this.bouncePads.create(bp.x, bp.y, 'bounce_pad') as Phaser.Physics.Arcade.Sprite;
      pad.setDepth(4);
      pad.setData('power', bp.power ?? PHYSICS_CONSTANTS.bouncePadVelocity);
      pad.refreshBody();
    }
  }

  private buildSpeedRings(): void {
    this.speedRings = this.physics.add.group({ allowGravity: false, immovable: true });
    for (const sr of this.levelData.speedRings) {
      const ring = this.speedRings.create(sr.x, sr.y, 'speed_ring') as Phaser.Physics.Arcade.Sprite;
      ring.setDepth(5);
      this.tweens.add({
        targets: ring,
        scale: { from: 0.94, to: 1.09 },
        duration: 720,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private buildPowerUps(): void {
    this.powerUps = this.physics.add.group({ allowGravity: false, immovable: true });
    for (const pu of this.levelData.powerUps) {
      this.spawnPowerUpSprite(pu.x, pu.y, pu.type);
    }
  }

  private spawnPowerUpSprite(x: number, y: number, type: PowerUpType): Phaser.Physics.Arcade.Sprite {
    const tex =
      type === 'star_power' ? 'power_star' : type === 'shield' ? 'power_shield' : 'power_heart';
    const sprite = this.powerUps.create(x, y, tex) as Phaser.Physics.Arcade.Sprite;
    sprite.setDepth(6);
    sprite.setData('powerType', type);
    this.tweens.add({
      targets: sprite,
      y: y - 9,
      scale: { from: 0.95, to: 1.1 },
      duration: 780,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    return sprite;
  }

  private buildHazards(): void {
    this.hazards = this.physics.add.staticGroup();
    for (const h of this.levelData.hazards) {
      const count = h.count ?? 1;
      for (let i = 0; i < count; i += 1) {
        const spike = this.hazards.create(
          h.x + i * 32 + 16,
          h.y - 12,
          'hazard_spike',
        ) as Phaser.Physics.Arcade.Sprite;
        spike.setDepth(4);
        const body = spike.body as Phaser.Physics.Arcade.StaticBody;
        body.setSize(24, 20);
        body.setOffset(4, 8);
      }
    }
  }

  private buildCheckpoints(): void {
    for (const cp of this.levelData.checkpoints) {
      const isAlreadyPast = Boolean(this.activeCheckpoint && this.activeCheckpoint.x >= cp.x - 10);
      const sprite = this.physics.add
        .sprite(cp.x, cp.y, isAlreadyPast ? 'checkpoint_on' : 'checkpoint_off')
        .setOrigin(0.5, 1)
        .setDepth(4);
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      body.setSize(40, 86);
      this.checkpoints.push({ sprite, x: cp.x, y: cp.y, activated: isAlreadyPast });
    }
  }

  private buildMovingPlatforms(): void {
    for (const mp of this.levelData.movingPlatforms) {
      const sprite = this.physics.add
        .image(mp.x, mp.y, 'moving_platform')
        .setDepth(4)
        .setDisplaySize(mp.width, 26);
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      body.setSize(mp.width, 24);
      body.updateFromGameObject();

      this.movingPlatforms.push({
        sprite,
        def: mp,
        originX: mp.x,
        originY: mp.y,
        prevX: mp.x,
        prevY: mp.y,
        phase: mp.startOffset ?? 0,
      });
    }
  }

  private buildCrumblePlatforms(): void {
    for (const cp of this.levelData.crumblePlatforms) {
      const w = cp.width ?? 110;
      const sprite = this.physics.add
        .sprite(cp.x, cp.y, 'crumble_platform')
        .setDepth(4)
        .setDisplaySize(w, 26);
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      body.setSize(w, 24);
      body.updateFromGameObject();

      this.crumblePlatforms.push({
        sprite,
        def: cp,
        state: 'solid',
        timerMs: 0,
        originX: cp.x,
        originY: cp.y,
      });
    }
  }

  private buildCoins(): void {
    this.coins = this.physics.add.group({ allowGravity: false, immovable: true });
    for (const c of this.levelData.coins) {
      const coin = this.coins.create(c.x, c.y, 'star_coin') as Phaser.Physics.Arcade.Sprite;
      coin.setDepth(5);
      coin.setData('value', c.value ?? SCORE_VALUES.coin);
      coin.setData('spinOffset', c.x * 0.015);
      this.tweens.add({
        targets: coin,
        y: c.y - 7,
        duration: 850 + (c.x % 200),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private buildEnemies(): void {
    for (const eDef of this.levelData.enemies) {
      const enemy = new Enemy(this, eDef);
      this.enemies.push(enemy);
    }
  }

  private buildBoss(): void {
    if (this.levelData.boss) {
      this.boss = new Boss(this, this.levelData.boss);
    }
  }

  private buildGoal(): void {
    const goal = this.levelData.goal;
    if (goal.type === 'portal') {
      const portal = this.physics.add
        .sprite(goal.x, goal.y, 'star_portal')
        .setOrigin(0.5, 1)
        .setDepth(6);
      const body = portal.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      body.setSize(56, 134);
      body.setOffset(18, 12);
      this.tweens.add({
        targets: portal,
        scaleX: { from: 0.97, to: 1.05 },
        scaleY: { from: 0.98, to: 1.04 },
        duration: 950,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.goalPortal = portal;
    } else {
      this.princess = new Princess(this, goal.x, goal.y);
    }
  }

  private buildPlayers(): void {
    const mSpawn = this.spawnOverride
      ? { x: this.spawnOverride.x - 28, y: this.spawnOverride.y - 54 }
      : this.levelData.spawns.mirac;
    const eSpawn = this.spawnOverride
      ? { x: this.spawnOverride.x + 34, y: this.spawnOverride.y - 54 }
      : this.levelData.spawns.elis_eva;

    this.mirac = new Player(this, mSpawn.x, mSpawn.y, CHARACTER_CONFIGS.mirac);
    this.elisEva = new Player(this, eSpawn.x, eSpawn.y, CHARACTER_CONFIGS.elis_eva);
  }

  private setupCollisions(): void {
    const players = [this.mirac, this.elisEva];
    const movingSprites = this.movingPlatforms.map((mp) => mp.sprite);

    for (const player of players) {
      this.physics.add.collider(player, this.solidPlatforms);
      this.physics.add.collider(player, movingSprites);

      for (const cp of this.crumblePlatforms) {
        this.physics.add.collider(player, cp.sprite, () => {
          if (cp.state === 'solid') {
            const pBody = player.body as Phaser.Physics.Arcade.Body;
            const cBody = cp.sprite.body as Phaser.Physics.Arcade.Body;
            if (pBody.bottom <= cBody.top + 14) {
              cp.state = 'shaking';
              cp.timerMs = PHYSICS_CONSTANTS.crumbleDelayMs;
            }
          }
        });
      }

      this.physics.add.collider(player, this.breakableBricks, (_pObj, bObj) => {
        this.handleBrickBump(_pObj as Player, bObj as Phaser.Physics.Arcade.Sprite);
      });

      this.physics.add.overlap(player, this.coins, (_pObj, cObj) => {
        const coin = cObj as Phaser.Physics.Arcade.Sprite;
        if (!coin.active) return;
        const value = (coin.getData('value') as number | undefined) ?? SCORE_VALUES.coin;
        coin.destroy();
        this.score += value;
        audioSystem.playCoin();
        this.spawnSparkles(coin.x, coin.y, 7);
        this.emitHud(true);
      });

      this.physics.add.overlap(player, this.powerUps, (_pObj, puObj) => {
        this.handlePowerUpPickup(_pObj as Player, puObj as Phaser.Physics.Arcade.Sprite);
      });

      this.physics.add.overlap(player, this.hazards, () => {
        if (player.isDowned || this.levelCleared) return;
        const knockDir = player.flipX ? 200 : -200;
        if (player.takeDamage(knockDir)) {
          this.emitHud(true);
        }
      });

      for (const cp of this.checkpoints) {
        this.physics.add.overlap(player, cp.sprite, () => {
          if (cp.activated) return;
          cp.activated = true;
          cp.sprite.setTexture('checkpoint_on');
          this.activeCheckpoint = { x: cp.x, y: cp.y };
          audioSystem.playCheckpoint();
          this.spawnSparkles(cp.x, cp.y - 54, 18);
          this.showFloatingText(cp.x, cp.y - 96, 'Kontrol Noktası Kaydedildi!', '#fef08a');
        });
      }

      this.physics.add.overlap(player, this.bouncePads, (_pObj, padObj) => {
        const p = _pObj as Player;
        const pad = padObj as Phaser.Physics.Arcade.Sprite;
        const pBody = p.body as Phaser.Physics.Arcade.Body;
        if (p.isDowned || pBody.velocity.y < -120) return;
        const power =
          (pad.getData('power') as number | undefined) ?? PHYSICS_CONSTANTS.bouncePadVelocity;
        p.launchFromBouncePad(power);
        audioSystem.playBouncePad();
        this.spawnSparkles(pad.x, pad.y - 8, 10);
        this.tweens.killTweensOf(pad);
        pad.setScale(1, 1);
        this.tweens.add({
          targets: pad,
          scaleY: 0.6,
          scaleX: 1.2,
          duration: 100,
          yoyo: true,
          ease: 'Quad.easeOut',
          onComplete: () => pad.setScale(1, 1),
        });
      });

      // Hız Halkası: ALININCA ANINDA YOK OLUR ve turbo güçlendirme verir!
      this.physics.add.overlap(player, this.speedRings, (_pObj, rObj) => {
        const p = _pObj as Player;
        const ring = rObj as Phaser.Physics.Arcade.Sprite;
        if (p.isDowned || !ring.active) return;
        const rx = ring.x;
        const ry = ring.y;
        ring.destroy();
        p.activateSpeedBoost(PHYSICS_CONSTANTS.speedBoostDurationMs);
        this.score += SCORE_VALUES.speedRingBonus;
        this.spawnSparkles(rx, ry, 18);
        this.showFloatingText(rx, ry - 26, `💨 Hız Halkası! +${SCORE_VALUES.speedRingBonus}`, '#7dd3fc');
        this.emitHud(true);
      });

      for (const enemy of this.enemies) {
        this.physics.add.collider(player, enemy, (_pObj, eObj) => {
          this.handleEnemyCollision(_pObj as Player, eObj as Enemy);
        });
      }

      if (this.boss) {
        this.physics.add.collider(player, this.boss, (_pObj) => {
          this.handleBossCollision(_pObj as Player);
        });
      }

      if (this.goalPortal) {
        this.physics.add.overlap(player, this.goalPortal, () => {
          this.handlePortalReached();
        });
      }
      if (this.princess) {
        this.physics.add.overlap(player, this.princess.sprite, () => {
          this.handlePrincessReached();
        });
      }
    }

    for (const enemy of this.enemies) {
      this.physics.add.collider(enemy, this.solidPlatforms);
      this.physics.add.collider(enemy, this.breakableBricks);
    }

    if (this.boss) {
      this.physics.add.collider(this.boss, this.solidPlatforms);
    }
  }

  private setupInput(): void {
    const kb = this.input.keyboard;
    if (!kb) {
      throw new Error('Keyboard input is not available');
    }
    this.cursors = kb.createCursorKeys();
    this.spaceKey = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.keyA = kb.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = kb.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.keyW = kb.addKey(Phaser.Input.Keyboard.KeyCodes.W);
    this.keyM = kb.addKey(Phaser.Input.Keyboard.KeyCodes.M);
    this.keyR = kb.addKey(Phaser.Input.Keyboard.KeyCodes.R);
    this.keyEsc = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
  }

  private handlePowerUpPickup(player: Player, sprite: Phaser.Physics.Arcade.Sprite): void {
    if (player.isDowned || !sprite.active) return;
    const type = sprite.getData('powerType') as PowerUpType;
    const sx = sprite.x;
    const sy = sprite.y;
    sprite.destroy();
    this.spawnSparkles(sx, sy, 20);

    if (type === 'star_power') {
      player.activateStarPower(PHYSICS_CONSTANTS.starPowerDurationMs);
      this.score += SCORE_VALUES.powerUpBonus;
      this.showFloatingText(sx, sy - 30, '⚡ YILDIZ GÜCÜ!', '#facc15');
    } else if (type === 'shield') {
      player.activateShield(PHYSICS_CONSTANTS.shieldDurationMs);
      this.score += SCORE_VALUES.powerUpBonus;
      this.showFloatingText(sx, sy - 30, '🛡️ KRİSTAL KALKAN!', '#22d3ee');
    } else {
      const healed = player.healHeart();
      if (healed) {
        this.showFloatingText(sx, sy - 30, '❤️ +1 CAN!', '#fb7185');
      } else {
        this.score += SCORE_VALUES.bonusStar;
        this.showFloatingText(sx, sy - 30, `❤️ +${SCORE_VALUES.bonusStar}`, '#fb7185');
      }
    }
    this.emitHud(true);
  }

  private handleBrickBump(player: Player, brick: Phaser.Physics.Arcade.Sprite): void {
    const pBody = player.body as Phaser.Physics.Arcade.Body;
    const bBody = brick.body as Phaser.Physics.Arcade.StaticBody;
    if (!pBody.blocked.up && !pBody.touching.up) {
      return;
    }
    if (player.y <= bBody.center.y) {
      return;
    }
    if (!brick.active) return;

    const hasStar = Boolean(brick.getData('hasStar'));
    const bx = brick.x;
    const by = brick.y;

    const particles = this.add.particles(bx, by, 'particle_brick', {
      speed: { min: 90, max: 220 },
      angle: { min: 210, max: 330 },
      gravityY: 600,
      scale: { start: 1, end: 0.2 },
      lifespan: 480,
      quantity: 8,
      emitting: false,
    });
    particles.setDepth(14);
    particles.explode(8);
    this.time.delayedCall(600, () => particles.destroy());

    brick.destroy();
    audioSystem.playBrickBreak();
    this.score += SCORE_VALUES.brickBreak;

    if (hasStar) {
      // Gerçek toplanabilir güçlendirme kristali çıkar!
      let type: PowerUpType;
      if (player.hearts < player.maxHearts) {
        type = 'heart';
      } else {
        type = this.cubePowerToggle % 2 === 0 ? 'star_power' : 'shield';
        this.cubePowerToggle += 1;
      }
      this.spawnPowerUpSprite(bx, by - 46, type);
    } else {
      pBody.setVelocityY(Math.max(pBody.velocity.y, -PHYSICS_CONSTANTS.brickBumpVelocity * 0.3));
    }

    this.emitHud(true);
  }

  private handleEnemyCollision(player: Player, enemy: Enemy): void {
    if (enemy.isDefeated || player.isDowned || this.levelCleared) return;

    // Yıldız gücü varken düşmana çarpan oyuncu onu havaya uçurur!
    if (player.hasStarPower) {
      enemy.smashBlast(player.x);
      this.score += SCORE_VALUES.starSmashBonus;
      this.spawnSparkles(enemy.x, enemy.y, 14);
      this.showFloatingText(enemy.x, enemy.y - 24, `+${SCORE_VALUES.starSmashBonus}`, '#facc15');
      this.emitHud(true);
      return;
    }

    const pBody = player.body as Phaser.Physics.Arcade.Body;
    const isStomp = pBody.velocity.y > 0 && player.y < enemy.y - 8;

    if (isStomp) {
      enemy.stomp();
      player.bounceAfterStomp();
      this.score += SCORE_VALUES.enemyStomp;
      this.spawnSparkles(enemy.x, enemy.y, 10);
      this.emitHud(true);
    } else {
      const knockDir = player.x < enemy.x ? -220 : 220;
      if (player.takeDamage(knockDir)) {
        this.emitHud(true);
      }
    }
  }

  private handleBossCollision(player: Player): void {
    if (!this.boss || this.boss.isDefeated || player.isDowned || this.levelCleared) return;
    const pBody = player.body as Phaser.Physics.Arcade.Body;
    const isStomp = pBody.velocity.y > 0 && player.y < this.boss.y - 24;

    if (isStomp || player.hasStarPower) {
      const defeated = this.boss.takeHit();
      player.bounceAfterStomp();
      this.spawnSparkles(this.boss.x, this.boss.y - 20, 16);
      if (defeated) {
        this.score += SCORE_VALUES.bossDefeatBonus;
        this.showBanner('Gölge Kralı Yenildi!', 'Feleksan’a Koşun!', 1900);
      } else {
        this.showFloatingText(this.boss.x, this.boss.y - 68, 'Tam İsabet!', '#fde047');
      }
      this.emitHud(true);
    } else {
      const knockDir = player.x < this.boss.x ? -270 : 270;
      if (player.takeDamage(knockDir)) {
        this.emitHud(true);
      }
    }
  }

  private handlePortalReached(): void {
    if (this.levelCleared) return;
    this.levelCleared = true;
    this.score += SCORE_VALUES.levelClearBonus;
    audioSystem.playLevelClear();
    this.emitHud(true);
    this.spawnSparkles(
      this.goalPortal?.x ?? this.mirac.x,
      (this.goalPortal?.y ?? this.mirac.y) - 74,
      26,
    );
    this.showBanner('Yıldız Geçidi Açıldı!', `+${SCORE_VALUES.levelClearBonus} Bonus Puan`, 1500);

    this.time.delayedCall(1650, () => {
      const nextIndex = this.levelIndex + 1;
      if (nextIndex < LEVELS.length) {
        this.scene.restart({ levelIndex: nextIndex, score: this.score });
      } else {
        this.scene.stop('UIScene');
        this.scene.start('VictoryScene', { score: this.score });
      }
    });
  }

  private handlePrincessReached(): void {
    if (this.levelCleared || !this.princess) return;
    if (this.boss && !this.boss.isDefeated) {
      if (this.bossBarrierWarnCooldownMs <= 0) {
        this.bossBarrierWarnCooldownMs = 1500;
        this.showFloatingText(
          this.princess.sprite.x,
          this.princess.sprite.y - 110,
          'Önce Gölge Kralı’nı Yen!',
          '#fca5a5',
        );
      }
      return;
    }

    this.levelCleared = true;
    this.score += SCORE_VALUES.levelClearBonus * 2;
    this.princess.rescue(this);
    audioSystem.playVictoryFanfare();
    this.emitHud(true);
    this.showBanner('Feleksan Kurtarıldı!', 'Harikasınız Miraç ve Elis Eva!', 1800);

    this.time.delayedCall(2000, () => {
      this.scene.stop('UIScene');
      this.scene.start('VictoryScene', { score: this.score });
    });
  }

  private showFloatingText(x: number, y: number, text: string, color: string): void {
    const pop = this.add
      .text(x, y, text, {
        fontSize: '19px',
        fontStyle: 'bold',
        color,
        stroke: '#0f172a',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(26);
    this.tweens.add({
      targets: pop,
      y: y - 52,
      alpha: 0,
      duration: 950,
      ease: 'Quad.easeOut',
      onComplete: () => pop.destroy(),
    });
  }

  private spawnSparkles(x: number, y: number, count: number): void {
    const emitter = this.add.particles(x, y, 'particle_spark', {
      speed: { min: 65, max: 195 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.15, end: 0 },
      lifespan: 450,
      quantity: count,
      emitting: false,
    });
    emitter.setDepth(15);
    emitter.explode(count);
    this.time.delayedCall(520, () => emitter.destroy());
  }

  private showBanner(title: string, subtitle: string, durationMs: number): void {
    const container = this.add.container(GAME_WIDTH / 2, 195).setScrollFactor(0).setDepth(30);
    const bg = this.add.rectangle(0, 0, 580, 108, 0x0f172a, 0.88).setStrokeStyle(4, 0xfacc15);
    const t1 = this.add
      .text(0, -18, title, {
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#facc15',
      })
      .setOrigin(0.5);
    const t2 = this.add
      .text(0, 22, subtitle, {
        fontSize: '18px',
        color: '#e2e8f0',
      })
      .setOrigin(0.5);
    container.add([bg, t1, t2]);

    this.time.delayedCall(durationMs, () => {
      this.tweens.add({
        targets: container,
        alpha: 0,
        y: 165,
        duration: 420,
        onComplete: () => container.destroy(),
      });
    });
  }

  public update(time: number, delta: number): void {
    const dtMs = Math.min(delta, 40);
    this.elapsedSec += dtMs / 1000;
    this.bossBarrierWarnCooldownMs = Math.max(0, this.bossBarrierWarnCooldownMs - dtMs);

    if (Phaser.Input.Keyboard.JustDown(this.keyM)) {
      audioSystem.toggleMute();
      this.emitHud(true);
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyR)) {
      this.scene.restart({
        levelIndex: this.levelIndex,
        score: this.score,
        spawnOverride: this.activeCheckpoint ?? undefined,
      });
      return;
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyEsc)) {
      this.scene.stop('UIScene');
      this.scene.start('MenuScene');
      return;
    }

    // 3D yıldız dönüş efekti
    for (const child of this.coins.getChildren()) {
      const coin = child as Phaser.Physics.Arcade.Sprite;
      if (!coin.active) continue;
      const offset = (coin.getData('spinOffset') as number | undefined) ?? 0;
      const spin = Math.cos(this.elapsedSec * 3.4 + offset);
      coin.setScale(Math.max(0.24, Math.abs(spin)), 1);
    }

    // Çöken platform güncelleme
    for (const cp of this.crumblePlatforms) {
      if (cp.state === 'shaking') {
        cp.timerMs -= dtMs;
        cp.sprite.x = cp.originX + Math.sin(this.elapsedSec * 55) * 3;
        if (cp.timerMs <= 0) {
          cp.state = 'gone';
          cp.timerMs = PHYSICS_CONSTANTS.crumbleRespawnMs;
          cp.sprite.x = cp.originX;
          audioSystem.playCrumble();
          const body = cp.sprite.body as Phaser.Physics.Arcade.Body;
          body.enable = false;
          this.tweens.add({
            targets: cp.sprite,
            alpha: 0,
            y: cp.originY + 26,
            duration: 280,
          });
        }
      } else if (cp.state === 'gone') {
        cp.timerMs -= dtMs;
        if (cp.timerMs <= 0) {
          cp.state = 'solid';
          cp.sprite.setPosition(cp.originX, cp.originY);
          const body = cp.sprite.body as Phaser.Physics.Arcade.Body;
          body.enable = true;
          this.tweens.add({
            targets: cp.sprite,
            alpha: 1,
            duration: 260,
          });
        }
      }
    }

    // Hareketli platformlar
    for (const mp of this.movingPlatforms) {
      mp.prevX = mp.sprite.x;
      mp.prevY = mp.sprite.y;
      const offset = Math.sin(this.elapsedSec * mp.def.speed + mp.phase) * mp.def.range;
      const nextX = mp.def.axis === 'x' ? mp.originX + offset : mp.originX;
      const nextY = mp.def.axis === 'y' ? mp.originY + offset : mp.originY;
      mp.sprite.setPosition(nextX, nextY);
      const body = mp.sprite.body as Phaser.Physics.Arcade.Body;
      body.updateFromGameObject();

      const dx = nextX - mp.prevX;
      const dy = nextY - mp.prevY;
      for (const player of [this.mirac, this.elisEva]) {
        if (player.isDowned) continue;
        const pBody = player.body as Phaser.Physics.Arcade.Body;
        const onTop =
          Math.abs(pBody.bottom - body.top) <= 10 &&
          pBody.right > body.left + 2 &&
          pBody.left < body.right - 2 &&
          pBody.velocity.y >= -5;
        if (onTop) {
          player.x += dx;
          player.y += dy;
        }
      }
    }

    if (!this.levelCleared) {
      const p1Input: PlayerInputState = {
        left: this.cursors.left.isDown,
        right: this.cursors.right.isDown,
        jumpHeld: this.cursors.up.isDown || this.spaceKey.isDown,
        jumpJustPressed:
          Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
          Phaser.Input.Keyboard.JustDown(this.spaceKey),
      };

      const p2Input: PlayerInputState = {
        left: this.keyA.isDown,
        right: this.keyD.isDown,
        jumpHeld: this.keyW.isDown,
        jumpJustPressed: Phaser.Input.Keyboard.JustDown(this.keyW),
      };

      this.mirac.updatePlayer(dtMs, p1Input, this.levelData.worldWidth);
      this.elisEva.updatePlayer(dtMs, p2Input, this.levelData.worldWidth);
    }

    for (const enemy of this.enemies) {
      if (enemy.active) {
        enemy.updateEnemy(dtMs);
      }
    }

    if (this.boss && !this.boss.isDefeated) {
      this.boss.updateBoss(dtMs);
    }

    // Co-op Çak Bir Beşlik ("Takım Gücü!")
    this.highFiveCooldownMs = Math.max(0, this.highFiveCooldownMs - dtMs);
    if (
      !this.levelCleared &&
      !this.mirac.isDowned &&
      !this.elisEva.isDowned &&
      this.highFiveCooldownMs <= 0
    ) {
      const dist = Phaser.Math.Distance.Between(
        this.mirac.x,
        this.mirac.y,
        this.elisEva.x,
        this.elisEva.y,
      );
      const anyAirborne = !this.mirac.isStandingOnSolid() || !this.elisEva.isStandingOnSolid();
      if (dist < PHYSICS_CONSTANTS.highFiveRadius && anyAirborne) {
        this.highFiveCooldownMs = PHYSICS_CONSTANTS.highFiveCooldownMs;
        this.score += SCORE_VALUES.highFiveBonus;
        audioSystem.playHighFive();
        const midX = (this.mirac.x + this.elisEva.x) / 2;
        const midY = (this.mirac.y + this.elisEva.y) / 2 - 26;
        this.spawnSparkles(midX, midY, 14);
        this.showFloatingText(midX, midY, `Takım Gücü! +${SCORE_VALUES.highFiveBonus}`, '#fde047');
        this.emitHud(true);
      }
    }

    const camResult = this.coopCamera.update(dtMs, this.mirac, this.elisEva);
    if (camResult.bothDowned && !this.levelCleared) {
      this.scene.restart({
        levelIndex: this.levelIndex,
        score: Math.max(0, this.score - 200),
        spawnOverride: this.activeCheckpoint ?? undefined,
      });
      return;
    }

    if (time - this.lastHudEmitMs > 120) {
      this.emitHud(false);
      this.lastHudEmitMs = time;
    }
  }

  private emitHud(force: boolean): void {
    if (force) {
      this.lastHudEmitMs = this.time.now;
    }
    const payload: HudSnapshot = {
      levelId: this.levelData.id,
      totalLevels: LEVELS.length,
      levelName: this.levelData.name,
      score: this.score,
      muted: audioSystem.isMuted,
      miracHearts: this.mirac.hearts,
      miracMaxHearts: this.mirac.maxHearts,
      miracRespawnSec: this.mirac.isDowned
        ? Math.max(1, Math.ceil(this.mirac.respawnTimerMs / 1000))
        : 0,
      miracPower: this.mirac.getActivePowerHud(),
      elisHearts: this.elisEva.hearts,
      elisMaxHearts: this.elisEva.maxHearts,
      elisRespawnSec: this.elisEva.isDowned
        ? Math.max(1, Math.ceil(this.elisEva.respawnTimerMs / 1000))
        : 0,
      elisPower: this.elisEva.getActivePowerHud(),
      bossHp: this.boss && !this.boss.isDefeated ? this.boss.hp : 0,
      bossMaxHp: this.boss && !this.boss.isDefeated ? this.boss.maxHp : 0,
    };
    this.game.events.emit('hud-update', payload);
  }

  private handleShutdown(): void {
    this.mirac?.cleanup();
    this.elisEva?.cleanup();
    this.princess?.cleanup();
    this.boss?.cleanup();
    for (const enemy of this.enemies) {
      enemy.cleanup();
    }
  }
}
