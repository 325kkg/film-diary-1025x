import { type MutableRefObject, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { QualityTier } from '../types';
import { getGroundH, makeRng, streamZ } from './terrain';

interface GrassFieldProps {
  quality: QualityTier;
  petPosRef: MutableRefObject<THREE.Vector3>;
}

/** 构造 3 叶自然弯曲外展的柔软草簇（非单根针刺，根部与地表绿完美衔接） */
function buildSoftGrassTuftGeo() {
  const P: number[] = [];
  const N: number[] = [];
  const C: number[] = [];

  const cRoot = new THREE.Color('#5d9647');
  const cMid = new THREE.Color('#77b558');
  const cTip = new THREE.Color('#b6de7c');
  const tmp = new THREE.Color();

  const blades = [
    { rotY: 0, lean: 0.16, h: 0.34, w: 0.082 },
    { rotY: 2.15, lean: 0.2, h: 0.29, w: 0.075 },
    { rotY: 4.25, lean: 0.18, h: 0.26, w: 0.072 },
  ];

  const segs = 3;
  for (const b of blades) {
    const cosY = Math.cos(b.rotY);
    const sinY = Math.sin(b.rotY);

    const ringPts: [THREE.Vector3, THREE.Vector3, THREE.Color][] = [];
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const halfW = (b.w * 0.5) * Math.pow(1 - u, 0.85);
      const y = b.h * u;
      const bend = b.lean * u * u;
      const lx = -halfW;
      const rx = halfW;

      const pL = new THREE.Vector3(lx * cosY + bend * sinY, y, -lx * sinY + bend * cosY);
      const pR = new THREE.Vector3(rx * cosY + bend * sinY, y, -rx * sinY + bend * cosY);

      if (u < 0.5) tmp.copy(cRoot).lerp(cMid, u * 2);
      else tmp.copy(cMid).lerp(cTip, (u - 0.5) * 2);
      ringPts.push([pL, pR, tmp.clone()]);
    }

    for (let s = 0; s < segs; s++) {
      const [aL, aR, colA] = ringPts[s];
      const [bL, bR, colB] = ringPts[s + 1];
      // 统一朝上的柔和法线，消除草丛生硬黑面
      const pushV = (v: THREE.Vector3, col: THREE.Color) => {
        P.push(v.x, v.y, v.z);
        N.push(sinY * 0.25, 0.94, cosY * 0.25);
        C.push(col.r, col.g, col.b);
      };
      pushV(aL, colA);
      pushV(aR, colA);
      pushV(bL, colB);
      pushV(aR, colA);
      pushV(bR, colB);
      pushV(bL, colB);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return geo;
}

export function GrassField({ quality, petPosRef }: GrassFieldProps) {
  const tuftGeo = useMemo(() => buildSoftGrassTuftGeo(), []);
  const maxCount = quality === 'cinema' ? 6800 : 2800; // 每簇含 3 片柔叶 = 最高 20,400 片草叶

  const windUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPetPos: { value: new THREE.Vector3(0.2, 0, 3.0) },
    }),
    []
  );

  const grassMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.84,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    m.customProgramCacheKey = () => 'sakura-soft-tuft-grass-v3';
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = windUniforms.uTime;
      sh.uniforms.uPetPos = windUniforms.uPetPos;
      sh.vertexShader =
        `uniform float uTime;
uniform vec3 uPetPos;
` +
        sh.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
           vec3 _wOrigin = instanceMatrix[3].xyz;
           float _hMask = clamp(position.y / 0.34, 0.0, 1.0);
           float _bend = _hMask * _hMask;
           float _gust = sin(uTime * 1.9 + _wOrigin.x * 0.45 + _wOrigin.z * 0.38) * 0.10
                       + cos(uTime * 3.1 + _wOrigin.z * 0.8) * 0.04;
           transformed.x += _gust * _bend;
           transformed.z += sin(uTime * 1.5 + _wOrigin.x * 0.5) * 0.05 * _bend;
           // 康康走过时不仅向四周拨开，还顺势压低草叶高度，彻底杜绝穿模
           vec2 _toPet = _wOrigin.xz - uPetPos.xz;
           float _pDist = length(_toPet);
           if (_pDist < 1.25 && _pDist > 0.001) {
             float _t = smoothstep(0.35, 1.25, _pDist);
             transformed.y *= mix(0.22, 1.0, _t);
             float _push = (1.0 - _t) * 0.38 * _bend;
             vec2 _dir = normalize(_toPet);
             transformed.x += _dir.x * _push;
             transformed.z += _dir.y * _push;
           }
           #endif`
        );
    };
    return m;
  }, [windUniforms]);

  const { matrices, colors, flowerEntries, fallenPetals } = useMemo(() => {
    const rng = makeRng(202605);
    const mats: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    const flw: { mat: THREE.Matrix4; color: THREE.Color }[] = [];
    const pet: { mat: THREE.Matrix4; color: THREE.Color }[] = [];
    const dm = new THREE.Object3D();

    const tintA = new THREE.Color('#ffffff');
    const tintB = new THREE.Color('#eef7df');
    const tintC = new THREE.Color('#dfeccd');
    const flowerPalette = ['#ff9ebb', '#fff9e6', '#d9c2ff', '#ffe285'].map((c) => new THREE.Color(c));
    const petalPalette = ['#ff9ec0', '#ffb7cf', '#ffd1e0', '#ffeaf1'].map((c) => new THREE.Color(c));

    let attempts = 0;
    while (mats.length < 6800 && attempts < 24000) {
      attempts++;
      const r = Math.pow(rng(), 0.56) * 18.8;
      const a = rng() * Math.PI * 2;
      const gx = Math.cos(a) * r;
      const gz = Math.sin(a) * r;

      // 避开溪流河道、石阶参道与红拱桥出入口
      if (Math.abs(gz - streamZ(gx)) < 2.2) continue;
      if (Math.abs(gx) < 1.45 && gz < -2.3 && gz > -28) continue;
      if (Math.abs(gx) < 1.35 && Math.abs(gz - streamZ(0)) < 3.1) continue;

      const gy = getGroundH(gx, gz);
      const scaleH = 0.65 + rng() * 0.65;
      const scaleW = 0.85 + rng() * 0.48;
      dm.position.set(gx, gy - 0.02, gz);
      dm.rotation.set((rng() - 0.5) * 0.16, rng() * Math.PI * 2, (rng() - 0.5) * 0.16);
      dm.scale.set(scaleW, scaleH, scaleW);
      dm.updateMatrix();
      mats.push(dm.matrix.clone());
      const pick = rng();
      cols.push(pick < 0.55 ? tintA : pick < 0.82 ? tintB : tintC);

      if (flw.length < 240 && rng() < 0.04) {
        dm.position.set(gx, gy + 0.18 * scaleH, gz);
        dm.rotation.set((rng() - 0.5) * 0.25, rng() * 6.28, (rng() - 0.5) * 0.25);
        dm.scale.setScalar(0.65 + rng() * 0.45);
        dm.updateMatrix();
        flw.push({ mat: dm.matrix.clone(), color: flowerPalette[flw.length % flowerPalette.length] });
      }
    }

    // 树下自然落樱地毯（集中在新树位周围）
    const treeRoots: [number, number][] = [
      [-5.8, -2.5],
      [5.8, -2.8],
      [-6.2, 3.0],
      [6.2, 2.8],
      [-4.4, -6.8],
      [4.6, -6.8],
    ];
    for (let i = 0; i < 380; i++) {
      const [tx, tz] = treeRoots[i % treeRoots.length];
      const ang = rng() * Math.PI * 2;
      const dist = 0.4 + Math.pow(rng(), 0.65) * 3.4;
      const px = tx + Math.cos(ang) * dist;
      const pz = tz + Math.sin(ang) * dist;
      if (Math.abs(pz - streamZ(px)) < 2.05) continue;
      const py = getGroundH(px, pz) + 0.02;
      dm.position.set(px, py, pz);
      dm.rotation.set(-Math.PI / 2, rng() * 6.28, 0);
      const ps = 0.065 + rng() * 0.06;
      dm.scale.set(ps, ps * 1.25, ps);
      dm.updateMatrix();
      pet.push({ mat: dm.matrix.clone(), color: petalPalette[i % petalPalette.length] });
    }

    return { matrices: mats, colors: cols, flowerEntries: flw, fallenPetals: pet };
  }, []);

  const grassRef = useRef<THREE.InstancedMesh>(null);
  const flowerRef = useRef<THREE.InstancedMesh>(null);
  const carpetRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (grassRef.current) {
      const n = Math.min(maxCount, matrices.length);
      grassRef.current.count = n;
      for (let i = 0; i < n; i++) {
        grassRef.current.setMatrixAt(i, matrices[i]);
        grassRef.current.setColorAt(i, colors[i]);
      }
      grassRef.current.instanceMatrix.needsUpdate = true;
      if (grassRef.current.instanceColor) grassRef.current.instanceColor.needsUpdate = true;
    }
  }, [maxCount, matrices, colors]);

  useEffect(() => {
    if (flowerRef.current) {
      flowerEntries.forEach((f, i) => {
        flowerRef.current!.setMatrixAt(i, f.mat);
        flowerRef.current!.setColorAt(i, f.color);
      });
      flowerRef.current.instanceMatrix.needsUpdate = true;
      if (flowerRef.current.instanceColor) flowerRef.current.instanceColor.needsUpdate = true;
    }
    if (carpetRef.current) {
      fallenPetals.forEach((p, i) => {
        carpetRef.current!.setMatrixAt(i, p.mat);
        carpetRef.current!.setColorAt(i, p.color);
      });
      carpetRef.current.instanceMatrix.needsUpdate = true;
      if (carpetRef.current.instanceColor) carpetRef.current.instanceColor.needsUpdate = true;
    }
  }, [flowerEntries, fallenPetals]);

  useFrame((state) => {
    windUniforms.uTime.value = state.clock.elapsedTime;
    windUniforms.uPetPos.value.copy(petPosRef.current);
  });

  return (
    <group>
      <instancedMesh ref={grassRef} args={[tuftGeo, grassMat, matrices.length]} receiveShadow frustumCulled={false} />

      <instancedMesh ref={flowerRef} args={[undefined, undefined, flowerEntries.length]} frustumCulled={false}>
        <circleGeometry args={[0.058, 5]} />
        <meshStandardMaterial roughness={0.72} side={THREE.DoubleSide} />
      </instancedMesh>

      <instancedMesh ref={carpetRef} args={[undefined, undefined, fallenPetals.length]} frustumCulled={false}>
        <circleGeometry args={[1, 6]} />
        <meshStandardMaterial roughness={0.85} side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
}
