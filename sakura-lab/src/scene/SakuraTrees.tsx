import { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { PetalBurstEvent, QualityTier } from '../types';
import type { SceneTextureBundle } from './textures';
import { getGroundH, makeRng, streamZ } from './terrain';

const SAKURA_TINTS = ['#ffffff', '#ffecf3', '#ffdce9', '#ffcde0', '#fff7fa'];

function buildBranchTreeGeo(leanDir: number) {
  const P: number[] = [];
  const N: number[] = [];
  const U: number[] = [];
  const I: number[] = [];
  let vc = 0;

  const addTube = (pts: THREE.Vector3[], r0: number, r1: number, segs: number, radSegs: number) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const frames = curve.computeFrenetFrames(segs, false);
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const pt = curve.getPoint(u);
      const r = r0 + (r1 - r0) * Math.pow(u, 0.85);
      const nrm = frames.normals[i];
      const bin = frames.binormals[i];
      for (let j = 0; j < radSegs; j++) {
        const a = (j / radSegs) * Math.PI * 2;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const nx = nrm.x * c + bin.x * s;
        const ny = nrm.y * c + bin.y * s;
        const nz = nrm.z * c + bin.z * s;
        P.push(pt.x + nx * r, pt.y + ny * r, pt.z + nz * r);
        N.push(nx, ny, nz);
        U.push((j / radSegs) * 2, u * 4);
      }
    }
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < radSegs; j++) {
        const a = vc + i * radSegs + j;
        const b = vc + i * radSegs + ((j + 1) % radSegs);
        const c = a + radSegs;
        const d = b + radSegs;
        I.push(a, b, c, b, d, c);
      }
    }
    vc += (segs + 1) * radSegs;
    return curve;
  };

  const trunk = addTube(
    [
      new THREE.Vector3(0, -0.18, 0),
      new THREE.Vector3(0.26 * leanDir, 1.32, -0.1),
      new THREE.Vector3(-0.12 * leanDir, 2.75, 0.16),
      new THREE.Vector3(0.16 * leanDir, 4.0, -0.05),
    ],
    0.3,
    0.1,
    10,
    7
  );

  for (let r = 0; r < 3; r++) {
    const a = (r / 3) * Math.PI * 2 + 0.4;
    addTube(
      [
        trunk.getPoint(0.08),
        new THREE.Vector3(Math.cos(a) * 0.42, 0.1, Math.sin(a) * 0.42),
        new THREE.Vector3(Math.cos(a) * 0.82, -0.14, Math.sin(a) * 0.82),
      ],
      0.14,
      0.035,
      4,
      5
    );
  }

  for (let b = 0; b < 5; b++) {
    const p0 = trunk.getPoint(0.52 + (b / 5) * 0.42);
    const ang = (b / 5) * Math.PI * 2 + 0.3 * leanDir;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const limb = addTube(
      [
        p0,
        new THREE.Vector3(p0.x + dx * 1.2, p0.y + 0.72, p0.z + dz * 1.2),
        new THREE.Vector3(p0.x + dx * 2.4, p0.y + 1.26, p0.z + dz * 2.4),
      ],
      0.1,
      0.018,
      6,
      5
    );

    for (const side of [-1, 1]) {
      const sp0 = limb.getPoint(0.42 + (side > 0 ? 0.32 : 0.12));
      const sang = ang + side * 0.65;
      addTube(
        [
          sp0,
          new THREE.Vector3(sp0.x + Math.cos(sang) * 0.92, sp0.y + 0.46, sp0.z + Math.sin(sang) * 0.92),
        ],
        0.042,
        0.008,
        4,
        4
      );
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.setIndex(I);
  return geo;
}

/**
 * 球团式 5 面多角度樱花云蓬（均匀覆盖半球俯仰角，彻底消除水平叠层煎饼感）
 */
function buildSphericalBlossomPuffGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const configs: [number, number, number, number, number, number][] = [
    // [rx, ry, rz, ox, oy, oz]
    [-0.18, 0.0, 0.15, 0, 0.24, 0],
    [0.52, 0.4, -0.32, 0.16, 0.04, 0.18],
    [0.58, 2.0, 0.28, -0.18, 0.02, 0.14],
    [0.55, 3.6, -0.25, -0.14, -0.02, -0.18],
    [0.48, 5.1, 0.34, 0.18, 0.05, -0.14],
  ];

  for (const [rx, ry, rz, ox, oy, oz] of configs) {
    const p = new THREE.PlaneGeometry(0.96, 0.96, 2, 2);
    const pos = p.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const dome = (0.24 - (x * x + y * y)) * 0.28;
      pos.setZ(i, dome);
    }
    p.rotateX(rx);
    p.rotateY(ry);
    p.rotateZ(rz);
    p.translate(ox, oy, oz);
    parts.push(p.toNonIndexed());
  }

  const totalVerts = parts.reduce((acc, g) => acc + g.attributes.position.count, 0);
  const P = new Float32Array(totalVerts * 3);
  const N = new Float32Array(totalVerts * 3);
  const U = new Float32Array(totalVerts * 2);

  let offset = 0;
  for (const g of parts) {
    const cnt = g.attributes.position.count;
    const pArr = g.attributes.position.array as Float32Array;
    const uArr = g.attributes.uv.array as Float32Array;
    P.set(pArr, offset * 3);
    U.set(uArr, offset * 2);

    // 统一以花团球心向外烘焙平滑球面法线
    for (let i = 0; i < cnt; i++) {
      const vx = pArr[i * 3];
      const vy = pArr[i * 3 + 1] + 0.12;
      const vz = pArr[i * 3 + 2];
      const len = Math.hypot(vx, vy, vz) || 1;
      N[(offset + i) * 3] = vx / len;
      N[(offset + i) * 3 + 1] = vy / len;
      N[(offset + i) * 3 + 2] = vz / len;
    }
    offset += cnt;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(P, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  return merged;
}

function buildPetalGeo() {
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.09);
  sh.quadraticCurveTo(0.085, -0.02, 0.055, 0.065);
  sh.quadraticCurveTo(0, 0.11, -0.055, 0.065);
  sh.quadraticCurveTo(-0.085, -0.02, 0, -0.09);
  const g = new THREE.ShapeGeometry(sh, 4);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, x * x * 3.2 - y * y * 1.4);
  }
  g.computeVertexNormals();
  return g;
}

interface SakuraTreesProps {
  quality: QualityTier;
  textures: SceneTextureBundle;
  burstEvent: PetalBurstEvent | null;
  onTreeClick: (pos: [number, number, number]) => void;
}

export function SakuraTrees({ quality, textures, burstEvent, onTreeClick }: SakuraTreesProps) {
  const treeGeoA = useMemo(() => buildBranchTreeGeo(1), []);
  const treeGeoB = useMemo(() => buildBranchTreeGeo(-1), []);
  const puffGeo = useMemo(() => buildSphericalBlossomPuffGeo(), []);
  const petalGeo = useMemo(() => buildPetalGeo(), []);

  const windUniforms = useMemo(() => ({ uTime: { value: 0 } }), []);

  // 新海诚/原神风格化樱花着色器：向阳暖粉白 -> 内腔暗部淡紫蓝柔光，彻底消除脏灰暗面
  const blossomCardMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      map: textures.blossomAlphaTex,
      alphaTest: 0.45,
      roughness: 0.78,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    m.customProgramCacheKey = () => 'sakura-shinkai-cloud-v4';
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = windUniforms.uTime;
      sh.vertexShader =
        `uniform float uTime;
varying vec3 vCardWPos;
varying vec3 vWorldNorm;
` +
        sh.vertexShader
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
             #ifdef USE_INSTANCING
             vec3 _cBase = instanceMatrix[3].xyz;
             float _sway = sin(uTime * 1.65 + _cBase.x * 0.6 + _cBase.z * 0.55) * 0.07;
             transformed.x += _sway;
             transformed.z += cos(uTime * 1.35 + _cBase.y * 0.8) * 0.048;
             #endif`
          )
          .replace(
            '#include <worldpos_vertex>',
            `#include <worldpos_vertex>
             vec4 _wpC = vec4(transformed, 1.0);
             #ifdef USE_INSTANCING
             _wpC = instanceMatrix * _wpC;
             vWorldNorm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
             #else
             vWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
             #endif
             vCardWPos = (modelMatrix * _wpC).xyz;`
          );

      sh.fragmentShader =
        `varying vec3 vCardWPos;
varying vec3 vWorldNorm;
` +
        sh.fragmentShader.replace(
          '#include <dithering_fragment>',
          `// 动漫电影级冷暖分层：顶面暖粉透光，底面暗腔偏淡紫蓝不发脏
           vec3 _vDir = normalize(cameraPosition - vCardWPos);
           float _up = clamp(vWorldNorm.y * 0.5 + 0.5, 0.0, 1.0);
           float _rim = pow(1.0 - clamp(abs(dot(normalize(vNormal), _vDir)), 0.0, 1.0), 2.3);
           vec3 _warmGlow = vec3(0.20, 0.08, 0.12) * (_up * 0.45 + _rim * 0.5);
           vec3 _coolShade = vec3(0.06, 0.04, 0.14) * (1.0 - _up);
           gl_FragColor.rgb += _warmGlow + _coolShade;
           #include <dithering_fragment>`
        );
    };
    return m;
  }, [textures.blossomAlphaTex, windUniforms]);

  // 全部核心树位经过严格水岸距离数学校验（dz >= 3.4m），100% 杜绝泡水树！
  const { trunkMatsA, trunkMatsB, crownEntries } = useMemo(() => {
    const rng = makeRng(711);
    const core: [number, number, number][] = [
      [-5.8, -5.6, 6.4],
      [5.8, -4.4, 6.6],
      [-6.0, 2.8, 5.9],
      [6.2, 4.2, 6.0],
      [-4.6, -10.2, 6.8],
      [4.8, -9.8, 6.7],
      [-9.8, -5.8, 6.2],
      [9.6, -4.2, 6.3],
      [-9.2, 2.6, 6.0],
      [9.5, 4.6, 6.1],
    ];
    const outerCount = quality === 'cinema' ? 50 : 32;
    const all: [number, number, number][] = [...core];
    for (let i = 0; i < outerCount; i++) {
      const a = (i / outerCount) * Math.PI * 2 + (rng() - 0.5) * 0.24;
      const rad = 12.8 + rng() * 32;
      const tx = Math.cos(a) * rad;
      const tz = Math.sin(a) * rad;
      // 严禁落入河道或中轴视线走廊
      if (Math.abs(tz - streamZ(tx)) < 3.8 || (Math.abs(tx) < 4.2 && tz < -1 && tz > -36)) continue;
      // 远景树略矮丰满，消除“光秃秃电线杆”感
      all.push([tx, tz, 4.8 + rng() * 1.9]);
    }

    const matsA: THREE.Matrix4[] = [];
    const matsB: THREE.Matrix4[] = [];
    const cEntries: { mat: THREE.Matrix4; color: THREE.Color }[] = [];
    const pal = SAKURA_TINTS.map((c) => new THREE.Color(c));
    const dm = new THREE.Object3D();

    all.forEach(([tx, tz, ht], idx) => {
      const ty = getGroundH(tx, tz);
      const isCore = idx < core.length;
      const sc = ht / 6.2;

      dm.position.set(tx, ty, tz);
      dm.rotation.set(0, rng() * Math.PI * 2, 0);
      dm.scale.set(sc, sc, sc);
      dm.updateMatrix();
      if (idx % 2 === 0) matsA.push(dm.matrix.clone());
      else matsB.push(dm.matrix.clone());

      const clusters = isCore ? (quality === 'cinema' ? 24 : 18) : 12;
      for (let k = 0; k < clusters; k++) {
        const ang = rng() * Math.PI * 2;
        const r = Math.pow(rng(), 0.55) * 2.45 * sc;
        const cy = ty + ht * 0.62 + (rng() - 0.34) * 1.85 * sc;
        const sz = (1.25 + rng() * 0.6) * sc;
        dm.position.set(tx + Math.cos(ang) * r, cy, tz + Math.sin(ang) * r);
        dm.rotation.set((rng() - 0.5) * 0.5, rng() * 6.28, (rng() - 0.5) * 0.5);
        dm.scale.setScalar(sz);
        dm.updateMatrix();
        cEntries.push({ mat: dm.matrix.clone(), color: pal[(idx + k) % pal.length] });
      }
    });

    return { trunkMatsA: matsA, trunkMatsB: matsB, crownEntries: cEntries };
  }, [quality]);

  const trunkRefA = useRef<THREE.InstancedMesh>(null);
  const trunkRefB = useRef<THREE.InstancedMesh>(null);
  const crownRef = useRef<THREE.InstancedMesh>(null);
  const driftRef = useRef<THREE.InstancedMesh>(null);
  const burstRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (trunkRefA.current) {
      trunkMatsA.forEach((m, i) => trunkRefA.current!.setMatrixAt(i, m));
      trunkRefA.current.instanceMatrix.needsUpdate = true;
    }
    if (trunkRefB.current) {
      trunkMatsB.forEach((m, i) => trunkRefB.current!.setMatrixAt(i, m));
      trunkRefB.current.instanceMatrix.needsUpdate = true;
    }
    if (crownRef.current) {
      crownEntries.forEach((c, i) => {
        crownRef.current!.setMatrixAt(i, c.mat);
        crownRef.current!.setColorAt(i, c.color);
      });
      crownRef.current.instanceMatrix.needsUpdate = true;
      if (crownRef.current.instanceColor) crownRef.current.instanceColor.needsUpdate = true;
    }
  }, [trunkMatsA, trunkMatsB, crownEntries]);

  // 220 片漫天飘落花瓣（含 30 片掠过镜头前景的大花瓣，强化空气流动与纵深）
  const driftData = useMemo(() => {
    const rng = makeRng(809);
    return Array.from({ length: 220 }, (_, i) => {
      const onWater = i < 48;
      const isForeground = i >= 190;
      const x = onWater ? -22 + rng() * 44 : isForeground ? -4 + rng() * 14 : -16 + rng() * 32;
      const z = onWater ? streamZ(x) + (rng() - 0.5) * 2.4 : isForeground ? 4 + rng() * 8 : -16 + rng() * 32;
      return {
        onWater,
        x,
        y: onWater ? -0.04 : 0.4 + rng() * 7.5,
        z,
        vx: onWater ? 0.42 + rng() * 0.3 : (isForeground ? 0.55 : 0.3) + rng() * 0.32,
        vy: onWater ? 0 : -(0.34 + rng() * 0.36),
        rx: onWater ? -Math.PI / 2 : rng() * 6.28,
        ry: rng() * 6.28,
        ph: rng() * 6.28,
        s: isForeground ? 1.15 + rng() * 0.65 : 0.64 + rng() * 0.52,
      };
    });
  }, []);

  useEffect(() => {
    if (!driftRef.current) return;
    const pal = ['#ff9ec0', '#ffb7cf', '#ffd1e0', '#ffeaf1'].map((c) => new THREE.Color(c));
    for (let i = 0; i < driftData.length; i++) {
      driftRef.current.setColorAt(i, pal[i % pal.length]);
    }
    if (driftRef.current.instanceColor) driftRef.current.instanceColor.needsUpdate = true;
  }, [driftData]);

  const BURST_N = 96;
  const burstPool = useRef(
    Array.from({ length: BURST_N }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      ph: 0,
      s: 1,
      life: 0,
      max: 2.8,
    }))
  );
  const burstPtr = useRef(0);

  useEffect(() => {
    if (!burstEvent || !burstRef.current) return;
    const cols = (burstEvent.colors || [0xff9ec0, 0xffb7cf, 0xffd1e0, 0xffeaf1]).map((c) => new THREE.Color(c));
    const count = Math.min(burstEvent.count || 32, BURST_N);
    const [ox, oy, oz] = burstEvent.origin;
    for (let i = 0; i < count; i++) {
      const idx = burstPtr.current;
      burstPtr.current = (burstPtr.current + 1) % BURST_N;
      const b = burstPool.current[idx];
      b.active = true;
      b.x = ox + (Math.random() - 0.5) * 2.0;
      b.y = oy + (Math.random() - 0.3) * 1.2;
      b.z = oz + (Math.random() - 0.5) * 2.0;
      b.vx = (Math.random() - 0.35) * 1.0;
      b.vy = -(0.45 + Math.random() * 0.65);
      b.vz = (Math.random() - 0.5) * 1.0;
      b.rx = Math.random() * 6.28;
      b.ry = Math.random() * 6.28;
      b.ph = Math.random() * 6.28;
      b.s = 0.72 + Math.random() * 0.6;
      b.life = 0;
      b.max = 2.6 + Math.random() * 1.2;
      burstRef.current.setColorAt(idx, cols[i % cols.length]);
    }
    if (burstRef.current.instanceColor) burstRef.current.instanceColor.needsUpdate = true;
  }, [burstEvent]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const zeroMat = useMemo(() => new THREE.Matrix4().makeScale(0, 0, 0), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    windUniforms.uTime.value = t;

    if (driftRef.current) {
      driftData.forEach((p, i) => {
        if (p.onWater) {
          p.x += p.vx * dt;
          if (p.x > 24) p.x = -24;
          p.z = streamZ(p.x) + Math.sin(t + p.ph) * 0.62;
          p.ry += dt * 0.8;
        } else {
          p.y += p.vy * dt;
          p.x += (p.vx + Math.sin(t * 1.5 + p.ph) * 0.35) * dt;
          p.z += Math.cos(t * 1.2 + p.ph) * 0.25 * dt;
          p.rx += dt * 2.0;
          p.ry += dt * 1.5;
          if (p.y < -0.05) {
            p.y = 7.2 + (i % 4) * 0.8;
            p.x = -16 + ((i * 7.3) % 32);
          }
        }
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx, p.ry, 0);
        dummy.scale.setScalar(p.s);
        dummy.updateMatrix();
        driftRef.current!.setMatrixAt(i, dummy.matrix);
      });
      driftRef.current.instanceMatrix.needsUpdate = true;
    }

    if (burstRef.current) {
      let any = false;
      burstPool.current.forEach((b, i) => {
        if (!b.active) {
          burstRef.current!.setMatrixAt(i, zeroMat);
          return;
        }
        any = true;
        b.life += dt;
        b.x += (b.vx + Math.sin(t * 2.2 + b.ph) * 0.35) * dt;
        b.y += b.vy * dt;
        b.z += (b.vz + Math.cos(t * 1.8 + b.ph) * 0.25) * dt;
        const fade = b.life > b.max * 0.75 ? Math.max(0, 1 - (b.life - b.max * 0.75) / (b.max * 0.25)) : 1;
        if (b.life >= b.max || b.y < 0.02 || fade <= 0.02) {
          b.active = false;
          burstRef.current!.setMatrixAt(i, zeroMat);
        } else {
          dummy.position.set(b.x, b.y, b.z);
          dummy.rotation.set(b.rx + b.life * 2.5, b.ry + b.life * 1.8, Math.sin(t * 3 + b.ph) * 0.5);
          dummy.scale.setScalar(b.s * fade);
          dummy.updateMatrix();
          burstRef.current!.setMatrixAt(i, dummy.matrix);
        }
      });
      if (any) burstRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const handleCrownClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    onTreeClick([e.point.x, e.point.y, e.point.z]);
  };

  const barkMatProps = {
    map: textures.barkPBR.map,
    normalMap: textures.barkPBR.normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: textures.barkPBR.roughnessMap,
    roughness: 0.82,
  };

  return (
    <group>
      <instancedMesh ref={trunkRefA} args={[treeGeoA, undefined, trunkMatsA.length]} castShadow receiveShadow>
        <meshStandardMaterial {...barkMatProps} />
      </instancedMesh>
      <instancedMesh ref={trunkRefB} args={[treeGeoB, undefined, trunkMatsB.length]} castShadow receiveShadow>
        <meshStandardMaterial {...barkMatProps} />
      </instancedMesh>

      <instancedMesh
        ref={crownRef}
        args={[puffGeo, blossomCardMat, crownEntries.length]}
        castShadow
        receiveShadow
        onClick={handleCrownClick}
      />

      <instancedMesh ref={driftRef} args={[petalGeo, undefined, driftData.length]} frustumCulled={false}>
        <meshBasicMaterial side={THREE.DoubleSide} />
      </instancedMesh>

      <instancedMesh ref={burstRef} args={[petalGeo, undefined, BURST_N]} frustumCulled={false}>
        <meshBasicMaterial side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
}
