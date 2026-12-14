import { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { QualityTier, TimeOfDay } from '../types';
import type { SceneTextureBundle } from './textures';
import { makeRng } from './terrain';

export function getRoomGroundH(_x: number, _z: number): number {
  return 0;
}

export function getRoomWalkH(_x: number, _z: number): number {
  return 0.04;
}

export function isRoomWalkable(x: number, z: number): boolean {
  // 避开沙发与壁炉，允许康康在暖木地板与编织地毯上自由走动
  if (x < -2.6 || x > 2.8 || z < -1.8 || z > 2.6) return false;
  if (x > -1.35 && x < 1.35 && z > -2.5 && z < -1.25) return false; // 沙发区
  if (x > -0.9 && x < 0.9 && z > -0.85 && z < 0.15) return false; // 茶几区
  return true;
}

/** 512px 暖蜂蜜橡木拼花地板纹理 */
function buildOakFloorTex(): THREE.CanvasTexture {
  const size = 512;
  const rng = makeRng(7711);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#c49363';
  ctx.fillRect(0, 0, size, size);

  const planks = 8;
  const ph = size / planks;
  for (let p = 0; p < planks; p++) {
    const shade = 182 + Math.floor((rng() - 0.5) * 26);
    ctx.fillStyle = `rgb(${shade + 16}, ${Math.floor(shade * 0.78)}, ${Math.floor(shade * 0.52)})`;
    ctx.fillRect(0, p * ph + 1, size, ph - 2);
    // 木纹细丝
    for (let k = 0; k < 28; k++) {
      ctx.fillStyle = k % 2 === 0 ? 'rgba(92, 54, 24, 0.1)' : 'rgba(255, 232, 198, 0.08)';
      ctx.fillRect(0, p * ph + rng() * ph, size, 1.5);
    }
    ctx.fillStyle = 'rgba(72, 42, 18, 0.52)';
    ctx.fillRect(0, p * ph, size, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** 512px 同心编织毛线地毯纹理 */
function buildBraidedRugTex(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f5ead6';
  ctx.fillRect(0, 0, size, size);

  const rings = ['#f7efe0', '#e8c4b4', '#d49a89', '#f2e4cc', '#9bb5a2', '#e8d2b0', '#f7efe0', '#c97b6d'];
  for (let r = 248; r > 12; r -= 16) {
    ctx.strokeStyle = rings[Math.floor(r / 16) % rings.length];
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(110, 82, 62, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(256, 256, r + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** 真 3D 精雕室内盆栽叶片几何体（16 片 V 形折痕宽叶，片片分明！） */
function build3DPottedPlantGeo() {
  const rng = makeRng(8210);
  const P: number[] = [];
  const N: number[] = [];
  const C: number[] = [];
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const fn = new THREE.Vector3();

  const cBase = new THREE.Color('#2d5c2e');
  const cMid = new THREE.Color('#4d8f44');
  const cTip = new THREE.Color('#8bc95f');

  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, ca: THREE.Color, cb: THREE.Color, cc: THREE.Color) => {
    e1.subVectors(b, a);
    e2.subVectors(c, a);
    fn.crossVectors(e1, e2).normalize();
    P.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    N.push(fn.x, fn.y, fn.z, fn.x, fn.y, fn.z, fn.x, fn.y, fn.z);
    C.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  };

  for (let i = 0; i < 16; i++) {
    const tier = i < 7 ? 0 : 1;
    const ang = (i / (tier === 0 ? 7 : 9)) * Math.PI * 2 + tier * 0.4;
    const out = new THREE.Vector3(Math.cos(ang), tier === 0 ? 0.55 : 0.95, Math.sin(ang)).normalize();
    const side = new THREE.Vector3(-Math.sin(ang), 0, Math.cos(ang));
    const up = new THREE.Vector3().crossVectors(side, out).normalize();

    const len = (tier === 0 ? 0.42 : 0.34) + rng() * 0.08;
    const w = len * 0.32;
    const fold = len * 0.08;
    const base = new THREE.Vector3(0, 0.04, 0);
    const midC = base.clone().addScaledVector(out, len * 0.52).addScaledVector(up, -fold * 0.3);
    const midL = base.clone().addScaledVector(out, len * 0.48).addScaledVector(side, w).addScaledVector(up, fold);
    const midR = base.clone().addScaledVector(out, len * 0.48).addScaledVector(side, -w).addScaledVector(up, fold);
    const tip = base.clone().addScaledVector(out, len).addScaledVector(up, -fold * 0.8);

    pushTri(base, midL, midC, cBase, cMid, cMid);
    pushTri(base, midC, midR, cBase, cMid, cMid);
    pushTri(midL, tip, midC, cMid, cTip, cMid);
    pushTri(midC, tip, midR, cMid, cTip, cMid);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}

interface RoomSceneProps {
  tod: TimeOfDay;
  quality: QualityTier;
  textures: SceneTextureBundle;
  onGroundClick: (pt: THREE.Vector3) => void;
  onInteract: (pos: [number, number, number], msg: string, colors?: number[]) => void;
}

export function RoomScene({ tod, textures, onGroundClick, onInteract }: RoomSceneProps) {
  const oakTex = useMemo(() => buildOakFloorTex(), []);
  const rugTex = useMemo(() => buildBraidedRugTex(), []);
  const plantGeo = useMemo(() => build3DPottedPlantGeo(), []);

  useEffect(() => {
    return () => {
      oakTex.dispose();
      rugTex.dispose();
      plantGeo.dispose();
    };
  }, [oakTex, rugTex, plantGeo]);

  const fireLightRef = useRef<THREE.PointLight>(null);
  const flamesRef = useRef<THREE.Group>(null);
  const curtainLRef = useRef<THREE.Mesh>(null);
  const curtainRRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (fireLightRef.current) {
      fireLightRef.current.intensity = 3.2 + Math.sin(t * 9.5) * 0.45 + Math.cos(t * 14.2) * 0.25;
    }
    if (flamesRef.current) {
      flamesRef.current.children.forEach((f, i) => {
        const s = 0.85 + Math.sin(t * 10 + i * 2.1) * 0.22;
        f.scale.set(1, s, 1);
      });
    }
    if (curtainLRef.current && curtainRRef.current) {
      const sway = Math.sin(t * 1.4) * 0.04;
      curtainLRef.current.rotation.z = sway;
      curtainRRef.current.rotation.z = -sway;
    }
  });

  const handleFloorClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    onGroundClick(e.point.clone());
  };

  const bookColors = ['#d96b6b', '#6b9bd9', '#8bc47a', '#f2c86b', '#b88be0', '#e89b6b', '#5ea8a7', '#f0a8be'];
  const lampGlow = tod === 'night' ? 2.6 : tod === 'dusk' ? 1.8 : 0.9;
  const windowSky = tod === 'night' ? '#1c2454' : tod === 'dusk' ? '#ff9ea8' : '#9ad4ff';

  return (
    <group>
      {/* 温馨乡间小屋微缩木质底座 + 暖蜂蜜橡木地板 */}
      <mesh position={[0, -0.18, 0]} receiveShadow>
        <boxGeometry args={[8.2, 0.36, 7.4]} />
        <meshStandardMaterial color="#593c28" roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={handleFloorClick}>
        <planeGeometry args={[7.8, 7.0]} />
        <meshStandardMaterial map={oakTex} normalMap={textures.woodPBR.normalMap} normalScale={new THREE.Vector2(0.45, 0.45)} roughness={0.72} />
      </mesh>

      {/* 后墙与左墙（前右敞开式微缩模型视角，旋转镜头永不遮挡） */}
      <group>
        {/* 后墙奶油灰泥 + 木护墙板 */}
        <mesh position={[0, 2.05, -3.5]} receiveShadow>
          <boxGeometry args={[7.8, 4.1, 0.22]} />
          <meshStandardMaterial color="#f6efe2" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.58, -3.37]} receiveShadow>
          <boxGeometry args={[7.76, 1.15, 0.08]} />
          <meshStandardMaterial map={textures.woodPBR.map} roughness={0.82} color="#b58356" />
        </mesh>
        {/* 左墙奶油灰泥 + 木护墙板 */}
        <mesh position={[-3.9, 2.05, 0]} receiveShadow>
          <boxGeometry args={[0.22, 4.1, 7.0]} />
          <meshStandardMaterial color="#f2e9d8" roughness={0.92} />
        </mesh>
        <mesh position={[-3.77, 0.58, 0]} receiveShadow>
          <boxGeometry args={[0.08, 1.15, 6.96]} />
          <meshStandardMaterial map={textures.woodPBR.map} roughness={0.82} color="#b58356" />
        </mesh>
        {/* 顶部原木天花横梁 */}
        {[-2.2, 0, 2.2].map((bz, i) => (
          <mesh key={i} position={[0, 4.02, bz]} castShadow>
            <boxGeometry args={[7.8, 0.18, 0.22]} />
            <meshStandardMaterial color="#6e472b" roughness={0.85} />
          </mesh>
        ))}
      </group>

      {/* 后墙大观景木格窗 + 轻柔纱帘 */}
      <group position={[0.1, 2.25, -3.38]}>
        <mesh>
          <planeGeometry args={[2.5, 1.75]} />
          <meshBasicMaterial color={windowSky} />
        </mesh>
        {/* 木窗框与十字窗格 */}
        {[
          [0, 0.9, 2.68, 0.12],
          [0, -0.9, 2.74, 0.14],
          [-1.28, 0, 0.12, 1.85],
          [1.28, 0, 0.12, 1.85],
          [0, 0, 0.08, 1.78],
          [0, 0.05, 2.52, 0.08],
        ].map(([wx, wy, ww, wh], i) => (
          <mesh key={i} position={[wx, wy, 0.06]} castShadow>
            <boxGeometry args={[ww, wh, 0.1]} />
            <meshStandardMaterial color="#875a38" roughness={0.78} />
          </mesh>
        ))}
        {/* 微风轻拂的奶油纱帘 */}
        <mesh ref={curtainLRef} position={[-1.08, 0.02, 0.15]}>
          <boxGeometry args={[0.58, 1.95, 0.04]} />
          <meshPhysicalMaterial color="#fffaf2" roughness={0.9} sheen={0.7} sheenColor="#ffffff" transparent opacity={0.88} />
        </mesh>
        <mesh ref={curtainRRef} position={[1.08, 0.02, 0.15]}>
          <boxGeometry args={[0.58, 1.95, 0.04]} />
          <meshPhysicalMaterial color="#fffaf2" roughness={0.9} sheen={0.7} sheenColor="#ffffff" transparent opacity={0.88} />
        </mesh>
      </group>

      {/* 左墙暖意融融的石砌壁炉 + 动态摇曳 3D 炉火 */}
      <group
        position={[-3.32, 0, -0.8]}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          onInteract([-3.0, 1.1, -0.8], '壁炉里的木柴噼啪作响，暖呼呼的 🔥', [0xffb74d, 0xff7043, 0xffe082]);
        }}
      >
        {/* 炉身石砌与烟囱 */}
        <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.92, 1.7, 1.95]} />
          <meshStandardMaterial map={textures.stonePBR.map} normalMap={textures.stonePBR.normalMap} roughness={0.88} color="#c9baa6" />
        </mesh>
        <mesh position={[-0.1, 2.85, 0]} castShadow>
          <boxGeometry args={[0.72, 2.4, 1.35]} />
          <meshStandardMaterial map={textures.stonePBR.map} roughness={0.9} color="#c4b5a0" />
        </mesh>
        {/* 原木壁炉台面 */}
        <mesh position={[0.06, 1.74, 0]} castShadow>
          <boxGeometry args={[1.08, 0.14, 2.15]} />
          <meshStandardMaterial color="#6e462a" roughness={0.78} />
        </mesh>
        {/* 炉膛黑洞 + 柴火 + 跳动火苗 */}
        <mesh position={[0.28, 0.56, 0]}>
          <boxGeometry args={[0.42, 0.92, 1.15]} />
          <meshStandardMaterial color="#241c1a" roughness={0.95} />
        </mesh>
        {[-0.16, 0.14].map((lz, i) => (
          <mesh key={i} position={[0.35, 0.24, lz]} rotation={[0.25 * (i === 0 ? 1 : -1), 0.2, Math.PI / 2]}>
            <cylinderGeometry args={[0.075, 0.08, 0.72, 8]} />
            <meshStandardMaterial color="#4a2e1d" roughness={0.92} />
          </mesh>
        ))}
        <group ref={flamesRef} position={[0.36, 0.36, 0]}>
          <mesh position={[0, 0.14, 0]}>
            <coneGeometry args={[0.16, 0.42, 8]} />
            <meshBasicMaterial color="#ff8533" toneMapped={false} />
          </mesh>
          <mesh position={[0.04, 0.12, 0.12]}>
            <coneGeometry args={[0.11, 0.32, 8]} />
            <meshBasicMaterial color="#ffd24d" toneMapped={false} />
          </mesh>
          <mesh position={[0.02, 0.11, -0.13]}>
            <coneGeometry args={[0.1, 0.28, 8]} />
            <meshBasicMaterial color="#ffaa33" toneMapped={false} />
          </mesh>
        </group>
        <pointLight ref={fireLightRef} position={[0.68, 0.72, 0]} color="#ffaa55" intensity={3.2} distance={10} decay={1.6} />

        {/* 壁炉台面装饰：小相框与樱花陶瓶 */}
        <mesh position={[0.12, 2.02, -0.55]} rotation={[0, 0.3, 0]} castShadow>
          <boxGeometry args={[0.06, 0.42, 0.34]} />
          <meshStandardMaterial color="#7d4f32" roughness={0.7} />
        </mesh>
        <mesh position={[0.14, 1.98, 0.52]} castShadow>
          <cylinderGeometry args={[0.09, 0.13, 0.34, 14]} />
          <meshStandardMaterial color="#f2e6d8" roughness={0.35} />
        </mesh>
      </group>

      {/* 地面同心编织毛线椭圆地毯 */}
      <mesh position={[0.15, 0.022, 0.35]} rotation={[-Math.PI / 2, 0, 0]} scale={[2.35, 1.85, 1]} receiveShadow onClick={handleFloorClick}>
        <circleGeometry args={[1, 36]} />
        <meshStandardMaterial map={rugTex} roughness={0.94} />
      </mesh>

      {/* 柔软布艺沙发（MeshPhysicalMaterial sheen 绒布感 + 三只抱枕） */}
      <group
        position={[0.1, 0, -2.0]}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          onInteract([0.1, 1.1, -2.0], '窝在软绵绵的奶油布艺沙发里太舒服啦 🛋️', [0xffc2d6, 0xffe6a3, 0xa8d8ff]);
        }}
      >
        <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.45, 0.36, 1.05]} />
          <meshPhysicalMaterial color="#e8dfd1" roughness={0.92} sheen={0.85} sheenColor="#ffffff" />
        </mesh>
        <mesh position={[0, 0.85, -0.4]} castShadow receiveShadow>
          <boxGeometry args={[2.45, 0.72, 0.28]} />
          <meshPhysicalMaterial color="#e3d8c8" roughness={0.92} sheen={0.85} sheenColor="#ffffff" />
        </mesh>
        {[-1.12, 1.12].map((ax, i) => (
          <mesh key={i} position={[ax, 0.62, 0.02]} castShadow receiveShadow>
            <boxGeometry args={[0.24, 0.56, 1.02]} />
            <meshPhysicalMaterial color="#e0d5c3" roughness={0.92} sheen={0.85} sheenColor="#ffffff" />
          </mesh>
        ))}
        {/* 三只彩色抱枕 */}
        {[
          [-0.68, 0.68, -0.14, 0.2, '#f2a2b3'],
          [0.02, 0.66, -0.16, -0.08, '#9ec4b0'],
          [0.72, 0.68, -0.14, -0.22, '#f2cf7e'],
        ].map(([px, py, pz, rz, col], k) => (
          <mesh key={k} position={[px as number, py as number, pz as number]} rotation={[0.18, 0, rz as number]} scale={[0.32, 0.28, 0.14]} castShadow>
            <sphereGeometry args={[1, 16, 12]} />
            <meshPhysicalMaterial color={col as string} roughness={0.9} sheen={0.8} sheenColor="#ffffff" />
          </mesh>
        ))}
      </group>

      {/* 原木茶几 + 抹茶茶具 + 团子蛋糕 + 摊开的胶片日记本 */}
      <group
        position={[0.1, 0, -0.35]}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          onInteract([0.1, 0.9, -0.35], '翻开桌上的胶片日记，重温每一段旅行回忆 📷🍰', [0xffb7cf, 0xffe08a]);
        }}
      >
        <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.55, 0.08, 0.85]} />
          <meshStandardMaterial map={oakTex} roughness={0.72} />
        </mesh>
        {[
          [-0.64, -0.32],
          [0.64, -0.32],
          [-0.64, 0.32],
          [0.64, 0.32],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 0.22, lz]} castShadow>
            <cylinderGeometry args={[0.04, 0.03, 0.44, 10]} />
            <meshStandardMaterial color="#7d5333" roughness={0.8} />
          </mesh>
        ))}
        {/* 抹茶茶壶与双杯 */}
        <mesh position={[-0.38, 0.56, -0.05]} castShadow>
          <sphereGeometry args={[0.1, 14, 12]} />
          <meshStandardMaterial color="#4a443f" roughness={0.35} />
        </mesh>
        {[-0.18, -0.22].map((cx, k) => (
          <mesh key={k} position={[cx, 0.52, k === 0 ? 0.12 : -0.18]} castShadow>
            <cylinderGeometry args={[0.05, 0.04, 0.08, 12]} />
            <meshStandardMaterial color="#f5ede2" roughness={0.3} />
          </mesh>
        ))}
        {/* 草莓奶油小蛋糕 */}
        <mesh position={[0.15, 0.53, 0.06]} castShadow>
          <cylinderGeometry args={[0.11, 0.11, 0.09, 16]} />
          <meshStandardMaterial color="#fff6eb" roughness={0.6} />
        </mesh>
        <mesh position={[0.15, 0.6, 0.06]}>
          <sphereGeometry args={[0.032, 10, 8]} />
          <meshStandardMaterial color="#e84a5f" roughness={0.4} />
        </mesh>
        {/* 摊开的胶片日记本 */}
        <mesh position={[0.48, 0.495, -0.04]} rotation={[0, -0.25, 0]} castShadow>
          <boxGeometry args={[0.38, 0.025, 0.28]} />
          <meshStandardMaterial color="#fff9f0" roughness={0.85} />
        </mesh>
      </group>

      {/* 右后角高大实木书架 + 30 本彩色藏书 + 复古胶片相机 */}
      <group position={[2.65, 0, -2.95]}>
        <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.55, 2.7, 0.52]} />
          <meshStandardMaterial color="#7d5232" roughness={0.82} />
        </mesh>
        {[0.45, 1.05, 1.65, 2.25].map((sy, row) => (
          <group key={row} position={[0, sy, 0.08]}>
            <mesh>
              <boxGeometry args={[1.42, 0.05, 0.44]} />
              <meshStandardMaterial color="#9e6d44" roughness={0.8} />
            </mesh>
            {Array.from({ length: 8 }, (_, b) => {
              const bh = 0.26 + ((row * 7 + b * 3) % 4) * 0.045;
              return (
                <mesh key={b} position={[-0.56 + b * 0.155, bh * 0.5 + 0.03, 0.04]} rotation={[0, 0, b === 7 ? -0.18 : 0]} castShadow>
                  <boxGeometry args={[0.095, bh, 0.28]} />
                  <meshStandardMaterial color={bookColors[(row * 5 + b) % bookColors.length]} roughness={0.78} />
                </mesh>
              );
            })}
          </group>
        ))}
      </group>

      {/* 温暖落地布罩台灯 */}
      <group position={[-2.25, 0, -2.55]}>
        <mesh position={[0, 0.04, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.26, 0.08, 16]} />
          <meshStandardMaterial color="#6e472b" roughness={0.75} />
        </mesh>
        <mesh position={[0, 1.1, 0]} castShadow>
          <cylinderGeometry args={[0.028, 0.034, 2.15, 10]} />
          <meshStandardMaterial color="#875c3a" roughness={0.7} />
        </mesh>
        <mesh position={[0, 2.18, 0]} castShadow>
          <cylinderGeometry args={[0.22, 0.36, 0.42, 24, 1, true]} />
          <meshStandardMaterial
            color="#fff3d6"
            emissive="#ffca7a"
            emissiveIntensity={lampGlow * 0.65}
            roughness={0.85}
            side={THREE.DoubleSide}
          />
        </mesh>
        <pointLight position={[0, 2.05, 0]} color="#ffd599" intensity={lampGlow * 1.4} distance={9} decay={1.6} />
      </group>

      {/* 真 3D 精雕绿植盆栽（16 片 V 形折痕宽叶，片片分明！） */}
      {[
        [-3.0, 2.2],
        [3.15, -1.65],
      ].map(([px, pz], idx) => (
        <group key={idx} position={[px, 0, pz]}>
          <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.26, 0.19, 0.48, 16]} />
            <meshStandardMaterial color={idx === 0 ? '#c97b5d' : '#d9ccb8'} roughness={0.72} />
          </mesh>
          <mesh geometry={plantGeo} position={[0, 0.44, 0]} scale={idx === 0 ? 1.2 : 1.05} castShadow receiveShadow>
            <meshStandardMaterial vertexColors roughness={0.68} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}

      {/* 左墙温馨拍立得胶片照片墙 */}
      {[
        [-3.74, 2.35, 1.15, 0.08, '#ffb7cf'],
        [-3.74, 2.55, 1.75, -0.06, '#8bd4f2'],
        [-3.74, 2.25, 2.35, 0.05, '#b89eff'],
      ].map(([fx, fy, fz, rx, tint], idx) => (
        <group key={idx} position={[fx as number, fy as number, fz as number]} rotation={[rx as number, Math.PI / 2, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.42, 0.5, 0.025]} />
            <meshStandardMaterial color="#fffcf7" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.04, 0.015]}>
            <planeGeometry args={[0.34, 0.34]} />
            <meshStandardMaterial color={tint as string} roughness={0.6} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
