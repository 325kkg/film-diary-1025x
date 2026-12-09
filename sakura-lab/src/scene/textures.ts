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

function buildBlossomAlphaTex(): THREE.CanvasTexture {
  const size = 512;
  const rng = makeRng(912);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const drawFlower = (cx: number, cy: number, radius: number, rot: number, tint: string, alpha: number) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    for (let p = 0; p < 5; p++) {
      ctx.save();
      ctx.rotate((p / 5) * Math.PI * 2);

      const grad = ctx.createRadialGradient(0, -radius * 0.14, radius * 0.06, 0, -radius * 0.56, radius * 0.96);
      grad.addColorStop(0, '#ff8eb3');
      grad.addColorStop(0.45, tint);
      grad.addColorStop(1, '#fff9fb');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-radius * 0.46, -radius * 0.26, -radius * 0.5, -radius * 0.88, -radius * 0.12, -radius * 0.98);
      ctx.lineTo(0, -radius * 0.83);
      ctx.lineTo(radius * 0.12, -radius * 0.98);
      ctx.bezierCurveTo(radius * 0.5, -radius * 0.88, radius * 0.46, -radius * 0.26, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = '#e3638d';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffebb3';
    ctx.lineWidth = 1.4;
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * radius * 0.24, Math.sin(a) * radius * 0.24);
      ctx.stroke();
    }

    ctx.restore();
  };

  const softCore = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, 155);
  softCore.addColorStop(0, 'rgba(255, 204, 222, 0.9)');
  softCore.addColorStop(0.62, 'rgba(255, 222, 234, 0.48)');
  softCore.addColorStop(1, 'rgba(255, 228, 238, 0)');
  ctx.fillStyle = softCore;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 155, 0, Math.PI * 2);
  ctx.fill();

  const tints = ['#ffc7da', '#ffdce8', '#ffb8cf', '#ffedf3'];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + rng() * 0.35;
    const d = 112 + rng() * 70;
    drawFlower(size / 2 + Math.cos(a) * d, size / 2 + Math.sin(a) * d, 35 + rng() * 16, rng() * 6.28, tints[i % tints.length], 0.96);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rng() * 0.4;
    const d = 20 + rng() * 88;
    drawFlower(size / 2 + Math.cos(a) * d, size / 2 + Math.sin(a) * d, 46 + rng() * 17, rng() * 6.28, tints[(i + 1) % tints.length], 1.0);
  }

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
