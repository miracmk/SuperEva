import Phaser from 'phaser';
import { GAME_WIDTH } from '../config/gameConfig';
import type { HudSnapshot } from './GameScene';

export class UIScene extends Phaser.Scene {
  private miracHearts: Phaser.GameObjects.Image[] = [];
  private elisHearts: Phaser.GameObjects.Image[] = [];
  private miracStatus!: Phaser.GameObjects.Text;
  private elisStatus!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private muteText!: Phaser.GameObjects.Text;

  constructor() {
    super('UIScene');
  }

  public create(): void {
    const cx = GAME_WIDTH / 2;
    this.miracHearts = [];
    this.elisHearts = [];

    // Üst yarı saydam HUD şeridi
    this.add.rectangle(cx, 38, GAME_WIDTH - 24, 62, 0x0f172a, 0.72).setStrokeStyle(2, 0x334155);

    // Sol: Miraç
    this.add.text(32, 16, 'Miraç', {
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#60a5fa',
    });
    for (let i = 0; i < 3; i += 1) {
      this.miracHearts.push(this.add.image(44 + i * 32, 50, 'heart_full'));
    }
    this.miracStatus = this.add.text(146, 40, '', {
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#fde047',
    });

    // Orta: Bölüm ve Skor
    this.levelText = this.add
      .text(cx, 24, 'Bölüm 1/4 — Yeşil Çayır', {
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#facc15',
      })
      .setOrigin(0.5);

    this.scoreText = this.add
      .text(cx, 50, 'Skor: 0', {
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5);

    // Sağ: Elis Eva + Ses
    this.add
      .text(GAME_WIDTH - 132, 16, 'Elis Eva', {
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#f472b6',
      })
      .setOrigin(1, 0);
    for (let i = 0; i < 3; i += 1) {
      this.elisHearts.push(this.add.image(GAME_WIDTH - 144 - i * 32, 50, 'heart_full'));
    }
    this.elisStatus = this.add
      .text(GAME_WIDTH - 246, 40, '', {
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#fde047',
      })
      .setOrigin(1, 0);

    this.muteText = this.add
      .text(GAME_WIDTH - 28, 38, '[M] 🔊', {
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#e2e8f0',
      })
      .setOrigin(1, 0.5);

    this.game.events.on('hud-update', this.onHudUpdate, this);
    this.events.once('shutdown', () => {
      this.game.events.off('hud-update', this.onHudUpdate, this);
    });
  }

  private onHudUpdate(data: HudSnapshot): void {
    this.levelText.setText(`Bölüm ${data.levelId}/${data.totalLevels} — ${data.levelName}`);
    this.scoreText.setText(`Skor: ${data.score}`);
    this.muteText.setText(data.muted ? '[M] 🔇' : '[M] 🔊');

    this.miracHearts.forEach((img, idx) => {
      img.setTexture(idx < data.miracHearts ? 'heart_full' : 'heart_empty');
    });
    this.elisHearts.forEach((img, idx) => {
      img.setTexture(idx < data.elisHearts ? 'heart_full' : 'heart_empty');
    });

    this.miracStatus.setText(data.miracRespawnSec > 0 ? `Dönüyor: ${data.miracRespawnSec}s` : '');
    this.elisStatus.setText(data.elisRespawnSec > 0 ? `Dönüyor: ${data.elisRespawnSec}s` : '');
  }
}
