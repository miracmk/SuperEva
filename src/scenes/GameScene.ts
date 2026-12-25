import Phaser from 'phaser';
import { CHARACTER_CONFIGS } from '../config/characterConfig';
import { GAME_HEIGHT, GAME_WIDTH, PHYSICS_CONSTANTS, SCORE_VALUES } from '../config/gameConfig';
import { Enemy } from '../entities/Enemy';
import { Player, type PlayerInputState } from '../entities/Player';
import { Princess } from '../entities/Princess';
import { LEVELS } from '../levels';
import type { LevelData, MovingPlatformDef } from '../levels/LevelTypes';
import { audioSystem } from '../systems/AudioSystem';
import { CoopCameraSystem } from '../systems/CoopCameraSystem';

export interface GameSceneInitData {
  levelIndex?: number;
  score?: number;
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
  elisHearts: number;
  elisMaxHearts: number;
  elisRespawnSec: number;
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

export class GameScene extends Phaser.Scene {
  private levelIndex = 0;
  private levelData!: LevelData;
  private score = 0;
  private levelCleared = false;
  private elapsedSec = 0;

  private mirac!: Player;
  private elisEva!: Player;
  private coopCamera!: CoopCameraSystem;
  private princess: Princess | null = null;
  private goalFlag: Phaser.Physics.Arcade.Sprite | null = null;

  private solidPlatforms!: Phaser.Physics.Arcade.StaticGroup;
  private breakableBricks!: Phaser.Physics.Arcade.StaticGroup;
  private movingPlatforms: MovingPlatformRuntime[] = [];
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
    this.levelData = LEVELS[this.levelIndex];
    this.levelCleared = false;
    this.elapsedSec = 0;
    this.movingPlatforms = [];
    this.enemies = [];
    this.princess = null;
    this.goalFlag = null;
    this.lastHudEmitMs = 0;
  }

  public create(): void {
    this.physics.world.setBounds(0, 0, this.levelData.worldWidth, this.levelData.worldHeight + 240);

    this.drawBackground();
    this.buildPlatforms();
    this.buildBreakableBricks();
    this.buildMovingPlatforms();
    this.buildCoins();
    this.buildEnemies();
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

    // Bölüm başlık duyurusu
    this.showBanner(`Bölüm ${this.levelData.id}: ${this.levelData.name}`, this.levelData.subtitle, 1900);

    this.events.once('shutdown', this.handleShutdown, this);
  }

  private drawBackground(): void {
    const theme = this.levelData.theme;
    const topColor = Phaser.Display.Color.HexStringToColor(theme.skyTop).color;
    const bottomColor = Phaser.Display.Color.HexStringToColor(theme.skyBottom).color;
    const hillColor = Phaser.Display.Color.HexStringToColor(theme.hillColor).color;

    const sky = this.add.graphics().setScrollFactor(0).setDepth(-10);
    sky.fillGradientStyle(topColor, topColor, bottomColor, bottomColor, 1);
    sky.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Paralaks arka tepeler / sütunlar / bulutlar
    const deco = this.add.graphics().setScrollFactor(0.25).setDepth(-5);
    deco.fillStyle(hillColor, theme.id === 'sky' ? 0.8 : 0.45);

    if (theme.id === 'meadow') {
      for (let x = -80; x < this.levelData.worldWidth * 0.5; x += 260) {
        deco.fillCircle(x, GAME_HEIGHT - 80, 140);
      }
      deco.fillStyle(0xffffff, 0.72);
      for (let x = 120; x < this.levelData.worldWidth * 0.5; x += 310) {
        const y = 110 + (x % 90);
        deco.fillCircle(x, y, 28);
        deco.fillCircle(x + 26, y - 10, 34);
        deco.fillCircle(x + 56, y, 26);
      }
    } else if (theme.id === 'cave') {
      for (let x = 60; x < this.levelData.worldWidth * 0.5; x += 180) {
        deco.fillTriangle(x - 24, 0, x + 24, 0, x, 90 + (x % 50));
        deco.fillRect(x - 14, 240, 28, GAME_HEIGHT);
      }
    } else if (theme.id === 'sky') {
      for (let x = 40; x < this.levelData.worldWidth * 0.5; x += 220) {
        const y = 130 + ((x * 7) % 280);
        deco.fillCircle(x, y, 36);
        deco.fillCircle(x + 34, y - 12, 42);
        deco.fillCircle(x + 68, y, 32);
      }
    } else {
      // Şato sütunları ve alt lav parıltısı
      for (let x = 40; x < this.levelData.worldWidth * 0.5; x += 200) {
        deco.fillRect(x, 120, 48, GAME_HEIGHT - 120);
        deco.fillRect(x - 8, 120, 64, 22);
      }
      const lava = this.add.graphics().setScrollFactor(0).setDepth(-4);
      lava.fillGradientStyle(0xef4444, 0xef4444, 0x991b1b, 0x991b1b, 0.45);
      lava.fillRect(0, GAME_HEIGHT - 48, GAME_WIDTH, 48);
    }
  }

  private buildPlatforms(): void {
    this.solidPlatforms = this.physics.add.staticGroup();
    const tileKey = `tile_${this.levelData.theme.id}`;

    for (const p of this.levelData.platforms) {
      const visual = this.add.tileSprite(p.x, p.y, p.width, p.height, tileKey).setOrigin(0, 0).setDepth(2);
      const border = this.add
        .rectangle(p.x, p.y, p.width, p.height)
        .setOrigin(0, 0)
        .setStrokeStyle(2, 0x0f172a, 0.35)
        .setDepth(2);
      border.setFillStyle(0x000000, 0);

      this.physics.add.existing(visual, true);
      const body = visual.body as Phaser.Physics.Arcade.StaticBody;
      body.setSize(p.width, p.height);
      body.updateFromGameObject();
      this.solidPlatforms.add(visual);
    }
  }

  private buildBreakableBricks(): void {
    this.breakableBricks = this.physics.add.staticGroup();
    for (const b of this.levelData.breakableBricks) {
      const key = b.hasStar ? 'brick_question' : 'brick_breakable';
      const brick = this.breakableBricks.create(b.x + 20, b.y + 20, key) as Phaser.Physics.Arcade.Sprite;
      brick.setDepth(3);
      brick.setData('hasStar', Boolean(b.hasStar));
      brick.refreshBody();
    }
  }

  private buildMovingPlatforms(): void {
    for (const mp of this.levelData.movingPlatforms) {
      const sprite = this.physics.add
        .image(mp.x, mp.y, 'moving_platform')
        .setDepth(4)
        .setDisplaySize(mp.width, 24);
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

  private buildCoins(): void {
    this.coins = this.physics.add.group({ allowGravity: false, immovable: true });
    for (const c of this.levelData.coins) {
      const coin = this.coins.create(c.x, c.y, 'star_coin') as Phaser.Physics.Arcade.Sprite;
      coin.setDepth(5);
      coin.setData('value', c.value ?? SCORE_VALUES.coin);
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

  private buildGoal(): void {
    const goal = this.levelData.goal;
    if (goal.type === 'flag') {
      const flag = this.physics.add.sprite(goal.x, goal.y, 'flag_pole').setOrigin(0.5, 1).setDepth(6);
      const body = flag.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      body.setSize(38, 146);
      body.setOffset(9, 4);
      this.goalFlag = flag;
    } else {
      this.princess = new Princess(this, goal.x, goal.y);
    }
  }

  private buildPlayers(): void {
    this.mirac = new Player(
      this,
      this.levelData.spawns.mirac.x,
      this.levelData.spawns.mirac.y,
      CHARACTER_CONFIGS.mirac,
    );
    this.elisEva = new Player(
      this,
      this.levelData.spawns.elis_eva.x,
      this.levelData.spawns.elis_eva.y,
      CHARACTER_CONFIGS.elis_eva,
    );
  }

  private setupCollisions(): void {
    const players = [this.mirac, this.elisEva];
    const movingSprites = this.movingPlatforms.map((mp) => mp.sprite);

    for (const player of players) {
      this.physics.add.collider(player, this.solidPlatforms);
      this.physics.add.collider(player, movingSprites);
      this.physics.add.collider(player, this.breakableBricks, (_pObj, bObj) => {
        const p = _pObj as Player;
        const brick = bObj as Phaser.Physics.Arcade.Sprite;
        this.handleBrickBump(p, brick);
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

      for (const enemy of this.enemies) {
        this.physics.add.collider(player, enemy, (_pObj, eObj) => {
          this.handleEnemyCollision(_pObj as Player, eObj as Enemy);
        });
      }

      if (this.goalFlag) {
        this.physics.add.overlap(player, this.goalFlag, () => {
          this.handleFlagReached();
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
      const star = this.coins.create(bx, by - 36, 'star_coin') as Phaser.Physics.Arcade.Sprite;
      star.setScale(1.25).setDepth(7);
      star.setData('value', SCORE_VALUES.bonusStar);
      this.tweens.add({
        targets: star,
        y: by - 66,
        duration: 380,
        ease: 'Quad.easeOut',
      });
    } else {
      pBody.setVelocityY(Math.max(pBody.velocity.y, -PHYSICS_CONSTANTS.brickBumpVelocity * 0.3));
    }

    this.emitHud(true);
  }

  private handleEnemyCollision(player: Player, enemy: Enemy): void {
    if (enemy.isDefeated || player.isDowned || this.levelCleared) return;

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

  private handleFlagReached(): void {
    if (this.levelCleared) return;
    this.levelCleared = true;
    this.score += SCORE_VALUES.levelClearBonus;
    audioSystem.playLevelClear();
    this.emitHud(true);
    this.spawnSparkles(this.goalFlag?.x ?? this.mirac.x, (this.goalFlag?.y ?? this.mirac.y) - 90, 22);
    this.showBanner('Bölüm Tamamlandı!', `+${SCORE_VALUES.levelClearBonus} Bonus Puan`, 1500);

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

  private spawnSparkles(x: number, y: number, count: number): void {
    const emitter = this.add.particles(x, y, 'particle_spark', {
      speed: { min: 60, max: 180 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.1, end: 0 },
      lifespan: 420,
      quantity: count,
      emitting: false,
    });
    emitter.setDepth(15);
    emitter.explode(count);
    this.time.delayedCall(500, () => emitter.destroy());
  }

  private showBanner(title: string, subtitle: string, durationMs: number): void {
    const container = this.add.container(GAME_WIDTH / 2, 195).setScrollFactor(0).setDepth(30);
    const bg = this.add.rectangle(0, 0, 560, 108, 0x0f172a, 0.85).setStrokeStyle(4, 0xfacc15);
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

    if (Phaser.Input.Keyboard.JustDown(this.keyM)) {
      audioSystem.toggleMute();
      this.emitHud(true);
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyR)) {
      this.scene.restart({ levelIndex: this.levelIndex, score: this.score });
      return;
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyEsc)) {
      this.scene.stop('UIScene');
      this.scene.start('MenuScene');
      return;
    }

    // Hareketli platformları güncelle ve üstündeki oyuncuları taşı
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
        enemy.updateEnemy();
      }
    }

    const camResult = this.coopCamera.update(dtMs, this.mirac, this.elisEva);
    if (camResult.bothDowned && !this.levelCleared) {
      this.scene.restart({ levelIndex: this.levelIndex, score: Math.max(0, this.score - 200) });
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
      miracRespawnSec: this.mirac.isDowned ? Math.max(1, Math.ceil(this.mirac.respawnTimerMs / 1000)) : 0,
      elisHearts: this.elisEva.hearts,
      elisMaxHearts: this.elisEva.maxHearts,
      elisRespawnSec: this.elisEva.isDowned
        ? Math.max(1, Math.ceil(this.elisEva.respawnTimerMs / 1000))
        : 0,
    };
    this.game.events.emit('hud-update', payload);
  }

  private handleShutdown(): void {
    this.mirac?.cleanup();
    this.elisEva?.cleanup();
    this.princess?.cleanup();
  }
}
