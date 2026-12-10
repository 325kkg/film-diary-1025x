import { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { PetalBurstEvent, QualityTier } from '../types';
import type { SceneTextureBundle } from './textures';
import { getGroundH, makeRng, streamZ } from './terrain';

const SAKURA_TINTS = ['#ffffff', '#fff7fa', '#ffedf4', '#ffe3ee', '#fffafc'];

interface BranchNode {
  pos: THREE.Vector3;
  lobeCenter: THREE.Vector3;
  radius: number;
}

interface TreeSkeleton {
  geo: THREE.BufferGeometry;
  nodes: BranchNode[];
  crownCenter: THREE.Vector3;
}

/** 构造枝繁叶茂的多层樱花老树骨架（7 根高低错落主枝 + 14 根二级枝杈 + 顶部主冠 = 24 个花簇锚点） */
function buildBranchTreeSkeleton(leanDir: number): TreeSkeleton {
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
      new THREE.Vector3(0, -0.18, 0),
      new THREE.Vector3(0.28 * leanDir, 1.3, -0.12),
      new THREE.Vector3(-0.14 * leanDir, 2.75, 0.16),
      new THREE.Vector3(0.14 * leanDir, 4.0, -0.06),
    ],
    0.32,
    0.095,
    14,
    16
  );

  for (let r = 0; r < 3; r++) {
    const a = (r / 3) * Math.PI * 2 + 0.4;
    addTube(
      [
        trunk.getPoint(0.08),
        new THREE.Vector3(Math.cos(a) * 0.44, 0.1, Math.sin(a) * 0.44),
        new THREE.Vector3(Math.cos(a) * 0.86, -0.14, Math.sin(a) * 0.86),
      ],
      0.14,
      0.035,
      5,
      8
    );
  }

  // 树冠顶部丰满主穹顶锚点
  const topTip = trunk.getPoint(1.0);
  nodes.push({
    pos: topTip.clone().add(new THREE.Vector3(0, 0.52, 0)),
    lobeCenter: topTip.clone().add(new THREE.Vector3(0, 0.42, 0)),
    radius: 1.42,
  });
  nodes.push({
    pos: trunk.getPoint(0.82).add(new THREE.Vector3(0, 0.28, 0)),
    lobeCenter: topTip.clone(),
    radius: 1.22,
  });

  // 7 根高低错落主枝（下层舒展华盖 + 中上层丰满枝冠）+ 14 根细二级枝杈
  for (let b = 0; b < 7; b++) {
    const tier = b / 6;
    const p0 = trunk.getPoint(0.42 + tier * 0.54);
    const ang = (b / 7) * Math.PI * 2 + 0.35 * leanDir + (b % 2) * 0.18;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const perpX = -dz;
    const perpZ = dx;
    const twist = (b % 2 === 0 ? 1 : -1) * 0.26;
    const reach = 2.45 - tier * 0.55;
    const rise = 1.05 + tier * 0.42;

    const limb = addTube(
      [
        p0,
        new THREE.Vector3(p0.x + dx * reach * 0.5 + perpX * twist, p0.y + rise * 0.62, p0.z + dz * reach * 0.5 + perpZ * twist),
        new THREE.Vector3(p0.x + dx * reach, p0.y + rise, p0.z + dz * reach),
      ],
      0.105 - tier * 0.02,
      0.015,
      8,
      10
    );

    const lobeCenter = limb.getPoint(0.9);
    nodes.push({ pos: limb.getPoint(0.68), lobeCenter, radius: 1.08 });
    nodes.push({ pos: limb.getPoint(1.0), lobeCenter, radius: 1.24 });

    for (const side of [-1, 1]) {
      const sp0 = limb.getPoint(0.38 + (side > 0 ? 0.34 : 0.14));
      const sang = ang + side * 0.66;
      const subLen = 0.88 - tier * 0.16;
      const sub = addTube(
        [
          sp0,
          new THREE.Vector3(sp0.x + Math.cos(sang) * subLen, sp0.y + 0.38, sp0.z + Math.sin(sang) * subLen),
        ],
        0.036,
        0.008,
        5,
        8
      );
      nodes.push({ pos: sub.getPoint(0.92), lobeCenter, radius: 0.98 });
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.setIndex(I);
  return { geo, nodes, crownCenter: new THREE.Vector3(0.08 * leanDir, 4.35, 0) };
}

/**
 * 100% 真 3D 精雕繁茂花束（每束含 14 朵立体碗状缺刻 5 瓣樱花 + 5 片 V 形折痕 3D 嫩叶 + 4 颗尖水滴花苞）
 */
function build3DSculptedBouquetGeo() {
  const rng = makeRng(8849);
  const P: number[] = [];
  const N: number[] = [];
  const C: number[] = [];

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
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
    softOutwardDir: THREE.Vector3
  ) => {
    e1.subVectors(p1, p0);
    e2.subVectors(p2, p0);
    fN.crossVectors(e1, e2).normalize();
    fN.lerp(softOutwardDir, 0.42).normalize();

    P.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
    N.push(fN.x, fN.y, fN.z, fN.x, fN.y, fN.z, fN.x, fN.y, fN.z);
    C.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b, c2.r, c2.g, c2.b);
  };

  const cHeart = new THREE.Color('#e06490');
  const cMidPal = ['#ffb8d2', '#ffc6db', '#ffaec9', '#ffd2e3'].map((c) => new THREE.Color(c));
  const cTip = new THREE.Color('#fff9fb');

  const cLeafBase = new THREE.Color('#5a9440');
  const cLeafMid = new THREE.Color('#7eb852');
  const cLeafTip = new THREE.Color('#b6d66e');

  const cBudBase = new THREE.Color('#c44d78');
  const cBudTip = new THREE.Color('#ffbfd6');

  // 1. 14 朵饱满真 3D 碗状 5 瓣樱花
  const numFlowers = 14;
  for (let f = 0; f < numFlowers; f++) {
    const phi = Math.acos(1 - 2 * ((f + 0.5) / numFlowers));
    const theta = Math.PI * (1 + Math.sqrt(5)) * f + rng() * 0.4;
    const rad = f < 2 ? 0.06 + rng() * 0.05 : 0.16 + rng() * 0.18;

    const fx = Math.sin(phi) * Math.cos(theta) * rad;
    const fy = Math.cos(phi) * rad * 0.82;
    const fz = Math.sin(phi) * Math.sin(theta) * rad;

    const center = new THREE.Vector3(fx, fy, fz);
    const outDir = center.clone().add(new THREE.Vector3(0, 0.16, 0)).normalize();

    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), outDir);
    const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
    q.multiply(spin);

    const flowerR = 0.082 + rng() * 0.036;
    const cMid = cMidPal[f % cMidPal.length];

    const toWorld = (lx: number, ly: number, lz: number) =>
      new THREE.Vector3(lx, ly, lz).applyQuaternion(q).add(center);

    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2;
      const ca = Math.cos(pa);
      const sa = Math.sin(pa);
      const px = -sa;
      const pz = ca;

      const r = flowerR * (0.92 + rng() * 0.16);
      const cup = r * 0.28;

      const pBase = toWorld(ca * r * 0.08, 0, sa * r * 0.08);
      const pMidL = toWorld(ca * r * 0.52 + px * r * 0.35, cup * 0.42, sa * r * 0.52 + pz * r * 0.35);
      const pMidR = toWorld(ca * r * 0.52 - px * r * 0.35, cup * 0.42, sa * r * 0.52 - pz * r * 0.35);
      const pTipL = toWorld(ca * r * 0.98 + px * r * 0.19, cup, sa * r * 0.98 + pz * r * 0.19);
      const pTipR = toWorld(ca * r * 0.98 - px * r * 0.19, cup, sa * r * 0.98 - pz * r * 0.19);
      const pNotch = toWorld(ca * r * 0.81, cup * 0.86, sa * r * 0.81);

      pushTri(pBase, pMidL, pNotch, cHeart, cMid, cMid, outDir);
      pushTri(pBase, pNotch, pMidR, cHeart, cMid, cMid, outDir);
      pushTri(pMidL, pTipL, pNotch, cMid, cTip, cMid, outDir);
      pushTri(pMidR, pNotch, pTipR, cMid, cMid, cTip, outDir);
    }
  }

  // 2. 5 片精致 V 形折痕 3D 初春嫩叶
  for (let l = 0; l < 5; l++) {
    const ang = (l / 5) * Math.PI * 2 + rng() * 0.65;
    const base = new THREE.Vector3(Math.cos(ang) * 0.2, -0.06 + rng() * 0.12, Math.sin(ang) * 0.2);
    const outDir = new THREE.Vector3(Math.cos(ang), 0.3, Math.sin(ang)).normalize();
    const side = new THREE.Vector3(-Math.sin(ang), 0, Math.cos(ang));
    const up = new THREE.Vector3().crossVectors(side, outDir).normalize();

    const len = 0.15 + rng() * 0.055;
    const w = len * 0.35;
    const fold = len * 0.09;

    const p0 = base.clone();
    const pMidC = base.clone().addScaledVector(outDir, len * 0.52).addScaledVector(up, -fold * 0.4);
    const pMidL = base.clone().addScaledVector(outDir, len * 0.48).addScaledVector(side, w).addScaledVector(up, fold);
    const pMidR = base.clone().addScaledVector(outDir, len * 0.48).addScaledVector(side, -w).addScaledVector(up, fold);
    const pTip = base.clone().addScaledVector(outDir, len).addScaledVector(up, -fold * 0.7);

    pushTri(p0, pMidL, pMidC, cLeafBase, cLeafMid, cLeafMid, outDir);
    pushTri(p0, pMidC, pMidR, cLeafBase, cLeafMid, cLeafMid, outDir);
    pushTri(pMidL, pTip, pMidC, cLeafMid, cLeafTip, cLeafMid, outDir);
    pushTri(pMidC, pTip, pMidR, cLeafMid, cLeafTip, cLeafMid, outDir);
  }

  // 3. 4 颗深粉尖水滴花苞
  for (let b = 0; b < 4; b++) {
    const ang = (b / 4) * Math.PI * 2 + 0.75 + rng() * 0.45;
    const base = new THREE.Vector3(Math.cos(ang) * 0.22, 0.04 + rng() * 0.1, Math.sin(ang) * 0.22);
    const outDir = new THREE.Vector3(Math.cos(ang), 0.52, Math.sin(ang)).normalize();
    const side = new THREE.Vector3(-Math.sin(ang), 0, Math.cos(ang));
    const len = 0.072;
    const w = 0.023;

    const p0 = base.clone();
    const pL = base.clone().addScaledVector(outDir, len * 0.45).addScaledVector(side, w);
    const pR = base.clone().addScaledVector(outDir, len * 0.45).addScaledVector(side, -w);
    const pTip = base.clone().addScaledVector(outDir, len);
    vA.copy(p0);
    vB.copy(pL);
    vC.copy(pTip);
    pushTri(vA, vB, vC, cBudBase, cBudTip, cBudTip, outDir);
    pushTri(p0, pTip, pR, cBudBase, cBudTip, cBudTip, outDir);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return geo;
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
  const skelA = useMemo(() => buildBranchTreeSkeleton(1), []);
  const skelB = useMemo(() => buildBranchTreeSkeleton(-1), []);
  const petalGeo = useMemo(() => buildPetalGeo(), []);
  const windUniforms = useMemo(() => ({ uTime: { value: 0 } }), []);

  // 繁茂华盖实例化：每棵近景主树 ~300 束 = 4,200 朵真 3D 樱花 + 1,500 片真 3D 嫩叶，枝繁叶茂不秃顶！
  const { trunkMatsA, trunkMatsB, bouquetGeo, bouquetMats, bouquetCols } = useMemo(() => {
    const rng = makeRng(739);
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
    const outerCount = quality === 'cinema' ? 38 : 24;
    const all: [number, number, number][] = [...core];
    for (let i = 0; i < outerCount; i++) {
      const a = (i / outerCount) * Math.PI * 2 + (rng() - 0.5) * 0.24;
      const rad = 12.8 + rng() * 30;
      const tx = Math.cos(a) * rad;
      const tz = Math.sin(a) * rad;
      if (Math.abs(tz - streamZ(tx)) < 3.8 || (Math.abs(tx) < 4.2 && tz < -1 && tz > -36)) continue;
      all.push([tx, tz, 4.8 + rng() * 1.9]);
    }

    const matsA: THREE.Matrix4[] = [];
    const matsB: THREE.Matrix4[] = [];
    const bMats: THREE.Matrix4[] = [];
    const bCols: THREE.Color[] = [];
    const crownAOs: number[] = [];

    const pal = SAKURA_TINTS.map((c) => new THREE.Color(c));
    const dm = new THREE.Object3D();
    const rotYQuat = new THREE.Quaternion();
    const yAxis = new THREE.Vector3(0, 1, 0);
    const tmpPos = new THREE.Vector3();
    const tmpCenter = new THREE.Vector3();

    all.forEach(([tx, tz, ht], idx) => {
      const ty = getGroundH(tx, tz);
      const isCore = idx < core.length;
      const sc = ht / 6.2;
      const treeRotY = rng() * Math.PI * 2;
      const skel = idx % 2 === 0 ? skelA : skelB;

      dm.position.set(tx, ty, tz);
      dm.rotation.set(0, treeRotY, 0);
      dm.scale.set(sc, sc, sc);
      dm.updateMatrix();
      if (idx % 2 === 0) matsA.push(dm.matrix.clone());
      else matsB.push(dm.matrix.clone());

      rotYQuat.setFromAxisAngle(yAxis, treeRotY);
      tmpCenter.copy(skel.crownCenter).applyQuaternion(rotYQuat).multiplyScalar(sc).add(new THREE.Vector3(tx, ty, tz));

      // 核心树 10 束/枝梢 × 30 锚点 = 300 束（4,200 朵 3D 樱花 + 1,500 片 3D 嫩叶），远景树 2 束/枝梢放大尺寸
      const perNode = isCore ? (quality === 'cinema' ? 10 : 5) : 2;

      for (const node of skel.nodes) {
        for (let k = 0; k < perNode; k++) {
          const theta = rng() * Math.PI * 2;
          const phi = Math.acos(2 * rng() - 1);
          const dist = Math.pow(rng(), 0.54) * node.radius * 1.08 * sc;

          const ox = Math.sin(phi) * Math.cos(theta) * dist;
          const oy = Math.cos(phi) * dist * 0.72;
          const oz = Math.sin(phi) * Math.sin(theta) * dist;

          tmpPos
            .copy(node.pos)
            .applyQuaternion(rotYQuat)
            .multiplyScalar(sc)
            .add(new THREE.Vector3(tx + ox, ty + oy, tz + oz));

          const bScale = (isCore ? 1.08 + rng() * 0.48 : 1.75 + rng() * 0.6) * sc;
          dm.position.copy(tmpPos);
          dm.rotation.set((rng() - 0.5) * 1.4, rng() * Math.PI * 2, (rng() - 0.5) * 1.4);
          dm.scale.setScalar(bScale);
          dm.updateMatrix();
          bMats.push(dm.matrix.clone());

          const dCenter = tmpPos.distanceTo(tmpCenter) / (3.3 * sc);
          const hNorm = THREE.MathUtils.clamp((tmpPos.y - (ty + ht * 0.35)) / (ht * 0.62), 0, 1);
          const ao = THREE.MathUtils.clamp(0.58 + dCenter * 0.24 + hNorm * 0.26, 0.56, 1.0);
          crownAOs.push(ao);
          bCols.push(pal[(idx + k) % pal.length]);
        }
      }
    });

    const g = build3DSculptedBouquetGeo();
    g.setAttribute('aCrownAO', new THREE.InstancedBufferAttribute(new Float32Array(crownAOs), 1));
    return { trunkMatsA: matsA, trunkMatsB: matsB, bouquetGeo: g, bouquetMats: bMats, bouquetCols: bCols };
  }, [quality, skelA, skelB]);

  useEffect(() => () => bouquetGeo.dispose(), [bouquetGeo]);

  const bouquetMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    m.customProgramCacheKey = () => 'sakura-3d-sculpted-petals-v9';
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = windUniforms.uTime;
      sh.vertexShader =
        `uniform float uTime;
attribute float aCrownAO;
varying float vCrownAO;
varying vec3 vPetalWPos;
` +
        sh.vertexShader
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
             vCrownAO = aCrownAO;
             #ifdef USE_INSTANCING
             vec3 _bOrg = instanceMatrix[3].xyz;
             float _sway = sin(uTime * 1.75 + _bOrg.x * 0.65 + _bOrg.z * 0.58) * 0.055;
             transformed.x += _sway;
             transformed.z += cos(uTime * 1.45 + _bOrg.y * 0.85) * 0.038;
             #endif`
          )
          .replace(
            '#include <worldpos_vertex>',
            `#include <worldpos_vertex>
             vec4 _wpB = vec4(transformed, 1.0);
             #ifdef USE_INSTANCING
             _wpB = instanceMatrix * _wpB;
             #endif
             vPetalWPos = (modelMatrix * _wpB).xyz;`
          );

      sh.fragmentShader =
        `varying float vCrownAO;
varying vec3 vPetalWPos;
` +
        sh.fragmentShader.replace(
          '#include <dithering_fragment>',
          `vec3 _aoTint = mix(vec3(0.84, 0.66, 0.78), vec3(1.05, 1.03, 1.02), vCrownAO);
           gl_FragColor.rgb *= _aoTint;
           vec3 _vDir = normalize(cameraPosition - vPetalWPos);
           float _rim = pow(1.0 - clamp(abs(dot(normalize(vNormal), _vDir)), 0.0, 1.0), 2.0);
           gl_FragColor.rgb += vec3(0.16, 0.07, 0.11) * (0.28 + _rim * 0.52) * vCrownAO;
           #include <dithering_fragment>`
        );
    };
    return m;
  }, [windUniforms]);

  useEffect(() => () => bouquetMat.dispose(), [bouquetMat]);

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
      bouquetMats.forEach((m, i) => {
        crownRef.current!.setMatrixAt(i, m);
        crownRef.current!.setColorAt(i, bouquetCols[i]);
      });
      crownRef.current.instanceMatrix.needsUpdate = true;
      if (crownRef.current.instanceColor) crownRef.current.instanceColor.needsUpdate = true;
    }
  }, [trunkMatsA, trunkMatsB, bouquetMats, bouquetCols]);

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
    normalScale: new THREE.Vector2(0.72, 0.72),
    roughnessMap: textures.barkPBR.roughnessMap,
    roughness: 0.94,
  };

  return (
    <group>
      <instancedMesh ref={trunkRefA} args={[skelA.geo, undefined, trunkMatsA.length]} castShadow receiveShadow>
        <meshStandardMaterial {...barkMatProps} />
      </instancedMesh>
      <instancedMesh ref={trunkRefB} args={[skelB.geo, undefined, trunkMatsB.length]} castShadow receiveShadow>
        <meshStandardMaterial {...barkMatProps} />
      </instancedMesh>

      {/* 枝繁叶茂 · 100% 真 3D 精雕樱花与嫩叶花束 */}
      <instancedMesh
        ref={crownRef}
        args={[bouquetGeo, bouquetMat, bouquetMats.length]}
        castShadow
        receiveShadow
        frustumCulled={false}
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
