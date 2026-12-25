import { Color3, DynamicTexture, StandardMaterial, Texture } from '@babylonjs/core';
import type { Scene } from '@babylonjs/core';
import type { ThemeId } from '../levels/LevelTypes';

export interface ThemeGroundMats {
  top: StandardMaterial;
  body: StandardMaterial;
  bridgeWood: StandardMaterial;
  stoneTrim: StandardMaterial;
}

export interface WorldPropMats {
  runeBlock: StandardMaterial;
  starCube: StandardMaterial;
  crumble: StandardMaterial;
  hoverDeck: StandardMaterial;
  hoverGlow: StandardMaterial;
  bounceBase: StandardMaterial;
  bouncePad: StandardMaterial;
  goldCoin: StandardMaterial;
  spike: StandardMaterial;
  portalArch: StandardMaterial;
  portalVortex: StandardMaterial;
  waterfall: StandardMaterial;
  sunbeam: StandardMaterial;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeDynTex(
  name: string,
  size: number,
  scene: Scene,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  uScale = 1,
  vScale = 1,
): DynamicTexture {
  const dt = new DynamicTexture(name, size, scene, true);
  const ctx = dt.getContext() as unknown as CanvasRenderingContext2D;
  draw(ctx, size);
  dt.wrapU = Texture.WRAP_ADDRESSMODE;
  dt.wrapV = Texture.WRAP_ADDRESSMODE;
  dt.uScale = uScale;
  dt.vScale = vScale;
  dt.update(false);
  return dt;
}

/**
 * Konsept C (Antik Taş Kalıntılar, Ahşap Köprü, Akan Şelale, Parlayan Kristaller)
 * için yüksek çözünürlüklü 512x512 prosedürel PBR dokular.
 */
export class TexturesBabylon {
  public static createThemeGround(scene: Scene, theme: ThemeId): ThemeGroundMats {
    const rand = seededRand(theme.charCodeAt(0) * 1009 + 77);

    // 1. TOP CRUST
    const topAlbedo = makeDynTex(
      `top_alb_${theme}`,
      512,
      scene,
      (ctx, s) => {
        if (theme === 'meadow') {
          ctx.fillStyle = '#2d8a3e';
          ctx.fillRect(0, 0, s, s);
          for (let i = 0; i < 1900; i += 1) {
            const x = rand() * s;
            const y = rand() * s;
            const l = 8 + rand() * 14;
            const pick = rand();
            ctx.strokeStyle = pick > 0.68 ? '#65d65c' : pick > 0.3 ? '#38a143' : '#1f6e2d';
            ctx.lineWidth = 2 + rand() * 2;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + (rand() - 0.5) * 6, y - l);
            ctx.stroke();
          }
          // Küçük kır çiçekleri
          for (let i = 0; i < 26; i += 1) {
            ctx.fillStyle = i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#ffffff' : '#fbcfe8';
            ctx.beginPath();
            ctx.arc(rand() * s, rand() * s, 3 + rand() * 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (theme === 'cave') {
          ctx.fillStyle = '#263345';
          ctx.fillRect(0, 0, s, s);
          for (let i = 0; i < 360; i += 1) {
            ctx.fillStyle = rand() > 0.86 ? '#22d3ee' : rand() > 0.45 ? '#3b4f68' : '#182230';
            ctx.beginPath();
            ctx.ellipse(rand() * s, rand() * s, 8 + rand() * 22, 5 + rand() * 12, rand() * 3, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (theme === 'sky') {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(0, 0, s, s);
          for (let i = 0; i < 160; i += 1) {
            ctx.fillStyle = rand() > 0.5 ? '#e0f2fe' : '#ffffff';
            ctx.beginPath();
            ctx.arc(rand() * s, rand() * s, 14 + rand() * 30, 0, Math.PI * 2);
            ctx.fill();
          }
          // Altın tapınak çizgisi
          ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
          ctx.fillRect(0, s - 28, s, 10);
        } else {
          ctx.fillStyle = '#334155';
          ctx.fillRect(0, 0, s, s);
          for (let r = 0; r < 8; r += 1) {
            const off = (r % 2) * 32;
            for (let c = -1; c < 5; c += 1) {
              const v = 54 + Math.floor(rand() * 28);
              ctx.fillStyle = `rgb(${v},${v + 5},${v + 12})`;
              ctx.fillRect(c * 128 + off + 3, r * 64 + 3, 122, 58);
            }
          }
        }
      },
      2,
      1,
    );

    const topMat = new StandardMaterial(`top_mat_${theme}`, scene);
    topMat.diffuseTexture = topAlbedo;
    topMat.specularColor = new Color3(0.18, 0.2, 0.22);
    topMat.roughness = theme === 'sky' ? 0.3 : 0.72;

    // 2. CLIFF / ANCIENT RUIN STONE BODY (Konsept C yosunlu antik taşlar!)
    const bodyAlbedo = makeDynTex(
      `body_alb_${theme}`,
      512,
      scene,
      (ctx, s) => {
        if (theme === 'meadow') {
          ctx.fillStyle = '#5c5548';
          ctx.fillRect(0, 0, s, s);
          // Yontulmuş antik taş bloklar
          for (let row = 0; row < 6; row += 1) {
            const y = row * 86;
            const off = (row % 2) * 52;
            for (let col = -1; col < 5; col += 1) {
              const x = col * 128 + off;
              const shade = 82 + Math.floor(rand() * 42);
              ctx.fillStyle = `rgb(${shade + 14},${shade + 8},${shade - 6})`;
              ctx.beginPath();
              ctx.roundRect(x + 4, y + 4, 120, 78, 8);
              ctx.fill();
              // Üst ışık
              ctx.fillStyle = 'rgba(255,248,220,0.16)';
              ctx.fillRect(x + 8, y + 6, 112, 10);
              // Çatlak / yosun
              if (rand() > 0.45) {
                ctx.fillStyle = 'rgba(74, 168, 72, 0.48)';
                ctx.beginPath();
                ctx.ellipse(x + 28 + rand() * 64, y + 10, 18 + rand() * 20, 9, 0, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        } else if (theme === 'cave') {
          ctx.fillStyle = '#141d2e';
          ctx.fillRect(0, 0, s, s);
          for (let i = 0; i < 420; i += 1) {
            ctx.fillStyle = rand() > 0.9 ? '#06b6d4' : rand() > 0.45 ? '#263449' : '#0f172a';
            ctx.beginPath();
            ctx.roundRect(rand() * s, rand() * s, 16 + rand() * 52, 12 + rand() * 34, 6);
            ctx.fill();
          }
        } else if (theme === 'sky') {
          const g = ctx.createLinearGradient(0, 0, 0, s);
          g.addColorStop(0, '#e2e8f0');
          g.addColorStop(1, '#64748b');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, s, s);
          for (let x = 0; x < s; x += 64) {
            ctx.fillStyle = 'rgba(255,255,255,0.28)';
            ctx.fillRect(x, 0, 20, s);
            ctx.fillStyle = 'rgba(15,23,42,0.14)';
            ctx.fillRect(x + 20, 0, 12, s);
          }
        } else {
          ctx.fillStyle = '#18181b';
          ctx.fillRect(0, 0, s, s);
          for (let r = 0; r < 8; r += 1) {
            const off = (r % 2) * 48;
            for (let c = -1; c < 6; c += 1) {
              const v = 34 + Math.floor(rand() * 24);
              ctx.fillStyle = `rgb(${v},${v + 2},${v + 8})`;
              ctx.fillRect(c * 96 + off + 3, r * 64 + 3, 90, 58);
              if (rand() > 0.88) {
                ctx.strokeStyle = 'rgba(234,88,12,0.55)';
                ctx.lineWidth = 2.5;
                ctx.strokeRect(c * 96 + off + 3, r * 64 + 3, 90, 58);
              }
            }
          }
        }
      },
      2,
      1,
    );

    const bodyBump = makeDynTex(
      `body_bump_${theme}`,
      512,
      scene,
      (ctx, s) => {
        ctx.fillStyle = '#505050';
        ctx.fillRect(0, 0, s, s);
        for (let r = 0; r < 6; r += 1) {
          const off = (r % 2) * 52;
          for (let c = -1; c < 5; c += 1) {
            ctx.fillStyle = '#d4d4d4';
            ctx.beginPath();
            ctx.roundRect(c * 128 + off + 6, r * 86 + 6, 116, 74, 8);
            ctx.fill();
          }
        }
      },
      2,
      1,
    );

    const bodyMat = new StandardMaterial(`body_mat_${theme}`, scene);
    bodyMat.diffuseTexture = bodyAlbedo;
    bodyMat.bumpTexture = bodyBump;
    bodyMat.bumpTexture.level = 0.7;
    bodyMat.specularColor = new Color3(0.15, 0.15, 0.18);

    // 3. WEATHERED WOODEN PLANK BRIDGE (Konsept C köprü tahtaları!)
    const woodTex = makeDynTex(
      `wood_bridge_${theme}`,
      512,
      scene,
      (ctx, s) => {
        ctx.fillStyle = '#3f2718';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 8; i += 1) {
          const x = i * 64;
          const v = Math.floor(rand() * 24);
          ctx.fillStyle = `rgb(${128 + v},${84 + Math.floor(v * 0.7)},${48 + Math.floor(v * 0.4)})`;
          ctx.fillRect(x + 3, 2, 58, s - 4);
          ctx.fillStyle = 'rgba(255,235,205,0.12)';
          ctx.fillRect(x + 8, 2, 10, s - 4);
          ctx.fillStyle = 'rgba(30,15,5,0.45)';
          ctx.beginPath();
          ctx.arc(x + 14, 24, 4, 0, Math.PI * 2);
          ctx.arc(x + 50, 24, 4, 0, Math.PI * 2);
          ctx.arc(x + 14, s - 24, 4, 0, Math.PI * 2);
          ctx.arc(x + 50, s - 24, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      2,
      1,
    );
    const bridgeWood = new StandardMaterial(`bridge_wood_${theme}`, scene);
    bridgeWood.diffuseTexture = woodTex;
    bridgeWood.specularColor = new Color3(0.22, 0.16, 0.1);

    const stoneTrim = new StandardMaterial(`stone_trim_${theme}`, scene);
    stoneTrim.diffuseColor =
      theme === 'castle'
        ? Color3.FromHexString('#475569')
        : theme === 'sky'
          ? Color3.FromHexString('#e2e8f0')
          : Color3.FromHexString('#8f8b7e');
    stoneTrim.specularColor = new Color3(0.18, 0.18, 0.18);

    return { top: topMat, body: bodyMat, bridgeWood, stoneTrim };
  }

  public static createPropMaterials(scene: Scene): WorldPropMats {
    const runeTex = makeDynTex('rune_blk', 256, scene, (ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, s, s);
      g.addColorStop(0, '#a78bfa');
      g.addColorStop(0.5, '#6d28d9');
      g.addColorStop(1, '#312e81');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#e0e7ff';
      ctx.lineWidth = 14;
      ctx.strokeRect(12, 12, s - 24, s - 24);
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(s / 2, 48);
      ctx.lineTo(s - 56, s / 2);
      ctx.lineTo(s / 2, s - 48);
      ctx.lineTo(56, s / 2);
      ctx.closePath();
      ctx.stroke();
    });
    const runeBlock = new StandardMaterial('runeBlock', scene);
    runeBlock.diffuseTexture = runeTex;
    runeBlock.emissiveColor = new Color3(0.32, 0.14, 0.58);

    const starCubeTex = makeDynTex('star_cube', 256, scene, (ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, s, s);
      g.addColorStop(0, '#f472b6');
      g.addColorStop(0.5, '#facc15');
      g.addColorStop(1, '#db2777');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(28, 28, s - 56, s - 56);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      let rot = (Math.PI / 2) * 3;
      for (let i = 0; i < 5; i += 1) {
        ctx.lineTo(128 + Math.cos(rot) * 68, 128 + Math.sin(rot) * 68);
        rot += Math.PI / 5;
        ctx.lineTo(128 + Math.cos(rot) * 30, 128 + Math.sin(rot) * 30);
        rot += Math.PI / 5;
      }
      ctx.closePath();
      ctx.fill();
    });
    const starCube = new StandardMaterial('starCube', scene);
    starCube.diffuseTexture = starCubeTex;
    starCube.emissiveColor = new Color3(0.45, 0.25, 0.1);

    const crumbleTex = makeDynTex('crumble_tex', 256, scene, (ctx, s) => {
      ctx.fillStyle = '#b45309';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(0, 0, s, 120);
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(64, 0);
      ctx.lineTo(94, 110);
      ctx.lineTo(66, s);
      ctx.moveTo(190, 0);
      ctx.lineTo(162, 102);
      ctx.lineTo(205, s);
      ctx.stroke();
    });
    const crumble = new StandardMaterial('crumble', scene);
    crumble.diffuseTexture = crumbleTex;

    const hoverDeck = new StandardMaterial('hoverDeck', scene);
    hoverDeck.diffuseColor = Color3.FromHexString('#0ea5e9');
    hoverDeck.emissiveColor = Color3.FromHexString('#0369a1');
    hoverDeck.specularColor = new Color3(0.7, 0.9, 1);

    const hoverGlow = new StandardMaterial('hoverGlow', scene);
    hoverGlow.diffuseColor = Color3.FromHexString('#7dd3fc');
    hoverGlow.emissiveColor = Color3.FromHexString('#38bdf8');

    const bounceBase = new StandardMaterial('bounceBase', scene);
    bounceBase.diffuseColor = Color3.FromHexString('#1e1b4b');

    const bouncePad = new StandardMaterial('bouncePad', scene);
    bouncePad.diffuseColor = Color3.FromHexString('#ec4899');
    bouncePad.emissiveColor = Color3.FromHexString('#be185d');

    const goldCoin = new StandardMaterial('goldCoin', scene);
    goldCoin.diffuseColor = Color3.FromHexString('#facc15');
    goldCoin.emissiveColor = Color3.FromHexString('#ca8a04');
    goldCoin.specularColor = new Color3(1, 0.95, 0.65);

    const spike = new StandardMaterial('spike', scene);
    spike.diffuseColor = Color3.FromHexString('#e11d48');
    spike.emissiveColor = Color3.FromHexString('#881337');

    const portalArch = new StandardMaterial('portalArch', scene);
    portalArch.diffuseColor = Color3.FromHexString('#d6c9a5');
    portalArch.emissiveColor = new Color3(0.18, 0.14, 0.08);

    const portalVortex = new StandardMaterial('portalVortex', scene);
    portalVortex.diffuseColor = Color3.FromHexString('#fef08a');
    portalVortex.emissiveColor = Color3.FromHexString('#f59e0b');
    portalVortex.alpha = 0.88;
    portalVortex.backFaceCulling = false;

    // Animated Waterfall Foam Texture (UV scroll yapılır!)
    const wfTex = makeDynTex(
      'waterfall_tex',
      256,
      scene,
      (ctx, s) => {
        const g = ctx.createLinearGradient(0, 0, s, 0);
        g.addColorStop(0, 'rgba(186,230,253,0.45)');
        g.addColorStop(0.5, 'rgba(240,249,255,0.92)');
        g.addColorStop(1, 'rgba(125,211,252,0.5)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 42; i += 1) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.75)' : 'rgba(56,189,248,0.45)';
          const x = (i * 37) % s;
          const y = (i * 61) % s;
          ctx.fillRect(x, y, 8 + (i % 6), 34 + (i % 38));
        }
      },
      1,
      2,
    );
    const waterfall = new StandardMaterial('waterfall_mat', scene);
    waterfall.diffuseTexture = wfTex;
    waterfall.emissiveTexture = wfTex;
    waterfall.emissiveColor = new Color3(0.75, 0.92, 1);
    waterfall.alpha = 0.82;
    waterfall.backFaceCulling = false;

    // Altın Hacimsel Güneş Işını (God-Ray)
    const rayTex = makeDynTex('sunbeam_tex', 256, scene, (ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, 'rgba(254, 249, 195, 0.36)');
      g.addColorStop(0.65, 'rgba(254, 240, 138, 0.14)');
      g.addColorStop(1, 'rgba(254, 240, 138, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    });
    const sunbeam = new StandardMaterial('sunbeam_mat', scene);
    sunbeam.diffuseTexture = rayTex;
    sunbeam.emissiveTexture = rayTex;
    sunbeam.emissiveColor = new Color3(1, 0.94, 0.68);
    sunbeam.alpha = 0.24;
    sunbeam.disableLighting = true;
    sunbeam.backFaceCulling = false;
    sunbeam.alphaMode = 2; // ALPHA_ADD

    return {
      runeBlock,
      starCube,
      crumble,
      hoverDeck,
      hoverGlow,
      bounceBase,
      bouncePad,
      goldCoin,
      spike,
      portalArch,
      portalVortex,
      waterfall,
      sunbeam,
    };
  }
}
