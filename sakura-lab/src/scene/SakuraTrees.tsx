import { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import type { PetalBurstEvent, QualityTier } from '../types';
import type { SceneTextureBundle } from './textures';
import { getGroundH, makeRng, streamZ } from './terrain';

const SAKURA_TINTS = ['#ffffff', '#fff5f8', '#ffebf2', '#ffe0eb', '#fff9fb'];

interface BranchNode {
  pos: THREE.Vector3;
  lobeCenter: THREE.Vector3;
  radius: number;
  isLobeCore?: boolean;
}

interface TreeSkeleton {
  geo: THREE.BufferGeometry;
  nodes: BranchNode[];
  crownCenter: THREE.Vector3;
}

/** 构造自然苍劲弯曲的樱花老树骨架（枝梢长度适中，刚好托起花蓬不穿帮） */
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
      new THREE.Vector3(-0.14 * leanDir, 2.7, 0.16),
      new THREE.Vector3(0.14 * leanDir, 3.85, -0.06),
    ],
    0.31,
    0.095,
    14,
    16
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
      5,
      8
    );
  }

  const topTip = trunk.getPoint(1.0);
  nodes.push({
    pos: topTip.clone().add(new THREE.Vector3(0, 0.55, 0)),
    lobeCenter: topTip.clone().add(new THREE.Vector3(0, 0.45, 0)),
    radius: 1.35,
    isLobeCore: true,
  });

  // 5 根自然扭曲主枝 + 二级枝杈，枝梢刚好藏入花云内层
  for (let b = 0; b < 5; b++) {
    const p0 = trunk.getPoint(0.48 + (b / 5) * 0.45);
    const ang = (b / 5) * Math.PI * 2 + 0.3 * leanDir;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const perpX = -dz;
    const perpZ = dx;
    const twist = (b % 2 === 0 ? 1 : -1) * 0.24;

    const limb = addTube(
      [
        p0,
        new THREE.Vector3(p0.x + dx * 1.05 + perpX * twist, p0.y + 0.68, p0.z + dz * 1.05 + perpZ * twist),
        new THREE.Vector3(p0.x + dx * 2.05, p0.y + 1.12, p0.z + dz * 2.05),
      ],
      0.105,
      0.018,
      8,
      10
    );

    const lobeCenter = limb.getPoint(0.92);
    nodes.push({ pos: limb.getPoint(0.75), lobeCenter, radius: 1.02 });
    nodes.push({ pos: limb.getPoint(1.0), lobeCenter, radius: 1.18, isLobeCore: true });

    for (const side of [-1, 1]) {
      const sp0 = limb.getPoint(0.44 + (side > 0 ? 0.3 : 0.12));
      const sang = ang + side * 0.65;
      const sub = addTube(
        [
          sp0,
          new THREE.Vector3(sp0.x + Math.cos(sang) * 0.78, sp0.y + 0.38, sp0.z + Math.sin(sang) * 0.78),
        ],
        0.038,
        0.01,
        5,
        8
      );
      nodes.push({ pos: sub.getPoint(0.95), lobeCenter, radius: 0.94 });
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.setIndex(I);
  return { geo, nodes, crownCenter: new THREE.Vector3(0.08 * leanDir, 4.25, 0) };
}

/** 柔和雕塑感 3D 体积花蓬内芯（提供真实 3D 体积厚重感并包裹枝梢，绝无中空穿帮） */
function buildOrganicCoreGeo() {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.86 + 0.16 * Math.sin(x * 3.4 + y * 2.7) * Math.cos(z * 3.1);
    pos.setXYZ(i, x * n * 1.15, y * n * 0.76, z * n * 1.15);
  }
  g.computeVertexNormals();
  return g;
}

function buildSprigQuadGeo() {
  const g = new THREE.PlaneGeometry(1, 1, 2, 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, (0.25 - (x * x + y * y)) * 0.18);
  }
  g.computeVertexNormals();
  return g;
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
  const [puffTexA, puffTexB] = useLoader(THREE.TextureLoader, [
    './textures/sakura_puff_a.png',
    './textures/sakura_puff_b.png',
  ]);

  useEffect(() => {
    [puffTexA, puffTexB].forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      t.needsUpdate = true;
    });
  }, [puffTexA, puffTexB]);

  const skelA = useMemo(() => buildBranchTreeSkeleton(1), []);
  const skelB = useMemo(() => buildBranchTreeSkeleton(-1), []);
  const coreCloudGeo = useMemo(() => buildOrganicCoreGeo(), []);
  const petalGeo = useMemo(() => buildPetalGeo(), []);

  const windUniforms = useMemo(() => ({ uTime: { value: 0 } }), []);

  // 双层混合树冠数据：3D 体积核心 + 双套离线手绘笔触樱花云卡片（消除重复感）
  const { trunkMatsA, trunkMatsB, coreMats, sprigGeoA, sprigMatsA, sprigColsA, sprigGeoB, sprigMatsB, sprigColsB } =
    useMemo(() => {
      const rng = makeRng(721);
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
      const outerCount = quality === 'cinema' ? 46 : 30;
      const all: [number, number, number][] = [...core];
      for (let i = 0; i < outerCount; i++) {
        const a = (i / outerCount) * Math.PI * 2 + (rng() - 0.5) * 0.24;
        const rad = 12.8 + rng() * 32;
        const tx = Math.cos(a) * rad;
        const tz = Math.sin(a) * rad;
        if (Math.abs(tz - streamZ(tx)) < 3.8 || (Math.abs(tx) < 4.2 && tz < -1 && tz > -36)) continue;
        all.push([tx, tz, 4.8 + rng() * 1.9]);
      }

      const matsA: THREE.Matrix4[] = [];
      const matsB: THREE.Matrix4[] = [];
      const cMats: THREE.Matrix4[] = [];

      const sMatsA: THREE.Matrix4[] = [];
      const sColsA: THREE.Color[] = [];
      const normsA: number[] = [];
      const aosA: number[] = [];
      const rollsA: number[] = [];

      const sMatsB: THREE.Matrix4[] = [];
      const sColsB: THREE.Color[] = [];
      const normsB: number[] = [];
      const aosB: number[] = [];
      const rollsB: number[] = [];

      const pal = SAKURA_TINTS.map((c) => new THREE.Color(c));
      const dm = new THREE.Object3D();
      const rotYQuat = new THREE.Quaternion();
      const yAxis = new THREE.Vector3(0, 1, 0);
      const tmpPos = new THREE.Vector3();
      const tmpCenter = new THREE.Vector3();
      const tmpLobe = new THREE.Vector3();
      const tmpN1 = new THREE.Vector3();
      const tmpN2 = new THREE.Vector3();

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

        const perNode = isCore ? (quality === 'cinema' ? 8 : 5) : 3;

        for (const node of skel.nodes) {
          tmpLobe.copy(node.lobeCenter).applyQuaternion(rotYQuat).multiplyScalar(sc).add(new THREE.Vector3(tx, ty, tz));

          // 内层 3D 体积核心（仅放在主花团中心，尺寸略小于外层花羽，提供扎实 3D 雕塑光影）
          if (node.isLobeCore) {
            tmpPos.copy(node.pos).applyQuaternion(rotYQuat).multiplyScalar(sc).add(new THREE.Vector3(tx, ty, tz));
            dm.position.copy(tmpPos);
            dm.rotation.set((rng() - 0.5) * 0.4, rng() * 6.28, (rng() - 0.5) * 0.4);
            dm.scale.setScalar(node.radius * 0.62 * sc);
            dm.updateMatrix();
            cMats.push(dm.matrix.clone());
          }

          for (let k = 0; k < perNode; k++) {
            const theta = rng() * Math.PI * 2;
            const phi = Math.acos(2 * rng() - 1);
            const dist = (0.28 + Math.pow(rng(), 0.52) * 0.85) * node.radius * sc;

            const ox = Math.sin(phi) * Math.cos(theta) * dist;
            const oy = Math.cos(phi) * dist * 0.72;
            const oz = Math.sin(phi) * Math.sin(theta) * dist;

            tmpPos
              .copy(node.pos)
              .applyQuaternion(rotYQuat)
              .multiplyScalar(sc)
              .add(new THREE.Vector3(tx + ox, ty + oy, tz + oz));

            const cardScale = (isCore ? 0.86 + rng() * 0.48 : 1.15 + rng() * 0.62) * sc;
            dm.position.copy(tmpPos);
            dm.rotation.set(0, 0, 0);
            dm.scale.setScalar(cardScale);
            dm.updateMatrix();

            tmpN1.copy(tmpPos).sub(tmpCenter);
            tmpN1.y += 0.55 * sc;
            tmpN1.normalize();
            tmpN2.copy(tmpPos).sub(tmpLobe).normalize();
            tmpN1.lerp(tmpN2, 0.35).normalize();

            const dCenter = tmpPos.distanceTo(tmpCenter) / (3.1 * sc);
            const hNorm = THREE.MathUtils.clamp((tmpPos.y - (ty + ht * 0.36)) / (ht * 0.58), 0, 1);
            const ao = THREE.MathUtils.clamp(0.58 + dCenter * 0.22 + hNorm * 0.26, 0.56, 1.0);
            const roll = rng() * Math.PI * 2;
            const col = pal[(idx + k) % pal.length];

            if ((idx + k) % 2 === 0) {
              sMatsA.push(dm.matrix.clone());
              sColsA.push(col);
              normsA.push(tmpN1.x, tmpN1.y, tmpN1.z);
              aosA.push(ao);
              rollsA.push(roll);
            } else {
              sMatsB.push(dm.matrix.clone());
              sColsB.push(col);
              normsB.push(tmpN1.x, tmpN1.y, tmpN1.z);
              aosB.push(ao);
              rollsB.push(roll);
            }
          }
        }
      });

      const gA = buildSprigQuadGeo();
      gA.setAttribute('aCrownNormal', new THREE.InstancedBufferAttribute(new Float32Array(normsA), 3));
      gA.setAttribute('aCrownAO', new THREE.InstancedBufferAttribute(new Float32Array(aosA), 1));
      gA.setAttribute('aRoll', new THREE.InstancedBufferAttribute(new Float32Array(rollsA), 1));

      const gB = buildSprigQuadGeo();
      gB.setAttribute('aCrownNormal', new THREE.InstancedBufferAttribute(new Float32Array(normsB), 3));
      gB.setAttribute('aCrownAO', new THREE.InstancedBufferAttribute(new Float32Array(aosB), 1));
      gB.setAttribute('aRoll', new THREE.InstancedBufferAttribute(new Float32Array(rollsB), 1));

      return {
        trunkMatsA: matsA,
        trunkMatsB: matsB,
        coreMats: cMats,
        sprigGeoA: gA,
        sprigMatsA: sMatsA,
        sprigColsA: sColsA,
        sprigGeoB: gB,
        sprigMatsB: sMatsB,
        sprigColsB: sColsB,
      };
    }, [quality, skelA, skelB]);

  useEffect(() => {
    return () => {
      sprigGeoA.dispose();
      sprigGeoB.dispose();
    };
  }, [sprigGeoA, sprigGeoB]);

  // 动漫电影级三段冷暖光影材质构造器（顶面奶油白 -> 中调樱粉 -> 暗腔暖紫玫）
  const { matA, depthMatA, matB, depthMatB, coreMat } = useMemo(() => {
    const injectBillboardVertex = (vertexShader: string, isStandard: boolean) => {
      const header = isStandard
        ? `uniform float uTime;
attribute vec3 aCrownNormal;
attribute float aCrownAO;
attribute float aRoll;
varying vec3 vCardWPos;
varying vec3 vWorldNorm;
varying float vCrownAO;
`
        : `uniform float uTime;
attribute float aRoll;
`;

      let vs = header + vertexShader;
      if (isStandard) {
        vs = vs.replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           objectNormal = normalize(aCrownNormal);
           vCrownAO = aCrownAO;`
        );
      }

      vs = vs.replace(
        '#include <project_vertex>',
        `vec4 mvPosition = vec4( transformed, 1.0 );
         #ifdef USE_INSTANCING
           vec3 _instPos = instanceMatrix[3].xyz;
           float _instScale = length(instanceMatrix[0].xyz);
           float _wind = sin(uTime * 1.7 + _instPos.x * 0.68 + _instPos.z * 0.62) * 0.08;
           float _ang = aRoll + _wind * 1.25;
           float _cR = cos(_ang);
           float _sR = sin(_ang);
           vec2 _rotXY = vec2(transformed.x * _cR - transformed.y * _sR, transformed.x * _sR + transformed.y * _cR);
           vec4 _centerWorld = modelMatrix * vec4(_instPos, 1.0);
           _centerWorld.x += _wind * 0.85;
           _centerWorld.z += cos(uTime * 1.35 + _instPos.y * 0.85) * 0.05;
           mvPosition = viewMatrix * _centerWorld;
           mvPosition.xy += _rotXY * _instScale;
           mvPosition.z += transformed.z * _instScale;
         #else
           mvPosition = modelViewMatrix * mvPosition;
         #endif
         gl_Position = projectionMatrix * mvPosition;`
      );

      if (isStandard) {
        vs = vs.replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           #ifdef USE_INSTANCING
             vCardWPos = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
             vWorldNorm = normalize(mat3(modelMatrix) * aCrownNormal);
           #else
             vCardWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
             vWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
           #endif`
        );
      }
      return vs;
    };

    const makePair = (tex: THREE.Texture, key: string) => {
      const m = new THREE.MeshStandardMaterial({
        map: tex,
        alphaTest: 0.36,
        roughness: 0.86,
        metalness: 0,
        side: THREE.DoubleSide,
      });
      m.customProgramCacheKey = () => `sakura-painterly-v7-${key}`;
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = windUniforms.uTime;
        sh.vertexShader = injectBillboardVertex(sh.vertexShader, true);
        sh.fragmentShader =
          `varying vec3 vCardWPos;
varying vec3 vWorldNorm;
varying float vCrownAO;
` +
          sh.fragmentShader.replace(
            '#include <dithering_fragment>',
            `// 动漫电影级三段色温分离：内腔暖紫玫、向阳奶油樱白
             vec3 _innerTint = mix(vec3(0.86, 0.66, 0.78), vec3(1.06, 1.03, 1.02), vCrownAO);
             gl_FragColor.rgb *= _innerTint;
             vec3 _vDir = normalize(cameraPosition - vCardWPos);
             float _up = clamp(vWorldNorm.y * 0.5 + 0.5, 0.0, 1.0);
             float _rim = pow(1.0 - clamp(abs(dot(normalize(vWorldNorm), _vDir)), 0.0, 1.0), 2.1);
             gl_FragColor.rgb += vec3(0.20, 0.08, 0.12) * (_up * 0.45 + _rim * 0.48) * vCrownAO;
             #include <dithering_fragment>`
          );
      };

      const dmMat = new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        map: tex,
        alphaTest: 0.45,
      });
      dmMat.customProgramCacheKey = () => `sakura-painterly-depth-v7-${key}`;
      dmMat.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = windUniforms.uTime;
        sh.vertexShader = injectBillboardVertex(sh.vertexShader, false);
      };
      return { m, dmMat };
    };

    const pA = makePair(puffTexA, 'A');
    const pB = makePair(puffTexB, 'B');

    // 内层柔和 3D 体积核心材质（柔和暖粉紫，绝不发黑）
    const cMat = new THREE.MeshStandardMaterial({
      color: '#f2adc6',
      roughness: 0.94,
      metalness: 0,
    });
    return { matA: pA.m, depthMatA: pA.dmMat, matB: pB.m, depthMatB: pB.dmMat, coreMat: cMat };
  }, [puffTexA, puffTexB, windUniforms]);

  useEffect(() => {
    return () => {
      matA.dispose();
      depthMatA.dispose();
      matB.dispose();
      depthMatB.dispose();
      coreMat.dispose();
    };
  }, [matA, depthMatA, matB, depthMatB, coreMat]);

  const trunkRefA = useRef<THREE.InstancedMesh>(null);
  const trunkRefB = useRef<THREE.InstancedMesh>(null);
  const coreCloudRef = useRef<THREE.InstancedMesh>(null);
  const crownRefA = useRef<THREE.InstancedMesh>(null);
  const crownRefB = useRef<THREE.InstancedMesh>(null);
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
    if (coreCloudRef.current) {
      coreMats.forEach((m, i) => coreCloudRef.current!.setMatrixAt(i, m));
      coreCloudRef.current.instanceMatrix.needsUpdate = true;
    }
    if (crownRefA.current) {
      sprigMatsA.forEach((m, i) => {
        crownRefA.current!.setMatrixAt(i, m);
        crownRefA.current!.setColorAt(i, sprigColsA[i]);
      });
      crownRefA.current.instanceMatrix.needsUpdate = true;
      if (crownRefA.current.instanceColor) crownRefA.current.instanceColor.needsUpdate = true;
    }
    if (crownRefB.current) {
      sprigMatsB.forEach((m, i) => {
        crownRefB.current!.setMatrixAt(i, m);
        crownRefB.current!.setColorAt(i, sprigColsB[i]);
      });
      crownRefB.current.instanceMatrix.needsUpdate = true;
      if (crownRefB.current.instanceColor) crownRefB.current.instanceColor.needsUpdate = true;
    }
  }, [trunkMatsA, trunkMatsB, coreMats, sprigMatsA, sprigColsA, sprigMatsB, sprigColsB]);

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

      {/* 内层 3D 体积樱花蓬核（赋予饱满雕塑体积与枝梢自然包裹） */}
      <instancedMesh ref={coreCloudRef} args={[coreCloudGeo, coreMat, coreMats.length]} receiveShadow />

      {/* 外层双套手绘水彩笔触樱花云团 */}
      <instancedMesh
        ref={crownRefA}
        args={[sprigGeoA, matA, sprigMatsA.length]}
        customDepthMaterial={depthMatA}
        castShadow
        receiveShadow
        frustumCulled={false}
        onClick={handleCrownClick}
      />
      <instancedMesh
        ref={crownRefB}
        args={[sprigGeoB, matB, sprigMatsB.length]}
        customDepthMaterial={depthMatB}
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
