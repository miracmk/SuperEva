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
 * SuperEva v4.0 — Gerçek Poly Haven 1K PBR Arazi Dokuları + Canlı Pixar/FarmVille Tonlama!
 * Çizgi/kare bloklar yerine gerçek kaya, çimen, ahşap ve kale taşı normal/roughness haritaları.
 */
export class TexturesBabylon {
  public static createThemeGround(scene: Scene, theme: ThemeId): ThemeGroundMats {
    // 1. ÜST ÇİMEN / YÜZEY (Poly Haven gerçek 1K PBR doku + canlı güneşli renk!)
    const top = new PBRMaterial(`pbr_top_${theme}`, scene);
    if (theme === 'meadow' || theme === 'sky') {
      top.albedoTexture = loadPbrMap('grass_diff.jpg', scene);
      top.bumpTexture = loadPbrMap('grass_nor.jpg', scene);
      top.bumpTexture.level = 0.85;
      top.metallicTexture = loadPbrMap('grass_arm.jpg', scene);
      top.useRoughnessFromMetallicTextureGreen = true;
      top.useAmbientOcclusionFromMetallicTextureRed = true;
      top.albedoColor = Color3.FromHexString(theme === 'sky' ? '#a7f3a0' : '#7ae84a');
      top.emissiveColor = Color3.FromHexString('#0d2b06');
      top.roughness = 0.82;
    } else if (theme === 'cave') {
      top.albedoTexture = loadPbrMap('moss_stone_diff.jpg', scene);
      top.bumpTexture = loadPbrMap('moss_stone_nor.jpg', scene);
      top.albedoColor = Color3.FromHexString('#38bdf8');
      top.emissiveColor = Color3.FromHexString('#073252');
      top.roughness = 0.38;
    } else {
      top.albedoTexture = loadPbrMap('castle_brick_diff.jpg', scene);
      top.bumpTexture = loadPbrMap('castle_brick_nor.jpg', scene);
      top.albedoColor = Color3.FromHexString('#9480b8');
      top.roughness = 0.72;
    }
    top.metallic = 0.0;
    top.environmentIntensity = 0.52;

    // 2. UÇURUM KAYA GÖVDESİ (Gerçek 1K PBR kaya normal map + sıcak karamel/kumtaşı tonu!)
    const body = new PBRMaterial(`pbr_body_${theme}`, scene);
    if (theme === 'meadow') {
      body.albedoTexture = loadPbrMap('cliff_rock_diff.jpg', scene);
      body.bumpTexture = loadPbrMap('cliff_rock_nor.jpg', scene);
      body.bumpTexture.level = 1.15;
      body.albedoColor = Color3.FromHexString('#d69a62');
      body.emissiveColor = Color3.FromHexString('#241205');
      body.roughness = 0.84;
    } else if (theme === 'cave') {
      body.albedoTexture = loadPbrMap('cliff_rock_diff.jpg', scene);
      body.bumpTexture = loadPbrMap('cliff_rock_nor.jpg', scene);
      body.albedoColor = Color3.FromHexString('#4a5f99');
      body.emissiveColor = Color3.FromHexString('#0c142e');
      body.roughness = 0.76;
    } else if (theme === 'sky') {
      body.albedoTexture = loadPbrMap('marble_stone_diff.jpg', scene);
      body.bumpTexture = loadPbrMap('marble_stone_nor.jpg', scene);
      body.albedoColor = Color3.FromHexString('#f8fafc');
      body.emissiveColor = Color3.FromHexString('#1e293b');
      body.roughness = 0.6;
    } else {
      body.albedoTexture = loadPbrMap('castle_brick_diff.jpg', scene);
      body.bumpTexture = loadPbrMap('castle_brick_nor.jpg', scene);
      body.albedoColor = Color3.FromHexString('#6b5882');
      body.emissiveColor = Color3.FromHexString('#160d24');
      body.roughness = 0.78;
    }
    body.metallic = 0.0;
    body.environmentIntensity = 0.48;

    // 3. BAL MEŞESİ AHŞAP KÖPRÜ & ÇİT
    const bridgeWood = new PBRMaterial(`pbr_wood_${theme}`, scene);
    bridgeWood.albedoTexture = loadPbrMap('wood_planks_diff.jpg', scene);
    bridgeWood.bumpTexture = loadPbrMap('wood_planks_nor.jpg', scene);
    bridgeWood.albedoColor = Color3.FromHexString('#e0a96d');
    bridgeWood.metallic = 0.0;
    bridgeWood.roughness = 0.7;

    const stoneTrim = new PBRMaterial(`pbr_trim_${theme}`, scene);
    stoneTrim.albedoTexture = loadPbrMap('moss_stone_diff.jpg', scene);
    stoneTrim.bumpTexture = loadPbrMap('moss_stone_nor.jpg', scene);
    stoneTrim.albedoColor = Color3.FromHexString(
      theme === 'meadow' ? '#d4a373' : theme === 'sky' ? '#fde68a' : theme === 'cave' ? '#60a5fa' : '#9333ea',
    );
    stoneTrim.metallic = 0.0;
    stoneTrim.roughness = 0.72;

    const brickTrim = new PBRMaterial(`pbr_brick_${theme}`, scene);
    brickTrim.albedoTexture = loadPbrMap('castle_brick_diff.jpg', scene);
    brickTrim.albedoColor = Color3.FromHexString(
      theme === 'meadow' ? '#c96f4a' : theme === 'sky' ? '#fbbf24' : theme === 'cave' ? '#38bdf8' : '#7e22ce',
    );
    brickTrim.metallic = 0.05;
    brickTrim.roughness = 0.7;

    const trunk = new PBRMaterial(`pbr_trunk_${theme}`, scene);
    trunk.albedoColor = Color3.FromHexString(
      theme === 'cave' ? '#312e81' : theme === 'castle' ? '#3a223d' : '#6f4222',
    );
    trunk.metallic = 0.0;
    trunk.roughness = 0.88;

    const foliageDark = new PBRMaterial(`pbr_fol_d_${theme}`, scene);
    foliageDark.albedoColor = Color3.FromHexString('#2a7e1d');
    foliageDark.roughness = 0.84;

    const foliageMid = new PBRMaterial(`pbr_fol_m_${theme}`, scene);
    foliageMid.albedoColor = Color3.FromHexString('#45ad25');
    foliageMid.roughness = 0.8;

    const foliageBright = new PBRMaterial(`pbr_fol_b_${theme}`, scene);
    foliageBright.albedoColor = Color3.FromHexString('#73cf34');
    foliageBright.roughness = 0.76;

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
    const runeBlock = new PBRMaterial('runeBlock', scene);
    runeBlock.albedoTexture = loadPbrMap('castle_brick_diff.jpg', scene);
    runeBlock.albedoColor = Color3.FromHexString('#c084fc');
    runeBlock.emissiveColor = Color3.FromHexString('#4c1d95');
    runeBlock.metallic = 0.25;
    runeBlock.roughness = 0.35;

    const starCubeFrame = new PBRMaterial('starCubeFrame', scene);
    starCubeFrame.albedoColor = Color3.FromHexString('#fbbf24');
    starCubeFrame.emissiveColor = Color3.FromHexString('#92400e');
    starCubeFrame.metallic = 0.85;
    starCubeFrame.roughness = 0.18;

    const starCubeCore = new PBRMaterial('starCubeCore', scene);
    starCubeCore.albedoColor = Color3.FromHexString('#9333ea');
    starCubeCore.emissiveColor = Color3.FromHexString('#581c87');
    starCubeCore.metallic = 0.52;
    starCubeCore.roughness = 0.14;
    starCubeCore.alpha = 0.96;

    const crumble = new PBRMaterial('crumble', scene);
    crumble.albedoTexture = loadPbrMap('wood_planks_diff.jpg', scene);
    crumble.albedoColor = Color3.FromHexString('#d97706');
    crumble.emissiveColor = Color3.FromHexString('#451a03');
    crumble.metallic = 0.05;
    crumble.roughness = 0.68;

    const hoverDeck = new PBRMaterial('hoverDeck', scene);
    hoverDeck.albedoColor = Color3.FromHexString('#38bdf8');
    hoverDeck.emissiveColor = Color3.FromHexString('#0369a1');
    hoverDeck.metallic = 0.5;
    hoverDeck.roughness = 0.22;

    const hoverGlow = new PBRMaterial('hoverGlow', scene);
    hoverGlow.albedoColor = Color3.FromHexString('#7dd3fc');
    hoverGlow.emissiveColor = Color3.FromHexString('#38bdf8');
    hoverGlow.roughness = 0.18;

    const bounceBase = new PBRMaterial('bounceBase', scene);
    bounceBase.albedoColor = Color3.FromHexString('#facc15');
    bounceBase.emissiveColor = Color3.FromHexString('#854d0e');
    bounceBase.metallic = 0.78;
    bounceBase.roughness = 0.22;

    const bouncePad = new PBRMaterial('bouncePad', scene);
    bouncePad.albedoColor = Color3.FromHexString('#ff52a8');
    bouncePad.emissiveColor = Color3.FromHexString('#be185d');
    bouncePad.metallic = 0.15;
    bouncePad.roughness = 0.22;

    const bounceSpring = new PBRMaterial('bounceSpring', scene);
    bounceSpring.albedoColor = Color3.FromHexString('#e2e8f0');
    bounceSpring.metallic = 0.95;
    bounceSpring.roughness = 0.18;

    const goldCoin = new PBRMaterial('goldCoin', scene);
    goldCoin.albedoColor = Color3.FromHexString('#ffd43b');
    goldCoin.emissiveColor = Color3.FromHexString('#b45309');
    goldCoin.metallic = 0.85;
    goldCoin.roughness = 0.16;

    const spike = new PBRMaterial('spike', scene);
    spike.albedoColor = Color3.FromHexString('#f43f5e');
    spike.emissiveColor = Color3.FromHexString('#881337');
    spike.metallic = 0.55;
    spike.roughness = 0.26;

    const portalArch = new PBRMaterial('portalArch', scene);
    portalArch.albedoColor = Color3.FromHexString('#fef08a');
    portalArch.emissiveColor = Color3.FromHexString('#b45309');
    portalArch.metallic = 0.65;
    portalArch.roughness = 0.24;

    const portalVortex = new PBRMaterial('portalVortex', scene);
    portalVortex.albedoColor = Color3.FromHexString('#fff7ed');
    portalVortex.emissiveColor = Color3.FromHexString('#fbbf24');
    portalVortex.alpha = 0.88;
    portalVortex.metallic = 0.2;
    portalVortex.roughness = 0.16;
    portalVortex.backFaceCulling = false;

    const wfTex = makeDynTex(
      'pixar_wf_tex',
      256,
      scene,
      (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        const bg = ctx.createLinearGradient(0, 0, s, 0);
        bg.addColorStop(0, 'rgba(56, 189, 248, 0)');
        bg.addColorStop(0.18, 'rgba(56, 189, 248, 0.72)');
        bg.addColorStop(0.5, 'rgba(224, 247, 255, 0.92)');
        bg.addColorStop(0.82, 'rgba(56, 189, 248, 0.72)');
        bg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 40; i += 1) {
          const x = s * 0.2 + ((i * 39) % (s * 0.6));
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.78)' : 'rgba(186,230,253,0.5)';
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
    waterfall.alpha = 0.88;

    const foamRingTex = makeDynTex(
      'pixar_wf_ring_tex',
      256,
      scene,
      (ctx, s) => {
        ctx.clearRect(0, 0, s, s);
        const cx = s / 2;
        const cy = s / 2;
        const rg = ctx.createRadialGradient(cx, cy, s * 0.08, cx, cy, s * 0.48);
        rg.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
        rg.addColorStop(0.38, 'rgba(224, 247, 255, 0.72)');
        rg.addColorStop(0.62, 'rgba(125, 211, 252, 0.42)');
        rg.addColorStop(0.78, 'rgba(255, 255, 255, 0.65)');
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
