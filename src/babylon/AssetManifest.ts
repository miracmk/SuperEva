import {
  Color3,
  GlowLayer,
  Mesh,
  PBRMaterial,
  SceneLoader,
  ShadowGenerator,
  TransformNode,
} from '@babylonjs/core';
import type { AbstractMesh, AnimationGroup, AssetContainer, Scene } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';

/**
 * SuperEva v4.0 — GLB-First, Zero-Crash Varlık Bildirimi & Dünya Paketi Yükleyici.
 *
 * ---------------------------------------------------------------------------
 * Meshy / Tripo3D / Blender GLB + Auto-Rig Export Kuralları:
 * ---------------------------------------------------------------------------
 * 1. Eksen Yönelimi  : Y-Up, ileri yüz +Z (glTF 2.0 varsayılanı).
 * 2. Taban / Pivot   : Karakter ayakları ve prop tabanları tam olarak Y = 0'da.
 * 3. Ölçek (Scale)   : Apply Scale (1,1,1) — loader hiyerarşi dünya sınırını
 *                      (Quaternius 100x düğüm ölçekleri dahil) hesaplayıp hedef
 *                      metreye (`targetHeight`) otomatik normalize eder.
 * 4. Format          : glTF 2.0 Binary (`.glb`), dokular gömülü (embed).
 * 5. Animasyon İsimleri (karakter GLB'leri için): `idle`, `run`, `jump`, `hurt`.
 * 6. Zero-Crash Fallback: Eksik / 404 / SPA HTML fallback GLB'ler asla hata fırlatmaz.
 */

export type CharacterAssetKey = 'mirac' | 'elis_eva' | 'feleksan';
export type PropAssetKey = 'spring' | 'crystal_cube' | 'island_chunk';
export type WorldAssetKey =
  | PropAssetKey
  | 'tree_pixar_1'
  | 'tree_fruit'
  | 'tree_common_1'
  | 'tree_common_2'
  | 'tree_pine'
  | 'tree_birch'
  | 'bush_1'
  | 'bush_fruit'
  | 'flowers'
  | 'grass_1'
  | 'grass_2'
  | 'plant_large'
  | 'mushroom'
  | 'ground_corner'
  | 'ground_side'
  | 'ground_center'
  | 'rock_platform_tall'
  | 'island_med'
  | 'rock_moss_1'
  | 'rock_moss_2'
  | 'bridge_mod'
  | 'moving_platform'
  | 'fence_mid'
  | 'fence_corner'
  | 'sign_right'
  | 'farm_mill'
  | 'farm_house'
  | 'farm_well'
  | 'farm_hay'
  | 'cloud_1'
  | 'cloud_2'
  | 'star'
  | 'heart'
  | 'gem_blue'
  | 'gem_pink'
  | 'crystal_1'
  | 'spikes'
  | 'brick_block'
  | 'enemy_crab'
  | 'enemy_bee'
  | 'enemy_slime'
  | 'enemy_frog'
  | 'enemy_wasp';

export type AssetKey = CharacterAssetKey | WorldAssetKey;

export interface AssetEntry {
  readonly key: AssetKey;
  readonly rootUrl: string;
  readonly filename: string;
  readonly targetHeight: number;
  readonly kind: 'character' | 'prop' | 'world';
  readonly expectedAnims?: readonly string[];
}

const W = './assets/models/world/';
const R = './assets/models/';

export const ASSET_MANIFEST: Record<AssetKey, AssetEntry> = {
  // Karakterler
  mirac: { key: 'mirac', rootUrl: R, filename: 'mirac.glb', targetHeight: 2.25, kind: 'character', expectedAnims: ['idle', 'run', 'jump', 'hurt'] },
  elis_eva: { key: 'elis_eva', rootUrl: R, filename: 'elis_eva.glb', targetHeight: 1.78, kind: 'character', expectedAnims: ['idle', 'run', 'jump', 'hurt'] },
  feleksan: { key: 'feleksan', rootUrl: R, filename: 'feleksan.glb', targetHeight: 2.08, kind: 'character', expectedAnims: ['idle', 'run', 'jump', 'hurt'] },
  // Ana Prop'lar
  spring: { key: 'spring', rootUrl: R, filename: 'spring.glb', targetHeight: 0.72, kind: 'prop' },
  crystal_cube: { key: 'crystal_cube', rootUrl: R, filename: 'crystal_cube.glb', targetHeight: 0.92, kind: 'prop' },
  island_chunk: { key: 'island_chunk', rootUrl: R, filename: 'island_chunk.glb', targetHeight: 3.8, kind: 'prop' },
  // Ağaçlar
  tree_pixar_1: { key: 'tree_pixar_1', rootUrl: W, filename: 'tree_pixar_1.glb', targetHeight: 6.2, kind: 'world' },
  tree_fruit: { key: 'tree_fruit', rootUrl: W, filename: 'tree_fruit.glb', targetHeight: 6.4, kind: 'world' },
  tree_common_1: { key: 'tree_common_1', rootUrl: W, filename: 'tree_common_1.glb', targetHeight: 6.0, kind: 'world' },
  tree_common_2: { key: 'tree_common_2', rootUrl: W, filename: 'tree_common_2.glb', targetHeight: 6.2, kind: 'world' },
  tree_pine: { key: 'tree_pine', rootUrl: W, filename: 'tree_pine.glb', targetHeight: 6.5, kind: 'world' },
  tree_birch: { key: 'tree_birch', rootUrl: W, filename: 'tree_birch.glb', targetHeight: 6.0, kind: 'world' },
  // Çalı, çiçek, çimen, mantar
  bush_1: { key: 'bush_1', rootUrl: W, filename: 'bush_1.glb', targetHeight: 1.15, kind: 'world' },
  bush_fruit: { key: 'bush_fruit', rootUrl: W, filename: 'bush_fruit.glb', targetHeight: 1.25, kind: 'world' },
  flowers: { key: 'flowers', rootUrl: W, filename: 'flowers.glb', targetHeight: 0.55, kind: 'world' },
  grass_1: { key: 'grass_1', rootUrl: W, filename: 'grass_1.glb', targetHeight: 0.42, kind: 'world' },
  grass_2: { key: 'grass_2', rootUrl: W, filename: 'grass_2.glb', targetHeight: 0.48, kind: 'world' },
  plant_large: { key: 'plant_large', rootUrl: W, filename: 'plant_large.glb', targetHeight: 1.1, kind: 'world' },
  mushroom: { key: 'mushroom', rootUrl: W, filename: 'mushroom.glb', targetHeight: 0.62, kind: 'world' },
  // Arazi, kayalar, köprü, çit, tabela, FarmVille
  ground_corner: { key: 'ground_corner', rootUrl: W, filename: 'ground_corner.glb', targetHeight: 2.0, kind: 'world' },
  ground_side: { key: 'ground_side', rootUrl: W, filename: 'ground_side.glb', targetHeight: 2.0, kind: 'world' },
  ground_center: { key: 'ground_center', rootUrl: W, filename: 'ground_center.glb', targetHeight: 2.0, kind: 'world' },
  rock_platform_tall: { key: 'rock_platform_tall', rootUrl: W, filename: 'rock_platform_tall.glb', targetHeight: 4.0, kind: 'world' },
  island_med: { key: 'island_med', rootUrl: W, filename: 'island_med.glb', targetHeight: 3.0, kind: 'world' },
  rock_moss_1: { key: 'rock_moss_1', rootUrl: W, filename: 'rock_moss_1.glb', targetHeight: 1.3, kind: 'world' },
  rock_moss_2: { key: 'rock_moss_2', rootUrl: W, filename: 'rock_moss_2.glb', targetHeight: 1.4, kind: 'world' },
  bridge_mod: { key: 'bridge_mod', rootUrl: W, filename: 'bridge_mod.glb', targetHeight: 1.0, kind: 'world' },
  moving_platform: { key: 'moving_platform', rootUrl: W, filename: 'moving_platform.glb', targetHeight: 0.7, kind: 'world' },
  fence_mid: { key: 'fence_mid', rootUrl: W, filename: 'fence_mid.glb', targetHeight: 0.95, kind: 'world' },
  fence_corner: { key: 'fence_corner', rootUrl: W, filename: 'fence_corner.glb', targetHeight: 0.95, kind: 'world' },
  sign_right: { key: 'sign_right', rootUrl: W, filename: 'sign_right.glb', targetHeight: 1.45, kind: 'world' },
  farm_mill: { key: 'farm_mill', rootUrl: W, filename: 'farm_mill.glb', targetHeight: 5.8, kind: 'world' },
  farm_house: { key: 'farm_house', rootUrl: W, filename: 'farm_house.glb', targetHeight: 4.0, kind: 'world' },
  farm_well: { key: 'farm_well', rootUrl: W, filename: 'farm_well.glb', targetHeight: 2.2, kind: 'world' },
  farm_hay: { key: 'farm_hay', rootUrl: W, filename: 'farm_hay.glb', targetHeight: 0.95, kind: 'world' },
  // Bulut, toplanabilirler, tehlikeler, düşmanlar
  cloud_1: { key: 'cloud_1', rootUrl: W, filename: 'cloud_1.glb', targetHeight: 2.4, kind: 'world' },
  cloud_2: { key: 'cloud_2', rootUrl: W, filename: 'cloud_2.glb', targetHeight: 2.6, kind: 'world' },
  star: { key: 'star', rootUrl: W, filename: 'star.glb', targetHeight: 0.85, kind: 'world' },
  heart: { key: 'heart', rootUrl: W, filename: 'heart.glb', targetHeight: 0.85, kind: 'world' },
  gem_blue: { key: 'gem_blue', rootUrl: W, filename: 'gem_blue.glb', targetHeight: 0.9, kind: 'world' },
  gem_pink: { key: 'gem_pink', rootUrl: W, filename: 'gem_pink.glb', targetHeight: 0.82, kind: 'world' },
  crystal_1: { key: 'crystal_1', rootUrl: W, filename: 'crystal_1.glb', targetHeight: 1.4, kind: 'world' },
  spikes: { key: 'spikes', rootUrl: W, filename: 'spikes.glb', targetHeight: 0.95, kind: 'world' },
  brick_block: { key: 'brick_block', rootUrl: W, filename: 'brick_block.glb', targetHeight: 0.95, kind: 'world' },
  enemy_crab: { key: 'enemy_crab', rootUrl: W, filename: 'enemy_crab.glb', targetHeight: 1.15, kind: 'world' },
  enemy_bee: { key: 'enemy_bee', rootUrl: W, filename: 'enemy_bee.glb', targetHeight: 1.1, kind: 'world' },
  enemy_slime: { key: 'enemy_slime', rootUrl: W, filename: 'enemy_slime.glb', targetHeight: 1.1, kind: 'world' },
  enemy_frog: { key: 'enemy_frog', rootUrl: W, filename: 'enemy_frog.glb', targetHeight: 1.1, kind: 'world' },
  enemy_wasp: { key: 'enemy_wasp', rootUrl: W, filename: 'enemy_wasp.glb', targetHeight: 1.15, kind: 'world' },
};

export interface InstantiateOpts {
  targetHeight?: number;
  targetWidth?: number;
  targetDepth?: number;
  centerXZ?: boolean;
  /** True: minY = 0 olarak hizalar; false: dikeyde ortalar (centerY = 0). */
  alignBottom?: boolean;
  receiveShadows?: boolean;
  shadowGen?: ShadowGenerator;
  glow?: GlowLayer;
  emissiveBoost?: number;
  tintHex?: string;
  forceWhiteCloud?: boolean;
  playAnim?: readonly string[];
  rotY?: number;
}

export interface InstantiatedResult {
  node: TransformNode;
  meshes: AbstractMesh[];
  anims: AnimationGroup[];
}

export class AssetLoaderBabylon {
  private static readonly missingKeys = new Set<AssetKey>();
  private static readonly containerCache = new WeakMap<
    Scene,
    Map<AssetKey, Promise<AssetContainer | null>>
  >();
  private static readonly resolvedContainers = new WeakMap<Scene, Map<AssetKey, AssetContainer>>();

  private static async probeExists(url: string): Promise<boolean> {
    try {
      let resp = await fetch(url, { method: 'HEAD' });
      if (resp.status === 405) {
        resp = await fetch(url, { method: 'GET' });
      }
      if (!resp.ok) return false;
      const contentType = (resp.headers.get('content-type') ?? '').toLowerCase();
      if (contentType.includes('text/html')) return false;
      return true;
    } catch {
      return false;
    }
  }

  public static async loadContainer(key: AssetKey, scene: Scene): Promise<AssetContainer | null> {
    if (this.missingKeys.has(key) || scene.isDisposed) return null;

    let sceneMap = this.containerCache.get(scene);
    if (!sceneMap) {
      sceneMap = new Map();
      this.containerCache.set(scene, sceneMap);
    }

    const existing = sceneMap.get(key);
    if (existing) return existing;

    const entry = ASSET_MANIFEST[key];
    const url = `${entry.rootUrl}${entry.filename}`;
    const loadPromise = (async (): Promise<AssetContainer | null> => {
      const exists = await this.probeExists(url);
      if (!exists) {
        this.missingKeys.add(key);
        console.info(`[AssetLoader] Optional GLB missing -> fallback: ${key} (${url})`);
        return null;
      }
      if (scene.isDisposed) return null;
      try {
        const container = await SceneLoader.LoadAssetContainerAsync(entry.rootUrl, entry.filename, scene);
        if (!scene.isDisposed) {
          let rMap = this.resolvedContainers.get(scene);
          if (!rMap) {
            rMap = new Map();
            this.resolvedContainers.set(scene, rMap);
          }
          rMap.set(key, container);
        }
        return container;
      } catch (err) {
        this.missingKeys.add(key);
        console.info(`[AssetLoader] GLB load failed -> fallback: ${key}`, err);
        return null;
      }
    })();

    sceneMap.set(key, loadPromise);
    return loadPromise;
  }

  /** Verilen dünya GLB anahtarlarını paralel önceden yükler (zero pop-in!). */
  public static async preloadKeys(keys: readonly WorldAssetKey[], scene: Scene): Promise<void> {
    await Promise.all(keys.map((k) => this.loadContainer(k, scene)));
  }

  /** Önceden yüklenmiş container'ı 0 gecikmeyle senkron klonlar, hiyerarşi ölçeğini normalize eder. */
  public static instantiateSync(
    key: WorldAssetKey,
    scene: Scene,
    parent: TransformNode,
    opts: InstantiateOpts = {},
  ): InstantiatedResult | null {
    const rMap = this.resolvedContainers.get(scene);
    const container = rMap?.get(key);
    if (!container || scene.isDisposed) return null;

    const entry = ASSET_MANIFEST[key];
    const suffix = Math.random().toString(36).slice(2, 6);
    const wrapper = new TransformNode(`glb_${key}_${suffix}`, scene);
    // Önce dünya orijininde ölç (parent konumu hesabı bozmasın!)
    const inst = container.instantiateModelsToScene((name) => `${key}_${name}_${suffix}`, false);
    for (const rn of inst.rootNodes) {
      rn.parent = wrapper;
    }

    const meshes: AbstractMesh[] = [];
    const collectMeshes = (node: TransformNode): void => {
      if (node instanceof Mesh && node.getTotalVertices() > 0 && !node.name.includes('__root__')) {
        meshes.push(node);
      }
      for (const ch of node.getChildren(undefined, true)) {
        if (ch instanceof Mesh && ch.getTotalVertices() > 0 && !ch.name.includes('__root__')) {
          meshes.push(ch);
        } else if (ch instanceof TransformNode) {
          collectMeshes(ch);
        }
      }
    };
    collectMeshes(wrapper);

    // Gerçek dünya-transform sınırlarını ölç (Quaternius 100x parent ölçeğini dahil eder!)
    wrapper.computeWorldMatrix(true);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const m of meshes) {
      m.computeWorldMatrix(true);
      const bi = m.getBoundingInfo().boundingBox;
      minX = Math.min(minX, bi.minimumWorld.x);
      maxX = Math.max(maxX, bi.maximumWorld.x);
      minY = Math.min(minY, bi.minimumWorld.y);
      maxY = Math.max(maxY, bi.maximumWorld.y);
      minZ = Math.min(minZ, bi.minimumWorld.z);
      maxZ = Math.max(maxZ, bi.maximumWorld.z);
    }

    if (!Number.isFinite(minY)) {
      wrapper.dispose();
      return null;
    }

    const rawW = Math.max(0.001, maxX - minX);
    const rawH = Math.max(0.001, maxY - minY);
    const rawD = Math.max(0.001, maxZ - minZ);
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    let sx = 1;
    let sy = 1;
    let sz = 1;
    if (opts.targetWidth && opts.targetHeight && opts.targetDepth) {
      sx = opts.targetWidth / rawW;
      sy = opts.targetHeight / rawH;
      sz = opts.targetDepth / rawD;
    } else if (opts.targetWidth && opts.targetHeight) {
      sx = opts.targetWidth / rawW;
      sy = opts.targetHeight / rawH;
      sz = Math.min(sx, sy);
    } else {
      const th = opts.targetHeight ?? entry.targetHeight;
      const u = th / rawH;
      sx = u;
      sy = u;
      sz = u;
    }

    // Dış pivot düğümü (rotasyon ve parent konumu için temiz origin!)
    const outer = new TransformNode(`inst_${key}_${suffix}`, scene);
    wrapper.parent = outer;
    wrapper.scaling.set(sx, sy, sz);
    const centerXZ = opts.centerXZ ?? true;
    const alignBottom = opts.alignBottom ?? true;
    wrapper.position.set(
      centerXZ ? -cx * sx : 0,
      alignBottom ? -minY * sy : -cy * sy,
      centerXZ ? -cz * sz : 0,
    );
    if (opts.rotY) outer.rotation.y = opts.rotY;
    outer.parent = parent;

    const tint = opts.tintHex ? Color3.FromHexString(opts.tintHex) : null;
    for (const m of meshes) {
      m.alwaysSelectAsActiveMesh = true;
      m.receiveShadows = opts.receiveShadows ?? true;
      if (opts.shadowGen && m instanceof Mesh) {
        opts.shadowGen.addShadowCaster(m, false);
      }
      if (opts.glow && m instanceof Mesh) {
        opts.glow.addIncludedOnlyMesh(m);
      }
      const mat = m.material;
      if (mat instanceof PBRMaterial) {
        // Quaternius materyal parlaklık kalibrasyonu (mevcut albedo rengini ezme!)
        mat.roughness = Math.max(0.45, Math.min(0.88, mat.roughness || 0.72));
        mat.environmentIntensity = opts.forceWhiteCloud ? 0.55 : 0.72;
        if (opts.forceWhiteCloud) {
          mat.albedoColor = Color3.FromHexString('#ffffff');
          mat.emissiveColor = Color3.FromHexString('#e6f4ff');
          mat.metallic = 0.0;
        } else if (tint) {
          mat.albedoColor = tint;
        }
        if (opts.emissiveBoost && opts.emissiveBoost > 0) {
          mat.emissiveColor = (mat.albedoColor ?? Color3.White()).scale(opts.emissiveBoost);
        } else if (!opts.forceWhiteCloud && !mat.albedoTexture) {
          // Düz renkli Quaternius doğa modellerini Concept A gibi güneşli ve canlı tut
          mat.emissiveColor = (mat.albedoColor ?? Color3.White()).scale(0.16);
        }
      }
    }

    // Gömülü animasyon varsa oynat (düşmanlar, yay pedi vb.)
    if (opts.playAnim && inst.animationGroups.length > 0) {
      let chosen: AnimationGroup | undefined;
      for (const kw of opts.playAnim) {
        chosen = inst.animationGroups.find((g) => g.name.toLowerCase().includes(kw.toLowerCase()));
        if (chosen) break;
      }
      chosen = chosen ?? inst.animationGroups[0];
      chosen.start(true, 1.0);
    }

    return { node: outer, meshes, anims: inst.animationGroups };
  }

  public static async instantiateProp(
    key: PropAssetKey,
    scene: Scene,
    parent: TransformNode,
    targetHeight?: number,
  ): Promise<TransformNode | null> {
    await this.loadContainer(key, scene);
    const res = this.instantiateSync(key, scene, parent, { targetHeight });
    return res?.node ?? null;
  }
}
