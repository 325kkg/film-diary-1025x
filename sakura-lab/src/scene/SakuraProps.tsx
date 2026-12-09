import { useMemo } from 'react';
import * as THREE from 'three';
import type { TimeOfDay } from '../types';
import type { SceneTextureBundle } from './textures';
import { HotSwapSlot } from './GlbSlot';
import { getGroundH, streamZ } from './terrain';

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
    return Array.from({ length: 13 }, (_, i) => {
      const u = (i / 12) * 2 - 1;
      return {
        u,
        bz: u * 2.45,
        by: (1 - u * u) * 0.78 + 0.16,
        rotX: -u * 0.42,
        hasPost: i % 2 === 0,
      };
    });
  }, []);

  return (
    <group position={[x0, -0.05, streamZ(x0)]}>
      {planks.map((p, i) => (
        <group key={i}>
          <mesh position={[0, p.by, p.bz]} rotation={[p.rotX, 0, 0]} castShadow={isMain} receiveShadow>
            <boxGeometry args={[2.08, 0.1, 0.38]} />
            <meshStandardMaterial
              map={textures.woodPBR.map}
              normalMap={textures.woodPBR.normalMap}
              roughnessMap={textures.woodPBR.roughnessMap}
              roughness={0.82}
            />
          </mesh>
          {p.hasPost &&
            [-0.96, 0.96].map((sx) => (
              <group key={sx} position={[sx, p.by, p.bz]}>
                <mesh position={[0, 0.42, 0]} castShadow={isMain}>
                  <boxGeometry args={[0.11, 0.84, 0.11]} />
                  <meshStandardMaterial color="#d94848" normalMap={textures.woodPBR.normalMap} roughness={0.48} />
                </mesh>
                <mesh position={[0, 0.87, 0]}>
                  <sphereGeometry args={[0.075, 10, 8]} />
                  <meshStandardMaterial color="#e6ba52" roughness={0.25} metalness={0.78} />
                </mesh>
              </group>
            ))}
          {i < planks.length - 1 &&
            [-0.96, 0.96].map((sx) => {
              const nx = planks[i + 1];
              const mz = (p.bz + nx.bz) / 2;
              const my = (p.by + nx.by) / 2;
              const ang = Math.atan2(nx.by - p.by, nx.bz - p.bz);
              return (
                <group key={sx}>
                  <mesh position={[sx, my + 0.72, mz]} rotation={[-ang, 0, 0]} castShadow={isMain}>
                    <boxGeometry args={[0.08, 0.08, 0.48]} />
                    <meshStandardMaterial color="#d94848" roughness={0.48} />
                  </mesh>
                  <mesh position={[sx, my + 0.36, mz]} rotation={[-ang, 0, 0]}>
                    <boxGeometry args={[0.06, 0.06, 0.48]} />
                    <meshStandardMaterial color="#b03232" roughness={0.55} />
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
      new THREE.Vector3(-1.35, 2.86, 0.12),
      new THREE.Vector3(0, 2.6, 0.18),
      new THREE.Vector3(1.35, 2.86, 0.12),
    ]);
    return new THREE.TubeGeometry(curve, 14, 0.075, 7, false);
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
      {[-1.45, 1.45].map((sx) => (
        <group key={sx}>
          <mesh position={[sx, 1.85, 0]} castShadow={isMain}>
            <cylinderGeometry args={[0.14, 0.16, 3.7, 14]} />
            <meshStandardMaterial color="#d94848" normalMap={textures.woodPBR.normalMap} roughness={0.46} />
          </mesh>
          <mesh position={[sx, 0.2, 0]}>
            <cylinderGeometry args={[0.2, 0.22, 0.4, 14]} />
            <meshStandardMaterial map={textures.stonePBR.map} normalMap={textures.stonePBR.normalMap} roughness={0.85} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 3.78, 0]} castShadow={isMain}>
        <boxGeometry args={[4.15, 0.18, 0.38]} />
        <meshStandardMaterial color="#2e2a38" roughness={0.68} />
      </mesh>
      <mesh position={[0, 3.55, 0]} castShadow={isMain}>
        <boxGeometry args={[3.7, 0.15, 0.28]} />
        <meshStandardMaterial color="#d94848" roughness={0.46} />
      </mesh>
      <mesh position={[0, 2.9, 0]} castShadow={isMain}>
        <boxGeometry args={[3.2, 0.14, 0.18]} />
        <meshStandardMaterial color="#d94848" roughness={0.46} />
      </mesh>
      <mesh position={[0, 3.24, 0]}>
        <boxGeometry args={[0.38, 0.56, 0.12]} />
        <meshStandardMaterial color="#2e2a38" roughness={0.6} />
      </mesh>
      {isMain && (
        <>
          <mesh geometry={shimeGeo}>
            <meshStandardMaterial color="#d8b578" roughness={0.9} />
          </mesh>
          {[-0.68, -0.22, 0.22, 0.68].map((sx) => (
            <mesh key={sx} position={[sx, 2.52, 0.2]} rotation={[0, 0, sx > 0 ? 0.15 : -0.15]}>
              <boxGeometry args={[0.08, 0.26, 0.02]} />
              <meshStandardMaterial color="#fff9f0" roughness={0.9} />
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
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: textures.stonePBR.roughnessMap,
    roughness: 0.9,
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
      <mesh position={[0, 0.12, 0]} castShadow={hasLight}>
        <boxGeometry args={[0.66, 0.24, 0.66]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      <mesh position={[0, 0.62, 0]} castShadow={hasLight}>
        <cylinderGeometry args={[0.15, 0.17, 0.82, 12]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      <mesh position={[0, 1.08, 0]}>
        <boxGeometry args={[0.56, 0.12, 0.56]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      <mesh position={[0, 1.32, 0]}>
        <boxGeometry args={[0.3, 0.36, 0.3]} />
        <meshStandardMaterial
          color="#fff4d2"
          emissive="#ffca6a"
          emissiveIntensity={lit * 2.2}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 1.66, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.52, 0.36, 4]} />
        <meshStandardMaterial {...stoneMatProps} />
      </mesh>
      {hasLight && lit > 0.05 && (
        <pointLight position={[0, 1.35, 0]} color="#ffcb74" intensity={lit * 4.0} distance={11} decay={1.6} />
      )}
    </group>
  );
}

export function SakuraProps({ tod, textures, onInteract }: SakuraPropsProps) {
  const lit = tod === 'night' ? 1 : tod === 'dusk' ? 0.55 : 0.08;
  const stoneSteps = useMemo(() => Array.from({ length: 24 }, (_, i) => -3.4 - i * 0.95), []);
  const emaCols = ['#f7d694', '#ffb7cf', '#a8d8ff', '#fff2cc'];

  const toriiY = getGroundH(0, -8.6);
  const shrineY = getGroundH(0, -31);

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

      {/* 青苔参道石阶 */}
      {stoneSteps.map((sz, i) => (
        <mesh key={i} position={[0, getGroundH(0, sz) + 0.04, sz]} receiveShadow>
          <boxGeometry args={[1.95, 0.1, 0.74]} />
          <meshStandardMaterial
            map={textures.stonePBR.map}
            normalMap={textures.stonePBR.normalMap}
            roughnessMap={textures.stonePBR.roughnessMap}
            roughness={0.9}
          />
        </mesh>
      ))}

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
              <meshStandardMaterial color="#2e2a38" roughness={0.75} />
            </mesh>
          </group>
        }
      />

      {/* 主石灯笼（支持 public/models/lantern.glb 热插拔替换） */}
      {[
        { x: -2.2, z: 2.2, msg: '石灯笼暖暖地亮起来了 🏮' },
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

      {/* 赏樱红伞茶席长椅 */}
      <group
        position={[3.2, getGroundH(3.2, 2.3), 2.3]}
        rotation={[0, -0.35, 0]}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          onInteract([3.2, getGroundH(3.2, 2.3) + 1.2, 2.3], '坐下来喝杯樱花抹茶吧 🍵');
        }}
      >
        <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.7, 0.09, 0.56]} />
          <meshStandardMaterial
            map={textures.woodPBR.map}
            normalMap={textures.woodPBR.normalMap}
            roughness={0.8}
          />
        </mesh>
        <mesh position={[0, 0.47, 0]}>
          <boxGeometry args={[1.52, 0.03, 0.48]} />
          <meshStandardMaterial color="#d94848" roughness={0.7} />
        </mesh>
        {[-0.66, 0.66].map((sx) => (
          <mesh key={sx} position={[sx, 0.21, 0]} castShadow>
            <boxGeometry args={[0.12, 0.42, 0.46]} />
            <meshStandardMaterial color="#b03232" roughness={0.75} />
          </mesh>
        ))}
        <mesh position={[0.85, 1.05, -0.25]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 2.1, 8]} />
          <meshStandardMaterial color="#8c5e3c" roughness={0.8} />
        </mesh>
        <mesh position={[0.85, 2.1, -0.25]} castShadow>
          <coneGeometry args={[1.18, 0.36, 16]} />
          <meshStandardMaterial color="#d94848" roughness={0.55} />
        </mesh>
      </group>

      {/* 绘马许愿木牌架 */}
      <group
        position={[2.45, getGroundH(2.45, -5.8), -5.8]}
        rotation={[0, -0.35, 0]}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          onInteract([2.45, getGroundH(2.45, -5.8) + 1.4, -5.8], '挂上一枚写满心愿的绘马 ✨', [0xf7d694, 0xffb7cf]);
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
          <meshStandardMaterial color="#2e2a38" roughness={0.75} />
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
              roughnessMap={textures.stonePBR.roughnessMap}
              roughness={0.85}
            />
          </mesh>
        );
      })}
    </group>
  );
}
