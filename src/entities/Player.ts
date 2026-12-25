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
  private boostTrailAccumMs = 0;
  private invulnTimerMs = 0;
  private bubbleTimerMs = 0;
  private readonly nameLabel: Phaser.GameObjects.Text;
  private readonly bubbleSprite: Phaser.GameObjects.Image;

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
    body.setSize(28, 52);
    body.setOffset(10, 10);
    body.setMaxVelocityY(PHYSICS_CONSTANTS.maxFallSpeed);
    body.setCollideWorldBounds(false);

    this.setDepth(10);
    this.play(`${config.id}_idle`);

    this.nameLabel = scene.add
      .text(x, y - 42, config.displayName, {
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

    // Hız halkası güçlendirmesi
    if (this.speedBoostTimerMs > 0) {
      this.speedBoostTimerMs = Math.max(0, this.speedBoostTimerMs - dtMs);
      this.boostTrailAccumMs += dtMs;
      if (this.boostTrailAccumMs >= 65) {
        this.boostTrailAccumMs = 0;
        this.spawnBoostSpark();
      }
      if (this.speedBoostTimerMs === 0) {
        this.clearTint();
      }
    }

    // Yatay hareket
    const effectiveSpeed =
      this.speedBoostTimerMs > 0
        ? this.config.moveSpeed * PHYSICS_CONSTANTS.speedBoostMultiplier
        : this.config.moveSpeed;
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir !== 0) {
      body.setAccelerationX(dir * this.config.acceleration * (this.speedBoostTimerMs > 0 ? 1.25 : 1));
      body.setDragX(0);
      body.setVelocityX(Phaser.Math.Clamp(body.velocity.x, -effectiveSpeed, effectiveSpeed));
      this.setFlipX(dir < 0);
    } else {
      body.setAccelerationX(0);
      body.setDragX(this.config.drag);
    }

    // Zıplama (coyote time + jump buffer) ve havada Yıldız Çift Zıplaması
    if (this.jumpBufferTimerMs > 0 && this.coyoteTimerMs > 0) {
      body.setVelocityY(this.config.jumpVelocity);
      this.jumpBufferTimerMs = 0;
      this.coyoteTimerMs = 0;
      audioSystem.playJump(this.config.id === 'elis_eva');
    } else if (input.jumpJustPressed && !onGround && this.coyoteTimerMs <= 0 && this.airJumpsRemaining > 0) {
      const mult =
        this.config.id === 'elis_eva'
          ? PHYSICS_CONSTANTS.doubleJumpElisMultiplier
          : PHYSICS_CONSTANTS.doubleJumpMiracMultiplier;
      body.setVelocityY(this.config.jumpVelocity * mult);
      this.airJumpsRemaining -= 1;
      this.jumpBufferTimerMs = 0;
      audioSystem.playDoubleJump(this.config.id === 'elis_eva');
      this.spawnAirJumpPuff();
    }

    // Değişken zıplama yüksekliği
    if (!input.jumpHeld && body.velocity.y < -150) {
      body.setVelocityY(body.velocity.y * PHYSICS_CONSTANTS.jumpCutMultiplier);
    }

    // Dünya yan sınırları
    if (this.x < 24) {
      this.x = 24;
      if (body.velocity.x < 0) body.setVelocityX(0);
    } else if (this.x > worldWidth - 24) {
      this.x = worldWidth - 24;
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

    this.nameLabel.setVisible(true);
    this.nameLabel.setPosition(this.x, this.y - 38);
  }

  public bounceAfterStomp(): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocityY(PHYSICS_CONSTANTS.stompBounceVelocity);
    this.airJumpsRemaining = 1;
  }

  public launchFromBouncePad(velocityY: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setVelocityY(velocityY);
    this.airJumpsRemaining = 1;
    this.coyoteTimerMs = 0;
    this.jumpBufferTimerMs = 0;
    this.spawnAirJumpPuff();
  }

  public activateSpeedBoost(durationMs: number): void {
    this.speedBoostTimerMs = Math.max(this.speedBoostTimerMs, durationMs);
    this.boostTrailAccumMs = 0;
    this.setTint(0xfef08a);
    audioSystem.playSpeedRing();
    this.spawnAirJumpPuff();
  }

  private spawnBoostSpark(): void {
    const spark = this.scene.add
      .image(this.x - (this.flipX ? -12 : 12), this.y + 8, 'particle_spark')
      .setDepth(9)
      .setScale(0.9);
    this.scene.tweens.add({
      targets: spark,
      alpha: 0,
      scale: 0.2,
      y: spark.y - 12,
      duration: 280,
      onComplete: () => spark.destroy(),
    });
  }

  private spawnAirJumpPuff(): void {
    const puff = this.scene.add.particles(this.x, this.y + 24, 'particle_spark', {
      speed: { min: 45, max: 130 },
      angle: { min: 20, max: 160 },
      scale: { start: 1.0, end: 0 },
      lifespan: 340,
      quantity: 8,
      emitting: false,
    });
    puff.setDepth(13);
    puff.explode(8);
    this.scene.time.delayedCall(400, () => puff.destroy());
  }

  public takeDamage(knockbackX: number, ignoreInvuln = false): boolean {
    if (this.isDowned || (this.isInvulnerable && !ignoreInvuln)) {
      return false;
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
    this.nameLabel.setPosition(x, y - 38);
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
  }
}
