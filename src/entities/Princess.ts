import Phaser from 'phaser';
import { CHARACTER_CONFIGS } from '../config/characterConfig';

/**
 * 4. bölümün sonunda şatodaki kafeste bekleyen Feleksan karakteri.
 */
export class Princess {
  public readonly sprite: Phaser.Physics.Arcade.Sprite;
  private readonly cage: Phaser.GameObjects.Image;
  private readonly nameLabel: Phaser.GameObjects.Text;
  private readonly helpText: Phaser.GameObjects.Text;
  private rescued = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    const cfg = CHARACTER_CONFIGS.feleksan;

    this.sprite = scene.physics.add.sprite(x, y, cfg.sheetKey, 0);
    this.sprite.setDepth(9);
    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setImmovable(true);
    body.setSize(48, 64);
    this.sprite.play(`${cfg.id}_idle`);

    scene.tweens.add({
      targets: this.sprite,
      y: y - 5,
      duration: 850,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.cage = scene.add.image(x, y - 4, 'cage_bars').setDepth(11);

    this.nameLabel = scene.add
      .text(x, y - 58, cfg.displayName, {
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#1e1b4b',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 1)
      .setDepth(15);

    this.helpText = scene.add
      .text(x, y - 80, 'Kurtar Beni!', {
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fbcfe8',
        stroke: '#1e1b4b',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
      .setDepth(15);

    scene.tweens.add({
      targets: this.helpText,
      y: y - 86,
      duration: 600,
      yoyo: true,
      repeat: -1,
    });
  }

  public get isRescued(): boolean {
    return this.rescued;
  }

  public rescue(scene: Phaser.Scene): void {
    if (this.rescued) return;
    this.rescued = true;

    this.helpText.setText('Teşekkürler!');
    this.helpText.setColor('#fef08a');

    // Kafes kırılma efekti
    const burst = scene.add.particles(this.cage.x, this.cage.y, 'particle_spark', {
      speed: { min: 90, max: 260 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.3, end: 0 },
      lifespan: 700,
      quantity: 28,
      emitting: false,
    });
    burst.setDepth(16);
    burst.explode(28);
    scene.time.delayedCall(900, () => burst.destroy());

    scene.tweens.add({
      targets: this.cage,
      alpha: 0,
      scaleX: 1.25,
      scaleY: 1.25,
      duration: 420,
      onComplete: () => this.cage.destroy(),
    });

    this.sprite.play(`${CHARACTER_CONFIGS.feleksan.id}_jump`);
    scene.tweens.add({
      targets: this.sprite,
      y: this.sprite.y - 26,
      duration: 280,
      yoyo: true,
      repeat: 3,
      ease: 'Quad.easeOut',
    });
  }

  public cleanup(): void {
    this.nameLabel.destroy();
    this.helpText.destroy();
  }
}
