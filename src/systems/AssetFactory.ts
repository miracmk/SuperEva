import Phaser from 'phaser';
import { CHARACTER_LIST, type CharacterConfig } from '../config/characterConfig';

const CHAR_FRAME_W = 48;
const CHAR_FRAME_H = 64;
const CHAR_FRAMES = 4;

const ENEMY_FRAME_W = 36;
const ENEMY_FRAME_H = 36;
const ENEMY_FRAMES = 3;

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function get2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context');
  }
  ctx.imageSmoothingEnabled = true;
  return ctx;
}

function addSingleCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  canvas: HTMLCanvasElement,
): void {
  if (scene.textures.exists(key)) {
    return;
  }
  scene.textures.addCanvas(key, canvas);
}

/**
 * Eksik karakter fotoğrafları durumunda sevimli retro piksel avatarlar ve
 * oyunun tüm çevre/UI dokularını prosedürel olarak üretir.
 *
 * `public/assets/characters/{mirac,elis_eva,feleksan}.png` eklendiğinde
 * hiçbir kod değişikliği gerektirmeden otomatik olarak `head-avatar` veya
 * `full-sprite` modunda kullanılır.
 */
export class AssetFactory {
  public static buildAll(scene: Phaser.Scene, loadedRawKeys: ReadonlySet<string>): void {
    this.buildEnvironmentTextures(scene);
    this.buildEnemySheet(scene);
    for (const cfg of CHARACTER_LIST) {
      this.buildCharacterSheet(scene, cfg, loadedRawKeys.has(cfg.rawTextureKey));
    }
    this.registerAnimations(scene);
  }

  private static buildEnvironmentTextures(scene: Phaser.Scene): void {
    this.buildTileTexture(scene, 'tile_meadow', '#4ade80', '#16a34a', '#92400e', '#78350f');
    this.buildTileTexture(scene, 'tile_cave', '#94a3b8', '#475569', '#334155', '#1e293b');
    this.buildTileTexture(scene, 'tile_sky', '#ffffff', '#e0f2fe', '#bae6fd', '#7dd3fc');
    this.buildTileTexture(scene, 'tile_castle', '#64748b', '#475569', '#334155', '#1e293b');

    // Kırılabilir tuğla
    const brick = createCanvas(40, 40);
    const bctx = get2d(brick);
    bctx.fillStyle = '#c2410c';
    bctx.fillRect(0, 0, 40, 40);
    bctx.fillStyle = '#ea580c';
    bctx.fillRect(2, 2, 16, 15);
    bctx.fillRect(22, 2, 16, 15);
    bctx.fillRect(0, 21, 8, 17);
    bctx.fillRect(12, 21, 16, 17);
    bctx.fillRect(32, 21, 8, 17);
    bctx.fillStyle = '#fed7aa';
    bctx.fillRect(2, 2, 16, 2);
    bctx.fillRect(22, 2, 16, 2);
    bctx.fillRect(12, 21, 16, 2);
    bctx.strokeStyle = '#7c2d12';
    bctx.lineWidth = 2;
    bctx.strokeRect(1, 1, 38, 38);
    addSingleCanvasTexture(scene, 'brick_breakable', brick);

    // Gizli yıldızlı tuğla
    const starBrick = createCanvas(40, 40);
    const sbctx = get2d(starBrick);
    sbctx.fillStyle = '#d97706';
    sbctx.fillRect(0, 0, 40, 40);
    sbctx.fillStyle = '#fbbf24';
    sbctx.fillRect(3, 3, 34, 34);
    sbctx.strokeStyle = '#92400e';
    sbctx.lineWidth = 3;
    sbctx.strokeRect(1.5, 1.5, 37, 37);
    sbctx.fillStyle = '#78350f';
    sbctx.font = 'bold 24px monospace';
    sbctx.textAlign = 'center';
    sbctx.textBaseline = 'middle';
    sbctx.fillText('?', 20, 21);
    sbctx.fillStyle = '#fef3c7';
    sbctx.fillText('?', 19, 20);
    addSingleCanvasTexture(scene, 'brick_question', starBrick);

    // Hareketli platform
    const plat = createCanvas(120, 24);
    const pctx = get2d(plat);
    pctx.fillStyle = '#0f172a';
    pctx.fillRect(0, 0, 120, 24);
    pctx.fillStyle = '#f59e0b';
    pctx.fillRect(2, 2, 116, 20);
    pctx.fillStyle = '#fde68a';
    pctx.fillRect(4, 3, 112, 6);
    pctx.fillStyle = '#b45309';
    for (let x = 10; x < 115; x += 22) {
      pctx.beginPath();
      pctx.arc(x, 14, 3, 0, Math.PI * 2);
      pctx.fill();
    }
    addSingleCanvasTexture(scene, 'moving_platform', plat);

    // Yıldız / Altın
    const star = createCanvas(28, 28);
    const sctx = get2d(star);
    this.drawStar(sctx, 14, 14, 5, 12, 5.5, '#facc15', '#b45309');
    sctx.fillStyle = '#fef9c3';
    sctx.beginPath();
    sctx.arc(11, 10, 2.5, 0, Math.PI * 2);
    sctx.fill();
    addSingleCanvasTexture(scene, 'star_coin', star);

    // Bölüm sonu bayrağı
    const flag = createCanvas(56, 150);
    const fctx = get2d(flag);
    fctx.fillStyle = '#1e293b';
    fctx.fillRect(10, 12, 10, 138);
    fctx.fillStyle = '#cbd5e1';
    fctx.fillRect(12, 12, 6, 138);
    fctx.fillStyle = '#facc15';
    fctx.beginPath();
    fctx.arc(15, 10, 8, 0, Math.PI * 2);
    fctx.fill();
    fctx.fillStyle = '#ef4444';
    fctx.beginPath();
    fctx.moveTo(18, 20);
    fctx.lineTo(54, 38);
    fctx.lineTo(18, 56);
    fctx.closePath();
    fctx.fill();
    this.drawStar(fctx, 31, 38, 5, 8, 3.5, '#fef08a', '#991b1b');
    addSingleCanvasTexture(scene, 'flag_pole', flag);

    // Kafes parmaklıkları (Feleksan)
    const cage = createCanvas(84, 96);
    const cctx = get2d(cage);
    cctx.fillStyle = '#1f2937';
    cctx.fillRect(0, 0, 84, 10);
    cctx.fillRect(0, 86, 84, 10);
    for (let x = 4; x < 84; x += 18) {
      cctx.fillStyle = '#374151';
      cctx.fillRect(x, 6, 6, 84);
      cctx.fillStyle = '#9ca3af';
      cctx.fillRect(x + 1, 6, 2, 84);
    }
    addSingleCanvasTexture(scene, 'cage_bars', cage);

    // Kalp ikonları
    addSingleCanvasTexture(scene, 'heart_full', this.createHeartCanvas('#ef4444', '#fca5a5'));
    addSingleCanvasTexture(scene, 'heart_empty', this.createHeartCanvas('#475569', '#64748b'));

    // Baloncuk koruma
    const bubble = createCanvas(76, 76);
    const bbctx = get2d(bubble);
    const grad = bbctx.createRadialGradient(26, 24, 6, 38, 38, 36);
    grad.addColorStop(0, 'rgba(255,255,255,0.55)');
    grad.addColorStop(0.7, 'rgba(125,211,252,0.22)');
    grad.addColorStop(1, 'rgba(56,189,248,0.68)');
    bbctx.fillStyle = grad;
    bbctx.beginPath();
    bbctx.arc(38, 38, 35, 0, Math.PI * 2);
    bbctx.fill();
    bbctx.strokeStyle = 'rgba(224,242,254,0.92)';
    bbctx.lineWidth = 3;
    bbctx.stroke();
    bbctx.fillStyle = 'rgba(255,255,255,0.75)';
    bbctx.beginPath();
    bbctx.ellipse(25, 22, 8, 4.5, -0.6, 0, Math.PI * 2);
    bbctx.fill();
    addSingleCanvasTexture(scene, 'bubble_shield', bubble);

    // Parçacık dokuları
    const spark = createCanvas(12, 12);
    const spctx = get2d(spark);
    this.drawStar(spctx, 6, 6, 4, 5.5, 2, '#fef08a', '#f59e0b');
    addSingleCanvasTexture(scene, 'particle_spark', spark);

    const brickPart = createCanvas(12, 12);
    const bpctx = get2d(brickPart);
    bpctx.fillStyle = '#ea580c';
    bpctx.fillRect(0, 0, 12, 12);
    bpctx.strokeStyle = '#7c2d12';
    bpctx.lineWidth = 2;
    bpctx.strokeRect(1, 1, 10, 10);
    addSingleCanvasTexture(scene, 'particle_brick', brickPart);

    const confetti = createCanvas(12, 8);
    const cfctx = get2d(confetti);
    cfctx.fillStyle = '#ffffff';
    cfctx.fillRect(0, 0, 12, 8);
    addSingleCanvasTexture(scene, 'particle_confetti', confetti);
  }

  private static buildTileTexture(
    scene: Phaser.Scene,
    key: string,
    topHighlight: string,
    topMain: string,
    bodyMain: string,
    bodyDark: string,
  ): void {
    const canvas = createCanvas(40, 40);
    const ctx = get2d(canvas);
    ctx.fillStyle = bodyMain;
    ctx.fillRect(0, 0, 40, 40);
    ctx.fillStyle = bodyDark;
    ctx.fillRect(0, 26, 40, 14);
    ctx.fillRect(4, 16, 10, 6);
    ctx.fillRect(24, 22, 10, 6);
    ctx.fillStyle = topMain;
    ctx.fillRect(0, 0, 40, 11);
    ctx.fillStyle = topHighlight;
    ctx.fillRect(0, 0, 40, 5);
    addSingleCanvasTexture(scene, key, canvas);
  }

  private static createHeartCanvas(fill: string, highlight: string): HTMLCanvasElement {
    const canvas = createCanvas(26, 24);
    const ctx = get2d(canvas);
    ctx.beginPath();
    ctx.moveTo(13, 22);
    ctx.bezierCurveTo(2, 14, 1, 6, 7.5, 4);
    ctx.bezierCurveTo(10.5, 3, 12.5, 5, 13, 7);
    ctx.bezierCurveTo(13.5, 5, 15.5, 3, 18.5, 4);
    ctx.bezierCurveTo(25, 6, 24, 14, 13, 22);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();
    ctx.fillStyle = highlight;
    ctx.beginPath();
    ctx.arc(8.5, 8.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    return canvas;
  }

  private static drawStar(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    spikes: number,
    outerRadius: number,
    innerRadius: number,
    fill: string,
    stroke: string,
  ): void {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerRadius);
    for (let i = 0; i < spikes; i += 1) {
      ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
      rot += step;
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }

  private static buildEnemySheet(scene: Phaser.Scene): void {
    const key = 'enemy_sheet';
    if (scene.textures.exists(key)) {
      return;
    }
    const canvas = createCanvas(ENEMY_FRAME_W * ENEMY_FRAMES, ENEMY_FRAME_H);
    const ctx = get2d(canvas);

    for (let f = 0; f < ENEMY_FRAMES; f += 1) {
      const ox = f * ENEMY_FRAME_W;
      ctx.save();
      ctx.translate(ox, 0);

      if (f === 2) {
        // Ezilmiş kare
        ctx.fillStyle = '#451a03';
        ctx.fillRect(4, 24, 28, 10);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(6, 20, 24, 10);
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(10, 23, 5, 3);
        ctx.fillRect(21, 23, 5, 3);
      } else {
        const footShift = f === 0 ? -2 : 2;
        // Ayaklar
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(7 + footShift, 29, 9, 6);
        ctx.fillRect(20 - footShift, 29, 9, 6);
        // Gövde
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.ellipse(18, 22, 13, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Şapka
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.moveTo(4, 18);
        ctx.quadraticCurveTo(18, 0, 32, 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Gözler
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(11, 16, 5, 6);
        ctx.fillRect(20, 16, 5, 6);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(13 + (f === 0 ? 0 : 1), 18, 2, 3);
        ctx.fillRect(21 + (f === 0 ? 0 : 1), 18, 2, 3);
        // Kaşlar
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(10, 14);
        ctx.lineTo(16, 17);
        ctx.moveTo(26, 14);
        ctx.lineTo(20, 17);
        ctx.stroke();
      }
      ctx.restore();
    }

    const texture = scene.textures.addCanvas(key, canvas);
    if (texture) {
      for (let i = 0; i < ENEMY_FRAMES; i += 1) {
        texture.add(i, 0, i * ENEMY_FRAME_W, 0, ENEMY_FRAME_W, ENEMY_FRAME_H);
      }
    }
  }

  private static buildCharacterSheet(
    scene: Phaser.Scene,
    cfg: CharacterConfig,
    hasRawImage: boolean,
  ): void {
    if (scene.textures.exists(cfg.sheetKey)) {
      return;
    }

    const canvas = createCanvas(CHAR_FRAME_W * CHAR_FRAMES, CHAR_FRAME_H);
    const ctx = get2d(canvas);

    let sourceImage: HTMLImageElement | HTMLCanvasElement | null = null;
    if (hasRawImage && scene.textures.exists(cfg.rawTextureKey)) {
      const raw = scene.textures.get(cfg.rawTextureKey).getSourceImage();
      if (raw instanceof HTMLImageElement || raw instanceof HTMLCanvasElement) {
        sourceImage = raw;
      }
    }

    for (let frame = 0; frame < CHAR_FRAMES; frame += 1) {
      const ox = frame * CHAR_FRAME_W;
      ctx.save();
      ctx.translate(ox, 0);

      if (sourceImage && cfg.spriteMode === 'full-sprite') {
        const bobY = frame === 1 ? -2 : frame === 2 ? 1 : frame === 3 ? -3 : 0;
        ctx.drawImage(sourceImage, 2, 2 + bobY, CHAR_FRAME_W - 4, CHAR_FRAME_H - 4);
      } else {
        this.drawRetroBody(ctx, cfg, frame);
        if (sourceImage) {
          this.drawPhotoHeadAvatar(ctx, cfg, sourceImage, frame);
        } else {
          this.drawPlaceholderHead(ctx, cfg, frame);
        }
      }

      ctx.restore();
    }

    const texture = scene.textures.addCanvas(cfg.sheetKey, canvas);
    if (texture) {
      for (let i = 0; i < CHAR_FRAMES; i += 1) {
        texture.add(i, 0, i * CHAR_FRAME_W, 0, CHAR_FRAME_W, CHAR_FRAME_H);
      }
    }
  }

  private static drawRetroBody(
    ctx: CanvasRenderingContext2D,
    cfg: CharacterConfig,
    frame: number,
  ): void {
    const p = cfg.palette;
    const legSwing = frame === 1 ? 5 : frame === 2 ? -5 : frame === 3 ? 4 : 0;
    const armSwing = frame === 1 ? -5 : frame === 2 ? 5 : frame === 3 ? -12 : 0;
    const bob = frame === 1 || frame === 2 ? -1 : frame === 3 ? -2 : 0;

    // Ayaklar / botlar
    ctx.fillStyle = p.outline;
    ctx.fillRect(14 - legSwing, 54, 9, 8);
    ctx.fillRect(25 + legSwing, 54, 9, 8);
    ctx.fillStyle = p.secondary;
    ctx.fillRect(15 - legSwing, 55, 7, 5);
    ctx.fillRect(26 + legSwing, 55, 7, 5);

    // Bacaklar
    ctx.fillStyle = p.secondary;
    ctx.fillRect(16 - Math.round(legSwing * 0.6), 46 + bob, 7, 10);
    ctx.fillRect(25 + Math.round(legSwing * 0.6), 46 + bob, 7, 10);

    // Gövde / elbise
    ctx.fillStyle = p.outline;
    if (cfg.id === 'feleksan' || cfg.id === 'elis_eva') {
      ctx.beginPath();
      ctx.moveTo(15, 31 + bob);
      ctx.lineTo(33, 31 + bob);
      ctx.lineTo(39, 51 + bob);
      ctx.lineTo(9, 51 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.moveTo(17, 33 + bob);
      ctx.lineTo(31, 33 + bob);
      ctx.lineTo(36, 49 + bob);
      ctx.lineTo(12, 49 + bob);
      ctx.closePath();
      ctx.fill();
      // Kemer / şerit
      ctx.fillStyle = p.accent;
      ctx.fillRect(15, 39 + bob, 18, 4);
    } else {
      ctx.fillRect(12, 31 + bob, 24, 19);
      ctx.fillStyle = p.primary;
      ctx.fillRect(14, 33 + bob, 20, 15);
      // Altın düğme / yıldız detay
      ctx.fillStyle = p.accent;
      ctx.fillRect(21, 36 + bob, 6, 4);
      ctx.fillRect(14, 43 + bob, 20, 3);
    }

    // Kollar
    ctx.fillStyle = p.primary;
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 2;
    ctx.fillRect(7, 33 + bob + Math.round(armSwing * 0.5), 6, 12);
    ctx.strokeRect(7, 33 + bob + Math.round(armSwing * 0.5), 6, 12);
    ctx.fillRect(35, 33 + bob - Math.round(armSwing * 0.5), 6, 12);
    ctx.strokeRect(35, 33 + bob - Math.round(armSwing * 0.5), 6, 12);

    // Eller
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(10, 46 + bob + Math.round(armSwing * 0.5), 3.2, 0, Math.PI * 2);
    ctx.arc(38, 46 + bob - Math.round(armSwing * 0.5), 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawPhotoHeadAvatar(
    ctx: CanvasRenderingContext2D,
    cfg: CharacterConfig,
    img: HTMLImageElement | HTMLCanvasElement,
    frame: number,
  ): void {
    const bob = frame === 1 || frame === 2 ? -1 : frame === 3 ? -2 : 0;
    const cx = 24;
    const cy = 19 + bob;
    const radius = 14.5;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    // Cover-fit: üst-orta yüz bölgesini güzel çerçevele
    const iw = img.width || 1;
    const ih = img.height || 1;
    const scale = Math.max((radius * 2) / iw, (radius * 2) / ih);
    const sw = iw * scale;
    const sh = ih * scale;
    const dx = cx - sw / 2;
    const dy = cy - sh * 0.42;
    ctx.drawImage(img, dx, dy, sw, sh);
    ctx.restore();

    // Daire çerçeve
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = cfg.palette.accent;
    ctx.stroke();

    // Feleksan tacı
    if (cfg.id === 'feleksan') {
      this.drawCrown(ctx, cx, cy - radius - 1);
    }
  }

  private static drawPlaceholderHead(
    ctx: CanvasRenderingContext2D,
    cfg: CharacterConfig,
    frame: number,
  ): void {
    const p = cfg.palette;
    const bob = frame === 1 || frame === 2 ? -1 : frame === 3 ? -2 : 0;
    const cx = 24;
    const cy = 20 + bob;

    // Arka saç
    ctx.fillStyle = p.hair;
    ctx.beginPath();
    if (cfg.id === 'elis_eva' || cfg.id === 'feleksan') {
      ctx.ellipse(cx, cy + 4, 15, 16, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(cx, cy - 2, 13.5, 0, Math.PI * 2);
    }
    ctx.fill();

    // Yüz
    ctx.fillStyle = p.skin;
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy + 1, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Kakül / şapka / taç
    if (cfg.id === 'mirac') {
      // Retro şapka
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.arc(cx, cy - 3, 12.5, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.accent;
      ctx.fillRect(cx - 13, cy - 5, 28, 4);
      ctx.beginPath();
      ctx.arc(cx, cy - 8, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (cfg.id === 'elis_eva') {
      // Sevimli saç bandı + fiyonk
      ctx.fillStyle = p.hair;
      ctx.beginPath();
      ctx.arc(cx, cy - 3, 12.2, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.moveTo(cx + 4, cy - 11);
      ctx.lineTo(cx + 12, cy - 15);
      ctx.lineTo(cx + 12, cy - 7);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 4, cy - 11);
      ctx.lineTo(cx - 3, cy - 15);
      ctx.lineTo(cx - 3, cy - 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.arc(cx + 4, cy - 11, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Feleksan saç + altın taç
      ctx.fillStyle = p.hair;
      ctx.beginPath();
      ctx.arc(cx, cy - 3, 12.2, Math.PI, Math.PI * 2);
      ctx.fill();
      this.drawCrown(ctx, cx, cy - 11);
    }

    // Gözler
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - 6, cy - 1, 3, 4);
    ctx.fillRect(cx + 3, cy - 1, 3, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 5, cy - 1, 1.5, 1.5);
    ctx.fillRect(cx + 4, cy - 1, 1.5, 1.5);

    // Yanaklar
    ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
    ctx.beginPath();
    ctx.arc(cx - 7.5, cy + 4, 2.4, 0, Math.PI * 2);
    ctx.arc(cx + 7.5, cy + 4, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Gülümseme
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy + 3, 4, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }

  private static drawCrown(ctx: CanvasRenderingContext2D, cx: number, bottomY: number): void {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 9, bottomY);
    ctx.lineTo(cx - 10, bottomY - 9);
    ctx.lineTo(cx - 3, bottomY - 4);
    ctx.lineTo(cx, bottomY - 12);
    ctx.lineTo(cx + 3, bottomY - 4);
    ctx.lineTo(cx + 10, bottomY - 9);
    ctx.lineTo(cx + 9, bottomY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.arc(cx, bottomY - 4, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  private static registerAnimations(scene: Phaser.Scene): void {
    for (const cfg of CHARACTER_LIST) {
      if (!scene.anims.exists(`${cfg.id}_idle`)) {
        scene.anims.create({
          key: `${cfg.id}_idle`,
          frames: [{ key: cfg.sheetKey, frame: 0 }],
          frameRate: 1,
          repeat: -1,
        });
      }
      if (!scene.anims.exists(`${cfg.id}_walk`)) {
        scene.anims.create({
          key: `${cfg.id}_walk`,
          frames: [
            { key: cfg.sheetKey, frame: 1 },
            { key: cfg.sheetKey, frame: 2 },
          ],
          frameRate: 9,
          repeat: -1,
        });
      }
      if (!scene.anims.exists(`${cfg.id}_jump`)) {
        scene.anims.create({
          key: `${cfg.id}_jump`,
          frames: [{ key: cfg.sheetKey, frame: 3 }],
          frameRate: 1,
          repeat: -1,
        });
      }
    }

    if (!scene.anims.exists('enemy_walk')) {
      scene.anims.create({
        key: 'enemy_walk',
        frames: [
          { key: 'enemy_sheet', frame: 0 },
          { key: 'enemy_sheet', frame: 1 },
        ],
        frameRate: 6,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('enemy_squished')) {
      scene.anims.create({
        key: 'enemy_squished',
        frames: [{ key: 'enemy_sheet', frame: 2 }],
        frameRate: 1,
        repeat: 0,
      });
    }
  }
}
