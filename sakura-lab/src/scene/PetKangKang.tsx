import { type MutableRefObject, useEffect, useMemo, useRef } from 'react';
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

/**
 * 辅助函数：将任意索引球体网格的重合缝线顶点法线做平滑平均，彻底消除任何硬棱或接缝
 */
function smoothSeamNormals(g: THREE.BufferGeometry) {
  g.computeVertexNormals();
  const pos = g.attributes.position;
  const nrm = g.attributes.normal;
  const buckets = new Map<string, number[]>();

  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`;
    const list = buckets.get(key);
    if (list) list.push(i);
    else buckets.set(key, [i]);
  }

  buckets.forEach((idxs) => {
    if (idxs.length <= 1) return;
    let nx = 0,
      ny = 0,
      nz = 0;
    for (const i of idxs) {
      nx += nrm.getX(i);
      ny += nrm.getY(i);
      nz += nrm.getZ(i);
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    for (const i of idxs) {
      nrm.setXYZ(i, nx, ny, nz);
    }
  });
  nrm.needsUpdate = true;
}

/**
 * 1. 丝滑蓬松雕塑级圆滚滚羊毛身体（索引 SphereGeometry + 缝线法线焊接，100% 柔润无三角硬棱！）
 */
function buildSculptedWoolBodyGeo() {
  const g = new THREE.SphereGeometry(1, 48, 36);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const sx = x * 0.42;
    const sy = y * 0.35;
    const sz = z * 0.46;

    // 柔和圆润的云团卷毛起伏（纯 3D 连续函数，无硬折面）
    const puff =
      0.026 * Math.sin(x * 6.5 + y * 5.2) * Math.cos(z * 6.0) +
      0.016 * Math.cos(x * 10.2 - z * 8.8 + y * 3.8);

    const len = Math.hypot(x, y, z) || 1;
    pos.setXYZ(i, sx + (x / len) * puff, sy + (y / len) * puff, sz + (z / len) * puff);
  }
  smoothSeamNormals(g);
  return g;
}

/**
 * 2. 丝滑圆润毛绒球几何体（用于围领卷毛、刘海、尾巴、腿部毛袖、帽檐白边与帽顶毛线球）
 */
function buildFluffyPuffGeo(wSegs = 24, hSegs = 18, amp = 0.068) {
  const g = new THREE.SphereGeometry(1, wSegs, hSegs);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      1.0 +
      amp * Math.sin(x * 5.8 + y * 4.8) * Math.cos(z * 5.6) +
      amp * 0.45 * Math.cos(x * 9.5 - z * 9.0);
    pos.setXYZ(i, x * n, y * n, z * n);
  }
  smoothSeamNormals(g);
  return g;
}

/**
 * 3. 密闭光滑派对帽几何体（手写无缝圆锥网格，彻底杜绝 ConeGeometry 多段撕裂透空 Bug！）
 */
function buildWatertightHatGeo() {
  const radSegs = 40;
  const ringSegs = 6;
  const rTop = 0.012;
  const rBot = 0.138;
  const height = 0.33;

  const P: number[] = [];
  const U: number[] = [];
  const I: number[] = [];

  for (let r = 0; r <= ringSegs; r++) {
    const v = r / ringSegs; // 0 = 帽顶, 1 = 帽檐
    const rad = rTop + (rBot - rTop) * v;
    const py = height * (1 - v);
    for (let s = 0; s <= radSegs; s++) {
      const u = s / radSegs;
      const ang = u * Math.PI * 2;
      P.push(Math.cos(ang) * rad, py, Math.sin(ang) * rad);
      U.push(u, v);
    }
  }

  const stride = radSegs + 1;
  for (let r = 0; r < ringSegs; r++) {
    for (let s = 0; s < radSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      I.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.setIndex(I);
  smoothSeamNormals(geo);
  return geo;
}

/**
 * 4. 雕塑级 Q 版小羊头部（圆润鼓脸颊 + 微凸可爱吻部 + 轻微眼窝包裹）
 */
function buildSculptedHeadGeo() {
  const g = new THREE.SphereGeometry(1, 36, 28);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * 0.285;
    let y = pos.getY(i) * 0.265;
    let z = pos.getZ(i) * 0.265;

    const cheek = Math.exp(-Math.pow((y + 0.05) / 0.11, 2) - Math.pow((z - 0.07) / 0.14, 2));
    x += Math.sign(x) * cheek * 0.024;

    if (z > 0.08) {
      const snout = Math.exp(-Math.pow(x / 0.12, 2) - Math.pow((y + 0.045) / 0.09, 2));
      z += snout * 0.036;
    }

    if (z > 0.12) {
      const eyeL = Math.exp(-Math.pow((x + 0.105) / 0.062, 2) - Math.pow((y - 0.028) / 0.062, 2));
      const eyeR = Math.exp(-Math.pow((x - 0.105) / 0.062, 2) - Math.pow((y - 0.028) / 0.062, 2));
      z -= (eyeL + eyeR) * 0.026;
    }

    pos.setXYZ(i, x, y, z);
  }
  smoothSeamNormals(g);
  return g;
}

/**
 * 5. 饱满圆润自然微垂小羊耳
 */
function buildSculptedEarGeo() {
  const g = new THREE.SphereGeometry(1, 24, 16);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = (x + 1) * 0.5;

    const taper = 0.58 + 0.42 * Math.sin(Math.pow(u, 0.72) * Math.PI);
    const ex = u * 0.24;
    const droop = -u * u * 0.06;
    const ey = y * 0.066 * taper + droop;
    let ez = z * 0.044 * taper;
    if (z > 0 && u > 0.2 && u < 0.85) {
      ez *= 0.48;
    }
    pos.setXYZ(i, ex, ey, ez);
  }
  smoothSeamNormals(g);
  return g;
}

/**
 * 6. 精致偶蹄小羊蹄（带前方小分叉缺口）
 */
function buildClovenHoofGeo() {
  const g = new THREE.SphereGeometry(1, 20, 14);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * 0.062;
    let y = pos.getY(i) * 0.046;
    let z = pos.getZ(i) * 0.072;
    if (y < -0.022) y = -0.022;
    if (z > 0.025) {
      const cleft = Math.exp(-Math.pow(x / 0.015, 2));
      z -= cleft * 0.018;
    }
    pos.setXYZ(i, x, y, z);
  }
  smoothSeamNormals(g);
  return g;
}

/**
 * 7. 温柔 ω 微笑小嘴曲线
 */
function buildSmileGeo() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.046, 0.008, -0.004),
    new THREE.Vector3(-0.022, -0.011, 0.004),
    new THREE.Vector3(0, 0.004, 0.008),
    new THREE.Vector3(0.022, -0.011, 0.004),
    new THREE.Vector3(0.046, 0.008, -0.004),
  ]);
  return new THREE.TubeGeometry(curve, 18, 0.0062, 8, false);
}

/**
 * 8. 灵动动漫手绘眼球贴图（深焦糖虹膜 + 琥珀月牙反光 + 烘焙双高光）
 */
function buildKangkangEyeTex(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createRadialGradient(128, 128, 16, 128, 128, 128);
  bg.addColorStop(0, '#160d0a');
  bg.addColorStop(0.55, '#2b1912');
  bg.addColorStop(0.88, '#4a2b1d');
  bg.addColorStop(1, '#1a0f0c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const glow = ctx.createRadialGradient(128, 178, 8, 128, 178, 72);
  glow.addColorStop(0, 'rgba(214, 144, 92, 0.88)');
  glow.addColorStop(0.55, 'rgba(168, 96, 56, 0.45)');
  glow.addColorStop(1, 'rgba(168, 96, 56, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(128, 174, 72, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#120a08';
  ctx.beginPath();
  ctx.arc(128, 126, 46, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.beginPath();
  ctx.ellipse(92, 86, 26, 22, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 250, 240, 0.82)';
  ctx.beginPath();
  ctx.arc(164, 162, 10, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 9. 512px 莫兰迪天蓝针织毛毡波点派对帽贴图
 */
function buildPartyHatTex(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#5a80ba');
  grad.addColorStop(0.55, '#6e94cc');
  grad.addColorStop(1, '#587db5');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4200; i++) {
    const x = (i * 73.1) % size;
    const y = (i * 137.7) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(32,48,82,0.06)';
    ctx.fillRect(x, y, 3, 1.5);
  }

  for (let row = 0; row < 5; row++) {
    const y = 78 + row * 86;
    const cols = 8;
    for (let c = 0; c < cols; c++) {
      const x = ((c + (row % 2) * 0.5) / cols) * size;
      ctx.fillStyle = (row + c) % 3 === 0 ? 'rgba(255, 238, 182, 0.88)' : 'rgba(255, 252, 245, 0.82)';
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = 'rgba(255, 248, 235, 0.72)';
  ctx.fillRect(0, size - 26, size, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 10. 干净奶油棉花糖 3D 柔绒材质（零硬面、零脏灰，带温暖奶油樱粉阴影补光与逆光绒边）
 */
function createPlushFleeceMaterial(baseColor: string, key: string) {
  const m = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.94,
    metalness: 0.0,
  });
  m.customProgramCacheKey = () => `kangkang-plush-fleece-v11-${key}`;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader =
      `varying vec3 vObjPos;
varying vec3 vWorldPos;
varying vec3 vWorldNorm;
` +
      sh.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vObjPos = position;
         vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`
      );

    sh.fragmentShader =
      `varying vec3 vObjPos;
varying vec3 vWorldPos;
varying vec3 vWorldNorm;
` +
      sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `// 极柔细 3D 绒毛织感（柔和不脏、无任何坑洞）
         float _curl = sin(vObjPos.x * 24.0 + sin(vObjPos.y * 20.0)) * cos(vObjPos.z * 24.0 + cos(vObjPos.x * 18.0));
         gl_FragColor.rgb *= (0.985 + 0.025 * _curl);

         // 逆光棉花糖柔边（Fresnel Fuzz）+ 干净暖奶油暗部补光，彻底提亮背光面
         vec3 _vDir = normalize(cameraPosition - vWorldPos);
         float _ndv = clamp(dot(normalize(vWorldNorm), _vDir), 0.0, 1.0);
         float _rimFuzz = pow(1.0 - _ndv, 2.2);
         float _shade = 1.0 - clamp(vWorldNorm.y * 0.5 + 0.5, 0.0, 1.0);
         gl_FragColor.rgb += vec3(0.24, 0.22, 0.21) * _rimFuzz * 0.68;
         gl_FragColor.rgb += vec3(0.14, 0.11, 0.13) * _shade * 0.65;
         #include <dithering_fragment>`
      );
  };
  return m;
}

/** 温润焦糖奶茶棕皮肤短绒材质 */
function createCaramelSkinMaterial() {
  const m = new THREE.MeshStandardMaterial({
    color: '#7f5e4d',
    roughness: 0.88,
    metalness: 0.0,
  });
  m.customProgramCacheKey = () => 'kangkang-caramel-skin-v11';
  m.onBeforeCompile = (sh) => {
    sh.vertexShader =
      `varying vec3 vSkinWPos;
varying vec3 vSkinWNorm;
` +
      sh.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vSkinWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vSkinWNorm = normalize(mat3(modelMatrix) * objectNormal);`
      );
    sh.fragmentShader =
      `varying vec3 vSkinWPos;
varying vec3 vSkinWNorm;
` +
      sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `vec3 _sv = normalize(cameraPosition - vSkinWPos);
         float _srim = pow(1.0 - clamp(dot(normalize(vSkinWNorm), _sv), 0.0, 1.0), 2.5);
         gl_FragColor.rgb += vec3(0.15, 0.11, 0.09) * _srim;
         #include <dithering_fragment>`
      );
  };
  return m;
}

const NECK_RUFF: [number, number, number, number][] = [
  [0, 0.57, 0.34, 0.145],
  [-0.13, 0.58, 0.31, 0.135],
  [0.13, 0.58, 0.31, 0.135],
  [-0.21, 0.65, 0.23, 0.13],
  [0.21, 0.65, 0.23, 0.13],
  [-0.14, 0.75, 0.16, 0.132],
  [0.14, 0.75, 0.16, 0.132],
  [0, 0.77, 0.14, 0.138],
];

const FOREHEAD_CURLS: [number, number, number, number][] = [
  [0, 0.215, 0.105, 0.108],
  [-0.088, 0.205, 0.102, 0.095],
  [0.088, 0.205, 0.102, 0.095],
  [-0.155, 0.17, 0.075, 0.082],
  [0.155, 0.17, 0.075, 0.082],
  [-0.055, 0.24, 0.035, 0.098],
  [0.055, 0.24, 0.035, 0.098],
];

const HAT_TRIM_PUFFS = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2;
  return [Math.cos(a) * 0.136, 0.01, Math.sin(a) * 0.136] as [number, number, number];
});

export function PetKangKang({ textures, walkTarget, petPosRef, onPetClick }: PetKangKangProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const legsRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);
  const earLRef = useRef<THREE.Group>(null);
  const earRRef = useRef<THREE.Group>(null);
  const eyesRef = useRef<THREE.Group>(null);

  const hopTimer = useRef(0);
  const targetRef = useRef<THREE.Vector3 | null>(null);
  const blinkState = useRef({ nextAt: 2.8, progress: 0 });

  const assets = useMemo(() => {
    const bodyGeo = buildSculptedWoolBodyGeo();
    const puffGeo = buildFluffyPuffGeo(24, 18, 0.068);
    const hatGeo = buildWatertightHatGeo();
    const headGeo = buildSculptedHeadGeo();
    const earGeo = buildSculptedEarGeo();
    const hoofGeo = buildClovenHoofGeo();
    const smileGeo = buildSmileGeo();
    const eyeTex = buildKangkangEyeTex();
    const hatTex = buildPartyHatTex();

    const fleeceCreamMat = createPlushFleeceMaterial('#fffef9', 'cream');
    const fleeceWarmMat = createPlushFleeceMaterial('#fcf7ee', 'warm');
    const pomMat = createPlushFleeceMaterial('#f7d372', 'pom');
    const skinMat = createCaramelSkinMaterial();

    return {
      bodyGeo,
      puffGeo,
      hatGeo,
      headGeo,
      earGeo,
      hoofGeo,
      smileGeo,
      eyeTex,
      hatTex,
      fleeceCreamMat,
      fleeceWarmMat,
      pomMat,
      skinMat,
    };
  }, []);

  useEffect(() => {
    return () => {
      assets.bodyGeo.dispose();
      assets.puffGeo.dispose();
      assets.hatGeo.dispose();
      assets.headGeo.dispose();
      assets.earGeo.dispose();
      assets.hoofGeo.dispose();
      assets.smileGeo.dispose();
      assets.eyeTex.dispose();
      assets.hatTex.dispose();
      assets.fleeceCreamMat.dispose();
      assets.fleeceWarmMat.dispose();
      assets.pomMat.dispose();
      assets.skinMat.dispose();
    };
  }, [assets]);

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

    let wantY = Math.sin(t * 2.5) * 0.018;
    let rotY = 0;
    let bodyRoll = 0;
    if (hopTimer.current > 0) {
      hopTimer.current = Math.max(0, hopTimer.current - dt);
      const u = 1 - hopTimer.current / 0.74;
      wantY = Math.abs(Math.sin(u * Math.PI)) * 0.52;
      rotY = u * Math.PI * 2;
    } else if (moving) {
      wantY = Math.abs(Math.sin(t * 14)) * 0.11;
      bodyRoll = Math.sin(t * 7) * 0.055;
    }

    body.position.y += (wantY - body.position.y) * Math.min(1, dt * 14);
    body.rotation.y = rotY;
    body.rotation.z += (bodyRoll - body.rotation.z) * Math.min(1, dt * 10);

    if (legsRef.current) {
      legsRef.current.children.forEach((leg, i) => {
        const phase = i === 0 || i === 3 ? 0 : Math.PI;
        const targetRot = moving ? Math.sin(t * 14 + phase) * 0.48 : 0;
        leg.rotation.x += (targetRot - leg.rotation.x) * Math.min(1, dt * 13);
      });
    }

    if (headRef.current) {
      const idleTilt = moving ? Math.sin(t * 7) * 0.05 : Math.sin(t * 0.9) * 0.085;
      const idleNod = moving ? Math.abs(Math.sin(t * 14)) * 0.05 : Math.sin(t * 1.45) * 0.035;
      headRef.current.rotation.z += (idleTilt - headRef.current.rotation.z) * Math.min(1, dt * 6);
      headRef.current.rotation.x += (idleNod - headRef.current.rotation.x) * Math.min(1, dt * 6);
    }

    if (earLRef.current && earRRef.current) {
      const twitch = Math.pow(Math.max(0, Math.sin(t * 2.1) * Math.sin(t * 5.7)), 6) * 0.22;
      const flap = hopTimer.current > 0 ? Math.sin(t * 26) * 0.32 : moving ? Math.sin(t * 14) * 0.1 : 0;
      earLRef.current.rotation.z = 0.26 + twitch + flap;
      earRRef.current.rotation.z = -0.26 - twitch * 0.6 - flap;
    }

    if (tailRef.current) {
      const wagSpeed = hopTimer.current > 0 ? 22 : moving ? 14 : 5.2;
      const wagAmp = hopTimer.current > 0 ? 0.45 : moving ? 0.28 : 0.16;
      tailRef.current.rotation.y = Math.sin(t * wagSpeed) * wagAmp;
    }

    if (eyesRef.current) {
      const bs = blinkState.current;
      if (t >= bs.nextAt && bs.progress === 0) {
        bs.progress = 0.001;
      }
      if (bs.progress > 0) {
        bs.progress += dt * 7.5;
        const blinkCurve = Math.sin(Math.min(1, bs.progress) * Math.PI);
        eyesRef.current.scale.y = Math.max(0.08, 1 - blinkCurve * 0.92);
        if (bs.progress >= 1) {
          bs.progress = 0;
          bs.nextAt = t + 2.6 + (Math.sin(t * 13.7) * 0.5 + 0.5) * 3.0;
          eyesRef.current.scale.y = 1;
        }
      }
    }
  });

  const legSpecs: { pos: [number, number, number]; splayZ: number; splayX: number }[] = [
    { pos: [-0.165, 0.36, 0.165], splayZ: -0.055, splayX: 0.04 },
    { pos: [0.165, 0.36, 0.165], splayZ: 0.055, splayX: 0.04 },
    { pos: [-0.17, 0.36, -0.175], splayZ: -0.055, splayX: -0.04 },
    { pos: [0.17, 0.36, -0.175], splayZ: 0.055, splayX: -0.04 },
  ];

  return (
    <group
      ref={rootRef}
      name="Pet"
      position={[0.2, getWalkH(0.2, 3.0), 3.0]}
      onClick={(e) => {
        if (e.delta > 6) return;
        e.stopPropagation();
        hopTimer.current = 0.74;
        onPetClick();
      }}
    >
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.45, 20]} />
        <meshBasicMaterial color="#2a2433" transparent opacity={0.28} depthWrite={false} />
      </mesh>

      <group ref={bodyRef}>
        <HotSwapSlot
          modelUrl="./models/kangkang.glb"
          targetHeight={1.25}
          fallback={
            <>
              {/* 1. 精致渐细小短腿 + 丝滑羊毛裤管 + 偶蹄分叉羊蹄 */}
              <group ref={legsRef}>
                {legSpecs.map((ls, i) => (
                  <group key={i} position={ls.pos} rotation={[ls.splayX, 0, ls.splayZ]}>
                    <mesh
                      geometry={assets.puffGeo}
                      material={assets.fleeceWarmMat}
                      position={[0, -0.02, 0]}
                      scale={[0.105, 0.095, 0.105]}
                      castShadow
                    />
                    <mesh position={[0, -0.15, 0]} material={assets.skinMat} castShadow>
                      <cylinderGeometry args={[0.056, 0.046, 0.28, 16]} />
                    </mesh>
                    <mesh geometry={assets.hoofGeo} position={[0, -0.295, 0.008]} castShadow>
                      <meshStandardMaterial color="#3c2a24" roughness={0.44} metalness={0.05} />
                    </mesh>
                  </group>
                ))}
              </group>

              {/* 2. 丝滑圆润棉花糖羊毛身体 + 脖颈围领毛（零多边形三角硬棱！） */}
              <mesh
                geometry={assets.bodyGeo}
                material={assets.fleeceCreamMat}
                position={[0, 0.56, -0.02]}
                castShadow
                receiveShadow
              />
              {NECK_RUFF.map(([x, y, z, r], i) => (
                <mesh
                  key={i}
                  geometry={assets.puffGeo}
                  material={i % 2 === 0 ? assets.fleeceCreamMat : assets.fleeceWarmMat}
                  position={[x, y, z]}
                  scale={[r * 1.05, r * 0.92, r]}
                  castShadow
                />
              ))}

              {/* 3. 会开心摇摆的丝滑小圆羊尾 */}
              <group ref={tailRef} position={[0, 0.56, -0.45]}>
                <mesh
                  geometry={assets.puffGeo}
                  material={assets.fleeceCreamMat}
                  position={[0, -0.02, -0.06]}
                  scale={[0.13, 0.125, 0.145]}
                  castShadow
                />
              </group>

              {/* 4. 雕塑级灵动头部 */}
              <group ref={headRef} position={[0, 0.72, 0.34]} scale={1.04}>
                <mesh geometry={assets.headGeo} material={assets.skinMat} castShadow receiveShadow />

                {/* 7 团丝滑蓬松额前卷毛刘海 */}
                {FOREHEAD_CURLS.map(([bx, by, bz, br], i) => (
                  <mesh
                    key={i}
                    geometry={assets.puffGeo}
                    material={assets.fleeceCreamMat}
                    position={[bx, by, bz]}
                    scale={[br * 1.12, br * 0.9, br]}
                    castShadow
                  />
                ))}

                {/* 落于卷毛上的一片小樱花瓣 */}
                <mesh position={[0.11, 0.255, 0.13]} rotation={[-0.65, 0.4, -0.35]} scale={[0.042, 0.042, 0.042]}>
                  <circleGeometry args={[1, 7]} />
                  <meshStandardMaterial color="#ffb8d0" roughness={0.65} side={THREE.DoubleSide} />
                </mesh>

                {/* 自然下垂饱满双耳 */}
                <group ref={earLRef} position={[-0.24, 0.03, -0.01]} rotation={[0.06, 0.28, 0.26]}>
                  <mesh geometry={assets.earGeo} material={assets.skinMat} rotation={[0, Math.PI, 0]} castShadow />
                  <mesh position={[-0.115, -0.018, 0.016]} rotation={[0, 0, 0.2]} scale={[0.082, 0.03, 0.01]}>
                    <sphereGeometry args={[1, 12, 8]} />
                    <meshStandardMaterial color="#eba7ad" roughness={0.85} />
                  </mesh>
                </group>
                <group ref={earRRef} position={[0.24, 0.03, -0.01]} rotation={[0.06, -0.28, -0.26]}>
                  <mesh geometry={assets.earGeo} material={assets.skinMat} castShadow />
                  <mesh position={[0.115, -0.018, 0.016]} rotation={[0, 0, -0.2]} scale={[0.082, 0.03, 0.01]}>
                    <sphereGeometry args={[1, 12, 8]} />
                    <meshStandardMaterial color="#eba7ad" roughness={0.85} />
                  </mesh>
                </group>

                {/* 嵌入式灵动焦糖琥珀双眼 */}
                <group ref={eyesRef} position={[0, 0.026, 0]}>
                  {[-1, 1].map((sx) => (
                    <group key={sx} position={[sx * 0.106, 0, 0.222]} rotation={[0, sx * 0.34, 0]}>
                      <mesh scale={[0.052, 0.058, 0.034]}>
                        <sphereGeometry args={[1, 20, 16]} />
                        <meshStandardMaterial map={assets.eyeTex} roughness={0.08} metalness={0.05} />
                      </mesh>
                      <mesh position={[0, 0.038, 0.012]} rotation={[0.22, 0, -sx * 0.14]}>
                        <torusGeometry args={[0.044, 0.0065, 8, 16, Math.PI * 0.85]} />
                        <meshStandardMaterial color="#3b261e" roughness={0.85} />
                      </mesh>
                    </group>
                  ))}
                </group>

                {/* 眼下柔和暖粉腮红 */}
                {[-1, 1].map((sx) => (
                  <mesh
                    key={sx}
                    position={[sx * 0.165, -0.042, 0.205]}
                    rotation={[0.05, sx * 0.56, 0]}
                    scale={[0.046, 0.03, 0.01]}
                  >
                    <sphereGeometry args={[1, 12, 10]} />
                    <meshStandardMaterial color="#f58fa0" transparent opacity={0.58} roughness={0.95} />
                  </mesh>
                ))}

                {/* 柔和小巧嫩粉鼻头 + 治愈 ω 微笑小嘴 */}
                <mesh position={[0, -0.032, 0.278]} scale={[0.036, 0.024, 0.02]}>
                  <sphereGeometry args={[1, 14, 10]} />
                  <meshStandardMaterial color="#f5a2ad" roughness={0.55} />
                </mesh>
                <mesh geometry={assets.smileGeo} position={[0, -0.072, 0.272]}>
                  <meshStandardMaterial color="#422a22" roughness={0.85} />
                </mesh>

                {/* 5. 完好密闭光滑莫兰迪天蓝波点派对帽（彻底修复垂直条纹破面！） */}
                <group position={[0, 0.27, 0.025]} rotation={[-0.08, 0, -0.07]}>
                  <mesh geometry={assets.hatGeo} position={[0, 0, 0]} castShadow>
                    <meshStandardMaterial map={assets.hatTex} roughness={0.86} side={THREE.DoubleSide} />
                  </mesh>
                  {HAT_TRIM_PUFFS.map(([hx, hy, hz], k) => (
                    <mesh
                      key={k}
                      geometry={assets.puffGeo}
                      material={assets.fleeceCreamMat}
                      position={[hx, hy, hz]}
                      scale={0.034}
                    />
                  ))}
                  <mesh
                    geometry={assets.puffGeo}
                    material={assets.pomMat}
                    position={[0, 0.34, 0]}
                    scale={0.062}
                    castShadow
                  />
                </group>
              </group>
            </>
          }
        />
      </group>
    </group>
  );
}
