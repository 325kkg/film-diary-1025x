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
  const cBed = new THREE.Color('#6f8f99');
  const cWetBank = new THREE.Color('#6b6354');
  const cGrassA = new THREE.Color('#69a24e');
  const cGrassB = new THREE.Color('#7db55c');
  const cMoss = new THREE.Color('#588c44');
  const cTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let y = getGroundH(x, z) + yOff;
    if (dropInner && Math.abs(x) < 16.5 && Math.abs(z) < 16.5) y -= 0.16;
    pos.setY(i, y);

    const dz = Math.abs(z - streamZ(x));
    if (dz < 1.65) {
      cTmp.copy(cBed);
    } else if (dz < 2.28) {
      // 湿润水岸泥沙过渡带，消除水岸硬切感
      const t = (dz - 1.65) / 0.63;
      cTmp.copy(cBed).lerp(cWetBank, Math.min(1, t * 1.4)).lerp(cGrassA, Math.max(0, t - 0.55) / 0.45);
    } else {
      const n = 0.5 + 0.5 * Math.sin(x * 0.28 + z * 0.24) * Math.cos(x * 0.17 - z * 0.31);
      cTmp.copy(cGrassA).lerp(cGrassB, n);
      if (Math.sin(x * 0.45) * Math.cos(z * 0.42) > 0.35) {
        cTmp.lerp(cMoss, 0.42);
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

/**
 * 关键修复：MeshReflectorMaterial 要求几何体保持在 XY 平面（法线为 +Z），
 * 再通过 <mesh rotation={[-Math.PI / 2, 0, 0]}> 放平到水平面，才能正确反射红桥与樱花！
 */
function buildReflectorRiverGeo() {
  const g = new THREE.PlaneGeometry(210, 5.1, 110, 12);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // 经 rotationX(-PI/2) 后 worldZ = -localY，因此 localY 减去 streamZ(x) 可精准贴合弯曲河道
    pos.setY(i, y - streamZ(x));
  }
  g.computeVertexNormals();
  return g;
}

/** 构造不规则青苔护岸溪石几何体 */
function buildBoulderGeo() {
  const g = new THREE.DodecahedronGeometry(1, 1);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.82 + 0.26 * Math.sin(x * 3.1 + y * 2.4) * Math.cos(z * 2.9);
    pos.setXYZ(i, x * n, y * n * 0.68, z * n);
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

  // 岸边涟漪白沫着色器（叠加在真实反射水面上，强化水岸生态感）
  const foamUniforms = useMemo(() => ({ uTime: { value: 0 }, uNight: { value: 0 } }), []);

  // 溪底鹅卵石
  const pebbleRef = useRef<THREE.InstancedMesh>(null);
  const pebbles = useMemo(() => {
    const rng = makeRng(555);
    const palette = ['#8da3aa', '#a8b5bc', '#798b94', '#c5bfb7'].map((c) => new THREE.Color(c));
    return Array.from({ length: 220 }, (_, i) => {
      const px = (rng() - 0.5) * 76;
      const pz = streamZ(px) + (rng() - 0.5) * 3.4;
      const sc = 0.12 + rng() * 0.22;
      return {
        pos: [px, getGroundH(px, pz) + 0.04, pz] as [number, number, number],
        rotY: rng() * Math.PI * 2,
        scale: [sc * 1.25, sc * 0.52, sc] as [number, number, number],
        color: palette[i % palette.length],
      };
    });
  }, []);

  // 64 块护岸青苔大石（柔和遮挡水岸接缝）
  const boulderRef = useRef<THREE.InstancedMesh>(null);
  const boulders = useMemo(() => {
    const rng = makeRng(777);
    const list: { pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number] }[] = [];
    for (let i = 0; i < 64; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const bx = -22 + (i / 64) * 44 + (rng() - 0.5) * 0.9;
      // 避开主红拱桥桥洞正中
      if (Math.abs(bx) < 1.35) continue;
      const bz = streamZ(bx) + side * (1.72 + rng() * 0.55);
      const by = getGroundH(bx, bz) + 0.02;
      const s = 0.28 + rng() * 0.44;
      list.push({
        pos: [bx, by, bz],
        rot: [rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4],
        scale: [s * (1.0 + rng() * 0.45), s * (0.65 + rng() * 0.35), s * (0.9 + rng() * 0.4)],
      });
    }
    return list;
  }, []);

  // 岸边芦苇水草簇
  const reedRef = useRef<THREE.InstancedMesh>(null);
  const reeds = useMemo(() => {
    const rng = makeRng(888);
    const list: { pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number] }[] = [];
    for (let i = 0; i < 160; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const rx = -16 + rng() * 32;
      if (Math.abs(rx) < 1.7) continue;
      const rz = streamZ(rx) + side * (1.82 + rng() * 0.42);
      const ry = getGroundH(rx, rz);
      const h = 0.45 + rng() * 0.45;
      list.push({
        pos: [rx, ry + h * 0.45, rz],
        rot: [(rng() - 0.5) * 0.3, rng() * 6.28, (rng() - 0.5) * 0.3],
        scale: [0.028, h, 0.028],
      });
    }
    return list;
  }, []);

  // 10 条花色锦鲤
  const koiGroupRef = useRef<THREE.Group>(null);
  const koiMeta = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => ({
        x: -12 + i * 2.6,
        dir: i % 2 ? 1 : -1,
        lane: ((i % 3) - 1) * 0.62,
        speed: 0.55 + (i % 4) * 0.14,
        phase: i * 1.25,
        bodyColor: i % 3 === 0 ? '#fff5ec' : i % 3 === 1 ? '#ffb536' : '#ff6142',
        spotColor: i % 3 === 0 ? '#e8432e' : i % 3 === 1 ? '#ffe484' : '#fff5ec',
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

    textures.waterNormalTex.offset.x = (t * 0.05) % 1;
    textures.waterNormalTex.offset.y = Math.sin(t * 0.4) * 0.05;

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
        if (k.x > 14) k.dir = -1;
        else if (k.x < -14) k.dir = 1;
        const z = streamZ(k.x) + k.lane + Math.sin(t * 1.6 + k.phase) * 0.22;
        const dzdx = Math.cos(k.x * 0.14) * 1.5 * 0.14;
        koi.position.set(k.x, -0.22, z);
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

  const waterBaseColor = tod === 'night' ? '#17274d' : tod === 'dusk' ? '#517396' : '#4197b0';

  return (
    <group>
      <mesh geometry={innerGeo} receiveShadow onClick={handleClick}>
        <meshStandardMaterial vertexColors roughness={0.94} metalness={0} />
      </mesh>
      <mesh geometry={outerGeo} receiveShadow onClick={handleClick}>
        <meshStandardMaterial vertexColors roughness={0.96} metalness={0} />
      </mesh>

      {/* 溪底鹅卵石 */}
      <instancedMesh ref={pebbleRef} args={[undefined, undefined, pebbles.length]} receiveShadow>
        <sphereGeometry args={[1, 7, 5]} />
        <meshStandardMaterial roughness={0.74} metalness={0.05} />
      </instancedMesh>

      {/* 青苔护岸溪石 */}
      <instancedMesh ref={boulderRef} args={[boulderGeo, undefined, boulders.length]} castShadow receiveShadow>
        <meshStandardMaterial
          map={textures.stonePBR.map}
          normalMap={textures.stonePBR.normalMap}
          normalScale={new THREE.Vector2(1.5, 1.5)}
          roughnessMap={textures.stonePBR.roughnessMap}
          roughness={0.86}
        />
      </instancedMesh>

      {/* 水岸细叶水草 */}
      <instancedMesh ref={reedRef} args={[undefined, undefined, reeds.length]} castShadow>
        <cylinderGeometry args={[0.25, 1, 1, 5]} />
        <meshStandardMaterial color="#588f46" roughness={0.85} />
      </instancedMesh>

      {/* 游动锦鲤 */}
      <group ref={koiGroupRef}>
        {koiMeta.map((k, idx) => (
          <group key={idx}>
            <mesh scale={[0.21, 0.068, 0.07]}>
              <sphereGeometry args={[1, 10, 8]} />
              <meshStandardMaterial color={k.bodyColor} roughness={0.32} />
            </mesh>
            <mesh position={[0.04, 0.042, 0]} scale={[0.085, 0.03, 0.05]}>
              <sphereGeometry args={[1, 8, 6]} />
              <meshStandardMaterial color={k.spotColor} roughness={0.32} />
            </mesh>
            <mesh name="tail" position={[-0.21, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <coneGeometry args={[0.068, 0.14, 4]} />
              <meshStandardMaterial color={k.spotColor} roughness={0.38} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 修复后的真实镜面倒影溪水（rotation 挂在 mesh 上，确保镜像反射红桥、鸟居和樱花） */}
      {quality === 'cinema' ? (
        <>
          <mesh geometry={riverXYGeo} position={[0, -0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
            <MeshReflectorMaterial
              blur={[160, 48]}
              resolution={512}
              mixBlur={0.75}
              mixStrength={2.2}
              roughness={0.18}
              depthScale={0.35}
              minDepthThreshold={0.4}
              maxDepthThreshold={1.25}
              color={waterBaseColor}
              metalness={0.14}
              mirror={0.78}
              normalMap={textures.waterNormalTex}
              normalScale={new THREE.Vector2(0.14, 0.14)}
              transparent
              opacity={0.84}
            />
          </mesh>
          {/* 叠加岸边动态白沫与波光高光层 */}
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
                  float wave = 0.5 + 0.5 * sin(vW.x * 2.8 - uTime * 2.4 + sin(vW.z * 3.5));
                  float foam = smoothstep(0.68, 0.94, edge) * wave;
                  float sparkle = smoothstep(0.88, 0.99, sin(vW.x * 6.5 - uTime * 3.2) * cos(vW.z * 7.2 + uTime * 1.9));
                  vec3 col = mix(vec3(0.98, 0.99, 1.0), vec3(0.75, 0.85, 1.0), uNight);
                  float alpha = foam * 0.42 + sparkle * 0.28 * (1.0 - uNight * 0.5);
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
                vec3 base = mix(vec3(0.24, 0.68, 0.84), vec3(0.50, 0.86, 0.96), smoothstep(-0.3, 0.85, flow));
                float bankMask = smoothstep(0.18, 0.92, edge) * (0.58 + 0.42 * sin(p.x * 0.55 + uTime * 0.6));
                base = mix(base, uBankTint, bankMask * 0.48 * (1.0 - uNight * 0.5));
                base += vec3(0.24, 0.30, 0.32) * smoothstep(0.68, 0.96, flow) * (1.0 - uNight * 0.65);
                base = mix(base, base * vec3(0.28, 0.34, 0.62), uNight);
                float foam = smoothstep(0.74, 0.95, edge) * (0.5 + 0.5 * sin(p.x * 3.0 - uTime * 2.5));
                vec3 col = mix(base, vec3(0.98, 0.99, 1.0), foam * 0.55);
                float alpha = mix(0.45, 0.72, 1.0 - edge * 0.42) * smoothstep(1.0, 0.84, edge);
                gl_FragColor = vec4(col, alpha);
              }
            `}
          />
        </mesh>
      )}
    </group>
  );
}
