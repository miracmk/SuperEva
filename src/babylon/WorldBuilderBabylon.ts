import {
  Color3,
  Color4,
  DirectionalLight,
  GlowLayer,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  ParticleSystem,
  PointLight,
  ShaderMaterial,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import type { Scene } from '@babylonjs/core';
import { PLATFORM_DEPTH, WORLD_SCALE, pxToX, pxToY } from '../config/gameConfig';
import type {
  BossDef,
  CheckpointDef,
  CrumblePlatformDef,
  EnemyDef,
  LevelData,
  MovingPlatformDef,
  PowerUpType,
} from '../levels/LevelTypes';
import { CharacterActor3D } from './CharacterActor3D';
import { TexturesBabylon, type WorldPropMats } from './TexturesBabylon';

export interface SolidRect3D {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface BreakableBlock3D {
  mesh: Mesh;
  x: number;
  y: number;
  size: number;
  hasStar: boolean;
  broken: boolean;
}

export interface MovingPlatform3D {
  node: TransformNode;
  def: MovingPlatformDef;
  originX: number;
  originY: number;
  width: number;
  height: number;
  prevX: number;
  prevY: number;
  x: number;
  y: number;
  phase: number;
}

export interface CrumblePlatform3D {
  mesh: Mesh;
  def: CrumblePlatformDef;
  originX: number;
  originY: number;
  width: number;
  height: number;
  state: 'solid' | 'shaking' | 'gone';
  timerMs: number;
}

export interface BouncePad3D {
  node: TransformNode;
  cushion: Mesh;
  x: number;
  y: number;
  power: number;
  bounceAnim: number;
}

export interface SpeedRing3D {
  node: TransformNode;
  x: number;
  y: number;
  collected: boolean;
}

export interface PowerUp3D {
  node: TransformNode;
  x: number;
  y: number;
  originY: number;
  type: PowerUpType;
  collected: boolean;
}

export interface Coin3D {
  mesh: Mesh;
  x: number;
  y: number;
  originY: number;
  value: number;
  phase: number;
  collected: boolean;
}

export interface Hazard3D {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface Checkpoint3D {
  node: TransformNode;
  crystal: Mesh;
  light: PointLight;
  x: number;
  y: number;
  activated: boolean;
}

export interface Enemy3D {
  node: TransformNode;
  x: number;
  y: number;
  originY: number;
  minX: number;
  maxX: number;
  speed: number;
  direction: 1 | -1;
  flying: boolean;
  amplitude: number;
  phase: number;
  defeated: boolean;
}

export interface Boss3D {
  node: TransformNode;
  x: number;
  y: number;
  vy: number;
  minX: number;
  maxX: number;
  direction: 1 | -1;
  hp: number;
  maxHp: number;
  hurtCooldownMs: number;
  jumpTimerMs: number;
  defeated: boolean;
  onGround: boolean;
  bodyMesh: Mesh;
}

export interface BuiltWorldBabylon {
  root: TransformNode;
  sunLight: DirectionalLight;
  shadowGen: ShadowGenerator;
  propMats: WorldPropMats;
  solids: SolidRect3D[];
  breakables: BreakableBlock3D[];
  movingPlatforms: MovingPlatform3D[];
  crumblePlatforms: CrumblePlatform3D[];
  bouncePads: BouncePad3D[];
  speedRings: SpeedRing3D[];
  powerUps: PowerUp3D[];
  coins: Coin3D[];
  hazards: Hazard3D[];
  checkpoints: Checkpoint3D[];
  enemies: Enemy3D[];
  boss: Boss3D | null;
  portalPos: Vector3 | null;
  portalVortex: Mesh | null;
  princessActor: CharacterActor3D | null;
  princessCage: TransformNode | null;
  princessPos: Vector3 | null;
  clouds: TransformNode[];
  torchLights: PointLight[];
  waterfallMats: StandardMaterial[];
  lavaMat: StandardMaterial | null;
  particleSystems: ParticleSystem[];
}

export class WorldBuilderBabylon {
  public static buildPowerUpMesh(type: PowerUpType, scene: Scene): TransformNode {
    const n = new TransformNode(`pu_${type}_${Math.random()}`, scene);
    if (type === 'star_power') {
      const m = new StandardMaterial(`pm_star_${Math.random()}`, scene);
      m.diffuseColor = Color3.FromHexString('#facc15');
      m.emissiveColor = Color3.FromHexString('#ec4899');
      const star = MeshBuilder.CreatePolyhedron('pu_star', { type: 2, size: 0.48 }, scene);
      star.material = m;
      star.parent = n;
      const pl = new PointLight('pu_sl', Vector3.Zero(), scene);
      pl.diffuse = Color3.FromHexString('#f472b6');
      pl.intensity = 2.0;
      pl.range = 5;
      pl.parent = n;
    } else if (type === 'shield') {
      const m = new StandardMaterial(`pm_sh_${Math.random()}`, scene);
      m.diffuseColor = Color3.FromHexString('#22d3ee');
      m.emissiveColor = Color3.FromHexString('#06b6d4');
      const gem = MeshBuilder.CreatePolyhedron('pu_sh', { type: 1, size: 0.48 }, scene);
      gem.scaling.set(0.9, 1.2, 0.7);
      gem.material = m;
      gem.parent = n;
      const pl = new PointLight('pu_hl', Vector3.Zero(), scene);
      pl.diffuse = Color3.FromHexString('#22d3ee');
      pl.intensity = 2.0;
      pl.range = 5;
      pl.parent = n;
    } else {
      const m = new StandardMaterial(`pm_ht_${Math.random()}`, scene);
      m.diffuseColor = Color3.FromHexString('#f43f5e');
      m.emissiveColor = Color3.FromHexString('#e11d48');
      const sp = MeshBuilder.CreateSphere('pu_ht', { diameter: 0.72, segments: 14 }, scene);
      sp.scaling.set(1.15, 0.95, 0.6);
      sp.material = m;
      sp.parent = n;
    }
    return n;
  }

  public static buildLevel(level: LevelData, scene: Scene): BuiltWorldBabylon {
    const root = new TransformNode('level_root', scene);
    const theme = level.theme;
    const worldW = level.worldWidth * WORLD_SCALE;
    const groundMats = TexturesBabylon.createThemeGround(scene, theme.id);
    const propMats = TexturesBabylon.createPropMaterials(scene);
    const particleSystems: ParticleSystem[] = [];
    const waterfallMats: StandardMaterial[] = [];

    // GlowLayer for cinema-grade emissive bloom on crystals, portals, lava & torches
    const glow = new GlowLayer('glow', scene);
    glow.intensity = theme.id === 'cave' || theme.id === 'castle' ? 0.72 : 0.48;

    // Atmospheric Sky Dome
    const sky = MeshBuilder.CreateSphere('skyDome', { diameter: 360, sideOrientation: 1 }, scene);
    const skyShader = new ShaderMaterial(
      'skyShader',
      scene,
      {
        vertexSource: `
          precision highp float;
          attribute vec3 position;
          uniform mat4 worldViewProjection;
          uniform mat4 world;
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = world * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = worldViewProjection * vec4(position, 1.0);
          }
        `,
        fragmentSource: `
          precision highp float;
          uniform vec3 topColor;
          uniform vec3 bottomColor;
          varying vec3 vWorldPos;
          void main() {
            float h = clamp(normalize(vWorldPos).y * 1.45 + 0.35, 0.0, 1.0);
            gl_FragColor = vec4(mix(bottomColor, topColor, h), 1.0);
          }
        `,
      },
      {
        attributes: ['position'],
        uniforms: ['world', 'worldViewProjection', 'topColor', 'bottomColor'],
      },
    );
    skyShader.setColor3('topColor', Color3.FromHexString(theme.skyTop));
    skyShader.setColor3('bottomColor', Color3.FromHexString(theme.skyBottom));
    sky.material = skyShader;
    sky.position.set(worldW * 0.5, 8, 0);
    sky.parent = root;

    // Lighting
    const hemi = new HemisphericLight('hemi', new Vector3(0.2, 1, 0.3), scene);
    hemi.intensity = theme.id === 'cave' ? 0.92 : 1.15;
    hemi.diffuse = Color3.FromHexString(
      theme.id === 'castle' ? '#f5d0fe' : theme.id === 'cave' ? '#bae6fd' : '#fffbeb',
    );
    hemi.groundColor = Color3.FromHexString(
      theme.id === 'meadow' ? '#14532d' : theme.id === 'castle' ? '#7f1d1d' : '#1e293b',
    );

    const sunLight = new DirectionalLight('sun', new Vector3(-0.42, -0.78, 0.45), scene);
    sunLight.position = new Vector3(14, 24, -14);
    sunLight.intensity = theme.id === 'castle' ? 1.45 : theme.id === 'cave' ? 1.3 : 1.9;
    const shadowGen = new ShadowGenerator(2048, sunLight);
    shadowGen.usePercentageCloserFiltering = true;
    shadowGen.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;

    // Konsept C Rich 3D Scenery
    const clouds: TransformNode[] = [];
    const torchLights: PointLight[] = [];
    let lavaMat: StandardMaterial | null = null;

    if (theme.id === 'meadow') {
      // Güneş + Hacimsel Altın Güneş Işınları (God-Rays!)
      const sun = MeshBuilder.CreateSphere('sun_orb', { diameter: 9 }, scene);
      const sm = new StandardMaterial('sun_mat', scene);
      sm.emissiveColor = Color3.FromHexString('#fef08a');
      sm.disableLighting = true;
      sun.material = sm;
      sun.position.set(worldW * 0.35, 24, 38);
      sun.parent = root;

      for (let rx = 8; rx < worldW; rx += 22) {
        const ray = MeshBuilder.CreatePlane(`ray_${rx}`, { width: 5.5, height: 28 }, scene);
        ray.position.set(rx, 13, 6);
        ray.rotation.z = -0.38;
        ray.material = propMats.sunbeam;
        ray.parent = root;
      }

      // Antik taş kemerler, şelaleler ve dev yosunlu ağaçlar
      for (let x = -4; x < worldW + 24; x += 15) {
        const cliffH = 11 + (x % 6);
        const bgCliff = MeshBuilder.CreateCylinder(
          `cliff_${x}`,
          { diameterTop: 7, diameterBottom: 11, height: cliffH, tessellation: 8 },
          scene,
        );
        bgCliff.position.set(x, cliffH * 0.35, 16 + (x % 7));
        bgCliff.material = groundMats.body;
        bgCliff.parent = root;

        // Akan Şelale + Sis Parçacıkları
        if (x % 30 === 11 || x === 11) {
          const wf = MeshBuilder.CreatePlane(`wf_${x}`, { width: 3.4, height: cliffH * 0.9 }, scene);
          wf.position.set(x, cliffH * 0.38, 12.2);
          wf.material = propMats.waterfall;
          wf.parent = root;
          waterfallMats.push(propMats.waterfall);

          const mist = new ParticleSystem(`mist_${x}`, 40, scene);
          mist.emitter = new Vector3(x, 1.2, 11.8);
          mist.color1 = new Color4(1, 1, 1, 0.45);
          mist.color2 = new Color4(0.85, 0.95, 1, 0.12);
          mist.minSize = 0.6;
          mist.maxSize = 1.8;
          mist.minLifeTime = 1.0;
          mist.maxLifeTime = 2.0;
          mist.emitRate = 18;
          mist.direction1 = new Vector3(-1, 1.4, -0.5);
          mist.direction2 = new Vector3(1, 2.2, 0.5);
          mist.start();
          particleSystems.push(mist);
        }

        // Antik yosunlu taş kemer kalıntısı
        const archCol = MeshBuilder.CreateBox(`acol_${x}`, { width: 1.4, height: 8.5, depth: 1.4 }, scene);
        archCol.position.set(x + 6, 5.2, 8.2);
        archCol.material = groundMats.stoneTrim;
        archCol.parent = root;

        // Dev ağaç gövdesi + katmanlı yaprak tacı
        const trunk = MeshBuilder.CreateCylinder(
          `trunk_${x}`,
          { diameterTop: 0.7, diameterBottom: 1.15, height: 5.5, tessellation: 10 },
          scene,
        );
        trunk.position.set(x - 4, 4.2, 6.8);
        const tMat = new StandardMaterial(`tmat_${x}`, scene);
        tMat.diffuseColor = Color3.FromHexString('#5c3d2e');
        trunk.material = tMat;
        trunk.parent = root;

        const crown = MeshBuilder.CreateIcoSphere(`crown_${x}`, { radius: 2.5, subdivisions: 2 }, scene);
        crown.scaling.set(1.2, 0.88, 1.0);
        crown.position.set(x - 4, 7.6, 6.8);
        const cMat = new StandardMaterial(`cmat_${x}`, scene);
        cMat.diffuseColor = Color3.FromHexString(x % 2 === 0 ? '#2f853b' : '#3ea646');
        crown.material = cMat;
        crown.parent = root;
      }

      // Yüzen bulutlar
      for (let x = -4; x < worldW + 24; x += 18) {
        const cl = this.createCloud(scene);
        cl.position.set(x, 14.5 + (x % 4), 14 + (x % 6));
        cl.parent = root;
        clouds.push(cl);
      }
    } else if (theme.id === 'cave') {
      for (let x = -4; x < worldW + 18; x += 9) {
        const col = x % 2 === 0 ? '#22d3ee' : '#c084fc';
        const sp = MeshBuilder.CreateCylinder(
          `ccry_${x}`,
          { diameterTop: 0, diameterBottom: 1.8, height: 6.5 + (x % 3), tessellation: 6 },
          scene,
        );
        sp.position.set(x, 3.8, 7.2);
        const cm = new StandardMaterial(`ccrym_${x}`, scene);
        cm.diffuseColor = Color3.FromHexString(col);
        cm.emissiveColor = Color3.FromHexString(col);
        sp.material = cm;
        sp.parent = root;
        if (x % 18 === 0) {
          const pl = new PointLight(`cpl_${x}`, new Vector3(x, 5.5, 4), scene);
          pl.diffuse = Color3.FromHexString(col);
          pl.intensity = 2.6;
          pl.range = 16;
          pl.parent = root;
        }
      }
    } else if (theme.id === 'sky') {
      const cols = ['#f472b6', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#c084fc'];
      cols.forEach((c, i) => {
        const arc = MeshBuilder.CreateTorus(
          `rb_${i}`,
          { diameter: 56 - i * 2.2, thickness: 1.1, tessellation: 42 },
          scene,
        );
        arc.position.set(worldW * 0.4, 2, 24);
        const rm = new StandardMaterial(`rbm_${i}`, scene);
        rm.emissiveColor = Color3.FromHexString(c);
        rm.alpha = 0.42;
        arc.material = rm;
        arc.parent = root;
      });
      for (let x = -4; x < worldW + 22; x += 14) {
        const cl = this.createCloud(scene);
        cl.position.set(x, 12.5 + (x % 5), 11 + (x % 6));
        cl.parent = root;
        clouds.push(cl);
      }
    } else {
      lavaMat = new StandardMaterial('lava_mat', scene);
      lavaMat.diffuseColor = Color3.FromHexString('#ea580c');
      lavaMat.emissiveColor = Color3.FromHexString('#dc2626');
      const lava = MeshBuilder.CreateGround('lava_plane', { width: worldW + 60, height: 34 }, scene);
      lava.position.set(worldW * 0.5, 0.2, 0);
      lava.material = lavaMat;
      lava.parent = root;

      for (let x = -4; x < worldW + 18; x += 12) {
        const pillar = MeshBuilder.CreateBox(`cpil_${x}`, { width: 2.5, height: 22, depth: 2.5 }, scene);
        pillar.position.set(x, 9, 8.2);
        pillar.material = groundMats.body;
        pillar.parent = root;
        if (x % 24 === 0) {
          const tl = new PointLight(`ctl_${x}`, new Vector3(x, 9.2, 4.5), scene);
          tl.diffuse = Color3.FromHexString('#fb923c');
          tl.intensity = 3.2;
          tl.range = 16;
          tl.parent = root;
          torchLights.push(tl);
        }
      }
    }

    // Zemin & Antik Köprü Platformlar
    const solids: SolidRect3D[] = [];
    for (const p of level.platforms) {
      const w = p.width * WORLD_SCALE;
      const h = p.height * WORLD_SCALE;
      const cx = pxToX(p.x + p.width / 2);
      const topY = pxToY(p.y);
      const cy = topY - h / 2;

      if (p.style === 'ledge' && theme.id === 'meadow') {
        // Konsept C ahşap köprü platform + taş korkuluk babaları!
        const plank = MeshBuilder.CreateBox(
          `bridge_${p.x}`,
          { width: w, height: h, depth: PLATFORM_DEPTH },
          scene,
        );
        plank.position.set(cx, cy, 0);
        plank.material = groundMats.bridgeWood;
        plank.receiveShadows = true;
        plank.parent = root;
        shadowGen.addShadowCaster(plank, false);

        for (const sx of [-w / 2 + 0.35, w / 2 - 0.35]) {
          const post = MeshBuilder.CreateBox(
            `post_${p.x}_${sx}`,
            { width: 0.34, height: 0.95, depth: 0.34 },
            scene,
          );
          post.position.set(cx + sx, topY + 0.45, PLATFORM_DEPTH * 0.44);
          post.material = groundMats.stoneTrim;
          post.parent = root;
        }
      } else {
        const body = MeshBuilder.CreateBox(
          `plat_${p.x}`,
          { width: w, height: h, depth: PLATFORM_DEPTH },
          scene,
        );
        body.position.set(cx, cy, 0);
        body.material = groundMats.body;
        body.receiveShadows = true;
        body.parent = root;

        const crustH = p.style === 'ledge' ? 0.34 : 0.46;
        const crust = MeshBuilder.CreateBox(
          `crust_${p.x}`,
          { width: w + 0.2, height: crustH, depth: PLATFORM_DEPTH + 0.28 },
          scene,
        );
        crust.position.set(cx, topY - crustH / 2 + 0.04, 0);
        crust.material = groundMats.top;
        crust.receiveShadows = true;
        crust.parent = root;
        shadowGen.addShadowCaster(crust, false);
      }

      solids.push({ minX: cx - w / 2, maxX: cx + w / 2, minY: topY - h, maxY: topY });
    }

    // Kırılabilir Rün Kristal & Yıldız Hazine Küpleri
    const breakables: BreakableBlock3D[] = [];
    for (const b of level.breakableBricks) {
      const bx = pxToX(b.x + 22);
      const by = pxToY(b.y + 22);
      const mesh = MeshBuilder.CreateBox(`blk_${b.x}_${b.y}`, { width: 1.1, height: 1.1, depth: 1.4 }, scene);
      mesh.position.set(bx, by, 0);
      mesh.material = b.hasStar ? propMats.starCube : propMats.runeBlock;
      mesh.receiveShadows = true;
      mesh.parent = root;
      shadowGen.addShadowCaster(mesh, false);
      breakables.push({ mesh, x: bx, y: by, size: 1.1, hasStar: Boolean(b.hasStar), broken: false });
    }

    // Hareketli Hover Platformlar
    const movingPlatforms: MovingPlatform3D[] = [];
    for (const mp of level.movingPlatforms) {
      const w = mp.width * WORLD_SCALE;
      const h = 0.56;
      const ox = pxToX(mp.x);
      const oy = pxToY(mp.y);
      const node = new TransformNode(`mp_${mp.x}`, scene);
      node.parent = root;
      const deck = MeshBuilder.CreateBox(`mpd_${mp.x}`, { width: w, height: h, depth: 2.6 }, scene);
      deck.material = propMats.hoverDeck;
      deck.receiveShadows = true;
      deck.parent = node;
      shadowGen.addShadowCaster(deck, false);
      for (const tx of [-w * 0.32, w * 0.32]) {
        const glowPad = MeshBuilder.CreateCylinder(
          `mpg_${mp.x}_${tx}`,
          { diameterTop: 0.45, diameterBottom: 0.65, height: 0.24, tessellation: 10 },
          scene,
        );
        glowPad.position.set(tx, -0.34, 0);
        glowPad.material = propMats.hoverGlow;
        glowPad.parent = node;
      }
      node.position.set(ox, oy, 0);
      movingPlatforms.push({
        node,
        def: mp,
        originX: ox,
        originY: oy,
        width: w,
        height: h,
        prevX: ox,
        prevY: oy,
        x: ox,
        y: oy,
        phase: mp.startOffset ?? 0,
      });
    }

    // Çöken Platformlar
    const crumblePlatforms: CrumblePlatform3D[] = [];
    for (const cp of level.crumblePlatforms) {
      const w = (cp.width ?? 110) * WORLD_SCALE;
      const h = 0.58;
      const ox = pxToX(cp.x);
      const oy = pxToY(cp.y);
      const mesh = MeshBuilder.CreateBox(`cr_${cp.x}`, { width: w, height: h, depth: 2.4 }, scene);
      mesh.position.set(ox, oy, 0);
      mesh.material = propMats.crumble;
      mesh.receiveShadows = true;
      mesh.parent = root;
      crumblePlatforms.push({
        mesh,
        def: cp,
        originX: ox,
        originY: oy,
        width: w,
        height: h,
        state: 'solid',
        timerMs: 0,
      });
    }

    // Zıplama Pedleri
    const bouncePads: BouncePad3D[] = [];
    for (const bp of level.bouncePads) {
      const bx = pxToX(bp.x);
      const by = pxToY(bp.y);
      const node = new TransformNode(`bp_${bp.x}`, scene);
      node.position.set(bx, by, 0);
      node.parent = root;
      const base = MeshBuilder.CreateCylinder(
        `bpb_${bp.x}`,
        { diameterTop: 1.35, diameterBottom: 1.55, height: 0.28, tessellation: 18 },
        scene,
      );
      base.position.y = -0.14;
      base.material = propMats.bounceBase;
      base.parent = node;
      const cushion = MeshBuilder.CreateCylinder(
        `bpc_${bp.x}`,
        { diameterTop: 1.3, diameterBottom: 1.24, height: 0.24, tessellation: 18 },
        scene,
      );
      cushion.position.y = 0.16;
      cushion.material = propMats.bouncePad;
      cushion.parent = node;
      bouncePads.push({
        node,
        cushion,
        x: bx,
        y: by,
        power: bp.power ? Math.abs(bp.power) * WORLD_SCALE : 19.2,
        bounceAnim: 0,
      });
    }

    // Hız Halkaları
    const speedRings: SpeedRing3D[] = [];
    for (const sr of level.speedRings) {
      const rx = pxToX(sr.x);
      const ry = pxToY(sr.y);
      const node = new TransformNode(`sr_${sr.x}`, scene);
      node.position.set(rx, ry, 0);
      node.parent = root;
      const torus = MeshBuilder.CreateTorus(`srt_${sr.x}`, { diameter: 1.5, thickness: 0.22, tessellation: 28 }, scene);
      torus.rotation.x = Math.PI / 2;
      const tm = new StandardMaterial(`srm_${sr.x}`, scene);
      tm.diffuseColor = Color3.FromHexString('#38bdf8');
      tm.emissiveColor = Color3.FromHexString('#0ea5e9');
      torus.material = tm;
      torus.parent = node;
      speedRings.push({ node, x: rx, y: ry, collected: false });
    }

    // Güçlendirme Kristalleri
    const powerUps: PowerUp3D[] = [];
    for (const pu of level.powerUps) {
      const px = pxToX(pu.x);
      const py = pxToY(pu.y);
      const node = this.buildPowerUpMesh(pu.type, scene);
      node.position.set(px, py, 0);
      node.parent = root;
      powerUps.push({ node, x: px, y: py, originY: py, type: pu.type, collected: false });
    }

    // Altın Yıldızlar
    const coins: Coin3D[] = [];
    for (const c of level.coins) {
      const cx = pxToX(c.x);
      const cy = pxToY(c.y);
      const mesh = MeshBuilder.CreatePolyhedron(`coin_${c.x}_${c.y}`, { type: 2, size: 0.34 }, scene);
      mesh.position.set(cx, cy, 0);
      mesh.material = propMats.goldCoin;
      mesh.parent = root;
      coins.push({
        mesh,
        x: cx,
        y: cy,
        originY: cy,
        value: c.value ?? 100,
        phase: cx * 0.6,
        collected: false,
      });
    }

    // Kristal Diken Tuzakları
    const hazards: Hazard3D[] = [];
    for (const h of level.hazards) {
      const count = h.count ?? 1;
      for (let i = 0; i < count; i += 1) {
        const sx = pxToX(h.x + i * 32 + 16);
        const sy = pxToY(h.y);
        const cone = MeshBuilder.CreateCylinder(
          `spk_${h.x}_${i}`,
          { diameterTop: 0, diameterBottom: 0.68, height: 0.82, tessellation: 6 },
          scene,
        );
        cone.position.set(sx, sy + 0.41, 0);
        cone.material = propMats.spike;
        cone.parent = root;
        hazards.push({ minX: sx - 0.32, maxX: sx + 0.32, minY: sy, maxY: sy + 0.78 });
      }
    }

    // Checkpoints
    const checkpoints: Checkpoint3D[] = [];
    for (const cp of level.checkpoints) {
      checkpoints.push(this.buildCheckpoint(root, cp, scene));
    }

    // Yaratıklar
    const enemies: Enemy3D[] = [];
    for (const eDef of level.enemies) {
      enemies.push(this.buildEnemy(root, eDef, scene, shadowGen));
    }

    // Boss
    const boss = level.boss ? this.buildBoss(root, level.boss, scene, shadowGen) : null;

    // Hedef (Antik Yıldız Geçidi veya Feleksan)
    let portalPos: Vector3 | null = null;
    let portalVortex: Mesh | null = null;
    let princessActor: CharacterActor3D | null = null;
    let princessCage: TransformNode | null = null;
    let princessPos: Vector3 | null = null;

    if (level.goal.type === 'portal') {
      const px = pxToX(level.goal.x);
      const py = pxToY(level.goal.y);
      const pNode = new TransformNode('star_portal', scene);
      pNode.position.set(px, py, 0);
      pNode.parent = root;

      const arch = MeshBuilder.CreateTorus('p_arch', { diameter: 3.1, thickness: 0.52, tessellation: 32 }, scene);
      arch.position.y = 1.85;
      arch.material = propMats.portalArch;
      arch.parent = pNode;
      portalVortex = MeshBuilder.CreateDisc('p_vortex', { radius: 1.4, tessellation: 32 }, scene);
      portalVortex.position.set(0, 1.85, 0);
      portalVortex.material = propMats.portalVortex;
      portalVortex.parent = pNode;
      const pLight = new PointLight('p_light', new Vector3(0, 1.85, -1.2), scene);
      pLight.diffuse = Color3.FromHexString('#facc15');
      pLight.intensity = 4.2;
      pLight.range = 12;
      pLight.parent = pNode;
      portalPos = new Vector3(px, py + 1.5, 0);
    } else {
      const px = pxToX(level.goal.x);
      const py = pxToY(level.goal.y) - 0.9;
      princessActor = new CharacterActor3D('feleksan', scene, shadowGen);
      princessActor.root.position.set(px, py, 0);
      princessActor.root.parent = root;

      princessCage = new TransformNode('feleksan_cage', scene);
      princessCage.position.set(px, py, 0);
      princessCage.parent = root;
      const barMat = new StandardMaterial('bar_mat', scene);
      barMat.diffuseColor = Color3.FromHexString('#facc15');
      barMat.emissiveColor = new Color3(0.35, 0.25, 0.05);
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        const bar = MeshBuilder.CreateCylinder(
          `cbar_${i}`,
          { diameter: 0.11, height: 2.7, tessellation: 8 },
          scene,
        );
        bar.position.set(Math.cos(a) * 1.18, 1.35, Math.sin(a) * 1.18);
        bar.material = barMat;
        bar.parent = princessCage;
      }
      princessPos = new Vector3(px, py + 1.1, 0);
    }

    return {
      root,
      sunLight,
      shadowGen,
      propMats,
      solids,
      breakables,
      movingPlatforms,
      crumblePlatforms,
      bouncePads,
      speedRings,
      powerUps,
      coins,
      hazards,
      checkpoints,
      enemies,
      boss,
      portalPos,
      portalVortex,
      princessActor,
      princessCage,
      princessPos,
      clouds,
      torchLights,
      waterfallMats,
      lavaMat,
      particleSystems,
    };
  }

  private static createCloud(scene: Scene): TransformNode {
    const g = new TransformNode(`cloud_${Math.random()}`, scene);
    const m = new StandardMaterial(`cm_${Math.random()}`, scene);
    m.diffuseColor = Color3.FromHexString('#ffffff');
    m.emissiveColor = new Color3(0.28, 0.32, 0.38);
    const parts = [
      [0, 0, 0, 2.8],
      [-1.3, -0.25, 0, 2.0],
      [1.3, -0.25, 0, 2.1],
    ];
    for (const [x, y, z, d] of parts) {
      const s = MeshBuilder.CreateSphere('cs', { diameter: d, segments: 12 }, scene);
      s.position.set(x, y, z);
      s.material = m;
      s.parent = g;
    }
    return g;
  }

  private static buildCheckpoint(root: TransformNode, cp: CheckpointDef, scene: Scene): Checkpoint3D {
    const x = pxToX(cp.x);
    const y = pxToY(cp.y);
    const node = new TransformNode(`cp_${cp.x}`, scene);
    node.position.set(x, y, 0);
    node.parent = root;
    const ped = MeshBuilder.CreateCylinder(
      `cpp_${cp.x}`,
      { diameterTop: 0.9, diameterBottom: 1.25, height: 0.6, tessellation: 8 },
      scene,
    );
    ped.position.y = 0.3;
    const pm = new StandardMaterial(`cppm_${cp.x}`, scene);
    pm.diffuseColor = Color3.FromHexString('#475569');
    ped.material = pm;
    ped.parent = node;

    const crystal = MeshBuilder.CreatePolyhedron(`cpc_${cp.x}`, { type: 1, size: 0.45 }, scene);
    crystal.position.y = 1.9;
    const cm = new StandardMaterial(`cpcm_${cp.x}`, scene);
    cm.diffuseColor = Color3.FromHexString('#94a3b8');
    cm.emissiveColor = Color3.FromHexString('#334155');
    crystal.material = cm;
    crystal.parent = node;

    const light = new PointLight(`cpl_${cp.x}`, new Vector3(0, 2.0, 0), scene);
    light.diffuse = Color3.FromHexString('#facc15');
    light.intensity = 0;
    light.range = 9;
    light.parent = node;
    return { node, crystal, light, x, y, activated: false };
  }

  private static buildEnemy(
    root: TransformNode,
    def: EnemyDef,
    scene: Scene,
    shadowGen: ShadowGenerator,
  ): Enemy3D {
    const variant = def.variant ?? 'bug';
    const x = pxToX(def.x);
    const y = pxToY(def.y);
    const node = new TransformNode(`en_${def.x}`, scene);
    node.position.set(x, y, 0);
    node.parent = root;

    const col =
      variant === 'bug'
        ? '#0d9488'
        : variant === 'spirit'
          ? '#22d3ee'
          : variant === 'cloud'
            ? '#4f46e5'
            : '#7e22ce';
    const em = new StandardMaterial(`enm_${def.x}`, scene);
    em.diffuseColor = Color3.FromHexString(col);
    em.emissiveColor = Color3.FromHexString(variant === 'spirit' ? '#0891b2' : '#1e1b4b');

    const body =
      variant === 'spirit'
        ? MeshBuilder.CreatePolyhedron(`enb_${def.x}`, { type: 1, size: 0.56 }, scene)
        : MeshBuilder.CreateSphere(`enb_${def.x}`, { diameter: 1.05, segments: 14 }, scene);
    body.material = em;
    body.parent = node;
    shadowGen.addShadowCaster(body, false);

    const eyeMat = new StandardMaterial(`eyem_${def.x}`, scene);
    eyeMat.emissiveColor = Color3.FromHexString('#fef08a');
    for (const sz of [-0.22, 0.22]) {
      const eye = MeshBuilder.CreateSphere(`eye_${def.x}_${sz}`, { diameter: 0.22, segments: 8 }, scene);
      eye.position.set(0.42, 0.14, sz);
      eye.material = eyeMat;
      eye.parent = node;
    }

    return {
      node,
      x,
      y,
      originY: y,
      minX: pxToX(def.minX),
      maxX: pxToX(def.maxX),
      speed: def.speed * WORLD_SCALE,
      direction: -1,
      flying: Boolean(def.flying),
      amplitude: (def.amplitude ?? 42) * WORLD_SCALE,
      phase: Math.random() * Math.PI * 2,
      defeated: false,
    };
  }

  private static buildBoss(
    root: TransformNode,
    def: BossDef,
    scene: Scene,
    shadowGen: ShadowGenerator,
  ): Boss3D {
    const x = pxToX(def.x);
    const y = pxToY(def.y);
    const node = new TransformNode('boss_shadow_king', scene);
    node.position.set(x, y, 0);
    node.parent = root;

    const bm = new StandardMaterial('boss_mat', scene);
    bm.diffuseColor = Color3.FromHexString('#581c87');
    bm.emissiveColor = Color3.FromHexString('#3b0764');

    const bodyMesh = MeshBuilder.CreateCapsule('boss_body', { radius: 0.9, height: 2.5 }, scene);
    bodyMesh.position.y = 1.25;
    bodyMesh.material = bm;
    bodyMesh.parent = node;
    shadowGen.addShadowCaster(bodyMesh, false);

    const crownMat = new StandardMaterial('bcrown_mat', scene);
    crownMat.diffuseColor = Color3.FromHexString('#facc15');
    crownMat.emissiveColor = Color3.FromHexString('#ca8a04');
    const crown = MeshBuilder.CreateCylinder(
      'bcrown',
      { diameterTop: 1.25, diameterBottom: 1.0, height: 0.45, tessellation: 10 },
      scene,
    );
    crown.position.y = 2.6;
    crown.material = crownMat;
    crown.parent = node;

    const eyeMat = new StandardMaterial('beye_mat', scene);
    eyeMat.emissiveColor = Color3.FromHexString('#fef08a');
    for (const sz of [-0.32, 0.32]) {
      const e = MeshBuilder.CreateSphere(`beye_${sz}`, { diameter: 0.32, segments: 10 }, scene);
      e.position.set(0.75, 1.7, sz);
      e.material = eyeMat;
      e.parent = node;
    }

    return {
      node,
      x,
      y,
      vy: 0,
      minX: pxToX(def.minX),
      maxX: pxToX(def.maxX),
      direction: -1,
      hp: 3,
      maxHp: 3,
      hurtCooldownMs: 0,
      jumpTimerMs: 2200,
      defeated: false,
      onGround: false,
      bodyMesh,
    };
  }
}
