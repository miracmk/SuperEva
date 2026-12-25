import * as THREE from 'three';
import type { ThemeId } from '../levels/LevelTypes';

export interface ThemeGroundMaterials {
  top: THREE.MeshStandardMaterial;
  body: THREE.MeshStandardMaterial;
}

export interface PropMaterials {
  runeBlock: THREE.MeshStandardMaterial;
  starCube: THREE.MeshStandardMaterial;
  crumble: THREE.MeshStandardMaterial;
  hoverDeck: THREE.MeshStandardMaterial;
  hoverGlow: THREE.MeshStandardMaterial;
  bounceBase: THREE.MeshStandardMaterial;
  bouncePad: THREE.MeshStandardMaterial;
  goldCoin: THREE.MeshStandardMaterial;
  spike: THREE.MeshStandardMaterial;
  portalArch: THREE.MeshStandardMaterial;
  portalVortex: THREE.MeshStandardMaterial;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Failed to create 2D context for PBR texture');
  return [c, ctx];
}

function finishTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class PBRTextures {
  private static groundCache = new Map<ThemeId, ThemeGroundMaterials>();
  private static propCache: PropMaterials | null = null;
  private static faceTexCache = new Map<string, Promise<THREE.CanvasTexture | null>>();

  public static getThemeGroundMaterials(theme: ThemeId): ThemeGroundMaterials {
    const cached = this.groundCache.get(theme);
    if (cached) return cached;

    const mats = this.createThemeGround(theme);
    this.groundCache.set(theme, mats);
    return mats;
  }

  private static createThemeGround(theme: ThemeId): ThemeGroundMaterials {
    const rand = seededRand(theme.charCodeAt(0) * 997 + 41);

    // TOP CRUST
    const [topC, tCtx] = makeCanvas(512, 512);
    const [topB, tbCtx] = makeCanvas(512, 512);

    if (theme === 'meadow') {
      tCtx.fillStyle = '#22a84a';
      tCtx.fillRect(0, 0, 512, 512);
      tbCtx.fillStyle = '#707070';
      tbCtx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 1600; i += 1) {
        const x = rand() * 512;
        const y = rand() * 512;
        const len = 8 + rand() * 14;
        const shade = rand();
        tCtx.strokeStyle = shade > 0.65 ? '#4ade80' : shade > 0.3 ? '#16a34a' : '#15803d';
        tCtx.lineWidth = 2 + rand() * 2;
        tCtx.beginPath();
        tCtx.moveTo(x, y);
        tCtx.lineTo(x + (rand() - 0.5) * 6, y - len);
        tCtx.stroke();
        tbCtx.strokeStyle = shade > 0.5 ? '#c8c8c8' : '#505050';
        tbCtx.lineWidth = 2;
        tbCtx.beginPath();
        tbCtx.moveTo(x, y);
        tbCtx.lineTo(x, y - len * 0.8);
        tbCtx.stroke();
      }
    } else if (theme === 'cave') {
      tCtx.fillStyle = '#334155';
      tCtx.fillRect(0, 0, 512, 512);
      tbCtx.fillStyle = '#686868';
      tbCtx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 420; i += 1) {
        const x = rand() * 512;
        const y = rand() * 512;
        const r = 6 + rand() * 20;
        tCtx.fillStyle = rand() > 0.88 ? '#22d3ee' : rand() > 0.5 ? '#475569' : '#1e293b';
        tCtx.beginPath();
        tCtx.ellipse(x, y, r, r * 0.6, rand() * Math.PI, 0, Math.PI * 2);
        tCtx.fill();
        tbCtx.fillStyle = rand() > 0.5 ? '#b4b4b4' : '#404040';
        tbCtx.beginPath();
        tbCtx.ellipse(x, y, r * 0.8, r * 0.5, 0, 0, Math.PI * 2);
        tbCtx.fill();
      }
    } else if (theme === 'sky') {
      const grad = tCtx.createLinearGradient(0, 0, 512, 512);
      grad.addColorStop(0, '#f8fafc');
      grad.addColorStop(0.5, '#e0f2fe');
      grad.addColorStop(1, '#ffffff');
      tCtx.fillStyle = grad;
      tCtx.fillRect(0, 0, 512, 512);
      tbCtx.fillStyle = '#888888';
      tbCtx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 180; i += 1) {
        const x = rand() * 512;
        const y = rand() * 512;
        const r = 14 + rand() * 30;
        tCtx.fillStyle = 'rgba(255,255,255,0.45)';
        tCtx.beginPath();
        tCtx.arc(x, y, r, 0, Math.PI * 2);
        tCtx.fill();
        tbCtx.fillStyle = 'rgba(210,210,210,0.45)';
        tbCtx.beginPath();
        tbCtx.arc(x, y, r, 0, Math.PI * 2);
        tbCtx.fill();
      }
    } else {
      tCtx.fillStyle = '#475569';
      tCtx.fillRect(0, 0, 512, 512);
      tbCtx.fillStyle = '#808088';
      tbCtx.fillRect(0, 0, 512, 512);
      for (let row = 0; row < 8; row += 1) {
        const y = row * 64;
        const offset = (row % 2) * 32;
        for (let col = -1; col < 5; col += 1) {
          const x = col * 128 + offset;
          const v = 64 + Math.floor(rand() * 28);
          tCtx.fillStyle = `rgb(${v},${v + 6},${v + 16})`;
          tCtx.fillRect(x + 3, y + 3, 122, 58);
          tbCtx.fillStyle = '#c8c8c8';
          tbCtx.fillRect(x + 4, y + 4, 120, 56);
        }
      }
    }

    // BODY CLIFF / MASONRY
    const [bodyC, bCtx] = makeCanvas(512, 512);
    const [bodyB, bbCtx] = makeCanvas(512, 512);

    if (theme === 'meadow') {
      bCtx.fillStyle = '#7c431f';
      bCtx.fillRect(0, 0, 512, 512);
      bbCtx.fillStyle = '#7a7a7a';
      bbCtx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 650; i += 1) {
        const x = rand() * 512;
        const y = rand() * 512;
        const r = 4 + rand() * 18;
        const pick = rand();
        bCtx.fillStyle = pick > 0.72 ? '#9a5b32' : pick > 0.35 ? '#6b3719' : '#572b12';
        bCtx.beginPath();
        bCtx.ellipse(x, y, r * 1.4, r * 0.75, (rand() - 0.5) * 0.4, 0, Math.PI * 2);
        bCtx.fill();
        bbCtx.fillStyle = pick > 0.5 ? '#c4c4c4' : '#3a3a3a';
        bbCtx.beginPath();
        bbCtx.ellipse(x, y, r * 1.3, r * 0.7, 0, 0, Math.PI * 2);
        bbCtx.fill();
      }
      // Subtle horizontal rock strata
      for (let s = 0; s < 10; s += 1) {
        bCtx.fillStyle = 'rgba(42, 20, 8, 0.2)';
        bCtx.fillRect(0, s * 52, 512, 10 + rand() * 8);
      }
    } else if (theme === 'cave') {
      bCtx.fillStyle = '#1e293b';
      bCtx.fillRect(0, 0, 512, 512);
      bbCtx.fillStyle = '#707070';
      bbCtx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 500; i += 1) {
        const x = rand() * 512;
        const y = rand() * 512;
        const w = 14 + rand() * 44;
        const h = 10 + rand() * 28;
        bCtx.fillStyle = rand() > 0.92 ? '#0891b2' : rand() > 0.5 ? '#334155' : '#0f172a';
        bCtx.beginPath();
        bCtx.roundRect(x, y, w, h, 5);
        bCtx.fill();
        bbCtx.fillStyle = rand() > 0.5 ? '#b8b8b8' : '#323232';
        bbCtx.beginPath();
        bbCtx.roundRect(x, y, w, h, 5);
        bbCtx.fill();
      }
    } else if (theme === 'sky') {
      const grad = bCtx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, '#bae6fd');
      grad.addColorStop(1, '#38bdf8');
      bCtx.fillStyle = grad;
      bCtx.fillRect(0, 0, 512, 512);
      bbCtx.fillStyle = '#909090';
      bbCtx.fillRect(0, 0, 512, 512);
      for (let x = 0; x < 512; x += 64) {
        bCtx.fillStyle = 'rgba(255,255,255,0.22)';
        bCtx.fillRect(x, 0, 22, 512);
        bbCtx.fillStyle = '#d4d4d4';
        bbCtx.fillRect(x, 0, 22, 512);
      }
    } else {
      bCtx.fillStyle = '#18181b';
      bCtx.fillRect(0, 0, 512, 512);
      bbCtx.fillStyle = '#202020';
      bbCtx.fillRect(0, 0, 512, 512);
      for (let row = 0; row < 8; row += 1) {
        const y = row * 64;
        const offset = (row % 2) * 48;
        for (let col = -1; col < 6; col += 1) {
          const x = col * 96 + offset;
          const v = 38 + Math.floor(rand() * 24);
          bCtx.fillStyle = `rgb(${v},${v + 2},${v + 10})`;
          bCtx.fillRect(x + 3, y + 3, 90, 58);
          bCtx.fillStyle = 'rgba(255,255,255,0.06)';
          bCtx.fillRect(x + 3, y + 3, 90, 8);
          bbCtx.fillStyle = '#cfcfcf';
          bbCtx.fillRect(x + 4, y + 4, 88, 56);
        }
      }
    }

    const topMat = new THREE.MeshStandardMaterial({
      map: finishTexture(topC, true, 2, 1),
      bumpMap: finishTexture(topB, false, 2, 1),
      bumpScale: theme === 'sky' ? 0.04 : 0.14,
      roughness: theme === 'cave' ? 0.35 : theme === 'sky' ? 0.25 : 0.72,
      metalness: theme === 'cave' ? 0.25 : theme === 'castle' ? 0.2 : 0.05,
    });

    const bodyMat = new THREE.MeshStandardMaterial({
      map: finishTexture(bodyC, true, 2, 1),
      bumpMap: finishTexture(bodyB, false, 2, 1),
      bumpScale: 0.2,
      roughness: theme === 'sky' ? 0.4 : 0.85,
      metalness: theme === 'castle' || theme === 'cave' ? 0.18 : 0.04,
    });

    return { top: topMat, body: bodyMat };
  }

  public static getPropMaterials(): PropMaterials {
    if (this.propCache) return this.propCache;

    // Rune Crystal Block texture
    const [rc, rCtx] = makeCanvas(256, 256);
    const rg = rCtx.createLinearGradient(0, 0, 256, 256);
    rg.addColorStop(0, '#a78bfa');
    rg.addColorStop(0.5, '#6d28d9');
    rg.addColorStop(1, '#312e81');
    rCtx.fillStyle = rg;
    rCtx.fillRect(0, 0, 256, 256);
    rCtx.strokeStyle = '#ddd6fe';
    rCtx.lineWidth = 14;
    rCtx.strokeRect(12, 12, 232, 232);
    rCtx.strokeStyle = '#ffffff';
    rCtx.lineWidth = 10;
    rCtx.beginPath();
    rCtx.moveTo(128, 52);
    rCtx.lineTo(196, 128);
    rCtx.lineTo(128, 204);
    rCtx.lineTo(60, 128);
    rCtx.closePath();
    rCtx.stroke();

    // Star Treasure Cube texture
    const [sc, sCtx] = makeCanvas(256, 256);
    const sg = sCtx.createLinearGradient(0, 0, 256, 256);
    sg.addColorStop(0, '#f472b6');
    sg.addColorStop(0.5, '#facc15');
    sg.addColorStop(1, '#db2777');
    sCtx.fillStyle = sg;
    sCtx.fillRect(0, 0, 256, 256);
    sCtx.fillStyle = '#1e1b4b';
    sCtx.fillRect(28, 28, 200, 200);
    sCtx.strokeStyle = '#fef08a';
    sCtx.lineWidth = 12;
    sCtx.strokeRect(14, 14, 228, 228);
    sCtx.fillStyle = '#fef08a';
    sCtx.beginPath();
    let rot = (Math.PI / 2) * 3;
    for (let i = 0; i < 5; i += 1) {
      sCtx.lineTo(128 + Math.cos(rot) * 68, 128 + Math.sin(rot) * 68);
      rot += Math.PI / 5;
      sCtx.lineTo(128 + Math.cos(rot) * 30, 128 + Math.sin(rot) * 30);
      rot += Math.PI / 5;
    }
    sCtx.closePath();
    sCtx.fill();

    // Crumbling cracked stone texture
    const [cc, cCtx] = makeCanvas(256, 256);
    cCtx.fillStyle = '#d97706';
    cCtx.fillRect(0, 0, 256, 256);
    cCtx.fillStyle = '#b45309';
    cCtx.fillRect(0, 130, 256, 126);
    cCtx.strokeStyle = '#451a03';
    cCtx.lineWidth = 10;
    cCtx.beginPath();
    cCtx.moveTo(64, 0);
    cCtx.lineTo(92, 110);
    cCtx.lineTo(68, 256);
    cCtx.moveTo(192, 0);
    cCtx.lineTo(164, 96);
    cCtx.lineTo(205, 256);
    cCtx.stroke();

    this.propCache = {
      runeBlock: new THREE.MeshStandardMaterial({
        map: finishTexture(rc, true),
        emissive: new THREE.Color('#4c1d95'),
        emissiveIntensity: 0.35,
        roughness: 0.25,
        metalness: 0.35,
      }),
      starCube: new THREE.MeshStandardMaterial({
        map: finishTexture(sc, true),
        emissive: new THREE.Color('#a21caf'),
        emissiveIntensity: 0.28,
        roughness: 0.22,
        metalness: 0.55,
      }),
      crumble: new THREE.MeshStandardMaterial({
        map: finishTexture(cc, true),
        roughness: 0.85,
        metalness: 0.1,
      }),
      hoverDeck: new THREE.MeshStandardMaterial({
        color: '#0ea5e9',
        emissive: new THREE.Color('#0369a1'),
        emissiveIntensity: 0.25,
        roughness: 0.22,
        metalness: 0.72,
      }),
      hoverGlow: new THREE.MeshStandardMaterial({
        color: '#7dd3fc',
        emissive: new THREE.Color('#38bdf8'),
        emissiveIntensity: 1.4,
        roughness: 0.2,
      }),
      bounceBase: new THREE.MeshStandardMaterial({
        color: '#1e1b4b',
        roughness: 0.4,
        metalness: 0.6,
      }),
      bouncePad: new THREE.MeshStandardMaterial({
        color: '#ec4899',
        emissive: new THREE.Color('#be185d'),
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.35,
      }),
      goldCoin: new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: new THREE.Color('#ca8a04'),
        emissiveIntensity: 0.35,
        roughness: 0.15,
        metalness: 0.9,
      }),
      spike: new THREE.MeshStandardMaterial({
        color: '#e11d48',
        emissive: new THREE.Color('#881337'),
        emissiveIntensity: 0.45,
        roughness: 0.2,
        metalness: 0.65,
      }),
      portalArch: new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: new THREE.Color('#b45309'),
        emissiveIntensity: 0.3,
        roughness: 0.2,
        metalness: 0.85,
      }),
      portalVortex: new THREE.MeshStandardMaterial({
        color: '#a855f7',
        emissive: new THREE.Color('#7c3aed'),
        emissiveIntensity: 1.35,
        roughness: 0.15,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      }),
    };
    return this.propCache;
  }

  /**
   * Elis Eva'nın lacivert "FİNAL EST. 1980 SCHOOLS" hoodie ön dokusu.
   */
  public static createElisHoodieTexture(): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#14213d';
    ctx.fillRect(0, 0, 512, 512);
    // Kumaş yumuşak gölge
    const g = ctx.createRadialGradient(256, 200, 40, 256, 256, 300);
    g.addColorStop(0, 'rgba(255,255,255,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 74px Georgia, serif';
    ctx.fillText('FİNAL', 256, 200);
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.fillText('EST. 1980', 256, 255);
    ctx.font = 'bold 46px Georgia, serif';
    ctx.fillText('SCHOOLS', 256, 315);

    // Alt cep
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(140, 355, 232, 110, 18);
    ctx.stroke();

    return finishTexture(c, true);
  }

  /**
   * Elis Eva'nın kırmızı-mavi ekose kapüşon dokusu.
   */
  public static createPlaidTexture(): THREE.CanvasTexture {
    const [c, ctx] = makeCanvas(128, 128);
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 24, 128, 24);
    ctx.fillRect(0, 88, 128, 24);
    ctx.fillStyle = 'rgba(220,38,38,0.75)';
    ctx.fillRect(24, 0, 24, 128);
    ctx.fillRect(88, 0, 24, 128);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 34, 128, 3);
    ctx.fillRect(34, 0, 3, 128);
    return finishTexture(c, true, 1, 1);
  }

  /**
   * Karakterin gerçek yüz fotoğrafını (`./assets/characters/*.png`) yükler
   * ve 3D kafa küresinin ön yüzüne sığacak yumuşak portre dokusuna dönüştürür.
   */
  public static loadFacePortraitTexture(imagePath: string): Promise<THREE.CanvasTexture | null> {
    const existing = this.faceTexCache.get(imagePath);
    if (existing) return existing;

    const promise = new Promise<THREE.CanvasTexture | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const [c, ctx] = makeCanvas(256, 256);
          ctx.fillStyle = '#e8bda0';
          ctx.fillRect(0, 0, 256, 256);
          const cropSize = Math.min(img.width, img.height) * 0.44;
          const sx = Math.max(0, (img.width - cropSize) * 0.56);
          const sy = Math.max(0, img.height * 0.01);
          ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, 256, 256);
          const tex = new THREE.CanvasTexture(c);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.needsUpdate = true;
          resolve(tex);
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = imagePath;
    });

    this.faceTexCache.set(imagePath, promise);
    return promise;
  }
}
