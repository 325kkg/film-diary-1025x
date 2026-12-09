import { type MutableRefObject, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { QualityTier } from '../types';
import type { SceneTextureBundle } from './textures';
import { getGroundH, getGroundNormal, makeRng, streamZ } from './terrain';

interface GrassFieldProps {
  quality: QualityTier;
  textures: SceneTextureBundle;
  petPosRef: MutableRefObject<THREE.Vector3>;
}

/** 柔韧细长 5 段弧形 3 叶草簇（平滑渐变根色、柔韧叶尖，彻底告别宽硬折纸与黑背） */
function buildSoftGrassTuftGeo() {
  const P: number[] = [];
  const N: number[] = [];
  const C: number[] = [];

  const cRoot = new THREE.Color('#6da34e');
  const cMid = new THREE.Color('#8bc45f');
  const cTip = new THREE.Color('#c7e888');
  const tmp = new THREE.Color();

  const blades = [
    { rotY: 0, lean: 0.16, h: 0.28, w: 0.056 },
    { rotY: 2.1, lean: 0.19, h: 0.24, w: 0.052 },
    { rotY: 4.2, lean: 0.17, h: 0.21, w: 0.048 },
  ];

  const segs = 5;
  for (const b of blades) {
    const cosY = Math.cos(b.rotY);
    const sinY = Math.sin(b.rotY);

    const ringPts: [THREE.Vector3, THREE.Vector3, THREE.Color][] = [];
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const halfW = b.w * 0.5 * Math.pow(1 - u, 0.9);
      const y = b.h * u;
      const bend = b.lean * u * u;
      const lx = -halfW;
      const rx = halfW;

      const pL = new THREE.Vector3(lx * cosY + bend * sinY, y, -lx * sinY + bend * cosY);
      const pR = new THREE.Vector3(rx * cosY + bend * sinY, y, -rx * sinY + bend * cosY);

      if (u < 0.48) tmp.copy(cRoot).lerp(cMid, u / 0.48);
      else tmp.copy(cMid).lerp(cTip, (u - 0.48) / 0.52);
      ringPts.push([pL, pR, tmp.clone()]);
    }

    for (let s = 0; s < segs; s++) {
      const [aL, aR, colA] = ringPts[s];
      const [bL, bR, colB] = ringPts[s + 1];
      const pushV = (v: THREE.Vector3, col: THREE.Color) => {
        P.push(v.x, v.y, v.z);
        N.push(0, 1, 0);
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

/** 真实带 V 形缺刻与柔和弧度的樱花花瓣几何体（替代 6 边形硬边塑料片） */
function buildNotchedPetalGeo() {
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.55);
  sh.bezierCurveTo(0.45, -0.35, 0.52, 0.25, 0.16, 0.55);
  sh.lineTo(0, 0.36);
  sh.lineTo(-0.16, 0.55);
  sh.bezierCurveTo(-0.52, 0.25, -0.45, -0.35, 0, -0.55);
  const g = new THREE.ShapeGeometry(sh, 5);
  g.rotateX(-Math.PI / 2); // 水平平放于 XZ 平面，法线朝 +Y
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, (x * x + z * z) * 0.08);
  }
  g.computeVertexNormals();
  return g;
}

/** 多层交叉植物学灌木叶簇几何体（配合 shrubLeafTex 彻底告别绿色橡皮泥球） */
function buildLeafyShrubGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const cards: [number, number, number, number, number, number, number][] = [
    // [ox, oy, oz, rx, ry, rz, s]
    [0, 0.34, 0, -0.25, 0.0, 0.15, 0.92],
    [0.24, 0.26, 0.18, 0.45, 0.5, -0.2, 0.78],
    [-0.26, 0.26, 0.16, 0.48, 2.0, 0.2, 0.76],
    [-0.18, 0.26, -0.24, 0.46, 3.6, -0.2, 0.78],
    [0.22, 0.27, -0.2, 0.42, 5.1, 0.2, 0.75],
    [0, 0.46, 0.05, -0.55, 1.2, 0.1, 0.68],
  ];
  for (const [ox, oy, oz, rx, ry, rz, s] of cards) {
    const p = new THREE.PlaneGeometry(s, s, 2, 2);
    const pos = p.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      pos.setZ(i, (0.2 - (x * x + y * y)) * 0.22);
    }
    p.rotateX(rx);
    p.rotateY(ry);
    p.rotateZ(rz);
    p.translate(ox, oy, oz);
    parts.push(p.toNonIndexed());
  }
  const total = parts.reduce((acc, g) => acc + g.attributes.position.count, 0);
  const P = new Float32Array(total * 3);
  const N = new Float32Array(total * 3);
  const U = new Float32Array(total * 2);
  let off = 0;
  for (const g of parts) {
    const cnt = g.attributes.position.count;
    const pa = g.attributes.position.array as Float32Array;
    const ua = g.attributes.uv.array as Float32Array;
    P.set(pa, off * 3);
    U.set(ua, off * 2);
    for (let i = 0; i < cnt; i++) {
      const vx = pa[i * 3];
      const vy = pa[i * 3 + 1] + 0.18;
      const vz = pa[i * 3 + 2];
      const l = Math.hypot(vx, vy, vz) || 1;
      N[(off + i) * 3] = vx / l;
      N[(off + i) * 3 + 1] = vy / l;
      N[(off + i) * 3 + 2] = vz / l;
    }
    off += cnt;
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(P, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  return merged;
}

export function GrassField({ quality, textures, petPosRef }: GrassFieldProps) {
  const tuftGeo = useMemo(() => buildSoftGrassTuftGeo(), []);
  const petalGeo = useMemo(() => buildNotchedPetalGeo(), []);
  const shrubGeo = useMemo(() => buildLeafyShrubGeo(), []);
  const maxCount = quality === 'cinema' ? 7600 : 3200;

  const windUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPetPos: { value: new THREE.Vector3(0.2, 0, 3.0) },
    }),
    []
  );

  // 透光柔绿草叶着色器：强制双面保持柔和阳面光照，杜绝草叶背面发黑发灰
  const grassMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    m.customProgramCacheKey = () => 'sakura-velvet-grass-v6';
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = windUniforms.uTime;
      sh.uniforms.uPetPos = windUniforms.uPetPos;
      sh.vertexShader =
        `uniform float uTime;
uniform vec3 uPetPos;
varying float vBladeTip;
` +
        sh.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float _hMask = clamp(position.y / 0.28, 0.0, 1.0);
           vBladeTip = _hMask;
           #ifdef USE_INSTANCING
           vec3 _wOrigin = instanceMatrix[3].xyz;
           float _bend = _hMask * _hMask;
           float _gust = sin(uTime * 1.8 + _wOrigin.x * 0.42 + _wOrigin.z * 0.36) * 0.085
                       + cos(uTime * 2.9 + _wOrigin.z * 0.78) * 0.032;
           transformed.x += _gust * _bend;
           transformed.z += sin(uTime * 1.5 + _wOrigin.x * 0.48) * 0.042 * _bend;
           vec2 _toPet = _wOrigin.xz - uPetPos.xz;
           float _pDist = length(_toPet);
           if (_pDist < 1.28 && _pDist > 0.001) {
             float _t = smoothstep(0.35, 1.28, _pDist);
             transformed.y *= mix(0.2, 1.0, _t);
             float _push = (1.0 - _t) * 0.36 * _bend;
             vec2 _dir = normalize(_toPet);
             transformed.x += _dir.x * _push;
             transformed.z += _dir.y * _push;
           }
           #endif`
        );

      // 关键修复：DoubleSide 渲染背面时 Three.js 默认翻转法线导致背面黑灰，这里统一强制法线朝上并补柔光
      sh.fragmentShader =
        `varying float vBladeTip;
` +
        sh.fragmentShader
          .replace(
            '#include <normal_fragment_begin>',
            `#include <normal_fragment_begin>
             normal = normalize(mix(normal, vec3(0.0, 1.0, 0.0), 0.75));`
          )
          .replace(
            '#include <dithering_fragment>',
            `gl_FragColor.rgb += vec3(0.07, 0.10, 0.025) * (0.35 + 0.65 * vBladeTip);
             #include <dithering_fragment>`
          );
    };
    return m;
  }, [windUniforms]);

  const { matrices, colors, flowerEntries, fallenPetals, shrubEntries } = useMemo(() => {
    const rng = makeRng(202607);
    const mats: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    const flw: { mat: THREE.Matrix4; color: THREE.Color }[] = [];
    const pet: { mat: THREE.Matrix4; color: THREE.Color }[] = [];
    const shr: { mat: THREE.Matrix4; color: THREE.Color }[] = [];
    const dm = new THREE.Object3D();
    const up = new THREE.Vector3(0, 1, 0);
    const slopeN = new THREE.Vector3();
    const alignQ = new THREE.Quaternion();
    const spinQ = new THREE.Quaternion();

    const tintA = new THREE.Color('#ffffff');
    const tintB = new THREE.Color('#f4fbe8');
    const tintC = new THREE.Color('#eaf4dc');
    const flowerPalette = ['#ffffff', '#fff6fa', '#fffbe6', '#f2e8ff'].map((c) => new THREE.Color(c));
    const petalPalette = ['#ffabc7', '#ffc2d6', '#ffd9e6', '#fff0f5'].map((c) => new THREE.Color(c));
    const shrubPalette = ['#ffffff', '#f0fae6', '#e6f2db', '#f7fced'].map((c) => new THREE.Color(c));

    let attempts = 0;
    while (mats.length < 7600 && attempts < 28000) {
      attempts++;
      const r = Math.pow(rng(), 0.56) * 21.5;
      const a = rng() * Math.PI * 2;
      const gx = Math.cos(a) * r;
      const gz = Math.sin(a) * r;

      if (Math.abs(gz - streamZ(gx)) < 2.2) continue;
      if (Math.abs(gx) < 1.6 && gz < -2.2 && gz > -29) continue;
      if (Math.abs(gx) < 1.45 && Math.abs(gz - streamZ(0)) < 3.1) continue;

      const gy = getGroundH(gx, gz);
      const distFade = r > 15 ? Math.max(0.28, 1 - (r - 15) / 7) : 1;
      const scaleH = (0.64 + rng() * 0.54) * distFade;
      const scaleW = 0.88 + rng() * 0.42;
      dm.position.set(gx, gy - 0.02, gz);
      dm.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
      dm.scale.set(scaleW, scaleH, scaleW);
      dm.updateMatrix();
      mats.push(dm.matrix.clone());
      const pick = rng();
      cols.push(pick < 0.55 ? tintA : pick < 0.82 ? tintB : tintC);

      if (flw.length < 260 && r < 15 && rng() < 0.04) {
        getGroundNormal(gx, gz, slopeN);
        alignQ.setFromUnitVectors(up, slopeN);
        spinQ.setFromAxisAngle(up, rng() * 6.28);
        dm.position.set(gx, gy + 0.14 * scaleH, gz);
        dm.quaternion.copy(alignQ).multiply(spinQ);
        dm.scale.setScalar(0.095 + rng() * 0.05);
        dm.updateMatrix();
        flw.push({ mat: dm.matrix.clone(), color: flowerPalette[flw.length % flowerPalette.length] });
      }
    }

    // 多层叶簇灌木（严格保持 dz > 3.25 远离水面，绝不穿模进溪水！）
    const keyShrubs: [number, number, number][] = [
      [-3.1, 2.5, 0.95],
      [-3.6, -4.4, 1.05],
      [3.4, -3.8, 1.0],
      [-2.7, -8.5, 1.1],
      [2.8, -8.6, 1.05],
      [-2.6, -14.5, 1.15],
      [2.7, -14.5, 1.1],
      [5.8, 3.8, 1.0],
      [-5.6, 2.6, 1.0],
    ];
    keyShrubs.forEach(([sx, sz, sc], idx) => {
      if (Math.abs(sz - streamZ(sx)) < 3.25) return;
      dm.position.set(sx, getGroundH(sx, sz) - 0.04, sz);
      dm.rotation.set(0, rng() * 6.28, 0);
      dm.scale.set(sc * 1.25, sc * 1.05, sc * 1.25);
      dm.updateMatrix();
      shr.push({ mat: dm.matrix.clone(), color: shrubPalette[idx % shrubPalette.length] });
    });

    for (let i = 0; i < 72; i++) {
      const ang = (i / 72) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const rad = 10.5 + rng() * 19;
      const sx = Math.cos(ang) * rad;
      const sz = Math.sin(ang) * rad;
      if (Math.abs(sz - streamZ(sx)) < 3.35) continue;
      if (Math.abs(sx) < 2.4 && sz < -2 && sz > -30) continue;
      const sc = 1.0 + rng() * 1.15;
      dm.position.set(sx, getGroundH(sx, sz) - 0.06, sz);
      dm.rotation.set(0, rng() * 6.28, 0);
      dm.scale.set(sc * (1.05 + rng() * 0.25), sc * (0.9 + rng() * 0.3), sc * (1.05 + rng() * 0.25));
      dm.updateMatrix();
      shr.push({ mat: dm.matrix.clone(), color: shrubPalette[i % shrubPalette.length] });
    }

    // 900 片精准贴合地形法线的真缺刻樱花瓣（告别六边形塑料片与斜坡穿模）
    const placeSlopePetal = (px: number, pz: number, lift: number, ps: number, colorIdx: number) => {
      getGroundNormal(px, pz, slopeN);
      alignQ.setFromUnitVectors(up, slopeN);
      spinQ.setFromAxisAngle(up, rng() * 6.28);
      dm.position.set(px, getGroundH(px, pz) + lift, pz);
      dm.quaternion.copy(alignQ).multiply(spinQ);
      dm.scale.set(ps, ps, ps * 1.18);
      dm.updateMatrix();
      pet.push({ mat: dm.matrix.clone(), color: petalPalette[colorIdx % petalPalette.length] });
    };

    const treeRoots: [number, number][] = [
      [-5.8, -5.6],
      [5.8, -4.4],
      [-6.0, 2.8],
      [6.2, 4.2],
      [-4.6, -10.2],
      [4.8, -9.8],
    ];
    for (let i = 0; i < 660; i++) {
      const [tx, tz] = treeRoots[i % treeRoots.length];
      const ang = rng() * Math.PI * 2;
      const dist = 0.25 + Math.pow(rng(), 0.72) * 3.8;
      const px = tx + Math.cos(ang) * dist;
      const pz = tz + Math.sin(ang) * dist;
      if (Math.abs(pz - streamZ(px)) < 2.15) continue;
      placeSlopePetal(px, pz, 0.025, 0.085 + rng() * 0.075, i);
    }
    for (let i = 0; i < 240; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const pz = -3.4 - rng() * 22;
      const px = side * (0.76 + rng() * 0.65);
      placeSlopePetal(px, pz, 0.04, 0.078 + rng() * 0.065, i);
    }

    return { matrices: mats, colors: cols, flowerEntries: flw, fallenPetals: pet, shrubEntries: shr };
  }, []);

  const grassRef = useRef<THREE.InstancedMesh>(null);
  const flowerRef = useRef<THREE.InstancedMesh>(null);
  const carpetRef = useRef<THREE.InstancedMesh>(null);
  const shrubRef = useRef<THREE.InstancedMesh>(null);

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
    if (shrubRef.current) {
      shrubEntries.forEach((s, i) => {
        shrubRef.current!.setMatrixAt(i, s.mat);
        shrubRef.current!.setColorAt(i, s.color);
      });
      shrubRef.current.instanceMatrix.needsUpdate = true;
      if (shrubRef.current.instanceColor) shrubRef.current.instanceColor.needsUpdate = true;
    }
  }, [flowerEntries, fallenPetals, shrubEntries]);

  useFrame((state) => {
    windUniforms.uTime.value = state.clock.elapsedTime;
    windUniforms.uPetPos.value.copy(petPosRef.current);
  });

  return (
    <group>
      <instancedMesh ref={grassRef} args={[tuftGeo, grassMat, matrices.length]} receiveShadow frustumCulled={false} />

      {/* 植物学多层叶簇庭院灌木（彻底替代橡皮泥球） */}
      <instancedMesh ref={shrubRef} args={[shrubGeo, undefined, shrubEntries.length]} castShadow receiveShadow>
        <meshStandardMaterial
          map={textures.shrubLeafTex}
          alphaTest={0.42}
          roughness={0.86}
          metalness={0}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* 精致 6 瓣野雏菊 */}
      <instancedMesh ref={flowerRef} args={[undefined, undefined, flowerEntries.length]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <meshStandardMaterial
          map={textures.daisyTex}
          alphaTest={0.4}
          roughness={0.72}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* 贴地真缺刻樱花瓣毯 */}
      <instancedMesh ref={carpetRef} args={[petalGeo, undefined, fallenPetals.length]} frustumCulled={false}>
        <meshStandardMaterial roughness={0.84} side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
}
