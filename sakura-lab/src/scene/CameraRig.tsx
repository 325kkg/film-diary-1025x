import { type ComponentRef, type MutableRefObject, useEffect, useRef } from 'react';
import { CameraControls } from '@react-three/drei';
import * as THREE from 'three';
import type { CameraPresetKey, CameraPreset } from '../types';

export const CAMERA_PRESETS: Record<CameraPresetKey, CameraPreset> = {
  overview: { pos: [7.8, 5.1, 12.8], target: [0, 1.65, -2.8] },
  bridge: { pos: [4.6, 2.5, 4.8], target: [0, 0.85, -1.2] },
  torii: { pos: [3.6, 3.2, -1.8], target: [0, 2.2, -9.2] },
  pet: { pos: [2.8, 1.8, 6.0], target: [0.2, 0.72, 3.0] },
};

interface CameraRigProps {
  preset: CameraPresetKey;
  presetNonce: number;
  panMode: boolean;
  petPosRef: MutableRefObject<THREE.Vector3>;
}

export function CameraRig({ preset, presetNonce, panMode, petPosRef }: CameraRigProps) {
  const controlsRef = useRef<ComponentRef<typeof CameraControls>>(null);

  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    ctrl.setBoundary(new THREE.Box3(new THREE.Vector3(-42, 0.2, -42), new THREE.Vector3(42, 24, 42)));
    const p = CAMERA_PRESETS.overview;
    ctrl.setLookAt(p.pos[0], p.pos[1], p.pos[2], p.target[0], p.target[1], p.target[2], false);
  }, []);

  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl || presetNonce === 0) return;
    if (preset === 'pet') {
      const pp = petPosRef.current;
      ctrl.setLookAt(pp.x + 2.6, pp.y + 1.8, pp.z + 3.8, pp.x, pp.y + 0.72, pp.z, true);
      return;
    }
    const p = CAMERA_PRESETS[preset];
    ctrl.setLookAt(p.pos[0], p.pos[1], p.pos[2], p.target[0], p.target[1], p.target[2], true);
  }, [preset, presetNonce, petPosRef]);

  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const ACTION = (
      ctrl.constructor as unknown as {
        ACTION: {
          ROTATE: typeof ctrl.mouseButtons.left;
          TRUCK: typeof ctrl.mouseButtons.left;
          TOUCH_ROTATE: typeof ctrl.touches.one;
          TOUCH_TRUCK: typeof ctrl.touches.one;
        };
      }
    ).ACTION;
    ctrl.mouseButtons.left = panMode ? ACTION.TRUCK : ACTION.ROTATE;
    ctrl.touches.one = panMode ? ACTION.TOUCH_TRUCK : ACTION.TOUCH_ROTATE;
  }, [panMode]);

  return (
    <CameraControls
      ref={controlsRef}
      makeDefault
      smoothTime={0.28}
      draggingSmoothTime={0.14}
      minDistance={2.8}
      maxDistance={52}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI / 2 - 0.05}
      dollySpeed={0.9}
      truckSpeed={1.6}
      azimuthRotateSpeed={0.75}
      polarRotateSpeed={0.75}
    />
  );
}
