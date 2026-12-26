import { Color3, DynamicTexture, PBRMaterial, Texture } from '@babylonjs/core';
import type { Scene } from '@babylonjs/core';
import type { ThemeId } from '../levels/LevelTypes';

export interface ThemeGroundMats {
  top: PBRMaterial;
  body: PBRMaterial;
  bridgeWood: PBRMaterial;
  stoneTrim: PBRMaterial;
  brickTrim: PBRMaterial;
  trunk: PBRMaterial;
  foliageDark: PBRMaterial;
  foliageMid: PBRMaterial;
  foliageBright: PBRMaterial;
}

export interface WorldPropMats {
  runeBlock: PBRMaterial;
  starCubeFrame: PBRMaterial;
  starCubeCore: PBRMaterial;
  crumble: PBRMaterial;
  hoverDeck: PBRMaterial;
  hoverGlow: PBRMaterial;
  bounceBase: PBRMaterial;
  bouncePad: PBRMaterial;
  bounceSpring: PBRMaterial;
  goldCoin: PBRMaterial;
  spike: PBRMaterial;
  portalArch: PBRMaterial;
  portalVortex: PBRMaterial;
  waterfall: PBRMaterial;
  waterfallFoamRing: PBRMaterial;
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
  hasAlpha = false,
): DynamicTexture {
  const dt = new DynamicTexture(name, size, scene, true);
  const ctx = dt.getContext() as unknown as CanvasRenderingContext2D;
  draw(ctx, size);
  dt.hasAlpha = hasAlpha;
  dt.wrapU = Texture.WRAP_ADDRESSMODE;
  dt.wrapV = Texture.WRAP_ADDRESSMODE;
  dt.uScale = uScale;
  dt.vScale = vScale;
  dt.update(false);
  return dt;
}

function loadPbrMap(file: string, scene: Scene, uScale = 1, vScale = 1): Texture {
  const tex = new Texture(`./assets/env/tex/${file}`, scene);
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.uScale = uScale;
  tex.vScale = vScale;
  return tex;
}

/**
 * SuperEva v5.0 — Konsept A 1:1 Sıcak & Parlak Pixar/Nintendo PBR Dokuları!
 * Koyu çamurlu fotogrametri yerine el boyaması parlak çimen, sıcak karamel yontulmuş
 * kumtaşı uçurum, pişmiş toprak terakota tuğla ve bal meşesi ahşap + hafif Poly Haven
 * normal-map derinliği (`bumpTexture.level = 0.55`).
 */
export class TexturesBabylon {
  public static createThemeGround(scene: Scene, theme: ThemeId): ThemeGroundMats {
    const rand = seededRand(theme.charCodeAt(0) * 1997 + 17);

    // 1. ÜST ÇİMEN (Konsept A canlı bahar yeşili #78df38 / #55bf25 / #a6f45e!)
    const topTex = makeDynTex(`ca_top_${theme}`, 512, scene, (ctx, s) => {
      if (theme === 'meadow' || theme === 'sky') {
        ctx.fillStyle = theme === 'sky' ? '#86ef68' : '#70db36';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 50; i += 1) {
          const x = rand() * s;
          const y = rand() * s;
          const r = 36 + rand() * 58;
          const g = ctx.createRadialGradient(x, y, 4, x, y, r);
          g.addColorStop(0, rand() > 0.38 ? 'rgba(176, 250, 96, 0.38)' : 'rgba(62, 180, 34, 0.25)');
          g.addColorStop(1, 'rgba(112, 219, 54, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        for (let i = 0; i < 1400; i += 1) {
          const x = rand() * s;
          const y = rand() * s;
          const len = 10 + rand() * 14;
          const pick = rand();
          ctx.strokeStyle = pick > 0.62 ? '#a6f45e' : pick > 0.26 ? '#55bf25' : '#3a9b1b';
          ctx.lineWidth = 2.6 + rand() * 1.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + (rand() - 0.5) * 6, y - len);
          ctx.stroke();
        }
        for (let i = 0; i < 28; i += 1) {
          ctx.fillStyle = i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#ffffff' : '#fda4af';
          ctx.beginPath();
          ctx.arc(rand() * s, rand() * s, 3 + rand() * 2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (theme === 'cave') {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 220; i += 1) {
          ctx.fillStyle = rand() > 0.7 ? '#a5f3fc' : '#0284c7';
          ctx.beginPath();
          ctx.ellipse(rand() * s, rand() * s, 14 + rand() * 26, 9 + rand() * 18, rand() * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = '#7c6aa8';
        ctx.fillRect(0, 0, s, s);
        for (let r = 0; r < 8; r += 1) {
          const off = (r % 2) * 32;
          for (let c = -1; c < 5; c += 1) {
            ctx.fillStyle = rand() > 0.5 ? '#8b78b8' : '#65548c';
            ctx.beginPath();
            ctx.roundRect(c * 128 + off + 4, r * 64 + 4, 120, 56, 10);
            ctx.fill();
          }
        }
      }
    });
    const top = new PBRMaterial(`ca_top_mat_${theme}`, scene);
    top.albedoTexture = topTex;
    if (theme === 'meadow' || theme === 'sky') {
      top.bumpTexture = loadPbrMap('grass_nor.jpg', scene);
      top.bumpTexture.level = 0.4;
    }
    top.emissiveColor = Color3.FromHexString(theme === 'meadow' || theme === 'sky' ? '#0d2605' : theme === 'cave' ? '#072a47' : '#140c29');
    top.metallic = 0.0;
    top.roughness = theme === 'cave' ? 0.36 : 0.76;
    top.environmentIntensity = 0.52;

    // 2. UÇURUM DUVARI (Konsept A sıcak karamel yontulmuş kaya #c98952 / #e3ae74 / #7d4a24!)
    const bodyTex = makeDynTex(`ca_body_${theme}`, 512, scene, (ctx, s) => {
      if (theme === 'meadow') {
        ctx.fillStyle = '#7d4a24';
        ctx.fillRect(0, 0, s, s);
        const rows = 4;
        const rh = s / rows;
        for (let r = 0; r < rows; r += 1) {
          const off = (r % 2) * 64;
          for (let c = -1; c < 5; c += 1) {
            const x = c * 128 + off;
            const y = r * rh;
            const v = Math.floor(rand() * 20);
            const g = ctx.createLinearGradient(x, y, x, y + rh);
            g.addColorStop(0, `rgb(${227 + Math.min(20, v)},${174 + Math.floor(v * 0.6)},${116 + Math.floor(v * 0.4)})`);
            g.addColorStop(0.58, `rgb(${201 + v},${137 + Math.floor(v * 0.5)},${82 + Math.floor(v * 0.4)})`);
            g.addColorStop(1, `rgb(${135 + v},${82 + Math.floor(v * 0.4)},${44 + Math.floor(v * 0.3)})`);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.roundRect(x + 6, y + 6, 116, rh - 12, 22);
            ctx.fill();
            // Yumuşak üst ışık vurgusu
            ctx.fillStyle = 'rgba(255, 240, 210, 0.36)';
            ctx.beginPath();
            ctx.roundRect(x + 14, y + 10, 100, 18, 9);
            ctx.fill();
          }
        }
      } else if (theme === 'cave') {
        ctx.fillStyle = '#25335c';
        ctx.fillRect(0, 0, s, s);
        for (let r = 0; r < 4; r += 1) {
          const off = (r % 2) * 64;
          for (let c = -1; c < 5; c += 1) {
            ctx.fillStyle = rand() > 0.3 ? '#3b4e87' : '#2e3e6e';
            ctx.beginPath();
            ctx.roundRect(c * 128 + off + 6, r * 128 + 6, 116, 116, 18);
            ctx.fill();
          }
        }
      } else if (theme === 'sky') {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(0, 0, s, s);
        for (let r = 0; r < 4; r += 1) {
          const off = (r % 2) * 64;
          for (let c = -1; c < 5; c += 1) {
            ctx.fillStyle = rand() > 0.5 ? '#ffffff' : '#f1f5f9';
            ctx.beginPath();
            ctx.roundRect(c * 128 + off + 6, r * 128 + 6, 116, 116, 18);
            ctx.fill();
          }
        }
      } else {
        ctx.fillStyle = '#33254f';
        ctx.fillRect(0, 0, s, s);
        for (let r = 0; r < 5; r += 1) {
          const off = (r % 2) * 52;
          for (let c = -1; c < 6; c += 1) {
            ctx.fillStyle = rand() > 0.5 ? '#554180' : '#403063';
            ctx.beginPath();
            ctx.roundRect(c * 104 + off + 5, r * 102 + 5, 94, 92, 14);
            ctx.fill();
          }
        }
      }
    });
    const body = new PBRMaterial(`ca_body_mat_${theme}`, scene);
    body.albedoTexture = bodyTex;
    body.bumpTexture = loadPbrMap('cliff_rock_nor.jpg', scene);
    body.bumpTexture.level = 0.55;
    body.emissiveColor = Color3.FromHexString(theme === 'meadow' ? '#1c0e04' : theme === 'cave' ? '#09112b' : '#120b20');
    body.metallic = 0.0;
    body.roughness = 0.78;
    body.environmentIntensity = 0.48;

    // 3. BAL MEŞESİ AHŞAP KÖPRÜ & ÇİT (#d49252!)
    const woodTex = makeDynTex(`ca_wood_${theme}`, 256, scene, (ctx, s) => {
      ctx.fillStyle = '#a86730';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 6; i += 1) {
        const x = i * (s / 6);
        const v = Math.floor(rand() * 14);
        ctx.fillStyle = `rgb(${212 + v},${146 + Math.floor(v * 0.7)},${82 + Math.floor(v * 0.4)})`;
        ctx.beginPath();
        ctx.roundRect(x + 3, 3, s / 6 - 6, s - 6, 8);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 240, 200, 0.28)';
        ctx.fillRect(x + 8, 8, 8, s - 16);
      }
    });
    const bridgeWood = new PBRMaterial(`ca_wood_mat_${theme}`, scene);
    bridgeWood.albedoTexture = woodTex;
    bridgeWood.emissiveColor = Color3.FromHexString('#1a0d04');
    bridgeWood.metallic = 0.0;
    bridgeWood.roughness = 0.62;

    const stoneTrim = new PBRMaterial(`ca_trim_${theme}`, scene);
    stoneTrim.albedoColor = Color3.FromHexString(
      theme === 'meadow' ? '#d4a373' : theme === 'sky' ? '#fde68a' : theme === 'cave' ? '#60a5fa' : '#9333ea',
    );
    stoneTrim.metallic = 0.0;
    stoneTrim.roughness = 0.68;

    // 4. TERAKOTA TUĞLA KENARLIK (Konsept A #cc7750 + yumuşak derz!)
    const brickTex = makeDynTex(`ca_brick_${theme}`, 256, scene, (ctx, s) => {
      ctx.fillStyle = '#7e3b22';
      ctx.fillRect(0, 0, s, s);
      const g = ctx.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, '#e3966d');
      g.addColorStop(0.55, '#cc7750');
      g.addColorStop(1, '#a65634');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(10, 10, s - 20, s - 20, 26);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 232, 210, 0.32)';
      ctx.beginPath();
      ctx.roundRect(22, 18, s - 44, 34, 14);
      ctx.fill();
    });
    const brickTrim = new PBRMaterial(`ca_brick_mat_${theme}`, scene);
    if (theme === 'meadow') {
      brickTrim.albedoTexture = brickTex;
    } else {
      brickTrim.albedoColor = Color3.FromHexString(
        theme === 'sky' ? '#fbbf24' : theme === 'cave' ? '#38bdf8' : '#7e22ce',
      );
    }
    brickTrim.emissiveColor = Color3.FromHexString(theme === 'meadow' ? '#1c0c06' : '#081020');
    brickTrim.metallic = 0.04;
    brickTrim.roughness = 0.58;

    // 5. PIXAR AĞAÇ GÖVDESİ & 3 TONLU GÜNEŞLİ YAPRAK KÜMELERİ
    const trunk = new PBRMaterial(`ca_trunk_${theme}`, scene);
    trunk.albedoColor = Color3.FromHexString(theme === 'cave' ? '#312e81' : theme === 'castle' ? '#3a223d' : '#7a4a27');
    trunk.emissiveColor = trunk.albedoColor.scale(0.14);
    trunk.metallic = 0.0;
    trunk.roughness = 0.82;

    const foliageDark = new PBRMaterial(`ca_fol_d_${theme}`, scene);
    foliageDark.albedoColor = Color3.FromHexString(theme === 'cave' ? '#0e7490' : theme === 'castle' ? '#4c1d95' : '#2f8f1f');
    foliageDark.emissiveColor = foliageDark.albedoColor.scale(0.14);
    foliageDark.roughness = 0.78;

    const foliageMid = new PBRMaterial(`ca_fol_m_${theme}`, scene);
    foliageMid.albedoColor = Color3.FromHexString(theme === 'cave' ? '#06b6d4' : theme === 'castle' ? '#6d28d9' : '#55bf25');
    foliageMid.emissiveColor = foliageMid.albedoColor.scale(0.15);
    foliageMid.roughness = 0.74;

    const foliageBright = new PBRMaterial(`ca_fol_b_${theme}`, scene);
    foliageBright.albedoColor = Color3.FromHexString(theme === 'cave' ? '#67e8f9' : theme === 'sky' ? '#facc15' : theme === 'castle' ? '#a855f7' : '#85e842');
    foliageBright.emissiveColor = foliageBright.albedoColor.scale(0.16);
    foliageBright.roughness = 0.7;

    return {
      top,
      body,
      bridgeWood,
      stoneTrim,
      brickTrim,
      trunk,
      foliageDark,
      foliageMid,
      foliageBright,
    };
  }

  public static createPropMaterials(scene: Scene): WorldPropMats {
    const runeTex = makeDynTex('ca_rune_blk', 256, scene, (ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, s, s);
      g.addColorStop(0, '#c084fc');
      g.addColorStop(0.5, '#9b5de5');
      g.addColorStop(1, '#6d28d9');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.roundRect(14, 14, s - 28, s - 28, 22);
      ctx.stroke();
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(s / 2, 54);
      ctx.lineTo(s - 58, s / 2);
      ctx.lineTo(s / 2, s - 54);
      ctx.lineTo(58, s / 2);
      ctx.closePath();
      ctx.stroke();
    });
    const runeBlock = new PBRMaterial('runeBlock', scene);
    runeBlock.albedoTexture = runeTex;
    runeBlock.emissiveColor = Color3.FromHexString('#581c87');
    runeBlock.metallic = 0.25;
    runeBlock.roughness = 0.26;

    const starCubeFrame = new PBRMaterial('starCubeFrame', scene);
    starCubeFrame.albedoColor = Color3.FromHexString('#fbbf24');
    starCubeFrame.emissiveColor = Color3.FromHexString('#92400e');
    starCubeFrame.metallic = 0.85;
    starCubeFrame.roughness = 0.16;

    const starCubeCore = new PBRMaterial('starCubeCore', scene);
    starCubeCore.albedoColor = Color3.FromHexString('#9b5de5');
    starCubeCore.emissiveColor = Color3.FromHexString('#6b21a8');
    starCubeCore.metallic = 0.45;
    starCubeCore.roughness = 0.12;
    starCubeCore.alpha = 0.96;

    const crumble = new PBRMaterial('crumble', scene);
    crumble.albedoTexture = loadPbrMap('wood_planks_diff.jpg', scene);
    crumble.albedoColor = Color3.FromHexString('#d97706');
    crumble.emissiveColor = Color3.FromHexString('#451a03');
    crumble.metallic = 0.05;
    crumble.roughness = 0.65;

    const hoverDeck = new PBRMaterial('hoverDeck', scene);
    hoverDeck.albedoColor = Color3.FromHexString('#38bdf8');
    hoverDeck.emissiveColor = Color3.FromHexString('#0369a1');
    hoverDeck.metallic = 0.45;
    hoverDeck.roughness = 0.22;

    const hoverGlow = new PBRMaterial('hoverGlow', scene);
    hoverGlow.albedoColor = Color3.FromHexString('#7dd3fc');
    hoverGlow.emissiveColor = Color3.FromHexString('#38bdf8');
    hoverGlow.roughness = 0.18;

    const bounceBase = new PBRMaterial('bounceBase', scene);
    bounceBase.albedoColor = Color3.FromHexString('#facc15');
    bounceBase.emissiveColor = Color3.FromHexString('#854d0e');
    bounceBase.metallic = 0.78;
    bounceBase.roughness = 0.2;

    const bouncePad = new PBRMaterial('bouncePad', scene);
    bouncePad.albedoColor = Color3.FromHexString('#ff4da6');
    bouncePad.emissiveColor = Color3.FromHexString('#be185d');
    bouncePad.metallic = 0.16;
    bouncePad.roughness = 0.2;

    const bounceSpring = new PBRMaterial('bounceSpring', scene);
    bounceSpring.albedoColor = Color3.FromHexString('#f1f5f9');
    bounceSpring.metallic = 0.94;
    bounceSpring.roughness = 0.16;

    const goldCoin = new PBRMaterial('goldCoin', scene);
    goldCoin.albedoColor = Color3.FromHexString('#ffd43b');
    goldCoin.emissiveColor = Color3.FromHexString('#b45309');
    goldCoin.metallic = 0.85;
    goldCoin.roughness = 0.14;

    const spike = new PBRMaterial('spike', scene);
    spike.albedoColor = Color3.FromHexString('#f43f5e');
    spike.emissiveColor = Color3.FromHexString('#881337');
    spike.metallic = 0.55;
    spike.roughness = 0.24;

    const portalArch = new PBRMaterial('portalArch', scene);
    portalArch.albedoColor = Color3.FromHexString('#fef08a');
    portalArch.emissiveColor = Color3.FromHexString('#b45309');
    portalArch.metallic = 0.65;
    portalArch.roughness = 0.22;

    const portalVortex = new PBRMaterial('portalVortex', scene);
    portalVortex.albedoColor = Color3.FromHexString('#fff7ed');
    portalVortex.emissiveColor = Color3.FromHexString('#fbbf24');
    portalVortex.alpha = 0.88;
    portalVortex.metallic = 0.2;
    portalVortex.roughness = 0.14;
    portalVortex.backFaceCulling = false;

    const wfTex = makeDynTex(
      'ca_wf_tex',
      256,
      scene,
      (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        const bg = ctx.createLinearGradient(0, 0, s, 0);
        bg.addColorStop(0, 'rgba(56, 189, 248, 0)');
        bg.addColorStop(0.18, 'rgba(56, 189, 248, 0.78)');
        bg.addColorStop(0.5, 'rgba(224, 247, 255, 0.94)');
        bg.addColorStop(0.82, 'rgba(56, 189, 248, 0.78)');
        bg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 40; i += 1) {
          const x = s * 0.2 + ((i * 39) % (s * 0.6));
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.82)' : 'rgba(186,230,253,0.52)';
          ctx.beginPath();
          ctx.roundRect(x, (i * 53) % s, 10 + (i % 8), 46 + (i % 38), 6);
          ctx.fill();
        }
      },
      1,
      2,
      true,
    );
    const waterfall = new PBRMaterial('waterfall_mat', scene);
    waterfall.albedoTexture = wfTex;
    waterfall.emissiveTexture = wfTex;
    waterfall.emissiveColor = Color3.FromHexString('#bae6fd');
    waterfall.useAlphaFromAlbedoTexture = true;
    waterfall.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
    waterfall.roughness = 0.1;
    waterfall.metallic = 0.0;
    waterfall.backFaceCulling = false;
    waterfall.alpha = 0.9;

    const foamRingTex = makeDynTex(
      'ca_wf_ring_tex',
      256,
      scene,
      (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        const cx = s / 2;
        const cy = s / 2;
        const rg = ctx.createRadialGradient(cx, cy, s * 0.08, cx, cy, s * 0.48);
        rg.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
        rg.addColorStop(0.38, 'rgba(224, 247, 255, 0.74)');
        rg.addColorStop(0.62, 'rgba(125, 211, 252, 0.44)');
        rg.addColorStop(0.78, 'rgba(255, 255, 255, 0.68)');
        rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(cx, cy, s * 0.48, 0, Math.PI * 2);
        ctx.fill();
      },
      1,
      1,
      true,
    );
    const waterfallFoamRing = new PBRMaterial('waterfall_foam_ring_mat', scene);
    waterfallFoamRing.albedoTexture = foamRingTex;
    waterfallFoamRing.emissiveTexture = foamRingTex;
    waterfallFoamRing.emissiveColor = Color3.FromHexString('#e0f7ff');
    waterfallFoamRing.useAlphaFromAlbedoTexture = true;
    waterfallFoamRing.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND;
    waterfallFoamRing.roughness = 0.2;
    waterfallFoamRing.metallic = 0.0;
    waterfallFoamRing.backFaceCulling = false;
    waterfallFoamRing.alpha = 0.9;

    return {
      runeBlock,
      starCubeFrame,
      starCubeCore,
      crumble,
      hoverDeck,
      hoverGlow,
      bounceBase,
      bouncePad,
      bounceSpring,
      goldCoin,
      spike,
      portalArch,
      portalVortex,
      waterfall,
      waterfallFoamRing,
    };
  }
}
