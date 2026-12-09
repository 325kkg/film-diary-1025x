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
  const cTmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let y = getGroundH(x, z) + yOff;
    if (dropInner && Math.abs(x) < 16.5 && Math.abs(z) < 16.5) y -= 0.16;
    pos.setY(i, y);
    if (y < 0.02) cTmp.set('#9abdc7');
    else if (Math.sin(x * 0.55 + z * 0.55) > 0.28) cTmp.set('#f5cedc');
    else cTmp.set('#9ed47b');
    cols[i * 3] = cTmp.r;
    cols[i * 3 + 1] = cTmp.g;
    cols[i * 3 + 2] = cTmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

export function SakuraTerrain({ tod, quality, textures, onGroundClick }: SakuraTerrainProps) {
  const innerGeo = useMemo(() => buildTerrainGeo(38, 96, 0, false), []);
  const outerGeo = useMemo(() => buildTerrainGeo(240, 52, -0.02, true), []);

  // 弯曲清澈溪流几何体
  const riverGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(210, 4.7, 96, 10);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setZ(i, pos.getZ(i) + streamZ(pos.getX(i)));
    }
    g.computeVertexNormals();
    return g;
  }, []);

  const riverUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uNight: { value: 0 },
      uBankTint: { value: new THREE.Color('#ffb6d2') },
    }),
    []
  );

  // 溪底鹅卵石
  const pebbleRef = useRef<THREE.InstancedMesh>(null);
  const pebbles = useMemo(() => {
    const rng = makeRng(555);
    const palette = ['#9eb2b8', '#b8c2c7', '#8799a1', '#d4cfc7'].map((c) => new THREE.Color(c));
    return Array.from({ length: 220 }, (_, i) => {
      const px = (rng() - 0.5) * 76;
      const pz = streamZ(px) + (rng() - 0.5) * 3.4;
      const sc = 0.12 + rng() * 0.22;
      return {
        pos: [px, getGroundH(px, pz) + 0.04, pz] as [number, number, number],
        rotY: rng() * Math.PI * 2,
        scale: [sc * 1.2, sc * 0.55, sc] as [number, number, number],
        color: palette[i % palette.length],
      };
    });
  }, []);

  // 10 条花色锦鲤
  const koiGroupRef = useRef<THREE.Group>(null);
  const koiMeta = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => ({
        x: -12 + i * 2.6,
        dir: i % 2 ? 1 : -1,
        lane: ((i % 3) - 1) * 0.65,
        speed: 0.55 + (i % 4) * 0.14,
        phase: i * 1.25,
        bodyColor: i % 3 === 0 ? '#fff5ec' : i % 3 === 1 ? '#ffb536' : '#ff6142',
        spotColor: i % 3 === 0 ? '#e8432e' : i % 3 === 1 ? '#ffe484' : '#fff5ec',
      })),
    []
  );

  const initializedPebbles = useRef(false);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    riverUniforms.uTime.value = t;
    const nightTarget = tod === 'night' ? 1 : tod === 'dusk' ? 0.3 : 0;
    riverUniforms.uNight.value += (nightTarget - riverUniforms.uNight.value) * Math.min(1, dt * 3.5);

    // 滚动水波法线贴图，让电影档镜像倒影产生真实水波涟漪
    textures.waterNormalTex.offset.x = (t * 0.045) % 1;
    textures.waterNormalTex.offset.y = Math.sin(t * 0.35) * 0.04;

    if (!initializedPebbles.current && pebbleRef.current) {
      initializedPebbles.current = true;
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

  const waterBaseColor = tod === 'night' ? '#243a6b' : tod === 'dusk' ? '#6fa8c9' : '#68cde3';

  return (
    <group>
      <mesh geometry={innerGeo} receiveShadow onClick={handleClick}>
        <meshStandardMaterial vertexColors roughness={0.92} metalness={0} />
      </mesh>
      <mesh geometry={outerGeo} receiveShadow onClick={handleClick}>
        <meshStandardMaterial vertexColors roughness={0.95} metalness={0} />
      </mesh>

      {/* 溪底鹅卵石 */}
      <instancedMesh ref={pebbleRef} args={[undefined, undefined, pebbles.length]} receiveShadow>
        <sphereGeometry args={[1, 7, 5]} />
        <meshStandardMaterial roughness={0.72} metalness={0.05} />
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

      {/* 双端自适应溪水：电影档开真实平面镜面倒影，流畅档用轻量菲涅尔着色器 */}
      {quality === 'cinema' ? (
        <mesh geometry={riverGeo} position={[0, -0.08, 0]} renderOrder={2}>
          <MeshReflectorMaterial
            blur={[260, 80]}
            resolution={512}
            mixBlur={0.85}
            mixStrength={1.45}
            roughness={0.28}
            depthScale={0.5}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.25}
            color={waterBaseColor}
            metalness={0.12}
            mirror={0.62}
            normalMap={textures.waterNormalTex}
            normalScale={new THREE.Vector2(0.18, 0.18)}
            transparent
            opacity={0.78}
          />
        </mesh>
      ) : (
        <mesh geometry={riverGeo} position={[0, -0.09, 0]} renderOrder={2}>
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
                wp.y += sin(wp.x * 1.1 - uTime * 2.4 + wp.z * 0.9) * 0.022;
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
                vec3 base = mix(vec3(0.28, 0.75, 0.90), vec3(0.55, 0.90, 0.98), smoothstep(-0.3, 0.85, flow));
                float bankMask = smoothstep(0.18, 0.92, edge) * (0.58 + 0.42 * sin(p.x * 0.55 + uTime * 0.6));
                base = mix(base, uBankTint, bankMask * 0.52 * (1.0 - uNight * 0.5));
                base += vec3(0.24, 0.30, 0.32) * smoothstep(0.65, 0.96, flow) * (1.0 - uNight * 0.65);
                base = mix(base, base * vec3(0.30, 0.36, 0.64), uNight);
                float foam = smoothstep(0.76, 0.96, edge) * (0.5 + 0.5 * sin(p.x * 3.0 - uTime * 2.5));
                vec3 col = mix(base, vec3(0.98, 0.99, 1.0), foam * 0.55);
                float alpha = mix(0.38, 0.66, 1.0 - edge * 0.48) * smoothstep(1.0, 0.85, edge);
                gl_FragColor = vec4(col, alpha);
              }
            `}
          />
        </mesh>
      )}
    </group>
  );
}
