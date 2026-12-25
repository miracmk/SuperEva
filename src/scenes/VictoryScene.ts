import Phaser from 'phaser';
import { CHARACTER_CONFIGS } from '../config/characterConfig';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig';
import { audioSystem } from '../systems/AudioSystem';

export interface VictorySceneData {
  score?: number;
}

export class VictoryScene extends Phaser.Scene {
  private finalScore = 0;

  constructor() {
    super('VictoryScene');
  }

  public init(data: VictorySceneData): void {
    this.finalScore = data.score ?? 0;
  }

  public create(): void {
    const cx = GAME_WIDTH / 2;

    const bg = this.add.graphics();
    bg.fillGradientStyle(0x1e1b4b, 0x312e81, 0x701a75, 0x0f172a, 1);
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Konfeti yağmuru
    const colors = [0xfacc15, 0xec4899, 0x38bdf8, 0x4ade80, 0xf97316, 0xc084fc];
    this.add.particles(0, -10, 'particle_confetti', {
      x: { min: 0, max: GAME_WIDTH },
      speedY: { min: 90, max: 210 },
      speedX: { min: -45, max: 45 },
      rotate: { min: 0, max: 360 },
      scale: { start: 1.25, end: 0.7 },
      lifespan: 4800,
      frequency: 55,
      tint: colors,
    });

    // Sahne podyumu
    this.add.rectangle(cx, 505, 580, 26, 0xfacc15).setStrokeStyle(4, 0x0f172a);

    // Kutlayan üçlü: Miraç, Feleksan, Elis Eva
    const cast = [
      { x: cx - 155, cfg: CHARACTER_CONFIGS.mirac, anim: 'mirac_jump', delay: 0 },
      { x: cx, cfg: CHARACTER_CONFIGS.feleksan, anim: 'feleksan_jump', delay: 140 },
      { x: cx + 155, cfg: CHARACTER_CONFIGS.elis_eva, anim: 'elis_eva_jump', delay: 280 },
    ];

    for (const member of cast) {
      const sprite = this.add.sprite(member.x, 424, member.cfg.sheetKey, 0).setScale(1.32);
      sprite.play(member.anim);
      this.tweens.add({
        targets: sprite,
        y: 386,
        duration: 420,
        delay: member.delay,
        yoyo: true,
        repeat: -1,
        ease: 'Quad.easeOut',
      });
      this.add
        .text(member.x, 326, member.cfg.displayName, {
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#fde047',
          stroke: '#0f172a',
          strokeThickness: 4,
        })
        .setOrigin(0.5);
    }

    // Zafer başlıkları
    this.add
      .text(cx, 118, 'Feleksan’ı Kurtardınız!', {
        fontSize: '60px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#0f172a',
        strokeThickness: 10,
      })
      .setOrigin(0.5);

    this.add
      .text(cx, 186, 'Tebrikler Miraç ve Elis Eva!', {
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#fbcfe8',
        stroke: '#0f172a',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    this.add
      .text(cx, 248, `Toplam Skor: ${this.finalScore}`, {
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: '#0f172a',
        padding: { x: 22, y: 10 },
      })
      .setOrigin(0.5);

    // Butonlar
    this.createButton(cx - 145, 595, 'TEKRAR OYNA', 0x22c55e, 0x4ade80, () => {
      audioSystem.playCoin();
      this.scene.start('GameScene', { levelIndex: 0, score: 0 });
    });

    this.createButton(cx + 145, 595, 'ANA MENÜ', 0x3b82f6, 0x60a5fa, () => {
      this.scene.start('MenuScene');
    });
  }

  private createButton(
    x: number,
    y: number,
    label: string,
    color: number,
    hoverColor: number,
    onClick: () => void,
  ): void {
    const bg = this.add
      .rectangle(x, y, 240, 62, color)
      .setStrokeStyle(4, 0x0f172a)
      .setInteractive({ useHandCursor: true });
    const txt = this.add
      .text(x, y, label, {
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#0f172a',
      })
      .setOrigin(0.5);

    bg.on('pointerover', () => {
      bg.setFillStyle(hoverColor);
      bg.setScale(1.05);
      txt.setScale(1.05);
    });
    bg.on('pointerout', () => {
      bg.setFillStyle(color);
      bg.setScale(1);
      txt.setScale(1);
    });
    bg.on('pointerdown', onClick);
  }
}
