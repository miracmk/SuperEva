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

    // Rün Kristal Bloğu (Mario tuğlası yerine özgün kırılabilir blok)
    const brick = createCanvas(40, 40);
    const bctx = get2d(brick);
    const bgrad = bctx.createLinearGradient(0, 0, 40, 40);
    bgrad.addColorStop(0, '#6366f1');
    bgrad.addColorStop(0.5, '#8b5cf6');
    bgrad.addColorStop(1, '#4c1d95');
    bctx.fillStyle = bgrad;
    bctx.fillRect(0, 0, 40, 40);
    bctx.fillStyle = 'rgba(224,231,255,0.45)';
    bctx.beginPath();
    bctx.moveTo(4, 4);
    bctx.lineTo(24, 4);
    bctx.lineTo(12, 22);
    bctx.lineTo(4, 16);
    bctx.closePath();
    bctx.fill();
    bctx.strokeStyle = '#c4b5fd';
    bctx.lineWidth = 2;
    bctx.strokeRect(2, 2, 36, 36);
    bctx.strokeStyle = '#e0e7ff';
    bctx.beginPath();
    bctx.moveTo(20, 10);
    bctx.lineTo(29, 20);
    bctx.lineTo(20, 30);
    bctx.lineTo(11, 20);
    bctx.closePath();
    bctx.stroke();
    addSingleCanvasTexture(scene, 'brick_breakable', brick);

    // Yıldız Hazine Küpü (Mario '?' bloğu yerine)
    const starBrick = createCanvas(40, 40);
    const sbctx = get2d(starBrick);
    const sgrad = sbctx.createLinearGradient(0, 0, 40, 40);
    sgrad.addColorStop(0, '#f472b6');
    sgrad.addColorStop(0.5, '#fbbf24');
    sgrad.addColorStop(1, '#db2777');
    sbctx.fillStyle = sgrad;
    sbctx.fillRect(0, 0, 40, 40);
    sbctx.fillStyle = '#312e81';
    sbctx.fillRect(5, 5, 30, 30);
    sbctx.strokeStyle = '#fde047';
    sbctx.lineWidth = 3;
    sbctx.strokeRect(2, 2, 36, 36);
    this.drawStar(sbctx, 20, 20, 5, 11, 5, '#fef08a', '#f59e0b');
    addSingleCanvasTexture(scene, 'brick_question', starBrick);

    // Enerji Uçan Platform (Sky-Hover Pad)
    const plat = createCanvas(120, 24);
    const pctx = get2d(plat);
    pctx.fillStyle = '#0f172a';
    pctx.fillRect(2, 2, 116, 18);
    const pgrad = pctx.createLinearGradient(0, 0, 120, 0);
    pgrad.addColorStop(0, '#06b6d4');
    pgrad.addColorStop(0.5, '#38bdf8');
    pgrad.addColorStop(1, '#06b6d4');
    pctx.fillStyle = pgrad;
    pctx.fillRect(4, 3, 112, 14);
    pctx.fillStyle = '#e0f2fe';
    pctx.fillRect(8, 4, 104, 4);
    pctx.fillStyle = '#fde047';
    for (let x = 18; x < 108; x += 28) {
      pctx.beginPath();
      pctx.arc(x, 12, 3, 0, Math.PI * 2);
      pctx.fill();
    }
    pctx.fillStyle = 'rgba(56, 189, 248, 0.7)';
    pctx.fillRect(16, 18, 22, 5);
    pctx.fillRect(82, 18, 22, 5);
    addSingleCanvasTexture(scene, 'moving_platform', plat);

    // Sihirli Zıplama Pedi (Bounce Pad / Parlayan Kristal Yay)
    const pad = createCanvas(56, 28);
    const bpCtx = get2d(pad);
    bpCtx.fillStyle = '#1e1b4b';
    bpCtx.beginPath();
    bpCtx.roundRect(4, 16, 48, 12, 4);
    bpCtx.fill();
    // Yay halkaları
    bpCtx.strokeStyle = '#c084fc';
    bpCtx.lineWidth = 3;
    bpCtx.beginPath();
    bpCtx.moveTo(14, 17);
    bpCtx.lineTo(22, 12);
    bpCtx.lineTo(34, 17);
    bpCtx.lineTo(42, 12);
    bpCtx.stroke();
    const topGrad = bpCtx.createLinearGradient(0, 2, 56, 14);
    topGrad.addColorStop(0, '#ec4899');
    topGrad.addColorStop(0.5, '#fde047');
    topGrad.addColorStop(1, '#f43f5e');
    bpCtx.fillStyle = topGrad;
    bpCtx.beginPath();
    bpCtx.roundRect(2, 2, 52, 12, 6);
    bpCtx.fill();
    bpCtx.strokeStyle = '#ffffff';
    bpCtx.lineWidth = 2;
    bpCtx.stroke();
    bpCtx.strokeStyle = '#1e1b4b';
    bpCtx.lineWidth = 2.4;
    bpCtx.beginPath();
    bpCtx.moveTo(21, 10);
    bpCtx.lineTo(28, 4.5);
    bpCtx.lineTo(35, 10);
    bpCtx.stroke();
    addSingleCanvasTexture(scene, 'bounce_pad', pad);

    // Hız Halkası (Speed Boost Ring)
    const ring = createCanvas(56, 56);
    const rCtx = get2d(ring);
    const halo = rCtx.createRadialGradient(28, 28, 12, 28, 28, 27);
    halo.addColorStop(0, 'rgba(56, 189, 248, 0.05)');
    halo.addColorStop(0.7, 'rgba(56, 189, 248, 0.35)');
    halo.addColorStop(1, 'rgba(250, 204, 21, 0)');
    rCtx.fillStyle = halo;
    rCtx.beginPath();
    rCtx.arc(28, 28, 27, 0, Math.PI * 2);
    rCtx.fill();
    const ringGrad = rCtx.createLinearGradient(6, 6, 50, 50);
    ringGrad.addColorStop(0, '#fef08a');
    ringGrad.addColorStop(0.5, '#38bdf8');
    ringGrad.addColorStop(1, '#f472b6');
    rCtx.strokeStyle = ringGrad;
    rCtx.lineWidth = 6;
    rCtx.beginPath();
    rCtx.arc(28, 28, 19, 0, Math.PI * 2);
    rCtx.stroke();
    rCtx.strokeStyle = '#ffffff';
    rCtx.lineWidth = 1.6;
    rCtx.beginPath();
    rCtx.arc(28, 28, 19, 0, Math.PI * 2);
    rCtx.stroke();
    this.drawStar(rCtx, 28, 8, 4, 6, 2.2, '#fef08a', '#b45309');
    this.drawStar(rCtx, 47, 28, 4, 5, 1.8, '#e0f2fe', '#0284c7');
    addSingleCanvasTexture(scene, 'speed_ring', ring);

    // Yıldız / Altın
    const star = createCanvas(28, 28);
    const sctx = get2d(star);
    this.drawStar(sctx, 14, 14, 5, 12, 5.5, '#facc15', '#b45309');
    sctx.fillStyle = '#fef9c3';
    sctx.beginPath();
    sctx.arc(11, 10, 2.5, 0, Math.PI * 2);
    sctx.fill();
    addSingleCanvasTexture(scene, 'star_coin', star);

    // Sihirli Yıldız Geçidi (Mario bayrağı yerine)
    const portal = createCanvas(84, 144);
    const poCtx = get2d(portal);
    // Dış kemer
    const archGrad = poCtx.createLinearGradient(0, 0, 84, 144);
    archGrad.addColorStop(0, '#facc15');
    archGrad.addColorStop(0.5, '#c084fc');
    archGrad.addColorStop(1, '#38bdf8');
    poCtx.fillStyle = archGrad;
    poCtx.beginPath();
    poCtx.roundRect(8, 16, 68, 126, [34, 34, 4, 4]);
    poCtx.fill();
    poCtx.strokeStyle = '#1e1b4b';
    poCtx.lineWidth = 4;
    poCtx.stroke();
    // İç girdap
    const vGrad = poCtx.createRadialGradient(42, 78, 6, 42, 78, 42);
    vGrad.addColorStop(0, '#fef9c3');
    vGrad.addColorStop(0.35, '#a855f7');
    vGrad.addColorStop(0.75, '#1d4ed8');
    vGrad.addColorStop(1, '#0f172a');
    poCtx.fillStyle = vGrad;
    poCtx.beginPath();
    poCtx.roundRect(18, 28, 48, 110, [24, 24, 0, 0]);
    poCtx.fill();
    // Üst yıldız tacı ve girdap yıldızları
    this.drawStar(poCtx, 42, 16, 5, 13, 6, '#fef08a', '#b45309');
    this.drawStar(poCtx, 42, 76, 4, 14, 4, '#ffffff', '#c084fc');
    this.drawStar(poCtx, 31, 52, 4, 6, 2, '#fde047', '#a855f7');
    this.drawStar(poCtx, 54, 102, 4, 7, 2, '#e0f2fe', '#38bdf8');
    addSingleCanvasTexture(scene, 'star_portal', portal);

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
    bpctx.fillStyle = '#a78bfa';
    bpctx.beginPath();
    bpctx.moveTo(6, 1);
    bpctx.lineTo(11, 6);
    bpctx.lineTo(6, 11);
    bpctx.lineTo(1, 6);
    bpctx.closePath();
    bpctx.fill();
    bpctx.strokeStyle = '#312e81';
    bpctx.lineWidth = 1.5;
    bpctx.stroke();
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
    const variants: Array<'bug' | 'spirit' | 'cloud' | 'phantom'> = [
      'bug',
      'spirit',
      'cloud',
      'phantom',
    ];

    for (const variant of variants) {
      const key = `enemy_${variant}`;
      if (scene.textures.exists(key)) {
        continue;
      }
      const canvas = createCanvas(ENEMY_FRAME_W * ENEMY_FRAMES, ENEMY_FRAME_H);
      const ctx = get2d(canvas);

      for (let f = 0; f < ENEMY_FRAMES; f += 1) {
        const ox = f * ENEMY_FRAME_W;
        ctx.save();
        ctx.translate(ox, 0);

        if (f === 2) {
          // Ezilme / yıldız patlama karesi
          ctx.fillStyle =
            variant === 'bug'
              ? '#0d9488'
              : variant === 'spirit'
                ? '#06b6d4'
                : variant === 'cloud'
                  ? '#6366f1'
                  : '#9333ea';
          ctx.beginPath();
          ctx.ellipse(18, 26, 14, 7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(11, 24, 5, 2.5);
          ctx.fillRect(20, 24, 5, 2.5);
        } else if (variant === 'bug') {
          const shift = f === 0 ? -2 : 2;
          ctx.fillStyle = '#1e1b4b';
          ctx.fillRect(8 + shift, 28, 7, 5);
          ctx.fillRect(21 - shift, 28, 7, 5);
          ctx.fillStyle = '#0d9488';
          ctx.strokeStyle = '#134e4a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(18, 20, 13, 10, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Boynuzlar & benekler
          ctx.strokeStyle = '#c084fc';
          ctx.beginPath();
          ctx.moveTo(12, 11);
          ctx.lineTo(8, 5);
          ctx.moveTo(24, 11);
          ctx.lineTo(28, 5);
          ctx.stroke();
          ctx.fillStyle = '#5eead4';
          ctx.beginPath();
          ctx.arc(11, 16, 2.6, 0, Math.PI * 2);
          ctx.arc(25, 16, 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(14, 21, 3.2, 0, Math.PI * 2);
          ctx.arc(22, 21, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(13, 20, 2, 2.5);
          ctx.fillRect(21, 20, 2, 2.5);
        } else if (variant === 'spirit') {
          const bob = f === 0 ? -1 : 1;
          ctx.fillStyle = '#22d3ee';
          ctx.strokeStyle = '#0e7490';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(18, 4 + bob);
          ctx.lineTo(31, 18 + bob);
          ctx.lineTo(25, 31 + bob);
          ctx.lineTo(11, 31 + bob);
          ctx.lineTo(5, 18 + bob);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#cffafe';
          ctx.beginPath();
          ctx.moveTo(18, 8 + bob);
          ctx.lineTo(24, 17 + bob);
          ctx.lineTo(18, 15 + bob);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(12, 18 + bob, 4, 5);
          ctx.fillRect(20, 18 + bob, 4, 5);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(13, 19 + bob, 1.5, 1.5);
          ctx.fillRect(21, 19 + bob, 1.5, 1.5);
        } else if (variant === 'cloud') {
          const shift = f === 0 ? -1 : 1;
          ctx.fillStyle = '#4f46e5';
          ctx.strokeStyle = '#1e1b4b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(11, 20, 8, 0, Math.PI * 2);
          ctx.arc(18, 14, 9, 0, Math.PI * 2);
          ctx.arc(25, 20, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Küçük şimşek
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.moveTo(18 + shift, 26);
          ctx.lineTo(14 + shift, 31);
          ctx.lineTo(19 + shift, 31);
          ctx.lineTo(16 + shift, 35);
          ctx.lineTo(23 + shift, 29);
          ctx.lineTo(18 + shift, 29);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(12, 17, 4, 3);
          ctx.fillRect(20, 17, 4, 3);
        } else {
          // phantom — şato hayalet muhafızı
          const sway = f === 0 ? -1 : 1;
          ctx.fillStyle = '#6b21a8';
          ctx.strokeStyle = '#1e1b4b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(8, 30);
          ctx.lineTo(8, 17);
          ctx.arc(18, 16, 10, Math.PI, 0);
          ctx.lineTo(28, 30);
          ctx.lineTo(24 + sway, 26);
          ctx.lineTo(18, 31);
          ctx.lineTo(12 - sway, 26);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Gözler
          ctx.fillStyle = '#fb923c';
          ctx.fillRect(12, 16, 4, 4);
          ctx.fillRect(20, 16, 4, 4);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(13, 17, 2, 2);
          ctx.fillRect(21, 17, 2, 2);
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

    for (const variant of ['bug', 'spirit', 'cloud', 'phantom'] as const) {
      const key = `enemy_${variant}`;
      if (!scene.anims.exists(`${key}_walk`)) {
        scene.anims.create({
          key: `${key}_walk`,
          frames: [
            { key, frame: 0 },
            { key, frame: 1 },
          ],
          frameRate: 6,
          repeat: -1,
        });
      }
      if (!scene.anims.exists(`${key}_squished`)) {
        scene.anims.create({
          key: `${key}_squished`,
          frames: [{ key, frame: 2 }],
          frameRate: 1,
          repeat: 0,
        });
      }
    }
  }
}
