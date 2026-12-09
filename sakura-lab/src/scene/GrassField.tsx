import { type MutableRefObject, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { QualityTier } from '../types';
import { getGroundH, makeRng, streamZ } from './terrain';

interface GrassFieldProps {
  quality: QualityTier;
  petPosRef: MutableRefObject<THREE.Vector3>;
}

/** 构造柔软宽叶 3 瓣草簇（根部与地表绿完全一致，彻底消除暗黑爪印噪点） */
function buildSoftGrassTuftGeo() {
  const P: number[] = [];
  const N: number[] = [];
  const C: number[] = [];

  const cRoot = new THREE.Color('#74ab54');
  const cMid = new THREE.Color('#92c966');
  const cTip = new THREE.Color('#cbe98c');
  const tmp = new THREE.Color();

  const blades = [
    { rotY: 0, lean: 0.15, h: 0.3, w: 0.088 },
    { rotY: 2.1, lean: 0.18, h: 0.25, w: 0.082 },
    { rotY: 4.2, lean: 0.16, h: 0.23, w: 0.078 },
  ];

  const segs = 3;
  for (const b of blades) {
    const cosY = Math.cos(b.rotY);
    const sinY = Math.sin(b.rotY);

    const ringPts: [THREE.Vector3, THREE.Vector3, THREE.Color][] = [];
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const halfW = b.w * 0.5 * Math.pow(1 - u, 0.8);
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
      const pushV = (v: THREE.Vector3, col: THREE.Color) => {
        P.push(v.x, v.y, v.z);
        // 统一柔和朝上法线，保持丝绒草毯平滑光照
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

/** 构造柔软圆润的多球庭院灌木丛几何体（丰富高低植被层次，自然遮挡中远景过渡带） */
function buildShrubGeo() {
  const spheres: [number, number, number, number][] = [
    [0, 0.34, 0, 0.48],
    [-0.32, 0.25, 0.16, 0.36],
    [0.34, 0.26, -0.12, 0.38],
    [0.08, 0.24, 0.32, 0.34],
    [-0.14, 0.24, -0.3, 0.35],
  ];
  const parts: THREE.BufferGeometry[] = [];
  for (const [ox, oy, oz, r] of spheres) {
    const g = new THREE.IcosahedronGeometry(r, 1).toNonIndexed();
    g.scale(1.1, 0.78, 1.1);
    g.translate(ox, oy, oz);
    parts.push(g);
  }
  const total = parts.reduce((acc, g) => acc + g.attributes.position.count, 0);
  const P = new Float32Array(total * 3);
  const N = new Float32Array(total * 3);
  let off = 0;
  for (const g of parts) {
    const cnt = g.attributes.position.count;
    const pa = g.attributes.position.array as Float32Array;
    P.set(pa, off * 3);
    for (let i = 0; i < cnt; i++) {
      const vx = pa[i * 3];
      const vy = pa[i * 3 + 1] + 0.12;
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
  return merged;
}

export function GrassField({ quality, petPosRef }: GrassFieldProps) {
  const tuftGeo = useMemo(() => buildSoftGrassTuftGeo(), []);
  const shrubGeo = useMemo(() => buildShrubGeo(), []);
  const maxCount = quality === 'cinema' ? 7600 : 3200;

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
      roughness: 0.88,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    m.customProgramCacheKey = () => 'sakura-velvet-grass-v4';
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
           float _hMask = clamp(position.y / 0.30, 0.0, 1.0);
           vBladeTip = _hMask;
           #ifdef USE_INSTANCING
           vec3 _wOrigin = instanceMatrix[3].xyz;
           float _bend = _hMask * _hMask;
           float _gust = sin(uTime * 1.8 + _wOrigin.x * 0.42 + _wOrigin.z * 0.36) * 0.09
                       + cos(uTime * 2.9 + _wOrigin.z * 0.78) * 0.035;
           transformed.x += _gust * _bend;
           transformed.z += sin(uTime * 1.5 + _wOrigin.x * 0.48) * 0.045 * _bend;
           // 康康脚底压平草叶并向四周自然拨开，杜绝穿模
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

      // 给草尖加入柔和阳光暖绿透光，彻底告别发黑噪点感
      sh.fragmentShader =
        `varying float vBladeTip;
` +
        sh.fragmentShader.replace(
          '#include <dithering_fragment>',
          `gl_FragColor.rgb += vec3(0.06, 0.08, 0.02) * vBladeTip;
           #include <dithering_fragment>`
        );
    };
    return m;
  }, [windUniforms]);

  const { matrices, colors, flowerEntries, fallenPetals, shrubEntries } = useMemo(() => {
    const rng = makeRng(202606);
    const mats: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    const flw: { mat: THREE.Matrix4; color: THREE.Color }[] = [];
    const pet: { mat: THREE.Matrix4; color: THREE.Color }[] = [];
    const shr: { mat: THREE.Matrix4; color: THREE.Color }[] = [];
    const dm = new THREE.Object3D();

    const tintA = new THREE.Color('#ffffff');
    const tintB = new THREE.Color('#f2fae6');
    const tintC = new THREE.Color('#e6f2d8');
    const flowerPalette = ['#ff9ebb', '#fff9e6', '#d9c2ff', '#ffe285'].map((c) => new THREE.Color(c));
    const petalPalette = ['#ff9ec0', '#ffb7cf', '#ffd1e0', '#ffeaf1'].map((c) => new THREE.Color(c));
    const shrubPalette = ['#5e944d', '#6ba656', '#4f8546', '#74ad5c'].map((c) => new THREE.Color(c));

    // 扩展草海半径并随距离渐变矮，消除明显截止线
    let attempts = 0;
    while (mats.length < 7600 && attempts < 28000) {
      attempts++;
      const r = Math.pow(rng(), 0.56) * 23.5;
      const a = rng() * Math.PI * 2;
      const gx = Math.cos(a) * r;
      const gz = Math.sin(a) * r;

      if (Math.abs(gz - streamZ(gx)) < 2.15) continue;
      if (Math.abs(gx) < 1.55 && gz < -2.2 && gz > -29) continue;
      if (Math.abs(gx) < 1.4 && Math.abs(gz - streamZ(0)) < 3.1) continue;

      const gy = getGroundH(gx, gz);
      const distFade = r > 16 ? Math.max(0.35, 1 - (r - 16) / 9) : 1;
      const scaleH = (0.62 + rng() * 0.58) * distFade;
      const scaleW = 0.88 + rng() * 0.45;
      dm.position.set(gx, gy - 0.02, gz);
      dm.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
      dm.scale.set(scaleW, scaleH, scaleW);
      dm.updateMatrix();
      mats.push(dm.matrix.clone());
      const pick = rng();
      cols.push(pick < 0.55 ? tintA : pick < 0.82 ? tintB : tintC);

      if (flw.length < 280 && r < 16 && rng() < 0.04) {
        dm.position.set(gx, gy + 0.16 * scaleH, gz);
        dm.rotation.set((rng() - 0.5) * 0.25, rng() * 6.28, (rng() - 0.5) * 0.25);
        dm.scale.setScalar(0.65 + rng() * 0.45);
        dm.updateMatrix();
        flw.push({ mat: dm.matrix.clone(), color: flowerPalette[flw.length % flowerPalette.length] });
      }
    }

    // 84 丛高低错落庭院灌木（桥头、鸟居两侧、石阶旁、中远景林缘无缝衔接）
    const keyShrubs: [number, number, number][] = [
      [-2.8, 1.8, 0.9],
      [-3.4, -3.4, 1.05],
      [3.2, -3.5, 1.0],
      [-2.5, -8.5, 1.1],
      [2.6, -8.6, 1.05],
      [-2.4, -14.5, 1.15],
      [2.5, -14.5, 1.1],
      [5.4, 2.2, 0.95],
      [-5.2, 2.1, 1.0],
    ];
    keyShrubs.forEach(([sx, sz, sc], idx) => {
      dm.position.set(sx, getGroundH(sx, sz) - 0.06, sz);
      dm.rotation.set(0, rng() * 6.28, 0);
      dm.scale.set(sc * 1.15, sc * 0.95, sc * 1.15);
      dm.updateMatrix();
      shr.push({ mat: dm.matrix.clone(), color: shrubPalette[idx % shrubPalette.length] });
    });

    for (let i = 0; i < 75; i++) {
      const ang = (i / 75) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const rad = 10.5 + rng() * 19;
      const sx = Math.cos(ang) * rad;
      const sz = Math.sin(ang) * rad;
      if (Math.abs(sz - streamZ(sx)) < 2.9) continue;
      if (Math.abs(sx) < 2.2 && sz < -2 && sz > -30) continue;
      const sc = 0.95 + rng() * 1.15;
      dm.position.set(sx, getGroundH(sx, sz) - 0.08, sz);
      dm.rotation.set(0, rng() * 6.28, 0);
      dm.scale.set(sc * (1.0 + rng() * 0.3), sc * (0.85 + rng() * 0.35), sc * (1.0 + rng() * 0.3));
      dm.updateMatrix();
      shr.push({ mat: dm.matrix.clone(), color: shrubPalette[i % shrubPalette.length] });
    }

    // 900 片浓密落樱花瓣地毯（树根厚铺 + 参道石阶两侧积花）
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
      if (Math.abs(pz - streamZ(px)) < 2.05) continue;
      const py = getGroundH(px, pz) + 0.022;
      dm.position.set(px, py, pz);
      dm.rotation.set(-Math.PI / 2, rng() * 6.28, 0);
      const ps = 0.065 + rng() * 0.065;
      dm.scale.set(ps, ps * 1.28, ps);
      dm.updateMatrix();
      pet.push({ mat: dm.matrix.clone(), color: petalPalette[i % petalPalette.length] });
    }
    // 沿参道石阶墙角堆积的 240 片落樱
    for (let i = 0; i < 240; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const pz = -3.4 - rng() * 22;
      const px = side * (0.72 + rng() * 0.65);
      const py = getGroundH(px, pz) + 0.07;
      dm.position.set(px, py, pz);
      dm.rotation.set(-Math.PI / 2, rng() * 6.28, 0);
      const ps = 0.06 + rng() * 0.055;
      dm.scale.set(ps, ps * 1.25, ps);
      dm.updateMatrix();
      pet.push({ mat: dm.matrix.clone(), color: petalPalette[i % petalPalette.length] });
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

      <instancedMesh ref={shrubRef} args={[shrubGeo, undefined, shrubEntries.length]} castShadow receiveShadow>
        <meshStandardMaterial roughness={0.86} metalness={0} />
      </instancedMesh>

      <instancedMesh ref={flowerRef} args={[undefined, undefined, flowerEntries.length]} frustumCulled={false}>
        <circleGeometry args={[0.056, 5]} />
        <meshStandardMaterial roughness={0.72} side={THREE.DoubleSide} />
      </instancedMesh>

      <instancedMesh ref={carpetRef} args={[undefined, undefined, fallenPetals.length]} frustumCulled={false}>
        <circleGeometry args={[1, 6]} />
        <meshStandardMaterial roughness={0.85} side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
}
