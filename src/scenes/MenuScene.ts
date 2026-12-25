import Phaser from 'phaser';
import { CHARACTER_CONFIGS } from '../config/characterConfig';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig';
import { audioSystem } from '../systems/AudioSystem';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  public create(): void {
    const cx = GAME_WIDTH / 2;

    const bg = this.add.graphics();
    bg.fillGradientStyle(0x0f172a, 0x1e1b4b, 0x1d4ed8, 0x0f172a, 1);
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    for (let i = 0; i < 42; i += 1) {
      const sx = Phaser.Math.Between(30, GAME_WIDTH - 30);
      const sy = Phaser.Math.Between(24, GAME_HEIGHT - 160);
      const dot = this.add.circle(sx, sy, Phaser.Math.FloatBetween(1.2, 3), 0xfef08a, 0.7);
      this.tweens.add({
        targets: dot,
        alpha: { from: 0.2, to: 0.95 },
        duration: Phaser.Math.Between(900, 2200),
        yoyo: true,
        repeat: -1,
      });
    }

    this.add.rectangle(cx, GAME_HEIGHT - 44, GAME_WIDTH, 88, 0x15803d);
    this.add.rectangle(cx, GAME_HEIGHT - 84, GAME_WIDTH, 14, 0x4ade80);

    this.add
      .text(cx, 110, 'SuperEva', {
        fontSize: '84px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#1e1b4b',
        strokeThickness: 12,
        shadow: { offsetX: 0, offsetY: 8, color: '#0f172a', blur: 0, fill: true },
      })
      .setOrigin(0.5);

    this.add
      .text(cx, 174, '4 Uzun Bölümü Geç, Gölge Kralı’nı Yen ve Feleksan’ı Kurtar!', {
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#e0f2fe',
        stroke: '#0f172a',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    // Oyuncu kartları
    this.drawPlayerCard(
      cx - 315,
      325,
      CHARACTER_CONFIGS.mirac.sheetKey,
      'mirac_walk',
      'Miraç',
      '1. Oyuncu',
      '← / → Yönlü Hareket\n↑ / Space Çift Zıplama',
      0x1d4ed8,
    );

    this.drawPlayerCard(
      cx + 315,
      325,
      CHARACTER_CONFIGS.elis_eva.sheetKey,
      'elis_eva_walk',
      'Elis Eva',
      '2. Oyuncu (Çocuk Dostu)',
      'A / D Yönlü Hareket\nW Çift Yıldız Zıplama',
      0xbe185d,
    );

    const princess = this.add.sprite(cx, 304, CHARACTER_CONFIGS.feleksan.sheetKey, 0).setScale(0.95);
    this.tweens.add({
      targets: princess,
      y: 297,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.add
      .text(cx, 372, 'Hedef: Feleksan', {
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#1e1b4b',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    // Ana Başla Butonu
    const btnBg = this.add
      .rectangle(cx, 482, 310, 68, 0xfacc15)
      .setStrokeStyle(5, 0x0f172a)
      .setInteractive({ useHandCursor: true });

    const btnText = this.add
      .text(cx, 482, 'OYUNA BAŞLA', {
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#0f172a',
      })
      .setOrigin(0.5);

    const startLevel = (idx: number): void => {
      audioSystem.unlock();
      audioSystem.playCoin();
      this.scene.start('GameScene', { levelIndex: idx, score: 0 });
    };

    btnBg.on('pointerover', () => {
      btnBg.setFillStyle(0xfef08a);
      btnBg.setScale(1.04);
      btnText.setScale(1.04);
    });
    btnBg.on('pointerout', () => {
      btnBg.setFillStyle(0xfacc15);
      btnBg.setScale(1);
      btnText.setScale(1);
    });
    btnBg.on('pointerdown', () => startLevel(0));

    // Hızlı Bölüm Seçimi
    const levelLabels = ['1: Vadi', '2: Mağara', '3: Bulut', '4: Şato (Boss)'];
    levelLabels.forEach((label, idx) => {
      const lx = cx - 225 + idx * 150;
      const ly = 548;
      const pill = this.add
        .rectangle(lx, ly, 134, 34, 0x1e293b, 0.9)
        .setStrokeStyle(2, idx === 3 ? 0xf87171 : 0x38bdf8)
        .setInteractive({ useHandCursor: true });
      const pillText = this.add
        .text(lx, ly, label, {
          fontSize: '14px',
          fontStyle: 'bold',
          color: idx === 3 ? '#fca5a5' : '#e0f2fe',
        })
        .setOrigin(0.5);
      pill.on('pointerover', () => {
        pill.setFillStyle(0x334155);
        pill.setScale(1.05);
        pillText.setScale(1.05);
      });
      pill.on('pointerout', () => {
        pill.setFillStyle(0x1e293b);
        pill.setScale(1);
        pillText.setScale(1);
      });
      pill.on('pointerdown', () => startLevel(idx));
    });

    this.input.keyboard?.once('keydown-ENTER', () => startLevel(0));
    this.input.keyboard?.once('keydown-SPACE', () => startLevel(0));

    this.add
      .text(cx, 600, '[M] Ses   •   [R] Yeniden   •   [ESC] Menü   •   ⚡ Yıldız Gücü & 🛡️ Kalkan', {
        fontSize: '15px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH - 22, GAME_HEIGHT - 16, 'v2.1 • 2.5D Yıldız Macerası', {
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#0f172a',
        strokeThickness: 3,
      })
      .setOrigin(1, 1);
  }

  private drawPlayerCard(
    x: number,
    y: number,
    sheetKey: string,
    animKey: string,
    title: string,
    role: string,
    controls: string,
    accentHex: number,
  ): void {
    this.add
      .rectangle(x, y, 360, 188, 0x0f172a, 0.82)
      .setStrokeStyle(4, accentHex)
      .setOrigin(0.5);

    const sprite = this.add.sprite(x - 118, y - 2, sheetKey, 0).setScale(1.12);
    sprite.play(animKey);

    this.add
      .text(x + 42, y - 50, title, {
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    this.add
      .text(x + 42, y - 22, role, {
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fde047',
      })
      .setOrigin(0.5);

    this.add
      .text(x + 42, y + 30, controls, {
        fontSize: '14px',
        color: '#e2e8f0',
        align: 'center',
        lineSpacing: 9,
      })
      .setOrigin(0.5);
  }
}
