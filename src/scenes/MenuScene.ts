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

    // Arka plan gradyan
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x0f172a, 0x1e1b4b, 0x1d4ed8, 0x0f172a, 1);
    bg.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Dekoratif yıldızlar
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

    // Alt yeşil çimen şeridi
    this.add.rectangle(cx, GAME_HEIGHT - 44, GAME_WIDTH, 88, 0x15803d);
    this.add.rectangle(cx, GAME_HEIGHT - 84, GAME_WIDTH, 14, 0x4ade80);

    // Logo
    this.add
      .text(cx, 118, 'SuperEva', {
        fontSize: '84px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#1e1b4b',
        strokeThickness: 12,
        shadow: { offsetX: 0, offsetY: 8, color: '#0f172a', blur: 0, fill: true },
      })
      .setOrigin(0.5);

    this.add
      .text(cx, 184, '4 Bölümü Geç, Şatodaki Feleksan’ı Kurtar!', {
        fontSize: '23px',
        fontStyle: 'bold',
        color: '#e0f2fe',
        stroke: '#0f172a',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    // Oyuncu kartları
    this.drawPlayerCard(
      cx - 260,
      340,
      CHARACTER_CONFIGS.mirac.sheetKey,
      'mirac_walk',
      'Miraç',
      '1. Oyuncu',
      '← / →  Hareket\n↑ / Space  Çift Zıplama',
      0x1d4ed8,
    );

    this.drawPlayerCard(
      cx + 260,
      340,
      CHARACTER_CONFIGS.elis_eva.sheetKey,
      'elis_eva_walk',
      'Elis Eva',
      '2. Oyuncu (Çocuk Dostu)',
      'A / D  Hareket\nW  Çift Yıldız Zıplama',
      0xbe185d,
    );

    // Orta Feleksan rozeti
    const princess = this.add.sprite(cx, 315, CHARACTER_CONFIGS.feleksan.sheetKey, 0).setScale(1.3);
    this.tweens.add({
      targets: princess,
      y: 306,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.add
      .text(cx, 376, 'Hedef: Feleksan', {
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#1e1b4b',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    // Başla butonu
    const btnBg = this.add
      .rectangle(cx, 505, 310, 74, 0xfacc15)
      .setStrokeStyle(5, 0x0f172a)
      .setInteractive({ useHandCursor: true });

    const btnText = this.add
      .text(cx, 505, 'OYUNA BAŞLA', {
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#0f172a',
      })
      .setOrigin(0.5);

    const startGame = (): void => {
      audioSystem.unlock();
      audioSystem.playCoin();
      this.scene.start('GameScene', { levelIndex: 0, score: 0 });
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
    btnBg.on('pointerdown', startGame);

    this.input.keyboard?.once('keydown-ENTER', startGame);
    this.input.keyboard?.once('keydown-SPACE', startGame);

    // Alt ipucu ve sürüm etiketi
    this.add
      .text(cx, 590, '[M] Ses Aç/Kapat   •   [R] Bölümü Yeniden Başlat   •   [ESC] Menü', {
        fontSize: '15px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH - 22, GAME_HEIGHT - 16, 'v2.0 • Yıldız Macerası', {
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
      .rectangle(x, y, 280, 188, 0x0f172a, 0.78)
      .setStrokeStyle(4, accentHex)
      .setOrigin(0.5);

    const sprite = this.add.sprite(x - 82, y - 6, sheetKey, 0).setScale(1.65);
    sprite.play(animKey);

    this.add
      .text(x + 36, y - 56, title, {
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    this.add
      .text(x + 36, y - 28, role, {
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fde047',
      })
      .setOrigin(0.5);

    this.add
      .text(x + 36, y + 26, controls, {
        fontSize: '15px',
        color: '#e2e8f0',
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5);
  }
}
