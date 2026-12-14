import { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';
import type { PetalBurstEvent, QualityTier, TimeOfDay } from '../types';
import type { SceneTextureBundle } from './textures';
import { makeRng } from './terrain';

export function getSydneyGroundH(x: number, z: number): number {
  // 温和下坡通向悉尼海港
  const slope = Math.max(-0.6, Math.min(0.85, (z + 6) * 0.025));
  const isSidewalk = Math.abs(x) >= 2.85 && Math.abs(x) <= 6.8 && z > -16 && z < 16;
  return slope + (isSidewalk ? 0.14 : 0);
}

export function getSydneyWalkH(x: number, z: number): number {
  return getSydneyGroundH(x, z) + 0.02;
}

export function isSydneyWalkable(x: number, z: number): boolean {
  return Math.abs(x) < 5.6 && z > -14.5 && z < 11.5;
}

/** 512px 悉尼历史街区暖黄砂岩砌块 PBR 漫反射贴图 */
function buildSandstoneTex(): THREE.CanvasTexture {
  const size = 256;
  const rng = makeRng(4410);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d9c29c';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const cw = size / cols;
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const tone = 200 + Math.floor((rng() - 0.5) * 28);
      ctx.fillStyle = `rgb(${tone + 18}, ${tone}, ${tone - 36})`;
      ctx.fillRect(c * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,248,230,0.22)' : 'rgba(130,104,72,0.18)';
    ctx.fillRect(rng() * size, rng() * size, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** 512px 复古花岗岩鹅卵石路面贴图 */
function buildCobbleTex(): THREE.CanvasTexture {
  const size = 256;
  const rng = makeRng(4420);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#6f737a';
  ctx.fillRect(0, 0, size, size);

  for (let r = 0; r < 16; r++) {
    const rh = size / 16;
    const off = (r % 2) * 8;
    for (let c = -1; c <= 16; c++) {
      const v = 108 + Math.floor(rng() * 34);
      ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 8})`;
      ctx.fillRect(c * 16 + off + 1.5, r * rh + 1.5, 13, rh - 3);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface BranchNode {
  pos: THREE.Vector3;
  radius: number;
}

/** 对标 v12 的 7 主枝 + 14 二级枝蓝花楹老树骨架 */
function buildJacarandaSkeleton(leanDir: number) {
  const P: number[] = [];
  const N: number[] = [];
  const U: number[] = [];
  const I: number[] = [];
  const nodes: BranchNode[] = [];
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
      new THREE.Vector3(0, -0.15, 0),
      new THREE.Vector3(0.24 * leanDir, 1.4, -0.1),
      new THREE.Vector3(-0.12 * leanDir, 2.8, 0.14),
      new THREE.Vector3(0.1 * leanDir, 4.1, -0.05),
    ],
    0.3,
    0.095,
    12,
    14
  );

  const topTip = trunk.getPoint(1.0);
  nodes.push({ pos: topTip.clone().add(new THREE.Vector3(0, 0.55, 0)), radius: 1.45 });
  nodes.push({ pos: trunk.getPoint(0.84).add(new THREE.Vector3(0, 0.25, 0)), radius: 1.2 });

  for (let b = 0; b < 7; b++) {
    const tier = b / 6;
    const p0 = trunk.getPoint(0.45 + tier * 0.5);
    const ang = (b / 7) * Math.PI * 2 + 0.35 * leanDir;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const reach = 2.65 - tier * 0.5;
    const rise = 1.15 + tier * 0.45;
    const limb = addTube(
      [
        p0,
        new THREE.Vector3(p0.x + dx * reach * 0.5, p0.y + rise * 0.65, p0.z + dz * reach * 0.5),
        new THREE.Vector3(p0.x + dx * reach, p0.y + rise, p0.z + dz * reach),
      ],
      0.1 - tier * 0.02,
      0.015,
      7,
      9
    );
    nodes.push({ pos: limb.getPoint(0.72), radius: 1.08 });
    nodes.push({ pos: limb.getPoint(1.0), radius: 1.24 });

    for (const side of [-1, 1]) {
      const sp0 = limb.getPoint(0.42 + (side > 0 ? 0.3 : 0.12));
      const sang = ang + side * 0.65;
      const sub = addTube(
        [sp0, new THREE.Vector3(sp0.x + Math.cos(sang) * 0.88, sp0.y + 0.36, sp0.z + Math.sin(sang) * 0.88)],
        0.034,
        0.008,
        4,
        7
      );
      nodes.push({ pos: sub.getPoint(0.92), radius: 0.96 });
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.setIndex(I);
  return { geo, nodes, crownCenter: new THREE.Vector3(0.08 * leanDir, 4.4, 0) };
}

/** 100% 真 3D 精雕蓝花楹（Jacaranda）紫蓝花簇 + 羽状翠绿嫩叶（片片分明！） */
function build3DJacarandaBouquetGeo() {
  const rng = makeRng(9123);
  const P: number[] = [];
  const N: number[] = [];
  const C: number[] = [];
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const fN = new THREE.Vector3();

  const pushTri = (
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    c0: THREE.Color,
    c1: THREE.Color,
    c2: THREE.Color,
    softOut: THREE.Vector3
  ) => {
    e1.subVectors(p1, p0);
    e2.subVectors(p2, p0);
    fN.crossVectors(e1, e2).normalize();
    fN.lerp(softOut, 0.42).normalize();
    P.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
    N.push(fN.x, fN.y, fN.z, fN.x, fN.y, fN.z, fN.x, fN.y, fN.z);
    C.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b, c2.r, c2.g, c2.b);
  };

  // 蓝花楹标志性梦幻紫蓝渐变：深堇紫花心 -> 紫罗兰/薰衣草中瓣 -> 冰蓝丁香白瓣尖
  const cHeart = new THREE.Color('#6a48c7');
  const cMidPal = ['#8d6ff0', '#9f82f7', '#7f64e6', '#b399ff'].map((c) => new THREE.Color(c));
  const cTip = new THREE.Color('#ebe3ff');
  const cLeafBase = new THREE.Color('#467a3c');
  const cLeafMid = new THREE.Color('#6ba64e');
  const cLeafTip = new THREE.Color('#a0cf6a');

  const numFlowers = 14;
  for (let f = 0; f < numFlowers; f++) {
    const phi = Math.acos(1 - 2 * ((f + 0.5) / numFlowers));
    const theta = Math.PI * (1 + Math.sqrt(5)) * f + rng() * 0.4;
    const rad = f < 2 ? 0.06 : 0.16 + rng() * 0.18;
    const center = new THREE.Vector3(Math.sin(phi) * Math.cos(theta) * rad, Math.cos(phi) * rad * 0.82, Math.sin(phi) * Math.sin(theta) * rad);
    const outDir = center.clone().add(new THREE.Vector3(0, 0.15, 0)).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), outDir);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * 6.28));

    const flowerR = 0.082 + rng() * 0.036;
    const cMid = cMidPal[f % cMidPal.length];
    const toW = (lx: number, ly: number, lz: number) => new THREE.Vector3(lx, ly, lz).applyQuaternion(q).add(center);

    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2;
      const ca = Math.cos(pa);
      const sa = Math.sin(pa);
      const px = -sa;
      const pz = ca;
      const r = flowerR * (0.92 + rng() * 0.15);
      const cup = r * 0.34; // 蓝花楹略深钟状喇叭弧度

      const pBase = toW(ca * r * 0.08, 0, sa * r * 0.08);
      const pMidL = toW(ca * r * 0.55 + px * r * 0.33, cup * 0.45, sa * r * 0.55 + pz * r * 0.33);
      const pMidR = toW(ca * r * 0.55 - px * r * 0.33, cup * 0.45, sa * r * 0.55 - pz * r * 0.33);
      const pTip = toW(ca * r * 1.0, cup, sa * r * 1.0);

      pushTri(pBase, pMidL, pTip, cHeart, cMid, cTip, outDir);
      pushTri(pBase, pTip, pMidR, cHeart, cTip, cMid, outDir);
    }
  }

  // 5 片 V 形折痕 3D 翠绿嫩叶
  for (let l = 0; l < 5; l++) {
    const ang = (l / 5) * Math.PI * 2 + rng() * 0.6;
    const base = new THREE.Vector3(Math.cos(ang) * 0.2, -0.05 + rng() * 0.1, Math.sin(ang) * 0.2);
    const outDir = new THREE.Vector3(Math.cos(ang), 0.28, Math.sin(ang)).normalize();
    const side = new THREE.Vector3(-Math.sin(ang), 0, Math.cos(ang));
    const up = new THREE.Vector3().crossVectors(side, outDir).normalize();
    const len = 0.15 + rng() * 0.05;
    const w = len * 0.32;
    const fold = len * 0.09;
    const pMidC = base.clone().addScaledVector(outDir, len * 0.5).addScaledVector(up, -fold * 0.35);
    const pMidL = base.clone().addScaledVector(outDir, len * 0.46).addScaledVector(side, w).addScaledVector(up, fold);
    const pMidR = base.clone().addScaledVector(outDir, len * 0.46).addScaledVector(side, -w).addScaledVector(up, fold);
    const pTip = base.clone().addScaledVector(outDir, len).addScaledVector(up, -fold * 0.7);
    pushTri(base, pMidL, pMidC, cLeafBase, cLeafMid, cLeafMid, outDir);
    pushTri(base, pMidC, pMidR, cLeafBase, cLeafMid, cLeafMid, outDir);
    pushTri(pMidL, pTip, pMidC, cLeafMid, cLeafTip, cLeafMid, outDir);
    pushTri(pMidC, pTip, pMidR, cLeafMid, cLeafTip, cLeafMid, outDir);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return geo;
}

interface SydneySceneProps {
  tod: TimeOfDay;
  quality: QualityTier;
  textures: SceneTextureBundle;
  burstEvent: PetalBurstEvent | null;
  onGroundClick: (pt: THREE.Vector3) => void;
  onInteract: (pos: [number, number, number], msg: string, colors?: number[]) => void;
}

export function SydneyScene({ tod, quality, textures, onGroundClick, onInteract }: SydneySceneProps) {
  const sandstoneTex = useMemo(() => buildSandstoneTex(), []);
  const cobbleTex = useMemo(() => buildCobbleTex(), []);
  const skelA = useMemo(() => buildJacarandaSkeleton(1), []);
  const skelB = useMemo(() => buildJacarandaSkeleton(-1), []);
  const windUniforms = useMemo(() => ({ uTime: { value: 0 } }), []);

  // 街道两侧 8 棵主蓝花楹大树，枝繁叶茂在街道上方形成紫色花廊
  const { trunkMatsA, trunkMatsB, bouquetGeo, bouquetMats, bouquetCols, fallenPetals } = useMemo(() => {
    const rng = makeRng(5521);
    const trees: [number, number, number][] = [
      [-4.6, 5.2, 6.2],
      [4.6, 4.4, 6.3],
      [-4.6, -1.2, 6.5],
      [4.6, -2.0, 6.4],
      [-4.6, -7.8, 6.4],
      [4.6, -8.4, 6.5],
      [-4.6, -13.6, 6.1],
      [4.6, -14.0, 6.2],
    ];
    const matsA: THREE.Matrix4[] = [];
    const matsB: THREE.Matrix4[] = [];
    const bMats: THREE.Matrix4[] = [];
    const bCols: THREE.Color[] = [];
    const aos: number[] = [];
    const pal = ['#ffffff', '#f5f0ff', '#ece4ff', '#e4d8ff'].map((c) => new THREE.Color(c));
    const dm = new THREE.Object3D();
    const rotQ = new THREE.Quaternion();
    const yAxis = new THREE.Vector3(0, 1, 0);
    const tmpP = new THREE.Vector3();
    const tmpC = new THREE.Vector3();

    trees.forEach(([tx, tz, ht], idx) => {
      const ty = getSydneyGroundH(tx, tz);
      const sc = ht / 6.2;
      const rotY = rng() * Math.PI * 2;
      const skel = idx % 2 === 0 ? skelA : skelB;
      dm.position.set(tx, ty, tz);
      dm.rotation.set(0, rotY, 0);
      dm.scale.setScalar(sc);
      dm.updateMatrix();
      if (idx % 2 === 0) matsA.push(dm.matrix.clone());
      else matsB.push(dm.matrix.clone());

      rotQ.setFromAxisAngle(yAxis, rotY);
      tmpC.copy(skel.crownCenter).applyQuaternion(rotQ).multiplyScalar(sc).add(new THREE.Vector3(tx, ty, tz));
      const perNode = quality === 'cinema' ? 9 : 5;
      for (const node of skel.nodes) {
        for (let k = 0; k < perNode; k++) {
          const theta = rng() * Math.PI * 2;
          const phi = Math.acos(2 * rng() - 1);
          const dist = Math.pow(rng(), 0.54) * node.radius * 1.06 * sc;
          tmpP
            .copy(node.pos)
            .applyQuaternion(rotQ)
            .multiplyScalar(sc)
            .add(new THREE.Vector3(tx + Math.sin(phi) * Math.cos(theta) * dist, ty + Math.cos(phi) * dist * 0.72, tz + Math.sin(phi) * Math.sin(theta) * dist));
          dm.position.copy(tmpP);
          dm.rotation.set((rng() - 0.5) * 1.4, rng() * 6.28, (rng() - 0.5) * 1.4);
          dm.scale.setScalar((1.06 + rng() * 0.45) * sc);
          dm.updateMatrix();
          bMats.push(dm.matrix.clone());
          const dC = tmpP.distanceTo(tmpC) / (3.3 * sc);
          aos.push(THREE.MathUtils.clamp(0.6 + dC * 0.35, 0.58, 1.0));
          bCols.push(pal[(idx + k) % pal.length]);
        }
      }
    });

    // 人行道与路缘浓郁的紫色落花地毯（760 片）
    const pMats: { mat: THREE.Matrix4; col: THREE.Color }[] = [];
    const pPal = ['#9370f2', '#a98bfa', '#be9eff', '#d4c2ff'].map((c) => new THREE.Color(c));
    for (let i = 0; i < 760; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const px = side * (2.1 + Math.pow(rng(), 0.75) * 4.2);
      const pz = -15 + rng() * 25;
      const py = getSydneyGroundH(px, pz) + 0.025;
      dm.position.set(px, py, pz);
      dm.rotation.set(-Math.PI / 2, 0, rng() * 6.28);
      dm.scale.setScalar(0.085 + rng() * 0.065);
      dm.updateMatrix();
      pMats.push({ mat: dm.matrix.clone(), col: pPal[i % pPal.length] });
    }

    const g = build3DJacarandaBouquetGeo();
    g.setAttribute('aCrownAO', new THREE.InstancedBufferAttribute(new Float32Array(aos), 1));
    return { trunkMatsA: matsA, trunkMatsB: matsB, bouquetGeo: g, bouquetMats: bMats, bouquetCols: bCols, fallenPetals: pMats };
  }, [quality, skelA, skelB]);

  const bouquetMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    m.customProgramCacheKey = () => 'sydney-jacaranda-v13';
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = windUniforms.uTime;
      sh.vertexShader =
        `uniform float uTime;
attribute float aCrownAO;
varying float vCrownAO;
` +
        sh.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vCrownAO = aCrownAO;
           #ifdef USE_INSTANCING
           vec3 _o = instanceMatrix[3].xyz;
           transformed.x += sin(uTime * 1.6 + _o.x * 0.6 + _o.z * 0.5) * 0.05;
           #endif`
        );
      sh.fragmentShader =
        `varying float vCrownAO;
` +
        sh.fragmentShader.replace(
          '#include <dithering_fragment>',
          `gl_FragColor.rgb *= mix(vec3(0.78, 0.70, 0.92), vec3(1.06, 1.04, 1.08), vCrownAO);
           #include <dithering_fragment>`
        );
    };
    return m;
  }, [windUniforms]);

  useEffect(() => {
    return () => {
      sandstoneTex.dispose();
      cobbleTex.dispose();
      skelA.geo.dispose();
      skelB.geo.dispose();
      bouquetGeo.dispose();
      bouquetMat.dispose();
    };
  }, [sandstoneTex, cobbleTex, skelA, skelB, bouquetGeo, bouquetMat]);

  const trunkRefA = useRef<THREE.InstancedMesh>(null);
  const trunkRefB = useRef<THREE.InstancedMesh>(null);
  const crownRef = useRef<THREE.InstancedMesh>(null);
  const carpetRef = useRef<THREE.InstancedMesh>(null);
  const driftRef = useRef<THREE.InstancedMesh>(null);

  const driftData = useMemo(() => {
    const rng = makeRng(6210);
    return Array.from({ length: 160 }, () => ({
      x: (rng() - 0.5) * 14,
      y: 0.4 + rng() * 7.5,
      z: -15 + rng() * 24,
      vx: 0.25 + rng() * 0.28,
      vy: -(0.32 + rng() * 0.32),
      ph: rng() * 6.28,
      s: 0.065 + rng() * 0.045,
    }));
  }, []);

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
      bouquetMats.forEach((m, i) => {
        crownRef.current!.setMatrixAt(i, m);
        crownRef.current!.setColorAt(i, bouquetCols[i]);
      });
      crownRef.current.instanceMatrix.needsUpdate = true;
      if (crownRef.current.instanceColor) crownRef.current.instanceColor.needsUpdate = true;
    }
    if (carpetRef.current) {
      fallenPetals.forEach((p, i) => {
        carpetRef.current!.setMatrixAt(i, p.mat);
        carpetRef.current!.setColorAt(i, p.col);
      });
      carpetRef.current.instanceMatrix.needsUpdate = true;
      if (carpetRef.current.instanceColor) carpetRef.current.instanceColor.needsUpdate = true;
    }
    if (driftRef.current) {
      const pPal = ['#9370f2', '#b399ff', '#d4c2ff'].map((c) => new THREE.Color(c));
      driftData.forEach((_, i) => driftRef.current!.setColorAt(i, pPal[i % pPal.length]));
      if (driftRef.current.instanceColor) driftRef.current.instanceColor.needsUpdate = true;
    }
  }, [trunkMatsA, trunkMatsB, bouquetMats, bouquetCols, fallenPetals, driftData]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    windUniforms.uTime.value = t;

    if (driftRef.current) {
      driftData.forEach((p, i) => {
        p.y += p.vy * dt;
        p.x += (p.vx + Math.sin(t * 1.4 + p.ph) * 0.25) * dt;
        if (p.y < 0.05) {
          p.y = 6.8 + (i % 4) * 0.6;
          p.x = -7 + ((i * 5.7) % 14);
        }
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(t * 1.8 + p.ph, t * 1.2 + p.ph, 0);
        dummy.scale.setScalar(p.s);
        dummy.updateMatrix();
        driftRef.current!.setMatrixAt(i, dummy.matrix);
      });
      driftRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const handleGround = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    onGroundClick(e.point.clone());
  };

  const lit = tod === 'night' ? 1 : tod === 'dusk' ? 0.55 : 0.05;
  const harbourCol = tod === 'night' ? '#14264f' : tod === 'dusk' ? '#5878a8' : '#3d98c4';

  // 悉尼海港大桥标志性钢拱曲线
  const bridgeArchUpper = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const u = (i / 24) * 2 - 1;
      pts.push(new THREE.Vector3(u * 18, 2.2 + (1 - u * u) * 7.8, -36));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.28, 8, false);
  }, []);
  const bridgeArchLower = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const u = (i / 24) * 2 - 1;
      pts.push(new THREE.Vector3(u * 18, 1.4 + (1 - u * u) * 5.4, -36));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.22, 8, false);
  }, []);

  useEffect(() => {
    return () => {
      bridgeArchUpper.dispose();
      bridgeArchLower.dispose();
    };
  }, [bridgeArchUpper, bridgeArchLower]);

  return (
    <group>
      {/* 鹅卵石车行道 + 两侧抬高砂岩人行道 */}
      <mesh position={[0, 0.08, -1]} rotation={[-Math.PI / 2 - 0.025, 0, 0]} receiveShadow onClick={handleGround}>
        <planeGeometry args={[6.2, 34]} />
        <meshStandardMaterial map={cobbleTex} roughness={0.9} />
      </mesh>
      {[-4.9, 4.9].map((sx, idx) => (
        <mesh key={idx} position={[sx, 0.14, -1]} rotation={[0.025, 0, 0]} receiveShadow onClick={handleGround}>
          <boxGeometry args={[4.2, 0.22, 34]} />
          <meshStandardMaterial map={sandstoneTex} roughness={0.88} color="#e6d7be" />
        </mesh>
      ))}
      {/* 远景草地海滨护坡 */}
      <mesh position={[0, -0.32, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[120, 90]} />
        <meshStandardMaterial color="#6c9a55" roughness={0.95} />
      </mesh>

      {/* 100% 真 3D 精雕蓝花楹大道 */}
      <instancedMesh ref={trunkRefA} args={[skelA.geo, undefined, trunkMatsA.length]} castShadow receiveShadow>
        <meshStandardMaterial map={textures.barkPBR.map} normalMap={textures.barkPBR.normalMap} roughness={0.94} />
      </instancedMesh>
      <instancedMesh ref={trunkRefB} args={[skelB.geo, undefined, trunkMatsB.length]} castShadow receiveShadow>
        <meshStandardMaterial map={textures.barkPBR.map} normalMap={textures.barkPBR.normalMap} roughness={0.94} />
      </instancedMesh>
      <instancedMesh
        ref={crownRef}
        args={[bouquetGeo, bouquetMat, bouquetMats.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          onInteract([e.point.x, e.point.y, e.point.z], '蓝花楹随风飘落，整个悉尼街头都是浪漫紫色 💜', [0x9370f2, 0xb399ff, 0xe6dcff]);
        }}
      />
      <instancedMesh ref={carpetRef} args={[undefined, undefined, fallenPetals.length]} frustumCulled={false}>
        <circleGeometry args={[1, 6]} />
        <meshStandardMaterial roughness={0.85} side={THREE.DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={driftRef} args={[undefined, undefined, driftData.length]} frustumCulled={false}>
        <circleGeometry args={[1, 6]} />
        <meshBasicMaterial side={THREE.DoubleSide} />
      </instancedMesh>

      {/* 悉尼维多利亚风格砂岩排屋立面（带二楼铸铁花边阳台与暖光窗） */}
      {[-9.2, 9.2].map((hx, sideIdx) =>
        [-10.5, -4.5, 1.5, 7.5].map((hz, k) => (
          <group key={`${sideIdx}-${k}`} position={[hx, getSydneyGroundH(hx > 0 ? 5 : -5, hz), hz]} rotation={[0, hx > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
            {/* 主墙体（悉尼暖砂岩） */}
            <mesh position={[0, 3.4, 0]} castShadow receiveShadow>
              <boxGeometry args={[5.8, 6.8, 3.6]} />
              <meshStandardMaterial map={sandstoneTex} roughness={0.86} color={k % 2 === 0 ? '#ead7b8' : '#dfc8a4'} />
            </mesh>
            {/* 深灰板岩斜屋顶 */}
            <mesh position={[0, 7.45, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[4.4, 1.5, 4]} />
              <meshStandardMaterial color="#3c404a" roughness={0.78} />
            </mesh>
            {/* 二楼精致黑色铸铁阳台 */}
            <mesh position={[0, 3.4, 2.05]} castShadow>
              <boxGeometry args={[5.4, 0.14, 0.9]} />
              <meshStandardMaterial color="#2a2d33" roughness={0.55} metalness={0.5} />
            </mesh>
            <mesh position={[0, 3.92, 2.46]}>
              <boxGeometry args={[5.4, 0.85, 0.05]} />
              <meshStandardMaterial color="#23262b" roughness={0.5} metalness={0.6} wireframe />
            </mesh>
            {/* 暖光拱窗 */}
            {[-1.5, 0, 1.5].map((wx, wi) => (
              <mesh key={wi} position={[wx, 4.7, 1.84]}>
                <planeGeometry args={[0.92, 1.55]} />
                <meshStandardMaterial
                  color="#fff0cc"
                  emissive="#ffbd59"
                  emissiveIntensity={0.2 + lit * 1.4}
                  roughness={0.3}
                />
              </mesh>
            ))}
            {[-1.5, 1.5].map((wx, wi) => (
              <mesh key={wi} position={[wx, 1.85, 1.84]}>
                <planeGeometry args={[0.92, 1.45]} />
                <meshStandardMaterial
                  color="#fff0cc"
                  emissive="#ffbd59"
                  emissiveIntensity={0.2 + lit * 1.4}
                  roughness={0.3}
                />
              </mesh>
            ))}
            {/* 复古木大门 */}
            <mesh position={[0, 1.25, 1.84]}>
              <boxGeometry args={[1.05, 2.35, 0.08]} />
              <meshStandardMaterial color={k % 2 === 0 ? '#6e322e' : '#2d4d42'} roughness={0.62} />
            </mesh>
          </group>
        ))
      )}

      {/* 复古深绿铸铁路灯 + 公园木长椅 + 经典红邮筒 */}
      {[-3.4, 3.4].map((lx, si) =>
        [-10, -2, 6].map((lz, li) => (
          <group key={`${si}-${li}`} position={[lx, getSydneyGroundH(lx, lz), lz]}>
            <mesh position={[0, 1.6, 0]} castShadow>
              <cylinderGeometry args={[0.055, 0.095, 3.2, 10]} />
              <meshStandardMaterial color="#263b32" roughness={0.48} metalness={0.62} />
            </mesh>
            <mesh position={[0, 3.35, 0]}>
              <sphereGeometry args={[0.2, 12, 10]} />
              <meshStandardMaterial
                color="#fff9e6"
                emissive="#ffcb70"
                emissiveIntensity={0.5 + lit * 2.4}
                toneMapped={false}
              />
            </mesh>
            {li === 1 && lit > 0.1 && (
              <pointLight position={[0, 3.3, 0]} color="#ffcf78" intensity={lit * 4.5} distance={13} decay={1.6} />
            )}
          </group>
        ))
      )}

      {/* 路边木长椅 */}
      <group
        position={[3.9, getSydneyGroundH(3.9, 1.4), 1.4]}
        rotation={[0, -Math.PI / 2, 0]}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          onInteract([3.9, 1.2, 1.4], '坐在蓝花楹树下的长椅上吹海港晚风 💜', [0xa98bfa, 0xe6dcff]);
        }}
      >
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.75, 0.08, 0.56]} />
          <meshStandardMaterial map={textures.woodPBR.map} roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.82, -0.24]} rotation={[-0.18, 0, 0]} castShadow>
          <boxGeometry args={[1.75, 0.48, 0.07]} />
          <meshStandardMaterial map={textures.woodPBR.map} roughness={0.8} />
        </mesh>
        {[-0.72, 0.72].map((bx, bi) => (
          <mesh key={bi} position={[bx, 0.24, 0]} castShadow>
            <boxGeometry args={[0.08, 0.48, 0.52]} />
            <meshStandardMaterial color="#26302d" roughness={0.5} metalness={0.6} />
          </mesh>
        ))}
      </group>

      {/* 经典复古红邮筒 */}
      <group position={[-3.7, getSydneyGroundH(-3.7, 2.2), 2.2]}>
        <mesh position={[0, 0.62, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.26, 1.24, 16]} />
          <meshStandardMaterial color="#b82e2e" roughness={0.42} metalness={0.22} />
        </mesh>
        <mesh position={[0, 1.28, 0]} castShadow>
          <sphereGeometry args={[0.25, 16, 10]} />
          <meshStandardMaterial color="#b82e2e" roughness={0.42} metalness={0.22} />
        </mesh>
      </group>

      {/* 远景悉尼海港 1024px 镜面水面 + 海港大桥标志性剪影 */}
      <mesh position={[0, -0.55, -34]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[130, 34]} />
        {quality === 'cinema' ? (
          <MeshReflectorMaterial
            blur={[140, 50]}
            resolution={1024}
            mixBlur={0.78}
            mixStrength={1.9}
            roughness={0.16}
            color={harbourCol}
            metalness={0.12}
            mirror={0.78}
            normalMap={textures.waterNormalTex}
            normalScale={new THREE.Vector2(0.08, 0.08)}
          />
        ) : (
          <meshStandardMaterial color={harbourCol} roughness={0.24} metalness={0.18} />
        )}
      </mesh>
      {/* 海港大桥桥面、双钢拱与砂岩桥塔 */}
      <mesh position={[0, 2.1, -36]}>
        <boxGeometry args={[48, 0.42, 1.2]} />
        <meshStandardMaterial color="#586270" roughness={0.7} metalness={0.45} />
      </mesh>
      <mesh geometry={bridgeArchUpper}>
        <meshStandardMaterial color="#626d7d" roughness={0.65} metalness={0.5} />
      </mesh>
      <mesh geometry={bridgeArchLower}>
        <meshStandardMaterial color="#626d7d" roughness={0.65} metalness={0.5} />
      </mesh>
      {[-18.5, 18.5].map((px, i) => (
        <mesh key={i} position={[px, 4.4, -36]}>
          <boxGeometry args={[2.1, 8.8, 2.2]} />
          <meshStandardMaterial map={sandstoneTex} roughness={0.86} color="#ccb99a" />
        </mesh>
      ))}
    </group>
  );
}
