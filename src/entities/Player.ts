import Phaser from 'phaser';
import type { CharacterConfig } from '../config/characterConfig';
import { PHYSICS_CONSTANTS } from '../config/gameConfig';
import { audioSystem } from '../systems/AudioSystem';

export interface PlayerInputState {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
}

export interface ActivePowerHud {
  label: string;
  color: string;
}

export class Player extends Phaser.Physics.Arcade.Sprite {
  public readonly config: CharacterConfig;
  public hearts: number;
  public readonly maxHearts: number;
  public isInvulnerable = false;
  public isDowned = false;
  public respawnTimerMs = 0;
  public lastSafeX: number;
  public lastSafeY: number;

  private coyoteTimerMs = 0;
  private jumpBufferTimerMs = 0;
  private airJumpsRemaining = 1;
  private speedBoostTimerMs = 0;
  private starPowerTimerMs = 0;
  private shieldTimerMs = 0;
  private boostTrailAccumMs = 0;
  private invulnTimerMs = 0;
  private bubbleTimerMs = 0;

  private facingDir: 1 | -1 = 1;
  private wasOnGround = false;
  private turnScaleX = 1;
  private squashX = 1;
  private squashY = 1;

  private readonly nameLabel: Phaser.GameObjects.Text;
  private readonly bubbleSprite: Phaser.GameObjects.Image;
  private readonly shadowSprite: Phaser.GameObjects.Image;
  private readonly starAuraSprite: Phaser.GameObjects.Image;
  private readonly shieldAuraSprite: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, x: number, y: number, config: CharacterConfig) {
    super(scene, x, y, config.sheetKey, 0);
    this.config = config;
    this.maxHearts = config.maxHearts;
    this.hearts = config.maxHearts;
    this.lastSafeX = x;
    this.lastSafeY = y;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(38, 72);
    body.setOffset(23, 28);
    body.setMaxVelocityY(PHYSICS_CONSTANTS.maxFallSpeed);
    body.setCollideWorldBounds(false);

    this.setDepth(10);
    this.play(`${config.id}_idle`);

    this.shadowSprite = scene.add.image(x, y + 49, 'ground_shadow').setDepth(7).setAlpha(0.75);

    this.starAuraSprite = scene.add
      .image(x, y, 'aura_star')
      .setDepth(9)
      .setVisible(false)
      .setAlpha(0.9);

    this.shieldAuraSprite = scene.add
      .image(x, y, 'aura_shield')
      .setDepth(11)
      .setVisible(false)
      .setAlpha(0.85);

    const labelOffset = config.id === 'elis_eva' ? 46 : 54;
    this.nameLabel = scene.add
      .text(x, y - labelOffset, config.displayName, {
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0f172a',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 1)
      .setDepth(15);

    this.bubbleSprite = scene.add
      .image(x, y, 'bubble_shield')
      .setDepth(12)
      .setVisible(false)
      .setAlpha(0.85);
  }

  public get hasStarPower(): boolean {
    return this.starPowerTimerMs > 0;
  }

  public get hasShield(): boolean {
    return this.shieldTimerMs > 0;
  }

  public getActivePowerHud(): ActivePowerHud | null {
    if (this.starPowerTimerMs > 0) {
      return {
        label: `⚡ YILDIZ ${Math.ceil(this.starPowerTimerMs / 1000)}s`,
        color: '#facc15',
      };
    }
    if (this.shieldTimerMs > 0) {
      return {
        label: `🛡️ KALKAN ${Math.ceil(this.shieldTimerMs / 1000)}s`,
        color: '#22d3ee',
      };
    }
    if (this.speedBoostTimerMs > 0) {
      return {
        label: `💨 HIZ ${Math.ceil(this.speedBoostTimerMs / 1000)}s`,
        color: '#7dd3fc',
      };
    }
    return null;
  }

  public isStandingOnSolid(): boolean {
    const body = this.body as Phaser.Physics.Arcade.Body | null;
    if (!body) return false;
    return body.blocked.down || body.touching.down;
  }

  public updatePlayer(dtMs: number, input: PlayerInputState, worldWidth: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;

    if (this.isDowned) {
      body.setVelocity(0, 0);
      this.nameLabel.setVisible(false);
      this.bubbleSprite.setVisible(false);
      this.shadowSprite.setVisible(false);
      this.starAuraSprite.setVisible(false);
      this.shieldAuraSprite.setVisible(false);
      return;
    }

    // Invulnerability zamanlayıcı
    if (this.isInvulnerable) {
      this.invulnTimerMs -= dtMs;
      this.setAlpha(Math.floor(this.invulnTimerMs / 90) % 2 === 0 ? 0.45 : 1);
      if (this.invulnTimerMs <= 0) {
        this.isInvulnerable = false;
        this.setAlpha(1);
      }
    }

    // Güçlendirme süreleri
    if (this.starPowerTimerMs > 0) {
      this.starPowerTimerMs = Math.max(0, this.starPowerTimerMs - dtMs);
    }
    if (this.shieldTimerMs > 0) {
      this.shieldTimerMs = Math.max(0, this.shieldTimerMs - dtMs);
    }
    if (this.speedBoostTimerMs > 0) {
      this.speedBoostTimerMs = Math.max(0, this.speedBoostTimerMs - dtMs);
    }

    const isBoosted = this.starPowerTimerMs > 0 || this.speedBoostTimerMs > 0;
    if (isBoosted) {
      this.boostTrailAccumMs += dtMs;
      if (this.boostTrailAccumMs >= 60) {
        this.boostTrailAccumMs = 0;
        this.spawnBoostSpark();
      }
    }

    if (this.starPowerTimerMs > 0) {
      const shimmer = Math.floor(this.starPowerTimerMs / 100) % 2 === 0 ? 0xfef08a : 0xf472b6;
      this.setTint(shimmer);
      this.starAuraSprite.setVisible(true);
      this.starAuraSprite.setPosition(this.x, this.y);
      this.starAuraSprite.rotation += dtMs * 0.005;
      const pulse = 1.0 + Math.sin(this.starPowerTimerMs * 0.015) * 0.12;
      this.starAuraSprite.setScale(pulse);
    } else {
      this.starAuraSprite.setVisible(false);
      if (this.speedBoostTimerMs > 0) {
        this.setTint(0xbae6fd);
      } else {
        this.clearTint();
      }
    }

    if (this.shieldTimerMs > 0) {
      this.shieldAuraSprite.setVisible(true);
      this.shieldAuraSprite.setPosition(this.x, this.y);
      const sPulse = 0.96 + Math.sin(this.shieldTimerMs * 0.01) * 0.06;
      this.shieldAuraSprite.setScale(sPulse);
    } else {
      this.shieldAuraSprite.setVisible(false);
    }

    // Baloncuk efekti
    if (this.bubbleTimerMs > 0) {
      this.bubbleTimerMs -= dtMs;
      this.bubbleSprite.setVisible(true);
      this.bubbleSprite.setPosition(this.x, this.y);
      const pulse = 1 + Math.sin(this.bubbleTimerMs * 0.025) * 0.08;
      this.bubbleSprite.setScale(pulse);
      if (this.bubbleTimerMs <= 0) {
        this.bubbleSprite.setVisible(false);
      }
    }

    const onGround = this.isStandingOnSolid();
    if (onGround && !this.wasOnGround) {
      // Yere inişte tatlı 2.5D squash
      this.squashX = 1.18;
      this.squashY = 0.84;
    }
    this.wasOnGround = onGround;

    if (onGround) {
      this.coyoteTimerMs = this.config.coyoteTimeMs;
      this.airJumpsRemaining = 1;
      this.lastSafeX = this.x;
      this.lastSafeY = this.y;
    } else {
      this.coyoteTimerMs = Math.max(0, this.coyoteTimerMs - dtMs);
    }

    if (input.jumpJustPressed) {
      this.jumpBufferTimerMs = this.config.jumpBufferMs;
    } else {
      this.jumpBufferTimerMs = Math.max(0, this.jumpBufferTimerMs - dtMs);
    }

    // Yatay hareket ve 3D yön değiştirme hissi
    let speedMult = 1;
    if (this.starPowerTimerMs > 0) {
      speedMult = PHYSICS_CONSTANTS.starPowerSpeedMultiplier;
    } else if (this.speedBoostTimerMs > 0) {
      speedMult = PHYSICS_CONSTANTS.speedBoostMultiplier;
    }
    const effectiveSpeed = this.config.moveSpeed * speedMult;

    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir !== 0) {
      const turnDir: 1 | -1 = dir > 0 ? 1 : -1;
      if (turnDir !== this.facingDir) {
        this.facingDir = turnDir;
        this.setFlipX(turnDir < 0);
        // 3D dönüş squashi (flipX sırasında hacimli dönüş hissi)
        this.turnScaleX = 0.28;
      }
      body.setAccelerationX(dir * this.config.acceleration * (isBoosted ? 1.28 : 1));
      body.setDragX(0);
      body.setVelocityX(Phaser.Math.Clamp(body.velocity.x, -effectiveSpeed, effectiveSpeed));
    } else {
      body.setAccelerationX(0);
      body.setDragX(this.config.drag);
    }

    const jumpBoost = this.starPowerTimerMs > 0 ? PHYSICS_CONSTANTS.starPowerJumpMultiplier : 1;

    // Zıplama + Yıldız Çift Zıplaması
    if (this.jumpBufferTimerMs > 0 && this.coyoteTimerMs > 0) {
      body.setVelocityY(this.config.jumpVelocity * jumpBoost);
      this.jumpBufferTimerMs = 0;
      this.coyoteTimerMs = 0;
      this.squashX = 0.84;
      this.squashY = 1.16;
      audioSystem.playJump(this.config.id === 'elis_eva');
    } else if (
      input.jumpJustPressed &&
      !onGround &&
      this.coyoteTimerMs <= 0 &&
      this.airJumpsRemaining > 0
    ) {
      const mult =
        this.config.id === 'elis_eva'
          ? PHYSICS_CONSTANTS.doubleJumpElisMultiplier
          : PHYSICS_CONSTANTS.doubleJumpMiracMultiplier;
      body.setVelocityY(this.config.jumpVelocity * mult * jumpBoost);
      this.airJumpsRemaining -= 1;
      this.jumpBufferTimerMs = 0;
      this.squashX = 0.82;
      this.squashY = 1.18;
      audioSystem.playDoubleJump(this.config.id === 'elis_eva');
      this.spawnAirJumpPuff();
    }

    // Değişken zıplama yüksekliği
    if (!input.jumpHeld && body.velocity.y < -150) {
      body.setVelocityY(body.velocity.y * PHYSICS_CONSTANTS.jumpCutMultiplier);
    }

    // Dünya yan sınırları
    if (this.x < 28) {
      this.x = 28;
      if (body.velocity.x < 0) body.setVelocityX(0);
    } else if (this.x > worldWidth - 28) {
      this.x = worldWidth - 28;
      if (body.velocity.x > 0) body.setVelocityX(0);
    }

    // Animasyon seçimi
    const targetAnim = !onGround
      ? `${this.config.id}_jump`
      : Math.abs(body.velocity.x) > 22
        ? `${this.config.id}_walk`
        : `${this.config.id}_idle`;
    if (this.anims.currentAnim?.key !== targetAnim) {
      this.play(targetAnim);
    }

    // 2.5D ölçek, yıldız gücü büyümesi ve koşu eğimi
    const baseSize = this.starPowerTimerMs > 0 ? 1.16 : 1.0;
    this.turnScaleX = Phaser.Math.Linear(this.turnScaleX, 1, 0.28);
    this.squashX = Phaser.Math.Linear(this.squashX, 1, 0.2);
    this.squashY = Phaser.Math.Linear(this.squashY, 1, 0.2);
    this.setScale(baseSize * this.turnScaleX * this.squashX, baseSize * this.squashY);

    const targetAngle = dir !== 0 ? dir * (isBoosted ? 8 : 5) : 0;
    this.setAngle(Phaser.Math.Linear(this.angle, targetAngle, 0.22));

    // Zemin temas gölgesi
    this.shadowSprite.setVisible(onGround || Math.abs(this.y - this.lastSafeY) < 120);
    this.shadowSprite.setPosition(this.x, onGround ? this.y + 49 : this.lastSafeY + 49);
    const heightGap = Math.max(0, this.lastSafeY - this.y);
    const shScale = Phaser.Math.Clamp(1 - heightGap / 200, 0.4, 1) * baseSize;
    this.shadowSprite.setScale(shScale, 1);

    const labelOffset = this.config.id === 'elis_eva' ? 46 : 54;
    this.nameLabel.setVisible(true);
    this.nameLabel.setPosition(this.x, this.y - labelOffset * baseSize);
  }

  public bounceAfterStomp(): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocityY(PHYSICS_CONSTANTS.stompBounceVelocity);
    this.airJumpsRemaining = 1;
    this.squashX = 0.85;
    this.squashY = 1.18;
  }

  public launchFromBouncePad(velocityY: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocityY(velocityY);
    this.airJumpsRemaining = 1;
    this.coyoteTimerMs = 0;
    this.jumpBufferTimerMs = 0;
    this.squashX = 0.78;
    this.squashY = 1.24;
    this.spawnAirJumpPuff();
  }

  public activateSpeedBoost(durationMs: number): void {
    this.speedBoostTimerMs = Math.max(this.speedBoostTimerMs, durationMs);
    this.boostTrailAccumMs = 0;
    audioSystem.playSpeedRing();
    this.spawnAirJumpPuff();
  }

  public activateStarPower(durationMs: number): void {
    this.starPowerTimerMs = Math.max(this.starPowerTimerMs, durationMs);
    this.boostTrailAccumMs = 0;
    this.squashX = 1.25;
    this.squashY = 1.25;
    audioSystem.playPowerUp();
    this.spawnAirJumpPuff();
  }

  public activateShield(durationMs: number): void {
    this.shieldTimerMs = Math.max(this.shieldTimerMs, durationMs);
    audioSystem.playPowerUp();
    this.spawnAirJumpPuff();
  }

  public healHeart(): boolean {
    if (this.hearts >= this.maxHearts) {
      audioSystem.playCoin();
      return false;
    }
    this.hearts += 1;
    audioSystem.playPowerUp();
    this.spawnAirJumpPuff();
    return true;
  }

  private spawnBoostSpark(): void {
    const spark = this.scene.add
      .image(this.x - this.facingDir * 16, this.y + 8, 'particle_spark')
      .setDepth(9)
      .setScale(this.starPowerTimerMs > 0 ? 1.15 : 0.85);
    this.scene.tweens.add({
      targets: spark,
      alpha: 0,
      scale: 0.2,
      y: spark.y - 16,
      duration: 300,
      onComplete: () => spark.destroy(),
    });
  }

  private spawnAirJumpPuff(): void {
    const puff = this.scene.add.particles(this.x, this.y + 26, 'particle_spark', {
      speed: { min: 55, max: 160 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.05, end: 0 },
      lifespan: 360,
      quantity: 10,
      emitting: false,
    });
    puff.setDepth(13);
    puff.explode(10);
    this.scene.time.delayedCall(420, () => puff.destroy());
  }

  public takeDamage(knockbackX: number, ignoreInvuln = false): boolean {
    if (this.isDowned || (this.isInvulnerable && !ignoreInvuln)) {
      return false;
    }

    // Yıldız gücü varken hasar alınmaz (boşluğa düşme hariç)
    if (this.starPowerTimerMs > 0 && !ignoreInvuln) {
      return false;
    }

    // Kristal Kalkan 1 darbeyi tamamen emer!
    if (this.shieldTimerMs > 0 && !ignoreInvuln) {
      this.shieldTimerMs = 0;
      this.shieldAuraSprite.setVisible(false);
      this.startInvulnerability(1100);
      const body = this.body as Phaser.Physics.Arcade.Body;
      body.setVelocity(knockbackX, -260);
      audioSystem.playShieldBreak();
      this.spawnAirJumpPuff();
      return true;
    }

    this.hearts = Math.max(0, this.hearts - 1);
    audioSystem.playHurt();

    if (this.hearts <= 0) {
      this.isDowned = true;
      this.respawnTimerMs = PHYSICS_CONSTANTS.respawnDelayMs;
      const body = this.body as Phaser.Physics.Arcade.Body;
      body.enable = false;
      this.setVisible(false);
      this.nameLabel.setVisible(false);
      this.bubbleSprite.setVisible(false);
      this.shadowSprite.setVisible(false);
      this.starAuraSprite.setVisible(false);
      this.shieldAuraSprite.setVisible(false);
      return true;
    }

    this.startInvulnerability(PHYSICS_CONSTANTS.invulnerabilityMs);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(knockbackX, -290);
    return true;
  }

  public tickRespawn(dtMs: number): boolean {
    if (!this.isDowned) return false;
    this.respawnTimerMs -= dtMs;
    return this.respawnTimerMs <= 0;
  }

  public respawnInBubbleAt(x: number, y: number, restoreHearts?: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    this.isDowned = false;
    this.respawnTimerMs = 0;
    if (typeof restoreHearts === 'number') {
      this.hearts = Math.min(this.maxHearts, restoreHearts);
    }

    body.enable = true;
    this.setPosition(x, y);
    body.setVelocity(0, -140);
    this.setVisible(true);
    this.nameLabel.setVisible(true);
    const labelOffset = this.config.id === 'elis_eva' ? 46 : 54;
    this.nameLabel.setPosition(x, y - labelOffset);
    this.bubbleTimerMs = 950;
    this.startInvulnerability(PHYSICS_CONSTANTS.respawnInvulnerabilityMs);
    audioSystem.playBubbleTeleport();
  }

  private startInvulnerability(durationMs: number): void {
    this.isInvulnerable = true;
    this.invulnTimerMs = durationMs;
  }

  public cleanup(): void {
    this.nameLabel.destroy();
    this.bubbleSprite.destroy();
    this.shadowSprite.destroy();
    this.starAuraSprite.destroy();
    this.shieldAuraSprite.destroy();
  }
}
