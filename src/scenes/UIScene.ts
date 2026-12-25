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
  private bossBarBg!: Phaser.GameObjects.Rectangle;
  private bossBarFill!: Phaser.GameObjects.Rectangle;
  private bossBarLabel!: Phaser.GameObjects.Text;

  constructor() {
    super('UIScene');
  }

  public create(): void {
    const cx = GAME_WIDTH / 2;
    this.miracHearts = [];
    this.elisHearts = [];

    this.add.rectangle(cx, 38, GAME_WIDTH - 24, 62, 0x0f172a, 0.78).setStrokeStyle(2, 0x334155);

    // Sol: Miraç
    this.add.text(32, 14, 'Miraç', {
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#60a5fa',
    });
    for (let i = 0; i < 3; i += 1) {
      this.miracHearts.push(this.add.image(44 + i * 32, 50, 'heart_full'));
    }
    this.miracStatus = this.add.text(142, 40, '', {
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#fde047',
    });

    // Orta: Bölüm ve Skor
    this.levelText = this.add
      .text(cx, 24, 'Bölüm 1/4 — Güneşli Vadi', {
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
      .text(GAME_WIDTH - 132, 14, 'Elis Eva', {
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#f472b6',
      })
      .setOrigin(1, 0);
    for (let i = 0; i < 3; i += 1) {
      this.elisHearts.push(this.add.image(GAME_WIDTH - 144 - i * 32, 50, 'heart_full'));
    }
    this.elisStatus = this.add
      .text(GAME_WIDTH - 242, 40, '', {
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

    // Boss Can Barı (4. bölümde Gölge Kralı varken görünür)
    this.bossBarLabel = this.add
      .text(cx, 84, '👑 Gölge Kralı', {
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#fca5a5',
        stroke: '#0f172a',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setVisible(false);

    this.bossBarBg = this.add
      .rectangle(cx, 106, 260, 14, 0x0f172a, 0.85)
      .setStrokeStyle(2, 0xfca5a5)
      .setVisible(false);

    this.bossBarFill = this.add
      .rectangle(cx - 126, 106, 252, 8, 0xef4444)
      .setOrigin(0, 0.5)
      .setVisible(false);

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

    if (data.miracRespawnSec > 0) {
      this.miracStatus.setColor('#fde047');
      this.miracStatus.setText(`Dönüyor: ${data.miracRespawnSec}s`);
    } else if (data.miracPower) {
      this.miracStatus.setColor(data.miracPower.color);
      this.miracStatus.setText(data.miracPower.label);
    } else {
      this.miracStatus.setText('');
    }

    if (data.elisRespawnSec > 0) {
      this.elisStatus.setColor('#fde047');
      this.elisStatus.setText(`Dönüyor: ${data.elisRespawnSec}s`);
    } else if (data.elisPower) {
      this.elisStatus.setColor(data.elisPower.color);
      this.elisStatus.setText(data.elisPower.label);
    } else {
      this.elisStatus.setText('');
    }

    const showBoss = data.bossMaxHp > 0 && data.bossHp > 0;
    this.bossBarLabel.setVisible(showBoss);
    this.bossBarBg.setVisible(showBoss);
    this.bossBarFill.setVisible(showBoss);
    if (showBoss) {
      this.bossBarFill.width = 252 * (data.bossHp / data.bossMaxHp);
    }
  }
}
