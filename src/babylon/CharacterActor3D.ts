import {
  Color3,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  PBRMaterial,
  PointLight,
  Quaternion,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import type { AbstractMesh, AnimationGroup, Scene, ShadowGenerator } from '@babylonjs/core';
import { CHARACTER_CONFIGS, type CharacterId } from '../config/characterConfig';
import { ASSET_MANIFEST, AssetLoaderBabylon } from './AssetManifest';

export interface ActorAnimParams {
  vx: number;
  vy: number;
  onGround: boolean;
  facingDir: 1 | -1;
  faceCamera?: boolean;
  crouching?: boolean;
  hurt?: boolean;
  landingTimer?: number;
  starPower: boolean;
  shield: boolean;
  inBubble: boolean;
  celebrating?: boolean;
}

interface JointState {
  node: TransformNode;
  restRot: Quaternion;
  restPos: Vector3;
}

const CORE_BONES = [
  'Hips',
  'Spine',
  'Spine1',
  'Neck',
  'Head',
  'LeftShoulder',
  'LeftArm',
  'LeftForeArm',
  'LeftHand',
  'RightShoulder',
  'RightArm',
  'RightForeArm',
  'RightHand',
  'LeftUpLeg',
  'LeftLeg',
  'LeftFoot',
  'RightUpLeg',
  'RightLeg',
  'RightFoot',
] as const;

type BoneName = (typeof CORE_BONES)[number];

/**
 * SuperEva v3.0 — Gerçek 3D İskeletli (19 Kemik, Skinned Mesh) Karakter Aktörü.
 * Tüm 2D karton/CreatePlane sprite düzlemleri kaldırılmıştır.
 * `./assets/models/{id}.glb` dosyasını yükler, ayakları y=0'a oturtur ve
 * gerçek zamanlı Quaternion Slerp kemik animasyonuyla sürer:
 *   Idle • Run • Crouch • Jump Takeoff • Air Fall • Double-Jump Flip • Landing Recoil • Victory
 */
export class CharacterActor3D {
  public readonly id: CharacterId;
  public readonly root: TransformNode;
  private readonly turnPivot: TransformNode;
  private readonly animPivot: TransformNode;
  private readonly modelContainer: TransformNode;

  private readonly joints = new Map<BoneName, JointState>();
  private readonly starAura: TransformNode;
  private readonly shieldSphere: Mesh;
  private readonly bubbleSphere: Mesh;
  private readonly contactShadow: Mesh;
  private readonly contactShadowMat: StandardMaterial;
  private readonly loadedMeshes: AbstractMesh[] = [];
  private embeddedAnims: AnimationGroup[] = [];
  private activeEmbedded: AnimationGroup | null = null;
  private isProceduralFallback = false;

  private ready = false;
  private readonly readyPromise: Promise<void>;

  private runPhase = 0;
  private idlePhase = Math.random() * Math.PI * 2;
  private flipAngle = 0;
  private flipping = false;
  private currentYaw = Math.PI;
  private readonly heightM: number;

  // Reusable scratch quaternions to avoid per-frame GC
  private readonly qDelta = new Quaternion();
  private readonly qTarget = new Quaternion();

  constructor(id: CharacterId, scene: Scene, shadowGen?: ShadowGenerator) {
    this.id = id;
    this.heightM = ASSET_MANIFEST[id].targetHeight;

    this.root = new TransformNode(`actor_${id}`, scene);
    this.turnPivot = new TransformNode(`turn_${id}`, scene);
    this.turnPivot.parent = this.root;
    this.animPivot = new TransformNode(`anim_${id}`, scene);
    this.animPivot.parent = this.turnPivot;
    this.modelContainer = new TransformNode(`model_${id}`, scene);
    this.modelContainer.parent = this.animPivot;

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
      { diameter: this.heightM * 1.15, segments: 24 },
      scene,
    );
    this.shieldSphere.position.y = this.heightM * 0.5;
    const shMat = new PBRMaterial(`sh_mat_${id}`, scene);
    shMat.albedoColor = Color3.FromHexString('#22d3ee');
    shMat.emissiveColor = Color3.FromHexString('#06b6d4');
    shMat.metallic = 0.2;
    shMat.roughness = 0.12;
    shMat.alpha = 0.28;
    shMat.backFaceCulling = false;
    this.shieldSphere.material = shMat;
    this.shieldSphere.parent = this.root;
    this.shieldSphere.setEnabled(false);

    // 3D Baloncuk Kurtarma Küresi
    this.bubbleSphere = MeshBuilder.CreateSphere(
      `bubble_${id}`,
      { diameter: this.heightM * 1.26, segments: 24 },
      scene,
    );
    this.bubbleSphere.position.y = this.heightM * 0.52;
    const bMat = new PBRMaterial(`b_mat_${id}`, scene);
    bMat.albedoColor = Color3.FromHexString('#e0f2fe');
    bMat.emissiveColor = Color3.FromHexString('#38bdf8');
    bMat.metallic = 0.1;
    bMat.roughness = 0.08;
    bMat.alpha = 0.34;
    bMat.backFaceCulling = false;
    this.bubbleSphere.material = bMat;
    this.bubbleSphere.parent = this.root;
    this.bubbleSphere.setEnabled(false);

    // Karakter Altı Yumuşak Contact Shadow (Blob/Decal) — doğrudan sahneye bağlı, zıplarken zeminde kalır!
    const shadowTex = new DynamicTexture(`cshadow_tex_${id}`, 128, scene, false);
    const sctx = shadowTex.getContext() as unknown as CanvasRenderingContext2D;
    const sg = sctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    sg.addColorStop(0, 'rgba(10, 28, 18, 0.85)');
    sg.addColorStop(0.55, 'rgba(12, 34, 22, 0.42)');
    sg.addColorStop(1, 'rgba(12, 34, 22, 0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 128, 128);
    shadowTex.hasAlpha = true;
    shadowTex.update(false);

    this.contactShadowMat = new StandardMaterial(`cshadow_mat_${id}`, scene);
    this.contactShadowMat.diffuseColor = Color3.FromHexString('#0b1f14');
    this.contactShadowMat.opacityTexture = shadowTex;
    this.contactShadowMat.disableLighting = true;
    this.contactShadowMat.emissiveColor = Color3.Black();
    this.contactShadowMat.zOffset = -2;
    this.contactShadowMat.alpha = 0.56;

    this.contactShadow = MeshBuilder.CreateDisc(`cshadow_${id}`, { radius: 0.72, tessellation: 20 }, scene);
    this.contactShadow.rotation.x = Math.PI / 2;
    this.contactShadow.position.set(0, 0.035, 0);
    this.contactShadow.material = this.contactShadowMat;
    this.contactShadow.isPickable = false;
    this.contactShadow.applyFog = true;

    this.readyPromise = this.loadRiggedGlb(scene, shadowGen);
  }

  public updateContactShadow(groundY: number, actorX: number, actorY: number, visible: boolean): void {
    this.contactShadow.setEnabled(visible);
    if (!visible) return;
    const h = Math.max(0, actorY - groundY);
    this.contactShadow.position.set(actorX, groundY + 0.04, 0);
    const baseScale = this.id === 'elis_eva' ? 0.84 : 1.0;
    const scale = Math.max(0.36, 1.0 - h * 0.11) * baseScale;
    this.contactShadow.scaling.set(scale, scale, 1);
    this.contactShadowMat.alpha = Math.max(0.12, 0.56 - h * 0.075);
  }

  public waitUntilReady(): Promise<void> {
    return this.readyPromise;
  }

  private async loadRiggedGlb(scene: Scene, shadowGen?: ShadowGenerator): Promise<void> {
    try {
      const container = await AssetLoaderBabylon.loadContainer(this.id, scene);
      if (scene.isDisposed) return;

      if (!container) {
        this.buildProceduralFallback(scene, shadowGen);
        return;
      }

      const inst = container.instantiateModelsToScene((n) => `${this.id}_${n}`, false);
      for (const rn of inst.rootNodes) {
        rn.parent = this.modelContainer;
      }

      const allMeshes: AbstractMesh[] = [];
      const allNodes: TransformNode[] = [];
      const collect = (node: TransformNode): void => {
        allNodes.push(node);
        for (const ch of node.getChildren(undefined, true)) {
          if (ch instanceof Mesh) allMeshes.push(ch);
          else if (ch instanceof TransformNode) collect(ch);
        }
      };
      for (const rn of inst.rootNodes) {
        if (rn instanceof Mesh) allMeshes.push(rn);
        if (rn instanceof TransformNode) collect(rn);
      }

      // Materyal Pixar stüdyo kalibrasyonu (canlı, aydınlık, sıcak ten ve kıyafet tonları!)
      for (const m of allMeshes) {
        this.loadedMeshes.push(m);
        if (m.name.includes('__root__')) continue;
        m.alwaysSelectAsActiveMesh = true;
        m.receiveShadows = true;
        if (shadowGen && m instanceof Mesh) {
          shadowGen.addShadowCaster(m, true);
        }
        const mat = m.material;
        if (mat instanceof PBRMaterial) {
          mat.metallic = 0.0;
          mat.roughness = 0.55;
          mat.environmentIntensity = 1.0;
          mat.backFaceCulling = false;
          if (mat.albedoTexture) {
            mat.albedoColor = Color3.White();
            mat.emissiveTexture = mat.albedoTexture;
            mat.emissiveColor = new Color3(0.22, 0.21, 0.2);
          } else {
            mat.emissiveColor = new Color3(0.12, 0.12, 0.12);
          }
        }
      }

      // GLB'lerimiz autorig tarafından yerel y=[0, 1] olarak normalize edilmiştir.
      // Kesinlikle minimumWorld.y kullanma (root.position.y değerini içerip yerin altına gömer!).
      const rawH = this.computeLocalHeight();
      const safeH = rawH > 0.2 && rawH < 5.0 ? rawH : 1.0;
      const s = this.heightM / safeH;
      this.modelContainer.scaling.set(s, s, s);
      this.modelContainer.position.set(0, 0, 0);
      this.turnPivot.rotation.y = this.currentYaw;

      // Gömülü animasyon varsa sakla (idle, run, jump, hurt)
      this.embeddedAnims = inst.animationGroups;

      // 19 İskelet eklemini bul ve dinlenme (rest) pozunu kaydet
      for (const bName of CORE_BONES) {
        const node = this.findJointNode(allNodes, inst.skeletons, bName);
        if (!node) continue;
        if (!node.rotationQuaternion) {
          node.rotationQuaternion = Quaternion.FromEulerAngles(
            node.rotation.x,
            node.rotation.y,
            node.rotation.z,
          );
        }
        this.joints.set(bName, {
          node,
          restRot: node.rotationQuaternion.clone(),
          restPos: node.position.clone(),
        });
      }

      console.info(
        `[CharacterActor3D] ${this.id}: meshes=${allMeshes.length} bones=${this.joints.size} anims=${this.embeddedAnims.length} rawH=${rawH.toFixed(2)} scale=${s.toFixed(2)}`,
      );
      this.ready = true;
    } catch (err) {
      console.warn(`[CharacterActor3D] GLB failed, using procedural fallback for ${this.id}`, err);
      this.buildProceduralFallback(scene, shadowGen);
    }
  }

  /** Zero-Crash prosedürel stilize 3D karakter fallback'i (GLB eksik/404 olduğunda devreye girer). */
  private buildProceduralFallback(scene: Scene, shadowGen?: ShadowGenerator): void {
    this.isProceduralFallback = true;
    const pal = CHARACTER_CONFIGS[this.id].palette;
    const primaryMat = new PBRMaterial(`fb_pri_${this.id}`, scene);
    primaryMat.albedoColor = Color3.FromHexString(pal.primary);
    primaryMat.roughness = 0.55;
    const secMat = new PBRMaterial(`fb_sec_${this.id}`, scene);
    secMat.albedoColor = Color3.FromHexString(pal.secondary);
    secMat.roughness = 0.6;
    const skinMat = new PBRMaterial(`fb_skin_${this.id}`, scene);
    skinMat.albedoColor = Color3.FromHexString(pal.skin);
    skinMat.roughness = 0.5;
    const hairMat = new PBRMaterial(`fb_hair_${this.id}`, scene);
    hairMat.albedoColor = Color3.FromHexString(pal.hair);
    hairMat.roughness = 0.65;

    const torso = MeshBuilder.CreateCapsule(`fb_torso_${this.id}`, { radius: 0.28, height: 0.92 }, scene);
    torso.position.y = 0.98;
    torso.material = primaryMat;
    torso.parent = this.modelContainer;

    const head = MeshBuilder.CreateSphere(`fb_head_${this.id}`, { diameter: 0.62, segments: 18 }, scene);
    head.position.y = 1.64;
    head.material = skinMat;
    head.parent = this.modelContainer;

    const hair = MeshBuilder.CreateSphere(`fb_hair_${this.id}`, { diameter: 0.65, segments: 16 }, scene);
    hair.position.set(0, 1.72, -0.05);
    hair.scaling.set(1.0, 0.78, 1.0);
    hair.material = hairMat;
    hair.parent = this.modelContainer;

    for (const sx of [-0.14, 0.14]) {
      const leg = MeshBuilder.CreateCapsule(`fb_leg_${this.id}_${sx}`, { radius: 0.1, height: 0.58 }, scene);
      leg.position.set(sx, 0.3, 0);
      leg.material = secMat;
      leg.parent = this.modelContainer;
    }
    for (const sx of [-0.36, 0.36]) {
      const arm = MeshBuilder.CreateCapsule(`fb_arm_${this.id}_${sx}`, { radius: 0.085, height: 0.56 }, scene);
      arm.position.set(sx, 1.06, 0);
      arm.rotation.z = sx < 0 ? 0.18 : -0.18;
      arm.material = primaryMat;
      arm.parent = this.modelContainer;
    }

    const s = this.heightM / 2.0;
    this.modelContainer.scaling.set(s, s, s);
    this.modelContainer.position.set(0, 0, 0);
    this.turnPivot.rotation.y = this.currentYaw;
    if (shadowGen) {
      for (const ch of this.modelContainer.getChildMeshes()) {
        if (ch instanceof Mesh) shadowGen.addShadowCaster(ch, false);
      }
    }
    this.ready = true;
    console.info(`[CharacterActor3D] ${this.id}: procedural fallback ready.`);
  }

  private findJointNode(
    tNodes: TransformNode[],
    skeletons: { bones: { name: string; getTransformNode: () => TransformNode | null }[] }[],
    target: BoneName,
  ): TransformNode | null {
    const lowerTarget = target.toLowerCase();
    for (const sk of skeletons) {
      for (const b of sk.bones) {
        const clean = b.name.replace(/^mixamorig:/i, '').toLowerCase();
        if (clean === lowerTarget) {
          const tn = b.getTransformNode();
          if (tn) return tn;
        }
      }
    }
    for (const n of tNodes) {
      const clean = n.name.replace(/^mixamorig:/i, '').toLowerCase();
      if (clean === lowerTarget) return n;
    }
    return null;
  }

  private computeLocalHeight(): number {
    let minY = Infinity;
    let maxY = -Infinity;
    for (const m of this.loadedMeshes) {
      if (m.name === '__root__' || m.getTotalVertices() === 0) continue;
      const bi = m.getBoundingInfo().boundingBox;
      minY = Math.min(minY, bi.minimum.y);
      maxY = Math.max(maxY, bi.maximum.y);
    }
    return Number.isFinite(minY) && maxY - minY > 0.05 ? maxY - minY : 1.0;
  }

  private playEmbedded(keywords: readonly string[]): void {
    if (this.embeddedAnims.length === 0) return;
    let match: AnimationGroup | undefined;
    for (const kw of keywords) {
      match = this.embeddedAnims.find((g) => g.name.toLowerCase().includes(kw));
      if (match) break;
    }
    match = match ?? this.embeddedAnims[0];
    if (match === this.activeEmbedded) return;
    this.activeEmbedded?.stop();
    match.start(true, 1.0);
    this.activeEmbedded = match;
  }

  private setBoneTarget(name: BoneName, rx: number, ry: number, rz: number, blend: number): void {
    const j = this.joints.get(name);
    if (!j || !j.node.rotationQuaternion) return;
    Quaternion.FromEulerAnglesToRef(rx, ry, rz, this.qDelta);
    j.restRot.multiplyToRef(this.qDelta, this.qTarget);
    Quaternion.SlerpToRef(j.node.rotationQuaternion, this.qTarget, blend, j.node.rotationQuaternion);
  }

  private setHipsOffset(dy: number, blend: number): void {
    const h = this.joints.get('Hips');
    if (!h) return;
    const targetY = h.restPos.y + dy;
    h.node.position.y += (targetY - h.node.position.y) * blend;
  }

  public triggerDoubleJumpFlip(): void {
    this.flipping = true;
    this.flipAngle = 0;
  }

  public triggerTakeoffStretch(): void {
    this.animPivot.scaling.set(0.93, 1.08, 0.93);
  }

  public update(dt: number, params: ActorAnimParams): void {
    // Gerçek 3D Y-ekseninde yüz ve yan profile yumuşak dönüş!
    // glTF ön yüzü +Z; Babylon'da kamera -Z'dedir, bu yüzden kameraya bakış = Math.PI!
    // Sağa (+X): Math.PI / 2 + 0.24 (kameraya hafif kahraman açısı), Sola (-X): -Math.PI / 2 - 0.24
    const targetYaw = params.faceCamera
      ? Math.PI
      : params.facingDir > 0
        ? Math.PI / 2 + 0.24
        : -Math.PI / 2 - 0.24;

    let diff = targetYaw - this.currentYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.currentYaw += diff * Math.min(1, dt * 13);
    this.turnPivot.rotation.y = this.currentYaw;

    // 360° çift zıplama taklası (gerçek 3D fwd flip around X!)
    if (this.flipping) {
      this.flipAngle += dt * 14.5;
      if (this.flipAngle >= Math.PI * 2) {
        this.flipAngle = 0;
        this.flipping = false;
      }
      this.animPivot.rotation.x = -this.flipAngle;
    } else {
      const lean = params.faceCamera
        ? 0
        : params.crouching
          ? 0.08
          : params.onGround
            ? Math.min(0.12, Math.abs(params.vx) * 0.015)
            : params.vy > 0
              ? -0.05
              : 0.06;
      this.animPivot.rotation.x += (lean - this.animPivot.rotation.x) * Math.min(1, dt * 10);
    }

    // Yumuşak squash/stretch sönümleme
    this.animPivot.scaling.x += (1 - this.animPivot.scaling.x) * Math.min(1, dt * 12);
    this.animPivot.scaling.y += (1 - this.animPivot.scaling.y) * Math.min(1, dt * 12);
    this.animPivot.scaling.z += (1 - this.animPivot.scaling.z) * Math.min(1, dt * 12);

    const pScale = params.starPower ? 1.12 : 1.0;
    this.root.scaling.set(pScale, pScale, pScale);

    // Aura, Kalkan, Baloncuk
    this.starAura.setEnabled(params.starPower);
    if (params.starPower) this.starAura.rotation.y += dt * 4.2;
    this.shieldSphere.setEnabled(params.shield);
    this.bubbleSphere.setEnabled(params.inBubble);

    if (!this.ready) return;

    const speed = Math.abs(params.vx);
    const blend = Math.min(1, dt * 14);

    // Eğer ileride gömülü Mixamo/Tripo/Blender animasyonlu .glb bırakılırsa otomatik oynat
    if (this.embeddedAnims.length > 0) {
      if (params.hurt) this.playEmbedded(['hurt', 'hit', 'damage']);
      else if (params.celebrating) this.playEmbedded(['dance', 'victory', 'idle']);
      else if (params.crouching) this.playEmbedded(['crouch', 'idle']);
      else if (!params.onGround) this.playEmbedded(['jump']);
      else if (speed > 0.35) this.playEmbedded(['run', 'walk']);
      else this.playEmbedded(['idle']);
      return;
    }

    if (this.isProceduralFallback) {
      this.idlePhase += dt * (speed > 0.35 ? 10 : 2.5);
      this.modelContainer.position.y =
        params.onGround && speed > 0.35 ? Math.abs(Math.sin(this.idlePhase)) * 0.14 : 0;
      return;
    }

    // 19-Kemik Gerçek İskelet Animasyon Kontrolcüsü
    // Not: glTF yerel uzayında +Z ön, +X sol.
    // Uyluk öne kaldırma = -X; Diz arkaya bükme = +X; Kolları gövdeye indirme = Z!
    const armRestDown = this.id === 'feleksan' ? 0.32 : 0.42;

    if (params.hurt) {
      // Hasar irkilme (hurt) pozu
      this.setHipsOffset(-0.08, blend);
      this.setBoneTarget('Spine', -0.24, 0, 0, blend);
      this.setBoneTarget('Spine1', -0.18, 0, 0, blend);
      this.setBoneTarget('Head', -0.2, 0.15, 0, blend);
      this.setBoneTarget('LeftArm', -0.85, 0, 0.72, blend);
      this.setBoneTarget('LeftForeArm', -0.65, 0, 0, blend);
      this.setBoneTarget('RightArm', -0.85, 0, -0.72, blend);
      this.setBoneTarget('RightForeArm', -0.65, 0, 0, blend);
      this.setBoneTarget('LeftUpLeg', 0.2, 0, 0, blend);
      this.setBoneTarget('LeftLeg', 0.38, 0, 0, blend);
      this.setBoneTarget('RightUpLeg', -0.18, 0, 0, blend);
      this.setBoneTarget('RightLeg', 0.34, 0, 0, blend);
      return;
    }

    if (params.celebrating) {
      this.idlePhase += dt * 7.2;
      const b = Math.abs(Math.sin(this.idlePhase));
      const wave = Math.sin(this.idlePhase * 1.15);
      this.setHipsOffset(b * 0.14 - 0.04 * (1 - b), blend);
      this.setBoneTarget('Spine', -0.06, wave * 0.08, 0, blend);
      this.setBoneTarget('Spine1', -0.05, 0, wave * 0.06, blend);
      this.setBoneTarget('Head', -0.08, wave * 0.12, 0, blend);
      this.setBoneTarget('LeftArm', -0.35, 0, 1.35 + wave * 0.25, blend);
      this.setBoneTarget('LeftForeArm', -0.3, 0, 0.2 + Math.abs(wave) * 0.3, blend);
      this.setBoneTarget('RightArm', -0.35, 0, -1.35 + wave * 0.25, blend);
      this.setBoneTarget('RightForeArm', -0.3, 0, -0.2 - Math.abs(wave) * 0.3, blend);
      this.setBoneTarget('LeftUpLeg', -0.18 * b, 0, 0, blend);
      this.setBoneTarget('LeftLeg', 0.36 * b, 0, 0, blend);
      this.setBoneTarget('LeftFoot', -0.15 * b, 0, 0, blend);
      this.setBoneTarget('RightUpLeg', -0.18 * b, 0, 0, blend);
      this.setBoneTarget('RightLeg', 0.36 * b, 0, 0, blend);
      this.setBoneTarget('RightFoot', -0.15 * b, 0, 0, blend);
      return;
    }

    if (this.flipping) {
      // Çift zıplama taklasında dizler ve kollar sıkıca içe toplanır!
      this.setHipsOffset(-0.08, blend);
      this.setBoneTarget('Spine', 0.35, 0, 0, blend);
      this.setBoneTarget('Spine1', 0.25, 0, 0, blend);
      this.setBoneTarget('Head', 0.2, 0, 0, blend);
      this.setBoneTarget('LeftArm', -0.8, 0, -0.18, blend);
      this.setBoneTarget('LeftForeArm', -1.1, 0, 0, blend);
      this.setBoneTarget('RightArm', -0.8, 0, 0.18, blend);
      this.setBoneTarget('RightForeArm', -1.1, 0, 0, blend);
      this.setBoneTarget('LeftUpLeg', -1.05, 0, 0, blend);
      this.setBoneTarget('LeftLeg', 1.65, 0, 0, blend);
      this.setBoneTarget('RightUpLeg', -1.05, 0, 0, blend);
      this.setBoneTarget('RightLeg', 1.65, 0, 0, blend);
      return;
    }

    if (!params.onGround) {
      if (params.vy > 0.5) {
        // Zıplama yükselişi: dinamik gerilme + ön diz yukarıda + kollar göğe açık!
        this.setHipsOffset(0.03, blend);
        this.setBoneTarget('Spine', -0.1, 0, 0, blend);
        this.setBoneTarget('Spine1', -0.06, 0, 0, blend);
        this.setBoneTarget('Head', -0.14, 0, 0, blend);
        this.setBoneTarget('LeftArm', -1.35, 0, 0.32, blend);
        this.setBoneTarget('LeftForeArm', -0.55, 0, 0, blend);
        this.setBoneTarget('RightArm', 0.55, 0, -0.32, blend);
        this.setBoneTarget('RightForeArm', -0.65, 0, 0, blend);
        this.setBoneTarget('LeftUpLeg', -0.82, 0, 0, blend);
        this.setBoneTarget('LeftLeg', 1.15, 0, 0, blend);
        this.setBoneTarget('LeftFoot', 0.25, 0, 0, blend);
        this.setBoneTarget('RightUpLeg', 0.34, 0, 0, blend);
        this.setBoneTarget('RightLeg', 0.42, 0, 0, blend);
        this.setBoneTarget('RightFoot', 0.35, 0, 0, blend);
      } else {
        // Havada düşüş: kollar dengede açık, ayaklar inişe hazır!
        this.idlePhase += dt * 6;
        const flutter = Math.sin(this.idlePhase) * 0.08;
        this.setHipsOffset(0, blend);
        this.setBoneTarget('Spine', 0.14, 0, 0, blend);
        this.setBoneTarget('Spine1', 0.08, 0, 0, blend);
        this.setBoneTarget('Head', 0.1, 0, 0, blend);
        this.setBoneTarget('LeftArm', -0.3 + flutter, 0, 0.55, blend);
        this.setBoneTarget('LeftForeArm', -0.45, 0, 0, blend);
        this.setBoneTarget('RightArm', -0.25 - flutter, 0, -0.55, blend);
        this.setBoneTarget('RightForeArm', -0.45, 0, 0, blend);
        this.setBoneTarget('LeftUpLeg', -0.28 + flutter, 0, 0, blend);
        this.setBoneTarget('LeftLeg', 0.48, 0, 0, blend);
        this.setBoneTarget('LeftFoot', -0.1, 0, 0, blend);
        this.setBoneTarget('RightUpLeg', 0.18 - flutter, 0, 0, blend);
        this.setBoneTarget('RightLeg', 0.28, 0, 0, blend);
        this.setBoneTarget('RightFoot', 0.1, 0, 0, blend);
      }
      return;
    }

    if (params.crouching) {
      // Eğilme (Crouch): kalça aşağı, dizler derin bükülü, sırt öne eğik!
      this.setHipsOffset(-0.24, blend);
      this.setBoneTarget('Spine', 0.36, 0, 0, blend);
      this.setBoneTarget('Spine1', 0.26, 0, 0, blend);
      this.setBoneTarget('Head', -0.42, 0, 0, blend);
      this.setBoneTarget('LeftArm', -0.45, 0, -armRestDown * 0.65, blend);
      this.setBoneTarget('LeftForeArm', -0.85, 0, 0, blend);
      this.setBoneTarget('RightArm', -0.45, 0, armRestDown * 0.65, blend);
      this.setBoneTarget('RightForeArm', -0.85, 0, 0, blend);
      this.setBoneTarget('LeftUpLeg', -0.88, 0, 0.08, blend);
      this.setBoneTarget('LeftLeg', 1.55, 0, 0, blend);
      this.setBoneTarget('LeftFoot', -0.55, 0, 0, blend);
      this.setBoneTarget('RightUpLeg', -0.88, 0, -0.08, blend);
      this.setBoneTarget('RightLeg', 1.55, 0, 0, blend);
      this.setBoneTarget('RightFoot', -0.55, 0, 0, blend);
      return;
    }

    if (params.landingTimer && params.landingTimer > 0) {
      // İniş esnemesi (Landing recoil): dizler anlık şok emer!
      const k = Math.min(1, params.landingTimer / 0.16);
      this.setHipsOffset(-0.14 * k, Math.min(1, dt * 22));
      this.setBoneTarget('Spine', 0.22 * k, 0, 0, blend);
      this.setBoneTarget('LeftUpLeg', -0.55 * k, 0, 0, blend);
      this.setBoneTarget('LeftLeg', 0.98 * k, 0, 0, blend);
      this.setBoneTarget('RightUpLeg', -0.55 * k, 0, 0, blend);
      this.setBoneTarget('RightLeg', 0.98 * k, 0, 0, blend);
      this.setBoneTarget('LeftArm', -0.2 * k, 0, -armRestDown * 0.7, blend);
      this.setBoneTarget('RightArm', -0.2 * k, 0, armRestDown * 0.7, blend);
      return;
    }

    if (speed > 0.35) {
      // Gerçek koşu döngüsü: zıt kol-bacak salınımı, arka bükülü diz, gövde eğimi, kalça zıplaması!
      this.runPhase += dt * (6.2 + speed * 0.95);
      const s = Math.sin(this.runPhase);
      const c = Math.cos(this.runPhase);
      const stride = Math.min(1, speed / 5.5);

      const hipBob = Math.abs(c) * 0.055 * stride - 0.025 * stride;
      this.setHipsOffset(hipBob, blend);
      this.setBoneTarget('Hips', 0.05 * stride, -s * 0.16 * stride, 0, blend);
      this.setBoneTarget('Spine', 0.16 * stride, s * 0.12 * stride, 0, blend);
      this.setBoneTarget('Spine1', 0.1 * stride, s * 0.12 * stride, 0, blend);
      this.setBoneTarget('Neck', -0.08 * stride, -s * 0.08 * stride, 0, blend);
      this.setBoneTarget('Head', -0.14 * stride, -s * 0.1 * stride, 0, blend);

      // Sağ ve sol bacak (s = +1: sol öne, sağ arkaya)
      const lThigh = -s * 0.72 * stride;
      const rThigh = s * 0.72 * stride;
      const lKnee = Math.max(0.08, (c * 0.55 + 0.55) * stride);
      const rKnee = Math.max(0.08, (-c * 0.55 + 0.55) * stride);
      this.setBoneTarget('LeftUpLeg', lThigh, 0, 0, blend);
      this.setBoneTarget('LeftLeg', lKnee, 0, 0, blend);
      this.setBoneTarget('LeftFoot', -lKnee * 0.35 + s * 0.2 * stride, 0, 0, blend);

      this.setBoneTarget('RightUpLeg', rThigh, 0, 0, blend);
      this.setBoneTarget('RightLeg', rKnee, 0, 0, blend);
      this.setBoneTarget('RightFoot', -rKnee * 0.35 - s * 0.2 * stride, 0, 0, blend);

      // Zıt kol salınımı + bükülü dirsekler
      this.setBoneTarget('LeftArm', s * 0.65 * stride, 0, -armRestDown, blend);
      this.setBoneTarget('LeftForeArm', -0.78 * stride - 0.18, 0, 0, blend);
      this.setBoneTarget('RightArm', -s * 0.65 * stride, 0, armRestDown, blend);
      this.setBoneTarget('RightForeArm', -0.78 * stride - 0.18, 0, 0, blend);
      return;
    }

    // Idle: nefes alma + rahat aşağı inmiş kollar + doğal hafif baş hareketi
    this.idlePhase += dt * 2.1;
    const breath = Math.sin(this.idlePhase);
    const sway = Math.sin(this.idlePhase * 0.6);
    this.setHipsOffset(breath * 0.008, blend);
    this.setBoneTarget('Hips', 0, sway * 0.03, 0, blend);
    this.setBoneTarget('Spine', breath * 0.025, 0, sway * 0.015, blend);
    this.setBoneTarget('Spine1', breath * 0.03, -sway * 0.02, 0, blend);
    this.setBoneTarget('Neck', 0, sway * 0.04, 0, blend);
    this.setBoneTarget('Head', -breath * 0.02, sway * 0.06, sway * 0.02, blend);
    this.setBoneTarget('LeftShoulder', 0, 0, -0.06, blend);
    this.setBoneTarget('RightShoulder', 0, 0, 0.06, blend);
    this.setBoneTarget('LeftArm', 0.04 + breath * 0.03, 0, -armRestDown, blend);
    this.setBoneTarget('LeftForeArm', -0.18, 0, 0, blend);
    this.setBoneTarget('RightArm', 0.04 + breath * 0.03, 0, armRestDown, blend);
    this.setBoneTarget('RightForeArm', -0.18, 0, 0, blend);
    this.setBoneTarget('LeftUpLeg', 0, 0, 0.02, blend);
    this.setBoneTarget('LeftLeg', 0.03, 0, 0, blend);
    this.setBoneTarget('LeftFoot', 0, 0, 0, blend);
    this.setBoneTarget('RightUpLeg', 0, 0, -0.02, blend);
    this.setBoneTarget('RightLeg', 0.03, 0, 0, blend);
    this.setBoneTarget('RightFoot', 0, 0, 0, blend);
  }

  public setVisible(visible: boolean): void {
    this.root.setEnabled(visible);
    if (!visible) this.contactShadow.setEnabled(false);
  }
}
