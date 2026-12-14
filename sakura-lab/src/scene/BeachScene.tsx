import { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';
import type { QualityTier, TimeOfDay } from '../types';
import type { SceneTextureBundle } from './textures';
import { makeRng } from './terrain';

export function beachShoreZ(x: number): number {
  return Math.sin(x * 0.11) * 1.65 - 1.1;
}

export function getBeachGroundH(x: number, z: number): number {
  const dz = z - beachShoreZ(x);
  if (dz >= 0) {
    const dune = Math.min(2.6, Math.pow(dz, 1.12) * 0.085);
    const side = Math.min(1.6, Math.pow(Math.max(0, Math.abs(x) - 10), 1.18) * 0.075);
    return dune + side + 0.08 * Math.sin(x * 0.18 + z * 0.15);
  }
  const depth = Math.min(2.1, Math.pow(-dz, 1.05) * 0.14);
  return -depth + 0.04 * Math.sin(x * 0.25);
}

export function getBeachWalkH(x: number, z: number): number {
  // 允许康康走上海边木栈道
  if (x > -2.3 && x < -0.1 && z <= 1.2 && z >= -8.0) {
    return 0.56;
  }
  return Math.max(0.02, getBeachGroundH(x, z));
}

export function isBeachWalkable(x: number, z: number): boolean {
  if (Math.hypot(x, z) > 15.5) return false;
  if (x > -2.15 && x < -0.25 && z <= 1.2 && z >= -7.8) return true;
  return z > beachShoreZ(x) + 0.45;
}

function buildBeachTerrainGeo(size: number, segs: number) {
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);

  const cDeep = new THREE.Color('#196d8a');
  const cMidSea = new THREE.Color('#4ebdc4');
  const cWetSand = new THREE.Color('#c8a774');
  const cDrySand = new THREE.Color('#f4dfb6');
  const cDuneSand = new THREE.Color('#e8ce9c');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getBeachGroundH(x, z);
    pos.setY(i, y);

    const dz = z - beachShoreZ(x);
    if (dz < -4.5) {
      tmp.copy(cDeep);
    } else if (dz < -0.35) {
      const t = THREE.MathUtils.clamp((dz + 4.5) / 4.15, 0, 1);
      tmp.copy(cDeep).lerp(cMidSea, t);
    } else if (dz < 1.35) {
      const t = THREE.MathUtils.clamp((dz + 0.35) / 1.7, 0, 1);
      tmp.copy(cMidSea).lerp(cWetSand, Math.min(1, t * 1.45)).lerp(cDrySand, Math.max(0, t - 0.55) / 0.45);
    } else {
      const n = 0.5 + 0.5 * Math.sin(x * 0.25 + z * 0.2);
      tmp.copy(cDrySand).lerp(cDuneSand, n * 0.45);
    }
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

/** 512px 细腻沙滩波纹法线与漫反射微纹理 */
function buildSandTexture(): THREE.CanvasTexture {
  const size = 256;
  const rng = makeRng(3311);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f2e4c9';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 3) {
    const w = Math.sin((y / size) * Math.PI * 10) * 10;
    ctx.fillStyle = w > 0 ? 'rgba(255,250,238,0.16)' : 'rgba(186,154,104,0.14)';
    ctx.fillRect(0, y, size, 2);
  }
  for (let i = 0; i < 4200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,252,240,0.35)' : 'rgba(176,142,96,0.28)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(20, 20);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** 构造密闭 40 棱热带条纹沙滩遮阳伞几何体（零破面） */
function buildWatertightBeachUmbrellaGeo() {
  const radSegs = 40;
  const ringSegs = 8;
  const rTop = 0.04;
  const rBot = 1.48;
  const height = 0.44;
  const P: number[] = [];
  const U: number[] = [];
  const I: number[] = [];

  for (let r = 0; r <= ringSegs; r++) {
    const v = r / ringSegs;
    const rad = rTop + (rBot - rTop) * v;
    const py = height * (1 - Math.pow(v, 1.42));
    for (let s = 0; s <= radSegs; s++) {
      const u = s / radSegs;
      const ang = u * Math.PI * 2;
      P.push(Math.cos(ang) * rad, py, Math.sin(ang) * rad);
      U.push(u, v);
    }
  }
  const stride = radSegs + 1;
  for (let r = 0; r < ringSegs; r++) {
    for (let s = 0; s < radSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      I.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

function buildStripeUmbrellaTex(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#eb6c5b' : '#fff8ec';
    ctx.fillRect((i / stripes) * size, 0, size / stripes + 1, size);
  }
  ctx.fillStyle = '#d95443';
  ctx.fillRect(0, size - 14, size, 14);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** 100% 真 3D 精雕弯曲带环纹椰子树干 + 10 枝羽状分片 3D 椰叶（每枝 28 片 V 形折痕独立小叶，片片分明！） */
function buildPalmTreeParts(leanX: number, leanZ: number) {
  // 1. 弯曲带环纹树干
  const trunkPts = [
    new THREE.Vector3(0, -0.2, 0),
    new THREE.Vector3(leanX * 0.35, 1.5, leanZ * 0.35),
    new THREE.Vector3(leanX * 0.85, 3.3, leanZ * 0.85),
    new THREE.Vector3(leanX * 1.15, 5.1, leanZ * 1.15),
  ];
  const curve = new THREE.CatmullRomCurve3(trunkPts);
  const segs = 28;
  const radSegs = 12;
  const frames = curve.computeFrenetFrames(segs, false);
  const tP: number[] = [];
  const tN: number[] = [];
  const tU: number[] = [];
  const tI: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const pt = curve.getPoint(u);
    const ringBump = 1 + 0.08 * Math.sin(u * Math.PI * 22);
    const r = (0.28 - u * 0.14) * ringBump;
    const nrm = frames.normals[i];
    const bin = frames.binormals[i];
    for (let j = 0; j < radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const nx = nrm.x * c + bin.x * s;
      const ny = nrm.y * c + bin.y * s;
      const nz = nrm.z * c + bin.z * s;
      tP.push(pt.x + nx * r, pt.y + ny * r, pt.z + nz * r);
      tN.push(nx, ny, nz);
      tU.push(j / radSegs, u * 6);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * radSegs + j;
      const b = i * radSegs + ((j + 1) % radSegs);
      const c = a + radSegs;
      const d = b + radSegs;
      tI.push(a, b, c, b, d, c);
    }
  }
  const trunkGeo = new THREE.BufferGeometry();
  trunkGeo.setAttribute('position', new THREE.Float32BufferAttribute(tP, 3));
  trunkGeo.setAttribute('normal', new THREE.Float32BufferAttribute(tN, 3));
  trunkGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tU, 2));
  trunkGeo.setIndex(tI);

  // 2. 100% 真 3D 羽状椰叶（10 枝大拱叶 × 28 片独立尖细 V 折小叶 = 280 片精雕 3D 椰叶！）
  const top = curve.getPoint(1.0);
  const fP: number[] = [];
  const fN: number[] = [];
  const fC: number[] = [];
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const nTmp = new THREE.Vector3();

  const cStem = new THREE.Color('#4a7a30');
  const cMid = new THREE.Color('#5ea33c');
  const cTip = new THREE.Color('#a4d457');

  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, ca: THREE.Color, cb: THREE.Color, cc: THREE.Color) => {
    e1.subVectors(b, a);
    e2.subVectors(c, a);
    nTmp.crossVectors(e1, e2).normalize();
    fP.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    fN.push(nTmp.x, nTmp.y, nTmp.z, nTmp.x, nTmp.y, nTmp.z, nTmp.x, nTmp.y, nTmp.z);
    fC.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  };

  for (let f = 0; f < 10; f++) {
    const tier = f < 5 ? 0 : 1;
    const ang = (f / 5) * Math.PI * 2 + tier * 0.58;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const sx = -dz;
    const sz = dx;
    const frondLen = tier === 0 ? 2.55 : 2.05;
    const lift = tier === 0 ? 0.55 : 1.05;

    const spinePt = (u: number) =>
      new THREE.Vector3(
        top.x + dx * u * frondLen,
        top.y + Math.sin(u * Math.PI * 0.78) * lift - u * u * (tier === 0 ? 1.15 : 0.65),
        top.z + dz * u * frondLen
      );

    // 14 对（28 片）独立 3D 羽状小叶
    for (let k = 1; k <= 14; k++) {
      const u = k / 15;
      const base = spinePt(u);
      const next = spinePt(Math.min(1, u + 0.065));
      const leafLen = (0.48 + Math.sin(u * Math.PI) * 0.42) * (tier === 0 ? 1 : 0.85);
      const leafW = 0.065;

      for (const side of [-1, 1]) {
        const tip = new THREE.Vector3(
          base.x + sx * side * leafLen + dx * 0.24,
          base.y - 0.14 - u * 0.22,
          base.z + sz * side * leafLen + dz * 0.24
        );
        const mid = base.clone().lerp(tip, 0.5).add(new THREE.Vector3(0, 0.06, 0));
        const b2 = base.clone().lerp(next, 0.72);
        pushTri(base, mid, b2, cStem, cMid, cStem);
        pushTri(mid, tip, b2, cMid, cTip, cMid);
      }
    }
  }

  const frondsGeo = new THREE.BufferGeometry();
  frondsGeo.setAttribute('position', new THREE.Float32BufferAttribute(fP, 3));
  frondsGeo.setAttribute('normal', new THREE.Float32BufferAttribute(fN, 3));
  frondsGeo.setAttribute('color', new THREE.Float32BufferAttribute(fC, 3));
  return { trunkGeo, frondsGeo, top };
}

/** 3D 五角海星几何体 */
function buildStarfishGeo() {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.18 : 0.072;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) sh.moveTo(x, y);
    else sh.lineTo(x, y);
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
  g.rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

interface BeachSceneProps {
  tod: TimeOfDay;
  quality: QualityTier;
  textures: SceneTextureBundle;
  onGroundClick: (pt: THREE.Vector3) => void;
  onInteract: (pos: [number, number, number], msg: string, colors?: number[]) => void;
}

export function BeachScene({ tod, quality, textures, onGroundClick, onInteract }: BeachSceneProps) {
  const terrainGeo = useMemo(() => buildBeachTerrainGeo(140, 110), []);
  const sandTex = useMemo(() => buildSandTexture(), []);
  const umbrellaGeo = useMemo(() => buildWatertightBeachUmbrellaGeo(), []);
  const umbrellaTex = useMemo(() => buildStripeUmbrellaTex(), []);
  const starfishGeo = useMemo(() => buildStarfishGeo(), []);

  const palmA = useMemo(() => buildPalmTreeParts(1.15, -0.75), []);
  const palmB = useMemo(() => buildPalmTreeParts(-1.05, -0.85), []);

  const oceanUniforms = useMemo(() => ({ uTime: { value: 0 }, uNight: { value: 0 } }), []);
  const windUniforms = useMemo(() => ({ uTime: { value: 0 } }), []);

  const frondMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.68,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    m.customProgramCacheKey = () => 'beach-palm-fronds-v13';
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = windUniforms.uTime;
      sh.vertexShader =
        `uniform float uTime;
` +
        sh.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float _h = clamp((position.y - 3.5) / 2.2, 0.0, 1.0);
           transformed.x += sin(uTime * 1.65 + position.z * 0.7) * 0.14 * _h;
           transformed.y += cos(uTime * 1.3 + position.x * 0.8) * 0.06 * _h;`
        );
    };
    return m;
  }, [windUniforms]);

  useEffect(() => {
    return () => {
      terrainGeo.dispose();
      sandTex.dispose();
      umbrellaGeo.dispose();
      umbrellaTex.dispose();
      starfishGeo.dispose();
      palmA.trunkGeo.dispose();
      palmA.frondsGeo.dispose();
      palmB.trunkGeo.dispose();
      palmB.frondsGeo.dispose();
      frondMat.dispose();
    };
  }, [terrainGeo, sandTex, umbrellaGeo, umbrellaTex, starfishGeo, palmA, palmB, frondMat]);

  const palms: { x: number; z: number; rotY: number; sc: number; alt: boolean }[] = useMemo(
    () => [
      { x: -6.2, z: 3.2, rotY: 0.4, sc: 1.08, alt: false },
      { x: -8.6, z: 6.4, rotY: 1.2, sc: 0.96, alt: true },
      { x: 6.4, z: 2.8, rotY: -0.6, sc: 1.12, alt: true },
      { x: 9.2, z: 5.5, rotY: 2.1, sc: 1.0, alt: false },
      { x: -4.2, z: 8.6, rotY: -1.1, sc: 1.05, alt: false },
      { x: 4.8, z: 8.2, rotY: 0.9, sc: 0.95, alt: true },
      { x: -12.5, z: 2.5, rotY: 0.2, sc: 1.15, alt: true },
      { x: 12.8, z: 2.1, rotY: -1.5, sc: 1.1, alt: false },
    ],
    []
  );

  // 6 只盘旋的海鸥
  const gullsRef = useRef<THREE.Group>(null);
  const gullMeta = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => ({
        r: 7.5 + i * 2.1,
        h: 5.8 + (i % 3) * 1.15,
        speed: 0.22 + (i % 3) * 0.06,
        phase: i * 1.1,
      })),
    []
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    oceanUniforms.uTime.value = t;
    windUniforms.uTime.value = t;
    const nightTarget = tod === 'night' ? 1 : tod === 'dusk' ? 0.32 : 0;
    oceanUniforms.uNight.value += (nightTarget - oceanUniforms.uNight.value) * Math.min(1, dt * 3.5);

    textures.waterNormalTex.offset.x = (t * 0.025) % 1;
    textures.waterNormalTex.offset.y = (t * 0.032) % 1;

    if (gullsRef.current) {
      gullsRef.current.children.forEach((g, i) => {
        const m = gullMeta[i];
        const a = t * m.speed + m.phase;
        g.position.set(Math.cos(a) * m.r, m.h + Math.sin(t * 2 + m.phase) * 0.28, -5.5 + Math.sin(a) * m.r * 0.72);
        g.rotation.y = -a;
        const wL = g.getObjectByName('wL');
        const wR = g.getObjectByName('wR');
        const flap = Math.sin(t * 5.8 + m.phase) * 0.35;
        if (wL) wL.rotation.z = flap;
        if (wR) wR.rotation.z = -flap;
      });
    }
  });

  const handleGround = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    onGroundClick(e.point.clone());
  };

  const lit = tod === 'night' ? 1 : tod === 'dusk' ? 0.55 : 0.05;
  const waterCol = tod === 'night' ? '#13284d' : tod === 'dusk' ? '#5084a8' : '#3fc4d6';

  return (
    <group>
      {/* 金色沙滩与浅海海床地形 */}
      <mesh geometry={terrainGeo} receiveShadow onClick={handleGround}>
        <meshStandardMaterial vertexColors map={sandTex} roughness={0.93} metalness={0} />
      </mesh>

      {/* 1024px 镜面倒影热带海面 + 有机流动阳光焦散与柔和拍岸白浪 */}
      {quality === 'cinema' ? (
        <mesh position={[0, -0.02, -32]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
          <planeGeometry args={[150, 74]} />
          <MeshReflectorMaterial
            blur={[140, 50]}
            resolution={1024}
            mixBlur={0.8}
            mixStrength={2.1}
            roughness={0.14}
            depthScale={0.22}
            color={waterCol}
            metalness={0.1}
            mirror={0.82}
            normalMap={textures.waterNormalTex}
            normalScale={new THREE.Vector2(0.09, 0.09)}
            transparent
            opacity={0.74}
          />
        </mesh>
      ) : null}

      <mesh position={[0, -0.005, -24]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
        <planeGeometry args={[140, 58, 48, 24]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          uniforms={oceanUniforms}
          vertexShader={`
            varying vec3 vW;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vW = wp.xyz;
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `}
          fragmentShader={`
            uniform float uTime, uNight;
            varying vec3 vW;

            float hash21(vec2 p) {
              p = fract(p * vec2(123.34, 456.21));
              p += dot(p, p + 45.32);
              return fract(p.x * p.y);
            }
            float vnoise(vec2 p) {
              vec2 i = floor(p), f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
                f.y
              );
            }
            void main() {
              float shore = sin(vW.x * 0.11) * 1.65 - 1.1;
              float distToShore = shore - vW.z;
              if (distToShore < -0.5) discard;

              // 拍岸呼吸浪花（柔顺有机，零硬边）
              float lap = sin(uTime * 1.35 + vW.x * 0.25) * 0.32;
              float n = vnoise(vW.xz * 0.55 + vec2(uTime * 0.22, uTime * 0.35));
              float surfLine = smoothstep(0.65, 0.0, abs(distToShore - (0.35 + lap + (n - 0.5) * 0.45)));
              float surfLine2 = smoothstep(0.55, 0.0, abs(distToShore - (1.85 - lap * 0.7 + (n - 0.5) * 0.5))) * 0.48;

              // 有机水底焦散光网
              vec2 p = vW.xz * 0.42;
              float c1 = vnoise(p * 2.1 + vec2(uTime * 0.3, -uTime * 0.2));
              float c2 = vnoise(p * 2.9 - vec2(uTime * 0.25, uTime * 0.35));
              float caustic = pow(clamp(1.0 - abs(c1 - c2) * 2.5, 0.0, 1.0), 4.0) * smoothstep(14.0, 1.2, distToShore);

              vec3 foamCol = mix(vec3(0.98, 0.99, 1.0), vec3(0.65, 0.78, 0.96), uNight);
              vec3 causCol = mix(vec3(0.84, 0.99, 1.0), vec3(0.45, 0.68, 0.95), uNight);

              float foamA = clamp((surfLine + surfLine2) * (0.42 + 0.38 * n), 0.0, 0.68);
              float causA = caustic * 0.28 * (1.0 - uNight * 0.65);
              float alpha = clamp(foamA + causA, 0.0, 0.72) * smoothstep(-0.35, 0.2, distToShore);
              if (alpha < 0.01) discard;

              vec3 col = mix(causCol, foamCol, clamp(foamA / max(alpha, 0.001), 0.0, 1.0));
              gl_FragColor = vec4(col, alpha);
            }
          `}
        />
      </mesh>

      {/* 100% 真 3D 精雕弯曲椰子树林（280 片独立 3D 羽状小叶 + 椰果） */}
      {palms.map((p, idx) => {
        const part = p.alt ? palmB : palmA;
        const py = getBeachGroundH(p.x, p.z);
        return (
          <group
            key={idx}
            position={[p.x, py, p.z]}
            rotation={[0, p.rotY, 0]}
            scale={p.sc}
            onClick={(e) => {
              if (e.delta > 6) return;
              e.stopPropagation();
              onInteract([e.point.x, e.point.y, e.point.z], '海风吹过椰林，沙沙作响 🌴', [0xfff4c2, 0x8be6e0, 0xffb3a7]);
            }}
          >
            <mesh geometry={part.trunkGeo} castShadow receiveShadow>
              <meshStandardMaterial
                map={textures.barkPBR.map}
                normalMap={textures.barkPBR.normalMap}
                roughness={0.92}
                color="#b89878"
              />
            </mesh>
            <mesh geometry={part.frondsGeo} material={frondMat} castShadow receiveShadow />
            {/* 4 颗饱满 3D 椰果 */}
            {[
              [0.16, -0.18, 0.14],
              [-0.16, -0.2, 0.12],
              [0.05, -0.24, -0.18],
              [-0.12, -0.15, -0.12],
            ].map(([cx, cy, cz], k) => (
              <mesh key={k} position={[part.top.x + cx, part.top.y + cy, part.top.z + cz]} castShadow>
                <sphereGeometry args={[0.14, 12, 10]} />
                <meshStandardMaterial color={k % 2 === 0 ? '#5c7c32' : '#7a5234'} roughness={0.78} />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* 延伸入海的复古木栈道（康康可直接走上去看海） */}
      <group
        position={[-1.2, 0, 0]}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          onGroundClick(e.point.clone());
        }}
      >
        {Array.from({ length: 28 }, (_, i) => {
          const pz = 1.0 - i * 0.33;
          return (
            <mesh key={i} position={[0, 0.5, pz]} castShadow receiveShadow>
              <boxGeometry args={[2.15, 0.08, 0.28]} />
              <meshStandardMaterial
                map={textures.woodPBR.map}
                normalMap={textures.woodPBR.normalMap}
                roughness={0.86}
                color="#c9a882"
              />
            </mesh>
          );
        })}
        {[-0.98, 0.98].map((sx) =>
          [0.8, -1.8, -4.4, -7.2].map((pz, k) => (
            <group key={`${sx}-${k}`} position={[sx, 0.22, pz]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.09, 0.105, 1.9, 10]} />
                <meshStandardMaterial color="#6e533c" roughness={0.9} />
              </mesh>
              {k === 3 && (
                <group position={[0, 1.05, 0]}>
                  <mesh>
                    <boxGeometry args={[0.2, 0.26, 0.2]} />
                    <meshStandardMaterial color="#3c3530" roughness={0.5} metalness={0.4} />
                  </mesh>
                  <mesh>
                    <sphereGeometry args={[0.085, 10, 8]} />
                    <meshStandardMaterial
                      color="#fff6d6"
                      emissive="#ffbd59"
                      emissiveIntensity={0.6 + lit * 2.5}
                      toneMapped={false}
                    />
                  </mesh>
                  {lit > 0.1 && (
                    <pointLight color="#ffc970" intensity={lit * 4.5} distance={12} decay={1.6} />
                  )}
                </group>
              )}
            </group>
          ))
        )}
      </group>

      {/* 海滩度假区：密闭条纹遮阳伞 + 双木躺椅 + 椰汁小茶几 + 彩绘冲浪板 */}
      <group
        position={[3.6, getBeachGroundH(3.6, 2.8), 2.8]}
        rotation={[0, -0.35, 0]}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          onInteract([3.6, 1.4, 2.8], '晒着暖暖的日光浴，来一杯冰镇椰青吧 🥥🏖️', [0xffb3a7, 0xfff3c4, 0x7be0e6]);
        }}
      >
        <mesh position={[0, 1.18, 0]} rotation={[0.08, 0, -0.06]} castShadow>
          <cylinderGeometry args={[0.032, 0.036, 2.38, 12]} />
          <meshStandardMaterial color="#a67c52" roughness={0.75} />
        </mesh>
        <mesh geometry={umbrellaGeo} position={[0.08, 1.98, 0.1]} rotation={[0.08, 0, -0.06]} castShadow>
          <meshStandardMaterial map={umbrellaTex} roughness={0.72} side={THREE.DoubleSide} />
        </mesh>

        {/* 两张木质条纹海滩躺椅 */}
        {[-1.05, 1.05].map((lx, k) => (
          <group key={k} position={[lx, 0, 0.25]} rotation={[0, k === 0 ? 0.18 : -0.18, 0]}>
            <mesh position={[0, 0.28, 0.1]} castShadow receiveShadow>
              <boxGeometry args={[0.74, 0.07, 1.35]} />
              <meshStandardMaterial map={textures.woodPBR.map} roughness={0.8} color="#d6b384" />
            </mesh>
            <mesh position={[0, 0.56, -0.58]} rotation={[0.58, 0, 0]} castShadow>
              <boxGeometry args={[0.74, 0.07, 0.72]} />
              <meshStandardMaterial map={textures.woodPBR.map} roughness={0.8} color="#d6b384" />
            </mesh>
            <mesh position={[0, 0.34, 0.12]} receiveShadow>
              <boxGeometry args={[0.66, 0.06, 1.24]} />
              <meshStandardMaterial color={k === 0 ? '#5bb8d4' : '#f28b79'} roughness={0.88} />
            </mesh>
            <mesh position={[0, 0.6, -0.54]} rotation={[0.58, 0, 0]}>
              <boxGeometry args={[0.66, 0.06, 0.64]} />
              <meshStandardMaterial color={k === 0 ? '#5bb8d4' : '#f28b79'} roughness={0.88} />
            </mesh>
          </group>
        ))}

        {/* 小茶几与两杯椰青 */}
        <group position={[0, 0.34, 0.55]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.32, 0.3, 0.05, 16]} />
            <meshStandardMaterial color="#b88b5a" roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.17, 0]}>
            <cylinderGeometry args={[0.04, 0.05, 0.34, 10]} />
            <meshStandardMaterial color="#8c643c" roughness={0.85} />
          </mesh>
          {[-0.1, 0.11].map((dx, k) => (
            <group key={k} position={[dx, 0.09, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.075, 12, 10]} />
                <meshStandardMaterial color="#6e4b30" roughness={0.88} />
              </mesh>
              <mesh position={[0.02, 0.1, 0]} rotation={[0, 0, -0.22]}>
                <cylinderGeometry args={[0.008, 0.008, 0.18, 6]} />
                <meshStandardMaterial color={k === 0 ? '#ff8da1' : '#ffe066'} roughness={0.4} />
              </mesh>
            </group>
          ))}
        </group>

        {/* 插在沙滩上的流线彩绘冲浪板 */}
        <mesh position={[2.05, 0.86, -0.35]} rotation={[0.12, -0.4, -0.18]} scale={[0.26, 0.98, 0.045]} castShadow>
          <sphereGeometry args={[1, 16, 12]} />
          <meshStandardMaterial color="#4cc7c4" roughness={0.28} metalness={0.05} />
        </mesh>
      </group>

      {/* 海岸礁石、海星与贝壳 */}
      {[
        [-5.2, -0.4, 0.85],
        [-6.6, -1.2, 1.15],
        [7.4, -0.8, 1.05],
        [9.0, -1.6, 1.35],
      ].map(([rx, rz, rs], i) => (
        <mesh key={i} position={[rx, getBeachGroundH(rx, rz) - 0.12, rz]} scale={[rs * 1.4, rs * 0.65, rs * 1.1]} castShadow receiveShadow>
          <dodecahedronGeometry args={[1, 2]} />
          <meshStandardMaterial
            map={textures.stonePBR.map}
            normalMap={textures.stonePBR.normalMap}
            roughness={0.88}
            color="#8a857e"
          />
        </mesh>
      ))}
      {[
        [1.4, 0.8, '#ff7a66'],
        [-3.2, 1.5, '#ff9e66'],
        [2.6, 4.6, '#ff8599'],
      ].map(([sx, sz, col], i) => (
        <mesh
          key={i}
          geometry={starfishGeo}
          position={[sx as number, getBeachGroundH(sx as number, sz as number) + 0.02, sz as number]}
          rotation={[0, i * 1.1, 0]}
        >
          <meshStandardMaterial color={col as string} roughness={0.72} />
        </mesh>
      ))}

      {/* 盘旋海鸥 */}
      <group ref={gullsRef}>
        {gullMeta.map((_, i) => (
          <group key={i} scale={0.68}>
            <mesh scale={[0.14, 0.1, 0.36]}>
              <sphereGeometry args={[1, 10, 8]} />
              <meshStandardMaterial color="#ffffff" roughness={0.7} />
            </mesh>
            <mesh name="wL" position={[-0.28, 0.02, 0]}>
              <boxGeometry args={[0.52, 0.025, 0.16]} />
              <meshStandardMaterial color="#f5f8ff" roughness={0.7} />
            </mesh>
            <mesh name="wR" position={[0.28, 0.02, 0]}>
              <boxGeometry args={[0.52, 0.025, 0.16]} />
              <meshStandardMaterial color="#f5f8ff" roughness={0.7} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
