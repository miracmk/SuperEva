import Phaser from 'phaser';
import { CHARACTER_LIST, type CharacterConfig } from '../config/characterConfig';

const CHAR_FRAME_W = 84;
const CHAR_FRAME_H = 104;
const CHAR_FRAMES = 4;

const ENEMY_FRAME_W = 48;
const ENEMY_FRAME_H = 48;
const ENEMY_FRAMES = 3;

const BOSS_FRAME_W = 96;
const BOSS_FRAME_H = 96;
const BOSS_FRAMES = 3;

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
  ctx.imageSmoothingQuality = 'high';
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
 * Modern 2.5D / 3D-gölgeli HD doku ve karakter üreticisi.
 * Tüm karakterler ve yaratıklar SAĞA bakan 3/4 yan profilde çizilir;
 * böylece sola/sağa dönerken yön değişimi net ve üç boyutlu hissedilir.
 *
 * `public/assets/characters/{mirac,elis_eva,feleksan}.png` eklendiğinde
 * hiçbir kod değişikliği gerektirmeden otomatik olarak `head-avatar` veya
 * `full-sprite` modunda kullanılır.
 */
export class AssetFactory {
  public static buildAll(scene: Phaser.Scene, loadedRawKeys: ReadonlySet<string>): void {
    this.buildEnvironmentTextures(scene);
    this.buildPowerUpAndHazardTextures(scene);
    this.buildEnemySheets(scene);
    this.buildBossSheet(scene);
    for (const cfg of CHARACTER_LIST) {
      this.buildCharacterSheet(scene, cfg, loadedRawKeys.has(cfg.rawTextureKey));
    }
    this.registerAnimations(scene);
  }

  private static buildEnvironmentTextures(scene: Phaser.Scene): void {
    // 3D Parlak Rün Kristal Bloğu
    const brick = createCanvas(44, 44);
    const bctx = get2d(brick);
    const bgrad = bctx.createLinearGradient(0, 0, 44, 44);
    bgrad.addColorStop(0, '#818cf8');
    bgrad.addColorStop(0.5, '#7c3aed');
    bgrad.addColorStop(1, '#312e81');
    bctx.fillStyle = bgrad;
    bctx.beginPath();
    bctx.roundRect(2, 2, 40, 40, 8);
    bctx.fill();
    bctx.fillStyle = 'rgba(255,255,255,0.34)';
    bctx.beginPath();
    bctx.roundRect(5, 4, 34, 10, 5);
    bctx.fill();
    bctx.strokeStyle = '#ddd6fe';
    bctx.lineWidth = 2;
    bctx.beginPath();
    bctx.roundRect(2, 2, 40, 40, 8);
    bctx.stroke();
    bctx.strokeStyle = '#f5f3ff';
    bctx.lineWidth = 2.2;
    bctx.beginPath();
    bctx.moveTo(22, 11);
    bctx.lineTo(32, 22);
    bctx.lineTo(22, 33);
    bctx.lineTo(12, 22);
    bctx.closePath();
    bctx.stroke();
    addSingleCanvasTexture(scene, 'brick_breakable', brick);

    // 3D Yıldız Hazine Küpü (içinden gerçek güçlendirme kristali çıkar!)
    const starBrick = createCanvas(44, 44);
    const sbctx = get2d(starBrick);
    const sgrad = sbctx.createLinearGradient(0, 0, 44, 44);
    sgrad.addColorStop(0, '#f472b6');
    sgrad.addColorStop(0.5, '#facc15');
    sgrad.addColorStop(1, '#db2777');
    sbctx.fillStyle = sgrad;
    sbctx.beginPath();
    sbctx.roundRect(2, 2, 40, 40, 8);
    sbctx.fill();
    const innerG = sbctx.createRadialGradient(18, 16, 2, 22, 22, 18);
    innerG.addColorStop(0, '#4c1d95');
    innerG.addColorStop(1, '#1e1b4b');
    sbctx.fillStyle = innerG;
    sbctx.beginPath();
    sbctx.roundRect(6, 6, 32, 32, 6);
    sbctx.fill();
    sbctx.strokeStyle = '#fef08a';
    sbctx.lineWidth = 2.5;
    sbctx.beginPath();
    sbctx.roundRect(2, 2, 40, 40, 8);
    sbctx.stroke();
    this.drawStar(sbctx, 22, 22, 5, 11, 5, '#fef08a', '#f59e0b');
    addSingleCanvasTexture(scene, 'brick_question', starBrick);

    // 2.5D Uçan Enerji Platformu
    const plat = createCanvas(128, 28);
    const pctx = get2d(plat);
    pctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    pctx.beginPath();
    pctx.ellipse(26, 23, 14, 5, 0, 0, Math.PI * 2);
    pctx.ellipse(102, 23, 14, 5, 0, 0, Math.PI * 2);
    pctx.fill();
    const pgrad = pctx.createLinearGradient(0, 2, 0, 22);
    pgrad.addColorStop(0, '#e0f2fe');
    pgrad.addColorStop(0.3, '#38bdf8');
    pgrad.addColorStop(0.75, '#0284c7');
    pgrad.addColorStop(1, '#0f172a');
    pctx.fillStyle = pgrad;
    pctx.beginPath();
    pctx.roundRect(3, 2, 122, 19, 9);
    pctx.fill();
    pctx.strokeStyle = '#0f172a';
    pctx.lineWidth = 2;
    pctx.stroke();
    pctx.fillStyle = '#fef08a';
    for (let x = 22; x < 112; x += 28) {
      pctx.beginPath();
      pctx.arc(x, 12, 3.2, 0, Math.PI * 2);
      pctx.fill();
    }
    addSingleCanvasTexture(scene, 'moving_platform', plat);

    // Kırılgan / Çöken Platform (Crumble Platform)
    const crumble = createCanvas(110, 28);
    const crCtx = get2d(crumble);
    const crGrad = crCtx.createLinearGradient(0, 2, 0, 26);
    crGrad.addColorStop(0, '#fde68a');
    crGrad.addColorStop(0.35, '#d97706');
    crGrad.addColorStop(1, '#78350f');
    crCtx.fillStyle = crGrad;
    crCtx.beginPath();
    crCtx.roundRect(2, 2, 106, 22, 7);
    crCtx.fill();
    crCtx.strokeStyle = '#451a03';
    crCtx.lineWidth = 2;
    crCtx.stroke();
    crCtx.strokeStyle = '#451a03';
    crCtx.lineWidth = 2;
    crCtx.beginPath();
    crCtx.moveTo(28, 3);
    crCtx.lineTo(35, 13);
    crCtx.lineTo(29, 22);
    crCtx.moveTo(74, 3);
    crCtx.lineTo(68, 12);
    crCtx.lineTo(76, 22);
    crCtx.stroke();
    addSingleCanvasTexture(scene, 'crumble_platform', crumble);

    // 3D Parlayan Zıplama Pedi
    const pad = createCanvas(60, 30);
    const bpCtx = get2d(pad);
    bpCtx.fillStyle = '#1e1b4b';
    bpCtx.beginPath();
    bpCtx.roundRect(6, 17, 48, 12, 5);
    bpCtx.fill();
    bpCtx.strokeStyle = '#c084fc';
    bpCtx.lineWidth = 3;
    bpCtx.beginPath();
    bpCtx.moveTo(15, 18);
    bpCtx.lineTo(24, 12);
    bpCtx.lineTo(36, 18);
    bpCtx.lineTo(45, 12);
    bpCtx.stroke();
    const topGrad = bpCtx.createLinearGradient(0, 2, 60, 14);
    topGrad.addColorStop(0, '#ec4899');
    topGrad.addColorStop(0.5, '#fde047');
    topGrad.addColorStop(1, '#f43f5e');
    bpCtx.fillStyle = topGrad;
    bpCtx.beginPath();
    bpCtx.roundRect(2, 2, 56, 13, 7);
    bpCtx.fill();
    bpCtx.strokeStyle = '#ffffff';
    bpCtx.lineWidth = 2;
    bpCtx.stroke();
    bpCtx.strokeStyle = '#1e1b4b';
    bpCtx.lineWidth = 2.5;
    bpCtx.beginPath();
    bpCtx.moveTo(23, 10.5);
    bpCtx.lineTo(30, 4.5);
    bpCtx.lineTo(37, 10.5);
    bpCtx.stroke();
    addSingleCanvasTexture(scene, 'bounce_pad', pad);

    // Parlak Hız Halkası (Alınınca yok olur ve turbo verir)
    const ring = createCanvas(60, 60);
    const rCtx = get2d(ring);
    const halo = rCtx.createRadialGradient(30, 30, 12, 30, 30, 29);
    halo.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
    halo.addColorStop(0.68, 'rgba(56, 189, 248, 0.42)');
    halo.addColorStop(1, 'rgba(250, 204, 21, 0)');
    rCtx.fillStyle = halo;
    rCtx.beginPath();
    rCtx.arc(30, 30, 29, 0, Math.PI * 2);
    rCtx.fill();
    const ringGrad = rCtx.createLinearGradient(6, 6, 54, 54);
    ringGrad.addColorStop(0, '#fef08a');
    ringGrad.addColorStop(0.5, '#38bdf8');
    ringGrad.addColorStop(1, '#f472b6');
    rCtx.strokeStyle = ringGrad;
    rCtx.lineWidth = 6.5;
    rCtx.beginPath();
    rCtx.arc(30, 30, 20, 0, Math.PI * 2);
    rCtx.stroke();
    rCtx.strokeStyle = '#ffffff';
    rCtx.lineWidth = 1.6;
    rCtx.beginPath();
    rCtx.arc(30, 30, 20, 0, Math.PI * 2);
    rCtx.stroke();
    this.drawStar(rCtx, 30, 9, 4, 6.5, 2.2, '#fef08a', '#b45309');
    this.drawStar(rCtx, 50, 30, 4, 5.5, 1.8, '#e0f2fe', '#0284c7');
    addSingleCanvasTexture(scene, 'speed_ring', ring);

    // 3D Parlak Altın Yıldız
    const star = createCanvas(32, 32);
    const sctx = get2d(star);
    const sg = sctx.createRadialGradient(13, 11, 2, 16, 16, 14);
    sg.addColorStop(0, '#fef9c3');
    sg.addColorStop(0.55, '#facc15');
    sg.addColorStop(1, '#d97706');
    this.drawStar(sctx, 16, 16, 5, 13.5, 6.2, sg, '#92400e');
    sctx.fillStyle = 'rgba(255,255,255,0.85)';
    sctx.beginPath();
    sctx.arc(12.5, 11.5, 2.6, 0, Math.PI * 2);
    sctx.fill();
    addSingleCanvasTexture(scene, 'star_coin', star);

    // Sihirli Yıldız Geçidi
    const portal = createCanvas(92, 152);
    const poCtx = get2d(portal);
    const auraP = poCtx.createRadialGradient(46, 82, 10, 46, 82, 46);
    auraP.addColorStop(0, 'rgba(250, 204, 21, 0.42)');
    auraP.addColorStop(1, 'rgba(168, 85, 247, 0)');
    poCtx.fillStyle = auraP;
    poCtx.fillRect(0, 0, 92, 152);
    const archGrad = poCtx.createLinearGradient(0, 0, 92, 152);
    archGrad.addColorStop(0, '#fef08a');
    archGrad.addColorStop(0.5, '#c084fc');
    archGrad.addColorStop(1, '#38bdf8');
    poCtx.fillStyle = archGrad;
    poCtx.beginPath();
    poCtx.roundRect(10, 18, 72, 130, [36, 36, 6, 6]);
    poCtx.fill();
    poCtx.strokeStyle = '#1e1b4b';
    poCtx.lineWidth = 4;
    poCtx.stroke();
    const vGrad = poCtx.createRadialGradient(46, 82, 6, 46, 82, 42);
    vGrad.addColorStop(0, '#ffffff');
    vGrad.addColorStop(0.3, '#c084fc');
    vGrad.addColorStop(0.75, '#1d4ed8');
    vGrad.addColorStop(1, '#0f172a');
    poCtx.fillStyle = vGrad;
    poCtx.beginPath();
    poCtx.roundRect(21, 30, 50, 114, [25, 25, 0, 0]);
    poCtx.fill();
    this.drawStar(poCtx, 46, 18, 5, 14, 6.2, '#fef08a', '#b45309');
    this.drawStar(poCtx, 46, 80, 4, 15, 4.5, '#ffffff', '#c084fc');
    addSingleCanvasTexture(scene, 'star_portal', portal);

    // Kafes parmaklıkları (Feleksan)
    const cage = createCanvas(92, 108);
    const cctx = get2d(cage);
    const cg = cctx.createLinearGradient(0, 0, 92, 0);
    cg.addColorStop(0, '#334155');
    cg.addColorStop(0.5, '#cbd5e1');
    cg.addColorStop(1, '#334155');
    cctx.fillStyle = '#1e293b';
    cctx.beginPath();
    cctx.roundRect(0, 0, 92, 12, 4);
    cctx.roundRect(0, 96, 92, 12, 4);
    cctx.fill();
    for (let x = 6; x < 90; x += 19) {
      cctx.fillStyle = cg;
      cctx.fillRect(x, 8, 6, 92);
      cctx.fillStyle = '#f8fafc';
      cctx.fillRect(x + 1, 8, 2, 92);
    }
    addSingleCanvasTexture(scene, 'cage_bars', cage);

    // Kalpler
    addSingleCanvasTexture(scene, 'heart_full', this.createHeartCanvas('#ef4444', '#fca5a5'));
    addSingleCanvasTexture(scene, 'heart_empty', this.createHeartCanvas('#475569', '#64748b'));

    // Baloncuk koruma
    const bubble = createCanvas(86, 86);
    const bbctx = get2d(bubble);
    const grad = bbctx.createRadialGradient(30, 26, 6, 43, 43, 40);
    grad.addColorStop(0, 'rgba(255,255,255,0.62)');
    grad.addColorStop(0.7, 'rgba(125,211,252,0.22)');
    grad.addColorStop(1, 'rgba(56,189,248,0.72)');
    bbctx.fillStyle = grad;
    bbctx.beginPath();
    bbctx.arc(43, 43, 39, 0, Math.PI * 2);
    bbctx.fill();
    bbctx.strokeStyle = 'rgba(224,242,254,0.94)';
    bbctx.lineWidth = 3;
    bbctx.stroke();
    bbctx.fillStyle = 'rgba(255,255,255,0.82)';
    bbctx.beginPath();
    bbctx.ellipse(29, 25, 9, 5, -0.6, 0, Math.PI * 2);
    bbctx.fill();
    addSingleCanvasTexture(scene, 'bubble_shield', bubble);

    // Parçacık dokuları & Zemin temas gölgesi
    const spark = createCanvas(14, 14);
    const spctx = get2d(spark);
    this.drawStar(spctx, 7, 7, 4, 6.2, 2.2, '#fef08a', '#f59e0b');
    addSingleCanvasTexture(scene, 'particle_spark', spark);

    const brickPart = createCanvas(14, 14);
    const bpctx = get2d(brickPart);
    bpctx.fillStyle = '#a78bfa';
    bpctx.beginPath();
    bpctx.moveTo(7, 1);
    bpctx.lineTo(13, 7);
    bpctx.lineTo(7, 13);
    bpctx.lineTo(1, 7);
    bpctx.closePath();
    bpctx.fill();
    bpctx.strokeStyle = '#312e81';
    bpctx.lineWidth = 1.6;
    bpctx.stroke();
    addSingleCanvasTexture(scene, 'particle_brick', brickPart);

    const confetti = createCanvas(12, 8);
    const cfctx = get2d(confetti);
    cfctx.fillStyle = '#ffffff';
    cfctx.fillRect(0, 0, 12, 8);
    addSingleCanvasTexture(scene, 'particle_confetti', confetti);

    const shadow = createCanvas(48, 14);
    const shctx = get2d(shadow);
    const shg = shctx.createRadialGradient(24, 7, 2, 24, 7, 23);
    shg.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
    shg.addColorStop(1, 'rgba(15, 23, 42, 0)');
    shctx.fillStyle = shg;
    shctx.fillRect(0, 0, 48, 14);
    addSingleCanvasTexture(scene, 'ground_shadow', shadow);

    const mote = createCanvas(14, 14);
    const mctx = get2d(mote);
    const mg = mctx.createRadialGradient(7, 7, 1, 7, 7, 7);
    mg.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    mg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    mctx.fillStyle = mg;
    mctx.fillRect(0, 0, 14, 14);
    addSingleCanvasTexture(scene, 'ambient_mote', mote);
  }

  private static buildPowerUpAndHazardTextures(scene: Phaser.Scene): void {
    // ⚡ Süper Yıldız Gücü Kristali
    const pStar = createCanvas(44, 44);
    const psCtx = get2d(pStar);
    const psHalo = psCtx.createRadialGradient(22, 22, 4, 22, 22, 22);
    psHalo.addColorStop(0, 'rgba(250, 204, 21, 0.95)');
    psHalo.addColorStop(0.55, 'rgba(236, 72, 153, 0.45)');
    psHalo.addColorStop(1, 'rgba(236, 72, 153, 0)');
    psCtx.fillStyle = psHalo;
    psCtx.fillRect(0, 0, 44, 44);
    const psGrad = psCtx.createLinearGradient(8, 6, 36, 38);
    psGrad.addColorStop(0, '#fef08a');
    psGrad.addColorStop(0.5, '#f472b6');
    psGrad.addColorStop(1, '#c026d3');
    this.drawStar(psCtx, 22, 22, 5, 16, 7.5, psGrad, '#ffffff');
    addSingleCanvasTexture(scene, 'power_star', pStar);

    // 🛡️ Kristal Kalkan
    const pShield = createCanvas(44, 44);
    const shCtx = get2d(pShield);
    const shHalo = shCtx.createRadialGradient(22, 22, 4, 22, 22, 22);
    shHalo.addColorStop(0, 'rgba(34, 211, 238, 0.9)');
    shHalo.addColorStop(1, 'rgba(34, 211, 238, 0)');
    shCtx.fillStyle = shHalo;
    shCtx.fillRect(0, 0, 44, 44);
    const shGrad = shCtx.createLinearGradient(10, 6, 34, 38);
    shGrad.addColorStop(0, '#ecfeff');
    shGrad.addColorStop(0.5, '#22d3ee');
    shGrad.addColorStop(1, '#0284c7');
    shCtx.fillStyle = shGrad;
    shCtx.beginPath();
    shCtx.moveTo(22, 5);
    shCtx.lineTo(36, 12);
    shCtx.lineTo(33, 28);
    shCtx.lineTo(22, 39);
    shCtx.lineTo(11, 28);
    shCtx.lineTo(8, 12);
    shCtx.closePath();
    shCtx.fill();
    shCtx.strokeStyle = '#ffffff';
    shCtx.lineWidth = 2.4;
    shCtx.stroke();
    addSingleCanvasTexture(scene, 'power_shield', pShield);

    // ❤️ Yaşam Kristali
    const pHeart = createCanvas(44, 44);
    const hCtx = get2d(pHeart);
    const hHalo = hCtx.createRadialGradient(22, 22, 4, 22, 22, 22);
    hHalo.addColorStop(0, 'rgba(244, 63, 94, 0.85)');
    hHalo.addColorStop(1, 'rgba(244, 63, 94, 0)');
    hCtx.fillStyle = hHalo;
    hCtx.fillRect(0, 0, 44, 44);
    hCtx.drawImage(this.createHeartCanvas('#f43f5e', '#ffe4e6'), 6, 7, 32, 30);
    addSingleCanvasTexture(scene, 'power_heart', pHeart);

    // Oyuncu güç auraları
    const auraStar = createCanvas(96, 96);
    const asCtx = get2d(auraStar);
    const asg = asCtx.createRadialGradient(48, 48, 18, 48, 48, 46);
    asg.addColorStop(0, 'rgba(250, 204, 21, 0.08)');
    asg.addColorStop(0.7, 'rgba(244, 114, 182, 0.36)');
    asg.addColorStop(0.92, 'rgba(254, 240, 138, 0.82)');
    asg.addColorStop(1, 'rgba(250, 204, 21, 0)');
    asCtx.fillStyle = asg;
    asCtx.beginPath();
    asCtx.arc(48, 48, 46, 0, Math.PI * 2);
    asCtx.fill();
    addSingleCanvasTexture(scene, 'aura_star', auraStar);

    const auraShield = createCanvas(96, 96);
    const aShCtx = get2d(auraShield);
    const ashg = aShCtx.createRadialGradient(34, 30, 8, 48, 48, 44);
    ashg.addColorStop(0, 'rgba(224, 242, 254, 0.55)');
    ashg.addColorStop(0.72, 'rgba(34, 211, 238, 0.16)');
    ashg.addColorStop(1, 'rgba(6, 182, 212, 0.78)');
    aShCtx.fillStyle = ashg;
    aShCtx.beginPath();
    aShCtx.arc(48, 48, 43, 0, Math.PI * 2);
    aShCtx.fill();
    aShCtx.strokeStyle = 'rgba(165, 243, 252, 0.95)';
    aShCtx.lineWidth = 3;
    aShCtx.stroke();
    addSingleCanvasTexture(scene, 'aura_shield', auraShield);

    // 3D Kristal Diken Tuzağı
    const spike = createCanvas(32, 28);
    const skCtx = get2d(spike);
    const spikes = [
      [2, 27, 9, 5, 16, 27],
      [12, 27, 21, 2, 30, 27],
    ];
    for (const [x1, y1, tx, ty, x2, y2] of spikes) {
      const grad = skCtx.createLinearGradient(x1, ty, x2, y1);
      grad.addColorStop(0, '#fda4af');
      grad.addColorStop(0.45, '#e11d48');
      grad.addColorStop(1, '#4c0519');
      skCtx.fillStyle = grad;
      skCtx.beginPath();
      skCtx.moveTo(x1, y1);
      skCtx.lineTo(tx, ty);
      skCtx.lineTo(x2, y2);
      skCtx.closePath();
      skCtx.fill();
      skCtx.strokeStyle = '#1e1b4b';
      skCtx.lineWidth = 1.8;
      skCtx.stroke();
    }
    addSingleCanvasTexture(scene, 'hazard_spike', spike);

    // Checkpoint Dikilitaşı (Pasif / Aktif)
    addSingleCanvasTexture(scene, 'checkpoint_off', this.createCheckpointCanvas(false));
    addSingleCanvasTexture(scene, 'checkpoint_on', this.createCheckpointCanvas(true));
  }

  private static createCheckpointCanvas(active: boolean): HTMLCanvasElement {
    const canvas = createCanvas(48, 92);
    const ctx = get2d(canvas);
    const baseG = ctx.createLinearGradient(6, 70, 42, 92);
    baseG.addColorStop(0, '#94a3b8');
    baseG.addColorStop(1, '#334155');
    ctx.fillStyle = baseG;
    ctx.beginPath();
    ctx.roundRect(8, 72, 32, 18, 5);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.fillRect(19, 34, 10, 40);
    if (active) {
      const glow = ctx.createRadialGradient(24, 24, 4, 24, 24, 23);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
      glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 48, 48);
    }
    const gemG = ctx.createLinearGradient(12, 6, 36, 38);
    gemG.addColorStop(0, active ? '#fef9c3' : '#cbd5e1');
    gemG.addColorStop(0.5, active ? '#facc15' : '#64748b');
    gemG.addColorStop(1, active ? '#d97706' : '#334155');
    ctx.fillStyle = gemG;
    ctx.beginPath();
    ctx.moveTo(24, 6);
    ctx.lineTo(36, 22);
    ctx.lineTo(24, 38);
    ctx.lineTo(12, 22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = active ? '#ffffff' : '#1e293b';
    ctx.lineWidth = 2;
    ctx.stroke();
    return canvas;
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
    ctx.arc(8.5, 8.5, 2.4, 0, Math.PI * 2);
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
    fill: string | CanvasGradient,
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

  /**
   * 3D-gölgeli ve SAĞA bakan 4 özgün yaratık (48x48 HD).
   */
  private static buildEnemySheets(scene: Phaser.Scene): void {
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
          ctx.fillStyle =
            variant === 'bug'
              ? '#0d9488'
              : variant === 'spirit'
                ? '#06b6d4'
                : variant === 'cloud'
                  ? '#6366f1'
                  : '#9333ea';
          ctx.beginPath();
          ctx.ellipse(24, 36, 18, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(18, 33, 6, 3);
          ctx.fillRect(28, 33, 6, 3);
        } else if (variant === 'bug') {
          const shift = f === 0 ? -3 : 3;
          ctx.fillStyle = '#1e1b4b';
          ctx.beginPath();
          ctx.ellipse(16 + shift, 41, 6, 4, 0, 0, Math.PI * 2);
          ctx.ellipse(32 - shift, 41, 6, 4, 0, 0, Math.PI * 2);
          ctx.fill();
          const bg = ctx.createRadialGradient(30, 18, 4, 24, 26, 20);
          bg.addColorStop(0, '#5eead4');
          bg.addColorStop(0.55, '#0d9488');
          bg.addColorStop(1, '#115e59');
          ctx.fillStyle = bg;
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.ellipse(24, 26, 17, 13, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(28, 14);
          ctx.quadraticCurveTo(34, 6, 41, 9);
          ctx.moveTo(23, 14);
          ctx.quadraticCurveTo(26, 5, 32, 6);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(31, 24, 4.5, 0, Math.PI * 2);
          ctx.arc(38, 24, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(33, 24, 2.1, 0, Math.PI * 2);
          ctx.arc(39.5, 24, 1.8, 0, Math.PI * 2);
          ctx.fill();
        } else if (variant === 'spirit') {
          const bob = f === 0 ? -2 : 2;
          ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
          ctx.beginPath();
          ctx.moveTo(14, 22 + bob);
          ctx.lineTo(2, 26 + bob);
          ctx.lineTo(14, 32 + bob);
          ctx.closePath();
          ctx.fill();
          const sg = ctx.createLinearGradient(12, 8, 38, 40);
          sg.addColorStop(0, '#ecfeff');
          sg.addColorStop(0.5, '#22d3ee');
          sg.addColorStop(1, '#0e7490');
          ctx.fillStyle = sg;
          ctx.strokeStyle = '#083344';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(26, 6 + bob);
          ctx.lineTo(42, 24 + bob);
          ctx.lineTo(31, 41 + bob);
          ctx.lineTo(14, 38 + bob);
          ctx.lineTo(10, 20 + bob);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(28, 24 + bob, 3.2, 0, Math.PI * 2);
          ctx.arc(36, 24 + bob, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(28, 22 + bob, 1.6, 1.6);
          ctx.fillRect(36, 22 + bob, 1.4, 1.4);
        } else if (variant === 'cloud') {
          const shift = f === 0 ? -1.5 : 1.5;
          const cg = ctx.createRadialGradient(30, 14, 4, 24, 22, 22);
          cg.addColorStop(0, '#818cf8');
          cg.addColorStop(0.6, '#4338ca');
          cg.addColorStop(1, '#1e1b4b');
          ctx.fillStyle = cg;
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(14, 25, 10, 0, Math.PI * 2);
          ctx.arc(24, 17, 12, 0, Math.PI * 2);
          ctx.arc(35, 25, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.moveTo(26 + shift, 33);
          ctx.lineTo(20 + shift, 40);
          ctx.lineTo(26 + shift, 40);
          ctx.lineTo(23 + shift, 46);
          ctx.lineTo(33 + shift, 37);
          ctx.lineTo(27 + shift, 37);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(27, 20, 5, 4);
          ctx.fillRect(35, 20, 4, 4);
        } else {
          const sway = f === 0 ? -2 : 2;
          const pg = ctx.createRadialGradient(30, 14, 4, 24, 24, 24);
          pg.addColorStop(0, '#a855f7');
          pg.addColorStop(0.55, '#6b21a8');
          pg.addColorStop(1, '#1e1b4b');
          ctx.fillStyle = pg;
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(8, 40);
          ctx.lineTo(12, 20);
          ctx.arc(26, 20, 14, Math.PI, 0);
          ctx.lineTo(39, 41);
          ctx.lineTo(32 + sway, 35);
          ctx.lineTo(23, 42);
          ctx.lineTo(14 - sway, 35);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.arc(28, 21, 3.4, 0, Math.PI * 2);
          ctx.arc(36, 21, 3.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(28, 19.5, 1.8, 1.8);
          ctx.fillRect(36, 19.5, 1.6, 1.6);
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

  /**
   * 4. Bölüm Final Mini-Boss: Gölge Kralı (96x96 HD, 3 kare).
   */
  private static buildBossSheet(scene: Phaser.Scene): void {
    const key = 'boss_shadow_king';
    if (scene.textures.exists(key)) return;
    const canvas = createCanvas(BOSS_FRAME_W * BOSS_FRAMES, BOSS_FRAME_H);
    const ctx = get2d(canvas);

    for (let f = 0; f < BOSS_FRAMES; f += 1) {
      const ox = f * BOSS_FRAME_W;
      ctx.save();
      ctx.translate(ox, 0);

      const bob = f === 1 ? -5 : f === 2 ? 4 : 0;
      const capeG = ctx.createLinearGradient(8, 26, 56, 86);
      capeG.addColorStop(0, '#991b1b');
      capeG.addColorStop(1, '#450a0a');
      ctx.fillStyle = capeG;
      ctx.beginPath();
      ctx.moveTo(30, 34 + bob);
      ctx.quadraticCurveTo(6, 58 + bob, 10, 88);
      ctx.lineTo(54, 84);
      ctx.closePath();
      ctx.fill();

      const bodyG = ctx.createRadialGradient(58, 42 + bob, 8, 48, 54 + bob, 38);
      bodyG.addColorStop(0, f === 2 ? '#fca5a5' : '#9333ea');
      bodyG.addColorStop(0.55, f === 2 ? '#dc2626' : '#4c1d95');
      bodyG.addColorStop(1, '#0f172a');
      ctx.fillStyle = bodyG;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(22, 26 + bob, 54, 58, [26, 26, 14, 14]);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(24, 62 + bob, 50, 7);
      ctx.beginPath();
      ctx.arc(54, 65 + bob, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.ellipse(54, 46 + bob, 6, 4.5, -0.2, 0, Math.PI * 2);
      ctx.ellipse(68, 46 + bob, 5, 4.2, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.arc(56, 46 + bob, 2.3, 0, Math.PI * 2);
      ctx.arc(69.5, 46 + bob, 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(28, 28 + bob);
      ctx.lineTo(24, 8 + bob);
      ctx.lineTo(39, 20 + bob);
      ctx.lineTo(50, 4 + bob);
      ctx.lineTo(61, 20 + bob);
      ctx.lineTo(74, 8 + bob);
      ctx.lineTo(70, 28 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(50, 19 + bob, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    const texture = scene.textures.addCanvas(key, canvas);
    if (texture) {
      for (let i = 0; i < BOSS_FRAMES; i += 1) {
        texture.add(i, 0, i * BOSS_FRAME_W, 0, BOSS_FRAME_W, BOSS_FRAME_H);
      }
    }
  }

  /**
   * 84x104 HD, SAĞA bakan 3/4 profilli 3D gölgeli karakterler.
   */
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
        const iw = sourceImage.width || 1;
        const ih = sourceImage.height || 1;
        const heightRatio = cfg.id === 'elis_eva' ? 0.8 : 0.94;
        const maxH = CHAR_FRAME_H * heightRatio;
        const maxW = CHAR_FRAME_W * 0.92;
        const scale = Math.min(maxW / iw, maxH / ih);
        const drawW = iw * scale;
        const drawH = ih * scale;
        const bottomY = CHAR_FRAME_H - 4;
        const centerX = CHAR_FRAME_W / 2;

        // 4 canlı hareket karesi (idle, walk1, walk2, jump)
        const leanDeg = frame === 1 ? 4.5 : frame === 2 ? -2.5 : frame === 3 ? -6 : 0;
        const bobY = frame === 1 ? -4 : frame === 2 ? 1 : frame === 3 ? -6 : 0;
        const stretchY = frame === 3 ? 1.04 : frame === 2 ? 0.98 : 1;

        ctx.save();
        ctx.translate(centerX, bottomY + bobY);
        ctx.rotate((leanDeg * Math.PI) / 180);
        ctx.scale(1, stretchY);
        ctx.drawImage(sourceImage, -drawW / 2, -drawH, drawW, drawH);
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(10, 22);
        this.drawStylized3DBody(ctx, cfg, frame);
        if (sourceImage) {
          this.drawPhotoHeadAvatar(ctx, cfg, sourceImage, frame);
        } else {
          this.drawDirectional3DHead(ctx, cfg, frame);
        }
        ctx.restore();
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

  private static drawStylized3DBody(
    ctx: CanvasRenderingContext2D,
    cfg: CharacterConfig,
    frame: number,
  ): void {
    const p = cfg.palette;
    const stride = frame === 1 ? 8 : frame === 2 ? -8 : frame === 3 ? 6 : 0;
    const bob = frame === 1 || frame === 2 ? -2 : frame === 3 ? -4 : 0;

    // Sol arkaya dalgalanan atkı / pelerin (yönü net belli eder!)
    const capeWave = frame === 1 ? -3 : frame === 2 ? 3 : frame === 3 ? -5 : 0;
    ctx.fillStyle = cfg.id === 'mirac' ? p.accent : p.secondary;
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(26, 40 + bob);
    ctx.quadraticCurveTo(10, 44 + bob + capeWave, 6, 56 + bob + capeWave);
    ctx.lineTo(19, 58 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Arka bacak & bot
    ctx.fillStyle = p.secondary;
    ctx.beginPath();
    ctx.roundRect(24 - stride, 58 + bob, 9, 14, 4);
    ctx.fill();
    ctx.fillStyle = p.outline;
    ctx.beginPath();
    ctx.roundRect(22 - stride, 68, 15, 9, 4);
    ctx.fill();

    // Ön bacak & bot (sağa bakan burun)
    ctx.fillStyle = p.secondary;
    ctx.beginPath();
    ctx.roundRect(32 + stride, 58 + bob, 9, 14, 4);
    ctx.fill();
    ctx.fillStyle = p.outline;
    ctx.beginPath();
    ctx.roundRect(31 + stride, 68, 16, 9, 4);
    ctx.fill();
    ctx.fillStyle = p.accent;
    ctx.fillRect(34 + stride, 70, 9, 3);

    // 3D gölgeli gövde / tunik
    const bodyGrad = ctx.createLinearGradient(18, 38 + bob, 46, 62 + bob);
    bodyGrad.addColorStop(0, p.secondary);
    bodyGrad.addColorStop(0.45, p.primary);
    bodyGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 2.2;

    if (cfg.id === 'elis_eva' || cfg.id === 'feleksan') {
      ctx.beginPath();
      ctx.moveTo(23, 39 + bob);
      ctx.lineTo(41, 39 + bob);
      ctx.lineTo(48, 63 + bob);
      ctx.lineTo(16, 63 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.accent;
      ctx.fillRect(21, 49 + bob, 22, 4.5);
    } else {
      ctx.beginPath();
      ctx.roundRect(20, 38 + bob, 25, 25, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.arc(36, 48 + bob, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ön kol
    const armAngle = frame === 1 ? -0.55 : frame === 2 ? 0.55 : frame === 3 ? -1.1 : 0.1;
    ctx.save();
    ctx.translate(33, 44 + bob);
    ctx.rotate(armAngle);
    ctx.fillStyle = p.primary;
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-4, 0, 9, 15, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(1, 16, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private static drawPhotoHeadAvatar(
    ctx: CanvasRenderingContext2D,
    cfg: CharacterConfig,
    img: HTMLImageElement | HTMLCanvasElement,
    frame: number,
  ): void {
    const bob = frame === 1 || frame === 2 ? -2 : frame === 3 ? -4 : 0;
    const cx = 33;
    const cy = 23 + bob;
    const radius = 17.5;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    const iw = img.width || 1;
    const ih = img.height || 1;
    const scale = Math.max((radius * 2) / iw, (radius * 2) / ih);
    const sw = iw * scale;
    const sh = ih * scale;
    ctx.drawImage(img, cx - sw / 2, cy - sh * 0.42, sw, sh);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = cfg.palette.accent;
    ctx.stroke();

    if (cfg.id === 'feleksan') {
      this.drawCrown(ctx, cx, cy - radius);
    }
  }

  private static drawDirectional3DHead(
    ctx: CanvasRenderingContext2D,
    cfg: CharacterConfig,
    frame: number,
  ): void {
    const p = cfg.palette;
    const bob = frame === 1 || frame === 2 ? -2 : frame === 3 ? -4 : 0;
    const cx = 33;
    const cy = 24 + bob;
    const hairSwing = frame === 1 ? -2 : frame === 2 ? 2 : frame === 3 ? -4 : 0;

    // Sol arkaya akan saç / atkuyruğu
    ctx.fillStyle = p.hair;
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 2;
    if (cfg.id === 'elis_eva') {
      ctx.beginPath();
      ctx.ellipse(cx - 16, cy + 4 + hairSwing, 10, 7, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (cfg.id === 'feleksan') {
      ctx.beginPath();
      ctx.ellipse(cx - 11, cy + 8 + hairSwing, 12, 16, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 3D küre gölgeli yüz
    const faceG = ctx.createRadialGradient(cx + 6, cy - 4, 3, cx, cy, 18);
    faceG.addColorStop(0, '#fff1e6');
    faceG.addColorStop(0.65, p.skin);
    faceG.addColorStop(1, '#d69e7e');
    ctx.fillStyle = faceG;
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 15.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (cfg.id === 'mirac') {
      const capG = ctx.createLinearGradient(cx - 15, cy - 16, cx + 16, cy - 4);
      capG.addColorStop(0, p.secondary);
      capG.addColorStop(1, p.primary);
      ctx.fillStyle = capG;
      ctx.beginPath();
      ctx.arc(cx - 1, cy - 4, 16, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Sağa öne uzanan şapka siperi!
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.roundRect(cx - 4, cy - 7, 25, 5.5, 3);
      ctx.fill();
      ctx.stroke();
    } else if (cfg.id === 'elis_eva') {
      ctx.fillStyle = p.hair;
      ctx.beginPath();
      ctx.arc(cx - 1, cy - 4, 15.8, Math.PI * 0.92, Math.PI * 1.95);
      ctx.fill();
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - 8);
      ctx.lineTo(cx - 21, cy - 14);
      ctx.lineTo(cx - 20, cy - 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.primary;
      ctx.beginPath();
      ctx.arc(cx - 12, cy - 8, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.hair;
      ctx.beginPath();
      ctx.arc(cx - 1, cy - 4, 15.8, Math.PI * 0.92, Math.PI * 1.95);
      ctx.fill();
      this.drawCrown(ctx, cx, cy - 14);
    }

    // 3/4 sağa kaydırılmış ifadeli gözler
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(cx + 3, cy - 1, 2.5, 3.5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 10.5, cy - 1, 2.2, 3.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + 3.8, cy - 2.2, 1.1, 0, Math.PI * 2);
    ctx.arc(cx + 11.2, cy - 2.2, 1.0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(244, 114, 182, 0.5)';
    ctx.beginPath();
    ctx.arc(cx - 1.5, cy + 4.5, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(cx + 7.5, cy + 4, 4.2, 0.25, Math.PI * 0.85);
    ctx.stroke();
  }

  private static drawCrown(ctx: CanvasRenderingContext2D, cx: number, bottomY: number): void {
    const cg = ctx.createLinearGradient(cx - 11, bottomY - 14, cx + 11, bottomY);
    cg.addColorStop(0, '#fef08a');
    cg.addColorStop(0.55, '#facc15');
    cg.addColorStop(1, '#d97706');
    ctx.fillStyle = cg;
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - 10, bottomY);
    ctx.lineTo(cx - 12, bottomY - 11);
    ctx.lineTo(cx - 3, bottomY - 5);
    ctx.lineTo(cx + 1, bottomY - 14);
    ctx.lineTo(cx + 5, bottomY - 5);
    ctx.lineTo(cx + 12, bottomY - 11);
    ctx.lineTo(cx + 10, bottomY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.arc(cx + 1, bottomY - 5, 2.2, 0, Math.PI * 2);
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
          frameRate: 10,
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

    if (!scene.anims.exists('boss_walk')) {
      scene.anims.create({
        key: 'boss_walk',
        frames: [
          { key: 'boss_shadow_king', frame: 0 },
          { key: 'boss_shadow_king', frame: 1 },
        ],
        frameRate: 4,
        repeat: -1,
      });
    }
    if (!scene.anims.exists('boss_hurt')) {
      scene.anims.create({
        key: 'boss_hurt',
        frames: [{ key: 'boss_shadow_king', frame: 2 }],
        frameRate: 1,
        repeat: 0,
      });
    }
  }
}
