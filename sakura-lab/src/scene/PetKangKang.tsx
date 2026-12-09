import { type MutableRefObject, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { SceneTextureBundle } from './textures';
import { HotSwapSlot } from './GlbSlot';
import { getWalkH, isWalkable } from './terrain';

interface PetKangKangProps {
  textures: SceneTextureBundle;
  walkTarget: THREE.Vector3 | null;
  petPosRef: MutableRefObject<THREE.Vector3>;
  onPetClick: () => void;
}

const WOOL_CURLS: [number, number, number, number, string][] = [
  [0, 0.54, 0.32, 0.21, '#fffdf8'],
  [-0.16, 0.56, 0.27, 0.19, '#fffdf8'],
  [0.16, 0.56, 0.27, 0.19, '#fffdf8'],
  [-0.29, 0.56, 0.1, 0.23, '#faf5ea'],
  [0.29, 0.56, 0.1, 0.23, '#faf5ea'],
  [-0.3, 0.54, -0.11, 0.24, '#f2e8d8'],
  [0.3, 0.54, -0.11, 0.24, '#f2e8d8'],
  [0, 0.76, 0.08, 0.24, '#fffdf8'],
  [0, 0.77, -0.12, 0.25, '#fffdf8'],
  [0, 0.6, -0.32, 0.23, '#faf5ea'],
];

export function PetKangKang({ textures, walkTarget, petPosRef, onPetClick }: PetKangKangProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const legsRef = useRef<THREE.Group>(null);
  const hopTimer = useRef(0);
  const targetRef = useRef<THREE.Vector3 | null>(null);

  if (walkTarget && (!targetRef.current || !targetRef.current.equals(walkTarget))) {
    if (isWalkable(walkTarget.x, walkTarget.z)) {
      targetRef.current = walkTarget.clone();
    }
  }

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const root = rootRef.current;
    const body = bodyRef.current;
    if (!root || !body) return;

    let moving = false;
    if (targetRef.current) {
      const dx = targetRef.current.x - root.position.x;
      const dz = targetRef.current.z - root.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.18) {
        targetRef.current = null;
      } else {
        moving = true;
        const step = Math.min(dist, 2.5 * dt);
        const nx = root.position.x + (dx / dist) * step;
        const nz = root.position.z + (dz / dist) * step;
        if (isWalkable(nx, nz)) {
          root.position.set(nx, getWalkH(nx, nz), nz);
        } else {
          targetRef.current = null;
        }
        const wantY = Math.atan2(dx, dz);
        let diff = wantY - root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        root.rotation.y += diff * Math.min(1, dt * 10);
      }
    }

    petPosRef.current.copy(root.position);

    let wantY = Math.sin(t * 2.4) * 0.025;
    let rotY = 0;
    if (hopTimer.current > 0) {
      hopTimer.current = Math.max(0, hopTimer.current - dt);
      const u = 1 - hopTimer.current / 0.72;
      wantY = Math.abs(Math.sin(u * Math.PI)) * 0.55;
      rotY = u * Math.PI * 2;
    } else if (moving) {
      wantY = Math.abs(Math.sin(t * 14)) * 0.12;
    }

    body.position.y += (wantY - body.position.y) * Math.min(1, dt * 14);
    body.rotation.y = rotY;

    if (legsRef.current) {
      legsRef.current.children.forEach((leg, i) => {
        const targetRot = moving ? Math.sin(t * 14 + (i % 2 ? Math.PI : 0)) * 0.52 : 0;
        leg.rotation.x += (targetRot - leg.rotation.x) * Math.min(1, dt * 12);
      });
    }
  });

  const woolMatProps = {
    map: textures.woolPBR.map,
    normalMap: textures.woolPBR.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.woolPBR.roughnessMap,
    roughness: 0.92,
  };

  return (
    <group
      ref={rootRef}
      name="Pet"
      position={[0.2, getWalkH(0.2, 3.0), 3.0]}
      onClick={(e) => {
        if (e.delta > 6) return;
        e.stopPropagation();
        hopTimer.current = 0.72;
        onPetClick();
      }}
    >
      {/* 柔和接地投影，让康康与草地/木桥扎实贴合 */}
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 16]} />
        <meshBasicMaterial color="#2a2433" transparent opacity={0.28} depthWrite={false} />
      </mesh>

      <group ref={bodyRef}>
        <HotSwapSlot
          modelUrl="./models/kangkang.glb"
          targetHeight={1.25}
          fallback={
            <>
              <group ref={legsRef}>
                {[
                  [-0.18, 0.34, 0.17],
                  [0.18, 0.34, 0.17],
                  [-0.18, 0.34, -0.18],
                  [0.18, 0.34, -0.18],
                ].map(([lx, ly, lz], i) => (
                  <group key={i} position={[lx, ly, lz]}>
                    <mesh position={[0, -0.14, 0]} castShadow>
                      <cylinderGeometry args={[0.06, 0.05, 0.24, 10]} />
                      <meshStandardMaterial color="#705447" roughness={0.88} />
                    </mesh>
                    <mesh position={[0, -0.27, 0.01]} scale={[0.065, 0.045, 0.075]} castShadow>
                      <sphereGeometry args={[1, 10, 8]} />
                      <meshStandardMaterial color="#3b2a23" roughness={0.78} />
                    </mesh>
                  </group>
                ))}
              </group>

              <mesh position={[0, 0.56, -0.02]} scale={[0.37, 0.33, 0.41]} castShadow>
                <sphereGeometry args={[1, 18, 14]} />
                <meshStandardMaterial color="#fdf9f0" {...woolMatProps} />
              </mesh>
              {WOOL_CURLS.map(([x, y, z, r, col], i) => (
                <mesh key={i} position={[x, y, z]} scale={[r, r * 0.92, r]} castShadow>
                  <sphereGeometry args={[1, 14, 10]} />
                  <meshStandardMaterial color={col} {...woolMatProps} />
                </mesh>
              ))}

              <group position={[0, 0.76, 0.36]} scale={1.06}>
                <mesh scale={[0.29, 0.27, 0.26]} castShadow>
                  <sphereGeometry args={[1, 18, 14]} />
                  <meshStandardMaterial color="#705447" roughness={0.86} />
                </mesh>
                {[
                  [0, 0.25, 0.05, 0.17],
                  [-0.14, 0.22, 0.04, 0.13],
                  [0.14, 0.22, 0.04, 0.13],
                ].map(([bx, by, bz, br], i) => (
                  <mesh key={i} position={[bx, by, bz]} castShadow>
                    <sphereGeometry args={[br, 12, 10]} />
                    <meshStandardMaterial color="#fffdf8" {...woolMatProps} />
                  </mesh>
                ))}
                {[-1, 1].map((sx) => (
                  <mesh
                    key={sx}
                    position={[sx * 0.32, 0.02, -0.01]}
                    rotation={[0, 0, -sx * 0.55]}
                    scale={[0.15, 0.075, 0.06]}
                    castShadow
                  >
                    <sphereGeometry args={[1, 10, 8]} />
                    <meshStandardMaterial color="#705447" roughness={0.88} />
                  </mesh>
                ))}
                {[-1, 1].map((sx) => (
                  <group key={sx} position={[sx * 0.12, 0.03, 0.24]} rotation={[0, sx * 0.24, 0]}>
                    <mesh scale={[0.055, 0.064, 0.036]}>
                      <sphereGeometry args={[1, 12, 10]} />
                      <meshStandardMaterial color="#1f1410" roughness={0.18} />
                    </mesh>
                    <mesh position={[-0.016, 0.022, 0.034]}>
                      <sphereGeometry args={[0.016, 8, 6]} />
                      <meshBasicMaterial color="#ffffff" />
                    </mesh>
                  </group>
                ))}
                <mesh position={[0, -0.035, 0.27]} scale={[0.042, 0.028, 0.024]}>
                  <sphereGeometry args={[1, 8, 6]} />
                  <meshStandardMaterial color="#f2a2a8" roughness={0.62} />
                </mesh>
                {/* 莫兰迪雾霾蓝绒面派对帽，色彩与古风樱花庭院更协调 */}
                <group position={[0, 0.36, -0.01]} rotation={[0, 0, -0.08]}>
                  <mesh position={[0, 0.15, 0]} castShadow>
                    <coneGeometry args={[0.14, 0.32, 12]} />
                    <meshStandardMaterial color="#6789bd" roughness={0.78} />
                  </mesh>
                  <mesh position={[0, 0.32, 0]}>
                    <sphereGeometry args={[0.055, 10, 8]} />
                    <meshStandardMaterial color="#f2ca68" roughness={0.62} />
                  </mesh>
                </group>
              </group>
            </>
          }
        />
      </group>
    </group>
  );
}
