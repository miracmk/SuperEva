import Phaser from 'phaser';
import { PHYSICS_CONSTANTS } from '../config/gameConfig';
import type { BossDef } from '../levels/LevelTypes';
import { audioSystem } from '../systems/AudioSystem';

/**
 * 4. Bölüm Final Mini-Boss: Gölge Kralı (3 HP).
 * Feleksan'ın kafesini korur; kafasına 3 kez zıplayınca veya Yıldız Gücü ile vurulunca yenilir.
 */
export class Boss extends Phaser.Physics.Arcade.Sprite {
  public readonly maxHp: number = PHYSICS_CONSTANTS.bossMaxHp;
  public hp: number = PHYSICS_CONSTANTS.bossMaxHp;
  public isDefeated = false;

  private readonly minX: number;
  private readonly maxX: number;
  private direction: 1 | -1 = -1;
  private hurtCooldownMs = 0;
  private jumpTimerMs = 2000;
  private readonly nameLabel: Phaser.GameObjects.Text;
  private readonly shadowSprite: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, def: BossDef) {
    super(scene, def.x, def.y, 'boss_shadow_king', 0);
    this.minX = def.minX;
    this.maxX = def.maxX;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(58, 74);
    body.setOffset(19, 16);
    body.setCollideWorldBounds(false);

    this.setDepth(9);
    this.play('boss_walk');

    this.shadowSprite = scene.add
      .image(def.x, def.y + 44, 'ground_shadow')
      .setDepth(7)
      .setScale(1.65, 1.2);

    this.nameLabel = scene.add
      .text(def.x, def.y - 58, '👑 Gölge Kralı', {
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#fca5a5',
        stroke: '#0f172a',
        strokeThickness: 5,
      })
      .setOrigin(0.5, 1)
      .setDepth(16);
  }

  public updateBoss(dtMs: number): void {
    if (this.isDefeated) return;
    const body = this.body as Phaser.Physics.Arcade.Body;

    if (this.hurtCooldownMs > 0) {
      this.hurtCooldownMs -= dtMs;
      this.setAlpha(Math.floor(this.hurtCooldownMs / 90) % 2 === 0 ? 0.55 : 1);
      if (this.hurtCooldownMs <= 0) {
        this.setAlpha(1);
        this.play('boss_walk');
      }
    }

    if (this.x <= this.minX || body.blocked.left) {
      this.direction = 1;
    } else if (this.x >= this.maxX || body.blocked.right) {
      this.direction = -1;
    }

    const speed = this.hp === 1 ? 165 : this.hp === 2 ? 130 : 105;
    body.setVelocityX(this.direction * speed);
    this.setFlipX(this.direction < 0);

    // Periyodik tehditkâr sıçrama
    this.jumpTimerMs -= dtMs;
    if (this.jumpTimerMs <= 0 && (body.blocked.down || body.touching.down)) {
      body.setVelocityY(this.hp === 1 ? -460 : -390);
      this.jumpTimerMs = this.hp === 1 ? 1700 : 2400;
    }

    this.shadowSprite.setPosition(this.x, this.y + 44);
    this.nameLabel.setPosition(this.x, this.y - 58);
  }

  public takeHit(): boolean {
    if (this.isDefeated || this.hurtCooldownMs > 0) {
      return false;
    }
    this.hp = Math.max(0, this.hp - 1);
    this.hurtCooldownMs = 1050;
    this.play('boss_hurt');

    if (this.hp <= 0) {
      this.isDefeated = true;
      audioSystem.playBossDefeat();
      const body = this.body as Phaser.Physics.Arcade.Body;
      body.enable = false;
      this.nameLabel.destroy();
      this.shadowSprite.destroy();

      const burst = this.scene.add.particles(this.x, this.y, 'particle_spark', {
        speed: { min: 110, max: 320 },
        angle: { min: 0, max: 360 },
        scale: { start: 1.5, end: 0 },
        lifespan: 820,
        quantity: 36,
        emitting: false,
      });
      burst.setDepth(18);
      burst.explode(36);
      this.scene.time.delayedCall(950, () => burst.destroy());

      this.scene.tweens.add({
        targets: this,
        scale: 1.6,
        alpha: 0,
        duration: 480,
        onComplete: () => this.destroy(),
      });
      return true;
    }

    audioSystem.playBossHit();
    return false;
  }

  public cleanup(): void {
    this.nameLabel.destroy();
    this.shadowSprite.destroy();
  }
}
