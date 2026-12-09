import * as THREE from 'three';
import { makeRng } from './terrain';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface SceneTextureBundle {
  groundPBR: PbrTextureSet;
  stonePBR: PbrTextureSet;
  woodPBR: PbrTextureSet;
  barkPBR: PbrTextureSet;
  woolPBR: PbrTextureSet;
  blossomAlphaTex: THREE.CanvasTexture;
  waterNormalTex: THREE.CanvasTexture;
  umbrellaTex: THREE.CanvasTexture;
  plaqueTex: THREE.CanvasTexture;
  dispose: () => void;
}

function heightToNormal(heightField: Float32Array, size: number, strength: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heightField[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const invLen = 1 / Math.hypot(dx, dy, 1);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = invLen;
      const idx = (y * size + x) * 4;
      d[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** 高频微观草地/青苔/泥土 PBR 贴图（彻底消除草叶缝隙里的光秃塑料平面感） */
function buildGroundPBR(): PbrTextureSet {
  const size = 256;
  const rng = makeRng(701);
  const hField = new Float32Array(size * size);

  const cMap = document.createElement('canvas');
  cMap.width = cMap.height = size;
  const gMap = cMap.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = cRough.height = size;
  const gRough = cRough.getContext('2d')!;

  gMap.fillStyle = '#d8e4cd';
  gMap.fillRect(0, 0, size, size);
  gRough.fillStyle = 'rgb(232,232,232)';
  gRough.fillRect(0, 0, size, size);

  // 柔和苔藓与泥土微斑
  for (let i = 0; i < 65; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rad = 12 + rng() * 30;
    const grad = gMap.createRadialGradient(cx, cy, 1, cx, cy, rad);
    grad.addColorStop(0, rng() > 0.35 ? 'rgba(176, 204, 152, 0.45)' : 'rgba(164, 152, 126, 0.25)');
    grad.addColorStop(1, 'rgba(176, 204, 152, 0)');
    gMap.fillStyle = grad;
    gMap.beginPath();
    gMap.arc(cx, cy, rad, 0, Math.PI * 2);
    gMap.fill();
  }

  // 细腻草屑与微颗粒
  for (let i = 0; i < 2800; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 1 + rng() * 2.5;
    const h = 2 + rng() * 4.5;
    const g = 185 + Math.floor(rng() * 55);
    gMap.fillStyle = `rgba(${g - 18}, ${g}, ${g - 32}, 0.55)`;
    gMap.fillRect(x, y, w, h);

    const ix = Math.floor(x) % size;
    const iy = Math.floor(y) % size;
    hField[iy * size + ix] += (rng() - 0.45) * 0.9;
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 14);
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(14, 14);

  const normalMap = heightToNormal(hField, size, 1.8);
  normalMap.repeat.set(14, 14);
  return { map, normalMap, roughnessMap };
}

function buildStonePBR(): PbrTextureSet {
  const size = 256;
  const rng = makeRng(101);
  const hField = new Float32Array(size * size);

  const cMap = document.createElement('canvas');
  cMap.width = cMap.height = size;
  const gMap = cMap.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = cRough.height = size;
  const gRough = cRough.getContext('2d')!;

  gMap.fillStyle = '#9ea5af';
  gMap.fillRect(0, 0, size, size);
  gRough.fillStyle = 'rgb(228,228,228)';
  gRough.fillRect(0, 0, size, size);

  for (let i = 0; i < 3600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1 + rng() * 4.0;
    const shade = 112 + Math.floor(rng() * 88);
    gMap.fillStyle = `rgb(${shade},${shade + 3},${shade + 8})`;
    gMap.fillRect(x, y, r, r);

    const ix = Math.floor(x) % size;
    const iy = Math.floor(y) % size;
    hField[iy * size + ix] += (rng() - 0.45) * 1.4;
  }

  for (let i = 0; i < 48; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rad = 10 + rng() * 26;
    const grad = gMap.createRadialGradient(cx, cy, 1, cx, cy, rad);
    grad.addColorStop(0, 'rgba(68, 122, 58, 0.88)');
    grad.addColorStop(0.55, 'rgba(94, 146, 74, 0.52)');
    grad.addColorStop(1, 'rgba(94, 146, 74, 0)');
    gMap.fillStyle = grad;
    gMap.beginPath();
    gMap.arc(cx, cy, rad, 0, Math.PI * 2);
    gMap.fill();

    gRough.fillStyle = 'rgba(115, 115, 115, 0.55)';
    gRough.beginPath();
    gRough.arc(cx, cy, rad * 0.85, 0, Math.PI * 2);
    gRough.fill();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  const normalMap = heightToNormal(hField, size, 3.2);
  return { map, normalMap, roughnessMap };
}

function buildWoodPBR(): PbrTextureSet {
  const size = 256;
  const rng = makeRng(202);
  const hField = new Float32Array(size * size);

  const cMap = document.createElement('canvas');
  cMap.width = cMap.height = size;
  const gMap = cMap.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = cRough.height = size;
  const gRough = cRough.getContext('2d')!;

  gMap.fillStyle = '#bd8759';
  gMap.fillRect(0, 0, size, size);
  gRough.fillStyle = 'rgb(190,190,190)';
  gRough.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const wave = Math.sin(y * 0.22) * 8;
    const tone = 166 + Math.floor(Math.sin(y * 0.36 + rng() * 0.5) * 24);
    gMap.fillStyle = `rgb(${tone}, ${Math.floor(tone * 0.7)}, ${Math.floor(tone * 0.44)})`;
    gMap.fillRect(0, y, size, 1);

    const rVal = 158 + Math.floor(Math.cos(y * 0.35) * 38);
    gRough.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    gRough.fillRect(0, y, size, 1);

    for (let x = 0; x < size; x++) {
      hField[y * size + x] = Math.sin((y + wave * 0.2) * 0.45) * 0.65 + (rng() - 0.5) * 0.28;
    }
  }

  for (let row = 0; row < size; row += 64) {
    gMap.fillStyle = 'rgba(64, 34, 16, 0.58)';
    gMap.fillRect(0, row, size, 2);
    for (let x = 0; x < size; x++) {
      hField[row * size + x] = -1.8;
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  const normalMap = heightToNormal(hField, size, 2.6);
  return { map, normalMap, roughnessMap };
}

/** 温润红棕樱花树皮（提亮中灰棕底色，清晰展现樱花树特有的横向皮孔条纹） */
function buildBarkPBR(): PbrTextureSet {
  const size = 256;
  const rng = makeRng(303);
  const hField = new Float32Array(size * size);

  const cMap = document.createElement('canvas');
  cMap.width = cMap.height = size;
  const gMap = cMap.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = cRough.height = size;
  const gRough = cRough.getContext('2d')!;

  gMap.fillStyle = '#946d5f';
  gMap.fillRect(0, 0, size, size);
  gRough.fillStyle = 'rgb(206,206,206)';
  gRough.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 2) {
    const v = 136 + Math.floor(Math.sin(x * 0.15) * 18 + (rng() - 0.5) * 14);
    gMap.fillStyle = `rgb(${v + 18}, ${v - 10}, ${v - 20})`;
    gMap.fillRect(x, 0, 2, size);
  }

  for (let i = 0; i < 480; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 16 + rng() * 40;
    const h = 1.8 + rng() * 2.5;
    gMap.fillStyle = rng() > 0.38 ? 'rgba(202, 162, 146, 0.68)' : 'rgba(78, 48, 38, 0.52)';
    gMap.fillRect(x, y, w, h);

    const iy = Math.floor(y) % size;
    for (let dx = 0; dx < w; dx++) {
      const ix = (Math.floor(x) + dx) % size;
      hField[iy * size + ix] = -1.2;
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  const normalMap = heightToNormal(hField, size, 2.8);
  return { map, normalMap, roughnessMap };
}

function buildWoolPBR(): PbrTextureSet {
  const size = 128;
  const rng = makeRng(404);
  const hField = new Float32Array(size * size);

  const cMap = document.createElement('canvas');
  cMap.width = cMap.height = size;
  const gMap = cMap.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = cRough.height = size;
  const gRough = cRough.getContext('2d')!;

  gMap.fillStyle = '#fdf9f0';
  gMap.fillRect(0, 0, size, size);
  gRough.fillStyle = 'rgb(236,236,236)';
  gRough.fillRect(0, 0, size, size);

  for (let i = 0; i < 340; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rad = 3 + rng() * 5.5;
    gMap.strokeStyle = 'rgba(182, 160, 138, 0.32)';
    gMap.lineWidth = 1.4;
    gMap.beginPath();
    gMap.arc(cx, cy, rad, 0, Math.PI * 1.4);
    gMap.stroke();

    const ix = Math.floor(cx) % size;
    const iy = Math.floor(cy) % size;
    hField[iy * size + ix] += 1.0;
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  const normalMap = heightToNormal(hField, size, 2.2);
  return { map, normalMap, roughnessMap };
}

/** 植物学级染井吉野樱花枝透明贴图：细暗枝梢 + 花苞 + 68 朵微缩自然比例樱花（含侧视透视）+ 零实心圆盘底 */
function buildBlossomAlphaTex(): THREE.CanvasTexture {
  const size = 512;
  const rng = makeRng(925);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx0 = size * 0.5;
  const cy0 = size * 0.5;

  // 1. 细腻自然弯曲的深棕细枝梢（让花朵真正长在细枝上，而非悬空贴纸）
  const twigTips: [number, number][] = [];
  for (let t = 0; t < 7; t++) {
    const a = (t / 7) * Math.PI * 2 + (rng() - 0.5) * 0.4;
    const len = 115 + rng() * 68;
    const midX = cx0 + Math.cos(a + (rng() - 0.5) * 0.35) * (len * 0.52);
    const midY = cy0 + Math.sin(a + (rng() - 0.5) * 0.35) * (len * 0.52);
    const endX = cx0 + Math.cos(a) * len;
    const endY = cy0 + Math.sin(a) * len;

    ctx.strokeStyle = 'rgba(78, 50, 42, 0.88)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx0, cy0);
    ctx.quadraticCurveTo(midX, midY, endX, endY);
    ctx.stroke();

    twigTips.push([midX, midY], [endX, endY]);

    // 二级极细嫩梢
    for (const s of [-1, 1]) {
      const sa = a + s * (0.42 + rng() * 0.32);
      const slen = 42 + rng() * 38;
      const sx = midX + Math.cos(sa) * slen;
      const sy = midY + Math.sin(sa) * slen;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(midX, midY);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      twigTips.push([sx, sy]);
    }
  }

  // 2. 少量嫩红棕/青绿初春新芽小叶（增加真实植物细节）
  for (let i = 0; i < 6; i++) {
    const [tx, ty] = twigTips[Math.floor(rng() * twigTips.length)];
    const a = rng() * Math.PI * 2;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(a);
    const lg = ctx.createLinearGradient(-16, 0, 16, 0);
    lg.addColorStop(0, '#6a9650');
    lg.addColorStop(1, '#98b86b');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.ellipse(10, 0, 14, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 3. 绘制自然微缩单朵樱花（支持 3/4 侧视压扁，避免全部正面傻傻贴平）
  const drawMiniBlossom = (
    cx: number,
    cy: number,
    radius: number,
    rot: number,
    squash: number,
    tint: string,
    isBackLayer: boolean
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(1, squash);

    // 细小红褐色花萼底座
    ctx.fillStyle = 'rgba(138, 62, 74, 0.72)';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
    ctx.fill();

    for (let p = 0; p < 5; p++) {
      ctx.save();
      ctx.rotate((p / 5) * Math.PI * 2 + (rng() - 0.5) * 0.08);

      const grad = ctx.createRadialGradient(0, -radius * 0.14, radius * 0.05, 0, -radius * 0.58, radius * 0.98);
      if (isBackLayer) {
        grad.addColorStop(0, '#e38aa8');
        grad.addColorStop(0.5, '#f2b8cc');
        grad.addColorStop(1, '#fce4ec');
      } else {
        grad.addColorStop(0, '#f27da6');
        grad.addColorStop(0.38, tint);
        grad.addColorStop(1, '#fffafc');
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-radius * 0.44, -radius * 0.26, -radius * 0.48, -radius * 0.88, -radius * 0.13, -radius * 0.98);
      ctx.lineTo(0, -radius * 0.82);
      ctx.lineTo(radius * 0.13, -radius * 0.98);
      ctx.bezierCurveTo(radius * 0.48, -radius * 0.88, radius * 0.44, -radius * 0.26, 0, 0);
      ctx.closePath();
      ctx.fill();

      // 极淡花瓣脉络，增强近看细节
      ctx.strokeStyle = 'rgba(232, 132, 165, 0.22)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.12);
      ctx.lineTo(0, -radius * 0.72);
      ctx.stroke();
      ctx.restore();
    }

    // 精致深玫红花芯与嫩黄花药
    ctx.fillStyle = isBackLayer ? '#c96184' : '#d64e7c';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.12, 0, Math.PI * 2);
    ctx.fill();

    if (!isBackLayer) {
      ctx.strokeStyle = 'rgba(255, 224, 152, 0.9)';
      ctx.lineWidth = 1.0;
      for (let s = 0; s < 6; s++) {
        const sa = (s / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(sa) * radius * 0.28, Math.sin(sa) * radius * 0.28);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  // 未开放的深粉圆花苞（点缀在枝梢外缘，极大增加真实感）
  const drawBud = (bx: number, by: number, r: number, rot: number) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rot);
    ctx.fillStyle = '#e8789e';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.75, r * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd6e5';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.3, r * 0.45, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const tints = ['#ffd8e6', '#ffe8f0', '#ffc7da', '#fff2f7', '#ffd1e0'];

  // 背层 32 朵微暗小花（营造簇内遮挡层次，同时保持花间透光缝隙）
  for (let i = 0; i < 32; i++) {
    const [tx, ty] = twigTips[i % twigTips.length];
    const ox = tx + (rng() - 0.5) * 76;
    const oy = ty + (rng() - 0.5) * 76;
    if (Math.hypot(ox - cx0, oy - cy0) > 224) continue;
    drawMiniBlossom(ox, oy, 16 + rng() * 11, rng() * 6.28, 0.62 + rng() * 0.38, tints[i % tints.length], true);
  }

  // 18 颗枝梢深粉花苞
  for (let i = 0; i < 18; i++) {
    const [tx, ty] = twigTips[(i * 2) % twigTips.length];
    const ox = tx + (rng() - 0.5) * 86;
    const oy = ty + (rng() - 0.5) * 86;
    if (Math.hypot(ox - cx0, oy - cy0) > 230) continue;
    drawBud(ox, oy, 5.5 + rng() * 3.5, rng() * 6.28);
  }

  // 前层 38 朵通透明亮主樱花（自然微缩比例：15~26px）
  for (let i = 0; i < 38; i++) {
    const [tx, ty] = twigTips[(i * 3) % twigTips.length];
    const ox = tx + (rng() - 0.5) * 72;
    const oy = ty + (rng() - 0.5) * 72;
    if (Math.hypot(ox - cx0, oy - cy0) > 220) continue;
    drawMiniBlossom(ox, oy, 15 + rng() * 11, rng() * 6.28, 0.65 + rng() * 0.35, tints[(i + 2) % tints.length], false);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildWaterNormalTex(): THREE.CanvasTexture {
  const size = 256;
  const hField = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      hField[y * size + x] =
        Math.sin(u * 3 + Math.cos(v * 2)) * 0.46 +
        Math.cos(v * 5 + Math.sin(u * 2)) * 0.34 +
        Math.sin((u + v) * 7) * 0.16;
    }
  }
  const tex = heightToNormal(hField, size, 1.05);
  tex.repeat.set(16, 2.5);
  return tex;
}

function buildUmbrellaTex(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#8f2626');
  grad.addColorStop(0.22, '#b53434');
  grad.addColorStop(0.75, '#bd3b3b');
  grad.addColorStop(1, '#852020');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255, 246, 232, 0.92)';
  ctx.fillRect(0, size * 0.62, size, size * 0.085);
  ctx.fillStyle = 'rgba(255, 246, 232, 0.72)';
  ctx.fillRect(0, size * 0.74, size, size * 0.025);

  for (let i = 0; i < 24; i++) {
    const x = (i / 24) * size;
    ctx.fillStyle = 'rgba(58, 14, 14, 0.42)';
    ctx.fillRect(x, 0, 2.2, size);
    ctx.fillStyle = 'rgba(255, 218, 198, 0.18)';
    ctx.fillRect(x + 2.2, 0, 1.6, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** 鸟居黑漆金字匾额贴图（“桜宮”） */
function buildPlaqueTex(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#201d28';
  ctx.fillRect(0, 0, 128, 192);
  ctx.strokeStyle = '#d9ae4c';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 112, 176);

  ctx.fillStyle = '#efd078';
  ctx.font = 'bold 58px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('桜', 64, 68);
  ctx.fillText('宮', 64, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSceneTextures(): SceneTextureBundle {
  const groundPBR = buildGroundPBR();
  const stonePBR = buildStonePBR();
  const woodPBR = buildWoodPBR();
  const barkPBR = buildBarkPBR();
  const woolPBR = buildWoolPBR();
  const blossomAlphaTex = buildBlossomAlphaTex();
  const waterNormalTex = buildWaterNormalTex();
  const umbrellaTex = buildUmbrellaTex();
  const plaqueTex = buildPlaqueTex();

  const dispose = () => {
    [groundPBR, stonePBR, woodPBR, barkPBR, woolPBR].forEach((set) => {
      set.map.dispose();
      set.normalMap.dispose();
      set.roughnessMap.dispose();
    });
    blossomAlphaTex.dispose();
    waterNormalTex.dispose();
    umbrellaTex.dispose();
    plaqueTex.dispose();
  };

  return {
    groundPBR,
    stonePBR,
    woodPBR,
    barkPBR,
    woolPBR,
    blossomAlphaTex,
    waterNormalTex,
    umbrellaTex,
    plaqueTex,
    dispose,
  };
}
