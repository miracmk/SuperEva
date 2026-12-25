import {
  Color3,
  Mesh,
  MeshBuilder,
  PointLight,
  SceneLoader,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import type { AnimationGroup, Scene, ShadowGenerator } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import type { CharacterId } from '../config/characterConfig';

export interface ActorAnimParams {
  vx: number;
  vy: number;
  onGround: boolean;
  facingDir: 1 | -1;
  faceCamera?: boolean;
  starPower: boolean;
  shield: boolean;
  inBubble: boolean;
  celebrating?: boolean;
}

/**
 * Birleşik Babylon.js 8 3D Karakter Aktörü:
 * 1) Öncelikle `public/assets/models/{id}.glb` dosyasını (Tripo web'den
 *    ücretsiz export edilebilecek gerçek rig'li 3D karakter) otomatik kontrol eder.
 * 2) `.glb` yoksa bizim ultra kaliteli Pixar 3D şeffaf PNG'lerimizi
 *    gerçek zamanlı ışık/gölgeli 3D sahnede akıcı çok kareli hareketlerle oynatır!
 */
export class CharacterActor3D {
  public readonly id: CharacterId;
  public readonly root: TransformNode;
  private readonly turnPivot: TransformNode;
  private readonly animPivot: TransformNode;
  private readonly spritePlane: Mesh;
  private readonly spriteMat: StandardMaterial;
  private readonly textures: {
    idle: Texture;
    run2: Texture | null;
    jump: Texture | null;
  };
  private activeTex: Texture;

  private readonly starAura: TransformNode;
  private readonly shieldSphere: Mesh;
  private readonly bubbleSphere: Mesh;

  private glbLoaded = false;
  private glbRoot: TransformNode | null = null;
  private glbAnims: AnimationGroup[] = [];
  private activeGlbAnim: AnimationGroup | null = null;

  private runTimer = 0;
  private breathPhase = Math.random() * Math.PI * 2;
  private flipAngle = 0;
  private flipping = false;
  private squashY = 1;
  private squashX = 1;
  private wasOnGround = true;

  private readonly heightM: number;

  constructor(id: CharacterId, scene: Scene, shadowGen?: ShadowGenerator) {
    this.id = id;
    this.heightM = id === 'elis_eva' ? 1.85 : id === 'feleksan' ? 2.12 : 2.3;
    const widthM = this.heightM * 0.54;

    this.root = new TransformNode(`actor_${id}`, scene);
    this.turnPivot = new TransformNode(`turn_${id}`, scene);
    this.turnPivot.parent = this.root;
    this.animPivot = new TransformNode(`anim_${id}`, scene);
    this.animPivot.parent = this.turnPivot;

    // Ana Pixar karakter düzlemi
    this.spritePlane = MeshBuilder.CreatePlane(
      `sprite_${id}`,
      { width: widthM, height: this.heightM },
      scene,
    );
    this.spritePlane.position.y = this.heightM / 2;
    this.spritePlane.parent = this.animPivot;

    this.spriteMat = new StandardMaterial(`smat_${id}`, scene);
    const idleTex = this.loadSafeTexture(`./assets/characters/${id}.png`, scene, () => {
      if (id === 'feleksan') {
        this.applyFallbackPrincessCard(scene);
      }
    });

    this.textures = {
      idle: idleTex,
      run2: null,
      jump: null,
    };
    void this.loadOptionalTexture(`./assets/characters/${id}_run2.png`, scene, (tex) => {
      this.textures.run2 = tex;
    });
    void this.loadOptionalTexture(`./assets/characters/${id}_jump.png`, scene, (tex) => {
      this.textures.jump = tex;
    });
    this.activeTex = idleTex;
    this.spriteMat.diffuseTexture = idleTex;
    this.spriteMat.emissiveTexture = idleTex;
    this.spriteMat.emissiveColor = new Color3(0.45, 0.45, 0.45);
    this.spriteMat.specularColor = new Color3(0.05, 0.05, 0.05);
    this.spriteMat.useAlphaFromDiffuseTexture = true;
    this.spriteMat.transparencyMode = 2; // ALPHA_TEST — keskin kenarlar + gölge desteği!
    this.spriteMat.alphaCutOff = 0.25;
    this.spriteMat.backFaceCulling = false;
    this.spritePlane.material = this.spriteMat;

    if (shadowGen) {
      shadowGen.addShadowCaster(this.spritePlane, false);
    }

    // 3D Yıldız Gücü Aurası
    this.starAura = new TransformNode(`star_aura_${id}`, scene);
    this.starAura.parent = this.root;
    const starMat = new StandardMaterial(`s_aura_mat_${id}`, scene);
    starMat.diffuseColor = Color3.FromHexString('#fef08a');
    starMat.emissiveColor = Color3.FromHexString('#f59e0b');
    for (let i = 0; i < 4; i += 1) {
      const st = MeshBuilder.CreatePolyhedron(`aura_st_${id}_${i}`, { type: 1, size: 0.16 }, scene);
      const a = (i / 4) * Math.PI * 2;
      st.position.set(Math.cos(a) * 0.95, 1.05 + (i % 2) * 0.35, Math.sin(a) * 0.95);
      st.material = starMat;
      st.parent = this.starAura;
    }
    const auraLight = new PointLight(`aura_light_${id}`, new Vector3(0, 1.1, 0), scene);
    auraLight.diffuse = Color3.FromHexString('#facc15');
    auraLight.intensity = 2.4;
    auraLight.range = 6.5;
    auraLight.parent = this.starAura;
    this.starAura.setEnabled(false);

    // 3D Kristal Kalkan Küresi
    this.shieldSphere = MeshBuilder.CreateSphere(
      `shield_${id}`,
      { diameter: this.heightM * 1.12, segments: 24 },
      scene,
    );
    this.shieldSphere.position.y = this.heightM * 0.5;
    const shMat = new StandardMaterial(`sh_mat_${id}`, scene);
    shMat.diffuseColor = Color3.FromHexString('#22d3ee');
    shMat.emissiveColor = Color3.FromHexString('#06b6d4');
    shMat.alpha = 0.32;
    shMat.backFaceCulling = false;
    this.shieldSphere.material = shMat;
    this.shieldSphere.parent = this.root;
    this.shieldSphere.setEnabled(false);

    // 3D Baloncuk Kurtarma Küresi
    this.bubbleSphere = MeshBuilder.CreateSphere(
      `bubble_${id}`,
      { diameter: this.heightM * 1.24, segments: 24 },
      scene,
    );
    this.bubbleSphere.position.y = this.heightM * 0.52;
    const bMat = new StandardMaterial(`b_mat_${id}`, scene);
    bMat.diffuseColor = Color3.FromHexString('#e0f2fe');
    bMat.emissiveColor = Color3.FromHexString('#38bdf8');
    bMat.alpha = 0.36;
    bMat.backFaceCulling = false;
    this.bubbleSphere.material = bMat;
    this.bubbleSphere.parent = this.root;
    this.bubbleSphere.setEnabled(false);

    // Opsiyonel rig'li `.glb` modelini arka planda dene (Tripo web export bırakılırsa otomatik geçer!)
    void this.tryLoadRiggedGlb(scene, shadowGen);
  }

  private loadSafeTexture(url: string, scene: Scene, onError?: () => void): Texture {
    const tex = new Texture(url, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE, undefined, () => {
      onError?.();
    });
    tex.hasAlpha = true;
    return tex;
  }

  private async loadOptionalTexture(
    url: string,
    scene: Scene,
    onLoaded: (tex: Texture) => void,
  ): Promise<void> {
    try {
      const resp = await fetch(url, { method: 'HEAD' });
      const contentType = resp.headers.get('content-type') ?? '';
      if (!resp.ok || !contentType.startsWith('image/')) {
        return;
      }
      const tex = new Texture(url, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
      tex.hasAlpha = true;
      onLoaded(tex);
    } catch {
      // Opsiyonel kare yok — idle dokusu kullanılır
    }
  }

  private applyFallbackPrincessCard(scene: Scene): void {
    if (this.glbLoaded) return;
    // Feleksan için şık 3D taçlı prenses figürü
    this.spritePlane.setEnabled(false);
    const gown = MeshBuilder.CreateCylinder(
      'feleksan_gown',
      { diameterTop: 0.45, diameterBottom: 1.05, height: 1.15, tessellation: 18 },
      scene,
    );
    gown.position.y = 0.58;
    const gm = new StandardMaterial('fgown_mat', scene);
    gm.diffuseColor = Color3.FromHexString('#7c3aed');
    gm.emissiveColor = Color3.FromHexString('#4c1d95');
    gown.material = gm;
    gown.parent = this.animPivot;

    const head = MeshBuilder.CreateSphere('feleksan_head', { diameter: 0.62, segments: 20 }, scene);
    head.position.y = 1.48;
    const hm = new StandardMaterial('fhead_mat', scene);
    hm.diffuseColor = Color3.FromHexString('#f7d0b8');
    head.material = hm;
    head.parent = this.animPivot;

    const crown = MeshBuilder.CreateCylinder(
      'feleksan_crown',
      { diameterTop: 0.44, diameterBottom: 0.34, height: 0.22, tessellation: 12 },
      scene,
    );
    crown.position.y = 1.84;
    const cm = new StandardMaterial('fcrown_mat', scene);
    cm.diffuseColor = Color3.FromHexString('#facc15');
    cm.emissiveColor = Color3.FromHexString('#ca8a04');
    crown.material = cm;
    crown.parent = this.animPivot;
  }

  private async tryLoadRiggedGlb(scene: Scene, shadowGen?: ShadowGenerator): Promise<void> {
    const glbPath = `./assets/models/${this.id}.glb`;
    try {
      const resp = await fetch(glbPath, { method: 'HEAD' });
      const contentType = resp.headers.get('content-type') ?? '';
      if (!resp.ok || contentType.includes('text/html')) {
        return;
      }
      const res = await SceneLoader.ImportMeshAsync('', './assets/models/', `${this.id}.glb`, scene);
      this.glbLoaded = true;
      this.spritePlane.setEnabled(false);

      const container = new TransformNode(`glb_${this.id}`, scene);
      container.parent = this.animPivot;
      for (const m of res.meshes) {
        if (!m.parent) m.parent = container;
        if (shadowGen && m instanceof Mesh) shadowGen.addShadowCaster(m, false);
      }
      this.glbRoot = container;
      this.glbAnims = res.animationGroups;
      this.playGlbClip('idle');
    } catch {
      // .glb yok — Pixar çok kareli 3D karakter aktif kalır
    }
  }

  private playGlbClip(keyword: string): void {
    if (!this.glbLoaded || this.glbAnims.length === 0) return;
    const match =
      this.glbAnims.find((g) => g.name.toLowerCase().includes(keyword)) ?? this.glbAnims[0];
    if (match === this.activeGlbAnim) return;
    this.activeGlbAnim?.stop();
    match.start(true, 1.0);
    this.activeGlbAnim = match;
  }

  private swapTexture(next: Texture | null): void {
    if (!next || !next.isReady()) return;
    if (next !== this.activeTex) {
      this.activeTex = next;
      this.spriteMat.diffuseTexture = next;
      this.spriteMat.emissiveTexture = next;
    }
    const sz = next.getSize();
    if (sz.height > 0 && sz.width > 0) {
      const aspect = sz.width / sz.height;
      this.spritePlane.scaling.x = aspect / 0.54;
    }
  }

  public triggerDoubleJumpFlip(): void {
    this.flipping = true;
    this.flipAngle = 0;
    this.squashY = 1.18;
    this.squashX = 0.88;
  }

  public triggerTakeoffStretch(): void {
    this.squashY = 1.16;
    this.squashX = 0.88;
  }

  public update(dt: number, params: ActorAnimParams): void {
    // Smooth 3D Y-axis turning (0 = sağa, PI = sola)
    const targetYaw = params.faceCamera ? 0 : params.facingDir > 0 ? 0 : Math.PI;
    let diff = targetYaw - this.turnPivot.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.turnPivot.rotation.y += diff * Math.min(1, dt * 14);

    // 360° 3D çift zıplama taklası
    if (this.flipping) {
      this.flipAngle += dt * 14;
      if (this.flipAngle >= Math.PI * 2) {
        this.flipAngle = 0;
        this.flipping = false;
      }
      this.animPivot.rotation.z = -this.flipAngle;
    } else {
      const lean = params.onGround ? -Math.min(0.14, Math.abs(params.vx) * 0.015) : params.vy > 0 ? 0.06 : -0.06;
      this.animPivot.rotation.z += ((params.faceCamera ? 0 : lean) - this.animPivot.rotation.z) * Math.min(1, dt * 10);
    }

    // Yere iniş squash-stretch
    if (params.onGround && !this.wasOnGround) {
      this.squashY = 0.84;
      this.squashX = 1.14;
    }
    this.wasOnGround = params.onGround;
    this.squashY += (1 - this.squashY) * Math.min(1, dt * 12);
    this.squashX += (1 - this.squashX) * Math.min(1, dt * 12);

    const pScale = params.starPower ? 1.15 : 1.0;
    this.animPivot.scaling.set(this.squashX * pScale, this.squashY * pScale, pScale);

    const speed = Math.abs(params.vx);

    if (this.glbLoaded && this.glbRoot) {
      if (!params.onGround) this.playGlbClip('jump');
      else if (speed > 0.35) this.playGlbClip('run');
      else this.playGlbClip('idle');
    } else if (params.celebrating) {
      this.breathPhase += dt * 8.5;
      this.animPivot.position.y = Math.abs(Math.sin(this.breathPhase)) * 0.42;
      this.swapTexture(this.textures.jump ?? this.textures.idle);
    } else if (!params.onGround) {
      this.animPivot.position.y = 0;
      this.swapTexture(this.textures.jump ?? this.textures.idle);
    } else if (speed > 0.4) {
      this.runTimer += dt * (7.5 + speed * 0.7);
      const stride = Math.sin(this.runTimer);
      this.animPivot.position.y = Math.abs(stride) * 0.14;
      if (this.textures.run2) {
        this.swapTexture(stride > 0 ? this.textures.idle : this.textures.run2);
      }
    } else {
      this.breathPhase += dt * 2.4;
      this.animPivot.position.y = Math.sin(this.breathPhase) * 0.035;
      this.swapTexture(this.textures.idle);
    }

    // Aura, Kalkan, Baloncuk
    this.starAura.setEnabled(params.starPower);
    if (params.starPower) this.starAura.rotation.y += dt * 4.2;
    this.shieldSphere.setEnabled(params.shield);
    this.bubbleSphere.setEnabled(params.inBubble);
  }

  public setVisible(visible: boolean): void {
    this.root.setEnabled(visible);
  }
}
