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
  const cDeepBed = new THREE.Color('#477c8c');
  const cShallowBed = new THREE.Color('#82aba6');
  const cWetBank = new THREE.Color('#756c5b');
  const cGrassA = new THREE.Color('#7cb359');
  const cGrassB = new THREE.Color('#8ec468');
  const cMoss = new THREE.Color('#699e50');
  const cTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let y = getGroundH(x, z) + yOff;
    if (dropInner && Math.abs(x) < 16.5 && Math.abs(z) < 16.5) y -= 0.16;
    pos.setY(i, y);

    const dz = Math.abs(z - streamZ(x));
    if (dz < 1.65) {
      const shallowT = Math.min(1, dz / 1.65);
      cTmp.copy(cDeepBed).lerp(cShallowBed, shallowT * shallowT);
    } else if (dz < 2.28) {
      const t = (dz - 1.65) / 0.63;
      cTmp.copy(cShallowBed).lerp(cWetBank, Math.min(1, t * 1.4)).lerp(cGrassA, Math.max(0, t - 0.52) / 0.48);
    } else {
      const n = 0.5 + 0.5 * Math.sin(x * 0.28 + z * 0.24) * Math.cos(x * 0.17 - z * 0.31);
      cTmp.copy(cGrassA).lerp(cGrassB, n);
      if (Math.sin(x * 0.45) * Math.cos(z * 0.42) > 0.35) {
        cTmp.lerp(cMoss, 0.32);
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

/** 圆润自然河岸石几何体 */
function buildBoulderGeo() {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.86 + 0.16 * Math.sin(x * 2.8 + y * 2.2) * Math.cos(z * 2.6);
    pos.setXYZ(i, x * n, y * n * 0.58, z * n);
  }
  g.computeVertexNormals();
  return g;
}

/** 雕塑级流线型锦鲤身体（尖吻 -> 饱满肩背 -> 细长尾柄，告别塑料鱼雷） */
function buildKoiBodyGeo() {
  const g = new THREE.SphereGeometry(1, 18, 12);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); // +1 = 鱼头, -1 = 尾柄
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // 沿鱼身前宽后窄的自然纺锤曲线
    const t = (x + 1) * 0.5; // 0 = 尾, 1 = 头
    const profile = t > 0.68 ? Math.pow((1 - t) / 0.32, 0.55) : Math.pow(t / 0.68, 0.72);
    const widthScale = 0.088 * (0.28 + 0.72 * profile);
    const heightScale = 0.072 * (0.3 + 0.7 * profile);
    pos.setXYZ(i, x * 0.25, y * heightScale + Math.sin(t * Math.PI) * 0.008, z * widthScale);
  }
  g.computeVertexNormals();
  return g;
}

/** 飘逸叉形锦鲤尾鳍几何体 */
function buildKoiTailGeo() {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.quadraticCurveTo(-0.08, 0.04, -0.15, 0.095);
  sh.quadraticCurveTo(-0.11, 0.015, -0.075, 0);
  sh.quadraticCurveTo(-0.11, -0.015, -0.15, -0.095);
  sh.quadraticCurveTo(-0.08, -0.04, 0, 0);
  const g = new THREE.ShapeGeometry(sh, 6);
  g.rotateX(Math.PI / 2); // 水平微展飘逸尾鳍
  g.computeVertexNormals();
  return g;
}

export function SakuraTerrain({ tod, quality, textures, onGroundClick }: SakuraTerrainProps) {
  const innerGeo = useMemo(() => buildTerrainGeo(38, 96, 0, false), []);
  const outerGeo = useMemo(() => buildTerrainGeo(240, 52, -0.02, true), []);
  const riverXYGeo = useMemo(() => buildReflectorRiverGeo(), []);
  const boulderGeo = useMemo(() => buildBoulderGeo(), []);
  const koiBodyGeo = useMemo(() => buildKoiBodyGeo(), []);
  const koiTailGeo = useMemo(() => buildKoiTailGeo(), []);

  const riverUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uNight: { value: 0 },
      uBankTint: { value: new THREE.Color('#ffb6d2') },
    }),
    []
  );

  const foamUniforms = useMemo(() => ({ uTime: { value: 0 }, uNight: { value: 0 } }), []);

  // 自然湿润河床砾石（深板岩灰、苔绿、暖褐与暗玄武岩，彻底告别惨白药片）
  const pebbleRef = useRef<THREE.InstancedMesh>(null);
  const pebbles = useMemo(() => {
    const rng = makeRng(559);
    const palette = ['#5b6a70', '#6d7874', '#7a7064', '#4e5c63', '#8c887d', '#5f7062'].map((c) => new THREE.Color(c));
    return Array.from({ length: 300 }, (_, i) => {
      const px = (rng() - 0.5) * 74;
      const pz = streamZ(px) + (rng() - 0.5) * 3.3;
      const sc = 0.08 + Math.pow(rng(), 1.4) * 0.24;
      return {
        pos: [px, getGroundH(px, pz) + sc * 0.14, pz] as [number, number, number],
        rot: [(rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25] as [number, number, number],
        scale: [sc * (1.1 + rng() * 0.45), sc * 0.42, sc * (0.85 + rng() * 0.35)] as [number, number, number],
        color: palette[i % palette.length],
      };
    });
  }, []);

  // 稳重半埋护岸溪石（沿河岸水平舒展排布，严禁垂直叠罗汉）
  const boulderRef = useRef<THREE.InstancedMesh>(null);
  const boulders = useMemo(() => {
    const rng = makeRng(783);
    const list: { pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number] }[] = [];
    for (let c = 0; c < 30; c++) {
      const side = c % 2 === 0 ? 1 : -1;
      const cx = -21 + (c / 30) * 42 + (rng() - 0.5) * 0.9;
      if (Math.abs(cx) < 1.8 || Math.abs(cx + 18.5) < 2.2) continue;
      const cz = streamZ(cx) + side * (1.88 + rng() * 0.32);
      const mainS = 0.32 + rng() * 0.34;
      list.push({
        pos: [cx, getGroundH(cx, cz) - mainS * 0.22, cz],
        rot: [rng() * 0.2, rng() * Math.PI * 2, rng() * 0.2],
        scale: [mainS * 1.35, mainS * 0.62, mainS * 1.1],
      });
      // 1 颗水平相邻小伴石（不重叠不堆叠）
      const ox = cx + (rng() > 0.5 ? 1 : -1) * (mainS * 1.25 + 0.18);
      const oz = streamZ(ox) + side * (1.82 + rng() * 0.35);
      const subS = mainS * (0.48 + rng() * 0.24);
      list.push({
        pos: [ox, getGroundH(ox, oz) - subS * 0.22, oz],
        rot: [rng() * 0.25, rng() * Math.PI * 2, rng() * 0.25],
        scale: [subS * 1.25, subS * 0.58, subS],
      });
    }
    return list;
  }, []);

  // 岸边高挑蒲草/水草簇
  const reedRef = useRef<THREE.InstancedMesh>(null);
  const reeds = useMemo(() => {
    const rng = makeRng(888);
    const list: { pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number] }[] = [];
    for (let i = 0; i < 150; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const rx = -16 + rng() * 32;
      if (Math.abs(rx) < 1.85) continue;
      const rz = streamZ(rx) + side * (1.92 + rng() * 0.36);
      const ry = getGroundH(rx, rz);
      const h = 0.4 + rng() * 0.42;
      list.push({
        pos: [rx, ry + h * 0.4, rz],
        rot: [(rng() - 0.5) * 0.26, rng() * 6.28, (rng() - 0.5) * 0.26],
        scale: [0.024, h, 0.024],
      });
    }
    return list;
  }, []);

  // 10 条错峰分道游动的精致锦鲤（间距均匀，绝不互相穿模紧贴）
  const koiGroupRef = useRef<THREE.Group>(null);
  const koiMeta = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => ({
        x: -12 + i * 2.65,
        dir: i % 2 ? 1 : -1,
        lane: (i % 3 - 1) * 0.68,
        speed: 0.46 + (i % 4) * 0.11,
        phase: i * 1.45,
        bodyColor: i % 3 === 0 ? '#fff6ee' : i % 3 === 1 ? '#f7b236' : '#e85234',
        spotColor: i % 3 === 0 ? '#d93824' : i % 3 === 1 ? '#fff4d2' : '#fff6ee',
        finColor: i % 3 === 0 ? '#ffe8dc' : i % 3 === 1 ? '#ffe39c' : '#ff9b7d',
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

    textures.waterNormalTex.offset.x = (t * 0.04) % 1;
    textures.waterNormalTex.offset.y = Math.sin(t * 0.32) * 0.035;

    if (!initializedInstances.current && pebbleRef.current && boulderRef.current && reedRef.current) {
      initializedInstances.current = true;
      pebbles.forEach((p, i) => {
        dummy.position.set(...p.pos);
        dummy.rotation.set(...p.rot);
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
        const z = streamZ(k.x) + k.lane + Math.sin(t * 1.45 + k.phase) * 0.16;
        const dzdx = Math.cos(k.x * 0.14) * 1.5 * 0.14;
        koi.position.set(k.x, -0.19, z);
        // S 型身体微摆动
        const swimYaw = Math.sin(t * 7.5 + k.phase) * 0.08;
        koi.rotation.y = Math.atan2(-dzdx * k.dir, k.dir) + swimYaw;
        const tail = koi.getObjectByName('tail');
        if (tail) tail.rotation.y = Math.sin(t * 9.5 + k.phase) * 0.42;
        const finL = koi.getObjectByName('finL');
        const finR = koi.getObjectByName('finR');
        if (finL && finR) {
          const fl = Math.sin(t * 6.5 + k.phase) * 0.22;
          finL.rotation.y = 0.55 + fl;
          finR.rotation.y = -0.55 - fl;
        }
      });
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    onGroundClick(e.point.clone());
  };

  const waterBaseColor = tod === 'night' ? '#1c305e' : tod === 'dusk' ? '#6c92b8' : '#6ecce0';

  return (
    <group>
      <mesh geometry={innerGeo} receiveShadow onClick={handleClick}>
        <meshStandardMaterial
          vertexColors
          map={textures.groundPBR.map}
          normalMap={textures.groundPBR.normalMap}
          normalScale={new THREE.Vector2(0.85, 0.85)}
          roughnessMap={textures.groundPBR.roughnessMap}
          roughness={0.95}
          metalness={0}
        />
      </mesh>
      <mesh geometry={outerGeo} receiveShadow onClick={handleClick}>
        <meshStandardMaterial vertexColors roughness={0.96} metalness={0} />
      </mesh>

      {/* 自然河床湿润砾石 */}
      <instancedMesh ref={pebbleRef} args={[undefined, undefined, pebbles.length]} receiveShadow>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.78} metalness={0.04} />
      </instancedMesh>

      {/* 稳重半埋青苔护岸石 */}
      <instancedMesh ref={boulderRef} args={[boulderGeo, undefined, boulders.length]} castShadow receiveShadow>
        <meshStandardMaterial
          map={textures.stonePBR.map}
          normalMap={textures.stonePBR.normalMap}
          normalScale={new THREE.Vector2(1.2, 1.2)}
          roughnessMap={textures.stonePBR.roughnessMap}
          roughness={0.88}
        />
      </instancedMesh>

      {/* 水岸细叶水草 */}
      <instancedMesh ref={reedRef} args={[undefined, undefined, reeds.length]} castShadow>
        <cylinderGeometry args={[0.25, 1, 1, 5]} />
        <meshStandardMaterial color="#68a152" roughness={0.85} />
      </instancedMesh>

      {/* 精致流线型游动锦鲤（带胸鳍、背鳍、叉形尾鳍与鱼眼） */}
      <group ref={koiGroupRef}>
        {koiMeta.map((k, idx) => (
          <group key={idx} scale={1.12}>
            <mesh geometry={koiBodyGeo}>
              <meshStandardMaterial color={k.bodyColor} roughness={0.28} />
            </mesh>
            {/* 背部花纹斑块 */}
            <mesh position={[0.04, 0.048, 0]} scale={[0.11, 0.025, 0.052]}>
              <sphereGeometry args={[1, 10, 8]} />
              <meshStandardMaterial color={k.spotColor} roughness={0.28} />
            </mesh>
            <mesh position={[-0.08, 0.036, 0.01]} scale={[0.07, 0.02, 0.036]}>
              <sphereGeometry args={[1, 8, 6]} />
              <meshStandardMaterial color={k.spotColor} roughness={0.28} />
            </mesh>
            {/* 灵动鱼眼 */}
            {[-1, 1].map((s) => (
              <mesh key={s} position={[0.185, 0.012, s * 0.042]}>
                <sphereGeometry args={[0.011, 6, 6]} />
                <meshBasicMaterial color="#181210" />
              </mesh>
            ))}
            {/* 半透明流线胸鳍 */}
            <mesh name="finL" position={[0.07, -0.015, 0.068]} rotation={[0.15, 0.55, 0]}>
              <circleGeometry args={[0.052, 6]} />
              <meshStandardMaterial color={k.finColor} transparent opacity={0.72} side={THREE.DoubleSide} roughness={0.3} />
            </mesh>
            <mesh name="finR" position={[0.07, -0.015, -0.068]} rotation={[-0.15, -0.55, 0]}>
              <circleGeometry args={[0.052, 6]} />
              <meshStandardMaterial color={k.finColor} transparent opacity={0.72} side={THREE.DoubleSide} roughness={0.3} />
            </mesh>
            {/* 背鳍 */}
            <mesh position={[-0.01, 0.068, 0]} rotation={[0, 0, -0.25]} scale={[0.11, 0.045, 0.012]}>
              <sphereGeometry args={[1, 8, 6]} />
              <meshStandardMaterial color={k.finColor} transparent opacity={0.76} roughness={0.3} />
            </mesh>
            {/* 飘逸叉形尾鳍 */}
            <mesh name="tail" geometry={koiTailGeo} position={[-0.22, 0, 0]}>
              <meshStandardMaterial color={k.finColor} transparent opacity={0.82} side={THREE.DoubleSide} roughness={0.3} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 1024px 高清丝滑水面倒影（彻底消除近景像素马赛克锯齿） */}
      {quality === 'cinema' ? (
        <>
          <mesh geometry={riverXYGeo} position={[0, -0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
            <MeshReflectorMaterial
              blur={[180, 70]}
              resolution={1024}
              mixBlur={0.82}
              mixStrength={2.15}
              roughness={0.14}
              depthScale={0.28}
              minDepthThreshold={0.4}
              maxDepthThreshold={1.25}
              color={waterBaseColor}
              metalness={0.1}
              mirror={0.82}
              normalMap={textures.waterNormalTex}
              normalScale={new THREE.Vector2(0.09, 0.09)}
              transparent
              opacity={0.7}
            />
          </mesh>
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
                  float foam = smoothstep(0.75, 0.96, edge + organic * 0.12) * smoothstep(0.05, 0.65, organic + 0.35);
                  float sparkle = smoothstep(0.91, 0.995, sin(vW.x * 6.2 - uTime * 2.8) * cos(vW.z * 7.5 + uTime * 1.7));
                  vec3 col = mix(vec3(0.98, 0.99, 1.0), vec3(0.75, 0.85, 1.0), uNight);
                  float alpha = foam * 0.32 + sparkle * 0.3 * (1.0 - uNight * 0.5);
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
