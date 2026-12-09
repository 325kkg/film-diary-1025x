import { useMemo } from 'react';
import * as THREE from 'three';
import type { TimeOfDay } from '../types';
import type { SceneTextureBundle } from './textures';
import { HotSwapSlot } from './GlbSlot';
import { getGroundH, makeRng, streamZ } from './terrain';

interface SakuraPropsProps {
  tod: TimeOfDay;
  textures: SceneTextureBundle;
  onInteract: (pos: [number, number, number], message: string, colors?: number[]) => void;
}

/** 构造密闭圆润微拱的日式油纸和伞几何体（彻底消除破面撕裂与透空穿帮！） */
function buildWatertightUmbrellaGeo() {
  const radSegs = 48;
  const ringSegs = 8;
  const rTop = 0.065;
  const rBot = 1.24;
  const height = 0.36;

  const P: number[] = [];
  const U: number[] = [];
  const I: number[] = [];

  for (let r = 0; r <= ringSegs; r++) {
    const v = r / ringSegs; // 0 = 伞顶, 1 = 伞檐
    const baseRadius = rTop + (rBot - rTop) * v;
    // 真实油纸和伞的微拱弧线（顶部略平缓、边缘优雅下垂）
    const baseY = height * (1 - Math.pow(v, 1.32));

    for (let s = 0; s <= radSegs; s++) {
      const u = s / radSegs;
      const ang = u * Math.PI * 2;
      // 柔和连续的 24 棱微起拱（绝不翻转三角面）
      const ribLift = Math.pow(Math.abs(Math.cos(ang * 12)), 1.5) * 0.012 * v;
      const px = Math.cos(ang) * baseRadius;
      const pz = Math.sin(ang) * baseRadius;
      P.push(px, baseY + ribLift, pz);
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
  geo.computeVertexNormals();
  return geo;
}

/** 构造带倒角与微磨损起伏的青苔花岗岩石阶几何体（告别 90° 硬切水泥砖） */
function buildBeveledStepGeo() {
  const g = new THREE.BoxGeometry(1, 0.14, 1, 6, 2, 4);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // 顶部边缘轻微倒角圆润化 + 自然凿面微起伏
    if (y > 0.03) {
      const edgeX = Math.max(0, Math.abs(x) - 0.42) / 0.08;
      const edgeZ = Math.max(0, Math.abs(z) - 0.4) / 0.1;
      const bevel = Math.min(1, Math.hypot(edgeX, edgeZ)) * 0.022;
      const wear = Math.sin(x * 7.5 + z * 5.2) * 0.006;
      pos.setY(i, y - bevel + wear);
    }
  }
  g.computeVertexNormals();
  return g;
}

function BuiltinArchBridge({
  x0,
  isMain,
  textures,
}: {
  x0: number;
  isMain?: boolean;
  textures: SceneTextureBundle;
}) {
  const planks = useMemo(() => {
    return Array.from({ length: 21 }, (_, i) => {
      const u = (i / 20) * 2 - 1;
      return {
        u,
        bz: u * 2.45,
        by: (1 - u * u) * 0.78 + 0.16,
        rotX: -u * 0.42,
        hasPost: i % 5 === 0,
      };
    });
  }, []);

  const archBeamGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 18; i++) {
      const u = (i / 18) * 2 - 1;
      pts.push(new THREE.Vector3(0, (1 - u * u) * 0.76 + 0.06, u * 2.52));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.105, 10, false);
  }, []);

  // 优雅包裹桥面木板侧端的弧形护边木梁
  const fasciaGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 18; i++) {
      const u = (i / 18) * 2 - 1;
      pts.push(new THREE.Vector3(0, (1 - u * u) * 0.78 + 0.17, u * 2.52));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.068, 8, false);
  }, []);

  return (
    <group position={[x0, -0.05, streamZ(x0)]}>
      {[-0.9, 0.9].map((sx) => (
        <mesh key={sx} geometry={archBeamGeo} position={[sx, 0, 0]} castShadow={isMain}>
          <meshStandardMaterial color="#593724" normalMap={textures.woodPBR.normalMap} roughness={0.85} />
        </mesh>
      ))}
      {[-1.08, 1.08].map((sx) => (
        <mesh key={sx} geometry={fasciaGeo} position={[sx, 0, 0]} castShadow={isMain}>
          <meshStandardMaterial color="#70442c" normalMap={textures.woodPBR.normalMap} roughness={0.8} />
        </mesh>
      ))}

      {[-2.58, 2.58].map((sz) => (
        <mesh key={sz} position={[0, 0.06, sz]} receiveShadow castShadow={isMain}>
          <boxGeometry args={[2.38, 0.34, 0.56]} />
          <meshStandardMaterial
            map={textures.stonePBR.map}
            normalMap={textures.stonePBR.normalMap}
            normalScale={new THREE.Vector2(1.2, 1.2)}
            roughnessMap={textures.stonePBR.roughnessMap}
            roughness={0.88}
          />
        </mesh>
      ))}

      {planks.map((p, i) => (
        <group key={i}>
          <mesh position={[0, p.by, p.bz]} rotation={[p.rotX, 0, 0]} castShadow={isMain} receiveShadow>
            <boxGeometry args={[2.16, 0.09, 0.258]} />
            <meshStandardMaterial
              map={textures.woodPBR.map}
              normalMap={textures.woodPBR.normalMap}
              roughnessMap={textures.woodPBR.roughnessMap}
              roughness={0.82}
            />
          </mesh>
          {p.hasPost &&
            [-0.98, 0.98].map((sx) => (
              <group key={sx} position={[sx, p.by, p.bz]}>
                <mesh position={[0, 0.43, 0]} castShadow={isMain}>
                  <boxGeometry args={[0.115, 0.86, 0.115]} />
                  <meshStandardMaterial color="#b83838" normalMap={textures.woodPBR.normalMap} roughness={0.48} />
                </mesh>
                {/* 经典日式铜制拟宝珠（莲蕾宝珠造型） */}
                <mesh position={[0, 0.83, 0]}>
                  <cylinderGeometry args={[0.072, 0.078, 0.09, 12]} />
                  <meshStandardMaterial color="#423930" roughness={0.4} metalness={0.72} />
                </mesh>
                <mesh position={[0, 0.89, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.066, 0.016, 8, 14]} />
                  <meshStandardMaterial color="#d4a442" roughness={0.28} metalness={0.84} />
                </mesh>
                <mesh position={[0, 0.95, 0]}>
                  <sphereGeometry args={[0.065, 14, 10]} />
                  <meshStandardMaterial color="#e0b44e" roughness={0.26} metalness={0.84} />
                </mesh>
                <mesh position={[0, 1.02, 0]}>
                  <coneGeometry args={[0.036, 0.065, 10]} />
                  <meshStandardMaterial color="#e0b44e" roughness={0.26} metalness={0.84} />
                </mesh>
              </group>
            ))}
          {i < planks.length - 1 &&
            [-0.98, 0.98].map((sx) => {
              const nx = planks[i + 1];
              const mz = (p.bz + nx.bz) / 2;
              const my = (p.by + nx.by) / 2;
              const ang = Math.atan2(nx.by - p.by, nx.bz - p.bz);
              return (
                <group key={sx}>
                  {/* 圆润扶手顶栏 */}
                  <mesh position={[sx, my + 0.72, mz]} rotation={[Math.PI / 2 - ang, 0, 0]} castShadow={isMain}>
                    <cylinderGeometry args={[0.044, 0.044, 0.31, 10]} />
                    <meshStandardMaterial color="#b83838" roughness={0.46} />
                  </mesh>
                  {/* 中层横挡 + 装饰木嵌板 */}
                  <mesh position={[sx, my + 0.38, mz]} rotation={[-ang, 0, 0]}>
                    <boxGeometry args={[0.056, 0.06, 0.31]} />
                    <meshStandardMaterial color="#942828" roughness={0.52} />
                  </mesh>
                  <mesh position={[sx, my + 0.2, mz]} rotation={[-ang, 0, 0]}>
                    <boxGeometry args={[0.032, 0.24, 0.29]} />
                    <meshStandardMaterial color="#872525" roughness={0.62} />
                  </mesh>
                </group>
              );
            })}
        </group>
      ))}
    </group>
  );
}

function BuiltinTorii({
  z,
  isMain,
  textures,
  onClick,
}: {
  z: number;
  isMain?: boolean;
  textures: SceneTextureBundle;
  onClick?: () => void;
}) {
  const y = getGroundH(0, z);

  const shimeGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.38, 2.9, 0.16),
      new THREE.Vector3(0, 2.58, 0.22),
      new THREE.Vector3(1.38, 2.9, 0.16),
    ]);
    return new THREE.TubeGeometry(curve, 18, 0.082, 8, false);
  }, []);

  const { kasagiTopGeo, kasagiBotGeo } = useMemo(() => {
    const makeCurvedBeam = (width: number, height: number, depth: number, yBase: number, lift: number) => {
      const g = new THREE.BoxGeometry(width, height, depth, 24, 1, 1);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const u = x / (width * 0.5);
        pos.setY(i, pos.getY(i) + yBase + u * u * lift);
      }
      g.computeVertexNormals();
      return g;
    };
    return {
      kasagiTopGeo: makeCurvedBeam(4.55, 0.18, 0.44, 3.84, 0.26),
      kasagiBotGeo: makeCurvedBeam(4.15, 0.15, 0.32, 3.68, 0.2),
    };
  }, []);

  return (
    <group
      name={isMain ? 'Torii' : undefined}
      position={[0, y, z]}
      onClick={(e) => {
        if (!onClick || e.delta > 6) return;
        e.stopPropagation();
        onClick();
      }}
    >
      {[-1.52, 1.52].map((sx) => (
        <group key={sx}>
          <mesh position={[sx * 0.97, 1.9, 0]} rotation={[0, 0, sx > 0 ? 0.032 : -0.032]} castShadow={isMain}>
            <cylinderGeometry args={[0.155, 0.188, 3.8, 16]} />
            <meshStandardMaterial color="#bc3a3a" normalMap={textures.woodPBR.normalMap} roughness={0.44} />
          </mesh>
          <mesh position={[sx, 0.22, 0]} castShadow={isMain} receiveShadow>
            <cylinderGeometry args={[0.23, 0.27, 0.44, 14]} />
            <meshStandardMaterial
              map={textures.stonePBR.map}
              normalMap={textures.stonePBR.normalMap}
              normalScale={new THREE.Vector2(1.2, 1.2)}
              roughness={0.86}
            />
          </mesh>
        </group>
      ))}

      <mesh geometry={kasagiTopGeo} castShadow={isMain}>
        <meshStandardMaterial color="#2a2733" roughness={0.62} />
      </mesh>
      <mesh geometry={kasagiBotGeo} castShadow={isMain}>
        <meshStandardMaterial color="#bc3a3a" roughness={0.44} />
      </mesh>

      <mesh position={[0, 2.98, 0]} castShadow={isMain}>
        <boxGeometry args={[3.6, 0.16, 0.2]} />
        <meshStandardMaterial color="#bc3a3a" roughness={0.44} />
      </mesh>

      <mesh position={[0, 3.36, 0.06]} castShadow={isMain}>
        <boxGeometry args={[0.46, 0.68, 0.12]} />
        <meshStandardMaterial map={textures.plaqueTex} roughness={0.46} />
      </mesh>

      {isMain && (
        <>
          <mesh geometry={shimeGeo}>
            <meshStandardMaterial color="#d4b172" roughness={0.9} />
          </mesh>
          {[-0.68, -0.22, 0.22, 0.68].map((sx) => (
            <mesh key={sx} position={[sx, 2.5, 0.23]} rotation={[0, 0, sx > 0 ? 0.15 : -0.15]}>
              <boxGeometry args={[0.088, 0.3, 0.02]} />
              <meshStandardMaterial color="#fffaf2" roughness={0.88} />
            </mesh>
          ))}
        </>
      )}
    </group>
  );
}

/** 精致叠檐石灯笼（无拉伸锥顶、镂空石窗格栅 + 真实油灯盏与温暖火苗芯） */
function BuiltinLantern({
  x,
  z,
  lit,
  hasLight,
  textures,
  onClick,
}: {
  x: number;
  z: number;
  lit: number;
  hasLight?: boolean;
  textures: SceneTextureBundle;
  onClick?: () => void;
}) {
  const y = getGroundH(x, z);
  const stoneMatProps = {
    map: textures.stonePBR.map,
    normalMap: textures.stonePBR.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: textures.stonePBR.roughnessMap,
    roughness: 0.88,
  };

  return (
    <group
      position={[x, y, z]}
      onClick={(e) => {
        if (!onClick || e.delta > 6) return;
        e.stopPropagation();
        onClick();
      }}
    >
      <mesh position={[0, 0.11, 0]} castShadow={hasLight} receiveShadow>
        <boxGeometry args={[0.68, 0.22, 0.68]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      <mesh position={[0, 0.26, 0]} castShadow={hasLight}>
        <cylinderGeometry args={[0.22, 0.28, 0.12, 8]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      <mesh position={[0, 0.66, 0]} castShadow={hasLight}>
        <cylinderGeometry args={[0.135, 0.16, 0.72, 12]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      <mesh position={[0, 1.07, 0]} castShadow={hasLight}>
        <boxGeometry args={[0.58, 0.12, 0.58]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>

      {/* 镂空火袋：4 根角柱 + 细石窗棂 */}
      {[
        [-0.16, -0.16],
        [0.16, -0.16],
        [-0.16, 0.16],
        [0.16, 0.16],
      ].map(([cx, cz], idx) => (
        <mesh key={idx} position={[cx, 1.31, cz]} castShadow={hasLight}>
          <boxGeometry args={[0.072, 0.38, 0.072]} />
          <meshStandardMaterial {...stoneMatProps} />
        </mesh>
      ))}
      {/* 油灯陶盏 + 暖黄灯芯火苗（告别纯色蜡烛管） */}
      <mesh position={[0, 1.18, 0]}>
        <cylinderGeometry args={[0.09, 0.06, 0.055, 10]} />
        <meshStandardMaterial color="#4a4038" roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.28, 0]}>
        <sphereGeometry args={[0.052, 10, 8]} />
        <meshStandardMaterial
          color="#fff6d6"
          emissive="#ffbe52"
          emissiveIntensity={0.6 + lit * 2.4}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 1.34, 0]}>
        <coneGeometry args={[0.036, 0.095, 8]} />
        <meshStandardMaterial
          color="#fffbe6"
          emissive="#ffd670"
          emissiveIntensity={0.8 + lit * 2.6}
          toneMapped={false}
        />
      </mesh>

      {/* 三层平滑叠檐宝盖顶（无贴图拉伸畸变） */}
      <mesh position={[0, 1.53, 0]} castShadow={hasLight}>
        <boxGeometry args={[0.76, 0.09, 0.76]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      <mesh position={[0, 1.63, 0]} castShadow={hasLight}>
        <boxGeometry args={[0.56, 0.11, 0.56]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      <mesh position={[0, 1.73, 0]} castShadow={hasLight}>
        <boxGeometry args={[0.32, 0.1, 0.32]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      <mesh position={[0, 1.84, 0]}>
        <sphereGeometry args={[0.072, 10, 8]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      {hasLight && lit > 0.05 && (
        <pointLight position={[0, 1.35, 0]} color="#ffcb74" intensity={lit * 4.2} distance={11} decay={1.6} />
      )}
    </group>
  );
}

function BuiltinShrine({ z, lit, textures }: { z: number; lit: number; textures: SceneTextureBundle }) {
  const y = getGroundH(0, z);
  return (
    <group position={[0, y, z]}>
      <mesh position={[0, 0.22, 0]} receiveShadow>
        <boxGeometry args={[7.4, 0.44, 5.4]} />
        <meshStandardMaterial map={textures.stonePBR.map} normalMap={textures.stonePBR.normalMap} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.56, 0]} receiveShadow>
        <boxGeometry args={[6.4, 0.28, 4.6]} />
        <meshStandardMaterial color="#4e3528" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.85, -0.25]} castShadow>
        <boxGeometry args={[5.4, 2.35, 3.6]} />
        <meshStandardMaterial color="#f5ede0" roughness={0.88} />
      </mesh>
      {[-2.6, -1.2, 1.2, 2.6].map((px) => (
        <mesh key={px} position={[px, 1.85, 1.8]} castShadow>
          <cylinderGeometry args={[0.13, 0.15, 2.4, 10]} />
          <meshStandardMaterial color="#bc3a3a" roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 1.65, 1.56]}>
        <boxGeometry args={[1.6, 1.75, 0.06]} />
        <meshStandardMaterial
          color="#fff4db"
          emissive="#ffcf7d"
          emissiveIntensity={0.35 + lit * 1.1}
          roughness={0.8}
        />
      </mesh>
      <mesh position={[0, 3.55, 0]} castShadow>
        <boxGeometry args={[7.2, 0.24, 5.2]} />
        <meshStandardMaterial color="#2c2a36" roughness={0.7} />
      </mesh>
      <mesh position={[0, 4.35, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[5.1, 1.65, 4]} />
        <meshStandardMaterial color="#2a2834" roughness={0.72} />
      </mesh>
      <mesh position={[0, 5.18, 0]}>
        <boxGeometry args={[2.8, 0.2, 0.26]} />
        <meshStandardMaterial color="#d9ae4c" roughness={0.35} metalness={0.72} />
      </mesh>
    </group>
  );
}

export function SakuraProps({ tod, textures, onInteract }: SakuraPropsProps) {
  const lit = tod === 'night' ? 1 : tod === 'dusk' ? 0.55 : 0.08;
  const emaCols = ['#f7d694', '#ffb7cf', '#a8d8ff', '#fff2cc'];

  const umbrellaGeo = useMemo(() => buildWatertightUmbrellaGeo(), []);
  const beveledStepGeo = useMemo(() => buildBeveledStepGeo(), []);

  const stoneSteps = useMemo(() => {
    const rng = makeRng(444);
    return Array.from({ length: 22 }, (_, i) => {
      const sz = -3.4 - i * 0.96;
      return {
        sz,
        w: 1.84 + (rng() - 0.5) * 0.22,
        d: 0.74 + (rng() - 0.5) * 0.09,
        rotY: (rng() - 0.5) * 0.045,
        offsetX: (rng() - 0.5) * 0.07,
      };
    });
  }, []);

  const toriiY = getGroundH(0, -8.6);
  const teaY = getGroundH(3.5, 2.5);

  return (
    <group>
      <HotSwapSlot
        modelUrl="./models/bridge.glb"
        targetHeight={1.85}
        position={[0, -0.05, streamZ(0)]}
        onClick={(pt) => onInteract([pt.x, pt.y + 0.6, pt.z], '站在红拱桥上听溪水潺潺 🌉')}
        fallback={<BuiltinArchBridge x0={0} isMain textures={textures} />}
      />
      <BuiltinArchBridge x0={-18.5} textures={textures} />

      {/* 倒角自然青苔参道石阶 + 两侧圆润压边石 */}
      {stoneSteps.map((st, i) => {
        const sy = getGroundH(st.offsetX, st.sz);
        return (
          <group key={i} position={[st.offsetX, sy + 0.02, st.sz]} rotation={[0, st.rotY, 0]}>
            <mesh geometry={beveledStepGeo} scale={[st.w, 1, st.d]} receiveShadow castShadow>
              <meshStandardMaterial
                map={textures.stonePBR.map}
                normalMap={textures.stonePBR.normalMap}
                normalScale={new THREE.Vector2(1.25, 1.25)}
                roughnessMap={textures.stonePBR.roughnessMap}
                roughness={0.9}
              />
            </mesh>
            {i % 2 === 0 &&
              [-1, 1].map((side) => (
                <mesh
                  key={side}
                  geometry={beveledStepGeo}
                  position={[side * (st.w * 0.55), -0.01, 0]}
                  scale={[0.26, 1.05, st.d * 1.1]}
                  receiveShadow
                >
                  <meshStandardMaterial
                    map={textures.stonePBR.map}
                    normalMap={textures.stonePBR.normalMap}
                    roughness={0.92}
                  />
                </mesh>
              ))}
          </group>
        );
      })}

      <HotSwapSlot
        modelUrl="./models/torii.glb"
        targetHeight={4.0}
        position={[0, toriiY, -8.6]}
        onClick={() => onInteract([0, toriiY + 3.2, -8.6], '穿过朱红鸟居许个心愿吧 ⛩️')}
        fallback={
          <BuiltinTorii
            z={-8.6}
            isMain
            textures={textures}
            onClick={() => onInteract([0, toriiY + 3.2, -8.6], '穿过朱红鸟居许个心愿吧 ⛩️')}
          />
        }
      />
      <BuiltinTorii z={-17.5} textures={textures} />

      <HotSwapSlot
        modelUrl="./models/shrine.glb"
        targetHeight={5.4}
        position={[0, getGroundH(0, -27.5), -27.5]}
        onClick={() => onInteract([0, getGroundH(0, -27.5) + 3.0, -27.5], '远方的樱花神社钟声悠扬 🔔')}
        fallback={<BuiltinShrine z={-27.5} lit={lit} textures={textures} />}
      />

      {[
        { x: -2.25, z: 2.25, msg: '石灯笼暖暖地亮起来了 🏮' },
        { x: 2.4, z: -2.9, msg: '溪畔灯火映着樱花真美呀 🏮' },
      ].map(({ x, z, msg }, idx) => {
        const ly = getGroundH(x, z);
        return (
          <HotSwapSlot
            key={idx}
            modelUrl="./models/lantern.glb"
            targetHeight={1.9}
            position={[x, ly, z]}
            onClick={() => onInteract([x, ly + 1.5, z], msg, [0xffe08a, 0xffb7cf])}
            fallback={
              <BuiltinLantern
                x={x}
                z={z}
                lit={lit}
                hasLight
                textures={textures}
                onClick={() => onInteract([x, ly + 1.5, z], msg, [0xffe08a, 0xffb7cf])}
              />
            }
          />
        );
      })}

      {[
        [-2.1, -6.5],
        [2.1, -6.5],
        [-2.1, -13.5],
        [2.1, -13.5],
        [7.6, 3.2],
        [-9.2, 3.5],
      ].map(([lx, lz], i) => (
        <BuiltinLantern key={i} x={lx} z={lz} lit={lit} textures={textures} />
      ))}

      {/* 精雕赏樱茶席：完好密闭油纸蛇目和伞 + 伞缘木收边 + 精致顶帽 + 内藏竹骨 + 茶盘团子 */}
      <group
        position={[3.5, teaY, 2.5]}
        rotation={[0, -0.38, 0]}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          onInteract([3.5, teaY + 1.2, 2.5], '坐下来尝一口三色花见团子和樱花抹茶吧 🍡🍵');
        }}
      >
        <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.76, 0.08, 0.6]} />
          <meshStandardMaterial
            map={textures.woodPBR.map}
            normalMap={textures.woodPBR.normalMap}
            roughness={0.82}
          />
        </mesh>
        <mesh position={[0, 0.468, 0]} receiveShadow>
          <boxGeometry args={[1.56, 0.03, 0.56]} />
          <meshStandardMaterial color="#b53232" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.37, 0.285]}>
          <boxGeometry args={[1.56, 0.18, 0.02]} />
          <meshStandardMaterial color="#9e2828" roughness={0.9} />
        </mesh>
        {[-0.68, 0.68].map((sx) => (
          <mesh key={sx} position={[sx, 0.21, 0]} castShadow>
            <boxGeometry args={[0.11, 0.42, 0.48]} />
            <meshStandardMaterial color="#6e442c" roughness={0.82} />
          </mesh>
        ))}

        <group position={[-0.32, 0.5, 0.02]} scale={1.25}>
          <mesh castShadow>
            <boxGeometry args={[0.42, 0.026, 0.28]} />
            <meshStandardMaterial color="#3b261d" roughness={0.42} />
          </mesh>
          <mesh position={[-0.09, 0.07, -0.02]} castShadow>
            <sphereGeometry args={[0.068, 12, 10]} />
            <meshStandardMaterial color="#3d3835" roughness={0.38} />
          </mesh>
          <mesh position={[0.08, 0.048, 0.04]} castShadow>
            <cylinderGeometry args={[0.036, 0.026, 0.062, 10]} />
            <meshStandardMaterial color="#ebe2d5" roughness={0.32} />
          </mesh>
          <mesh position={[0.08, 0.078, 0.04]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.031, 10]} />
            <meshStandardMaterial color="#6db04d" roughness={0.25} />
          </mesh>
          <mesh position={[0.09, 0.022, -0.06]}>
            <cylinderGeometry args={[0.07, 0.055, 0.014, 12]} />
            <meshStandardMaterial color="#fff8f0" roughness={0.3} />
          </mesh>
          {[
            [0.05, '#ff9ebb'],
            [0.09, '#fff9f2'],
            [0.13, '#88c96b'],
          ].map(([dx, col], k) => (
            <mesh key={k} position={[dx as number, 0.048, -0.06]}>
              <sphereGeometry args={[0.022, 8, 8]} />
              <meshStandardMaterial color={col as string} roughness={0.5} />
            </mesh>
          ))}
        </group>

        {/* 彻底修复的密闭微拱油纸蛇目和伞 */}
        <group position={[0.82, 0, -0.22]}>
          <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.16, 0.2, 0.2, 12]} />
            <meshStandardMaterial map={textures.stonePBR.map} normalMap={textures.stonePBR.normalMap} roughness={0.88} />
          </mesh>
          <mesh position={[0, 1.12, 0]} castShadow>
            <cylinderGeometry args={[0.026, 0.032, 2.15, 12]} />
            <meshStandardMaterial color="#785032" roughness={0.78} />
          </mesh>
          {/* 密闭微拱伞面（零破面、零撕裂） */}
          <mesh geometry={umbrellaGeo} position={[0, 1.96, 0]} castShadow>
            <meshStandardMaterial map={textures.umbrellaTex} roughness={0.62} side={THREE.DoubleSide} />
          </mesh>
          {/* 伞缘精致收边环（增加厚实感） */}
          <mesh position={[0, 1.965, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.235, 0.014, 8, 48]} />
            <meshStandardMaterial color="#591c1c" roughness={0.65} />
          </mesh>
          {/* 伞顶多层漆木帽 + 铜饰 */}
          <mesh position={[0, 2.33, 0]}>
            <cylinderGeometry args={[0.048, 0.088, 0.05, 14]} />
            <meshStandardMaterial color="#3b261d" roughness={0.52} />
          </mesh>
          <mesh position={[0, 2.37, 0]}>
            <sphereGeometry args={[0.032, 10, 8]} />
            <meshStandardMaterial color="#d4a648" roughness={0.32} metalness={0.78} />
          </mesh>
          {/* 伞下木托与 12 根细竹骨（精准位于伞面之下，绝不穿破伞面） */}
          <mesh position={[0, 1.84, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.07, 10]} />
            <meshStandardMaterial color="#523624" roughness={0.75} />
          </mesh>
          {Array.from({ length: 12 }, (_, k) => {
            const ang = (k / 12) * Math.PI * 2;
            return (
              <mesh
                key={k}
                position={[Math.cos(ang) * 0.27, 1.96, Math.sin(ang) * 0.27]}
                rotation={[Math.sin(ang) * 1.12, 0, -Math.cos(ang) * 1.12]}
              >
                <cylinderGeometry args={[0.007, 0.007, 0.56, 5]} />
                <meshStandardMaterial color="#d4b37b" roughness={0.85} />
              </mesh>
            );
          })}
        </group>
      </group>

      {/* 绘马许愿木牌架 */}
      <group
        position={[2.6, getGroundH(2.6, -5.8), -5.8]}
        rotation={[0, -0.35, 0]}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          onInteract([2.6, getGroundH(2.6, -5.8) + 1.4, -5.8], '挂上一枚写满心愿的绘马 ✨', [0xf7d694, 0xffb7cf]);
        }}
      >
        {[-0.78, 0.78].map((sx) => (
          <mesh key={sx} position={[sx, 0.85, 0]} castShadow>
            <cylinderGeometry args={[0.055, 0.055, 1.7, 8]} />
            <meshStandardMaterial map={textures.woodPBR.map} normalMap={textures.woodPBR.normalMap} roughness={0.85} />
          </mesh>
        ))}
        <mesh position={[0, 1.75, 0]} castShadow>
          <boxGeometry args={[1.95, 0.12, 0.46]} />
          <meshStandardMaterial color="#2a2733" roughness={0.72} />
        </mesh>
        {[0, 1].map((r) =>
          [0, 1, 2, 3, 4, 5].map((c) => (
            <mesh key={`${r}-${c}`} position={[-0.6 + c * 0.24, 1.32 - r * 0.34, 0.04]}>
              <boxGeometry args={[0.16, 0.2, 0.025]} />
              <meshStandardMaterial color={emaCols[(r * 6 + c) % 4]} roughness={0.75} />
            </mesh>
          ))
        )}
      </group>

      {/* 溪中青苔汀步石 */}
      {Array.from({ length: 6 }, (_, i) => {
        const sx = 5.6 + (i % 2 ? 0.26 : -0.22);
        const sz = streamZ(5.6) - 1.5 + i * 0.6;
        return (
          <mesh key={i} position={[sx, -0.1, sz]} scale={[0.36, 0.16, 0.27]} castShadow receiveShadow>
            <cylinderGeometry args={[1, 1, 1, 14]} />
            <meshStandardMaterial
              map={textures.stonePBR.map}
              normalMap={textures.stonePBR.normalMap}
              normalScale={new THREE.Vector2(1.2, 1.2)}
              roughnessMap={textures.stonePBR.roughnessMap}
              roughness={0.84}
            />
          </mesh>
        );
      })}
    </group>
  );
}
