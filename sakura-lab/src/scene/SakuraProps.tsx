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
      pts.push(new THREE.Vector3(0, (1 - u * u) * 0.76 + 0.05, u * 2.52));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.1, 8, false);
  }, []);

  return (
    <group position={[x0, -0.05, streamZ(x0)]}>
      {[-0.9, 0.9].map((sx) => (
        <mesh key={sx} geometry={archBeamGeo} position={[sx, 0, 0]} castShadow={isMain}>
          <meshStandardMaterial color="#5c3a26" normalMap={textures.woodPBR.normalMap} roughness={0.82} />
        </mesh>
      ))}

      {[-2.58, 2.58].map((sz) => (
        <mesh key={sz} position={[0, 0.06, sz]} receiveShadow castShadow={isMain}>
          <boxGeometry args={[2.36, 0.34, 0.56]} />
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
          {/* 紧密铺设木板，消除宽黑缝 */}
          <mesh position={[0, p.by, p.bz]} rotation={[p.rotX, 0, 0]} castShadow={isMain} receiveShadow>
            <boxGeometry args={[2.16, 0.09, 0.255]} />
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
                  <boxGeometry args={[0.115, 0.86, 0.115]} />
                  <meshStandardMaterial color="#bc3a3a" normalMap={textures.woodPBR.normalMap} roughness={0.44} />
                </mesh>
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
                    <boxGeometry args={[0.082, 0.075, 0.31]} />
                    <meshStandardMaterial color="#bc3a3a" roughness={0.44} />
                  </mesh>
                  <mesh position={[sx, my + 0.36, mz]} rotation={[-ang, 0, 0]}>
                    <boxGeometry args={[0.056, 0.056, 0.31]} />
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

/** 一体化平滑上翘笠木明神鸟居（无分段拼接折痕 + 书法金字匾额） */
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

  // 连续弯曲挤出的一体化笠木屋檐（彻底消除方块拼接缝）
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
              normalScale={new THREE.Vector2(1.4, 1.4)}
              roughness={0.86}
            />
          </mesh>
        </group>
      ))}

      {/* 一体化平滑飞檐笠木 */}
      <mesh geometry={kasagiTopGeo} castShadow={isMain}>
        <meshStandardMaterial color="#2a2733" roughness={0.62} />
      </mesh>
      <mesh geometry={kasagiBotGeo} castShadow={isMain}>
        <meshStandardMaterial color="#bc3a3a" roughness={0.44} />
      </mesh>

      {/* 贯木横梁 */}
      <mesh position={[0, 2.98, 0]} castShadow={isMain}>
        <boxGeometry args={[3.6, 0.16, 0.2]} />
        <meshStandardMaterial color="#bc3a3a" roughness={0.44} />
      </mesh>

      {/* 书法金字匾额 */}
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

/** 镂空四柱火袋石灯笼（告别实心黄方块，配莲花台座与翘角顶盖） */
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
    normalScale: new THREE.Vector2(1.5, 1.5),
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
      {/* 基座 */}
      <mesh position={[0, 0.11, 0]} castShadow={hasLight} receiveShadow>
        <boxGeometry args={[0.68, 0.22, 0.68]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      {/* 莲花承台 */}
      <mesh position={[0, 0.26, 0]} castShadow={hasLight}>
        <cylinderGeometry args={[0.22, 0.28, 0.12, 8]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      {/* 石柱 */}
      <mesh position={[0, 0.66, 0]} castShadow={hasLight}>
        <cylinderGeometry args={[0.135, 0.16, 0.72, 12]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      {/* 中台 */}
      <mesh position={[0, 1.07, 0]} castShadow={hasLight}>
        <boxGeometry args={[0.56, 0.12, 0.56]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      {/* 镂空火袋：4 根角石柱 + 内部暖光灯芯 */}
      {[
        [-0.16, -0.16],
        [0.16, -0.16],
        [-0.16, 0.16],
        [0.16, 0.16],
      ].map(([cx, cz], idx) => (
        <mesh key={idx} position={[cx, 1.31, cz]} castShadow={hasLight}>
          <boxGeometry args={[0.075, 0.38, 0.075]} />
          <meshStandardMaterial {...stoneMatProps} />
        </mesh>
      ))}
      <mesh position={[0, 1.31, 0]}>
        <cylinderGeometry args={[0.095, 0.095, 0.24, 10]} />
        <meshStandardMaterial
          color="#fff4d2"
          emissive="#ffca6a"
          emissiveIntensity={lit * 2.4}
          toneMapped={false}
        />
      </mesh>
      {/* 宝盖顶与宝珠 */}
      <mesh position={[0, 1.66, 0]} rotation={[0, Math.PI / 4, 0]} castShadow={hasLight}>
        <coneGeometry args={[0.56, 0.36, 4]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      <mesh position={[0, 1.88, 0]}>
        <sphereGeometry args={[0.068, 10, 8]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      {hasLight && lit > 0.05 && (
        <pointLight position={[0, 1.35, 0]} color="#ffcb74" intensity={lit * 4.2} distance={11} decay={1.6} />
      )}
    </group>
  );
}

/** 精致入母屋神社正殿（替代原简易白盒，远看典雅庄重） */
function BuiltinShrine({ z, lit, textures }: { z: number; lit: number; textures: SceneTextureBundle }) {
  const y = getGroundH(0, z);
  return (
    <group position={[0, y, z]}>
      {/* 双层青苔石基坛 */}
      <mesh position={[0, 0.22, 0]} receiveShadow>
        <boxGeometry args={[7.4, 0.44, 5.4]} />
        <meshStandardMaterial map={textures.stonePBR.map} normalMap={textures.stonePBR.normalMap} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.56, 0]} receiveShadow>
        <boxGeometry args={[6.4, 0.28, 4.6]} />
        <meshStandardMaterial color="#4e3528" roughness={0.85} />
      </mesh>
      {/* 殿身白墙与朱红柱廊 */}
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
      {/* 暖光障子格栅门 */}
      <mesh position={[0, 1.65, 1.56]}>
        <boxGeometry args={[1.6, 1.75, 0.06]} />
        <meshStandardMaterial
          color="#fff4db"
          emissive="#ffcf7d"
          emissiveIntensity={0.35 + lit * 1.1}
          roughness={0.8}
        />
      </mesh>
      {/* 歇山式深灰瓦片大屋顶 + 金脊装饰 */}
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

  // 24 棱带放射褶皱起伏的油纸和伞几何体
  const pleatedUmbrellaGeo = useMemo(() => {
    const g = new THREE.ConeGeometry(1.22, 0.38, 48, 3, true);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const ang = Math.atan2(z, x);
      const pleat = Math.sin(ang * 24) * 0.018 * (r / 1.22);
      pos.setY(i, y + pleat);
    }
    g.computeVertexNormals();
    return g;
  }, []);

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
      {/* 主红拱桥（支持 public/models/bridge.glb 热插拔替换） */}
      <HotSwapSlot
        modelUrl="./models/bridge.glb"
        targetHeight={1.85}
        position={[0, -0.05, streamZ(0)]}
        onClick={(pt) => onInteract([pt.x, pt.y + 0.6, pt.z], '站在红拱桥上听溪水潺潺 🌉')}
        fallback={<BuiltinArchBridge x0={0} isMain textures={textures} />}
      />
      <BuiltinArchBridge x0={-18.5} textures={textures} />

      {/* 自然错落青苔参道石阶 + 两侧青苔压边矮石坎 */}
      {stoneSteps.map((st, i) => {
        const sy = getGroundH(st.offsetX, st.sz);
        return (
          <group key={i} position={[st.offsetX, sy + 0.03, st.sz]} rotation={[0, st.rotY, 0]}>
            <mesh receiveShadow castShadow>
              <boxGeometry args={[st.w, 0.13, st.d]} />
              <meshStandardMaterial
                map={textures.stonePBR.map}
                normalMap={textures.stonePBR.normalMap}
                normalScale={new THREE.Vector2(1.5, 1.5)}
                roughnessMap={textures.stonePBR.roughnessMap}
                roughness={0.9}
              />
            </mesh>
            {i % 2 === 0 &&
              [-1, 1].map((side) => (
                <mesh key={side} position={[side * (st.w * 0.54), 0.02, 0]} receiveShadow>
                  <boxGeometry args={[0.24, 0.16, st.d * 1.15]} />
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

      {/* 远景神社正殿（支持 public/models/shrine.glb 热插拔替换） */}
      <HotSwapSlot
        modelUrl="./models/shrine.glb"
        targetHeight={5.4}
        position={[0, getGroundH(0, -27.5), -27.5]}
        onClick={() => onInteract([0, getGroundH(0, -27.5) + 3.0, -27.5], '远方的樱花神社钟声悠扬 🔔')}
        fallback={<BuiltinShrine z={-27.5} lit={lit} textures={textures} />}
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

      {/* 精雕赏樱茶席：褶皱蛇目和伞 + 雕花石底座 + 垂坠红毯长椅 + 抹茶与三色花见团子 */}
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

        {/* 放大更清晰可见的漆木茶盘 + 陶壶 + 抹茶碗 + 三色花见团子 */}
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
          {/* 三色花见团子小碟 */}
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

        {/* 竹柄褶皱蛇目和伞 + 花岗岩石座 */}
        <group position={[0.82, 0, -0.22]}>
          <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.16, 0.2, 0.2, 10]} />
            <meshStandardMaterial map={textures.stonePBR.map} normalMap={textures.stonePBR.normalMap} roughness={0.88} />
          </mesh>
          <mesh position={[0, 1.12, 0]} castShadow>
            <cylinderGeometry args={[0.026, 0.032, 2.15, 10]} />
            <meshStandardMaterial color="#785032" roughness={0.78} />
          </mesh>
          <mesh geometry={pleatedUmbrellaGeo} position={[0, 2.14, 0]} castShadow>
            <meshStandardMaterial map={textures.umbrellaTex} roughness={0.62} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 2.34, 0]}>
            <cylinderGeometry args={[0.04, 0.072, 0.06, 10]} />
            <meshStandardMaterial color="#3b261d" roughness={0.55} />
          </mesh>
          {Array.from({ length: 8 }, (_, k) => {
            const ang = (k / 8) * Math.PI * 2;
            return (
              <mesh
                key={k}
                position={[Math.cos(ang) * 0.28, 1.9, Math.sin(ang) * 0.28]}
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
