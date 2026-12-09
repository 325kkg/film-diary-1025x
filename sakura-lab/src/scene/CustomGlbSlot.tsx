import { Suspense, useEffect, useMemo } from 'react';
import { type ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

function GlbInner({ url, onObjectClick }: { url: string; onObjectClick: (name: string, pt: THREE.Vector3) => void }) {
  const { scene } = useGLTF(url);

  const normalized = useMemo(() => {
    const clone = scene.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.01);
    const scale = 18 / maxDim;
    clone.scale.setScalar(scale);
    clone.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    clone.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    return clone;
  }, [scene]);

  useEffect(() => {
    return () => {
      useGLTF.clear(url);
    };
  }, [url]);

  return (
    <primitive
      object={normalized}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (e.delta > 6) return;
        e.stopPropagation();
        onObjectClick(e.object.name || '场景模型', e.point.clone());
      }}
    />
  );
}

export function CustomGlbSlot({
  url,
  onObjectClick,
}: {
  url: string;
  onObjectClick: (name: string, pt: THREE.Vector3) => void;
}) {
  return (
    <Suspense fallback={null}>
      <GlbInner url={url} onObjectClick={onObjectClick} />
    </Suspense>
  );
}
