import Phaser from 'phaser';
import type { EnemyDef } from '../levels/LevelTypes';
import { audioSystem } from '../systems/AudioSystem';

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  private readonly minX: number;
  private readonly maxX: number;
  private readonly patrolSpeed: number;
  private direction: 1 | -1 = -1;
  public isDefeated = false;

  constructor(scene: Phaser.Scene, def: EnemyDef) {
    super(scene, def.x, def.y, 'enemy_sheet', 0);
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
    this.play('enemy_walk');

    if (def.variant === 'knight') {
      this.setTint(0xc4b5fd);
    } else if (def.variant === 'bat') {
      this.setTint(0x94a3b8);
    }
  }

  public updateEnemy(): void {
    if (this.isDefeated) return;
    const body = this.body as Phaser.Physics.Arcade.Body;

    if (this.x <= this.minX || body.blocked.left) {
      this.direction = 1;
    } else if (this.x >= this.maxX || body.blocked.right) {
      this.direction = -1;
    }

    body.setVelocityX(this.direction * this.patrolSpeed);
    this.setFlipX(this.direction > 0);
  }

  public stomp(): void {
    if (this.isDefeated) return;
    this.isDefeated = true;

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.enable = false;
    this.play('enemy_squished');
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
