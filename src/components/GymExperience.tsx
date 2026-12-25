import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { generateProceduralPBR } from '../three/proceduralPBR';
import { buildGymWorld } from '../three/buildGymWorld';

export interface GymExperienceProps {
  scrollProgressRef: React.MutableRefObject<number>;
  onLoadProgress: (pct: number) => void;
  onReady: () => void;
  onForgeHeatChange?: (heat: number) => void;
}

interface CameraKeyframe {
  t: number;
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
}

// Desktop (1440px) continuous single-lift camera journey across 5 exact stops
const DESKTOP_STOPS: CameraKeyframe[] = [
  // Stop 1 — The Door: dark gym, one shaft of light, dust, headline left in negative space
  { t: 0.0, pos: [1.65, 1.48, 3.65], target: [-0.45, 0.72, -0.85], fov: 38 },
  { t: 0.14, pos: [1.45, 1.15, 2.55], target: [-0.15, 0.42, -0.15], fov: 37 },
  // Stop 2 — The Steel: macro close-up on diamond knurling & embossed "SRUTHIKA REDDY'S GYM / 20 KG" plate edge
  { t: 0.24, pos: [1.24, 0.34, 0.58], target: [0.78, 0.275, 0.15], fov: 32 },
  { t: 0.34, pos: [1.14, 0.31, 0.44], target: [0.79, 0.275, 0.15], fov: 30 },
  // Stop 3 — The Rack: smooth walk past the drilled competition rack & bolts (programs appear one by one)
  { t: 0.48, pos: [-2.05, 1.38, 1.48], target: [0.05, 1.02, -0.95], fov: 40 },
  { t: 0.62, pos: [-1.45, 1.56, 0.85], target: [0.18, 0.92, -0.92], fov: 40 },
  // Stop 4 — The Fire: tight dramatic angle watching the steel heat molten orange from inside, then cool
  { t: 0.72, pos: [1.52, 0.58, 1.62], target: [0.0, 0.32, 0.15], fov: 36 },
  { t: 0.81, pos: [1.12, 0.54, 1.98], target: [0.0, 0.42, 0.15], fov: 37 },
  // Stop 5 — The Lift: low heroic angle as the loaded 180 kg bar bends slightly, leaves floor & rises overhead
  { t: 0.91, pos: [0.82, 0.66, 2.85], target: [0.0, 1.15, 0.15], fov: 41 },
  { t: 1.0, pos: [0.32, 1.18, 3.35], target: [0.0, 1.72, 0.0], fov: 43 },
];

// Dedicated Phone (390px) framing so bar, embossed plate, rack, forge & lift sit centered-right in vertical frame
const MOBILE_STOPS: CameraKeyframe[] = [
  { t: 0.0, pos: [0.85, 1.55, 4.75], target: [-0.15, 0.75, -0.8], fov: 50 },
  { t: 0.14, pos: [0.8, 1.18, 3.4], target: [-0.05, 0.45, -0.15], fov: 48 },
  { t: 0.25, pos: [1.52, 0.44, 1.02], target: [0.76, 0.275, 0.15], fov: 42 },
  { t: 0.34, pos: [1.38, 0.38, 0.82], target: [0.72, 0.275, 0.15], fov: 40 },
  { t: 0.48, pos: [-2.35, 1.48, 2.35], target: [0.0, 1.05, -0.95], fov: 52 },
  { t: 0.62, pos: [-1.75, 1.62, 1.85], target: [0.05, 0.95, -0.92], fov: 52 },
  { t: 0.72, pos: [1.85, 0.78, 2.38], target: [0.0, 0.36, 0.15], fov: 48 },
  { t: 0.81, pos: [1.35, 0.72, 2.75], target: [0.0, 0.46, 0.15], fov: 48 },
  { t: 0.91, pos: [0.55, 0.78, 3.75], target: [0.0, 1.18, 0.15], fov: 52 },
  { t: 1.0, pos: [0.18, 1.26, 4.25], target: [0.0, 1.72, 0.0], fov: 54 },
];

// Pre-allocated math objects (zero GC in render loop)
const _pos = new THREE.Vector3();
const _target = new THREE.Vector3();

function sampleCamera(stops: CameraKeyframe[], t: number, outPos: THREE.Vector3, outTarget: THREE.Vector3): number {
  const clamped = Math.min(Math.max(t, 0), 1);
  let i = 0;
  while (i < stops.length - 2 && clamped > stops[i + 1].t) i++;
  const a = stops[i];
  const b = stops[i + 1];
  const span = Math.max(b.t - a.t, 0.0001);
  const localT = (clamped - a.t) / span;
  // Smooth Hermite ease for silky cinema camera glide
  const e = localT * localT * (3 - 2 * localT);

  outPos.set(
    THREE.MathUtils.lerp(a.pos[0], b.pos[0], e),
    THREE.MathUtils.lerp(a.pos[1], b.pos[1], e),
    THREE.MathUtils.lerp(a.pos[2], b.pos[2], e)
  );
  outTarget.set(
    THREE.MathUtils.lerp(a.target[0], b.target[0], e),
    THREE.MathUtils.lerp(a.target[1], b.target[1], e),
    THREE.MathUtils.lerp(a.target[2], b.target[2], e)
  );
  return THREE.MathUtils.lerp(a.fov, b.fov, e);
}

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function GymExperience({
  scrollProgressRef,
  onLoadProgress,
  onReady,
  onForgeHeatChange,
}: GymExperienceProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);

  const onLoadRef = useRef(onLoadProgress);
  const onReadyRef = useRef(onReady);
  const onHeatRef = useRef(onForgeHeatChange);

  useEffect(() => {
    onLoadRef.current = onLoadProgress;
    onReadyRef.current = onReady;
    onHeatRef.current = onForgeHeatChange;
  }, [onLoadProgress, onReady, onForgeHeatChange]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let cancelled = false;
    let frameId = 0;
    let isDisposed = false;
    let isHidden = document.hidden;

    const prefersReducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isSoftwareGl = detectSoftwareWebGL();
    const isMobile = window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      onLoadRef.current(100);
      onReadyRef.current();
      return;
    }

    const width = mount.clientWidth || window.innerWidth;
    const height = mount.clientHeight || window.innerHeight;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2)
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x0b0b0c, 1);

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const handleLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', handleLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleRestored, false);

    // Scene & deep charcoal fog matching #0B0B0C
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0b0c);
    scene.fog = new THREE.FogExp2(0x0b0b0c, 0.115);

    // Real studio metallic reflections via RoomEnvironment (zero-404 procedural HDRI)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(isMobile ? 50 : 38, width / height, 0.08, 40);

    // Cinema Lighting Rig: One strong warm key light, soft cool edge rim, deep readable shadows
    const hemiLight = new THREE.HemisphereLight(0x8a95a8, 0x1d1610, 0.42);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffdcb0, 2.75);
    keyLight.position.set(2.4, 4.4, 3.2);
    keyLight.castShadow = !isSoftwareGl;
    const shadowSize = isMobile ? 1024 : 2048;
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    keyLight.shadow.camera.left = -3.4;
    keyLight.shadow.camera.right = 3.4;
    keyLight.shadow.camera.top = 3.4;
    keyLight.shadow.camera.bottom = -2.2;
    keyLight.shadow.camera.near = 0.8;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.015;
    scene.add(keyLight);

    // Soft cool steel edge light from behind-left separating rack & bar silhouette
    const rimLight = new THREE.DirectionalLight(0x9aa4b5, 1.45);
    rimLight.position.set(-3.6, 2.8, -3.2);
    scene.add(rimLight);

    // Warm 5 AM doorway spill light
    const doorLight = new THREE.SpotLight(0xff7d3b, 14, 13, Math.PI / 4.2, 0.65, 1.6);
    doorLight.position.set(-3.0, 2.2, -5.8);
    doorLight.target.position.set(0.2, 0.4, 0.15);
    scene.add(doorLight, doorLight.target);

    // Dynamic molten orange forge light (activated strictly during Stop 4: The Fire)
    const forgeLight = new THREE.PointLight(0xff5a1f, 0, 7.5, 1.8);
    forgeLight.position.set(0, 0.52, 0.35);
    scene.add(forgeLight);

    // Subtle macro close-up fill so embossed letters on the 20 KG plate always catch crisp specular bevels
    const macroRim = new THREE.PointLight(0xffe0be, 1.15, 2.6, 2.0);
    macroRim.position.set(1.48, 0.62, 0.72);
    scene.add(macroRim);

    // Lightweight Post-Processing (GPU only — software WebGL renders directly for speed)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.floor(width / 2), Math.floor(height / 2)),
        0.24,
        0.48,
        0.88
      );
      composer.addPass(bloomPass);
    }

    onLoadRef.current(8);

    // Mouse parallax for light reaction
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const handlePointerMove = (e: PointerEvent) => {
      mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.ty = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    // Pause rendering automatically when tab/window is hidden
    const handleVisibility = () => {
      isHidden = document.hidden;
    };
    document.addEventListener('visibilitychange', handleVisibility);

    let world: ReturnType<typeof buildGymWorld> | null = null;
    let pbrPack: Awaited<ReturnType<typeof generateProceduralPBR>> | null = null;

    const handleResize = () => {
      if (!mount || isDisposed) return;
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) composer.setSize(w, h);
      if (bloomPass) bloomPass.resolution.set(Math.floor(w / 2), Math.floor(h / 2));
      if (world) world.dustEmberMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
    };
    window.addEventListener('resize', handleResize);

    // Async procedural texture & world build with real loading progress updates
    (async () => {
      pbrPack = await generateProceduralPBR(
        renderer.capabilities.getMaxAnisotropy(),
        isMobile,
        (pct) => {
          if (!cancelled) onLoadRef.current(pct);
        }
      );
      if (cancelled) {
        pbrPack.dispose();
        return;
      }

      world = buildGymWorld(pbrPack, isMobile);
      world.dustEmberMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
      scene.add(world.root);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Snap camera to initial Stop 1 frame before hiding loader (zero flash!)
      const stops = window.innerWidth < 768 ? MOBILE_STOPS : DESKTOP_STOPS;
      const initFov = sampleCamera(stops, scrollProgressRef.current, _pos, _target);
      camera.fov = initFov;
      camera.updateProjectionMatrix();
      camera.position.copy(_pos);
      camera.lookAt(_target);

      onLoadRef.current(100);
      window.setTimeout(() => {
        if (!cancelled) onReadyRef.current();
      }, 280);

      const clock = new THREE.Clock();
      let smoothScroll = scrollProgressRef.current;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (isDisposed) {
              if (sync) gl.deleteSync(sync);
              return;
            }
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 70);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(cb, 70);
        }
      }

      const tick = () => {
        if (isDisposed || !world) return;
        const delta = Math.min(clock.getDelta(), 0.05);
        const elapsed = prefersReducedMotion ? 0 : clock.getElapsedTime();

        if (!isHidden) {
          // Smooth damped scroll progress (works identically forward & in reverse!)
          smoothScroll = THREE.MathUtils.damp(
            smoothScroll,
            scrollProgressRef.current,
            prefersReducedMotion ? 18 : 7.5,
            delta
          );

          mouse.x = THREE.MathUtils.damp(mouse.x, mouse.tx, 4.5, delta);
          mouse.y = THREE.MathUtils.damp(mouse.y, mouse.ty, 4.5, delta);

          // Select framing set based on current viewport width
          const activeStops = window.innerWidth < 768 ? MOBILE_STOPS : DESKTOP_STOPS;
          const targetFov = sampleCamera(activeStops, smoothScroll, _pos, _target);
          camera.position.copy(_pos);
          if (Math.abs(camera.fov - targetFov) > 0.05) {
            camera.fov = targetFov;
            camera.updateProjectionMatrix();
          }
          // Subtle calm mouse parallax offset (zero jarring wobble)
          if (!prefersReducedMotion) {
            camera.position.x += mouse.x * 0.085;
            camera.position.y += mouse.y * 0.045;
          }
          camera.lookAt(_target);

          // Light subtly reacts to the mouse cursor
          keyLight.position.x = 2.4 + mouse.x * 1.15;
          keyLight.position.y = 4.4 + mouse.y * 0.55;
          rimLight.position.x = -3.6 - mouse.x * 0.65;

          // Stop 4 (The Fire): molten glow heats inside steel (0.58 -> 0.72), cools (0.72 -> 0.86)
          const heatRaw = Math.sin(
            THREE.MathUtils.clamp((smoothScroll - 0.58) / 0.28, 0, 1) * Math.PI
          );
          const forgeHeat = Math.pow(heatRaw, 1.35);

          world.forgeUniforms.uHeat.value = forgeHeat;
          world.forgeUniforms.uTime.value = elapsed;
          world.dustEmberMat.uniforms.uTime.value = elapsed;
          world.dustEmberMat.uniforms.uHeat.value = forgeHeat;
          world.doorShaftMat.uniforms.uTime.value = elapsed;
          world.doorShaftMat.uniforms.uIntensity.value = THREE.MathUtils.lerp(0.115, 0.055, forgeHeat);

          // Molten orange point light breathes with forge heat
          forgeLight.intensity = forgeHeat * 14.5 * (0.94 + 0.06 * Math.sin(elapsed * 4.2));
          forgeLight.position.y = world.barbellGroup.position.y + 0.24;
          if (bloomPass) {
            bloomPass.strength = 0.22 + forgeHeat * 0.34;
          }
          onHeatRef.current?.(forgeHeat);

          // Stop 5 (The Lift): Bar flexes realistically under 180 kg tension (0.80 -> 0.90), then leaves floor (0.84 -> 1.0)
          const bendRaw = THREE.MathUtils.clamp((smoothScroll - 0.79) / 0.14, 0, 1);
          const liftRaw = THREE.MathUtils.clamp((smoothScroll - 0.84) / 0.16, 0, 1);
          const liftEased = liftRaw * liftRaw * (3 - 2 * liftRaw);
          // Slight settle once locked out at the top
          const bendCurve = bendRaw * (1.0 - liftEased * 0.35);
          world.applyBarBend(bendCurve);
          world.updateLift(liftEased);

          if (composer && !isSoftwareGl) composer.render();
          else renderer.render(scene, camera);
        }

        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      tick();
    })();

    return () => {
      cancelled = true;
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
      renderer.domElement.removeEventListener('webglcontextlost', handleLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
      if (world) world.dispose();
      if (pbrPack) pbrPack.dispose();
      if (composer) composer.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, [scrollProgressRef]);

  return (
    <div className="fixed inset-0 z-0 bg-[#0B0B0C] pointer-events-none">
      <div
        ref={mountRef}
        className="w-full h-full"
        aria-label="3D barbell and competition power rack inside Sruthika Reddy's Gym at 5 AM"
      />
      {contextLost && (
        <div className="absolute inset-0 bg-[#0B0B0C] flex items-center justify-center p-8 text-center">
          <p className="font-display text-2xl text-[#8A8F98]">
            WebGL paused. Reload to resume the 3D lift.
          </p>
        </div>
      )}
    </div>
  );
}
