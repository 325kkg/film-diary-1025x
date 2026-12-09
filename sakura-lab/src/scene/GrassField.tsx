import { type MutableRefObject, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { QualityTier } from '../types';
import { getGroundH, makeRng, streamZ } from './terrain';

interface GrassFieldProps {
  quality: QualityTier;
  petPosRef: MutableRefObject<THREE.Vector3>;
}

/** 构造带根部深绿 -> 尖端嫩绿顶点色渐变的尖叶草几何体 */
function buildGrassBladeGeo() {
  const geo = new THREE.PlaneGeometry(0.075, 0.58, 1, 4);
  geo.translate(0, 0.29, 0);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cRoot = new THREE.Color('#4a8c44');
  const cMid = new THREE.Color('#78bf5c');
  const cTip = new THREE.Color('#bce685');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = Math.max(0, Math.min(1, y / 0.58));
    // 越往上越尖，且带自然微弯
    const taper = Math.pow(1 - u, 0.72);
    pos.setX(i, x * taper);
    pos.setZ(i, u * u * 0.08);

    if (u < 0.5) tmp.copy(cRoot).lerp(cMid, u * 2);
    else tmp.copy(cMid).lerp(cTip, (u - 0.5) * 2);
    cols[i * 3] = tmp.r;
    cols[i * 3 + 1] = tmp.g;
    cols[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

export function GrassField({ quality, petPosRef }: GrassFieldProps) {
  const bladeGeo = useMemo(() => buildGrassBladeGeo(), []);
  const maxCount = quality === 'cinema' ? 15000 : 5200;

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
      roughness: 0.78,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    m.customProgramCacheKey = () => 'sakura-gpu-grass-v2';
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
           float _hMask = clamp(position.y / 0.58, 0.0, 1.0);
           float _bend = _hMask * _hMask;
           float _gust = sin(uTime * 2.2 + _wOrigin.x * 0.42 + _wOrigin.z * 0.35) * 0.14
                       + cos(uTime * 3.6 + _wOrigin.z * 0.85) * 0.05;
           transformed.x += _gust * _bend;
           transformed.z += sin(uTime * 1.8 + _wOrigin.x * 0.5) * 0.07 * _bend;
           // 康康走过草丛时的物理拨草效果
           vec2 _toPet = _wOrigin.xz - uPetPos.xz;
           float _pDist = length(_toPet);
           if (_pDist < 0.95 && _pDist > 0.001) {
             float _push = (1.0 - _pDist / 0.95) * 0.42 * _bend;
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
    const rng = makeRng(202604);
    const mats: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    const flw: { mat: THREE.Matrix4; color: THREE.Color }[] = [];
    const pet: { mat: THREE.Matrix4; color: THREE.Color }[] = [];
    const dm = new THREE.Object3D();

    const tintGreen = new THREE.Color('#ffffff');
    const tintSakura = new THREE.Color('#ffe0eb');
    const flowerPalette = ['#ff8fb5', '#fff8e6', '#d5b8ff', '#ffe074'].map((c) => new THREE.Color(c));
    const petalPalette = ['#ff9ec0', '#ffb7cf', '#ffd1e0', '#ffeaf1'].map((c) => new THREE.Color(c));

    // 生成最多 15000 根草，切换流畅档时直接截取前 5200 根即可
    let attempts = 0;
    while (mats.length < 15000 && attempts < 36000) {
      attempts++;
      const r = Math.pow(rng(), 0.58) * 19.5;
      const a = rng() * Math.PI * 2;
      const gx = Math.cos(a) * r;
      const gz = Math.sin(a) * r;

      // 避开溪流河道与参道石阶中线
      if (Math.abs(gz - streamZ(gx)) < 2.05) continue;
      if (Math.abs(gx) < 1.25 && gz < -2.6 && gz > -28) continue;

      const gy = getGroundH(gx, gz);
      const scaleH = 0.62 + rng() * 0.85;
      const scaleW = 0.8 + rng() * 0.55;
      dm.position.set(gx, gy - 0.02, gz);
      dm.rotation.set((rng() - 0.5) * 0.22, rng() * Math.PI * 2, (rng() - 0.5) * 0.22);
      dm.scale.set(scaleW, scaleH, scaleW);
      dm.updateMatrix();
      mats.push(dm.matrix.clone());
      cols.push(rng() > 0.78 ? tintSakura : tintGreen);

      // 顺带散布 320 朵小雏菊/野花
      if (flw.length < 320 && rng() < 0.03) {
        dm.position.set(gx, gy + 0.26 * scaleH, gz);
        dm.rotation.set((rng() - 0.5) * 0.3, rng() * 6.28, (rng() - 0.5) * 0.3);
        const fs = 0.75 + rng() * 0.55;
        dm.scale.setScalar(fs);
        dm.updateMatrix();
        flw.push({ mat: dm.matrix.clone(), color: flowerPalette[flw.length % flowerPalette.length] });
      }
    }

    // 树下密集落樱花瓣毯（320 片）
    const treeRoots: [number, number][] = [
      [-4.6, -2.8],
      [4.2, -3.2],
      [-5.4, 2.8],
      [5.5, 2.4],
      [-2.2, -5.8],
      [2.8, -6.2],
    ];
    for (let i = 0; i < 320; i++) {
      const [tx, tz] = treeRoots[i % treeRoots.length];
      const ang = rng() * Math.PI * 2;
      const dist = 0.35 + Math.pow(rng(), 0.65) * 3.1;
      const px = tx + Math.cos(ang) * dist;
      const pz = tz + Math.sin(ang) * dist;
      if (Math.abs(pz - streamZ(px)) < 1.95) continue;
      const py = getGroundH(px, pz) + 0.022;
      dm.position.set(px, py, pz);
      dm.rotation.set(-Math.PI / 2, rng() * 6.28, 0);
      const ps = 0.07 + rng() * 0.065;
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
      <instancedMesh
        ref={grassRef}
        args={[bladeGeo, grassMat, matrices.length]}
        receiveShadow
        frustumCulled={false}
      />

      {/* 草原野花 */}
      <instancedMesh ref={flowerRef} args={[undefined, undefined, flowerEntries.length]} frustumCulled={false}>
        <circleGeometry args={[0.065, 5]} />
        <meshStandardMaterial roughness={0.7} side={THREE.DoubleSide} />
      </instancedMesh>

      {/* 树下落樱地毯 */}
      <instancedMesh ref={carpetRef} args={[undefined, undefined, fallenPetals.length]} frustumCulled={false}>
        <circleGeometry args={[1, 6]} />
        <meshStandardMaterial roughness={0.85} side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
}
