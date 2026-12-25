import Phaser from 'phaser';
import type { EnemyDef } from '../levels/LevelTypes';
import { audioSystem } from '../systems/AudioSystem';

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  private readonly minX: number;
  private readonly maxX: number;
  private readonly patrolSpeed: number;
  private readonly flyBaseY: number;
  private readonly isFlying: boolean;
  private readonly flyAmplitude: number;
  private readonly variant: NonNullable<EnemyDef['variant']>;
  private readonly textureKey: string;
  private readonly shadowSprite: Phaser.GameObjects.Image | null;
  private direction: 1 | -1 = -1;
  private bobTimer = Math.random() * Math.PI * 2;
  public isDefeated = false;

  constructor(scene: Phaser.Scene, def: EnemyDef) {
    const variant = def.variant ?? 'bug';
    const textureKey = `enemy_${variant}`;
    super(scene, def.x, def.y, textureKey, 0);
    this.variant = variant;
    this.textureKey = textureKey;
    this.minX = def.minX;
    this.maxX = def.maxX;
    this.patrolSpeed = def.speed;
    this.flyBaseY = def.y;
    this.isFlying = Boolean(def.flying);
    this.flyAmplitude = def.amplitude ?? 42;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(34, 34);
    body.setOffset(7, 10);
    body.setCollideWorldBounds(false);
    if (this.isFlying) {
      body.setAllowGravity(false);
    }

    this.shadowSprite = this.isFlying
      ? null
      : scene.add.image(def.x, def.y + 22, 'ground_shadow').setDepth(6).setScale(0.75, 0.8);

    this.setDepth(8);
    this.play(`${this.textureKey}_walk`);
  }

  public updateEnemy(dtMs = 16): void {
    if (this.isDefeated) return;
    const body = this.body as Phaser.Physics.Arcade.Body;

    if (this.x <= this.minX || body.blocked.left) {
      this.direction = 1;
    } else if (this.x >= this.maxX || body.blocked.right) {
      this.direction = -1;
    }

    body.setVelocityX(this.direction * this.patrolSpeed);
    // Sprite'lar sağa dönük çizildiği için sola giderken flipX = true
    this.setFlipX(this.direction < 0);

    this.bobTimer += dtMs * 0.0055;
    if (this.isFlying) {
      this.y = this.flyBaseY + Math.sin(this.bobTimer) * this.flyAmplitude;
    } else if (this.variant === 'spirit' || this.variant === 'cloud') {
      this.setScale(1, 1 + Math.sin(this.bobTimer * 1.4) * 0.07);
    }

    if (this.shadowSprite) {
      this.shadowSprite.setPosition(this.x, this.y + 22);
    }
  }

  public stomp(): void {
    if (this.isDefeated) return;
    this.isDefeated = true;
    this.shadowSprite?.destroy();

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.enable = false;
    this.setScale(1, 1);
    this.play(`${this.textureKey}_squished`);
    audioSystem.playEnemyStomp();

    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scaleY: 0.4,
      duration: 340,
      ease: 'Quad.easeOut',
      onComplete: () => this.destroy(),
    });
  }

  public smashBlast(fromX: number): void {
    if (this.isDefeated) return;
    this.isDefeated = true;
    this.shadowSprite?.destroy();

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.enable = false;
    const dir = this.x >= fromX ? 1 : -1;
    audioSystem.playEnemyStomp();

    this.scene.tweens.add({
      targets: this,
      x: this.x + dir * 220,
      y: this.y - 160,
      angle: dir * 540,
      alpha: 0,
      duration: 520,
      ease: 'Quad.easeOut',
      onComplete: () => this.destroy(),
    });
  }

  public cleanup(): void {
    this.shadowSprite?.destroy();
  }
}
