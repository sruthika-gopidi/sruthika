import * as THREE from 'three';

/**
 * Custom GLSL shaders for Sruthika Reddy's Gym:
 * 1. Forge Heat injection via onBeforeCompile (internal molten steel glow + veins)
 *    preserving full PBR lighting, shadows, and reflections.
 * 2. 5 AM Door Light Shaft volumetric cone shader.
 * 3. Dual-mode atmospheric Dust / Forge Ember particles shader.
 * 4. Chalk release puff shader for Stop 5 (The Lift).
 */

export interface ForgeUniforms {
  uHeat: { value: number };
  uTime: { value: number };
  uForgeOrigin: { value: THREE.Vector3 };
}

export function createForgeUniforms(): ForgeUniforms {
  return {
    uHeat: { value: 0 },
    uTime: { value: 0 },
    uForgeOrigin: { value: new THREE.Vector3(0, 0.275, 0) },
  };
}

/**
 * Injects internal molten blackbody forge glow into any MeshStandardMaterial / MeshPhysicalMaterial.
 * Steel glows from inside cracks/seams & hot edges (#FF5A1F -> #FF9E3D -> incandescent core)
 * then cools cleanly back to cold forged steel as uHeat returns to 0.
 */
export function attachForgeShader(
  material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  sharedUniforms: ForgeUniforms,
  intensityMultiplier = 1.0
): void {
  material.customProgramCacheKey = () => `sruthika_forge_${intensityMultiplier.toFixed(2)}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHeat = sharedUniforms.uHeat;
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uForgeOrigin = sharedUniforms.uForgeOrigin;
    shader.uniforms.uForgeScale = { value: intensityMultiplier };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying vec3 vForgeWorldPos;
        varying vec3 vForgeWorldNorm;
        `
      )
      .replace(
        '#include <worldpos_vertex>',
        /* glsl */ `
        #include <worldpos_vertex>
        vec4 forgeWp = modelMatrix * vec4(transformed, 1.0);
        vForgeWorldPos = forgeWp.xyz;
        vForgeWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        uniform float uHeat;
        uniform float uTime;
        uniform vec3 uForgeOrigin;
        uniform float uForgeScale;
        varying vec3 vForgeWorldPos;
        varying vec3 vForgeWorldNorm;

        float forgeHash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float forgeNoise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(forgeHash(i + vec3(0,0,0)), forgeHash(i + vec3(1,0,0)), f.x),
                mix(forgeHash(i + vec3(0,1,0)), forgeHash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(forgeHash(i + vec3(0,0,1)), forgeHash(i + vec3(1,0,1)), f.x),
                mix(forgeHash(i + vec3(0,1,1)), forgeHash(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }

        float forgeFbm(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 3; i++) {
            v += a * forgeNoise(p);
            p *= 2.08;
            a *= 0.5;
          }
          return v;
        }
        `
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        #include <emissivemap_fragment>
        if (uHeat > 0.004) {
          float distFromCore = length((vForgeWorldPos - uForgeOrigin) * vec3(0.75, 1.15, 0.9));
          float spatialFalloff = 1.0 - smoothstep(0.45, 2.35, distFromCore);

          vec3 p = vForgeWorldPos * 4.2 + vec3(0.0, -uTime * 0.24, uTime * 0.12);
          float n1 = forgeFbm(p);
          float n2 = forgeFbm(p * 2.1 - vec3(uTime * 0.15, 0.0, 0.0));
          // Sharp glowing internal fissures where molten iron breaks through oxide scale
          float fissure = smoothstep(0.36, 0.72, 1.0 - abs(n1 - n2) * 2.8);

          vec3 viewDirF = normalize(cameraPosition - vForgeWorldPos);
          float rimF = pow(1.0 - abs(dot(viewDirF, normalize(vForgeWorldNorm))), 2.2);

          // Blackbody thermal gradient: deep crimson -> molten orange #FF5A1F -> bright amber core
          float temp = clamp((uHeat * 1.15) * (0.45 + 0.55 * n1) * spatialFalloff + fissure * uHeat * 0.65, 0.0, 1.0);
          vec3 coolEmber = vec3(0.42, 0.04, 0.005);
          vec3 moltenOrange = vec3(1.0, 0.353, 0.122); // #FF5A1F
          vec3 whiteHot = vec3(1.0, 0.76, 0.36);

          vec3 glowColor = mix(coolEmber, moltenOrange, smoothstep(0.12, 0.62, temp));
          glowColor = mix(glowColor, whiteHot, smoothstep(0.66, 0.98, temp));

          float breath = 0.90 + 0.10 * sin(uTime * 2.8 + vForgeWorldPos.x * 2.2);
          float energy = (fissure * 1.45 + rimF * 0.65 + 0.28) * uHeat * spatialFalloff * breath * uForgeScale;
          totalEmissiveRadiance += glowColor * energy * 1.85;
        }
        `
      );
  };
  material.needsUpdate = true;
}

/**
 * 5 AM warm diagonal doorway light shaft piercing the dark gym.
 */
export function createDoorLightShaftMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#FF9B63') },
      uIntensity: { value: 0.11 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;

      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;

      void main() {
        vec3 vd = normalize(vViewPos);
        float softEdge = pow(abs(dot(vd, normalize(vNormal))), 2.1);
        float fadeLen = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
        float drift = 0.92 + 0.08 * sin(uTime * 0.45 + vUv.y * 5.0 + vUv.x * 3.0);
        float alpha = softEdge * fadeLen * uIntensity * drift;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Dual-mode particle field:
 * - Quiet 5 AM sunlit dust floating in the doorway beam (Stop 1–3)
 * - Rising glowing molten orange sparks & embers during The Fire (Stop 4–5)
 */
export function createDustEmberMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uHeat: { value: 0 },
      uPixelRatio: { value: 1 },
      uDustColor: { value: new THREE.Color('#D8CFC2') },
      uEmberColor: { value: new THREE.Color('#FF5A1F') },
      uHotColor: { value: new THREE.Color('#FFB347') },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uHeat;
      uniform float uPixelRatio;

      attribute float aScale;
      attribute float aPhase;
      attribute float aSpeed;

      varying float vAlpha;
      varying float vEmber;

      void main() {
        vec3 pos = position;

        // Calm horizontal swirl normally; energetic vertical rise when the forge heats up
        float riseSpeed = mix(0.055, 0.85, uHeat);
        float ySpan = 4.6;
        pos.y = mod(pos.y + uTime * riseSpeed * aSpeed + aPhase, ySpan) - 0.15;
        pos.x += sin(uTime * (0.28 + uHeat * 0.55) * aSpeed + aPhase) * mix(0.18, 0.36, uHeat);
        pos.z += cos(uTime * 0.24 * aSpeed - aPhase) * 0.18;

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        float baseSize = mix(11.0, 22.0, uHeat) * aScale * uPixelRatio;
        gl_PointSize = clamp(baseSize / max(-mv.z, 0.85), 1.0, 22.0);

        float distFade = 1.0 - smoothstep(4.5, 13.0, -mv.z);
        float yFade = smoothstep(-0.1, 0.55, pos.y) * (1.0 - smoothstep(3.2, 4.4, pos.y));
        float twinkle = 0.55 + 0.45 * sin(uTime * (1.2 + uHeat * 3.8) + aPhase * 5.0);

        vEmber = clamp(uHeat * (0.55 + 0.45 * fract(aPhase)), 0.0, 1.0);
        vAlpha = distFade * yFade * twinkle * mix(0.32, 0.88, uHeat);

        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uDustColor;
      uniform vec3 uEmberColor;
      uniform vec3 uHotColor;

      varying float vAlpha;
      varying float vEmber;

      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float r = length(c);
        if (r > 0.5) discard;

        float soft = pow(1.0 - r * 2.0, mix(2.4, 1.6, vEmber));
        vec3 col = mix(uDustColor, uEmberColor, vEmber);
        col = mix(col, uHotColor, smoothstep(0.58, 0.95, vEmber) * (1.0 - r * 1.6));
        gl_FragColor = vec4(col, soft * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Soft chalk burst haze when the loaded bar breaks free from the platform (Stop 5).
 */
export function createChalkHazeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uColor: { value: new THREE.Color('#F2F0EB') },
    },
    vertexShader: /* glsl */ `
      uniform float uProgress;
      attribute float aSeed;
      varying float vAlpha;

      void main() {
        vec3 pos = position;
        pos.x += sign(pos.x) * uProgress * (0.35 + aSeed * 0.45);
        pos.y += uProgress * (0.38 + aSeed * 0.4);
        pos.z += (aSeed - 0.5) * uProgress * 0.45;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = clamp((38.0 + uProgress * 55.0) * (0.6 + aSeed * 0.6) / max(-mv.z, 1.0), 2.0, 90.0);
        vAlpha = sin(clamp(uProgress, 0.0, 1.0) * 3.14159) * 0.14;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;

      void main() {
        float r = length(gl_PointCoord - vec2(0.5));
        if (r > 0.5) discard;
        float puff = pow(1.0 - r * 2.0, 2.2);
        gl_FragColor = vec4(uColor, puff * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}
