import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import type { QualityTier, SceneId, TimeOfDay, WeatherMode } from '../types';
import { makeRng } from './terrain';

interface AtmosphereProps {
  sceneId: SceneId;
  tod: TimeOfDay;
  weather: WeatherMode;
  quality: QualityTier;
}

const PALETTES: Record<
  TimeOfDay,
  {
    skyTop: string;
    skyHor: string;
    skyBot: string;
    fog: string;
    fogDensity: number;
    sunColor: string;
    sunIntensity: number;
    sunPos: [number, number, number];
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    nightFactor: number;
    cloudTop: string;
    cloudShade: string;
    rayOpacity: number;
    rayColor: string;
  }
> = {
  day: {
    skyTop: '#5eb0f5',
    skyHor: '#fdeaf2',
    skyBot: '#f0dae6',
    fog: '#f2e6f0',
    fogDensity: 0.0072,
    sunColor: '#fff2d8',
    sunIntensity: 2.35,
    sunPos: [16, 17, 10],
    hemiSky: '#c7e4ff',
    hemiGround: '#82738c',
    hemiIntensity: 0.56,
    nightFactor: 0,
    cloudTop: '#ffffff',
    cloudShade: '#c2d5f2',
    rayOpacity: 0.095,
    rayColor: '#ffeec9',
  },
  dusk: {
    skyTop: '#5c50ad',
    skyHor: '#ffa5b6',
    skyBot: '#c98da6',
    fog: '#e6aabe',
    fogDensity: 0.0085,
    sunColor: '#ff9678',
    sunIntensity: 2.1,
    sunPos: [-18, 9.5, 9],
    hemiSky: '#dca6d9',
    hemiGround: '#6f536e',
    hemiIntensity: 0.48,
    nightFactor: 0.28,
    cloudTop: '#ffdec7',
    cloudShade: '#8869a8',
    rayOpacity: 0.135,
    rayColor: '#ffc08c',
  },
  night: {
    skyTop: '#0d1336',
    skyHor: '#2a245c',
    skyBot: '#141736',
    fog: '#201c4a',
    fogDensity: 0.0095,
    sunColor: '#8eaaff',
    sunIntensity: 0.72,
    sunPos: [-12, 16, -10],
    hemiSky: '#465ab0',
    hemiGround: '#1d183b',
    hemiIntensity: 0.45,
    nightFactor: 1,
    cloudTop: '#333f73',
    cloudShade: '#151b40',
    rayOpacity: 0.0,
    rayColor: '#a6c4ff',
  },
};

export function Atmosphere({ sceneId, tod, weather, quality }: AtmosphereProps) {
  const dirRef = useRef<THREE.DirectionalLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const fogRef = useRef<THREE.FogExp2>(null);
  const cloudsRef = useRef<THREE.Group>(null);
  const moteRef = useRef<THREE.InstancedMesh>(null);
  const raysGroupRef = useRef<THREE.Group>(null);

  const skyUniforms = useMemo(
    () => ({
      uTop: { value: new THREE.Color(PALETTES.day.skyTop) },
      uHor: { value: new THREE.Color(PALETTES.day.skyHor) },
      uBot: { value: new THREE.Color(PALETTES.day.skyBot) },
      uSunDir: { value: new THREE.Vector3(0.62, 0.65, 0.38).normalize() },
      uSunCol: { value: new THREE.Color(PALETTES.day.sunColor) },
      uNight: { value: 0 },
      uTime: { value: 0 },
    }),
    []
  );

  // 清爽无硬边的丁达尔体积光 Shader（高斯边缘柔和衰减，彻底消除白雾圆筒感）
  const godRayUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(PALETTES.day.rayColor) },
      uOpacity: { value: PALETTES.day.rayOpacity },
    }),
    []
  );

  const godRayMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: godRayUniforms,
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vNormalV;
          varying vec3 vViewDir;
          void main() {
            vUv = uv;
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vNormalV = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          uniform float uTime, uOpacity;
          uniform vec3 uColor;
          varying vec2 vUv;
          varying vec3 vNormalV;
          varying vec3 vViewDir;
          void main() {
            if (uOpacity <= 0.004) discard;
            float fadeY = smoothstep(0.0, 0.36, vUv.y) * smoothstep(1.0, 0.32, vUv.y);
            // 高阶幂次边缘柔和衰减，完全隐藏几何圆筒边界
            float edge = pow(abs(dot(vNormalV, vViewDir)), 2.8);
            float streak = 0.55 + 0.45 * sin(vUv.x * 26.0 + uTime * 0.55);
            float alpha = fadeY * edge * streak * uOpacity;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
      }),
    [godRayUniforms]
  );

  // 放在左右两侧樱花树冠缝隙中，不再挡在中间鸟居前面洗灰画面
  const raySpots: [number, number, number, number][] = [
    [-3.6, 4.5, -3.5, 1.4],
    [3.8, 4.7, -4.6, 1.5],
    [2.6, 4.4, 0.8, 1.3],
  ];

  // 落地暖金阳光斑（与体积光呼应）
  const dappleUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color('#fff0c2') },
      uOpacity: { value: 0.16 },
    }),
    []
  );

  const dappleMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: dappleUniforms,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            float d = length(vUv - 0.5) * 2.0;
            float a = smoothstep(1.0, 0.15, d) * uOpacity;
            if (a < 0.005) discard;
            gl_FragColor = vec4(uColor, a);
          }
        `,
      }),
    [dappleUniforms]
  );

  const cloudMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTop: { value: new THREE.Color(PALETTES.day.cloudTop) },
          uShade: { value: new THREE.Color(PALETTES.day.cloudShade) },
        },
        vertexShader: `
          varying vec3 vN;
          void main() {
            vN = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uTop, uShade;
          varying vec3 vN;
          void main() {
            float up = smoothstep(-0.25, 0.65, vN.y);
            vec3 c = mix(uShade, uTop, up);
            gl_FragColor = vec4(c, 1.0);
          }
        `,
      }),
    []
  );

  const cloudData = useMemo(() => {
    const rng = makeRng(501);
    return Array.from({ length: 10 }, (_, i) => ({
      angle: (i / 10) * Math.PI * 2 + rng() * 0.35,
      radius: 52 + rng() * 26,
      height: 16 + (rng() - 0.5) * 5,
      scale: 1.2 + rng() * 0.85,
      speed: 0.007 + rng() * 0.008,
    }));
  }, []);

  const hillsGeo = useMemo(() => {
    const rng = makeRng(502);
    const segs = 128;
    const geo = new THREE.PlaneGeometry(1, 1, segs, 6);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const baseC = new THREE.Color('#c8aed1');
    const topC = new THREE.Color('#f7e8f3');
    const botC = new THREE.Color('#7c709e');
    const tmp = new THREE.Color();
    const ph1 = rng() * 6.28;
    const ph2 = rng() * 6.28;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) + 0.5;
      const v = pos.getY(i) + 0.5;
      const ang = u * Math.PI * 2;
      const ridge = Math.sin(v * Math.PI);
      const n = 0.5 + 0.3 * Math.sin(ang * 7 + ph1) + 0.16 * Math.cos(ang * 13 + ph2);
      const h = (12 + 16 * Math.max(0, Math.min(1, n))) * Math.pow(ridge, 0.82) - 1.5;
      const rad = 72 + 34 * v;
      pos.setXYZ(i, Math.cos(ang) * rad, h, Math.sin(ang) * rad);
      tmp.copy(botC).lerp(baseC, 0.55).lerp(topC, Math.max(0, Math.min(1, (h + 1) / 26)));
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  const motes = useMemo(() => {
    const rng = makeRng(919);
    return Array.from({ length: 56 }, () => ({
      bx: (rng() - 0.5) * 18,
      by: 0.5 + rng() * 3.8,
      bz: (rng() - 0.5) * 18 - 2,
      rx: 0.5 + rng() * 1.3,
      rz: 0.5 + rng() * 1.3,
      sp: 0.35 + rng() * 0.65,
      ph: rng() * 6.28,
    }));
  }, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const rayQuat = useMemo(() => new THREE.Quaternion(), []);

  const targets = useMemo(
    () => ({
      skyTop: new THREE.Color(),
      skyHor: new THREE.Color(),
      skyBot: new THREE.Color(),
      fog: new THREE.Color(),
      sunCol: new THREE.Color(),
      sunPos: new THREE.Vector3(),
      hemiSky: new THREE.Color(),
      hemiGround: new THREE.Color(),
      cloudTop: new THREE.Color(),
      cloudShade: new THREE.Color(),
      rayColor: new THREE.Color(),
    }),
    []
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const k = 1 - Math.exp(-dt * 3.5);
    const p = PALETTES[tod];

    skyUniforms.uTime.value = t;
    skyUniforms.uTop.value.lerp(targets.skyTop.set(p.skyTop), k);
    skyUniforms.uHor.value.lerp(targets.skyHor.set(p.skyHor), k);
    skyUniforms.uBot.value.lerp(targets.skyBot.set(p.skyBot), k);
    skyUniforms.uSunCol.value.lerp(targets.sunCol.set(p.sunColor), k);
    skyUniforms.uNight.value += (p.nightFactor - skyUniforms.uNight.value) * k;

    targets.sunPos.set(...p.sunPos);
    const sunDir = targets.sunPos.clone().normalize();
    skyUniforms.uSunDir.value.lerp(sunDir, k);

    // 体积光严格对齐太阳入射方向，与地面阴影保持物理一致
    if (raysGroupRef.current) {
      rayQuat.setFromUnitVectors(upVec, skyUniforms.uSunDir.value);
      raysGroupRef.current.children.forEach((child) => {
        child.quaternion.copy(rayQuat);
      });
    }

    godRayUniforms.uTime.value = t;
    godRayUniforms.uColor.value.lerp(targets.rayColor.set(p.rayColor), k);
    const wantRay = weather === 'rain' || sceneId === 'room' ? 0 : p.rayOpacity;
    godRayUniforms.uOpacity.value += (wantRay - godRayUniforms.uOpacity.value) * k;

    dappleUniforms.uOpacity.value += ((weather === 'rain' || tod === 'night' || sceneId === 'room' || sceneId === 'beach' ? 0 : 0.14) - dappleUniforms.uOpacity.value) * k;

    if (dirRef.current) {
      dirRef.current.color.lerp(targets.sunCol, k);
      dirRef.current.intensity += (p.sunIntensity - dirRef.current.intensity) * k;
      dirRef.current.position.lerp(targets.sunPos, k);
    }
    if (hemiRef.current) {
      hemiRef.current.color.lerp(targets.hemiSky.set(p.hemiSky), k);
      hemiRef.current.groundColor.lerp(targets.hemiGround.set(p.hemiGround), k);
      hemiRef.current.intensity += (p.hemiIntensity - hemiRef.current.intensity) * k;
    }
    if (fogRef.current) {
      const wMul = weather === 'mist' ? 1.55 : weather === 'rain' ? 1.25 : 1.0;
      fogRef.current.color.lerp(targets.fog.set(p.fog), k);
      const sceneFogMul = sceneId === 'room' ? 0.18 : sceneId === 'beach' ? 0.65 : 1.0;
      fogRef.current.density += (p.fogDensity * wMul * sceneFogMul - fogRef.current.density) * k;
    }

    cloudMat.uniforms.uTop.value.lerp(targets.cloudTop.set(p.cloudTop), k);
    cloudMat.uniforms.uShade.value.lerp(targets.cloudShade.set(p.cloudShade), k);

    if (cloudsRef.current) {
      cloudsRef.current.children.forEach((child, idx) => {
        const c = cloudData[idx];
        c.angle += dt * c.speed;
        child.position.set(Math.cos(c.angle) * c.radius, c.height, Math.sin(c.angle) * c.radius);
        child.rotation.y = -c.angle + Math.PI / 2;
      });
    }

    if (moteRef.current) {
      const baseScale = tod === 'night' ? 0.036 : tod === 'dusk' ? 0.025 : 0.019;
      motes.forEach((f, i) => {
        const a = t * f.sp + f.ph;
        const pulse = 0.4 + 0.6 * Math.sin(t * 2.4 + f.ph * 2.0);
        dummy.position.set(
          f.bx + Math.cos(a) * f.rx,
          f.by + Math.sin(t * 1.1 + f.ph) * 0.42,
          f.bz + Math.sin(a) * f.rz
        );
        dummy.scale.setScalar(baseScale * pulse);
        dummy.updateMatrix();
        moteRef.current!.setMatrixAt(i, dummy.matrix);
      });
      moteRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const shadowSz = quality === 'cinema' ? 2048 : 1024;

  return (
    <>
      <fogExp2 ref={fogRef} attach="fog" args={[PALETTES.day.fog, PALETTES.day.fogDensity]} />
      <hemisphereLight ref={hemiRef} args={[PALETTES.day.hemiSky, PALETTES.day.hemiGround, PALETTES.day.hemiIntensity]} />
      <directionalLight
        ref={dirRef}
        castShadow
        position={PALETTES.day.sunPos}
        intensity={PALETTES.day.sunIntensity}
        shadow-mapSize={[shadowSz, shadowSz]}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-camera-near={1}
        shadow-camera-far={68}
        shadow-bias={-0.00035}
        shadow-normalBias={0.025}
      />

      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={0.85} color="#fff4e6" position={[10, 14, 10]} scale={[12, 12, 1]} target={[0, 0, 0]} />
        <Lightformer form="ring" intensity={0.48} color="#ffd4e6" position={[0, 18, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[28, 28, 1]} />
        <Lightformer form="rect" intensity={0.38} color="#8ec3f0" position={[-12, 8, -12]} scale={[16, 10, 1]} target={[0, 0, 0]} />
      </Environment>

      {/* 昼夜天体天空穹顶 */}
      <mesh>
        <sphereGeometry args={[210, 28, 18]} />
        <shaderMaterial
          side={THREE.BackSide}
          depthWrite={false}
          fog={false}
          uniforms={skyUniforms}
          vertexShader={`
            varying vec3 vDir;
            void main() {
              vDir = normalize(position);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform vec3 uTop, uHor, uBot, uSunDir, uSunCol;
            uniform float uNight, uTime;
            varying vec3 vDir;
            float h21(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
            void main() {
              vec3 d = normalize(vDir);
              float h = d.y;
              vec3 col = h >= 0.0
                ? mix(uHor, uTop, pow(clamp(h, 0.0, 1.0), 0.52))
                : mix(uHor, uBot, clamp(-h * 3.0, 0.0, 1.0));
              float sDot = max(dot(d, normalize(uSunDir)), 0.0);
              float halo = pow(sDot, 10.0) * 0.25 + pow(sDot, 160.0) * 0.9;
              float disc = smoothstep(0.997, 0.9988, sDot);
              col += uSunCol * (halo + disc) * (1.0 - uNight * 0.9);
              if (uNight > 0.05 && h > 0.02) {
                vec3 mDir = normalize(vec3(-0.42, 0.52, -0.74));
                float mDot = dot(d, mDir);
                float mGlow = pow(max(mDot, 0.0), 36.0) * 0.28;
                float mDisc = smoothstep(0.9978, 0.9986, mDot);
                float mCut = smoothstep(0.9981, 0.9988, dot(d, normalize(mDir + vec3(0.03, 0.016, 0.0))));
                col += vec3(1.0, 0.96, 0.84) * (mDisc * (1.0 - mCut) * 1.15 + mGlow) * uNight;

                vec2 uv = vec2(atan(d.z, d.x) * 30.0, asin(clamp(h, 0.0, 1.0)) * 46.0);
                vec2 id = floor(uv), gv = fract(uv) - 0.5;
                float rnd = h21(id);
                if (rnd > 0.93) {
                  float tw = 0.55 + 0.45 * sin(uTime * (2.0 + rnd * 3.0) + rnd * 40.0);
                  float st = smoothstep(0.22, 0.02, length(gv)) * tw * smoothstep(0.04, 0.26, h);
                  col += vec3(0.95, 0.97, 1.0) * st * uNight;
                }
              }
              gl_FragColor = vec4(col, 1.0);
            }
          `}
        />
      </mesh>

      {/* 远山连绵淡紫樱色山脊（海滩与小屋室内自动隐藏） */}
      {sceneId !== 'beach' && sceneId !== 'room' && (
        <mesh geometry={hillsGeo}>
          <meshStandardMaterial vertexColors roughness={0.95} metalness={0} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* 动漫蓬松积云 */}
      <group ref={cloudsRef}>
        {cloudData.map((c, idx) => (
          <group key={idx} scale={c.scale}>
            {[
              [-1.8, 0, 0, 1.2],
              [-0.7, 0.35, 0.12, 1.6],
              [0.35, 0.65, -0.1, 1.85],
              [1.4, 0.25, 0.1, 1.4],
              [2.2, 0, 0, 1.0],
            ].map(([lx, ly, lz, lr], j) => (
              <mesh key={j} position={[lx, ly, lz]} scale={[lr, lr * 0.72, lr * 0.82]} material={cloudMat}>
                <sphereGeometry args={[1, 12, 9]} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* 与太阳方向严格对齐的清爽丁达尔体积光 */}
      <group ref={raysGroupRef}>
        {raySpots.map(([rx, ry, rz, rad], idx) => (
          <mesh key={idx} position={[rx, ry, rz]} material={godRayMat}>
            <cylinderGeometry args={[rad * 0.45, rad * 1.45, 11.5, 16, 1, true]} />
          </mesh>
        ))}
      </group>

      {/* 与体积光呼应的地面暖金阳光斑 */}
      {[
        [-1.8, 0.25, -4.8, 3.2],
        [0.4, 0.55, -7.8, 3.6],
        [1.4, 0.16, 2.2, 2.8],
      ].map(([dx, dy, dz, sz], idx) => (
        <mesh key={idx} position={[dx, dy, dz]} rotation={[-Math.PI / 2, 0, 0]} material={dappleMat} renderOrder={1}>
          <planeGeometry args={[sz, sz]} />
        </mesh>
      ))}

      {/* 日间金色光尘 / 夜晚溪畔萤火虫 */}
      <instancedMesh ref={moteRef} args={[undefined, undefined, motes.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshBasicMaterial color={tod === 'night' ? '#ffe57f' : '#fff4d6'} transparent opacity={tod === 'night' ? 0.95 : 0.68} toneMapped={false} />
      </instancedMesh>
    </>
  );
}
