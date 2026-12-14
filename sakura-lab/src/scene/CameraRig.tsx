import { type ComponentRef, type MutableRefObject, useEffect, useRef } from 'react';
import { CameraControls } from '@react-three/drei';
import * as THREE from 'three';
import type { CameraPresetKey, CameraPreset, SceneId } from '../types';

export const SCENE_CAMERA_PRESETS: Record<SceneId, Record<CameraPresetKey, CameraPreset>> = {
  sakura: {
    overview: { pos: [5.8, 2.75, 11.2], target: [0, 2.05, -4.8] },
    spotA: { pos: [4.4, 2.2, 4.9], target: [0, 0.95, -1.5] },
    spotB: { pos: [3.4, 2.5, -1.6], target: [0, 2.3, -9.2] },
    pet: { pos: [2.6, 1.55, 5.8], target: [0.2, 0.72, 3.0] },
  },
  beach: {
    overview: { pos: [7.2, 3.3, 12.2], target: [0, 1.35, -3.2] },
    spotA: { pos: [4.6, 2.1, 3.2], target: [-0.8, 0.65, -5.2] },
    spotB: { pos: [6.8, 2.1, 7.6], target: [3.6, 1.15, 2.6] },
    pet: { pos: [2.8, 1.55, 6.4], target: [0.4, 0.72, 3.2] },
  },
  sydney: {
    overview: { pos: [5.6, 3.1, 12.6], target: [0, 2.3, -6.0] },
    spotA: { pos: [2.8, 2.1, 4.8], target: [0, 2.2, -9.0] },
    spotB: { pos: [4.2, 2.8, -6.5], target: [0, 2.4, -24.0] },
    pet: { pos: [2.6, 1.55, 6.2], target: [0.3, 0.72, 3.2] },
  },
  room: {
    overview: { pos: [4.9, 3.4, 5.8], target: [-0.3, 1.1, -0.4] },
    spotA: { pos: [2.8, 1.9, 3.6], target: [-1.4, 0.95, -1.2] },
    spotB: { pos: [2.6, 2.2, 2.8], target: [0.2, 1.4, -3.0] },
    pet: { pos: [2.3, 1.45, 3.2], target: [0.4, 0.65, 0.6] },
  },
};

interface CameraRigProps {
  sceneId: SceneId;
  preset: CameraPresetKey;
  presetNonce: number;
  panMode: boolean;
  petPosRef: MutableRefObject<THREE.Vector3>;
}

export function CameraRig({ sceneId, preset, presetNonce, panMode, petPosRef }: CameraRigProps) {
  const controlsRef = useRef<ComponentRef<typeof CameraControls>>(null);
  const firstMount = useRef(true);

  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    ctrl.setBoundary(new THREE.Box3(new THREE.Vector3(-42, 0.25, -42), new THREE.Vector3(42, 24, 42)));
    const p = SCENE_CAMERA_PRESETS[sceneId].overview;
    ctrl.setLookAt(p.pos[0], p.pos[1], p.pos[2], p.target[0], p.target[1], p.target[2], !firstMount.current);
    firstMount.current = false;
  }, [sceneId]);

  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl || presetNonce === 0) return;
    if (preset === 'pet') {
      const pp = petPosRef.current;
      ctrl.setLookAt(pp.x + 2.3, pp.y + 1.45, pp.z + 3.3, pp.x, pp.y + 0.7, pp.z, true);
      return;
    }
    const p = SCENE_CAMERA_PRESETS[sceneId][preset];
    ctrl.setLookAt(p.pos[0], p.pos[1], p.pos[2], p.target[0], p.target[1], p.target[2], true);
  }, [sceneId, preset, presetNonce, petPosRef]);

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
      minDistance={2.2}
      maxDistance={sceneId === 'room' ? 16 : 52}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI / 2 - 0.04}
      dollySpeed={0.9}
      truckSpeed={1.6}
      azimuthRotateSpeed={0.75}
      polarRotateSpeed={0.75}
    />
  );
}
