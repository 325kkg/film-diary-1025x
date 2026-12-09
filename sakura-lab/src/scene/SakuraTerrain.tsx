import { useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';
import type { QualityTier, TimeOfDay } from '../types';
import type { SceneTextureBundle } from './textures';
import { getGroundH, makeRng, streamZ } from './terrain';

interface SakuraTerrainProps {
  tod: TimeOfDay;
  quality: QualityTier;
  textures: SceneTextureBundle;
  onGroundClick: (pt: THREE.Vector3) => void;
}

function buildTerrainGeo(size: number, segs: number, yOff: number, dropInner: boolean) {
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cDeepBed = new THREE.Color('#4a7f8f');
  const cShallowBed = new THREE.Color('#86b0ad');
  const cWetBank = new THREE.Color('#786f5e');
  const cGrassA = new THREE.Color('#79b058');
  const cGrassB = new THREE.Color('#8bc267');
  const cMoss = new THREE.Color('#669b4e');
  const cTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let y = getGroundH(x, z) + yOff;
    if (dropInner && Math.abs(x) < 16.5 && Math.abs(z) < 16.5) y -= 0.16;
    pos.setY(i, y);

    const dz = Math.abs(z - streamZ(x));
    if (dz < 1.65) {
      // 真实水深渐变：河心青碧深水 -> 近岸浅水暖砂绿
      const shallowT = Math.min(1, dz / 1.65);
      cTmp.copy(cDeepBed).lerp(cShallowBed, shallowT * shallowT);
    } else if (dz < 2.28) {
      const t = (dz - 1.65) / 0.63;
      cTmp.copy(cShallowBed).lerp(cWetBank, Math.min(1, t * 1.4)).lerp(cGrassA, Math.max(0, t - 0.52) / 0.48);
    } else {
      const n = 0.5 + 0.5 * Math.sin(x * 0.28 + z * 0.24) * Math.cos(x * 0.17 - z * 0.31);
      cTmp.copy(cGrassA).lerp(cGrassB, n);
      if (Math.sin(x * 0.45) * Math.cos(z * 0.42) > 0.35) {
        cTmp.lerp(cMoss, 0.35);
      }
    }
    cols[i * 3] = cTmp.r;
    cols[i * 3 + 1] = cTmp.g;
    cols[i * 3 + 2] = cTmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildReflectorRiverGeo() {
  const g = new THREE.PlaneGeometry(210, 5.1, 110, 12);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setY(i, y - streamZ(x));
  }
  g.computeVertexNormals();
  return g;
}

/** 圆润河岸卵石块（2 级细分，彻底消除低面数多面体硬棱角） */
function buildBoulderGeo() {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.86 + 0.18 * Math.sin(x * 2.8 + y * 2.2) * Math.cos(z * 2.6);
    pos.setXYZ(i, x * n, y * n * 0.62, z * n);
  }
  g.computeVertexNormals();
  return g;
}

export function SakuraTerrain({ tod, quality, textures, onGroundClick }: SakuraTerrainProps) {
  const innerGeo = useMemo(() => buildTerrainGeo(38, 96, 0, false), []);
  const outerGeo = useMemo(() => buildTerrainGeo(240, 52, -0.02, true), []);
  const riverXYGeo = useMemo(() => buildReflectorRiverGeo(), []);
  const boulderGeo = useMemo(() => buildBoulderGeo(), []);

  const riverUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uNight: { value: 0 },
      uBankTint: { value: new THREE.Color('#ffb6d2') },
    }),
    []
  );

  const foamUniforms = useMemo(() => ({ uTime: { value: 0 }, uNight: { value: 0 } }), []);

  // 溪底鹅卵石
  const pebbleRef = useRef<THREE.InstancedMesh>(null);
  const pebbles = useMemo(() => {
    const rng = makeRng(555);
    const palette = ['#9cb0b5', '#b8c3c7', '#83949c', '#cfc7bc'].map((c) => new THREE.Color(c));
    return Array.from({ length: 240 }, (_, i) => {
      const px = (rng() - 0.5) * 76;
      const pz = streamZ(px) + (rng() - 0.5) * 3.4;
      const sc = 0.13 + rng() * 0.24;
      return {
        pos: [px, getGroundH(px, pz) + 0.04, pz] as [number, number, number],
        rotY: rng() * Math.PI * 2,
        scale: [sc * 1.25, sc * 0.5, sc] as [number, number, number],
        color: palette[i % palette.length],
      };
    });
  }, []);

  // 自然簇生青苔溪石（大石配 2–3 颗半埋小伴石，打破均匀等距排列）
  const boulderRef = useRef<THREE.InstancedMesh>(null);
  const boulders = useMemo(() => {
    const rng = makeRng(779);
    const list: { pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number] }[] = [];
    for (let c = 0; c < 34; c++) {
      const side = c % 2 === 0 ? 1 : -1;
      const cx = -21 + rng() * 42;
      if (Math.abs(cx) < 1.55) continue;
      const cz = streamZ(cx) + side * (1.76 + rng() * 0.42);
      const mainS = 0.34 + rng() * 0.42;
      list.push({
        pos: [cx, getGroundH(cx, cz) - 0.02, cz],
        rot: [rng() * 0.3, rng() * Math.PI * 2, rng() * 0.3],
        scale: [mainS * 1.25, mainS * 0.72, mainS * 1.05],
      });
      // 2 颗伴生小石
      for (let sub = 0; sub < 2; sub++) {
        const ox = cx + (rng() - 0.5) * 1.0;
        const oz = cz + (rng() - 0.5) * 0.65;
        const subS = mainS * (0.42 + rng() * 0.32);
        list.push({
          pos: [ox, getGroundH(ox, oz) - 0.03, oz],
          rot: [rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4],
          scale: [subS * 1.15, subS * 0.68, subS],
        });
      }
    }
    return list;
  }, []);

  // 岸边高挑蒲草/水草簇
  const reedRef = useRef<THREE.InstancedMesh>(null);
  const reeds = useMemo(() => {
    const rng = makeRng(888);
    const list: { pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number] }[] = [];
    for (let i = 0; i < 160; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const rx = -16 + rng() * 32;
      if (Math.abs(rx) < 1.75) continue;
      const rz = streamZ(rx) + side * (1.84 + rng() * 0.4);
      const ry = getGroundH(rx, rz);
      const h = 0.42 + rng() * 0.45;
      list.push({
        pos: [rx, ry + h * 0.42, rz],
        rot: [(rng() - 0.5) * 0.28, rng() * 6.28, (rng() - 0.5) * 0.28],
        scale: [0.026, h, 0.026],
      });
    }
    return list;
  }, []);

  // 12 条清晰灵动的花色锦鲤（稍微增大尺寸与亮度，清澈水下清晰可见）
  const koiGroupRef = useRef<THREE.Group>(null);
  const koiMeta = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        x: -11 + i * 2.0,
        dir: i % 2 ? 1 : -1,
        lane: ((i % 3) - 1) * 0.58,
        speed: 0.52 + (i % 4) * 0.14,
        phase: i * 1.15,
        bodyColor: i % 3 === 0 ? '#fff7f0' : i % 3 === 1 ? '#ffc03d' : '#ff5e3a',
        spotColor: i % 3 === 0 ? '#eb3b26' : i % 3 === 1 ? '#ffe78f' : '#fff7f0',
      })),
    []
  );

  const initializedInstances = useRef(false);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    riverUniforms.uTime.value = t;
    foamUniforms.uTime.value = t;
    const nightTarget = tod === 'night' ? 1 : tod === 'dusk' ? 0.3 : 0;
    riverUniforms.uNight.value += (nightTarget - riverUniforms.uNight.value) * Math.min(1, dt * 3.5);
    foamUniforms.uNight.value = riverUniforms.uNight.value;

    textures.waterNormalTex.offset.x = (t * 0.045) % 1;
    textures.waterNormalTex.offset.y = Math.sin(t * 0.35) * 0.04;

    if (!initializedInstances.current && pebbleRef.current && boulderRef.current && reedRef.current) {
      initializedInstances.current = true;
      pebbles.forEach((p, i) => {
        dummy.position.set(...p.pos);
        dummy.rotation.set(0, p.rotY, 0);
        dummy.scale.set(...p.scale);
        dummy.updateMatrix();
        pebbleRef.current!.setMatrixAt(i, dummy.matrix);
        pebbleRef.current!.setColorAt(i, p.color);
      });
      pebbleRef.current.instanceMatrix.needsUpdate = true;
      if (pebbleRef.current.instanceColor) pebbleRef.current.instanceColor.needsUpdate = true;

      boulders.forEach((b, i) => {
        dummy.position.set(...b.pos);
        dummy.rotation.set(...b.rot);
        dummy.scale.set(...b.scale);
        dummy.updateMatrix();
        boulderRef.current!.setMatrixAt(i, dummy.matrix);
      });
      boulderRef.current.instanceMatrix.needsUpdate = true;

      reeds.forEach((r, i) => {
        dummy.position.set(...r.pos);
        dummy.rotation.set(...r.rot);
        dummy.scale.set(...r.scale);
        dummy.updateMatrix();
        reedRef.current!.setMatrixAt(i, dummy.matrix);
      });
      reedRef.current.instanceMatrix.needsUpdate = true;
    }

    if (koiGroupRef.current) {
      koiGroupRef.current.children.forEach((koi, i) => {
        const k = koiMeta[i];
        k.x += k.dir * k.speed * dt;
        if (k.x > 13.5) k.dir = -1;
        else if (k.x < -13.5) k.dir = 1;
        const z = streamZ(k.x) + k.lane + Math.sin(t * 1.6 + k.phase) * 0.2;
        const dzdx = Math.cos(k.x * 0.14) * 1.5 * 0.14;
        koi.position.set(k.x, -0.17, z);
        koi.rotation.y = Math.atan2(-dzdx * k.dir, k.dir);
        const tail = koi.getObjectByName('tail');
        if (tail) tail.rotation.y = Math.sin(t * 10.5 + k.phase) * 0.45;
      });
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    onGroundClick(e.point.clone());
  };

  const waterBaseColor = tod === 'night' ? '#1c305e' : tod === 'dusk' ? '#6c92b8' : '#70cfe3';

  return (
    <group>
      {/* 内景地表加载高频微观草苔 PBR 贴图 */}
      <mesh geometry={innerGeo} receiveShadow onClick={handleClick}>
        <meshStandardMaterial
          vertexColors
          map={textures.groundPBR.map}
          normalMap={textures.groundPBR.normalMap}
          normalScale={new THREE.Vector2(0.7, 0.7)}
          roughnessMap={textures.groundPBR.roughnessMap}
          roughness={0.94}
          metalness={0}
        />
      </mesh>
      <mesh geometry={outerGeo} receiveShadow onClick={handleClick}>
        <meshStandardMaterial vertexColors roughness={0.96} metalness={0} />
      </mesh>

      {/* 溪底鹅卵石 */}
      <instancedMesh ref={pebbleRef} args={[undefined, undefined, pebbles.length]} receiveShadow>
        <sphereGeometry args={[1, 7, 5]} />
        <meshStandardMaterial roughness={0.72} metalness={0.05} />
      </instancedMesh>

      {/* 自然簇生青苔溪石 */}
      <instancedMesh ref={boulderRef} args={[boulderGeo, undefined, boulders.length]} castShadow receiveShadow>
        <meshStandardMaterial
          map={textures.stonePBR.map}
          normalMap={textures.stonePBR.normalMap}
          normalScale={new THREE.Vector2(1.4, 1.4)}
          roughnessMap={textures.stonePBR.roughnessMap}
          roughness={0.86}
        />
      </instancedMesh>

      {/* 水岸细叶水草 */}
      <instancedMesh ref={reedRef} args={[undefined, undefined, reeds.length]} castShadow>
        <cylinderGeometry args={[0.25, 1, 1, 5]} />
        <meshStandardMaterial color="#68a152" roughness={0.85} />
      </instancedMesh>

      {/* 清晰灵动的游动锦鲤 */}
      <group ref={koiGroupRef}>
        {koiMeta.map((k, idx) => (
          <group key={idx} scale={1.18}>
            <mesh scale={[0.22, 0.07, 0.075]}>
              <sphereGeometry args={[1, 10, 8]} />
              <meshStandardMaterial color={k.bodyColor} roughness={0.28} />
            </mesh>
            <mesh position={[0.04, 0.044, 0]} scale={[0.09, 0.032, 0.052]}>
              <sphereGeometry args={[1, 8, 6]} />
              <meshStandardMaterial color={k.spotColor} roughness={0.28} />
            </mesh>
            <mesh name="tail" position={[-0.22, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <coneGeometry args={[0.072, 0.15, 4]} />
              <meshStandardMaterial color={k.spotColor} roughness={0.35} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 清澈透亮 + 高清晰镜面倒影溪水（红桥、鸟居、樱花清晰倒映，同时水底锦鲤可见） */}
      {quality === 'cinema' ? (
        <>
          <mesh geometry={riverXYGeo} position={[0, -0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
            <MeshReflectorMaterial
              blur={[70, 22]}
              resolution={512}
              mixBlur={0.55}
              mixStrength={2.5}
              roughness={0.11}
              depthScale={0.28}
              minDepthThreshold={0.4}
              maxDepthThreshold={1.25}
              color={waterBaseColor}
              metalness={0.12}
              mirror={0.86}
              normalMap={textures.waterNormalTex}
              normalScale={new THREE.Vector2(0.11, 0.11)}
              transparent
              opacity={0.68}
            />
          </mesh>
          {/* 有机噪声调制的水岸涟漪与波光（打破规则平行虚线感） */}
          <mesh geometry={riverXYGeo} position={[0, -0.058, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
            <shaderMaterial
              transparent
              depthWrite={false}
              uniforms={foamUniforms}
              vertexShader={`
                varying vec2 vUv;
                varying vec3 vW;
                void main() {
                  vUv = uv;
                  vec4 wp = modelMatrix * vec4(position, 1.0);
                  vW = wp.xyz;
                  gl_Position = projectionMatrix * viewMatrix * wp;
                }
              `}
              fragmentShader={`
                uniform float uTime, uNight;
                varying vec2 vUv;
                varying vec3 vW;
                void main() {
                  float edge = abs(vUv.y * 2.0 - 1.0);
                  float organic = sin(vW.x * 1.9 - uTime * 1.8) * 0.45
                                + cos(vW.x * 4.3 + vW.z * 2.7 - uTime * 2.5) * 0.35
                                + sin(vW.x * 8.1 - uTime * 3.1) * 0.2;
                  float foam = smoothstep(0.74, 0.96, edge + organic * 0.12) * smoothstep(0.05, 0.65, organic + 0.35);
                  float sparkle = smoothstep(0.90, 0.995, sin(vW.x * 6.2 - uTime * 2.8) * cos(vW.z * 7.5 + uTime * 1.7));
                  vec3 col = mix(vec3(0.98, 0.99, 1.0), vec3(0.75, 0.85, 1.0), uNight);
                  float alpha = foam * 0.34 + sparkle * 0.32 * (1.0 - uNight * 0.5);
                  if (alpha < 0.01) discard;
                  gl_FragColor = vec4(col, alpha);
                }
              `}
            />
          </mesh>
        </>
      ) : (
        <mesh geometry={riverXYGeo} position={[0, -0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
          <shaderMaterial
            transparent
            depthWrite={false}
            uniforms={riverUniforms}
            vertexShader={`
              uniform float uTime;
              varying vec3 vW;
              varying vec2 vUv;
              void main() {
                vUv = uv;
                vec4 wp = modelMatrix * vec4(position, 1.0);
                wp.y += sin(wp.x * 1.1 - uTime * 2.4 + wp.z * 0.9) * 0.02;
                vW = wp.xyz;
                gl_Position = projectionMatrix * viewMatrix * wp;
              }
            `}
            fragmentShader={`
              uniform float uTime, uNight;
              uniform vec3 uBankTint;
              varying vec3 vW;
              varying vec2 vUv;
              void main() {
                vec2 p = vW.xz;
                float edge = abs(vUv.y * 2.0 - 1.0);
                float flow = sin(p.x * 2.4 - uTime * 3.0 + sin(p.y * 2.4) * 1.2) * cos(p.y * 3.2 + uTime * 1.5);
                vec3 base = mix(vec3(0.28, 0.74, 0.88), vec3(0.56, 0.90, 0.98), smoothstep(-0.3, 0.85, flow));
                float bankMask = smoothstep(0.18, 0.92, edge) * (0.58 + 0.42 * sin(p.x * 0.55 + uTime * 0.6));
                base = mix(base, uBankTint, bankMask * 0.48 * (1.0 - uNight * 0.5));
                base += vec3(0.24, 0.30, 0.32) * smoothstep(0.68, 0.96, flow) * (1.0 - uNight * 0.65);
                base = mix(base, base * vec3(0.28, 0.34, 0.62), uNight);
                float foam = smoothstep(0.76, 0.96, edge) * (0.5 + 0.5 * sin(p.x * 3.0 - uTime * 2.5));
                vec3 col = mix(base, vec3(0.98, 0.99, 1.0), foam * 0.5);
                float alpha = mix(0.42, 0.68, 1.0 - edge * 0.42) * smoothstep(1.0, 0.84, edge);
                gl_FragColor = vec4(col, alpha);
              }
            `}
          />
        </mesh>
      )}
    </group>
  );
}
