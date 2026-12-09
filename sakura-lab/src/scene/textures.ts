import * as THREE from 'three';
import { makeRng } from './terrain';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface SceneTextureBundle {
  stonePBR: PbrTextureSet;
  woodPBR: PbrTextureSet;
  barkPBR: PbrTextureSet;
  woolPBR: PbrTextureSet;
  blossomAlphaTex: THREE.CanvasTexture;
  waterNormalTex: THREE.CanvasTexture;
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

  gMap.fillStyle = '#b9bec8';
  gMap.fillRect(0, 0, size, size);
  gRough.fillStyle = 'rgb(220,220,220)';
  gRough.fillRect(0, 0, size, size);

  // 花岗岩颗粒与凿痕
  for (let i = 0; i < 2400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 1 + rng() * 3.5;
    const shade = 155 + Math.floor(rng() * 55);
    gMap.fillStyle = `rgb(${shade},${shade + 2},${shade + 7})`;
    gMap.fillRect(x, y, r, r);

    const ix = Math.floor(x) % size;
    const iy = Math.floor(y) % size;
    hField[iy * size + ix] += (rng() - 0.45) * 0.9;
  }

  // 湿润青苔斑块（降低局部粗糙度，增加自然生机）
  for (let i = 0; i < 42; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rad = 8 + rng() * 22;
    const grad = gMap.createRadialGradient(cx, cy, 1, cx, cy, rad);
    grad.addColorStop(0, 'rgba(92, 146, 84, 0.72)');
    grad.addColorStop(0.65, 'rgba(116, 168, 98, 0.35)');
    grad.addColorStop(1, 'rgba(116, 168, 98, 0)');
    gMap.fillStyle = grad;
    gMap.beginPath();
    gMap.arc(cx, cy, rad, 0, Math.PI * 2);
    gMap.fill();

    gRough.fillStyle = 'rgba(135, 135, 135, 0.45)';
    gRough.beginPath();
    gRough.arc(cx, cy, rad * 0.8, 0, Math.PI * 2);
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

  gMap.fillStyle = '#c89262';
  gMap.fillRect(0, 0, size, size);
  gRough.fillStyle = 'rgb(195,195,195)';
  gRough.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const wave = Math.sin(y * 0.22) * 8;
    const tone = 180 + Math.floor(Math.sin(y * 0.38 + rng() * 0.6) * 24);
    gMap.fillStyle = `rgb(${tone}, ${Math.floor(tone * 0.72)}, ${Math.floor(tone * 0.46)})`;
    gMap.fillRect(0, y, size, 1);

    const rVal = 165 + Math.floor(Math.cos(y * 0.35) * 35);
    gRough.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    gRough.fillRect(0, y, size, 1);

    for (let x = 0; x < size; x++) {
      hField[y * size + x] = Math.sin((y + wave * 0.2) * 0.45) * 0.5 + (rng() - 0.5) * 0.25;
    }
  }

  // 木板拼接缝
  for (let row = 0; row < size; row += 64) {
    gMap.fillStyle = 'rgba(72, 42, 20, 0.55)';
    gMap.fillRect(0, row, size, 2);
    for (let x = 0; x < size; x++) {
      hField[row * size + x] = -1.6;
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  const normalMap = heightToNormal(hField, size, 2.2);
  return { map, normalMap, roughnessMap };
}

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

  gMap.fillStyle = '#5c3c30';
  gMap.fillRect(0, 0, size, size);
  gRough.fillStyle = 'rgb(235,235,235)';
  gRough.fillRect(0, 0, size, size);

  // 樱花树特有的横向皮孔条纹（Lenticels）+ 纵向树皮纹理
  for (let i = 0; i < 420; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 12 + rng() * 34;
    const h = 1.5 + rng() * 2.5;
    gMap.fillStyle = rng() > 0.35 ? 'rgba(42, 24, 18, 0.65)' : 'rgba(138, 96, 82, 0.45)';
    gMap.fillRect(x, y, w, h);

    const iy = Math.floor(y) % size;
    for (let dx = 0; dx < w; dx++) {
      const ix = (Math.floor(x) + dx) % size;
      hField[iy * size + ix] = -1.1;
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  const normalMap = heightToNormal(hField, size, 3.0);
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
  gRough.fillStyle = 'rgb(238,238,238)';
  gRough.fillRect(0, 0, size, size);

  for (let i = 0; i < 320; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rad = 3 + rng() * 5.5;
    gMap.strokeStyle = 'rgba(185, 165, 142, 0.28)';
    gMap.lineWidth = 1.3;
    gMap.beginPath();
    gMap.arc(cx, cy, rad, 0, Math.PI * 1.4);
    gMap.stroke();

    const ix = Math.floor(cx) % size;
    const iy = Math.floor(cy) % size;
    hField[iy * size + ix] += 0.9;
  }

  const map = new THREE.CanvasTexture(cMap);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  const normalMap = heightToNormal(hField, size, 2.0);
  return { map, normalMap, roughnessMap };
}

/** 手绘级 5 瓣樱花簇透明贴图（近看可见花瓣缺刻与花蕊，远看柔和通透） */
function buildBlossomAlphaTex(): THREE.CanvasTexture {
  const size = 512;
  const rng = makeRng(909);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const drawFlower = (cx: number, cy: number, radius: number, rot: number, tint: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    for (let p = 0; p < 5; p++) {
      ctx.save();
      ctx.rotate((p / 5) * Math.PI * 2);

      const grad = ctx.createRadialGradient(0, -radius * 0.15, radius * 0.08, 0, -radius * 0.55, radius * 0.95);
      grad.addColorStop(0, '#ff6f9c');
      grad.addColorStop(0.45, tint);
      grad.addColorStop(1, '#fff5f9');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-radius * 0.44, -radius * 0.28, -radius * 0.48, -radius * 0.88, -radius * 0.12, -radius * 0.98);
      // 樱花标志性花瓣顶端 V 形小缺口
      ctx.lineTo(0, -radius * 0.84);
      ctx.lineTo(radius * 0.12, -radius * 0.98);
      ctx.bezierCurveTo(radius * 0.48, -radius * 0.88, radius * 0.44, -radius * 0.28, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 花芯与细小花丝
    ctx.fillStyle = '#d94878';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.11, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffe28a';
    ctx.lineWidth = 1.6;
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * radius * 0.26, Math.sin(a) * radius * 0.26);
      ctx.stroke();
    }

    ctx.restore();
  };

  // 嫩绿小花萼与新芽点缀
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + rng() * 0.4;
    const d = 40 + rng() * 115;
    const lx = size / 2 + Math.cos(a) * d;
    const ly = size / 2 + Math.sin(a) * d;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(a);
    ctx.fillStyle = '#79c46e';
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tints = ['#ffb3cc', '#ffc7da', '#ff9ebb', '#ffd9e6'];
  // 外圈 14 朵 + 内圈 9 朵叠出丰满花团
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rng() * 0.3;
    const d = 95 + rng() * 68;
    drawFlower(size / 2 + Math.cos(a) * d, size / 2 + Math.sin(a) * d, 52 + rng() * 18, rng() * 6.28, tints[i % tints.length]);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng() * 0.4;
    const d = rng() * 75;
    drawFlower(size / 2 + Math.cos(a) * d, size / 2 + Math.sin(a) * d, 58 + rng() * 18, rng() * 6.28, tints[(i + 1) % tints.length]);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** 溪水动态波纹法线贴图 */
function buildWaterNormalTex(): THREE.CanvasTexture {
  const size = 256;
  const hField = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      hField[y * size + x] =
        Math.sin(u * 3 + Math.cos(v * 2)) * 0.5 +
        Math.cos(v * 4 + Math.sin(u * 2)) * 0.4 +
        Math.sin((u + v) * 6) * 0.2;
    }
  }
  return heightToNormal(hField, size, 1.35);
}

export function createSceneTextures(): SceneTextureBundle {
  const stonePBR = buildStonePBR();
  const woodPBR = buildWoodPBR();
  const barkPBR = buildBarkPBR();
  const woolPBR = buildWoolPBR();
  const blossomAlphaTex = buildBlossomAlphaTex();
  const waterNormalTex = buildWaterNormalTex();

  const dispose = () => {
    [stonePBR, woodPBR, barkPBR, woolPBR].forEach((set) => {
      set.map.dispose();
      set.normalMap.dispose();
      set.roughnessMap.dispose();
    });
    blossomAlphaTex.dispose();
    waterNormalTex.dispose();
  };

  return { stonePBR, woodPBR, barkPBR, woolPBR, blossomAlphaTex, waterNormalTex, dispose };
}
