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
    return Array.from({ length: 17 }, (_, i) => {
      const u = (i / 16) * 2 - 1;
      return {
        u,
        bz: u * 2.45,
        by: (1 - u * u) * 0.78 + 0.16,
        rotX: -u * 0.42,
        hasPost: i % 4 === 0,
      };
    });
  }, []);

  // 桥底深木色弧形承重拱梁
  const archBeamGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const u = (i / 16) * 2 - 1;
      pts.push(new THREE.Vector3(0, (1 - u * u) * 0.76 + 0.05, u * 2.52));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.095, 8, false);
  }, []);

  return (
    <group position={[x0, -0.05, streamZ(x0)]}>
      {/* 双侧桥底弧形大木梁 */}
      {[-0.86, 0.86].map((sx) => (
        <mesh key={sx} geometry={archBeamGeo} position={[sx, 0, 0]} castShadow={isMain}>
          <meshStandardMaterial color="#593825" normalMap={textures.woodPBR.normalMap} roughness={0.82} />
        </mesh>
      ))}

      {/* 桥头青苔花岗岩石墩（扎实落地，不悬空） */}
      {[-2.58, 2.58].map((sz) => (
        <mesh key={sz} position={[0, 0.06, sz]} receiveShadow castShadow={isMain}>
          <boxGeometry args={[2.32, 0.34, 0.56]} />
          <meshStandardMaterial
            map={textures.stonePBR.map}
            normalMap={textures.stonePBR.normalMap}
            normalScale={new THREE.Vector2(1.4, 1.4)}
            roughnessMap={textures.stonePBR.roughnessMap}
            roughness={0.88}
          />
        </mesh>
      ))}

      {planks.map((p, i) => (
        <group key={i}>
          <mesh position={[0, p.by, p.bz]} rotation={[p.rotX, 0, 0]} castShadow={isMain} receiveShadow>
            <boxGeometry args={[2.12, 0.09, 0.31]} />
            <meshStandardMaterial
              map={textures.woodPBR.map}
              normalMap={textures.woodPBR.normalMap}
              roughnessMap={textures.woodPBR.roughnessMap}
              roughness={0.8}
            />
          </mesh>
          {p.hasPost &&
            [-0.98, 0.98].map((sx) => (
              <group key={sx} position={[sx, p.by, p.bz]}>
                <mesh position={[0, 0.43, 0]} castShadow={isMain}>
                  <boxGeometry args={[0.11, 0.86, 0.11]} />
                  <meshStandardMaterial color="#bf3b3b" normalMap={textures.woodPBR.normalMap} roughness={0.44} />
                </mesh>
                {/* 铜质箍环 + 金色拟宝珠 */}
                <mesh position={[0, 0.82, 0]}>
                  <cylinderGeometry args={[0.072, 0.078, 0.08, 10]} />
                  <meshStandardMaterial color="#3c342e" roughness={0.42} metalness={0.68} />
                </mesh>
                <mesh position={[0, 0.91, 0]}>
                  <sphereGeometry args={[0.072, 12, 10]} />
                  <meshStandardMaterial color="#e0b248" roughness={0.26} metalness={0.82} />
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
                  <mesh position={[sx, my + 0.72, mz]} rotation={[-ang, 0, 0]} castShadow={isMain}>
                    <boxGeometry args={[0.08, 0.075, 0.38]} />
                    <meshStandardMaterial color="#bf3b3b" roughness={0.44} />
                  </mesh>
                  <mesh position={[sx, my + 0.36, mz]} rotation={[-ang, 0, 0]}>
                    <boxGeometry args={[0.055, 0.055, 0.38]} />
                    <meshStandardMaterial color="#962a2a" roughness={0.5} />
                  </mesh>
                </group>
              );
            })}
        </group>
      ))}
    </group>
  );
}

/** 传统明神鸟居（带微倾立柱 + 上翘弧形笠木屋檐 + 匾额 + 注连绳纸垂） */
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
      new THREE.Vector3(-1.35, 2.88, 0.14),
      new THREE.Vector3(0, 2.6, 0.2),
      new THREE.Vector3(1.35, 2.88, 0.14),
    ]);
    return new THREE.TubeGeometry(curve, 16, 0.078, 8, false);
  }, []);

  // 上翘笠木弧梁
  const kasagiCurve = useMemo(() => {
    return Array.from({ length: 9 }, (_, i) => {
      const u = (i / 8) * 2 - 1;
      return {
        x: u * 2.05,
        y: 3.74 + u * u * 0.22,
        rotZ: u * 0.22,
      };
    });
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
      {[-1.48, 1.48].map((sx) => (
        <group key={sx}>
          {/* 微向内倾的朱红立柱 */}
          <mesh position={[sx * 0.97, 1.88, 0]} rotation={[0, 0, sx > 0 ? 0.035 : -0.035]} castShadow={isMain}>
            <cylinderGeometry args={[0.135, 0.165, 3.76, 16]} />
            <meshStandardMaterial color="#bf3b3b" normalMap={textures.woodPBR.normalMap} roughness={0.44} />
          </mesh>
          {/* 青苔龟腹石座 */}
          <mesh position={[sx, 0.22, 0]} castShadow={isMain} receiveShadow>
            <cylinderGeometry args={[0.21, 0.25, 0.44, 14]} />
            <meshStandardMaterial
              map={textures.stonePBR.map}
              normalMap={textures.stonePBR.normalMap}
              normalScale={new THREE.Vector2(1.4, 1.4)}
              roughness={0.86}
            />
          </mesh>
        </group>
      ))}

      {/* 上翘黑色笠木屋檐 */}
      {kasagiCurve.map((seg, i) => (
        <group key={i} position={[seg.x, seg.y, 0]} rotation={[0, 0, seg.rotZ]}>
          <mesh position={[0, 0.09, 0]} castShadow={isMain}>
            <boxGeometry args={[0.58, 0.16, 0.42]} />
            <meshStandardMaterial color="#2a2733" roughness={0.62} />
          </mesh>
          <mesh position={[0, -0.06, 0]} castShadow={isMain}>
            <boxGeometry args={[0.56, 0.13, 0.3]} />
            <meshStandardMaterial color="#bf3b3b" roughness={0.44} />
          </mesh>
        </group>
      ))}

      {/* 贯木横梁与楔木 */}
      <mesh position={[0, 2.94, 0]} castShadow={isMain}>
        <boxGeometry args={[3.45, 0.15, 0.19]} />
        <meshStandardMaterial color="#bf3b3b" roughness={0.44} />
      </mesh>
      {/* 神社黑漆金框匾额 */}
      <mesh position={[0, 3.3, 0.04]} castShadow={isMain}>
        <boxGeometry args={[0.42, 0.62, 0.12]} />
        <meshStandardMaterial color="#23202b" roughness={0.5} />
      </mesh>
      <mesh position={[0, 3.3, 0.105]}>
        <boxGeometry args={[0.32, 0.5, 0.02]} />
        <meshStandardMaterial color="#d9ae4c" roughness={0.35} metalness={0.7} />
      </mesh>

      {isMain && (
        <>
          <mesh geometry={shimeGeo}>
            <meshStandardMaterial color="#d4b172" roughness={0.9} />
          </mesh>
          {[-0.68, -0.22, 0.22, 0.68].map((sx) => (
            <mesh key={sx} position={[sx, 2.52, 0.22]} rotation={[0, 0, sx > 0 ? 0.15 : -0.15]}>
              <boxGeometry args={[0.085, 0.28, 0.02]} />
              <meshStandardMaterial color="#fffaf2" roughness={0.88} />
            </mesh>
          ))}
        </>
      )}
    </group>
  );
}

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
    normalScale: new THREE.Vector2(1.6, 1.6),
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
      <mesh position={[0, 0.12, 0]} castShadow={hasLight} receiveShadow>
        <boxGeometry args={[0.68, 0.24, 0.68]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      <mesh position={[0, 0.62, 0]} castShadow={hasLight}>
        <cylinderGeometry args={[0.145, 0.175, 0.82, 12]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      <mesh position={[0, 1.08, 0]} castShadow={hasLight}>
        <boxGeometry args={[0.58, 0.13, 0.58]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      <mesh position={[0, 1.32, 0]}>
        <boxGeometry args={[0.3, 0.36, 0.3]} />
        <meshStandardMaterial
          color="#fff4d2"
          emissive="#ffca6a"
          emissiveIntensity={lit * 2.3}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 1.66, 0]} rotation={[0, Math.PI / 4, 0]} castShadow={hasLight}>
        <coneGeometry args={[0.54, 0.36, 4]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      <mesh position={[0, 1.88, 0]}>
        <sphereGeometry args={[0.065, 10, 8]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      {hasLight && lit > 0.05 && (
        <pointLight position={[0, 1.35, 0]} color="#ffcb74" intensity={lit * 4.2} distance={11} decay={1.6} />
      )}
    </group>
  );
}

export function SakuraProps({ tod, textures, onInteract }: SakuraPropsProps) {
  const lit = tod === 'night' ? 1 : tod === 'dusk' ? 0.55 : 0.08;
  const emaCols = ['#f7d694', '#ffb7cf', '#a8d8ff', '#fff2cc'];

  // 自然错落的参道青苔石阶（带宽度与角度微扰，摆脱机械等距方条感）
  const stoneSteps = useMemo(() => {
    const rng = makeRng(444);
    return Array.from({ length: 24 }, (_, i) => {
      const sz = -3.4 - i * 0.95;
      return {
        sz,
        w: 1.82 + (rng() - 0.5) * 0.24,
        d: 0.72 + (rng() - 0.5) * 0.1,
        rotY: (rng() - 0.5) * 0.05,
        offsetX: (rng() - 0.5) * 0.08,
      };
    });
  }, []);

  const toriiY = getGroundH(0, -8.6);
  const shrineY = getGroundH(0, -31);
  const teaY = getGroundH(3.5, 2.5);

  return (
    <group>
      {/* 主红拱桥（支持 public/models/bridge.glb 热插拔替换） */}
      <HotSwapSlot
        modelUrl="./models/bridge.glb"
        targetHeight={1.85}
        position={[0, -0.05, streamZ(0)]}
        onClick={(pt) => onInteract([pt.x, pt.y + 0.6, pt.z], '站在红拱桥上听溪水潺潺 🌉')}
        fallback={<BuiltinArchBridge x0={0} isMain textures={textures} />}
      />
      <BuiltinArchBridge x0={-18.5} textures={textures} />

      {/* 自然错落的青苔参道石阶 + 两侧压边石 */}
      {stoneSteps.map((st, i) => {
        const sy = getGroundH(st.offsetX, st.sz);
        return (
          <group key={i} position={[st.offsetX, sy + 0.03, st.sz]} rotation={[0, st.rotY, 0]}>
            <mesh receiveShadow castShadow>
              <boxGeometry args={[st.w, 0.12, st.d]} />
              <meshStandardMaterial
                map={textures.stonePBR.map}
                normalMap={textures.stonePBR.normalMap}
                normalScale={new THREE.Vector2(1.6, 1.6)}
                roughnessMap={textures.stonePBR.roughnessMap}
                roughness={0.9}
              />
            </mesh>
          </group>
        );
      })}

      {/* 主朱红鸟居（支持 public/models/torii.glb 热插拔替换） */}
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
      <BuiltinTorii z={-26.0} textures={textures} />

      {/* 远景神社正殿（支持 public/models/shrine.glb 热插拔替换） */}
      <HotSwapSlot
        modelUrl="./models/shrine.glb"
        targetHeight={5.2}
        position={[0, shrineY, -31]}
        onClick={() => onInteract([0, shrineY + 3.0, -31], '远方的樱花神社钟声悠扬 🔔')}
        fallback={
          <group position={[0, shrineY, -31]}>
            <mesh position={[0, 0.25, 0]}>
              <boxGeometry args={[6.2, 0.5, 4.8]} />
              <meshStandardMaterial map={textures.stonePBR.map} normalMap={textures.stonePBR.normalMap} roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.8, 0]}>
              <boxGeometry args={[5.2, 2.6, 3.8]} />
              <meshStandardMaterial color="#fff7ea" roughness={0.85} />
            </mesh>
            <mesh position={[0, 4.1, 0]} rotation={[0, Math.PI / 4, 0]}>
              <coneGeometry args={[4.6, 2.1, 4]} />
              <meshStandardMaterial color="#2a2733" roughness={0.72} />
            </mesh>
          </group>
        }
      />

      {/* 主石灯笼（支持 public/models/lantern.glb 热插拔替换） */}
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

      {/* 精细赏樱茶席：蛇目纹油纸和伞 + 内部竹骨 + 垂坠红毯长椅 + 抹茶茶壶茶杯 */}
      <group
        position={[3.5, teaY, 2.5]}
        rotation={[0, -0.38, 0]}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          onInteract([3.5, teaY + 1.2, 2.5], '坐下来喝杯樱花抹茶吧 🍵');
        }}
      >
        {/* 木长椅 */}
        <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.76, 0.08, 0.6]} />
          <meshStandardMaterial
            map={textures.woodPBR.map}
            normalMap={textures.woodPBR.normalMap}
            roughness={0.82}
          />
        </mesh>
        {/* 绯红茶席坐垫毯 + 前后垂坠布边 */}
        <mesh position={[0, 0.468, 0]} receiveShadow>
          <boxGeometry args={[1.56, 0.03, 0.56]} />
          <meshStandardMaterial color="#b83434" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.37, 0.285]}>
          <boxGeometry args={[1.56, 0.18, 0.02]} />
          <meshStandardMaterial color="#a62c2c" roughness={0.9} />
        </mesh>
        {[-0.68, 0.68].map((sx) => (
          <mesh key={sx} position={[sx, 0.21, 0]} castShadow>
            <boxGeometry args={[0.11, 0.42, 0.48]} />
            <meshStandardMaterial color="#6e442c" roughness={0.82} />
          </mesh>
        ))}

        {/* 漆木茶盘 + 陶土茶壶 + 两只抹茶杯 */}
        <group position={[-0.36, 0.495, 0.02]}>
          <mesh castShadow>
            <boxGeometry args={[0.38, 0.025, 0.26]} />
            <meshStandardMaterial color="#3b261d" roughness={0.42} />
          </mesh>
          <mesh position={[-0.07, 0.065, -0.02]} castShadow>
            <sphereGeometry args={[0.065, 12, 10]} />
            <meshStandardMaterial color="#3d3835" roughness={0.38} />
          </mesh>
          <mesh position={[0.08, 0.045, 0.03]} castShadow>
            <cylinderGeometry args={[0.032, 0.024, 0.06, 10]} />
            <meshStandardMaterial color="#e8dfd2" roughness={0.32} />
          </mesh>
          <mesh position={[0.08, 0.072, 0.03]}>
            <circleGeometry args={[0.028, 10]} />
            <meshStandardMaterial color="#68a848" roughness={0.25} />
          </mesh>
          <mesh position={[0.09, 0.045, -0.06]} castShadow>
            <cylinderGeometry args={[0.032, 0.024, 0.06, 10]} />
            <meshStandardMaterial color="#e8dfd2" roughness={0.32} />
          </mesh>
        </group>

        {/* 竹柄蛇目和伞 */}
        <group position={[0.82, 0, -0.22]}>
          <mesh position={[0, 1.08, 0]} castShadow>
            <cylinderGeometry args={[0.026, 0.032, 2.18, 10]} />
            <meshStandardMaterial color="#785032" roughness={0.78} />
          </mesh>
          {/* 24 棱油纸伞面（带蛇目白环与伞骨贴图） */}
          <mesh position={[0, 2.12, 0]} castShadow>
            <coneGeometry args={[1.22, 0.38, 24, 1, true]} />
            <meshStandardMaterial map={textures.umbrellaTex} roughness={0.62} side={THREE.DoubleSide} />
          </mesh>
          {/* 伞顶木帽 */}
          <mesh position={[0, 2.32, 0]}>
            <cylinderGeometry args={[0.04, 0.07, 0.06, 10]} />
            <meshStandardMaterial color="#3b261d" roughness={0.55} />
          </mesh>
          {/* 伞下竹骨撑杆 */}
          {Array.from({ length: 8 }, (_, k) => {
            const ang = (k / 8) * Math.PI * 2;
            return (
              <mesh
                key={k}
                position={[Math.cos(ang) * 0.28, 1.88, Math.sin(ang) * 0.28]}
                rotation={[Math.sin(ang) * 0.82, 0, -Math.cos(ang) * 0.82]}
              >
                <cylinderGeometry args={[0.008, 0.008, 0.62, 5]} />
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
            <cylinderGeometry args={[1, 1, 1, 12]} />
            <meshStandardMaterial
              map={textures.stonePBR.map}
              normalMap={textures.stonePBR.normalMap}
              normalScale={new THREE.Vector2(1.4, 1.4)}
              roughnessMap={textures.stonePBR.roughnessMap}
              roughness={0.84}
            />
          </mesh>
        );
      })}
    </group>
  );
}
