import Phaser from 'phaser';
import type { EnemyDef } from '../levels/LevelTypes';
import { audioSystem } from '../systems/AudioSystem';

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  private readonly minX: number;
  private readonly maxX: number;
  private readonly patrolSpeed: number;
  private readonly variant: NonNullable<EnemyDef['variant']>;
  private readonly textureKey: string;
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

    scene.add.existing(this);
    scene.physics.add.existing(this);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(28, 28);
    body.setOffset(4, 7);
    body.setCollideWorldBounds(false);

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
    this.setFlipX(this.direction > 0);

    // Ruh ve bulut yaratıklarına hafif süzülme hissi
    if (this.variant === 'spirit' || this.variant === 'cloud') {
      this.bobTimer += dtMs * 0.008;
      this.setScale(1, 1 + Math.sin(this.bobTimer) * 0.07);
    }
  }

  public stomp(): void {
    if (this.isDefeated) return;
    this.isDefeated = true;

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
}
