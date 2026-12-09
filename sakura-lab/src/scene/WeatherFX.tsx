import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { WeatherMode } from '../types';
import { makeRng } from './terrain';

export function WeatherFX({ weather }: { weather: WeatherMode }) {
  const rainRef = useRef<THREE.InstancedMesh>(null);
  const drops = useMemo(() => {
    const rng = makeRng(4242);
    return Array.from({ length: 180 }, () => ({
      x: (rng() - 0.5) * 34,
      y: rng() * 14,
      z: (rng() - 0.5) * 34,
      speed: 13 + rng() * 5,
    }));
  }, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((_, delta) => {
    if (weather !== 'rain' || !rainRef.current) return;
    const dt = Math.min(delta, 0.05);
    drops.forEach((d, i) => {
      d.y -= d.speed * dt;
      d.x += 1.2 * dt;
      if (d.y < 0.05) {
        d.y = 12 + (i % 5) * 0.7;
        d.x = ((i * 11.7) % 34) - 17;
      }
      dummy.position.set(d.x, d.y, d.z);
      dummy.rotation.set(0, 0, -0.09);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      rainRef.current!.setMatrixAt(i, dummy.matrix);
    });
    rainRef.current.instanceMatrix.needsUpdate = true;
  });

  if (weather !== 'rain') return null;

  return (
    <instancedMesh ref={rainRef} args={[undefined, undefined, drops.length]} frustumCulled={false}>
      <boxGeometry args={[0.018, 0.62, 0.018]} />
      <meshBasicMaterial color="#d8ecff" transparent opacity={0.48} />
    </instancedMesh>
  );
}
