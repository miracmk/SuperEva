---
name: babylonjs-aaa-3d
description: Actionable Babylon.js 9 AAA 3D rendering, PBR/HDRI lighting, AnimatorAvatar skeletal retargeting, 2.5D/3D platformer game-feel, and translucent UI/UX rules synthesized from Curiosity-Ai-BV/Babylonjs-Skill, glato/bjs-skillkit, 3d-web-experience, game-development, and ui-ux-pro-max.
---

# SuperEva — Babylon.js 9 AAA 3D Skill

## 1. PBR + HDRI + Post-Processing Pipeline (NO Plastic, NO Void)
- **Coordinate System:** Babylon.js is **left-handed** (`+X` right, `+Y` up, `+Z` forward into screen when camera is at `-Z`). glTF/GLB is right-handed; Babylon auto-converts on import.
- **Materials:** Always use `PBRMaterial` for world geometry and characters — NEVER flat `StandardMaterial` plastic.
  - Albedo map: `mat.albedoTexture`
  - OpenGL Normal map (`nor_gl`): `mat.bumpTexture`, set `mat.invertNormalMapX = false` and `mat.invertNormalMapY = true`
  - Packed ARM/ORM map (`R=AO, G=Roughness, B=Metallic`): `mat.metallicTexture`, set `useAmbientOcclusionFromMetallicTextureRed = true`, `useRoughnessFromMetallicTextureGreen = true`, `useMetallnessFromMetallicTextureBlue = true`, `metallic = 1.0`, `roughness = 1.0` (when driven by ARM texture; otherwise tune explicitly)
  - Connect to environment reflections via `scene.environmentTexture` (`environmentIntensity = 1.0–1.25`).
- **Sky & Lighting:** Load a real 360° `HDRCubeTexture` (`size = 256` for fast web load), assign `scene.environmentTexture = envTex`, and call `scene.createDefaultSkybox(envTex, true, 1000, 0.25)` so there is a seamless photographic horizon with **NO flat grey fog void**.
- **Banned Programmer Geometry:** NEVER use `CreateIcoSphere` trees, truncated-cone ruins, sphere clouds, hard diagonal blue sunbeam planes, or opaque white rectangle waterfalls. Always instantiate real photogrammetry `.gltf` models (`LoadAssetContainerAsync` + cached `instantiateModelsToScene`) and feathered-alpha translucent water with mist particles.
- **Post-Processing:** `DefaultRenderingPipeline` with `imageProcessingEnabled = true`, `toneMappingEnabled = true`, `toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES`, `exposure ≈ 1.05`, subtle Bloom (`threshold = 0.82`, `weight = 0.25`), `fxaaEnabled = true`, soft vignette.
- **GPU Discipline:** Use `TransformNode` for grouping/pivots (not empty `Mesh`). Dispose unused meshes, materials, textures, and containers on scene reset. Never share a material if instances need independent tint/opacity changes.

## 2. True 3D Skeletal Rigging & Retargeting (`AnimatorAvatar`)
- **Normalization & Grounding:** Compute combined bounding box (`getHierarchyBoundingVectors(true)`), scale uniformly to exact world height (`mirac: 2.25`, `elis_eva: 1.78`, `feleksan: 2.08`), offset Y so feet rest strictly at `y = 0`.
- **Shadows:** Register skinned meshes via `shadowGen.addShadowCaster(mesh, true)` and set `receiveShadows = true`.
- **Babylon.js 9 `AnimatorAvatar` Gotchas:**
  1. **Always retarget in Rest Pose BEFORE playing any animation.** Evaluating rest pose after animation starts breaks bone length/offset compensation.
  2. Pass explicit `mapNodeNames` when mapping Mixamo/Make-It-Animatable joint names (`Hips`, `Spine`, `LeftArm`, etc. or `mixamorig:*`) to Quaternius/Godot joint names.
  3. Set `fixRootPosition: true`, `fixGroundReference: true`, `rootNodeName`, and `groundReferenceNodeName`.
  4. **Smooth Weight Cross-Fading:** Never hard-cut clips; blend `AnimationGroup` weights via `setWeightForAllAnimatables(w)` each frame so `Idle → Run → Crouch → Jump → Land → Victory` transitions stay silky smooth.
  5. **Direct-Bone Fallback:** Keep a quaternion-based procedural bone animator (`restQuat * deltaEulerQuat` with `Quaternion.Slerp`) ready if any clip fails to retarget — NEVER leave a frozen T-pose/A-pose!
- **Quaternion vs Euler Gotcha:** Setting `node.rotationQuaternion` disables `node.rotation`. For animation pivots, stick consistently to `rotation` (when `rotationQuaternion === null`) OR `rotationQuaternion`.
- **Negative Scaling Gotcha:** NEVER mirror a 3D character with `scaling.x *= -1` (flips triangle winding and breaks backface culling). Rotate `turnPivot.rotation.y` smoothly to turn left/right!

## 3. 2.5D/3D Co-Op Platformer Game-Feel
- **Fixed-timestep physics** (60 Hz accumulator) decoupled from render frame rate.
- **Responsive Feel:** Coyote time, jump buffering, variable jump height, double-jump 360° tucked aerial flip, crouch knee-bend (`ArrowDown` / `S`), damped landing recoil (~160 ms).
- **True 3D Side-Profile Turning:** Smoothly yaw toward `+X` (running right, slight ~12° hero angle toward camera at `-Z`), `-X` (running left), and `-Z` (facing camera on Menu/Victory).
- **Stable Camera:** Keep co-op camera distance steady with gentle horizontal/vertical framing so players never shrink weirdly when separated.

## 4. AAA Translucent HUD & UI/UX
- **Clarity & Contrast:** Frosted-glass overlays (`backdrop-filter: blur`), high contrast (`>= 4.5:1`), minimal viewport clutter so the 3D world takes center stage.
- **Identity & Feedback:** Circular Pixar character portraits (`./assets/characters/mirac.png`, `elis_eva.png`), animated hearts, active power-up timer bars, clear crouch/jump key badges (`↓` / `S` Eğil).
- **Async Streaming UX:** Non-blocking glassmorphic loading overlay while HDRIs, `.gltf` environment kits, and rigged `.glb` characters load (`onLoadingChange`), plus clean error handling and reduced-motion friendliness.
- **Relative Paths:** Always keep `vite.config.ts` `base: './'` and `./assets/...` URLs.
