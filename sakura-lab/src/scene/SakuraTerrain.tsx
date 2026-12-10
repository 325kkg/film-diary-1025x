import { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';
import type { QualityTier, TimeOfDay } from '../types';
import type { SceneTextureBundle } from './textures';
import { getGroundH, makeRng, streamZ } from './terrain';

interface SakuraTerrainProps {
  tod: TimeOfDay;
  quality: QualityTier;
  textures: SceneTextureBundle;
  onGroundClick: (pt: THREE.Vector3) => void;
}

function buildTerrainGeo(size: number, segs: number, yOff: number, dropInner: boolean) {
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cDeepBed = new THREE.Color('#3b6e7d');
  const cShallowBed = new THREE.Color('#7ca6a1');
  const cWetBank = new THREE.Color('#6f6757');
  const cGrassA = new THREE.Color('#7cb359');
  const cGrassB = new THREE.Color('#8ec468');
  const cMoss = new THREE.Color('#699e50');
  const cTmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let y = getGroundH(x, z) + yOff;
    if (dropInner && Math.abs(x) < 16.5 && Math.abs(z) < 16.5) y -= 0.16;
    pos.setY(i, y);

    const dz = Math.abs(z - streamZ(x));
    if (dz < 1.65) {
      const shallowT = Math.min(1, dz / 1.65);
      cTmp.copy(cDeepBed).lerp(cShallowBed, shallowT * shallowT);
    } else if (dz < 2.28) {
      const t = (dz - 1.65) / 0.63;
      cTmp.copy(cShallowBed).lerp(cWetBank, Math.min(1, t * 1.4)).lerp(cGrassA, Math.max(0, t - 0.52) / 0.48);
    } else {
      const n = 0.5 + 0.5 * Math.sin(x * 0.28 + z * 0.24) * Math.cos(x * 0.17 - z * 0.31);
      cTmp.copy(cGrassA).lerp(cGrassB, n);
      if (Math.sin(x * 0.45) * Math.cos(z * 0.42) > 0.35) {
        cTmp.lerp(cMoss, 0.32);
      }
    }
    cols[i * 3] = cTmp.r;
    cols[i * 3 + 1] = cTmp.g;
    cols[i * 3 + 2] = cTmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildReflectorRiverGeo() {
  const g = new THREE.PlaneGeometry(210, 4.9, 110, 12);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setY(i, y - streamZ(x));
  }
  g.computeVertexNormals();
  return g;
}

function buildBoulderGeo() {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.86 + 0.16 * Math.sin(x * 2.8 + y * 2.2) * Math.cos(z * 2.6);
    pos.setXYZ(i, x * n, y * n * 0.58, z * n);
  }
  g.computeVertexNormals();
  return g;
}

/** 真实手绘锦鲤鱼鳞与绯红/墨黑花纹贴图（红白 Kohaku / 大正三色 Sanke / 黄金 Yamabuki） */
function buildKoiTexture(variant: 'kohaku' | 'sanke' | 'gold'): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // 底色渐变（背部珠光亮泽，腹部柔和乳白）
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  if (variant === 'gold') {
    baseGrad.addColorStop(0, '#f5b832');
    baseGrad.addColorStop(0.5, '#ffd45c');
    baseGrad.addColorStop(1, '#fff3c4');
  } else {
    baseGrad.addColorStop(0, '#faf4ed');
    baseGrad.addColorStop(0.5, '#fffcf8');
    baseGrad.addColorStop(1, '#ede3d8');
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // 细腻鱼鳞微网纹
  ctx.strokeStyle = variant === 'gold' ? 'rgba(196, 128, 20, 0.22)' : 'rgba(180, 168, 158, 0.2)';
  ctx.lineWidth = 1;
  for (let row = 0; row < h; row += 10) {
    for (let col = 24; col < w - 34; col += 12) {
      const ox = (row / 10) % 2 === 0 ? 0 : 6;
      ctx.beginPath();
      ctx.arc(col + ox, row, 6, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
    }
  }

  // 有机水墨绯红斑块（贴合真实锦鲤脊背花纹，绝非鼓包球体！）
  if (variant === 'kohaku' || variant === 'sanke') {
    const drawOrganicPatch = (cx: number, cy: number, rx: number, ry: number, color: string) => {
      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    // 头顶“丹顶”/肩部大绯红斑 + 腰尾绯斑
    drawOrganicPatch(202, 64, 24, 26, '#d93d24');
    drawOrganicPatch(152, 62, 34, 32, '#e3482b');
    drawOrganicPatch(86, 66, 26, 22, '#d93d24');

    if (variant === 'sanke') {
      drawOrganicPatch(168, 48, 12, 10, '#221f24');
      drawOrganicPatch(120, 74, 14, 11, '#262329');
      drawOrganicPatch(74, 54, 10, 8, '#221f24');
    }
  }

  // 腮盖柔细弧线
  ctx.strokeStyle = 'rgba(130, 108, 96, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(198, 64, 22, Math.PI * 0.65, Math.PI * 1.35);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** 构造一体成型的高精流线锦鲤身体 + 飘逸分叉尾鳍（供 GPU 顶点着色器整体 S 型扭动游弋） */
function buildUnifiedKoiGeo() {
  const P: number[] = [];
  const N: number[] = [];
  const U: number[] = [];
  const I: number[] = [];
  let vc = 0;

  // 1. 高精流线纺锤鱼身（沿 X 轴：+0.26 鱼吻 -> -0.24 尾柄）
  const lenSegs = 22;
  const radSegs = 14;
  for (let i = 0; i <= lenSegs; i++) {
    const u = i / lenSegs; // 0 = 尾柄, 1 = 鱼吻
    const x = -0.24 + u * 0.5;
    // 自然流线锦鲤轮廓：头部圆润略收，肩背丰满，后半段优雅收细至尾柄
    const profile =
      u > 0.72
        ? Math.pow(Math.max(0.001, (1 - u) / 0.28), 0.52)
        : 0.16 + 0.84 * Math.pow(u / 0.72, 0.78);
    const halfW = 0.072 * profile;
    const halfH = 0.064 * profile;
    const archY = Math.sin(u * Math.PI) * 0.008;

    for (let j = 0; j < radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const py = archY + sa * halfH;
      const pz = ca * halfW;
      P.push(x, py, pz);
      const nx = (u - 0.5) * 0.25;
      const ny = sa;
      const nz = ca;
      const nl = Math.hypot(nx, ny, nz) || 1;
      N.push(nx / nl, ny / nl, nz / nl);
      // 俯视 UV 映射：u 沿鱼身，v 对应脊背中线到两侧
      U.push(u, 0.5 + ca * 0.45);
    }
  }
  for (let i = 0; i < lenSegs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = vc + i * radSegs + j;
      const b = vc + i * radSegs + ((j + 1) % radSegs);
      const c = a + radSegs;
      const d = b + radSegs;
      I.push(a, c, b, b, c, d);
    }
  }
  vc += (lenSegs + 1) * radSegs;

  // 2. 飘逸轻纱状分叉尾鳍（与尾柄无缝衔接，随 GPU 波浪同步摆动）
  const tailSegs = 6;
  for (let i = 0; i <= tailSegs; i++) {
    const t = i / tailSegs;
    const x = -0.23 - t * 0.16;
    const spread = 0.015 + t * 0.095;
    const notch = t > 0.45 ? (t - 0.45) * 0.06 : 0;
    // 上下分叉与中缝
    P.push(x, 0.012 * (1 - t), spread);
    P.push(x + notch, 0.004, 0);
    P.push(x, 0.012 * (1 - t), -spread);
    N.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    U.push(0.05, 0.85, 0.05, 0.5, 0.05, 0.15);
  }
  for (let i = 0; i < tailSegs; i++) {
    const r0 = vc + i * 3;
    const r1 = r0 + 3;
    I.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1);
    I.push(r0 + 1, r1 + 1, r0 + 2, r0 + 2, r1 + 1, r1 + 2);
  }
  vc += (tailSegs + 1) * 3;

  // 3. 左右飘逸胸鳍（自然向后展开）
  for (const side of [-1, 1]) {
    const base = vc;
    P.push(0.1, -0.012, side * 0.058);
    P.push(0.05, -0.022, side * 0.145);
    P.push(-0.03, -0.024, side * 0.125);
    P.push(-0.01, -0.014, side * 0.055);
    for (let k = 0; k < 4; k++) {
      N.push(0, 1, 0);
      U.push(0.1, 0.5);
    }
    I.push(base, base + 1, base + 2, base, base + 2, base + 3);
    vc += 4;
  }

  // 4. 脊背流线背鳍
  const dBase = vc;
  P.push(0.06, 0.062, 0);
  P.push(-0.02, 0.105, 0);
  P.push(-0.12, 0.088, 0);
  P.push(-0.11, 0.044, 0);
  for (let k = 0; k < 4; k++) {
    N.push(0, 0, 1);
    U.push(0.45, 0.5);
  }
  I.push(dBase, dBase + 1, dBase + 2, dBase, dBase + 2, dBase + 3);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.setIndex(I);
  return geo;
}

export function SakuraTerrain({ tod, quality, textures, onGroundClick }: SakuraTerrainProps) {
  const innerGeo = useMemo(() => buildTerrainGeo(38, 96, 0, false), []);
  const outerGeo = useMemo(() => buildTerrainGeo(240, 52, -0.02, true), []);
  const riverXYGeo = useMemo(() => buildReflectorRiverGeo(), []);
  const boulderGeo = useMemo(() => buildBoulderGeo(), []);
  const koiGeo = useMemo(() => buildUnifiedKoiGeo(), []);

  // 三种真实锦鲤贴图 + GPU S 型游动形变着色器材质
  const koiTimeUniform = useMemo(() => ({ uTime: { value: 0 } }), []);
  const koiMaterials = useMemo(() => {
    const variants: ('kohaku' | 'sanke' | 'gold')[] = ['kohaku', 'sanke', 'gold'];
    return variants.map((v, idx) => {
      const tex = buildKoiTexture(v);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.24,
        metalness: 0.04,
        side: THREE.DoubleSide,
      });
      mat.customProgramCacheKey = () => `koi-swim-v9-${idx}`;
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = koiTimeUniform;
        sh.vertexShader =
          `uniform float uTime;
` +
          sh.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
             // 连续行波 S 型游动形变：鱼头微稳，身体向尾鳍自然弯曲摆动！
             float _tailT = clamp((0.24 - position.x) / 0.63, 0.0, 1.0);
             float _phase = uTime * 6.4 + float(${idx}) * 2.1;
             float _wave = sin(_phase - _tailT * 4.4) * (0.012 + _tailT * _tailT * 0.088);
             transformed.z += _wave;`
          );
      };
      return { mat, tex };
    });
  }, [koiTimeUniform]);

  useEffect(() => {
    return () => {
      koiMaterials.forEach(({ mat, tex }) => {
        mat.dispose();
        tex.dispose();
      });
    };
  }, [koiMaterials]);

  const riverUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uNight: { value: 0 },
      uBankTint: { value: new THREE.Color('#ffb6d2') },
    }),
    []
  );

  const causticsUniforms = useMemo(() => ({ uTime: { value: 0 }, uNight: { value: 0 } }), []);

  // 自然河床湿润砾石
  const pebbleRef = useRef<THREE.InstancedMesh>(null);
  const pebbles = useMemo(() => {
    const rng = makeRng(559);
    const palette = ['#56666c', '#687470', '#786e62', '#4a5860', '#878378', '#5b6c5e'].map((c) => new THREE.Color(c));
    return Array.from({ length: 300 }, (_, i) => {
      const px = (rng() - 0.5) * 74;
      const pz = streamZ(px) + (rng() - 0.5) * 3.3;
      const sc = 0.08 + Math.pow(rng(), 1.4) * 0.24;
      return {
        pos: [px, getGroundH(px, pz) + sc * 0.14, pz] as [number, number, number],
        rot: [(rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25] as [number, number, number],
        scale: [sc * (1.1 + rng() * 0.45), sc * 0.42, sc * (0.85 + rng() * 0.35)] as [number, number, number],
        color: palette[i % palette.length],
      };
    });
  }, []);

  // 稳重半埋护岸溪石
  const boulderRef = useRef<THREE.InstancedMesh>(null);
  const boulders = useMemo(() => {
    const rng = makeRng(783);
    const list: { pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number] }[] = [];
    for (let c = 0; c < 30; c++) {
      const side = c % 2 === 0 ? 1 : -1;
      const cx = -21 + (c / 30) * 42 + (rng() - 0.5) * 0.9;
      if (Math.abs(cx) < 1.8 || Math.abs(cx + 18.5) < 2.2) continue;
      const cz = streamZ(cx) + side * (1.88 + rng() * 0.32);
      const mainS = 0.32 + rng() * 0.34;
      list.push({
        pos: [cx, getGroundH(cx, cz) - mainS * 0.22, cz],
        rot: [rng() * 0.2, rng() * Math.PI * 2, rng() * 0.2],
        scale: [mainS * 1.35, mainS * 0.62, mainS * 1.1],
      });
      const ox = cx + (rng() > 0.5 ? 1 : -1) * (mainS * 1.25 + 0.18);
      const oz = streamZ(ox) + side * (1.82 + rng() * 0.35);
      const subS = mainS * (0.48 + rng() * 0.24);
      list.push({
        pos: [ox, getGroundH(ox, oz) - subS * 0.22, oz],
        rot: [rng() * 0.25, rng() * Math.PI * 2, rng() * 0.25],
        scale: [subS * 1.25, subS * 0.58, subS],
      });
    }
    return list;
  }, []);

  const reedRef = useRef<THREE.InstancedMesh>(null);
  const reeds = useMemo(() => {
    const rng = makeRng(888);
    const list: { pos: [number, number, number]; rot: [number, number, number]; scale: [number, number, number] }[] = [];
    for (let i = 0; i < 150; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const rx = -16 + rng() * 32;
      if (Math.abs(rx) < 1.85) continue;
      const rz = streamZ(rx) + side * (1.92 + rng() * 0.36);
      const ry = getGroundH(rx, rz);
      const h = 0.4 + rng() * 0.42;
      list.push({
        pos: [rx, ry + h * 0.4, rz],
        rot: [(rng() - 0.5) * 0.26, rng() * 6.28, (rng() - 0.5) * 0.26],
        scale: [0.024, h, 0.024],
      });
    }
    return list;
  }, []);

  // 10 条自然悠游的真 3D S 摆锦鲤（附带河底柔和鱼影，一眼看出清澈水深！）
  const koiGroupRef = useRef<THREE.Group>(null);
  const koiMeta = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => ({
        x: -12 + i * 2.65,
        dir: i % 2 ? 1 : -1,
        lane: (i % 3 - 1) * 0.65,
        speed: 0.42 + (i % 4) * 0.1,
        phase: i * 1.45,
        matIdx: i % 3,
        scale: 0.95 + (i % 3) * 0.14,
      })),
    []
  );

  const initializedInstances = useRef(false);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    riverUniforms.uTime.value = t;
    causticsUniforms.uTime.value = t;
    koiTimeUniform.value = t;

    const nightTarget = tod === 'night' ? 1 : tod === 'dusk' ? 0.3 : 0;
    riverUniforms.uNight.value += (nightTarget - riverUniforms.uNight.value) * Math.min(1, dt * 3.5);
    causticsUniforms.uNight.value = riverUniforms.uNight.value;

    textures.waterNormalTex.offset.x = (t * 0.036) % 1;
    textures.waterNormalTex.offset.y = Math.sin(t * 0.28) * 0.03;

    if (!initializedInstances.current && pebbleRef.current && boulderRef.current && reedRef.current) {
      initializedInstances.current = true;
      pebbles.forEach((p, i) => {
        dummy.position.set(...p.pos);
        dummy.rotation.set(...p.rot);
        dummy.scale.set(...p.scale);
        dummy.updateMatrix();
        pebbleRef.current!.setMatrixAt(i, dummy.matrix);
        pebbleRef.current!.setColorAt(i, p.color);
      });
      pebbleRef.current.instanceMatrix.needsUpdate = true;
      if (pebbleRef.current.instanceColor) pebbleRef.current.instanceColor.needsUpdate = true;

      boulders.forEach((b, i) => {
        dummy.position.set(...b.pos);
        dummy.rotation.set(...b.rot);
        dummy.scale.set(...b.scale);
        dummy.updateMatrix();
        boulderRef.current!.setMatrixAt(i, dummy.matrix);
      });
      boulderRef.current.instanceMatrix.needsUpdate = true;

      reeds.forEach((r, i) => {
        dummy.position.set(...r.pos);
        dummy.rotation.set(...r.rot);
        dummy.scale.set(...r.scale);
        dummy.updateMatrix();
        reedRef.current!.setMatrixAt(i, dummy.matrix);
      });
      reedRef.current.instanceMatrix.needsUpdate = true;
    }

    if (koiGroupRef.current) {
      koiGroupRef.current.children.forEach((koi, i) => {
        const k = koiMeta[i];
        k.x += k.dir * k.speed * dt;
        if (k.x > 13.5) k.dir = -1;
        else if (k.x < -13.5) k.dir = 1;
        const z = streamZ(k.x) + k.lane + Math.sin(t * 1.1 + k.phase) * 0.16;
        const dzdx = Math.cos(k.x * 0.14) * 1.5 * 0.14;
        koi.position.set(k.x, -0.2, z);
        koi.rotation.y = Math.atan2(-dzdx * k.dir, k.dir);
      });
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    onGroundClick(e.point.clone());
  };

  const waterBaseColor = tod === 'night' ? '#1c305e' : tod === 'dusk' ? '#6c92b8' : '#65c4d9';

  return (
    <group>
      <mesh geometry={innerGeo} receiveShadow onClick={handleClick}>
        <meshStandardMaterial
          vertexColors
          map={textures.groundPBR.map}
          normalMap={textures.groundPBR.normalMap}
          normalScale={new THREE.Vector2(0.85, 0.85)}
          roughnessMap={textures.groundPBR.roughnessMap}
          roughness={0.95}
          metalness={0}
        />
      </mesh>
      <mesh geometry={outerGeo} receiveShadow onClick={handleClick}>
        <meshStandardMaterial vertexColors roughness={0.96} metalness={0} />
      </mesh>

      {/* 自然河床湿润砾石 */}
      <instancedMesh ref={pebbleRef} args={[undefined, undefined, pebbles.length]} receiveShadow>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={0.78} metalness={0.04} />
      </instancedMesh>

      {/* 稳重半埋青苔护岸石 */}
      <instancedMesh ref={boulderRef} args={[boulderGeo, undefined, boulders.length]} castShadow receiveShadow>
        <meshStandardMaterial
          map={textures.stonePBR.map}
          normalMap={textures.stonePBR.normalMap}
          normalScale={new THREE.Vector2(1.2, 1.2)}
          roughnessMap={textures.stonePBR.roughnessMap}
          roughness={0.88}
        />
      </instancedMesh>

      {/* 水岸细叶水草 */}
      <instancedMesh ref={reedRef} args={[undefined, undefined, reeds.length]} castShadow>
        <cylinderGeometry args={[0.25, 1, 1, 5]} />
        <meshStandardMaterial color="#68a152" roughness={0.85} />
      </instancedMesh>

      {/* 真实手绘鳞纹 + GPU S 型流线游动锦鲤（附河底柔和投影） */}
      <group ref={koiGroupRef}>
        {koiMeta.map((k, idx) => (
          <group key={idx} scale={k.scale}>
            <mesh geometry={koiGeo} material={koiMaterials[k.matIdx].mat} />
            {/* 灵动鱼眼 */}
            {[-1, 1].map((s) => (
              <mesh key={s} position={[0.2, 0.015, s * 0.036]}>
                <sphereGeometry args={[0.009, 6, 6]} />
                <meshBasicMaterial color="#181210" />
              </mesh>
            ))}
            {/* 河床柔和鱼影（极大增强清澈溪水立体纵深感） */}
            <mesh position={[-0.03, -0.22, 0.04]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.32, 0.085, 1]}>
              <circleGeometry args={[1, 14]} />
              <meshBasicMaterial color="#152b33" transparent opacity={0.28} depthWrite={false} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 1024px 高清镜面倒影溪水 + 有机流动水波焦散（彻底删除假波点反光网格！） */}
      {quality === 'cinema' ? (
        <>
          <mesh geometry={riverXYGeo} position={[0, -0.075, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
            <MeshReflectorMaterial
              blur={[140, 50]}
              resolution={1024}
              mixBlur={0.78}
              mixStrength={2.25}
              roughness={0.12}
              depthScale={0.25}
              minDepthThreshold={0.4}
              maxDepthThreshold={1.25}
              color={waterBaseColor}
              metalness={0.12}
              mirror={0.84}
              normalMap={textures.waterNormalTex}
              normalScale={new THREE.Vector2(0.08, 0.08)}
              transparent
              opacity={0.64}
            />
          </mesh>
          {/* 自然丝滑的水流纹路 + 水底阳光焦散网 + 柔边岸线过渡（零规则白点！） */}
          <mesh geometry={riverXYGeo} position={[0, -0.062, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
            <shaderMaterial
              transparent
              depthWrite={false}
              uniforms={causticsUniforms}
              vertexShader={`
                varying vec2 vUv;
                varying vec3 vW;
                void main() {
                  vUv = uv;
                  vec4 wp = modelMatrix * vec4(position, 1.0);
                  vW = wp.xyz;
                  gl_Position = projectionMatrix * viewMatrix * wp;
                }
              `}
              fragmentShader={`
                uniform float uTime, uNight;
                varying vec2 vUv;
                varying vec3 vW;

                float hash21(vec2 p) {
                  p = fract(p * vec2(123.34, 456.21));
                  p += dot(p, p + 45.32);
                  return fract(p.x * p.y);
                }

                float vnoise(vec2 p) {
                  vec2 i = floor(p);
                  vec2 f = fract(p);
                  f = f * f * (3.0 - 2.0 * f);
                  float a = hash21(i);
                  float b = hash21(i + vec2(1.0, 0.0));
                  float c = hash21(i + vec2(0.0, 1.0));
                  float d = hash21(i + vec2(1.0, 1.0));
                  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
                }

                // 有机域扭曲流动波纹（彻底告别规则白点！）
                float causticWeb(vec2 uv, float t) {
                  vec2 p = uv * vec2(0.75, 1.45);
                  vec2 warp = vec2(
                    vnoise(p * 1.6 + vec2(-t * 0.45, t * 0.18)),
                    vnoise(p * 1.6 + vec2(t * 0.25, -t * 0.35) + 5.2)
                  );
                  float n1 = vnoise((p + warp * 0.85) * 2.2 - vec2(t * 0.65, 0.0));
                  float n2 = vnoise((p - warp * 0.65) * 3.1 - vec2(t * 0.9, t * 0.2));
                  float ridge = 1.0 - abs(n1 - n2) * 2.4;
                  return pow(clamp(ridge, 0.0, 1.0), 4.2);
                }

                void main() {
                  float edge = abs(vUv.y * 2.0 - 1.0);
                  // 柔和羽化水岸边缘，彻底消除生硬的几何河道切边
                  float edgeFeather = smoothstep(0.99, 0.72, edge);
                  float web = causticWeb(vW.xz, uTime);
                  float flowStreak = vnoise(vec2(vW.x * 0.6 - uTime * 0.85, vW.z * 3.2)) * 0.5
                                   + vnoise(vec2(vW.x * 1.3 - uTime * 1.25, vW.z * 5.8)) * 0.5;
                  float softShoreFoam = smoothstep(0.76, 0.94, edge + (flowStreak - 0.5) * 0.16) * edgeFeather;

                  vec3 causticCol = mix(vec3(0.86, 0.98, 1.0), vec3(0.55, 0.72, 0.95), uNight);
                  vec3 foamCol = mix(vec3(0.96, 0.99, 1.0), vec3(0.68, 0.78, 0.96), uNight);

                  float causticAlpha = web * 0.24 * edgeFeather * (1.0 - uNight * 0.6);
                  float streakAlpha = smoothstep(0.68, 0.92, flowStreak) * 0.1 * edgeFeather * (1.0 - uNight * 0.5);
                  float foamAlpha = softShoreFoam * 0.28;

                  float alpha = clamp(causticAlpha + streakAlpha + foamAlpha, 0.0, 0.55);
                  if (alpha < 0.008) discard;
                  vec3 col = mix(causticCol, foamCol, clamp(foamAlpha / max(alpha, 0.001), 0.0, 1.0));
                  gl_FragColor = vec4(col, alpha);
                }
              `}
            />
          </mesh>
        </>
      ) : (
        <mesh geometry={riverXYGeo} position={[0, -0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
          <shaderMaterial
            transparent
            depthWrite={false}
            uniforms={riverUniforms}
            vertexShader={`
              uniform float uTime;
              varying vec3 vW;
              varying vec2 vUv;
              void main() {
                vUv = uv;
                vec4 wp = modelMatrix * vec4(position, 1.0);
                wp.y += sin(wp.x * 1.1 - uTime * 2.4 + wp.z * 0.9) * 0.018;
                vW = wp.xyz;
                gl_Position = projectionMatrix * viewMatrix * wp;
              }
            `}
            fragmentShader={`
              uniform float uTime, uNight;
              uniform vec3 uBankTint;
              varying vec3 vW;
              varying vec2 vUv;
              void main() {
                vec2 p = vW.xz;
                float edge = abs(vUv.y * 2.0 - 1.0);
                float flow = sin(p.x * 2.2 - uTime * 2.6 + sin(p.y * 2.4) * 1.2) * 0.5 + 0.5;
                vec3 base = mix(vec3(0.24, 0.68, 0.84), vec3(0.50, 0.86, 0.96), flow);
                float bankMask = smoothstep(0.22, 0.92, edge) * (0.58 + 0.42 * sin(p.x * 0.55 + uTime * 0.5));
                base = mix(base, uBankTint, bankMask * 0.44 * (1.0 - uNight * 0.5));
                base = mix(base, base * vec3(0.28, 0.34, 0.62), uNight);
                float foam = smoothstep(0.76, 0.95, edge) * (0.5 + 0.5 * sin(p.x * 2.8 - uTime * 2.2));
                vec3 col = mix(base, vec3(0.96, 0.99, 1.0), foam * 0.45);
                float alpha = mix(0.42, 0.66, 1.0 - edge * 0.4) * smoothstep(0.99, 0.78, edge);
                gl_FragColor = vec4(col, alpha);
              }
            `}
          />
        </mesh>
      )}
    </group>
  );
}
