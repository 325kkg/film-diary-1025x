import { Suspense, useEffect, useMemo, useState } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';

const checkedUrlCache = new Map<string, Promise<boolean>>();

export function checkAssetExists(url: string): Promise<boolean> {
  if (checkedUrlCache.has(url)) {
    return checkedUrlCache.get(url)!;
  }
  const p = fetch(url, { method: 'HEAD' })
    .then((res) => {
      const ct = res.headers.get('content-type') || '';
      return res.ok && !ct.includes('text/html');
    })
    .catch(() => false);
  checkedUrlCache.set(url, p);
  return p;
}

interface GlbModelProps {
  url: string;
  targetHeight: number;
  position?: [number, number, number];
  rotationY?: number;
  onClick?: (pt: THREE.Vector3, name: string) => void;
}

function GlbModelInner({ url, targetHeight, position = [0, 0, 0], rotationY = 0, onClick }: GlbModelProps) {
  const { scene, animations } = useGLTF(url);

  const normalized = useMemo(() => {
    const clone = scene.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.y, size.x * 0.55, size.z * 0.55, 0.01);
    const scale = targetHeight / maxDim;

    clone.scale.setScalar(scale);
    clone.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

    // 统一风格化材质校准：避免外部模型过暗或像纯金属塑料
    clone.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          const std = m as THREE.MeshStandardMaterial;
          if (std && std.isMeshStandardMaterial) {
            std.roughness = THREE.MathUtils.clamp(std.roughness ?? 0.65, 0.25, 0.92);
            std.metalness = Math.min(std.metalness ?? 0.1, 0.45);
            std.envMapIntensity = 1.15;
          }
        });
      }
    });
    return clone;
  }, [scene, targetHeight]);

  const { actions } = useAnimations(animations, normalized);

  useEffect(() => {
    const names = Object.keys(actions);
    if (names.length > 0 && actions[names[0]]) {
      actions[names[0]]!.reset().fadeIn(0.3).play();
    }
    return () => {
      useGLTF.clear(url);
    };
  }, [actions, url]);

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (!onClick || e.delta > 6) return;
        e.stopPropagation();
        onClick(e.point.clone(), e.object.name || '模型部件');
      }}
    >
      <primitive object={normalized} />
    </group>
  );
}

export interface HotSwapSlotProps {
  modelUrl: string;
  targetHeight: number;
  position?: [number, number, number];
  rotationY?: number;
  onClick?: (pt: THREE.Vector3, name: string) => void;
  fallback: React.ReactNode;
}

/** 若 public/models/<name>.glb 存在则自动加载并归一化，否则无缝渲染高精内置版本 */
export function HotSwapSlot({
  modelUrl,
  targetHeight,
  position,
  rotationY,
  onClick,
  fallback,
}: HotSwapSlotProps) {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    let alive = true;
    checkAssetExists(modelUrl).then((ok) => {
      if (alive) setAvailable(ok);
    });
    return () => {
      alive = false;
    };
  }, [modelUrl]);

  if (!available) {
    return <>{fallback}</>;
  }

  return (
    <Suspense fallback={fallback}>
      <GlbModelInner
        url={modelUrl}
        targetHeight={targetHeight}
        position={position}
        rotationY={rotationY}
        onClick={onClick}
      />
    </Suspense>
  );
}

/** 整景自定义预览容器（支持拖入本地 .glb 或放置 public/models/sakura.glb） */
export function FullSceneGlb({
  url,
  onClick,
}: {
  url: string;
  onClick?: (pt: THREE.Vector3, name: string) => void;
}) {
  useFrame(() => {});
  return (
    <Suspense fallback={null}>
      <GlbModelInner url={url} targetHeight={10} position={[0, 0, 0]} onClick={onClick} />
    </Suspense>
  );
}
