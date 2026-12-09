import { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { PetalBurstEvent, QualityTier } from '../types';
import type { SceneTextureBundle } from './textures';
import { getGroundH, makeRng, streamZ } from './terrain';

const SAKURA_TINTS = ['#ffffff', '#ffe8f0', '#ffd4e3', '#ffc2d7', '#fff4f8'];

/** 构造多级自然分枝的樱花树骨架几何体（树根 -> 主干 -> 5 根主枝 -> 二级分枝） */
function buildBranchTreeGeo() {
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
      const r = r0 + (r1 - r0) * u;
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

  // 优雅微倾的树干
  const trunk = addTube(
    [
      new THREE.Vector3(0, -0.15, 0),
      new THREE.Vector3(0.22, 1.4, -0.12),
      new THREE.Vector3(-0.14, 3.0, 0.18),
      new THREE.Vector3(0.1, 4.3, -0.06),
    ],
    0.34,
    0.13,
    10,
    7
  );

  // 3 条抓地树根
  for (let r = 0; r < 3; r++) {
    const a = (r / 3) * Math.PI * 2 + 0.4;
    addTube(
      [
        trunk.getPoint(0.08),
        new THREE.Vector3(Math.cos(a) * 0.45, 0.12, Math.sin(a) * 0.45),
        new THREE.Vector3(Math.cos(a) * 0.85, -0.12, Math.sin(a) * 0.85),
      ],
      0.16,
      0.05,
      4,
      5
    );
  }

  // 5 根主枝 + 10 根二级枝杈
  for (let b = 0; b < 5; b++) {
    const p0 = trunk.getPoint(0.55 + (b / 5) * 0.38);
    const ang = (b / 5) * Math.PI * 2 + 0.25;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const limb = addTube(
      [
        p0,
        new THREE.Vector3(p0.x + dx * 1.15, p0.y + 0.78, p0.z + dz * 1.15),
        new THREE.Vector3(p0.x + dx * 2.35, p0.y + 1.42, p0.z + dz * 2.35),
      ],
      0.12,
      0.045,
      6,
      5
    );

    for (const side of [-1, 1]) {
      const sp0 = limb.getPoint(0.45 + (side > 0 ? 0.35 : 0.1));
      const sang = ang + side * 0.68;
      addTube(
        [
          sp0,
          new THREE.Vector3(sp0.x + Math.cos(sang) * 1.15, sp0.y + 0.65, sp0.z + Math.sin(sang) * 1.15),
        ],
        0.05,
        0.018,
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

/** 十字交叉双面樱花卡片几何体（消除单面卡片侧视变薄的纸片感） */
function buildCrossCardGeo() {
  const p1 = new THREE.PlaneGeometry(1, 1);
  const p2 = new THREE.PlaneGeometry(1, 1);
  p2.rotateY(Math.PI * 0.48);
  p2.rotateX(0.28);

  const g1 = p1.toNonIndexed();
  const g2 = p2.toNonIndexed();
  const c1 = g1.attributes.position.count;
  const c2 = g2.attributes.position.count;

  const P = new Float32Array((c1 + c2) * 3);
  const N = new Float32Array((c1 + c2) * 3);
  const U = new Float32Array((c1 + c2) * 2);

  P.set(g1.attributes.position.array as Float32Array, 0);
  P.set(g2.attributes.position.array as Float32Array, c1 * 3);
  N.set(g1.attributes.normal.array as Float32Array, 0);
  N.set(g2.attributes.normal.array as Float32Array, c1 * 3);
  U.set(g1.attributes.uv.array as Float32Array, 0);
  U.set(g2.attributes.uv.array as Float32Array, c1 * 2);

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
  const treeBranchGeo = useMemo(() => buildBranchTreeGeo(), []);
  const cardGeo = useMemo(() => buildCrossCardGeo(), []);
  const petalGeo = useMemo(() => buildPetalGeo(), []);

  const windUniforms = useMemo(() => ({ uTime: { value: 0 } }), []);

  // 球面法线重映射 + 粉色次表面背光透射 + GPU 微风摆动材质
  const blossomCardMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      map: textures.blossomAlphaTex,
      alphaTest: 0.42,
      roughness: 0.72,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    m.customProgramCacheKey = () => 'sakura-sss-card-v2';
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = windUniforms.uTime;
      sh.vertexShader =
        `uniform float uTime;
varying vec3 vCardWPos;
` +
        sh.vertexShader
          .replace(
            '#include <beginnormal_vertex>',
            `#include <beginnormal_vertex>
             // 球面化平滑法线：让交叉花簇卡片呈现出动漫云朵般的饱满明暗过渡
             objectNormal = normalize(mix(objectNormal, normalize(position + vec3(0.0, 0.35, 0.0)), 0.78));`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
             #ifdef USE_INSTANCING
             vec3 _cBase = instanceMatrix[3].xyz;
             float _sway = sin(uTime * 1.9 + _cBase.x * 0.7 + _cBase.z * 0.6) * 0.085;
             transformed.x += _sway * (uv.y);
             transformed.z += cos(uTime * 1.6 + _cBase.y * 0.9) * 0.06 * (uv.y);
             #endif`
          )
          .replace(
            '#include <worldpos_vertex>',
            `#include <worldpos_vertex>
             vec4 _wpC = vec4(transformed, 1.0);
             #ifdef USE_INSTANCING
             _wpC = instanceMatrix * _wpC;
             #endif
             vCardWPos = (modelMatrix * _wpC).xyz;`
          );

      sh.fragmentShader =
        `varying vec3 vCardWPos;
` +
        sh.fragmentShader.replace(
          '#include <dithering_fragment>',
          `// 粉色花瓣次表面散射背光透光（SSS）
           vec3 _vDir = normalize(cameraPosition - vCardWPos);
           float _upLight = clamp(dot(normalize(vNormal), vec3(0.0, 1.0, 0.0)) * 0.5 + 0.5, 0.0, 1.0);
           float _rimGlow = pow(1.0 - clamp(abs(dot(normalize(vNormal), _vDir)), 0.0, 1.0), 2.2);
           gl_FragColor.rgb += vec3(0.24, 0.09, 0.15) * (_upLight * 0.45 + _rimGlow * 0.65);
           #include <dithering_fragment>`
        );
    };
    return m;
  }, [textures.blossomAlphaTex, windUniforms]);

  const { trunkMatrices, crownEntries } = useMemo(() => {
    const rng = makeRng(707);
    const core: [number, number, number][] = [
      [-4.6, -2.8, 6.8],
      [4.2, -3.2, 7.2],
      [-5.4, 2.8, 5.8],
      [5.5, 2.4, 6.1],
      [-2.2, -5.8, 7.6],
      [2.8, -6.2, 6.9],
      [-8.5, -0.5, 6.2],
      [8.4, -1.6, 6.4],
    ];
    const outerCount = quality === 'cinema' ? 56 : 36;
    const all: [number, number, number][] = [...core];
    for (let i = 0; i < outerCount; i++) {
      const a = (i / outerCount) * Math.PI * 2 + (rng() - 0.5) * 0.24;
      const rad = 11.5 + rng() * 38;
      const tx = Math.cos(a) * rad;
      const tz = Math.sin(a) * rad;
      if (Math.abs(tz - streamZ(tx)) < 3.4 || (Math.abs(tx) < 2.6 && tz < -2 && tz > -34)) continue;
      all.push([tx, tz, 5.8 + rng() * 2.4]);
    }

    const tMats: THREE.Matrix4[] = [];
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
      tMats.push(dm.matrix.clone());

      const clusters = isCore ? (quality === 'cinema' ? 34 : 24) : 14;
      for (let k = 0; k < clusters; k++) {
        const ang = rng() * Math.PI * 2;
        const r = Math.pow(rng(), 0.52) * 2.65 * sc;
        const cy = ty + ht * 0.62 + (rng() - 0.28) * 2.05 * sc;
        const sz = (1.35 + rng() * 0.75) * sc;
        dm.position.set(tx + Math.cos(ang) * r, cy, tz + Math.sin(ang) * r);
        dm.rotation.set((rng() - 0.5) * 0.6, rng() * 6.28, (rng() - 0.5) * 0.6);
        dm.scale.setScalar(sz);
        dm.updateMatrix();
        cEntries.push({ mat: dm.matrix.clone(), color: pal[(idx + k) % pal.length] });
      }
    });

    return { trunkMatrices: tMats, crownEntries: cEntries };
  }, [quality]);

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const crownRef = useRef<THREE.InstancedMesh>(null);
  const driftRef = useRef<THREE.InstancedMesh>(null);
  const burstRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (trunkRef.current) {
      trunkMatrices.forEach((m, i) => trunkRef.current!.setMatrixAt(i, m));
      trunkRef.current.instanceMatrix.needsUpdate = true;
    }
    if (crownRef.current) {
      crownEntries.forEach((c, i) => {
        crownRef.current!.setMatrixAt(i, c.mat);
        crownRef.current!.setColorAt(i, c.color);
      });
      crownRef.current.instanceMatrix.needsUpdate = true;
      if (crownRef.current.instanceColor) crownRef.current.instanceColor.needsUpdate = true;
    }
  }, [trunkMatrices, crownEntries]);

  const driftData = useMemo(() => {
    const rng = makeRng(808);
    return Array.from({ length: 150 }, (_, i) => {
      const onWater = i < 45;
      const x = onWater ? -22 + rng() * 44 : -16 + rng() * 32;
      const z = onWater ? streamZ(x) + (rng() - 0.5) * 2.6 : -16 + rng() * 32;
      return {
        onWater,
        x,
        y: onWater ? -0.05 : 0.4 + rng() * 8,
        z,
        vx: onWater ? 0.42 + rng() * 0.3 : 0.28 + rng() * 0.28,
        vy: onWater ? 0 : -(0.38 + rng() * 0.38),
        rx: onWater ? -Math.PI / 2 : rng() * 6.28,
        ry: rng() * 6.28,
        ph: rng() * 6.28,
        s: 0.65 + rng() * 0.55,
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
    const count = Math.min(burstEvent.count || 30, BURST_N);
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
      b.s = 0.75 + Math.random() * 0.65;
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
          p.z = streamZ(p.x) + Math.sin(t + p.ph) * 0.65;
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

  return (
    <group>
      {/* 多级弯曲分枝樱花树干（带程序化树皮法线贴图） */}
      <instancedMesh ref={trunkRef} args={[treeBranchGeo, undefined, trunkMatrices.length]} castShadow receiveShadow>
        <meshStandardMaterial
          map={textures.barkPBR.map}
          normalMap={textures.barkPBR.normalMap}
          normalScale={new THREE.Vector2(1.2, 1.2)}
          roughnessMap={textures.barkPBR.roughnessMap}
          roughness={0.9}
        />
      </instancedMesh>

      {/* 球面法线 + SSS 背光透射樱花花簇 */}
      <instancedMesh
        ref={crownRef}
        args={[cardGeo, blossomCardMat, crownEntries.length]}
        castShadow={quality === 'cinema'}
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
