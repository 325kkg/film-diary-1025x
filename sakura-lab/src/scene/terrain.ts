import * as THREE from 'three';

export function makeRng(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 溪流中心线 Z(x) */
export function streamZ(x: number): number {
  return Math.sin(x * 0.14) * 1.5 - 0.6;
}

/** 樱花溪谷舒缓地形高度 Y(x, z)：中轴缓升留出天空视野，左右缓丘自然环抱 */
export function getGroundH(x: number, z: number): number {
  const dz = Math.abs(z - streamZ(x));
  if (dz < 1.95) {
    return -0.58 + (dz / 1.95) * 0.58;
  }
  const slope = Math.min(3.1, Math.pow(Math.max(0, dz - 1.95), 1.04) * 0.085);
  const sideHill = Math.min(2.4, Math.pow(Math.max(0, Math.abs(x) - 8.5), 1.15) * 0.09);
  return slope + sideHill + 0.14 * Math.sin(x * 0.11) * Math.cos(z * 0.11);
}

/** 计算地形局部法线（用于落樱、砾石精准贴合斜坡不穿模） */
export function getGroundNormal(x: number, z: number, out = new THREE.Vector3()): THREE.Vector3 {
  const eps = 0.18;
  const hL = getGroundH(x - eps, z);
  const hR = getGroundH(x + eps, z);
  const hD = getGroundH(x, z - eps);
  const hU = getGroundH(x, z + eps);
  return out.set(hL - hR, 2 * eps, hD - hU).normalize();
}

/** 拱桥表面高度（供康康过桥） */
export function getWalkH(x: number, z: number): number {
  if (Math.abs(x) < 1.05) {
    const u = (z - streamZ(0)) / 2.45;
    if (Math.abs(u) <= 1) {
      return (1 - u * u) * 0.78 + 0.18;
    }
  }
  return Math.max(0.02, getGroundH(x, z));
}

export function isWalkable(x: number, z: number): boolean {
  if (Math.hypot(x, z) > 13.8) return false;
  if (Math.abs(x) < 0.95 && Math.abs(z - streamZ(0)) <= 2.6) return true;
  return Math.abs(z - streamZ(x)) > 1.88;
}
