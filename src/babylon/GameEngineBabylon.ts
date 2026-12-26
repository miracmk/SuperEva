import {
  Color3,
  Color4,
  DefaultRenderingPipeline,
  DirectionalLight,
  Engine,
  FreeCamera,
  HemisphericLight,
  Matrix,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  ParticleSystem,
  Scene,
  SceneInstrumentation,
  ShadowGenerator,
  Texture,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { CHARACTER_CONFIGS, type CharacterConfig } from '../config/characterConfig';
import {
  COOP_CONSTANTS,
  GRAVITY_3D,
  PHYSICS_CONSTANTS,
  SCORE_VALUES,
  WORLD_SCALE,
  pxToX,
  pxToY,
} from '../config/gameConfig';
import { LEVELS } from '../levels';
import type { LevelData, PowerUpType } from '../levels/LevelTypes';
import { audioSystem } from '../systems/AudioSystem';
import type { AutoPartnerMode, TouchAction, TouchPlayerId } from '../ui/TouchControls';
import { AssetLoaderBabylon } from './AssetManifest';
import { CharacterActor3D } from './CharacterActor3D';
import { TexturesBabylon } from './TexturesBabylon';
import { WorldBuilderBabylon, type BuiltWorldBabylon } from './WorldBuilderBabylon';

export type EngineMode = 'menu' | 'playing' | 'level_clear' | 'victory';

export interface ActivePowerHud {
  label: string;
  color: string;
}

export interface HudState {
  mode: EngineMode;
  levelId: number;
  totalLevels: number;
  levelName: string;
  score: number;
  muted: boolean;
  miracHearts: number;
  miracRespawnSec: number;
  miracPower: ActivePowerHud | null;
  elisHearts: number;
  elisRespawnSec: number;
  elisPower: ActivePowerHud | null;
  bossHp: number;
  bossMaxHp: number;
  bannerTitle: string;
  bannerSub: string;
}

export interface ProjectedLabel {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
  size?: 'sm' | 'md' | 'lg';
}

interface FloatingPopup {
  id: string;
  pos: Vector3;
  text: string;
  color: string;
  life: number;
}

interface PlayerState {
  config: CharacterConfig;
  actor: CharacterActor3D;
  x: number;
  y: number;
  vx: number;
  vy: number;
  halfW: number;
  height: number;
  facingDir: 1 | -1;
  onGround: boolean;
  wasOnGround: boolean;
  crouching: boolean;
  landingTimer: number;
  coyoteMs: number;
  jumpBufferMs: number;
  airJumps: number;
  hearts: number;
  invulnMs: number;
  downed: boolean;
  respawnMs: number;
  bubbleMs: number;
  starMs: number;
  shieldMs: number;
  speedMs: number;
  lastSafeX: number;
  lastSafeY: number;
  jumpWasDown: boolean;
}

export class GameEngineBabylon {
  private readonly canvas: HTMLCanvasElement;
  private readonly engine: Engine;
  private scene: Scene;
  private camera: FreeCamera;

  private readonly keysDown = new Set<string>();
  private readonly virtualDown = {
    mirac: { left: false, right: false, jump: false, crouch: false },
    elis_eva: { left: false, right: false, jump: false, crouch: false },
  };
  private autoPartnerMode: AutoPartnerMode = 'off';
  private readonly isMobile: boolean;
  private mode: EngineMode = 'menu';
  private levelIndex = 0;
  private levelData: LevelData = LEVELS[0];
  private world: BuiltWorldBabylon | null = null;
  private dioramaActors: CharacterActor3D[] = [];
  private menuFoamRings: Mesh[] = [];
  private menuWfFoamMat: PBRMaterial | null = null;
  private sceneInstrumentation: SceneInstrumentation | null = null;
  private confettiPs: ParticleSystem | null = null;

  private mirac!: PlayerState;
  private elis!: PlayerState;

  private score = 0;
  private elapsed = 0;
  private accumulator = 0;
  private hudAccum = 0;
  private highFiveCooldownMs = 0;
  private bossWarnCooldownMs = 0;
  private cubePowerToggle = 0;
  private popupSeq = 0;
  private activeCheckpoint: { x: number; y: number } | null = null;
  private bannerTitle = '';
  private bannerSub = '';
  private bannerEndMs = 0;
  private transitionMs = 0;
  private pendingTransition: (() => void) | null = null;
  private camX = 8;
  private camY = 5.5;
  private popups: FloatingPopup[] = [];

  private readonly onHudUpdate: (state: HudState) => void;
  private readonly onLabelsUpdate: (labels: ProjectedLabel[]) => void;
  private readonly onLoadingChange?: (loading: boolean, text?: string) => void;
  private loading = false;
  private sceneEpoch = 0;

  constructor(
    container: HTMLElement,
    onHudUpdate: (state: HudState) => void,
    onLabelsUpdate: (labels: ProjectedLabel[]) => void,
    onLoadingChange?: (loading: boolean, text?: string) => void,
  ) {
    this.onHudUpdate = onHudUpdate;
    this.onLabelsUpdate = onLabelsUpdate;
    this.onLoadingChange = onLoadingChange;

    this.canvas = document.createElement('canvas');
    container.appendChild(this.canvas);
    this.isMobile =
      window.matchMedia('(pointer: coarse)').matches ||
      (navigator.maxTouchPoints ?? 0) > 0 ||
      window.innerWidth < 900;
    this.engine = new Engine(this.canvas, true, { preserveDrawingBuffer: true, stencil: true });
    if (this.isMobile) {
      const cappedDpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.engine.setHardwareScalingLevel(1 / cappedDpr);
    }
    this.scene = new Scene(this.engine);
    this.camera = new FreeCamera('cam', new Vector3(0, 4, -18), this.scene);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('pointerdown', this.handlePointerUnlock, { passive: true });

    (window as unknown as { __superEvaMetrics?: () => Record<string, unknown> }).__superEvaMetrics =
      () => ({
        fps: Math.round(this.engine.getFps()),
        drawCalls: this.sceneInstrumentation?.drawCallsCounter.current ?? 0,
        activeMeshes: this.scene.getActiveMeshes().length,
        totalMaterials: this.scene.materials.length,
        mode: this.mode,
        levelId: this.levelData.id,
        bannerVisible: performance.now() < this.bannerEndMs,
      });

    void this.showMenu();
    this.engine.runRenderLoop(this.renderFrame);
  }

  private setLoading(active: boolean, text?: string): void {
    this.loading = active;
    this.onLoadingChange?.(active, text);
  }

  private resetScene(fogHex: string, fogDensity: number): void {
    this.sceneEpoch += 1;
    this.popups = [];
    this.confettiPs = null;
    this.world = null;
    this.dioramaActors = [];
    this.menuFoamRings = [];
    this.menuWfFoamMat = null;
    this.sceneInstrumentation?.dispose();
    this.sceneInstrumentation = null;
    this.scene.dispose();

    const s = new Scene(this.engine);
    s.clearColor = Color4.FromHexString(`${fogHex}FF`);
    if (fogDensity > 0) {
      s.fogMode = Scene.FOGMODE_EXP2;
      s.fogColor = Color3.FromHexString(fogHex);
      s.fogDensity = fogDensity;
    }

    const inst = new SceneInstrumentation(s);
    inst.captureFrameTime = false;
    this.sceneInstrumentation = inst;

    const cam = new FreeCamera('cam', new Vector3(0, 5, -15.4), s);
    cam.fov = 0.64;
    cam.maxZ = 1200;
    this.scene = s;
    this.camera = cam;

    // DefaultRenderingPipeline: ACES Tone Mapping, hafif Pixar Bloom, Sharpen, Vignette & FXAA!
    const pipe = new DefaultRenderingPipeline('pipeline', true, s, [cam]);
    pipe.bloomEnabled = true;
    pipe.bloomThreshold = 0.88;
    pipe.bloomWeight = 0.16;
    pipe.bloomKernel = this.isMobile ? 32 : 48;
    pipe.sharpenEnabled = !this.isMobile;
    if (!this.isMobile) {
      pipe.sharpen.edgeAmount = 0.22;
      pipe.sharpen.colorAmount = 1.0;
    }
    pipe.fxaaEnabled = true;
    pipe.imageProcessingEnabled = true;
    pipe.imageProcessing.toneMappingEnabled = true;
    pipe.imageProcessing.toneMappingType = 1; // ACES
    pipe.imageProcessing.exposure = 0.96;
    pipe.imageProcessing.contrast = 1.15;
    pipe.imageProcessing.vignetteEnabled = true;
    pipe.imageProcessing.vignetteWeight = 1.15;
    pipe.imageProcessing.vignetteStretch = 0.22;
    pipe.imageProcessing.vignetteColor = new Color4(0.06, 0.16, 0.34, 0.26);
  }

  private burstSparks(pos: Vector3, colorHex: string, count = 18): void {
    const ps = new ParticleSystem('burst', count, this.scene);
    ps.emitter = pos.clone();
    const c = Color3.FromHexString(colorHex);
    ps.color1 = new Color4(c.r, c.g, c.b, 1);
    ps.color2 = new Color4(1, 1, 1, 0.9);
    ps.minSize = 0.16;
    ps.maxSize = 0.38;
    ps.minLifeTime = 0.35;
    ps.maxLifeTime = 0.75;
    ps.direction1 = new Vector3(-3.5, 2, -2);
    ps.direction2 = new Vector3(3.5, 6, 2);
    ps.gravity = new Vector3(0, -10, 0);
    ps.manualEmitCount = count;
    ps.start();
    setTimeout(() => ps.dispose(), 900);
  }

  public async showMenu(): Promise<void> {
    this.setLoading(true, '3D Sahne & İskelet Karakterler Yükleniyor...');
    this.resetScene('#9bd4ff', 0.0042);
    const epoch = this.sceneEpoch;
    this.mode = 'menu';
    this.pendingTransition = null;
    this.bannerEndMs = 0;

    WorldBuilderBabylon.applyPixarSky(this.scene, 'meadow');
    await WorldBuilderBabylon.preloadMenuPack(this.scene);
    if (epoch !== this.sceneEpoch) return;

    const hemi = new HemisphericLight('mh', new Vector3(0, 1, -0.5), this.scene);
    hemi.intensity = 0.65;
    hemi.diffuse = Color3.FromHexString('#dcefff');
    hemi.groundColor = Color3.FromHexString('#3f8a29');
    const sun = new DirectionalLight('ms', new Vector3(-0.35, -0.75, 0.55), this.scene);
    sun.position = new Vector3(8, 16, -12);
    sun.intensity = 1.75;
    sun.shadowMinZ = 1;
    sun.shadowMaxZ = 55;
    const fill = new DirectionalLight('mfill', new Vector3(0.15, -0.25, 0.95), this.scene);
    fill.intensity = 0.45;
    fill.diffuse = Color3.FromHexString('#fff4d6');
    const sg = new ShadowGenerator(this.isMobile ? 1024 : 2048, sun);
    sg.usePercentageCloserFiltering = true;
    sg.filteringQuality = this.isMobile ? ShadowGenerator.QUALITY_LOW : ShadowGenerator.QUALITY_MEDIUM;
    sg.bias = 0.0008;
    sg.normalBias = 0.025;

    const mats = TexturesBabylon.createThemeGround(this.scene, 'meadow');
    const propMats = TexturesBabylon.createPropMaterials(this.scene);
    const menuRoot = new TransformNode('menu_env', this.scene);

    const sculptedIsland = AssetLoaderBabylon.instantiateSync('island_chunk', this.scene, menuRoot, {
      targetWidth: 12.6,
      targetHeight: 8.6,
      targetDepth: 10.6,
      alignBottom: false,
      receiveShadows: true,
    });
    if (sculptedIsland) {
      sculptedIsland.node.position.set(0, -4.25, 0);
    } else {
      const island = MeshBuilder.CreateCylinder(
        'm_island',
        { diameterTop: 11.4, diameterBottom: 8.6, height: 10.5, tessellation: 28 },
        this.scene,
      );
      island.position.y = -5.28;
      WorldBuilderBabylon.scaleMeshUVs(island, 4.2, 2.4);
      island.material = mats.body;
      island.receiveShadows = true;
    }

    const grass = MeshBuilder.CreateCylinder(
      'm_grass',
      { diameterTop: 11.8, diameterBottom: 11.3, height: 0.56, tessellation: 28 },
      this.scene,
    );
    grass.position.y = 0;
    WorldBuilderBabylon.scaleMeshUVs(grass, 3.2, 1.8);
    grass.material = mats.top;
    grass.receiveShadows = true;

    const menuDecor = WorldBuilderBabylon.populateMenuDiorama(menuRoot, mats, propMats, this.scene);
    this.menuFoamRings = menuDecor.foamRings;
    this.menuWfFoamMat = menuDecor.wfFoamMat;

    const m = new CharacterActor3D('mirac', this.scene, sg);
    m.root.position.set(-2.3, 0.28, -0.4);
    m.updateContactShadow(0.28, -2.3, 0.28, true);
    const f = new CharacterActor3D('feleksan', this.scene, sg);
    f.root.position.set(0, 0.28, 0.85);
    f.updateContactShadow(0.28, 0, 0.28, true);
    const e = new CharacterActor3D('elis_eva', this.scene, sg);
    e.root.position.set(2.3, 0.28, -0.4);
    e.updateContactShadow(0.28, 2.3, 0.28, true);
    this.dioramaActors = [m, f, e];

    await Promise.all([m.waitUntilReady(), f.waitUntilReady(), e.waitUntilReady()]);
    if (epoch !== this.sceneEpoch) return;

    const menuAspect = this.getViewportAspect();
    const menuCamZ = menuAspect < 1.0 ? -15.6 : -11.4;
    this.camera.position.set(0, 2.95, menuCamZ);
    this.camera.setTarget(new Vector3(0, 1.95, 0));
    this.setLoading(false);
    this.emitHud();
  }

  public async startLevel(
    levelIndex: number,
    keepScore = false,
    spawnAt?: { x: number; y: number },
  ): Promise<void> {
    audioSystem.unlock();
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
    this.levelData = LEVELS[this.levelIndex];
    if (!keepScore) this.score = 0;
    this.activeCheckpoint = spawnAt ?? null;
    this.mode = 'playing';
    this.pendingTransition = null;
    this.highFiveCooldownMs = 0;
    this.bossWarnCooldownMs = 0;
    this.cubePowerToggle = 0;

    this.setLoading(true, `Bölüm ${this.levelData.id}: ${this.levelData.name} Yükleniyor...`);
    const fogHex =
      this.levelData.theme.id === 'cave'
        ? '#0f172a'
        : this.levelData.theme.id === 'castle'
          ? '#270a18'
          : this.levelData.theme.id === 'sky'
            ? '#c7e6ff'
            : '#9bd4ff';
    const fogDensity =
      this.levelData.theme.id === 'cave'
        ? 0.0085
        : this.levelData.theme.id === 'castle'
          ? 0.0055
          : this.levelData.theme.id === 'sky'
            ? 0.0038
            : 0.0042;
    this.resetScene(fogHex, fogDensity);
    const epoch = this.sceneEpoch;

    const built = await WorldBuilderBabylon.buildLevel(this.levelData, this.scene, this.isMobile);
    if (epoch !== this.sceneEpoch) return;
    this.world = built;
    const lfill = new DirectionalLight('lfill', new Vector3(0.15, -0.22, 0.95), this.scene);
    lfill.intensity = 0.42;
    lfill.diffuse = Color3.FromHexString('#fff4d6');

    const mx = spawnAt ? spawnAt.x - 0.85 : pxToX(this.levelData.spawns.mirac.x);
    const my = spawnAt ? spawnAt.y + 0.5 : pxToY(this.levelData.spawns.mirac.y);
    const ex = spawnAt ? spawnAt.x + 0.85 : pxToX(this.levelData.spawns.elis_eva.x);
    const ey = spawnAt ? spawnAt.y + 0.5 : pxToY(this.levelData.spawns.elis_eva.y);

    this.mirac = this.createPlayerState(CHARACTER_CONFIGS.mirac, mx, my);
    this.elis = this.createPlayerState(CHARACTER_CONFIGS.elis_eva, ex, ey);
    await Promise.all([this.mirac.actor.waitUntilReady(), this.elis.actor.waitUntilReady()]);
    if (epoch !== this.sceneEpoch) return;

    this.camX = (mx + ex) / 2;
    this.camY = Math.max(4.6, (my + ey) / 2 + 1.5);
    this.camera.position.set(this.camX, this.camY + 1.6, -15.4);
    this.camera.setTarget(new Vector3(this.camX, this.camY - 0.15, 0));

    this.mirac.actor.updateContactShadow(this.findGroundYBelow(mx, my, this.mirac.halfW), mx, my, true);
    this.elis.actor.updateContactShadow(this.findGroundYBelow(ex, ey, this.elis.halfW), ex, ey, true);

    this.setLoading(false);
    this.showBanner(`Bölüm ${this.levelData.id}: ${this.levelData.name}`, this.levelData.subtitle, 2500);
    this.emitHud();
  }

  public async showVictory(): Promise<void> {
    this.setLoading(true, 'Zafer Sahnesi Hazırlanıyor...');
    this.resetScene('#312e81', 0);
    const epoch = this.sceneEpoch;
    this.mode = 'victory';
    audioSystem.playVictoryFanfare();

    WorldBuilderBabylon.applyPixarSky(this.scene, 'sky');
    new HemisphericLight('vh', new Vector3(0, 1, -0.5), this.scene).intensity = 1.25;
    const sun = new DirectionalLight('vs', new Vector3(-0.3, -0.8, 0.5), this.scene);
    sun.position = new Vector3(6, 14, -10);
    sun.intensity = 2.2;
    const vfill = new DirectionalLight('vfill', new Vector3(0.15, -0.25, 0.95), this.scene);
    vfill.intensity = 0.85;
    vfill.diffuse = Color3.FromHexString('#fff7ed');
    const sg = new ShadowGenerator(1024, sun);

    const stage = MeshBuilder.CreateCylinder(
      'v_stage',
      { diameterTop: 11, diameterBottom: 11.4, height: 1.4, tessellation: 32 },
      this.scene,
    );
    stage.position.y = -0.7;
    const sm = new PBRMaterial('vsm', this.scene);
    sm.albedoColor = Color3.FromHexString('#facc15');
    sm.emissiveColor = new Color3(0.2, 0.14, 0.02);
    sm.metallic = 0.72;
    sm.roughness = 0.28;
    stage.material = sm;
    stage.receiveShadows = true;

    const m = new CharacterActor3D('mirac', this.scene, sg);
    m.root.position.set(-2.4, 0, 0);
    m.updateContactShadow(0, -2.4, 0, true);
    const f = new CharacterActor3D('feleksan', this.scene, sg);
    f.root.position.set(0, 0, 0.25);
    f.updateContactShadow(0, 0, 0, true);
    const e = new CharacterActor3D('elis_eva', this.scene, sg);
    e.root.position.set(2.4, 0, 0);
    e.updateContactShadow(0, 2.4, 0, true);
    this.dioramaActors = [m, f, e];

    await Promise.all([m.waitUntilReady(), f.waitUntilReady(), e.waitUntilReady()]);
    if (epoch !== this.sceneEpoch) return;

    const ps = new ParticleSystem('confetti', 220, this.scene);
    ps.emitter = new Vector3(0, 7.5, 0);
    ps.minEmitBox = new Vector3(-7, 0, -2);
    ps.maxEmitBox = new Vector3(7, 0, 2);
    ps.color1 = new Color4(1, 0.85, 0.1, 1);
    ps.color2 = new Color4(0.95, 0.28, 0.65, 1);
    ps.colorDead = new Color4(0.22, 0.74, 0.97, 0.2);
    ps.minSize = 0.18;
    ps.maxSize = 0.34;
    ps.emitRate = 55;
    ps.minLifeTime = 2.8;
    ps.maxLifeTime = 4.2;
    ps.gravity = new Vector3(0, -1.8, 0);
    ps.start();
    this.confettiPs = ps;

    this.camera.position.set(0, 2.55, -8.8);
    this.camera.setTarget(new Vector3(0, 1.4, 0));
    this.setLoading(false);
    this.emitHud();
  }

  public setVirtualInput(id: TouchPlayerId, action: TouchAction, active: boolean): void {
    audioSystem.unlock();
    this.virtualDown[id][action] = active;
  }

  public setAutoPartner(mode: AutoPartnerMode): void {
    this.autoPartnerMode = mode;
  }

  private getViewportAspect(): number {
    const rw = this.engine.getRenderWidth() || window.innerWidth || 1280;
    const rh = this.engine.getRenderHeight() || window.innerHeight || 720;
    return rw / Math.max(1, rh);
  }

  private getGameplayCamZ(): number {
    const aspect = this.getViewportAspect();
    return aspect < 1.0 ? -19.8 : aspect < 1.35 ? -17.4 : -15.4;
  }

  private computeAiPartnerInput(
    follower: PlayerState,
    leader: PlayerState,
  ): { left: boolean; right: boolean; jump: boolean; crouch: boolean } {
    if (follower.downed || leader.downed) {
      return { left: false, right: false, jump: false, crouch: false };
    }
    const dx = leader.x - follower.x;
    const dy = leader.y - follower.y;
    const left = dx < -2.1;
    const right = dx > 2.1;
    let jump = dy > 1.3 && Math.abs(dx) < 5.5 && follower.onGround;
    if (!jump && this.world && (left || right)) {
      const lookDir = right ? 1 : -1;
      const aheadX = follower.x + lookDir * 1.45;
      for (const e of this.world.enemies) {
        if (!e.defeated && Math.abs(e.x - aheadX) < 1.0 && Math.abs(e.y - follower.y) < 1.3) {
          jump = true;
          break;
        }
      }
      if (!jump) {
        for (const h of this.world.hazards) {
          if (aheadX > h.minX - 0.6 && aheadX < h.maxX + 0.4 && Math.abs(h.minY - follower.y) < 1.4) {
            jump = true;
            break;
          }
        }
      }
      if (!jump) {
        for (const s of this.world.solids) {
          if (
            aheadX > s.minX &&
            aheadX < s.maxX &&
            s.maxY > follower.y + 0.35 &&
            s.maxY < follower.y + 2.8 &&
            follower.onGround
          ) {
            jump = true;
            break;
          }
        }
      }
    }
    return { left, right, jump, crouch: false };
  }

  private handlePointerUnlock = (): void => {
    audioSystem.unlock();
  };

  public toggleMute(): void {
    audioSystem.toggleMute();
    this.emitHud();
  }

  public restartCurrentLevel(): void {
    this.startLevel(this.levelIndex, true, this.activeCheckpoint ?? undefined);
  }

  private createPlayerState(config: CharacterConfig, x: number, y: number): PlayerState {
    const actor = new CharacterActor3D(config.id, this.scene, this.world?.shadowGen);
    actor.root.position.set(x, y, 0);
    return {
      config,
      actor,
      x,
      y,
      vx: 0,
      vy: 0,
      halfW: config.id === 'elis_eva' ? 0.38 : 0.44,
      height: config.id === 'elis_eva' ? 1.78 : 2.25,
      facingDir: 1,
      onGround: false,
      wasOnGround: false,
      crouching: false,
      landingTimer: 0,
      coyoteMs: 0,
      jumpBufferMs: 0,
      airJumps: 1,
      hearts: config.maxHearts,
      invulnMs: 0,
      downed: false,
      respawnMs: 0,
      bubbleMs: 0,
      starMs: 0,
      shieldMs: 0,
      speedMs: 0,
      lastSafeX: x,
      lastSafeY: y,
      jumpWasDown: false,
    };
  }

  private showBanner(title: string, sub: string, ms: number): void {
    this.bannerTitle = title;
    this.bannerSub = sub;
    this.bannerEndMs = performance.now() + ms;
  }

  private addPopup(x: number, y: number, text: string, color: string): void {
    this.popupSeq += 1;
    this.popups.push({
      id: `pop_${this.popupSeq}`,
      pos: new Vector3(x, y, -0.5),
      text,
      color,
      life: 1.05,
    });
  }

  private getPowerHud(p: PlayerState): ActivePowerHud | null {
    if (p.starMs > 0) return { label: `⚡ YILDIZ ${Math.ceil(p.starMs / 1000)}s`, color: '#b45309' };
    if (p.shieldMs > 0) return { label: `🛡️ KALKAN ${Math.ceil(p.shieldMs / 1000)}s`, color: '#0e7490' };
    if (p.speedMs > 0) return { label: `💨 HIZ ${Math.ceil(p.speedMs / 1000)}s`, color: '#0369a1' };
    return null;
  }

  private emitHud(): void {
    const boss = this.world?.boss;
    this.onHudUpdate({
      mode: this.mode,
      levelId: this.levelData.id,
      totalLevels: LEVELS.length,
      levelName: this.levelData.name,
      score: this.score,
      muted: audioSystem.isMuted,
      miracHearts: this.mirac ? this.mirac.hearts : 3,
      miracRespawnSec: this.mirac && this.mirac.downed ? Math.max(1, Math.ceil(this.mirac.respawnMs / 1000)) : 0,
      miracPower: this.mirac ? this.getPowerHud(this.mirac) : null,
      elisHearts: this.elis ? this.elis.hearts : 3,
      elisRespawnSec: this.elis && this.elis.downed ? Math.max(1, Math.ceil(this.elis.respawnMs / 1000)) : 0,
      elisPower: this.elis ? this.getPowerHud(this.elis) : null,
      bossHp: boss && !boss.defeated ? boss.hp : 0,
      bossMaxHp: boss && !boss.defeated ? boss.maxHp : 0,
      bannerTitle: performance.now() < this.bannerEndMs ? this.bannerTitle : '',
      bannerSub: performance.now() < this.bannerEndMs ? this.bannerSub : '',
    });
  }

  private projectPoint(pos: Vector3): { x: number; y: number } | null {
    const rw = this.engine.getRenderWidth();
    const rh = this.engine.getRenderHeight();
    const viewport = this.camera.viewport.toGlobal(rw, rh);
    const p = Vector3.Project(pos, Matrix.Identity(), this.scene.getTransformMatrix(), viewport);
    if (p.z < 0 || p.z > 1) return null;
    const dpr = this.engine.getHardwareScalingLevel();
    return { x: p.x * dpr, y: p.y * dpr };
  }

  private updateLabels(dt: number): void {
    const labels: ProjectedLabel[] = [];
    if (this.mode === 'playing' && this.world) {
      for (const p of [this.mirac, this.elis]) {
        if (p.downed) continue;
        const scr = this.projectPoint(new Vector3(p.x, p.y + p.height + 0.35, 0));
        if (scr) {
          labels.push({
            id: p.config.id,
            text: p.config.displayName,
            x: scr.x,
            y: scr.y,
            color: p.config.id === 'mirac' ? '#93c5fd' : '#f9a8d4',
            size: 'sm',
          });
        }
      }
      if (this.world.princessPos) {
        const scr = this.projectPoint(this.world.princessPos.add(new Vector3(0, 1.5, 0)));
        if (scr) labels.push({ id: 'feleksan', text: 'Felekşan', x: scr.x, y: scr.y, color: '#fde047', size: 'md' });
      }
      if (this.world.boss && !this.world.boss.defeated) {
        const scr = this.projectPoint(new Vector3(this.world.boss.x, this.world.boss.y + 3.2, 0));
        if (scr) labels.push({ id: 'boss', text: '👑 Gölge Kralı', x: scr.x, y: scr.y, color: '#fca5a5', size: 'md' });
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const pop = this.popups[i];
      pop.life -= dt;
      pop.pos.y += dt * 1.45;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      const scr = this.projectPoint(pop.pos);
      if (scr) labels.push({ id: pop.id, text: pop.text, x: scr.x, y: scr.y, color: pop.color, size: 'lg' });
    }
    this.onLabelsUpdate(labels);
  }

  private damagePlayer(p: PlayerState, knockVx: number, ignoreShield = false): void {
    if (p.downed || (p.invulnMs > 0 && !ignoreShield)) return;
    if (p.starMs > 0 && !ignoreShield) return;

    if (p.shieldMs > 0 && !ignoreShield) {
      p.shieldMs = 0;
      p.invulnMs = 1100;
      p.vx = knockVx;
      p.vy = 7.5;
      audioSystem.playShieldBreak();
      this.burstSparks(new Vector3(p.x, p.y + 1.0, 0), '#22d3ee', 20);
      this.addPopup(p.x, p.y + 2.1, '🛡️ Kalkan Korudu!', '#22d3ee');
      this.emitHud();
      return;
    }

    p.hearts = Math.max(0, p.hearts - 1);
    audioSystem.playHurt();
    this.burstSparks(new Vector3(p.x, p.y + 1.0, 0), '#ef4444', 14);
    if (p.hearts <= 0) {
      p.downed = true;
      p.respawnMs = PHYSICS_CONSTANTS.respawnDelayMs;
      p.actor.setVisible(false);
    } else {
      p.invulnMs = PHYSICS_CONSTANTS.invulnerabilityMs;
      p.vx = knockVx;
      p.vy = 8.0;
    }
    this.emitHud();
  }

  private respawnInBubble(p: PlayerState, x: number, y: number, restoreHearts?: number): void {
    p.downed = false;
    p.respawnMs = 0;
    if (typeof restoreHearts === 'number') p.hearts = Math.min(p.config.maxHearts, restoreHearts);
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 3.5;
    p.bubbleMs = 950;
    p.invulnMs = PHYSICS_CONSTANTS.respawnInvulnerabilityMs;
    p.actor.setVisible(true);
    audioSystem.playBubbleTeleport();
    this.burstSparks(new Vector3(x, y + 1.0, 0), '#7dd3fc', 16);
  }

  private stepPhysics(dt: number): void {
    if (!this.world || this.mode !== 'playing') return;
    const dtMs = dt * 1000;
    const w = this.world;

    for (const mp of w.movingPlatforms) {
      mp.prevX = mp.x;
      mp.prevY = mp.y;
      const off = Math.sin(this.elapsed * mp.def.speed + mp.phase) * mp.def.range * WORLD_SCALE;
      mp.x = mp.def.axis === 'x' ? mp.originX + off : mp.originX;
      mp.y = mp.def.axis === 'y' ? mp.originY + off : mp.originY;
      mp.node.position.set(mp.x, mp.y, 0);
    }

    for (const cp of w.crumblePlatforms) {
      if (cp.state === 'shaking') {
        cp.timerMs -= dtMs;
        cp.mesh.position.x = cp.originX + Math.sin(this.elapsed * 58) * 0.08;
        if (cp.timerMs <= 0) {
          cp.state = 'gone';
          cp.timerMs = PHYSICS_CONSTANTS.crumbleRespawnMs;
          cp.mesh.setEnabled(false);
          audioSystem.playCrumble();
          this.burstSparks(new Vector3(cp.originX, cp.originY, 0), '#d97706', 14);
        }
      } else if (cp.state === 'gone') {
        cp.timerMs -= dtMs;
        if (cp.timerMs <= 0) {
          cp.state = 'solid';
          cp.mesh.setEnabled(true);
          cp.mesh.position.set(cp.originX, cp.originY, 0);
        }
      }
    }

    const worldMaxX = this.levelData.worldWidth * WORLD_SCALE - 0.8;
    const aiMirac =
      this.autoPartnerMode === 'mirac_follows' ? this.computeAiPartnerInput(this.mirac, this.elis) : null;
    const aiElis =
      this.autoPartnerMode === 'elis_follows' ? this.computeAiPartnerInput(this.elis, this.mirac) : null;
    const vm = this.virtualDown.mirac;
    const ve = this.virtualDown.elis_eva;
    const inputs = [
      {
        p: this.mirac,
        left: this.keysDown.has('ArrowLeft') || vm.left || Boolean(aiMirac?.left),
        right: this.keysDown.has('ArrowRight') || vm.right || Boolean(aiMirac?.right),
        jump:
          this.keysDown.has('ArrowUp') ||
          this.keysDown.has('Space') ||
          vm.jump ||
          Boolean(aiMirac?.jump),
        crouch: this.keysDown.has('ArrowDown') || vm.crouch,
      },
      {
        p: this.elis,
        left: this.keysDown.has('KeyA') || ve.left || Boolean(aiElis?.left),
        right: this.keysDown.has('KeyD') || ve.right || Boolean(aiElis?.right),
        jump: this.keysDown.has('KeyW') || ve.jump || Boolean(aiElis?.jump),
        crouch: this.keysDown.has('KeyS') || ve.crouch,
      },
    ];

    for (const { p, left, right, jump, crouch } of inputs) {
      if (p.downed) continue;
      const justPressed = jump && !p.jumpWasDown;
      p.jumpWasDown = jump;

      p.invulnMs = Math.max(0, p.invulnMs - dtMs);
      p.bubbleMs = Math.max(0, p.bubbleMs - dtMs);
      p.starMs = Math.max(0, p.starMs - dtMs);
      p.shieldMs = Math.max(0, p.shieldMs - dtMs);
      p.speedMs = Math.max(0, p.speedMs - dtMs);
      p.landingTimer = Math.max(0, p.landingTimer - dt);
      p.crouching = crouch && p.onGround;

      const crouchMult = p.crouching ? 0.42 : 1;
      const speedMult =
        p.starMs > 0
          ? PHYSICS_CONSTANTS.starPowerSpeedMultiplier
          : p.speedMs > 0
            ? PHYSICS_CONSTANTS.speedBoostMultiplier
            : 1;
      const moveSpeed = p.config.moveSpeed * WORLD_SCALE * speedMult * crouchMult;
      const baseJump =
        Math.abs(p.config.jumpVelocity) *
        WORLD_SCALE *
        (p.config.id === 'elis_eva' ? 1.06 : 1.02) *
        (p.starMs > 0 ? 1.08 : 1);

      const dir = (right ? 1 : 0) - (left ? 1 : 0);
      // Gerçekçi zemin tepkisi (16) vs havada kontrollü süzülme (7.2)
      const accel = p.onGround ? 16 : 7.2;
      if (dir !== 0) {
        p.facingDir = dir > 0 ? 1 : -1;
        p.vx += (dir * moveSpeed - p.vx) * Math.min(1, dt * accel);
      } else {
        p.vx += (0 - p.vx) * Math.min(1, dt * (p.onGround ? 14 : 4.2));
      }

      if (p.onGround) {
        p.coyoteMs = p.config.coyoteTimeMs;
        p.airJumps = 1;
        p.lastSafeX = p.x;
        p.lastSafeY = p.y;
      } else {
        p.coyoteMs = Math.max(0, p.coyoteMs - dtMs);
      }

      if (justPressed) p.jumpBufferMs = p.config.jumpBufferMs;
      else p.jumpBufferMs = Math.max(0, p.jumpBufferMs - dtMs);

      if (p.jumpBufferMs > 0 && p.coyoteMs > 0) {
        p.vy = baseJump;
        p.onGround = false;
        p.coyoteMs = 0;
        p.jumpBufferMs = 0;
        p.actor.triggerTakeoffStretch();
        audioSystem.playJump(p.config.id === 'elis_eva');
      } else if (justPressed && !p.onGround && p.coyoteMs <= 0 && p.airJumps > 0) {
        const mult = p.config.id === 'elis_eva' ? 0.92 : 0.84;
        p.vy = baseJump * mult;
        p.airJumps -= 1;
        p.jumpBufferMs = 0;
        p.actor.triggerDoubleJumpFlip();
        audioSystem.playDoubleJump(p.config.id === 'elis_eva');
        this.burstSparks(new Vector3(p.x, p.y + 0.2, 0), '#fde047', 12);
      }

      if (!jump && p.vy > 4) p.vy *= 0.86;
      p.vy = Math.max(-19.5, p.vy + GRAVITY_3D * dt);

      const prevX = p.x;
      p.x = Math.max(0.8, Math.min(worldMaxX, p.x + p.vx * dt));
      for (const s of w.solids) {
        if (p.y + p.height > s.minY + 0.08 && p.y < s.maxY - 0.08) {
          if (p.x + p.halfW > s.minX && p.x - p.halfW < s.maxX) {
            if (prevX <= s.minX) p.x = s.minX - p.halfW;
            else if (prevX >= s.maxX) p.x = s.maxX + p.halfW;
            p.vx = 0;
          }
        }
      }

      const prevY = p.y;
      const preLandVy = p.vy;
      p.y += p.vy * dt;
      p.onGround = false;

      for (const s of w.solids) {
        if (p.x + p.halfW > s.minX + 0.04 && p.x - p.halfW < s.maxX - 0.04) {
          if (p.vy <= 0 && prevY >= s.maxY - 0.14 && p.y <= s.maxY) {
            p.y = s.maxY;
            p.vy = 0;
            p.onGround = true;
          } else if (p.vy > 0 && prevY + p.height <= s.minY + 0.14 && p.y + p.height >= s.minY) {
            p.y = s.minY - p.height;
            p.vy = 0;
          }
        }
      }

      for (const b of w.breakables) {
        if (b.broken) continue;
        const half = b.size / 2;
        if (p.x + p.halfW > b.x - half && p.x - p.halfW < b.x + half) {
          if (p.vy <= 0 && prevY >= b.y + half - 0.16 && p.y <= b.y + half) {
            p.y = b.y + half;
            p.vy = 0;
            p.onGround = true;
          } else if (p.vy > 0 && prevY + p.height <= b.y - half + 0.28 && p.y + p.height >= b.y - half) {
            b.broken = true;
            b.mesh.dispose();
            b.visual?.dispose();
            p.vy = -2.2;
            audioSystem.playBrickBreak();
            this.score += SCORE_VALUES.brickBreak;
            this.burstSparks(new Vector3(b.x, b.y, 0), '#a855f7', 16);
            if (b.hasStar) {
              const pType: PowerUpType =
                p.hearts < p.config.maxHearts
                  ? 'heart'
                  : this.cubePowerToggle++ % 2 === 0
                    ? 'star_power'
                    : 'shield';
              const node = WorldBuilderBabylon.buildPowerUpMesh(pType, this.scene);
              node.position.set(b.x, b.y + 1.0, 0);
              node.parent = w.root;
              w.powerUps.push({
                node,
                x: b.x,
                y: b.y + 1.0,
                originY: b.y + 1.0,
                type: pType,
                collected: false,
              });
            }
            this.emitHud();
          }
        }
      }

      for (const mp of w.movingPlatforms) {
        const halfW = mp.width / 2;
        const top = mp.y + mp.height / 2;
        if (p.x + p.halfW > mp.x - halfW && p.x - p.halfW < mp.x + halfW) {
          if (p.vy <= 0 && prevY >= mp.prevY + mp.height / 2 - 0.25 && p.y <= top + 0.14) {
            p.y = top;
            p.vy = 0;
            p.onGround = true;
            p.x += mp.x - mp.prevX;
          }
        }
      }

      for (const cp of w.crumblePlatforms) {
        if (cp.state === 'gone') continue;
        const halfW = cp.width / 2;
        const top = cp.originY + cp.height / 2;
        if (p.x + p.halfW > cp.originX - halfW && p.x - p.halfW < cp.originX + halfW) {
          if (p.vy <= 0 && prevY >= top - 0.2 && p.y <= top + 0.08) {
            p.y = top;
            p.vy = 0;
            p.onGround = true;
            if (cp.state === 'solid') {
              cp.state = 'shaking';
              cp.timerMs = PHYSICS_CONSTANTS.crumbleDelayMs;
            }
          }
        }
      }

      for (const bp of w.bouncePads) {
        if (Math.abs(p.x - bp.x) < 0.88 && Math.abs(p.y - bp.y) < 0.58 && p.vy <= 1.2) {
          p.vy = bp.power;
          p.onGround = false;
          p.airJumps = 1;
          bp.bounceAnim = 1;
          p.actor.triggerTakeoffStretch();
          audioSystem.playBouncePad();
          this.burstSparks(new Vector3(bp.x, bp.y + 0.2, 0), '#f472b6', 14);
        }
      }

      for (const sr of w.speedRings) {
        if (sr.collected) continue;
        if (Math.hypot(p.x - sr.x, p.y + p.height * 0.5 - sr.y) < 1.2) {
          sr.collected = true;
          sr.node.dispose();
          p.speedMs = PHYSICS_CONSTANTS.speedBoostDurationMs;
          this.score += SCORE_VALUES.speedRingBonus;
          audioSystem.playSpeedRing();
          this.burstSparks(new Vector3(sr.x, sr.y, 0), '#38bdf8', 22);
          this.addPopup(sr.x, sr.y + 0.8, `💨 Hız Halkası! +${SCORE_VALUES.speedRingBonus}`, '#7dd3fc');
          this.emitHud();
        }
      }

      for (const pu of w.powerUps) {
        if (pu.collected) continue;
        if (Math.hypot(p.x - pu.x, p.y + p.height * 0.5 - pu.y) < 1.1) {
          pu.collected = true;
          pu.node.dispose();
          if (pu.type === 'star_power') {
            p.starMs = PHYSICS_CONSTANTS.starPowerDurationMs;
            this.score += SCORE_VALUES.powerUpBonus;
            audioSystem.playPowerUp();
            this.burstSparks(new Vector3(pu.x, pu.y, 0), '#facc15', 24);
            this.addPopup(pu.x, pu.y + 1.0, '⚡ YILDIZ GÜCÜ!', '#facc15');
          } else if (pu.type === 'shield') {
            p.shieldMs = PHYSICS_CONSTANTS.shieldDurationMs;
            this.score += SCORE_VALUES.powerUpBonus;
            audioSystem.playPowerUp();
            this.burstSparks(new Vector3(pu.x, pu.y, 0), '#22d3ee', 24);
            this.addPopup(pu.x, pu.y + 1.0, '🛡️ KRİSTAL KALKAN!', '#22d3ee');
          } else {
            if (p.hearts < p.config.maxHearts) {
              p.hearts += 1;
              audioSystem.playPowerUp();
              this.addPopup(pu.x, pu.y + 1.0, '❤️ +1 CAN!', '#fb7185');
            } else {
              this.score += SCORE_VALUES.bonusStar;
              audioSystem.playCoin();
              this.addPopup(pu.x, pu.y + 1.0, `❤️ +${SCORE_VALUES.bonusStar}`, '#fb7185');
            }
            this.burstSparks(new Vector3(pu.x, pu.y, 0), '#f43f5e', 18);
          }
          this.emitHud();
        }
      }

      for (const c of w.coins) {
        if (c.collected) continue;
        if (Math.hypot(p.x - c.x, p.y + p.height * 0.5 - c.y) < 1.0) {
          c.collected = true;
          c.mesh.dispose();
          this.score += c.value;
          audioSystem.playCoin();
          this.burstSparks(new Vector3(c.x, c.y, 0), '#facc15', 10);
          this.emitHud();
        }
      }

      for (const h of w.hazards) {
        const hurtH = p.crouching ? p.height * 0.56 : p.height;
        if (p.x + p.halfW > h.minX && p.x - p.halfW < h.maxX && p.y < h.maxY && p.y + hurtH > h.minY) {
          this.damagePlayer(p, p.facingDir * -5.5);
        }
      }

      for (const cp of w.checkpoints) {
        if (!cp.activated && Math.abs(p.x - cp.x) < 1.1 && Math.abs(p.y - cp.y) < 2.2) {
          cp.activated = true;
          const cm = cp.crystal.material as PBRMaterial;
          cm.albedoColor = Color3.FromHexString('#facc15');
          cm.emissiveColor = Color3.FromHexString('#f59e0b');
          cp.light.intensity = 3.2;
          this.activeCheckpoint = { x: cp.x, y: cp.y };
          audioSystem.playCheckpoint();
          this.burstSparks(new Vector3(cp.x, cp.y + 2.0, 0), '#fef08a', 20);
          this.addPopup(cp.x, cp.y + 3.0, 'Kontrol Noktası Kaydedildi!', '#fef08a');
        }
      }

      if (w.portalPos && Math.abs(p.x - w.portalPos.x) < 1.25 && Math.abs(p.y + 0.9 - w.portalPos.y) < 2.2) {
        this.mode = 'level_clear';
        this.score += SCORE_VALUES.levelClearBonus;
        audioSystem.playLevelClear();
        this.burstSparks(w.portalPos, '#facc15', 32);
        this.showBanner('Yıldız Geçidi Açıldı!', `+${SCORE_VALUES.levelClearBonus} Bonus Puan`, 1800);
        this.transitionMs = 1850;
        this.pendingTransition = () => {
          if (this.levelIndex + 1 < LEVELS.length) this.startLevel(this.levelIndex + 1, true);
          else this.showVictory();
        };
        this.emitHud();
        return;
      }

      if (w.princessPos && Math.hypot(p.x - w.princessPos.x, p.y + 0.8 - w.princessPos.y) < 1.85) {
        if (w.boss && !w.boss.defeated) {
          if (this.bossWarnCooldownMs <= 0) {
            this.bossWarnCooldownMs = 1600;
            this.addPopup(w.princessPos.x, w.princessPos.y + 2.4, 'Önce Gölge Kralı’nı Yen!', '#fca5a5');
          }
        } else {
          this.mode = 'level_clear';
          this.score += SCORE_VALUES.levelClearBonus * 2;
          w.princessCage?.dispose();
          this.burstSparks(w.princessPos, '#facc15', 36);
          this.showBanner('Felekşan Kurtarıldı!', 'Harikasınız Miraç ve Elis Eva!', 1900);
          audioSystem.playVictoryFanfare();
          this.transitionMs = 2000;
          this.pendingTransition = () => this.showVictory();
          this.emitHud();
          return;
        }
      }

      if (p.onGround && !p.wasOnGround) {
        p.landingTimer = 0.16;
        if (preLandVy < -6 || p.crouching) {
          this.burstSparks(new Vector3(p.x, p.y + 0.08, 0), '#a3e635', 6);
        }
      }
      p.wasOnGround = p.onGround;

      p.actor.root.position.set(p.x, p.y, 0);
      p.actor.setVisible(p.invulnMs > 0 ? Math.floor(p.invulnMs / 90) % 2 === 0 : true);
      p.actor.update(dt, {
        vx: p.vx,
        vy: p.vy,
        onGround: p.onGround,
        facingDir: p.facingDir,
        crouching: p.crouching,
        hurt: p.invulnMs > PHYSICS_CONSTANTS.invulnerabilityMs - 380,
        landingTimer: p.landingTimer,
        starPower: p.starMs > 0,
        shield: p.shieldMs > 0,
        inBubble: p.bubbleMs > 0,
      });
      p.actor.updateContactShadow(this.findGroundYBelow(p.x, p.y, p.halfW), p.x, p.y, !p.downed);
    }

    for (const e of w.enemies) {
      if (e.defeated) continue;
      if (e.x <= e.minX) e.direction = 1;
      else if (e.x >= e.maxX) e.direction = -1;
      e.x += e.direction * e.speed * dt;
      e.phase += dt * 4.5;
      e.y = e.flying ? e.originY + Math.sin(e.phase) * e.amplitude : e.originY;
      e.node.position.set(e.x, e.y, 0);
      e.node.rotation.y += ((e.direction > 0 ? 0 : Math.PI) - e.node.rotation.y) * Math.min(1, dt * 10);

      for (const p of [this.mirac, this.elis]) {
        if (p.downed) continue;
        const hurtH = p.crouching ? p.height * 0.56 : p.height;
        const pCenterY = p.y + hurtH * 0.5;
        if (Math.abs(p.x - e.x) < 0.88 && Math.abs(pCenterY - e.y) < hurtH * 0.5 + 0.44) {
          if (p.starMs > 0) {
            e.defeated = true;
            e.node.dispose();
            this.score += SCORE_VALUES.starSmashBonus;
            audioSystem.playEnemyStomp();
            this.burstSparks(new Vector3(e.x, e.y, 0), '#facc15', 18);
            this.addPopup(e.x, e.y + 0.9, `+${SCORE_VALUES.starSmashBonus}`, '#facc15');
            this.emitHud();
          } else if (p.vy < -1.2 && p.y > e.y + 0.36) {
            e.defeated = true;
            e.node.dispose();
            p.vy = 9.8;
            p.airJumps = 1;
            this.score += SCORE_VALUES.enemyStomp;
            audioSystem.playEnemyStomp();
            this.burstSparks(new Vector3(e.x, e.y, 0), '#22d3ee', 14);
            this.emitHud();
          } else {
            this.damagePlayer(p, p.x < e.x ? -6.5 : 6.5);
          }
        }
      }
    }

    if (w.boss && !w.boss.defeated) {
      const b = w.boss;
      b.hurtCooldownMs = Math.max(0, b.hurtCooldownMs - dtMs);
      if (b.x <= b.minX) b.direction = 1;
      else if (b.x >= b.maxX) b.direction = -1;
      const bSpeed = b.hp === 1 ? 4.4 : b.hp === 2 ? 3.5 : 2.7;
      b.x += b.direction * bSpeed * dt;
      b.vy += GRAVITY_3D * dt;
      b.y += b.vy * dt;
      const floorY = pxToY(580);
      if (b.y <= floorY) {
        b.y = floorY;
        b.vy = 0;
        b.onGround = true;
      }
      b.jumpTimerMs -= dtMs;
      if (b.jumpTimerMs <= 0 && b.onGround) {
        b.vy = b.hp === 1 ? 11.8 : 9.8;
        b.onGround = false;
        b.jumpTimerMs = b.hp === 1 ? 1700 : 2400;
      }
      b.node.position.set(b.x, b.y, 0);
      b.node.rotation.y += ((b.direction > 0 ? 0 : Math.PI) - b.node.rotation.y) * Math.min(1, dt * 8);
      b.bodyMesh.setEnabled(b.hurtCooldownMs > 0 ? Math.floor(b.hurtCooldownMs / 90) % 2 === 0 : true);

      for (const p of [this.mirac, this.elis]) {
        if (p.downed) continue;
        if (Math.abs(p.x - b.x) < 1.28 && p.y < b.y + 2.55 && p.y + p.height > b.y) {
          const isStomp = p.vy < -0.2 && p.y > b.y + 1.55;
          if ((isStomp || p.starMs > 0) && b.hurtCooldownMs <= 0) {
            b.hp -= 1;
            b.hurtCooldownMs = 1100;
            p.vy = 12.2;
            p.airJumps = 1;
            if (b.hp <= 0) {
              b.defeated = true;
              b.node.dispose();
              this.score += SCORE_VALUES.bossDefeatBonus;
              audioSystem.playBossDefeat();
              this.burstSparks(new Vector3(b.x, b.y + 1.5, 0), '#facc15', 36);
              this.showBanner('Gölge Kralı Yenildi!', 'Felekşan’a Koşun!', 2000);
            } else {
              audioSystem.playBossHit();
              this.burstSparks(new Vector3(b.x, b.y + 1.8, 0), '#f43f5e', 18);
              this.addPopup(b.x, b.y + 3.0, 'Tam İsabet!', '#fde047');
            }
            this.emitHud();
          } else {
            this.damagePlayer(p, p.x < b.x ? -8 : 8);
          }
        }
      }
    }

    this.highFiveCooldownMs = Math.max(0, this.highFiveCooldownMs - dtMs);
    this.bossWarnCooldownMs = Math.max(0, this.bossWarnCooldownMs - dtMs);

    if (this.mirac.downed && !this.elis.downed) {
      this.mirac.respawnMs -= dtMs;
      if (this.mirac.respawnMs <= 0) this.respawnInBubble(this.mirac, Math.max(1, this.elis.x - 1.2), this.elis.y + 1.2, 2);
    }
    if (this.elis.downed && !this.mirac.downed) {
      this.elis.respawnMs -= dtMs;
      if (this.elis.respawnMs <= 0) this.respawnInBubble(this.elis, Math.max(1, this.mirac.x + 1.2), this.mirac.y + 1.2, 2);
    }

    for (const p of [this.mirac, this.elis]) {
      if (p.downed) continue;
      if (p.y < -3.0) {
        const partner = p === this.mirac ? this.elis : this.mirac;
        this.damagePlayer(p, 0, true);
        if (!p.downed) {
          if (!partner.downed) this.respawnInBubble(p, Math.max(1, partner.x - 1.1), partner.y + 1.5);
          else this.respawnInBubble(p, p.lastSafeX, p.lastSafeY + 1.0);
        }
      }
    }

    if (!this.mirac.downed && !this.elis.downed) {
      const maxLag = COOP_CONSTANTS.maxLagDistance * WORLD_SCALE;
      if (Math.abs(this.mirac.x - this.elis.x) > maxLag) {
        const leader = this.mirac.x >= this.elis.x ? this.mirac : this.elis;
        const lagger = leader === this.mirac ? this.elis : this.mirac;
        this.respawnInBubble(lagger, Math.max(1, leader.x - 1.4), leader.y + 1.2);
      }

      if (
        this.highFiveCooldownMs <= 0 &&
        Math.hypot(this.mirac.x - this.elis.x, this.mirac.y - this.elis.y) < 1.7 &&
        (!this.mirac.onGround || !this.elis.onGround)
      ) {
        this.highFiveCooldownMs = PHYSICS_CONSTANTS.highFiveCooldownMs;
        this.score += SCORE_VALUES.highFiveBonus;
        audioSystem.playHighFive();
        const mx = (this.mirac.x + this.elis.x) / 2;
        const my = (this.mirac.y + this.elis.y) / 2 + 1.7;
        this.burstSparks(new Vector3(mx, my, 0), '#fde047', 16);
        this.addPopup(mx, my + 0.5, `Takım Gücü! +${SCORE_VALUES.highFiveBonus}`, '#fde047');
        this.emitHud();
      }
    }

    if (this.mirac.downed && this.elis.downed) {
      this.startLevel(this.levelIndex, true, this.activeCheckpoint ?? undefined);
      return;
    }

    // Smooth locked-distance 3D camera (dikey telefonlarda otomatik uzak kadraj!)
    const active = [this.mirac, this.elis].filter((p) => !p.downed);
    const avgX = active.reduce((s, p) => s + p.x, 0) / active.length;
    const avgY = active.reduce((s, p) => s + p.y, 0) / active.length;
    this.camX += (avgX - this.camX) * Math.min(1, dt * 5.2);
    const desiredY = Math.max(4.8, Math.min(8.2, avgY + 1.9));
    this.camY += (desiredY - this.camY) * Math.min(1, dt * 3.8);
    this.camera.position.set(this.camX, this.camY + 1.6, this.getGameplayCamZ());
    this.camera.setTarget(new Vector3(this.camX, this.camY - 0.15, 0));

    w.sunLight.position = new Vector3(this.camX + 10, 24, -14);
  }

  private findGroundYBelow(x: number, y: number, halfW: number): number {
    if (!this.world) return y - 8;
    let best = -Infinity;
    for (const s of this.world.solids) {
      if (x + halfW > s.minX && x - halfW < s.maxX && s.maxY <= y + 0.15) {
        if (s.maxY > best) best = s.maxY;
      }
    }
    for (const mp of this.world.movingPlatforms) {
      const top = mp.y + mp.height / 2;
      if (x + halfW > mp.x - mp.width / 2 && x - halfW < mp.x + mp.width / 2 && top <= y + 0.15) {
        if (top > best) best = top;
      }
    }
    for (const cp of this.world.crumblePlatforms) {
      if (cp.state === 'gone') continue;
      const top = cp.originY + cp.height / 2;
      if (x + halfW > cp.originX - cp.width / 2 && x - halfW < cp.originX + cp.width / 2 && top <= y + 0.15) {
        if (top > best) best = top;
      }
    }
    for (const b of this.world.breakables) {
      if (b.broken) continue;
      const half = b.size / 2;
      const top = b.y + half;
      if (x + halfW > b.x - half && x - halfW < b.x + half && top <= y + 0.15) {
        if (top > best) best = top;
      }
    }
    return Number.isFinite(best) ? best : y - 8;
  }

  private animateWorld(dt: number): void {
    if (!this.world) return;
    const w = this.world;

    for (const mat of w.waterfallMats) {
      const tex = mat.albedoTexture as Texture | null;
      if (tex) tex.vOffset -= dt * 1.15;
    }
    for (const mat of w.waterfallFoamMats) {
      const tex = mat.albedoTexture as Texture | null;
      if (tex) tex.vOffset -= dt * 1.95;
    }
    for (let i = 0; i < w.foamRings.length; i += 1) {
      const fr = w.foamRings[i];
      fr.rotation.z += dt * 0.6;
      const pulse = 1 + Math.sin(this.elapsed * 3.4 + i) * 0.1;
      fr.scaling.set(pulse, pulse, 1);
    }
    for (const c of w.coins) {
      if (c.collected) continue;
      c.mesh.rotation.y += dt * 3.0;
      c.mesh.position.y = c.originY + Math.sin(this.elapsed * 3.2 + c.phase) * 0.22;
    }
    for (const pu of w.powerUps) {
      if (pu.collected) continue;
      pu.node.rotation.y += dt * 2.4;
      pu.node.position.y = pu.originY + Math.sin(this.elapsed * 3.5) * 0.22;
    }
    for (const sr of w.speedRings) {
      if (sr.collected) continue;
      sr.node.rotation.y += dt * 2.4;
    }
    for (const bp of w.bouncePads) {
      if (bp.bounceAnim > 0) {
        bp.bounceAnim = Math.max(0, bp.bounceAnim - dt * 5);
        bp.node.scaling.y = bp.bounceAnim > 0 ? 1 - Math.sin(bp.bounceAnim * Math.PI) * 0.28 : 1;
        bp.cushion.position.y = 0.56 + Math.sin(bp.bounceAnim * Math.PI) * 0.22;
      }
    }
    for (const cp of w.checkpoints) {
      cp.crystal.rotation.y += dt * (cp.activated ? 3.5 : 1.0);
    }
    if (w.portalVortex) w.portalVortex.rotation.z += dt * 1.5;
    if (w.princessActor) {
      w.princessActor.update(dt, {
        vx: 0,
        vy: 0,
        onGround: true,
        facingDir: -1,
        faceCamera: true,
        starPower: false,
        shield: false,
        inBubble: false,
        celebrating: this.mode === 'level_clear',
      });
    }
    for (const cl of w.clouds) cl.position.x += dt * 0.35;
    for (const tl of w.torchLights) tl.intensity = 2.8 + Math.sin(this.elapsed * 9 + tl.position.x) * 0.6;
    if (w.lavaMat) {
      const pulse = 0.8 + Math.sin(this.elapsed * 3.5) * 0.2;
      w.lavaMat.emissiveColor = new Color3(pulse, pulse * 0.22, 0.08);
    }
  }

  private renderFrame = (): void => {
    const dt = Math.min(0.05, Math.max(0.001, this.engine.getDeltaTime() / 1000));
    this.elapsed += dt;

    if (this.loading) {
      this.scene.render();
      return;
    }

    if (this.bannerEndMs > 0 && performance.now() >= this.bannerEndMs) {
      this.bannerEndMs = 0;
      this.emitHud();
    }

    if (this.mode === 'menu' || this.mode === 'victory') {
      const celebrating = this.mode === 'victory';
      this.dioramaActors.forEach((a) =>
        a.update(dt, {
          vx: 0,
          vy: 0,
          onGround: true,
          facingDir: 1,
          faceCamera: true,
          starPower: false,
          shield: false,
          inBubble: false,
          celebrating,
        }),
      );
      if (this.mode === 'menu') {
        const menuCamZ = this.getViewportAspect() < 1.0 ? -15.6 : -11.4;
        this.camera.position.set(Math.sin(this.elapsed * 0.32) * 1.4, 2.95, menuCamZ);
        this.camera.setTarget(new Vector3(0, 1.95, 0));
        if (this.menuWfFoamMat?.albedoTexture && 'vOffset' in this.menuWfFoamMat.albedoTexture) {
          (this.menuWfFoamMat.albedoTexture as Texture).vOffset -= dt * 1.9;
        }
        for (let i = 0; i < this.menuFoamRings.length; i += 1) {
          const fr = this.menuFoamRings[i];
          fr.rotation.z += dt * 0.55;
          const p = 1 + Math.sin(this.elapsed * 3.2 + i) * 0.1;
          fr.scaling.set(p, p, 1);
        }
      }
      void this.confettiPs;
    } else if (this.mode === 'playing') {
      this.accumulator += dt;
      const fixedDt = 1 / 60;
      while (this.accumulator >= fixedDt) {
        this.stepPhysics(fixedDt);
        this.accumulator -= fixedDt;
      }
      this.animateWorld(dt);
      this.hudAccum += dt;
      if (this.hudAccum >= 0.12) {
        this.hudAccum = 0;
        this.emitHud();
      }
    } else if (this.mode === 'level_clear') {
      this.animateWorld(dt);
      this.transitionMs -= dt * 1000;
      if (this.transitionMs <= 0 && this.pendingTransition) {
        const fn = this.pendingTransition;
        this.pendingTransition = null;
        fn();
      }
    }

    this.scene.render();
    this.updateLabels(dt);
  };

  private handleResize = (): void => {
    this.engine.resize();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    audioSystem.unlock();
    this.keysDown.add(e.code);
    if (e.code === 'KeyM') this.toggleMute();
    else if (e.code === 'KeyR' && this.mode === 'playing') this.restartCurrentLevel();
    else if (e.code === 'Escape' && this.mode !== 'menu') this.showMenu();
    else if (e.code === 'Enter' && this.mode === 'menu') this.startLevel(0, false);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  public destroy(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointerdown', this.handlePointerUnlock);
    this.sceneInstrumentation?.dispose();
    this.engine.dispose();
  }
}
