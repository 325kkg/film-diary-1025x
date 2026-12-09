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
  shrubLeafTex: THREE.CanvasTexture;
  daisyTex: THREE.CanvasTexture;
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

/** 512px 高清微观草苔/泥土 PBR 贴图（近看有细碎草叶、三叶草与土壤颗粒，不再糊成绿泥） */
function buildGroundPBR(): PbrTextureSet {
  const size = 512;
  const rng = makeRng(703);
  const hField = new Float32Array(size * size);

  const cMap = document.createElement('canvas');
  cMap.width = cMap.height = size;
  const gMap = cMap.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = cRough.height = size;
  const gRough = cRough.getContext('2d')!;

  gMap.fillStyle = '#cfdec2';
  gMap.fillRect(0, 0, size, size);
  gRough.fillStyle = 'rgb(236,236,236)';
  gRough.fillRect(0, 0, size, size);

  // 柔和苔藓与浅土微斑
  for (let i = 0; i < 120; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rad = 14 + rng() * 42;
    const grad = gMap.createRadialGradient(cx, cy, 2, cx, cy, rad);
    grad.addColorStop(0, rng() > 0.3 ? 'rgba(156, 194, 132, 0.42)' : 'rgba(152, 138, 112, 0.24)');
    grad.addColorStop(1, 'rgba(156, 194, 132, 0)');
    gMap.fillStyle = grad;
    gMap.beginPath();
    gMap.arc(cx, cy, rad, 0, Math.PI * 2);
    gMap.fill();
  }

  // 高频微细草丝与苔藓颗粒
  for (let i = 0; i < 9500; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const a = rng() * Math.PI * 2;
    const len = 3 + rng() * 7;
    const g = 165 + Math.floor(rng() * 68);
    gMap.strokeStyle = `rgba(${g - 24}, ${g}, ${g - 38}, 0.58)`;
    gMap.lineWidth = 1.1;
    gMap.beginPath();
    gMap.moveTo(x, y);
    gMap.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    gMap.stroke();

    const ix = Math.floor(x) % size;
    const iy = Math.floor(y) % size;
    hField[iy * size + ix] += (rng() - 0.42) * 0.85;
  }

  // 微量散落枯草与土壤细砂
  for (let i = 0; i < 650; i++) {
    const x = rng() * size;
    const y = rng() * size;
    gMap.fillStyle = rng() > 0.5 ? 'rgba(148, 128, 96, 0.35)' : 'rgba(222, 232, 188, 0.42)';
    gMap.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(22, 22);
  map.anisotropy = 4;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(22, 22);

  const normalMap = heightToNormal(hField, size, 1.5);
  normalMap.repeat.set(22, 22);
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
  gRough.fillStyle = 'rgb(232,232,232)';
  gRough.fillRect(0, 0, size, size);

  for (let i = 0; i < 3600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1 + rng() * 3.8;
    const shade = 114 + Math.floor(rng() * 86);
    gMap.fillStyle = `rgb(${shade},${shade + 3},${shade + 8})`;
    gMap.fillRect(x, y, r, r);

    const ix = Math.floor(x) % size;
    const iy = Math.floor(y) % size;
    hField[iy * size + ix] += (rng() - 0.45) * 1.15;
  }

  for (let i = 0; i < 48; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rad = 10 + rng() * 26;
    const grad = gMap.createRadialGradient(cx, cy, 1, cx, cy, rad);
    grad.addColorStop(0, 'rgba(68, 122, 58, 0.85)');
    grad.addColorStop(0.55, 'rgba(94, 146, 74, 0.48)');
    grad.addColorStop(1, 'rgba(94, 146, 74, 0)');
    gMap.fillStyle = grad;
    gMap.beginPath();
    gMap.arc(cx, cy, rad, 0, Math.PI * 2);
    gMap.fill();

    gRough.fillStyle = 'rgba(130, 130, 130, 0.5)';
    gRough.beginPath();
    gRough.arc(cx, cy, rad * 0.85, 0, Math.PI * 2);
    gRough.fill();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  const normalMap = heightToNormal(hField, size, 2.4);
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
  gRough.fillStyle = 'rgb(200,200,200)';
  gRough.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const wave = Math.sin(y * 0.22) * 8;
    const tone = 164 + Math.floor(Math.sin(y * 0.36 + rng() * 0.5) * 22);
    gMap.fillStyle = `rgb(${tone}, ${Math.floor(tone * 0.7)}, ${Math.floor(tone * 0.44)})`;
    gMap.fillRect(0, y, size, 1);

    const rVal = 172 + Math.floor(Math.cos(y * 0.35) * 32);
    gRough.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    gRough.fillRect(0, y, size, 1);

    for (let x = 0; x < size; x++) {
      hField[y * size + x] = Math.sin((y + wave * 0.2) * 0.45) * 0.55 + (rng() - 0.5) * 0.22;
    }
  }

  for (let row = 0; row < size; row += 64) {
    gMap.fillStyle = 'rgba(64, 34, 16, 0.52)';
    gMap.fillRect(0, row, size, 2);
    for (let x = 0; x < size; x++) {
      hField[row * size + x] = -1.2;
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  const normalMap = heightToNormal(hField, size, 2.0);
  return { map, normalMap, roughnessMap };
}

/** 512px 哑光自然樱花老树皮 PBR（平滑纤维起伏 + 柔边椭圆皮孔，彻底告别塑料瓦楞板与乐高砖缝） */
function buildBarkPBR(): PbrTextureSet {
  const size = 512;
  const rng = makeRng(309);
  const hField = new Float32Array(size * size);

  const cMap = document.createElement('canvas');
  cMap.width = cMap.height = size;
  const gMap = cMap.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = cRough.height = size;
  const gRough = cRough.getContext('2d')!;

  gMap.fillStyle = '#7e5c50';
  gMap.fillRect(0, 0, size, size);
  // 高度哑光树皮，彻底消除塑料反光
  gRough.fillStyle = 'rgb(242,242,242)';
  gRough.fillRect(0, 0, size, size);

  // 平滑多频纵向树皮纤维起伏（同时写入颜色与柔和高度场）
  for (let y = 0; y < size; y++) {
    const vAng = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const uAng = (x / size) * Math.PI * 2;
      const ridge =
        Math.sin(uAng * 10 + Math.sin(vAng * 2) * 1.4) * 0.45 +
        Math.sin(uAng * 23 - vAng * 3) * 0.22 +
        Math.cos(vAng * 6 + uAng * 4) * 0.14;
      hField[y * size + x] = ridge * 0.65;
    }
  }

  // 纵向暖棕/灰棕树皮色带
  for (let i = 0; i < 240; i++) {
    const x = rng() * size;
    const w = 3 + rng() * 14;
    const shade = rng() > 0.5 ? 'rgba(104, 74, 62, 0.22)' : 'rgba(154, 118, 104, 0.18)';
    gMap.fillStyle = shade;
    gMap.fillRect(x, 0, w, size);
  }

  // 樱花树标志性柔边椭圆横向皮孔（无硬矩形阶梯！）
  for (let i = 0; i < 360; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rx = 8 + rng() * 22;
    const ry = 1.2 + rng() * 2.0;

    const grad = gMap.createRadialGradient(cx, cy, 0.5, cx, cy, rx);
    if (rng() > 0.35) {
      grad.addColorStop(0, 'rgba(186, 150, 134, 0.52)');
      grad.addColorStop(0.7, 'rgba(164, 128, 114, 0.24)');
      grad.addColorStop(1, 'rgba(164, 128, 114, 0)');
    } else {
      grad.addColorStop(0, 'rgba(68, 44, 36, 0.48)');
      grad.addColorStop(0.7, 'rgba(84, 56, 46, 0.2)');
      grad.addColorStop(1, 'rgba(84, 56, 46, 0)');
    }
    gMap.save();
    gMap.translate(cx, cy);
    gMap.scale(1, ry / rx);
    gMap.fillStyle = grad;
    gMap.beginPath();
    gMap.arc(0, 0, rx, 0, Math.PI * 2);
    gMap.fill();
    gMap.restore();

    // 高度场采用平滑余弦衰减，绝不产生阶梯锯齿
    const ix0 = Math.floor(cx);
    const iy0 = Math.floor(cy);
    const rxi = Math.min(18, Math.ceil(rx * 0.7));
    for (let dy = -2; dy <= 2; dy++) {
      const wy = Math.cos((dy / 2.5) * Math.PI * 0.5);
      for (let dx = -rxi; dx <= rxi; dx++) {
        const wx = Math.cos((dx / (rxi + 1)) * Math.PI * 0.5);
        const px = (((ix0 + dx) % size) + size) % size;
        const py = (((iy0 + dy) % size) + size) % size;
        hField[py * size + px] -= wx * wy * 0.28;
      }
    }
  }

  // 少量树皮苔藓斑点
  for (let i = 0; i < 24; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const r = 10 + rng() * 22;
    const grad = gMap.createRadialGradient(cx, cy, 1, cx, cy, r);
    grad.addColorStop(0, 'rgba(104, 138, 84, 0.35)');
    grad.addColorStop(1, 'rgba(104, 138, 84, 0)');
    gMap.fillStyle = grad;
    gMap.beginPath();
    gMap.arc(cx, cy, r, 0, Math.PI * 2);
    gMap.fill();
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  const normalMap = heightToNormal(hField, size, 1.35);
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

/**
 * 植物学非对称樱花枝透明贴图 v6：
 * - 彻底摒弃中心放射“自行车辐条”结构，改用自然弯曲的 Y 型分叉嫩枝
 * - 花朵带片间柔和投影、自然不对称翻卷与立体花蕊
 * - 真实带红褐花萼杯的尖水滴花苞 + 带叶脉与叶柄的初春锯齿嫩叶
 */
function buildBlossomAlphaTex(): THREE.CanvasTexture {
  const size = 512;
  const rng = makeRng(931);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const anchors: [number, number][] = [];

  // 递归绘制自然渐细弯曲 Y 型分叉枝梢（绝无中心车轮辐条！）
  const drawOrganicTwig = (x: number, y: number, ang: number, len: number, width: number, depth: number) => {
    const ctrlAng = ang + (rng() - 0.5) * 0.45;
    const mx = x + Math.cos(ctrlAng) * len * 0.52;
    const my = y + Math.sin(ctrlAng) * len * 0.52;
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;

    ctx.strokeStyle = depth > 1 ? 'rgba(86, 58, 48, 0.82)' : 'rgba(102, 70, 58, 0.72)';
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();

    if (depth <= 2) {
      anchors.push([mx, my], [ex, ey]);
    }
    if (depth <= 0) return;

    const branches = depth === 2 ? 3 : 2;
    for (let i = 0; i < branches; i++) {
      const t = 0.45 + (i / branches) * 0.5;
      const bx = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * mx + t * t * ex;
      const by = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * my + t * t * ey;
      const spread = (i % 2 === 0 ? 1 : -1) * (0.45 + rng() * 0.42);
      drawOrganicTwig(bx, by, ang + spread, len * (0.58 + rng() * 0.16), Math.max(1.2, width * 0.62), depth - 1);
    }
  };

  // 从偏左下方斜入的自然樱枝
  drawOrganicTwig(125, 390, -0.78, 175, 4.2, 2);
  drawOrganicTwig(180, 320, -1.35, 130, 3.0, 1);

  // 带叶脉与叶柄的初春嫩叶（告别纯色瓜子贴纸）
  const drawRealisticLeaf = (lx: number, ly: number, ang: number, len: number) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang);
    // 细叶柄
    ctx.strokeStyle = '#6c5642';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(7, 0);
    ctx.stroke();

    const grad = ctx.createLinearGradient(6, 0, 6 + len, 0);
    grad.addColorStop(0, '#628c45');
    grad.addColorStop(0.65, '#89b05a');
    grad.addColorStop(1, '#ad785b'); // 樱花新叶特有的微红棕叶尖
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.quadraticCurveTo(6 + len * 0.42, -len * 0.34, 6 + len, 0);
    ctx.quadraticCurveTo(6 + len * 0.42, len * 0.34, 6, 0);
    ctx.closePath();
    ctx.fill();

    // 主叶脉与侧脉
    ctx.strokeStyle = 'rgba(218, 236, 176, 0.5)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(5 + len * 0.88, 0);
    for (let v = 1; v <= 3; v++) {
      const vx = 6 + len * (v * 0.22);
      ctx.moveTo(vx, 0);
      ctx.lineTo(vx + 5, -len * 0.14);
      ctx.moveTo(vx, 0);
      ctx.lineTo(vx + 5, len * 0.14);
    }
    ctx.stroke();
    ctx.restore();
  };

  for (let i = 0; i < 5; i++) {
    const [ax, ay] = anchors[Math.floor(rng() * anchors.length)];
    if (Math.hypot(ax - 256, ay - 256) < 195) {
      drawRealisticLeaf(ax, ay, rng() * Math.PI * 2, 24 + rng() * 14);
    }
  }

  // 带深红褐花萼杯的真实尖水滴花苞（告别粉色小药丸）
  const drawRealisticBud = (bx: number, by: number, len: number, rot: number) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rot);
    // 细花梗
    ctx.strokeStyle = 'rgba(116, 68, 58, 0.8)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, 0);
    ctx.stroke();
    // 尖水滴形粉色花蕾
    const bg = ctx.createLinearGradient(0, 0, 0, -len);
    bg.addColorStop(0, '#c85078');
    bg.addColorStop(0.55, '#f29ab8');
    bg.addColorStop(1, '#ffe4ee');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-len * 0.45, -len * 0.28, -len * 0.35, -len * 0.78, 0, -len);
    ctx.bezierCurveTo(len * 0.35, -len * 0.78, len * 0.45, -len * 0.28, 0, 0);
    ctx.closePath();
    ctx.fill();
    // 暗红褐花萼杯紧抱花蕾底部
    ctx.fillStyle = '#783642';
    ctx.beginPath();
    ctx.moveTo(-len * 0.34, -len * 0.28);
    ctx.quadraticCurveTo(0, len * 0.12, len * 0.34, -len * 0.28);
    ctx.lineTo(0, -len * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // 带片间阴影与自然翻卷立体感的微缩樱花
  const drawSculptedBlossom = (
    cx: number,
    cy: number,
    radius: number,
    rot: number,
    squash: number,
    tint: string,
    isBack: boolean
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(1, squash);

    // 柔和花底环境遮蔽阴影（让花朵之间真正产生前后景立体层次）
    if (!isBack) {
      const sh = ctx.createRadialGradient(2, 3, 2, 2, 3, radius * 1.12);
      sh.addColorStop(0, 'rgba(130, 60, 88, 0.26)');
      sh.addColorStop(1, 'rgba(130, 60, 88, 0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.arc(2, 3, radius * 1.12, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let p = 0; p < 5; p++) {
      ctx.save();
      const jitterA = (rng() - 0.5) * 0.14;
      const jitterR = radius * (0.9 + rng() * 0.2);
      ctx.rotate((p / 5) * Math.PI * 2 + jitterA);

      const grad = ctx.createRadialGradient(0, -jitterR * 0.12, jitterR * 0.05, 0, -jitterR * 0.58, jitterR);
      if (isBack) {
        grad.addColorStop(0, '#d67c9c');
        grad.addColorStop(0.55, '#edb2c6');
        grad.addColorStop(1, '#fae2eb');
      } else {
        grad.addColorStop(0, '#eb749e');
        grad.addColorStop(0.36, tint);
        grad.addColorStop(0.88, '#fff7fa');
        grad.addColorStop(1, '#ffffff');
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-jitterR * 0.46, -jitterR * 0.24, -jitterR * 0.5, -jitterR * 0.86, -jitterR * 0.13, -jitterR * 0.98);
      ctx.lineTo(0, -jitterR * 0.81);
      ctx.lineTo(jitterR * 0.13, -jitterR * 0.98);
      ctx.bezierCurveTo(jitterR * 0.5, -jitterR * 0.86, jitterR * 0.46, -jitterR * 0.24, 0, 0);
      ctx.closePath();
      ctx.fill();

      // 细微花瓣边线明暗，体现柔和翻卷厚度
      ctx.strokeStyle = isBack ? 'rgba(180, 96, 126, 0.16)' : 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.restore();
    }

    // 立体花芯与多根弯曲花丝 + 金色小花药
    ctx.fillStyle = isBack ? '#ba5276' : '#c9406e';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.12, 0, Math.PI * 2);
    ctx.fill();

    if (!isBack) {
      for (let s = 0; s < 8; s++) {
        const sa = (s / 8) * Math.PI * 2 + rng() * 0.25;
        const sl = radius * (0.24 + rng() * 0.14);
        const sx = Math.cos(sa) * sl;
        const sy = Math.sin(sa) * sl;
        ctx.strokeStyle = 'rgba(255, 236, 200, 0.85)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(sx, sy);
        ctx.stroke();
        ctx.fillStyle = '#ffd978';
        ctx.beginPath();
        ctx.arc(sx, sy, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  const tints = ['#ffd8e6', '#ffe8f0', '#ffc7da', '#fff1f6', '#ffd1e1'];

  // 背层 34 朵柔暗立体花朵
  for (let i = 0; i < 34; i++) {
    const [tx, ty] = anchors[i % anchors.length];
    const ox = tx + (rng() - 0.5) * 92;
    const oy = ty + (rng() - 0.5) * 92;
    if (Math.hypot(ox - 256, oy - 256) > 224) continue;
    drawSculptedBlossom(ox, oy, 16 + rng() * 11, rng() * 6.28, 0.58 + rng() * 0.42, tints[i % tints.length], true);
  }

  // 14 颗尖水滴花苞点缀枝梢
  for (let i = 0; i < 14; i++) {
    const [tx, ty] = anchors[(i * 2) % anchors.length];
    const ox = tx + (rng() - 0.5) * 95;
    const oy = ty + (rng() - 0.5) * 95;
    if (Math.hypot(ox - 256, oy - 256) > 228) continue;
    drawRealisticBud(ox, oy, 14 + rng() * 7, rng() * 6.28);
  }

  // 前层 40 朵通透明亮主樱花
  for (let i = 0; i < 40; i++) {
    const [tx, ty] = anchors[(i * 3) % anchors.length];
    const ox = tx + (rng() - 0.5) * 86;
    const oy = ty + (rng() - 0.5) * 86;
    if (Math.hypot(ox - 256, oy - 256) > 220) continue;
    drawSculptedBlossom(ox, oy, 15 + rng() * 11, rng() * 6.28, 0.62 + rng() * 0.38, tints[(i + 2) % tints.length], false);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** 植物学庭院灌木叶簇透明贴图（彻底替代“绿色橡皮泥球”） */
function buildShrubLeafTex(): THREE.CanvasTexture {
  const size = 512;
  const rng = makeRng(612);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const drawLeaf = (x: number, y: number, ang: number, len: number, colA: string, colB: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, colA);
    g.addColorStop(1, colB);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.45, -len * 0.36, len, 0);
    ctx.quadraticCurveTo(len * 0.45, len * 0.36, 0, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(206, 234, 154, 0.38)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(3, 0);
    ctx.lineTo(len * 0.85, 0);
    ctx.stroke();
    ctx.restore();
  };

  // 内层深绿阴影叶片（营造灌木厚实层次）
  for (let i = 0; i < 42; i++) {
    const a = rng() * Math.PI * 2;
    const d = rng() * 135;
    drawLeaf(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, a + (rng() - 0.5) * 0.9, 44 + rng() * 24, '#2f592c', '#4a7c3d');
  }
  // 外层迎光嫩绿叶片
  for (let i = 0; i < 52; i++) {
    const a = rng() * Math.PI * 2;
    const d = 15 + rng() * 155;
    drawLeaf(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, a + (rng() - 0.5) * 0.8, 38 + rng() * 22, '#4d8240', '#89be5e');
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** 精致 5 瓣野雏菊透明贴图（替代纯色五边形小点） */
function buildDaisyTex(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.translate(64, 64);
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i / 6) * Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, -28, 12, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#f5c542';
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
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
        Math.sin(u * 3 + Math.cos(v * 2)) * 0.44 +
        Math.cos(v * 5 + Math.sin(u * 2)) * 0.32 +
        Math.sin((u + v) * 7) * 0.14;
    }
  }
  const tex = heightToNormal(hField, size, 0.95);
  tex.repeat.set(16, 2.5);
  return tex;
}

function buildUmbrellaTex(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#852222');
  grad.addColorStop(0.24, '#b33434');
  grad.addColorStop(0.76, '#bc3b3b');
  grad.addColorStop(1, '#7d1e1e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // 蛇目油纸伞白色同心环
  ctx.fillStyle = 'rgba(255, 246, 232, 0.94)';
  ctx.fillRect(0, size * 0.61, size, size * 0.088);
  ctx.fillStyle = 'rgba(255, 246, 232, 0.74)';
  ctx.fillRect(0, size * 0.735, size, size * 0.024);

  // 24 根柔和油纸伞骨压痕
  for (let i = 0; i < 24; i++) {
    const x = (i / 24) * size;
    ctx.fillStyle = 'rgba(54, 12, 12, 0.36)';
    ctx.fillRect(x, 0, 2.2, size);
    ctx.fillStyle = 'rgba(255, 224, 204, 0.16)';
    ctx.fillRect(x + 2.2, 0, 1.5, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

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
  const shrubLeafTex = buildShrubLeafTex();
  const daisyTex = buildDaisyTex();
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
    shrubLeafTex.dispose();
    daisyTex.dispose();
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
    shrubLeafTex,
    daisyTex,
    waterNormalTex,
    umbrellaTex,
    plaqueTex,
    dispose,
  };
}
