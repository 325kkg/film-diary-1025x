import { type MutableRefObject, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { SceneId } from '../types';
import type { SceneTextureBundle } from './textures';
import { HotSwapSlot } from './GlbSlot';
import { getWalkH, isWalkable, makeRng } from './terrain';

interface PetKangKangProps {
  sceneId: SceneId;
  spawnPos?: [number, number, number];
  getWalkHeight?: (x: number, z: number) => number;
  checkWalkable?: (x: number, z: number) => boolean;
  textures: SceneTextureBundle;
  walkTarget: THREE.Vector3 | null;
  petPosRef: MutableRefObject<THREE.Vector3>;
  onPetClick: () => void;
}

/** 焊接重合缝线顶点法线，彻底消除球体/曲面硬接缝 */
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

/** 单颗精细小卷毛簇几何体（用于 InstancedMesh 高效实例化，圆润带轻微卷曲起伏，兼顾蓬松轮廓与高帧率） */
function buildWoolTuftGeo() {
  const g = new THREE.SphereGeometry(1, 14, 10);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // 柔和不规则羊毛小卷轮廓
    const curl =
      1.0 +
      0.11 * Math.sin(x * 4.5 + y * 3.8) * Math.cos(z * 4.2) +
      0.06 * Math.cos(x * 7.2 - z * 6.8);
    pos.setXYZ(i, x * curl * 1.06, y * curl * 0.94, z * curl * 1.02);
  }
  smoothSeamNormals(g);
  return g;
}

/** 隐藏在卷毛内层的暖色内芯身体（避免卷毛缝隙透光穿帮，同时自然压暗卷毛缝隙） */
function buildInnerBodyCoreGeo() {
  const g = new THREE.SphereGeometry(1, 24, 18);
  g.scale(0.36, 0.305, 0.405);
  smoothSeamNormals(g);
  return g;
}

/** 头部与身体之间的柔和过渡脖颈几何体（彻底消除头身硬插穿模） */
function buildNeckGeo() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.56, 0.16),
    new THREE.Vector3(0, 0.63, 0.25),
    new THREE.Vector3(0, 0.7, 0.31),
  ]);
  const g = new THREE.TubeGeometry(curve, 12, 0.145, 16, false);
  smoothSeamNormals(g);
  return g;
}

/**
 * 雕塑级 Q 版小羊头部：
 * - 圆润肉肉脸颊 + 自然隆起的口鼻部 + 内凹眼窝包裹眼球 + 柔和下颌线条
 */
function buildSculptedHeadGeo() {
  const g = new THREE.SphereGeometry(1, 40, 32);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * 0.282;
    let y = pos.getY(i) * 0.262;
    let z = pos.getZ(i) * 0.262;

    // 微微丰盈的可爱脸颊
    const cheek = Math.exp(-Math.pow((y + 0.048) / 0.105, 2) - Math.pow((z - 0.065) / 0.135, 2));
    x += Math.sign(x) * cheek * 0.025;

    // 略微隆起的温柔口鼻部（自然承托鼻头、鼻孔与嘴线）
    if (z > 0.06) {
      const muzzle = Math.exp(-Math.pow(x / 0.115, 2) - Math.pow((y + 0.045) / 0.085, 2));
      z += muzzle * 0.052;
      y -= muzzle * 0.008;
    }

    // 眼窝微凹，让湿润眼球自然嵌合在眼睑内
    if (z > 0.12) {
      const eyeL = Math.exp(-Math.pow((x + 0.104) / 0.06, 2) - Math.pow((y - 0.026) / 0.058, 2));
      const eyeR = Math.exp(-Math.pow((x - 0.104) / 0.06, 2) - Math.pow((y - 0.026) / 0.058, 2));
      z -= (eyeL + eyeR) * 0.028;
    }

    pos.setXYZ(i, x, y, z);
  }
  smoothSeamNormals(g);
  return g;
}

/**
 * 增厚雕塑小羊耳（饱满外耳轮廓 + 柔和耳根收拢融合 + 前侧微凹耳廓承托内耳）
 */
function buildSculptedEarGeo() {
  const g = new THREE.SphereGeometry(1, 28, 18);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = (x + 1) * 0.5; // 0 = 耳根, 1 = 耳尖

    // 耳根加厚平滑过渡，中段饱满，耳尖圆润收束
    const widthProfile = u < 0.25 ? 0.65 + (u / 0.25) * 0.35 : Math.sin(Math.pow(u, 0.74) * Math.PI);
    const ex = u * 0.255;
    const droop = -u * u * 0.068;
    const ey = y * 0.072 * (0.42 + 0.58 * widthProfile) + droop;
    // 增加整体厚度，前侧中段柔和内凹形成耳廓
    let ez = z * 0.052 * (0.48 + 0.52 * widthProfile);
    if (z > 0 && u > 0.22 && u < 0.86) {
      const cup = Math.sin(((u - 0.22) / 0.64) * Math.PI);
      ez -= cup * 0.024 * Math.max(0, 1 - Math.abs(y) * 1.4);
    }
    pos.setXYZ(i, ex, ey, ez);
  }
  smoothSeamNormals(g);
  return g;
}

/**
 * 上粗下细 + 轻微关节弯曲的雕塑腿部几何体（彻底告别直筒木棍腿）
 */
function buildBentLegGeo(isFront: boolean) {
  const segs = 14;
  const radSegs = 16;
  // 轻微自然动物关节弯曲曲线（前腿微前弓、后腿微后曲飞节）
  const kneeBend = isFront ? 0.018 : -0.024;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.05, 0),
    new THREE.Vector3(0, -0.07, kneeBend),
    new THREE.Vector3(0, -0.2, kneeBend * 0.35),
    new THREE.Vector3(0, -0.3, 0.004),
  ]);
  const frames = curve.computeFrenetFrames(segs, false);
  const P: number[] = [];
  const U: number[] = [];
  const I: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs; // 0 = 腿根(藏入羊毛), 1 = 蹄腕
    const pt = curve.getPoint(u);
    // 上粗下细，靠近关节微有自然肌肉弧度
    const r = 0.074 * (1 - u * 0.42) + Math.sin(u * Math.PI) * 0.004;
    const nrm = frames.normals[i];
    const bin = frames.binormals[i];
    for (let j = 0; j <= radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const rx = nrm.x * c + bin.x * s;
      const ry = nrm.y * c + bin.y * s;
      const rz = nrm.z * c + bin.z * s;
      P.push(pt.x + rx * r, pt.y + ry * r, pt.z + rz * r);
      U.push(j / radSegs, u);
    }
  }
  const stride = radSegs + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      I.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  smoothSeamNormals(g);
  return g;
}

/**
 * 精致分两瓣的偶蹄几何体（单瓣雕塑，左右对称拼合成清晰两瓣偶蹄）
 */
function buildSingleHoofLobeGeo(side: number) {
  const g = new THREE.SphereGeometry(1, 18, 14);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * 0.031;
    let y = pos.getY(i) * 0.044;
    let z = pos.getZ(i) * 0.068;

    // 蹄底踏平
    if (y < -0.022) y = -0.022;
    // 内侧切平，形成清晰的两瓣中缝；外侧饱满微弧
    if (side * x < -0.008) {
      x = -side * 0.008 + (x + side * 0.008) * 0.35;
    }
    // 前趾微尖略翘
    if (z > 0.02) {
      x *= 0.86;
    }
    pos.setXYZ(i, x + side * 0.026, y, z);
  }
  smoothSeamNormals(g);
  return g;
}

/** 密闭光滑 40 棱布料派对帽几何体 */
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
    const v = r / ringSegs;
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

/** 温柔 ω 嘴线几何体 */
function buildSmileGeo() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.044, 0.008, -0.005),
    new THREE.Vector3(-0.021, -0.012, 0.004),
    new THREE.Vector3(0, 0.005, 0.009),
    new THREE.Vector3(0.021, -0.012, 0.004),
    new THREE.Vector3(0.044, 0.008, -0.005),
  ]);
  return new THREE.TubeGeometry(curve, 20, 0.0058, 8, false);
}

/** 柔和渐变接触阴影贴图（消除硬边黑圆盘） */
function buildSoftShadowTex(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(32, 24, 40, 0.42)');
  grad.addColorStop(0.52, 'rgba(32, 24, 40, 0.2)');
  grad.addColorStop(1, 'rgba(32, 24, 40, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** 脸部与四肢哑光短绒毛微观法线贴图（细腻绒感，不光滑不塑料） */
function buildShortFuzzNormalTex(): THREE.CanvasTexture {
  const size = 128;
  const rng = makeRng(8088);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const nx = (rng() - 0.5) * 0.32;
    const ny = (rng() - 0.5) * 0.32;
    const nz = Math.sqrt(Math.max(0.1, 1 - nx * nx - ny * ny));
    d[i * 4] = Math.round((nx * 0.5 + 0.5) * 255);
    d[i * 4 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
    d[i * 4 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.needsUpdate = true;
  return tex;
}

/** 帽子针织斜纹布料法线贴图 */
function buildFabricNormalTex(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const weaveX = Math.sin(x * 1.15 + y * 0.45) * 0.24;
      const weaveY = Math.cos(y * 1.15 - x * 0.35) * 0.24;
      const nz = Math.sqrt(Math.max(0.1, 1 - weaveX * weaveX - weaveY * weaveY));
      const idx = (y * size + x) * 4;
      d[idx] = Math.round((weaveX * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((weaveY * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.needsUpdate = true;
  return tex;
}

/** 动画电影级多层次手绘眼球贴图（深褐外环 -> 焦糖放射虹膜 -> 琥珀月牙反光 -> 深邃瞳孔 -> 双高光） */
function buildKangkangEyeTex(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // 外缘深焦糖虹膜基底
  const bg = ctx.createRadialGradient(128, 128, 18, 128, 128, 126);
  bg.addColorStop(0, '#120a07');
  bg.addColorStop(0.42, '#2a160e');
  bg.addColorStop(0.76, '#59331f');
  bg.addColorStop(0.92, '#381e12');
  bg.addColorStop(1, '#180d09');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // 细腻放射状虹膜纤维丝
  ctx.save();
  ctx.translate(128, 128);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(176, 108, 62, 0.24)' : 'rgba(42, 20, 12, 0.3)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
    ctx.lineTo(Math.cos(a) * 102, Math.sin(a) * 102);
    ctx.stroke();
  }
  ctx.restore();

  // 下半圈通透暖琥珀月牙光晕
  const glow = ctx.createRadialGradient(128, 178, 8, 128, 178, 70);
  glow.addColorStop(0, 'rgba(232, 162, 102, 0.92)');
  glow.addColorStop(0.5, 'rgba(184, 108, 58, 0.48)');
  glow.addColorStop(1, 'rgba(184, 108, 58, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(128, 172, 70, 0, Math.PI * 2);
  ctx.fill();

  // 居中深邃瞳孔
  ctx.fillStyle = '#0e0705';
  ctx.beginPath();
  ctx.arc(128, 125, 44, 0, Math.PI * 2);
  ctx.fill();

  // 湿润双高光（主椭圆高光 + 右下柔星点）
  ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
  ctx.beginPath();
  ctx.ellipse(90, 84, 25, 20, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 250, 240, 0.85)';
  ctx.beginPath();
  ctx.arc(164, 162, 10, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** 莫兰迪天蓝布料波点派对帽漫反射贴图 */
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

  // 细腻布料经纬织纹
  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(28,44,76,0.05)';
    ctx.fillRect(0, y, size, 1.5);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(28,44,76,0.04)';
    ctx.fillRect(x, 0, 1.5, size);
  }

  for (let row = 0; row < 5; row++) {
    const y = 78 + row * 86;
    const cols = 8;
    for (let c = 0; c < cols; c++) {
      const x = ((c + (row % 2) * 0.5) / cols) * size;
      ctx.fillStyle = (row + c) % 3 === 0 ? 'rgba(255, 238, 182, 0.88)' : 'rgba(255, 252, 245, 0.84)';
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
 * 动画电影级暖奶白羊毛材质：MeshPhysicalMaterial + sheen + 表面细小绒毛 + 边缘柔和透光/轮廓光
 */
function createAnimatedFilmWoolMaterial(fuzzNormal: THREE.CanvasTexture) {
  const m = new THREE.MeshPhysicalMaterial({
    color: '#fff8eb',
    roughness: 0.95,
    metalness: 0.0,
    sheen: 1.0,
    sheenRoughness: 0.76,
    sheenColor: new THREE.Color('#fff5e6'),
    normalMap: fuzzNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
  });
  m.customProgramCacheKey = () => 'kangkang-film-wool-v12';
  m.onBeforeCompile = (sh) => {
    sh.vertexShader =
      `varying vec3 vWoolWPos;
varying vec3 vWoolWNorm;
` +
      sh.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vec4 _wpW = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           _wpW = instanceMatrix * _wpW;
           vWoolWNorm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
         #else
           vWoolWNorm = normalize(mat3(modelMatrix) * objectNormal);
         #endif
         vWoolWPos = (modelMatrix * _wpW).xyz;`
      );
    sh.fragmentShader =
      `varying vec3 vWoolWPos;
varying vec3 vWoolWNorm;
` +
      sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `// 边缘暖光透射 + 柔和电影轮廓光（保持柔软不反光、不发灰）
         vec3 _vDir = normalize(cameraPosition - vWoolWPos);
         float _ndv = clamp(dot(normalize(vWoolWNorm), _vDir), 0.0, 1.0);
         float _rim = pow(1.0 - _ndv, 2.35);
         float _under = 1.0 - clamp(vWoolWNorm.y * 0.5 + 0.5, 0.0, 1.0);
         gl_FragColor.rgb += vec3(0.22, 0.19, 0.16) * _rim * 0.65;
         gl_FragColor.rgb += vec3(0.08, 0.06, 0.08) * _under * 0.45;
         #include <dithering_fragment>`
      );
  };
  return m;
}

/** 脸部与四肢哑光短绒毛材质（MeshPhysicalMaterial + 细腻短绒法线 + 轻微轮廓光） */
function createMatteFuzzSkinMaterial(fuzzNormal: THREE.CanvasTexture) {
  const m = new THREE.MeshPhysicalMaterial({
    color: '#7d5c4b',
    roughness: 0.92,
    metalness: 0.0,
    sheen: 0.62,
    sheenRoughness: 0.85,
    sheenColor: new THREE.Color('#c8a28d'),
    normalMap: fuzzNormal,
    normalScale: new THREE.Vector2(0.22, 0.22),
  });
  m.customProgramCacheKey = () => 'kangkang-matte-fuzz-skin-v12';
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
         gl_FragColor.rgb += vec3(0.14, 0.10, 0.08) * _srim;
         #include <dithering_fragment>`
      );
  };
  return m;
}

interface TuftEntry {
  mat: THREE.Matrix4;
  color: THREE.Color;
}

/** 生成全身大量大小与朝向随机的小卷毛簇（身体 + 脖颈围领 + 腿根袖口），缝隙处略暗 */
function buildBodyWoolInstances(): TuftEntry[] {
  const rng = makeRng(102512);
  const list: TuftEntry[] = [];
  const dm = new THREE.Object3D();

  const cBright = new THREE.Color('#fffcf5');
  const cMid = new THREE.Color('#f7efe0');
  const cCrevice = new THREE.Color('#e3d3bc');
  const tmpC = new THREE.Color();

  // 1. 身体主球体：215 颗斐波那契 + 随机扰动分布的小卷毛簇，高低错落形成自然蓬松轮廓
  const bodyCount = 215;
  for (let i = 0; i < bodyCount; i++) {
    const u = (i + 0.5) / bodyCount;
    const phi = Math.acos(1 - 2 * u);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i + (rng() - 0.5) * 0.28;

    const dirX = Math.sin(phi) * Math.cos(theta);
    const dirY = Math.cos(phi);
    const dirZ = Math.sin(phi) * Math.sin(theta);

    // 略微随机的径向起伏，让外轮廓产生蓬松波浪感；同时内层小簇略暗模拟卷毛缝隙 AO
    const isInner = i % 4 === 0;
    const radialJitter = isInner ? 0.87 + rng() * 0.06 : 0.95 + rng() * 0.1;

    const px = dirX * 0.37 * radialJitter;
    const py = 0.56 + dirY * 0.305 * radialJitter;
    const pz = -0.02 + dirZ * 0.415 * radialJitter;

    const baseR = (isInner ? 0.072 : 0.084) + rng() * 0.036;
    dm.position.set(px, py, pz);
    dm.rotation.set(rng() * 6.28, rng() * 6.28, rng() * 6.28);
    dm.scale.set(baseR * (0.88 + rng() * 0.26), baseR * (0.85 + rng() * 0.24), baseR * (0.88 + rng() * 0.26));
    dm.updateMatrix();

    // 底部与内层缝隙略暗，顶面与外层暖奶白
    const topBias = THREE.MathUtils.clamp(dirY * 0.5 + 0.5, 0, 1);
    tmpC.copy(cCrevice).lerp(cMid, isInner ? 0.35 : 0.65).lerp(cBright, topBias * (isInner ? 0.35 : 0.78));
    list.push({ mat: dm.matrix.clone(), color: tmpC.clone() });
  }

  // 2. 脖颈过渡围领：28 颗紧密小卷毛无缝衔接身体与头部，彻底消除穿模
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + (rng() - 0.5) * 0.18;
    const ringLayer = i % 2;
    const rRing = 0.155 + ringLayer * 0.035;
    const px = Math.cos(a) * rRing;
    const py = 0.64 + Math.sin(a) * rRing * 0.88 + ringLayer * 0.025;
    const pz = 0.245 + Math.cos(a * 0.5) * 0.03 - Math.sin(a) * 0.045;

    const s = 0.065 + rng() * 0.026;
    dm.position.set(px, py, pz);
    dm.rotation.set(rng() * 6.28, rng() * 6.28, rng() * 6.28);
    dm.scale.set(s * 1.05, s * 0.92, s);
    dm.updateMatrix();

    tmpC.copy(cCrevice).lerp(cBright, 0.55 + Math.max(0, Math.sin(a)) * 0.4);
    list.push({ mat: dm.matrix.clone(), color: tmpC.clone() });
  }

  // 3. 四条腿根的蓬松羊毛裤管（每条腿 6 颗小卷毛，让腿根自然藏进羊毛里）
  const legCenters: [number, number][] = [
    [-0.165, 0.165],
    [0.165, 0.165],
    [-0.17, -0.175],
    [0.17, -0.175],
  ];
  for (const [lx, lz] of legCenters) {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + rng() * 0.3;
      const s = 0.056 + rng() * 0.018;
      dm.position.set(lx + Math.cos(a) * 0.055, 0.34 + (rng() - 0.5) * 0.03, lz + Math.sin(a) * 0.055);
      dm.rotation.set(rng() * 6.28, rng() * 6.28, rng() * 6.28);
      dm.scale.setScalar(s);
      dm.updateMatrix();
      tmpC.copy(cCrevice).lerp(cMid, 0.55 + rng() * 0.25);
      list.push({ mat: dm.matrix.clone(), color: tmpC.clone() });
    }
  }

  return list;
}

/** 额前轻盈蓬松小卷毛刘海 + 帽檐白绒边（InstancedMesh 置于 headRef 内随歪头动画同步） */
function buildHeadWoolInstances(): TuftEntry[] {
  const rng = makeRng(202612);
  const list: TuftEntry[] = [];
  const dm = new THREE.Object3D();
  const cBright = new THREE.Color('#fffdf6');
  const cMid = new THREE.Color('#f6ede0');
  const cCrevice = new THREE.Color('#e6d7c1');
  const tmpC = new THREE.Color();

  // 34 颗错落蓬松的额前与头顶卷毛
  for (let i = 0; i < 34; i++) {
    const ang = -Math.PI * 0.72 + (i / 33) * Math.PI * 1.44 + (rng() - 0.5) * 0.16;
    const tier = i % 3;
    const radXZ = 0.055 + tier * 0.055 + rng() * 0.025;
    const px = Math.sin(ang) * radXZ * 1.25;
    const pz = 0.055 + Math.cos(ang) * radXZ * 0.85;
    const py = 0.245 - tier * 0.022 + (rng() - 0.5) * 0.018;

    const s = 0.044 + rng() * 0.026;
    dm.position.set(px, py, pz);
    dm.rotation.set(rng() * 6.28, rng() * 6.28, rng() * 6.28);
    dm.scale.set(s * 1.08, s * 0.88, s);
    dm.updateMatrix();

    tmpC.copy(cCrevice).lerp(cMid, 0.55).lerp(cBright, 0.45 + (1 - tier * 0.25) * 0.45);
    list.push({ mat: dm.matrix.clone(), color: tmpC.clone() });
  }

  // 帽檐 16 颗紧密白绒小卷边（严格对齐帽子局部变换）
  const hatPivot = new THREE.Object3D();
  hatPivot.position.set(0, 0.27, 0.025);
  hatPivot.rotation.set(-0.08, 0, -0.07);
  hatPivot.updateMatrix();

  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const localPos = new THREE.Vector3(Math.cos(a) * 0.136, 0.012, Math.sin(a) * 0.136).applyMatrix4(hatPivot.matrix);
    const s = 0.026 + rng() * 0.008;
    dm.position.copy(localPos);
    dm.rotation.set(rng() * 6.28, rng() * 6.28, rng() * 6.28);
    dm.scale.setScalar(s);
    dm.updateMatrix();
    list.push({ mat: dm.matrix.clone(), color: cBright.clone() });
  }

  return list;
}

/** 蓬松多簇小圆尾巴（18 颗小卷毛簇） */
function buildTailWoolInstances(): TuftEntry[] {
  const rng = makeRng(303312);
  const list: TuftEntry[] = [];
  const dm = new THREE.Object3D();
  const cBright = new THREE.Color('#fffcf5');
  const cCrevice = new THREE.Color('#e6d7c1');
  const tmpC = new THREE.Color();

  for (let i = 0; i < 18; i++) {
    const phi = Math.acos(1 - 2 * ((i + 0.5) / 18));
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const r = 0.045 + rng() * 0.032;
    const dx = Math.sin(phi) * Math.cos(theta);
    const dy = Math.cos(phi);
    const dz = Math.sin(phi) * Math.sin(theta);

    dm.position.set(dx * r, -0.015 + dy * r, -0.055 + dz * r * 1.15);
    dm.rotation.set(rng() * 6.28, rng() * 6.28, rng() * 6.28);
    const s = 0.042 + rng() * 0.018;
    dm.scale.setScalar(s);
    dm.updateMatrix();
    tmpC.copy(cCrevice).lerp(cBright, 0.5 + (dy * 0.5 + 0.5) * 0.5);
    list.push({ mat: dm.matrix.clone(), color: tmpC.clone() });
  }
  return list;
}

export function PetKangKang({
  sceneId,
  spawnPos = [0.2, 0.2, 3.0],
  getWalkHeight = getWalkH,
  checkWalkable = isWalkable,
  textures,
  walkTarget,
  petPosRef,
  onPetClick,
}: PetKangKangProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const legsRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Group>(null);
  const earLRef = useRef<THREE.Group>(null);
  const earRRef = useRef<THREE.Group>(null);
  const eyesRef = useRef<THREE.Group>(null);

  const bodyWoolRef = useRef<THREE.InstancedMesh>(null);
  const headWoolRef = useRef<THREE.InstancedMesh>(null);
  const tailWoolRef = useRef<THREE.InstancedMesh>(null);

  const hopTimer = useRef(0);
  const targetRef = useRef<THREE.Vector3 | null>(null);
  const blinkState = useRef({ nextAt: 2.8, progress: 0 });

  const assets = useMemo(() => {
    const tuftGeo = buildWoolTuftGeo();
    const innerCoreGeo = buildInnerBodyCoreGeo();
    const neckGeo = buildNeckGeo();
    const headGeo = buildSculptedHeadGeo();
    const earGeo = buildSculptedEarGeo();
    const frontLegGeo = buildBentLegGeo(true);
    const backLegGeo = buildBentLegGeo(false);
    const hoofLGeo = buildSingleHoofLobeGeo(-1);
    const hoofRGeo = buildSingleHoofLobeGeo(1);
    const hatGeo = buildWatertightHatGeo();
    const smileGeo = buildSmileGeo();

    const eyeTex = buildKangkangEyeTex();
    const hatTex = buildPartyHatTex();
    const fabricNormal = buildFabricNormalTex();
    const fuzzNormal = buildShortFuzzNormalTex();
    const softShadowTex = buildSoftShadowTex();

    const woolMat = createAnimatedFilmWoolMaterial(fuzzNormal);
    const skinMat = createMatteFuzzSkinMaterial(fuzzNormal);

    const bodyTufts = buildBodyWoolInstances();
    const headTufts = buildHeadWoolInstances();
    const tailTufts = buildTailWoolInstances();

    return {
      tuftGeo,
      innerCoreGeo,
      neckGeo,
      headGeo,
      earGeo,
      frontLegGeo,
      backLegGeo,
      hoofLGeo,
      hoofRGeo,
      hatGeo,
      smileGeo,
      eyeTex,
      hatTex,
      fabricNormal,
      fuzzNormal,
      softShadowTex,
      woolMat,
      skinMat,
      bodyTufts,
      headTufts,
      tailTufts,
    };
  }, []);

  useEffect(() => {
    const fillInstanced = (mesh: THREE.InstancedMesh | null, data: TuftEntry[]) => {
      if (!mesh) return;
      data.forEach((item, i) => {
        mesh.setMatrixAt(i, item.mat);
        mesh.setColorAt(i, item.color);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    fillInstanced(bodyWoolRef.current, assets.bodyTufts);
    fillInstanced(headWoolRef.current, assets.headTufts);
    fillInstanced(tailWoolRef.current, assets.tailTufts);
  }, [assets]);

  useEffect(() => {
    return () => {
      assets.tuftGeo.dispose();
      assets.innerCoreGeo.dispose();
      assets.neckGeo.dispose();
      assets.headGeo.dispose();
      assets.earGeo.dispose();
      assets.frontLegGeo.dispose();
      assets.backLegGeo.dispose();
      assets.hoofLGeo.dispose();
      assets.hoofRGeo.dispose();
      assets.hatGeo.dispose();
      assets.smileGeo.dispose();
      assets.eyeTex.dispose();
      assets.hatTex.dispose();
      assets.fabricNormal.dispose();
      assets.fuzzNormal.dispose();
      assets.softShadowTex.dispose();
      assets.woolMat.dispose();
      assets.skinMat.dispose();
    };
  }, [assets]);

  useEffect(() => {
    targetRef.current = null;
    if (rootRef.current) {
      const sy = getWalkHeight(spawnPos[0], spawnPos[2]);
      rootRef.current.position.set(spawnPos[0], sy, spawnPos[2]);
      rootRef.current.rotation.y = 0;
      petPosRef.current.set(spawnPos[0], sy, spawnPos[2]);
    }
  }, [sceneId, spawnPos, getWalkHeight, petPosRef]);

  if (walkTarget && (!targetRef.current || !targetRef.current.equals(walkTarget))) {
    if (checkWalkable(walkTarget.x, walkTarget.z)) {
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
        if (checkWalkable(nx, nz)) {
          root.position.set(nx, getWalkHeight(nx, nz), nz);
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

    let wantY = Math.sin(t * 2.5) * 0.016;
    let rotY = 0;
    let bodyRoll = 0;
    if (hopTimer.current > 0) {
      hopTimer.current = Math.max(0, hopTimer.current - dt);
      const u = 1 - hopTimer.current / 0.74;
      wantY = Math.abs(Math.sin(u * Math.PI)) * 0.52;
      rotY = u * Math.PI * 2;
    } else if (moving) {
      wantY = Math.abs(Math.sin(t * 14)) * 0.11;
      bodyRoll = Math.sin(t * 7) * 0.05;
    }

    body.position.y += (wantY - body.position.y) * Math.min(1, dt * 14);
    body.rotation.y = rotY;
    body.rotation.z += (bodyRoll - body.rotation.z) * Math.min(1, dt * 10);

    if (legsRef.current) {
      legsRef.current.children.forEach((leg, i) => {
        const phase = i === 0 || i === 3 ? 0 : Math.PI;
        const targetRot = moving ? Math.sin(t * 14 + phase) * 0.45 : 0;
        leg.rotation.x += (targetRot - leg.rotation.x) * Math.min(1, dt * 13);
      });
    }

    if (headRef.current) {
      const idleTilt = moving ? Math.sin(t * 7) * 0.05 : Math.sin(t * 0.9) * 0.08;
      const idleNod = moving ? Math.abs(Math.sin(t * 14)) * 0.05 : Math.sin(t * 1.45) * 0.032;
      headRef.current.rotation.z += (idleTilt - headRef.current.rotation.z) * Math.min(1, dt * 6);
      headRef.current.rotation.x += (idleNod - headRef.current.rotation.x) * Math.min(1, dt * 6);
    }

    if (earLRef.current && earRRef.current) {
      const twitch = Math.pow(Math.max(0, Math.sin(t * 2.1) * Math.sin(t * 5.7)), 6) * 0.22;
      const flap = hopTimer.current > 0 ? Math.sin(t * 26) * 0.32 : moving ? Math.sin(t * 14) * 0.1 : 0;
      earLRef.current.rotation.z = 0.24 + twitch + flap;
      earRRef.current.rotation.z = -0.24 - twitch * 0.6 - flap;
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

  const legSpecs: { pos: [number, number, number]; splayZ: number; splayX: number; isFront: boolean }[] = [
    { pos: [-0.165, 0.36, 0.165], splayZ: -0.045, splayX: 0.03, isFront: true },
    { pos: [0.165, 0.36, 0.165], splayZ: 0.045, splayX: 0.03, isFront: true },
    { pos: [-0.17, 0.36, -0.175], splayZ: -0.045, splayX: -0.03, isFront: false },
    { pos: [0.17, 0.36, -0.175], splayZ: 0.045, splayX: -0.03, isFront: false },
  ];

  // 帽顶毛线绒球由 9 颗紧簇小暖黄绒球拼成蓬松 Pom-pom
  const pomOffsets: [number, number, number][] = [
    [0, 0, 0],
    [0.024, 0.015, 0.014],
    [-0.024, 0.015, 0.014],
    [0, 0.024, -0.022],
    [0.022, -0.015, -0.016],
    [-0.022, -0.015, -0.016],
    [0, -0.02, 0.024],
  ];

  return (
    <group
      ref={rootRef}
      name="Pet"
      position={[spawnPos[0], getWalkHeight(spawnPos[0], spawnPos[2]), spawnPos[2]]}
      onClick={(e) => {
        if (e.delta > 6) return;
        e.stopPropagation();
        hopTimer.current = 0.74;
        onPetClick();
      }}
    >
      {/* 脚下柔和渐变大接触阴影 + 四蹄局部微接触阴影 */}
      <mesh position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.05, 1.15]} />
        <meshBasicMaterial map={assets.softShadowTex} transparent depthWrite={false} />
      </mesh>
      {legSpecs.map((ls, idx) => (
        <mesh key={idx} position={[ls.pos[0], 0.024, ls.pos[2]]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.24, 0.26]} />
          <meshBasicMaterial map={assets.softShadowTex} transparent opacity={0.8} depthWrite={false} />
        </mesh>
      ))}

      <group ref={bodyRef}>
        <HotSwapSlot
          modelUrl="./models/kangkang.glb"
          targetHeight={1.25}
          fallback={
            <>
              {/* 1. 上粗下细带轻微关节弯曲的哑光短绒小腿 + 分两瓣微亮角质偶蹄（腿根自然藏入羊毛） */}
              <group ref={legsRef}>
                {legSpecs.map((ls, i) => (
                  <group key={i} position={ls.pos} rotation={[ls.splayX, 0, ls.splayZ]}>
                    <mesh
                      geometry={ls.isFront ? assets.frontLegGeo : assets.backLegGeo}
                      material={assets.skinMat}
                      castShadow
                      receiveShadow
                    />
                    {/* 清晰分两瓣的硬质微光泽偶蹄 */}
                    <group position={[0, -0.305, 0.008]}>
                      <mesh geometry={assets.hoofLGeo} castShadow>
                        <meshPhysicalMaterial color="#362520" roughness={0.32} metalness={0.05} clearcoat={0.45} clearcoatRoughness={0.28} />
                      </mesh>
                      <mesh geometry={assets.hoofRGeo} castShadow>
                        <meshPhysicalMaterial color="#362520" roughness={0.32} metalness={0.05} clearcoat={0.45} clearcoatRoughness={0.28} />
                      </mesh>
                    </group>
                  </group>
                ))}
              </group>

              {/* 2. 暖色羊毛内芯 + 脖颈过渡（防止透空并自然压暗卷毛缝隙） */}
              <mesh geometry={assets.innerCoreGeo} position={[0, 0.56, -0.02]} receiveShadow>
                <meshStandardMaterial color="#e5d5be" roughness={0.98} />
              </mesh>
              <mesh geometry={assets.neckGeo} material={assets.skinMat} castShadow receiveShadow />

              {/* 3. 全身 267 颗随机大小/朝向的 InstancedMesh 小卷毛簇（身体 + 脖颈围领 + 腿根袖口） */}
              <instancedMesh
                ref={bodyWoolRef}
                args={[assets.tuftGeo, assets.woolMat, assets.bodyTufts.length]}
                castShadow
                receiveShadow
              />

              {/* 4. 18 颗小卷毛簇构成的蓬松摇摆小圆尾 */}
              <group ref={tailRef} position={[0, 0.56, -0.44]}>
                <instancedMesh
                  ref={tailWoolRef}
                  args={[assets.tuftGeo, assets.woolMat, assets.tailTufts.length]}
                  castShadow
                  receiveShadow
                />
              </group>

              {/* 5. 雕塑级灵动头部 */}
              <group ref={headRef} position={[0, 0.72, 0.34]} scale={1.04}>
                {/* 哑光短绒毛焦糖奶茶棕雕塑脸庞（带口鼻隆起与眼窝） */}
                <mesh geometry={assets.headGeo} material={assets.skinMat} castShadow receiveShadow />

                {/* 50 颗随机大小/朝向的额前卷毛刘海 + 帽檐绒球边（InstancedMesh） */}
                <instancedMesh
                  ref={headWoolRef}
                  args={[assets.tuftGeo, assets.woolMat, assets.headTufts.length]}
                  castShadow
                  receiveShadow
                />

                {/* 卷毛间自然落着的一片精致小樱花瓣 */}
                <mesh position={[0.115, 0.258, 0.135]} rotation={[-0.65, 0.4, -0.35]} scale={0.04}>
                  <circleGeometry args={[1, 7]} />
                  <meshStandardMaterial color="#ffb8d0" roughness={0.65} side={THREE.DoubleSide} />
                </mesh>

                {/* 增厚雕塑双耳（耳根平滑融合 + 内耳凹陷与浅粉内耳结构） */}
                <group ref={earLRef} position={[-0.225, 0.032, -0.01]} rotation={[0.06, 0.26, 0.24]}>
                  <mesh geometry={assets.earGeo} material={assets.skinMat} rotation={[0, Math.PI, 0]} castShadow receiveShadow />
                  <mesh position={[-0.12, -0.018, 0.018]} rotation={[0, 0.08, 0.2]} scale={[0.085, 0.032, 0.012]}>
                    <sphereGeometry args={[1, 14, 10]} />
                    <meshPhysicalMaterial color="#eba6ac" roughness={0.88} sheen={0.45} sheenColor="#ffdce0" />
                  </mesh>
                </group>
                <group ref={earRRef} position={[0.225, 0.032, -0.01]} rotation={[0.06, -0.26, -0.24]}>
                  <mesh geometry={assets.earGeo} material={assets.skinMat} castShadow receiveShadow />
                  <mesh position={[0.12, -0.018, 0.018]} rotation={[0, -0.08, -0.2]} scale={[0.085, 0.032, 0.012]}>
                    <sphereGeometry args={[1, 14, 10]} />
                    <meshPhysicalMaterial color="#eba6ac" roughness={0.88} sheen={0.45} sheenColor="#ffdce0" />
                  </mesh>
                </group>

                {/* 湿润反光多层次虹膜双眼 + 上下眼睑 */}
                <group ref={eyesRef} position={[0, 0.026, 0]}>
                  {[-1, 1].map((sx) => (
                    <group key={sx} position={[sx * 0.105, 0, 0.222]} rotation={[0, sx * 0.34, 0]}>
                      {/* 湿润清漆角膜反光眼球 */}
                      <mesh scale={[0.052, 0.058, 0.035]}>
                        <sphereGeometry args={[1, 24, 18]} />
                        <meshPhysicalMaterial
                          map={assets.eyeTex}
                          roughness={0.05}
                          metalness={0.02}
                          clearcoat={1.0}
                          clearcoatRoughness={0.03}
                          reflectivity={1.0}
                        />
                      </mesh>
                      {/* 温柔弧形上眼睑 */}
                      <mesh position={[0, 0.036, 0.013]} rotation={[0.22, 0, -sx * 0.12]}>
                        <torusGeometry args={[0.045, 0.0075, 10, 18, Math.PI * 0.88]} />
                        <meshStandardMaterial color="#422c23" roughness={0.88} />
                      </mesh>
                      {/* 细腻柔和下眼睑托弧 */}
                      <mesh position={[0, -0.036, 0.01]} rotation={[-0.2, 0, Math.PI + sx * 0.1]}>
                        <torusGeometry args={[0.042, 0.005, 8, 16, Math.PI * 0.72]} />
                        <meshStandardMaterial color="#5e4336" roughness={0.92} />
                      </mesh>
                    </group>
                  ))}
                </group>

                {/* 眼下柔和暖粉腮红 */}
                {[-1, 1].map((sx) => (
                  <mesh
                    key={sx}
                    position={[sx * 0.162, -0.042, 0.208]}
                    rotation={[0.05, sx * 0.56, 0]}
                    scale={[0.046, 0.03, 0.01]}
                  >
                    <sphereGeometry args={[1, 14, 10]} />
                    <meshStandardMaterial color="#f58fa0" transparent opacity={0.56} roughness={0.95} />
                  </mesh>
                ))}

                {/* 精致粉嫩鼻头 + 两个小巧鼻孔 + 人中与 ω 嘴线 */}
                <mesh position={[0, -0.03, 0.292]} scale={[0.036, 0.024, 0.022]}>
                  <sphereGeometry args={[1, 16, 12]} />
                  <meshPhysicalMaterial color="#f29ea9" roughness={0.52} clearcoat={0.22} />
                </mesh>
                {/* 左右对称精致小鼻孔 */}
                {[-1, 1].map((sx) => (
                  <mesh key={sx} position={[sx * 0.015, -0.037, 0.307]} rotation={[0.3, sx * 0.28, 0]} scale={[0.0075, 0.0052, 0.004]}>
                    <sphereGeometry args={[1, 8, 8]} />
                    <meshStandardMaterial color="#4a2826" roughness={0.8} />
                  </mesh>
                ))}
                {/* 鼻下短人中线 */}
                <mesh position={[0, -0.054, 0.293]}>
                  <cylinderGeometry args={[0.0038, 0.0038, 0.026, 8]} />
                  <meshStandardMaterial color="#422a22" roughness={0.85} />
                </mesh>
                {/* 治愈 ω 微笑嘴线 */}
                <mesh geometry={assets.smileGeo} position={[0, -0.072, 0.284]}>
                  <meshStandardMaterial color="#422a22" roughness={0.85} />
                </mesh>

                {/* 6. 针织布料纹理蓝色波点派对帽 + 蓬松多簇暖黄毛线球 */}
                <group position={[0, 0.27, 0.025]} rotation={[-0.08, 0, -0.07]}>
                  <mesh geometry={assets.hatGeo} castShadow receiveShadow>
                    <meshPhysicalMaterial
                      map={assets.hatTex}
                      normalMap={assets.fabricNormal}
                      normalScale={new THREE.Vector2(0.55, 0.55)}
                      roughness={0.9}
                      sheen={0.45}
                      sheenRoughness={0.88}
                      sheenColor="#a8c4eb"
                      side={THREE.DoubleSide}
                    />
                  </mesh>
                  {/* 7 颗小绒簇拼出的蓬松暖黄毛线顶球 */}
                  <group position={[0, 0.342, 0]}>
                    {pomOffsets.map(([px, py, pz], k) => (
                      <mesh
                        key={k}
                        geometry={assets.tuftGeo}
                        position={[px, py, pz]}
                        scale={k === 0 ? 0.042 : 0.032}
                        castShadow
                      >
                        <meshPhysicalMaterial
                          color="#f7d372"
                          roughness={0.92}
                          sheen={0.9}
                          sheenRoughness={0.78}
                          sheenColor="#fff2c2"
                        />
                      </mesh>
                    ))}
                  </group>
                </group>
              </group>
            </>
          }
        />
      </group>
    </group>
  );
}
