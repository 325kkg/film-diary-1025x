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
 * 1. 浑然一体雕塑级圆滚滚羊毛身体（高细分有机云团置换，彻底告别“葡萄拼球感”与硬沟缝）
 */
function buildSculptedWoolBodyGeo() {
  const g = new THREE.IcosahedronGeometry(1, 4);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // 紧实可爱的 Q 版圆滚滚比例（微宽肩胸 + 饱满圆润臀部）
    const sx = x * 0.42;
    const sy = y * 0.35;
    const sz = z * 0.46;

    // 多频柔和卷毛云团起伏（绝无生硬球体接缝）
    const puff =
      0.032 * Math.sin(x * 7.2 + y * 5.8) * Math.cos(z * 6.5) +
      0.022 * Math.cos(x * 11.4 - z * 9.8 + y * 4.2) +
      0.012 * Math.sin(y * 15.0 + x * 13.0);

    const len = Math.hypot(x, y, z) || 1;
    pos.setXYZ(i, sx + (x / len) * puff, sy + (y / len) * puff, sz + (z / len) * puff);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * 2. 蓬松毛绒球几何体（用于围领卷毛、刘海、尾巴、腿部毛袖与帽顶毛线球）
 */
function buildFluffyPuffGeo(detail = 3, amp = 0.095) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      1.0 +
      amp * Math.sin(x * 6.4 + y * 5.2) * Math.cos(z * 6.1) +
      amp * 0.55 * Math.cos(x * 11.2 - z * 10.4);
    pos.setXYZ(i, x * n, y * n, z * n);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * 3. 雕塑级 Q 版小羊头部（圆润鼓脸颊 + 微凸可爱吻部 + 轻微眼窝包裹，告别“光滑巧克力蛋”与“暴眼”）
 */
function buildSculptedHeadGeo() {
  const g = new THREE.SphereGeometry(1, 32, 24);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // 基础 Q 版圆润头型
    x *= 0.285;
    y *= 0.265;
    z *= 0.265;

    // 微微鼓起的可爱肉肉脸颊（下侧向外微丰）
    const cheek = Math.exp(-Math.pow((y + 0.05) / 0.11, 2) - Math.pow((z - 0.07) / 0.14, 2));
    x += Math.sign(x) * cheek * 0.024;

    // 柔和微凸小吻部（鼻子与微笑嘴的自然底座）
    if (z > 0.08) {
      const snout = Math.exp(-Math.pow(x / 0.12, 2) - Math.pow((y + 0.045) / 0.09, 2));
      z += snout * 0.036;
    }

    // 双眼位置轻微内凹眼窝，让眼球温润嵌合不外凸
    if (z > 0.12) {
      const eyeL = Math.exp(-Math.pow((x + 0.105) / 0.062, 2) - Math.pow((y - 0.028) / 0.062, 2));
      const eyeR = Math.exp(-Math.pow((x - 0.105) / 0.062, 2) - Math.pow((y - 0.028) / 0.062, 2));
      z -= (eyeL + eyeR) * 0.026;
    }

    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * 4. 自然微垂曲面小羊耳（带温柔弧度与内侧微凹耳廓，告别“棕色香肠”）
 */
function buildSculptedEarGeo() {
  const g = new THREE.SphereGeometry(1, 20, 14);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); // +1 = 耳尖, -1 = 耳根
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = (x + 1) * 0.5; // 0..1

    const taper = 0.55 + 0.45 * Math.sin(Math.pow(u, 0.72) * Math.PI);
    const ex = u * 0.24;
    // 自然垂坠弧线
    const droop = -u * u * 0.065;
    const ey = y * 0.062 * taper + droop;
    // 前侧微凹（z > 0），形成精致耳廓
    let ez = z * 0.036 * taper;
    if (z > 0 && u > 0.18 && u < 0.88) {
      ez *= 0.42;
    }
    pos.setXYZ(i, ex, ey, ez);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * 5. 精致偶蹄小羊蹄（带前方自然小分叉缺口）
 */
function buildClovenHoofGeo() {
  const g = new THREE.SphereGeometry(1, 18, 12);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * 0.062;
    let y = pos.getY(i) * 0.046;
    let z = pos.getZ(i) * 0.072;
    // 底部踏平稳重落地
    if (y < -0.022) y = -0.022;
    // 前端偶蹄分叉小凹槽
    if (z > 0.025) {
      const cleft = Math.exp(-Math.pow(x / 0.015, 2));
      z -= cleft * 0.018;
    }
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * 6. 温柔 ω 微笑小嘴曲线几何体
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
 * 7. 灵动动漫手绘眼球贴图（深焦糖虹膜 + 琥珀下月牙反光 + 烘焙双高光，彻底杜绝“悬浮白石子”）
 */
function buildKangkangEyeTex(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // 柔和深焦糖褐虹膜底色
  const bg = ctx.createRadialGradient(128, 128, 16, 128, 128, 128);
  bg.addColorStop(0, '#160d0a');
  bg.addColorStop(0.55, '#2b1912');
  bg.addColorStop(0.88, '#4a2b1d');
  bg.addColorStop(1, '#1a0f0c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // 下半圈温暖琥珀焦糖月牙反光（动漫潮玩级有神灵魂！）
  const glow = ctx.createRadialGradient(128, 178, 8, 128, 178, 72);
  glow.addColorStop(0, 'rgba(214, 144, 92, 0.88)');
  glow.addColorStop(0.55, 'rgba(168, 96, 56, 0.45)');
  glow.addColorStop(1, 'rgba(168, 96, 56, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(128, 174, 72, 0, Math.PI * 2);
  ctx.fill();

  // 中央深邃瞳孔
  ctx.fillStyle = '#120a08';
  ctx.beginPath();
  ctx.arc(128, 126, 46, 0, Math.PI * 2);
  ctx.fill();

  // 主高光（左上方饱满柔白椭圆）+ 右下小星光点（烘焙于角膜内，侧面绝不穿帮！）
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
 * 8. 512px 莫兰迪天蓝针织毛毡派对帽贴图（细腻毛毡纤维 + 奶油波点 + 精致缝线）
 */
function buildPartyHatTex(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#5a7fb8');
  grad.addColorStop(0.55, '#6c92c9');
  grad.addColorStop(1, '#5579b0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // 细腻毛毡编织微纹
  for (let i = 0; i < 4800; i++) {
    const x = (i * 73.1) % size;
    const y = (i * 137.7) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(32,48,82,0.07)';
    ctx.fillRect(x, y, 3, 1.5);
  }

  // 俏皮柔和奶油黄/白小波点（保持经典蓝色派对帽辨识度，质感大幅升级）
  for (let row = 0; row < 5; row++) {
    const y = 78 + row * 86;
    const cols = 8;
    for (let c = 0; c < cols; c++) {
      const x = ((c + (row % 2) * 0.5) / cols) * size;
      ctx.fillStyle = (row + c) % 3 === 0 ? 'rgba(255, 236, 178, 0.85)' : 'rgba(255, 252, 245, 0.78)';
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 底部一圈精致奶油细滚边线
  ctx.fillStyle = 'rgba(255, 248, 235, 0.65)';
  ctx.fillRect(0, size - 26, size, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 9. 零 UV 接缝、零麻点坑洞的 3D 柔绒棉花糖羊毛材质（带逆光绒毛柔边 Fresnel + 奶油樱粉暗部）
 */
function createPlushFleeceMaterial(baseColor: string, key: string) {
  const m = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.94,
    metalness: 0.0,
  });
  m.customProgramCacheKey = () => `kangkang-plush-fleece-v10-${key}`;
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
        `// 纯 3D 空间柔和卷毛微质感（绝对零 UV 接缝、零极点拉伸、零火山石麻点！）
         float _curl = sin(vObjPos.x * 26.0 + sin(vObjPos.y * 22.0)) * cos(vObjPos.z * 26.0 + cos(vObjPos.x * 19.0));
         gl_FragColor.rgb *= (0.97 + 0.045 * _curl);

         // 逆光绒毛柔边（Fresnel Fuzz）+ 干净柔和淡粉紫阴影补光，告别脏灰
         vec3 _vDir = normalize(cameraPosition - vWorldPos);
         float _ndv = clamp(dot(normalize(vWorldNorm), _vDir), 0.0, 1.0);
         float _rimFuzz = pow(1.0 - _ndv, 2.3);
         float _shade = 1.0 - clamp(vWorldNorm.y * 0.5 + 0.5, 0.0, 1.0);
         gl_FragColor.rgb += vec3(0.22, 0.20, 0.21) * _rimFuzz * 0.72;
         gl_FragColor.rgb += vec3(0.08, 0.05, 0.10) * _shade * 0.55;
         #include <dithering_fragment>`
      );
  };
  return m;
}

/** 温润焦糖奶茶棕皮肤短绒材质（带柔和边缘绒感，不发黑不塑料） */
function createCaramelSkinMaterial() {
  const m = new THREE.MeshStandardMaterial({
    color: '#7c5c4b',
    roughness: 0.88,
    metalness: 0.0,
  });
  m.customProgramCacheKey = () => 'kangkang-caramel-skin-v10';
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
         gl_FragColor.rgb += vec3(0.14, 0.10, 0.09) * _srim;
         #include <dithering_fragment>`
      );
  };
  return m;
}

// 脖颈一圈蓬松围领毛坐标
const NECK_RUFF: [number, number, number, number][] = [
  [0, 0.57, 0.34, 0.14],
  [-0.13, 0.58, 0.31, 0.13],
  [0.13, 0.58, 0.31, 0.13],
  [-0.21, 0.65, 0.23, 0.125],
  [0.21, 0.65, 0.23, 0.125],
  [-0.14, 0.75, 0.16, 0.13],
  [0.14, 0.75, 0.16, 0.13],
  [0, 0.77, 0.14, 0.135],
];

// 轻盈蓬松的 7 团额前卷毛刘海（自然贴合脑门弧度，告别三块硬石头）
const FOREHEAD_CURLS: [number, number, number, number][] = [
  [0, 0.215, 0.105, 0.105],
  [-0.088, 0.205, 0.102, 0.092],
  [0.088, 0.205, 0.102, 0.092],
  [-0.155, 0.17, 0.075, 0.08],
  [0.155, 0.17, 0.075, 0.08],
  [-0.055, 0.24, 0.035, 0.095],
  [0.055, 0.24, 0.035, 0.095],
];

// 帽檐一圈紧贴绒毛白边（12 颗紧密小绒球）
const HAT_TRIM_PUFFS = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2;
  return [Math.cos(a) * 0.135, 0.01, Math.sin(a) * 0.135] as [number, number, number];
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

  // 全部高精雕塑几何与专属材质
  const assets = useMemo(() => {
    const bodyGeo = buildSculptedWoolBodyGeo();
    const puffGeo = buildFluffyPuffGeo(3, 0.09);
    const headGeo = buildSculptedHeadGeo();
    const earGeo = buildSculptedEarGeo();
    const hoofGeo = buildClovenHoofGeo();
    const smileGeo = buildSmileGeo();
    const eyeTex = buildKangkangEyeTex();
    const hatTex = buildPartyHatTex();

    const fleeceCreamMat = createPlushFleeceMaterial('#fffdf7', 'cream');
    const fleeceWarmMat = createPlushFleeceMaterial('#fbf5ea', 'warm');
    const pomMat = createPlushFleeceMaterial('#f5cf6b', 'pom');
    const skinMat = createCaramelSkinMaterial();

    return {
      bodyGeo,
      puffGeo,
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

    // 呼吸微浮 / 轻快小碎步 / 点击开心转圈跳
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

    // 四肢俏皮弹性小碎步
    if (legsRef.current) {
      legsRef.current.children.forEach((leg, i) => {
        const phase = i === 0 || i === 3 ? 0 : Math.PI;
        const targetRot = moving ? Math.sin(t * 14 + phase) * 0.48 : 0;
        leg.rotation.x += (targetRot - leg.rotation.x) * Math.min(1, dt * 13);
      });
    }

    // 鲜活待机微动画 1：可爱歪头卖萌
    if (headRef.current) {
      const idleTilt = moving ? Math.sin(t * 7) * 0.05 : Math.sin(t * 0.9) * 0.085;
      const idleNod = moving ? Math.abs(Math.sin(t * 14)) * 0.05 : Math.sin(t * 1.45) * 0.035;
      headRef.current.rotation.z += (idleTilt - headRef.current.rotation.z) * Math.min(1, dt * 6);
      headRef.current.rotation.x += (idleNod - headRef.current.rotation.x) * Math.min(1, dt * 6);
    }

    // 鲜活待机微动画 2：耳朵轻抖与跳跃扇动
    if (earLRef.current && earRRef.current) {
      const twitch = Math.pow(Math.max(0, Math.sin(t * 2.1) * Math.sin(t * 5.7)), 6) * 0.22;
      const flap = hopTimer.current > 0 ? Math.sin(t * 26) * 0.32 : moving ? Math.sin(t * 14) * 0.1 : 0;
      earLRef.current.rotation.z = 0.28 + twitch + flap;
      earRRef.current.rotation.z = -0.28 - twitch * 0.6 - flap;
    }

    // 鲜活待机微动画 3：小圆尾巴开心摇摆
    if (tailRef.current) {
      const wagSpeed = hopTimer.current > 0 ? 22 : moving ? 14 : 5.2;
      const wagAmp = hopTimer.current > 0 ? 0.45 : moving ? 0.28 : 0.16;
      tailRef.current.rotation.y = Math.sin(t * wagSpeed) * wagAmp;
    }

    // 鲜活待机微动画 4：自然眨眼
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

  // 略微自然外展的稳重可爱站姿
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
      {/* 柔和接地投影 */}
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
              {/* 1. 精致渐细小短腿 + 上端蓬松羊毛裤管 + 偶蹄分叉羊蹄（绝无圆柱顶盖穿帮） */}
              <group ref={legsRef}>
                {legSpecs.map((ls, i) => (
                  <group key={i} position={ls.pos} rotation={[ls.splayX, 0, ls.splayZ]}>
                    {/* 上腿蓬松毛绒袖口（自然包住大腿根部） */}
                    <mesh
                      geometry={assets.puffGeo}
                      material={assets.fleeceWarmMat}
                      position={[0, -0.02, 0]}
                      scale={[0.105, 0.095, 0.105]}
                      castShadow
                    />
                    {/* 温润微锥形腿部（顶部深嵌羊毛内） */}
                    <mesh position={[0, -0.15, 0]} material={assets.skinMat} castShadow>
                      <cylinderGeometry args={[0.056, 0.046, 0.28, 16]} />
                    </mesh>
                    {/* 偶蹄分叉微亮角质羊蹄 */}
                    <mesh geometry={assets.hoofGeo} position={[0, -0.295, 0.008]} castShadow>
                      <meshStandardMaterial color="#3c2a24" roughness={0.44} metalness={0.05} />
                    </mesh>
                  </group>
                ))}
              </group>

              {/* 2. 浑然一体雕塑级圆滚滚棉花糖羊毛身体 + 脖颈围领毛 */}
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

              {/* 3. 会开心摇摆的蓬松小圆羊尾 */}
              <group ref={tailRef} position={[0, 0.56, -0.45]}>
                <mesh
                  geometry={assets.puffGeo}
                  material={assets.fleeceCreamMat}
                  position={[0, -0.02, -0.06]}
                  scale={[0.13, 0.125, 0.145]}
                  castShadow
                />
              </group>

              {/* 4. 雕塑级灵动头部（带眨眼、歪头、抖耳微动画） */}
              <group ref={headRef} position={[0, 0.72, 0.34]} scale={1.04}>
                {/* 温润焦糖奶茶棕雕塑脸庞 */}
                <mesh geometry={assets.headGeo} material={assets.skinMat} castShadow receiveShadow />

                {/* 7 团轻盈蓬松额前卷毛刘海 */}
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

                {/* 落于卷毛上的一片极精致小樱花瓣（与场景自然呼应，保持原风格） */}
                <mesh position={[0.11, 0.255, 0.13]} rotation={[-0.65, 0.4, -0.35]} scale={[0.042, 0.042, 0.042]}>
                  <circleGeometry args={[1, 7]} />
                  <meshStandardMaterial color="#ffb8d0" roughness={0.65} side={THREE.DoubleSide} />
                </mesh>

                {/* 自然下垂双耳（带柔嫩浅粉耳廓内耳） */}
                <group ref={earLRef} position={[-0.24, 0.03, -0.01]} rotation={[0.08, 0.22, 0.28]}>
                  <mesh geometry={assets.earGeo} material={assets.skinMat} rotation={[0, Math.PI, 0]} castShadow />
                  <mesh position={[-0.115, -0.018, 0.014]} rotation={[0, 0, 0.22]} scale={[0.082, 0.028, 0.009]}>
                    <sphereGeometry args={[1, 12, 8]} />
                    <meshStandardMaterial color="#e8a4aa" roughness={0.85} />
                  </mesh>
                </group>
                <group ref={earRRef} position={[0.24, 0.03, -0.01]} rotation={[0.08, -0.22, -0.28]}>
                  <mesh geometry={assets.earGeo} material={assets.skinMat} castShadow />
                  <mesh position={[0.115, -0.018, 0.014]} rotation={[0, 0, -0.22]} scale={[0.082, 0.028, 0.009]}>
                    <sphereGeometry args={[1, 12, 8]} />
                    <meshStandardMaterial color="#e8a4aa" roughness={0.85} />
                  </mesh>
                </group>

                {/* 嵌入式灵动焦糖琥珀双眼（高光烘焙于角膜内，侧面零穿帮，支持自然眨眼） */}
                <group ref={eyesRef} position={[0, 0.026, 0]}>
                  {[-1, 1].map((sx) => (
                    <group key={sx} position={[sx * 0.106, 0, 0.222]} rotation={[0, sx * 0.34, 0]}>
                      <mesh scale={[0.052, 0.058, 0.034]}>
                        <sphereGeometry args={[1, 20, 16]} />
                        <meshStandardMaterial map={assets.eyeTex} roughness={0.08} metalness={0.05} />
                      </mesh>
                      {/* 温柔弧形上眼睑 */}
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
                    scale={[0.044, 0.028, 0.01]}
                  >
                    <sphereGeometry args={[1, 12, 10]} />
                    <meshStandardMaterial color="#f28c9c" transparent opacity={0.52} roughness={0.95} />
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

                {/* 5. 精雕莫兰迪天蓝针织波点派对帽（36 边形光滑锥身 + 贴合白色毛绒帽檐 + 蓬松毛线顶球） */}
                <group position={[0, 0.27, 0.025]} rotation={[-0.08, 0, -0.07]}>
                  {/* 36 段高精光滑帽身（配毛毡波点贴图） */}
                  <mesh position={[0, 0.165, 0]} castShadow>
                    <coneGeometry args={[0.136, 0.33, 36, 4]} />
                    <meshStandardMaterial map={assets.hatTex} roughness={0.86} />
                  </mesh>
                  {/* 紧贴帽檐的一圈白色毛绒滚边（完美遮盖佩戴接缝） */}
                  {HAT_TRIM_PUFFS.map(([hx, hy, hz], k) => (
                    <mesh
                      key={k}
                      geometry={assets.puffGeo}
                      material={assets.fleeceCreamMat}
                      position={[hx, hy, hz]}
                      scale={0.034}
                    />
                  ))}
                  {/* 帽顶蓬松暖黄毛线绒球（Pom-pom，告别光滑黄台球） */}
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
