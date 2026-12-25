import Phaser from 'phaser';
import { CHARACTER_LIST } from '../config/characterConfig';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig';
import { AssetFactory } from '../systems/AssetFactory';

export class BootScene extends Phaser.Scene {
  private readonly loadedRawKeys = new Set<string>();

  constructor() {
    super('BootScene');
  }

  public preload(): void {
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;

    this.add
      .text(cx, cy - 52, 'SuperEva', {
        fontSize: '48px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#1e1b4b',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    const statusText = this.add
      .text(cx, cy + 46, 'Oyun hazırlanıyor...', {
        fontSize: '18px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5);

    const barBg = this.add.rectangle(cx, cy + 8, 360, 22, 0x1e293b).setStrokeStyle(2, 0xfacc15);
    const barFill = this.add.rectangle(barBg.x - 176, cy + 8, 0, 14, 0x38bdf8).setOrigin(0, 0.5);

    this.load.on('progress', (value: number) => {
      barFill.width = Math.max(8, 352 * value);
    });

    this.load.on('filecomplete', (key: string, type: string) => {
      if (type === 'image') {
        this.loadedRawKeys.add(key);
      }
    });

    // Eksik karakter PNG dosyaları hata vermeden geçilir; AssetFactory placeholder üretir.
    this.load.on('loaderror', () => {
      statusText.setText('Retro karakterler oluşturuluyor...');
    });

    for (const cfg of CHARACTER_LIST) {
      this.load.image(cfg.rawTextureKey, cfg.imagePath);
    }
  }

  public create(): void {
    AssetFactory.buildAll(this, this.loadedRawKeys);
    this.scene.start('MenuScene');
  }
}
