import { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { PetalBurstEvent } from '../types';
import { getGroundH, makeRng, streamZ } from './terrain';

const SAKURA_COLORS = ['#ff9ec0', '#ffb7cf', '#ffd1e0', '#ffeaf1', '#ffc4d8'];

function buildBlossomGeo() {
  const P: number[] = [];
  const N: number[] = [];
  const eu = new THREE.Euler();
  const florets = [
    { ox: 0, oy: 0.14, oz: 0, rx: 0.2, rz: 0.1, s: 0.72 },
    { ox: 0.34, oy: -0.08, oz: 0.22, rx: 0.8, rz: -0.4, s: 0.64 },
    { ox: -0.32, oy: -0.1, oz: 0.24, rx: 0.7, rz: 0.5, s: 0.62 },
  ];
  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const ab = b.clone().sub(a);
    const ac = c.clone().sub(a);
    const n = ab.cross(ac).normalize();
    P.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    N.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
  };
  for (const fl of florets) {
    eu.set(fl.rx, 0, fl.rz);
    const base = new THREE.Vector3(fl.ox, fl.oy - 0.12 * fl.s, fl.oz);
    for (let k = 0; k < 5; k++) {
      const a0 = (k / 5) * Math.PI * 2;
      const a1 = ((k + 0.48) / 5) * Math.PI * 2;
      const a2 = ((k + 0.96) / 5) * Math.PI * 2;
      const off = new THREE.Vector3(fl.ox, fl.oy, fl.oz);
      const p0 = new THREE.Vector3(Math.cos(a0) * 0.44 * fl.s, 0.26 * fl.s, Math.sin(a0) * 0.44 * fl.s).applyEuler(eu).add(off);
      const p1 = new THREE.Vector3(Math.cos(a1) * 0.74 * fl.s, 0.45 * fl.s, Math.sin(a1) * 0.74 * fl.s).applyEuler(eu).add(off);
      const p2 = new THREE.Vector3(Math.cos(a2) * 0.44 * fl.s, 0.26 * fl.s, Math.sin(a2) * 0.44 * fl.s).applyEuler(eu).add(off);
      pushTri(base, p0, p1);
      pushTri(base, p1, p2);
    }
  }
  const SN: number[] = [];
  for (let i = 0; i < P.length; i += 3) {
    const v = new THREE.Vector3(P[i], P[i + 1] + 0.18, P[i + 2]).normalize();
    SN.push(v.x * 0.72 + N[i] * 0.28, v.y * 0.72 + N[i + 1] * 0.28, v.z * 0.72 + N[i + 2] * 0.28);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(SN, 3));
  return g;
}

function buildPetalGeo() {
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.09);
  sh.quadraticCurveTo(0.085, -0.02, 0.055, 0.065);
  sh.quadraticCurveTo(0, 0.11, -0.055, 0.065);
  sh.quadraticCurveTo(-0.085, -0.02, 0, -0.09);
  const g = new THREE.ShapeGeometry(sh, 4);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, x * x * 3.2 - y * y * 1.4);
  }
  g.computeVertexNormals();
  return g;
}

interface SakuraTreesProps {
  burstEvent: PetalBurstEvent | null;
  onTreeClick: (pos: [number, number, number]) => void;
}

export function SakuraTrees({ burstEvent, onTreeClick }: SakuraTreesProps) {
  const blossomGeo = useMemo(() => buildBlossomGeo(), []);
  const petalGeo = useMemo(() => buildPetalGeo(), []);

  // 近景 8 棵主樱花树 + 中远景 58 棵樱花林
  const { trunkMatrices, crownEntries } = useMemo(() => {
    const rng = makeRng(707);
    const core: [number, number, number][] = [
      [-4.6, -2.8, 6.8],
      [4.2, -3.2, 7.2],
      [-5.4, 2.8, 5.8],
      [5.5, 2.4, 6.1],
      [-2.2, -5.8, 7.6],
      [2.8, -6.2, 6.9],
      [-8.5, -0.5, 6.2],
      [8.4, -1.6, 6.4],
    ];
    const all: [number, number, number][] = [...core];
    for (let i = 0; i < 58; i++) {
      const a = (i / 58) * Math.PI * 2 + (rng() - 0.5) * 0.24;
      const rad = 11.5 + rng() * 38;
      const tx = Math.cos(a) * rad;
      const tz = Math.sin(a) * rad;
      if (Math.abs(tz - streamZ(tx)) < 3.4 || (Math.abs(tx) < 2.6 && tz < -2 && tz > -34)) continue;
      all.push([tx, tz, 5.8 + rng() * 2.4]);
    }

    const tMats: THREE.Matrix4[] = [];
    const cEntries: { mat: THREE.Matrix4; color: THREE.Color }[] = [];
    const pal = SAKURA_COLORS.map((c) => new THREE.Color(c));
    const dm = new THREE.Object3D();

    all.forEach(([tx, tz, ht], idx) => {
      const ty = getGroundH(tx, tz);
      const isCore = idx < core.length;
      const sc = ht / 6.2;

      // 树干
      dm.position.set(tx, ty + ht * 0.3, tz);
      dm.rotation.set((rng() - 0.5) * 0.1, rng() * Math.PI * 2, (rng() - 0.5) * 0.1);
      dm.scale.set(0.24 * sc, ht * 0.62, 0.24 * sc);
      dm.updateMatrix();
      tMats.push(dm.matrix.clone());

      // 细花叶簇（纯 5 瓣星状簇，通透不显圆球）
      const clusters = isCore ? 48 : 22;
      for (let k = 0; k < clusters; k++) {
        const ang = rng() * Math.PI * 2;
        const r = Math.pow(rng(), 0.55) * 2.55 * sc;
        const cy = ty + ht * 0.55 + (rng() - 0.25) * 2.1 * sc;
        const sz = (0.48 + rng() * 0.34) * sc;
        dm.position.set(tx + Math.cos(ang) * r, cy, tz + Math.sin(ang) * r);
        dm.rotation.set(rng() * 6.28, rng() * 6.28, rng() * 6.28);
        dm.scale.setScalar(sz);
        dm.updateMatrix();
        cEntries.push({ mat: dm.matrix.clone(), color: pal[(idx + k) % pal.length] });
      }
    });

    return { trunkMatrices: tMats, crownEntries: cEntries };
  }, []);

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const crownRef = useRef<THREE.InstancedMesh>(null);
  const driftRef = useRef<THREE.InstancedMesh>(null);
  const burstRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (trunkRef.current) {
      trunkMatrices.forEach((m, i) => trunkRef.current!.setMatrixAt(i, m));
      trunkRef.current.instanceMatrix.needsUpdate = true;
    }
    if (crownRef.current) {
      crownEntries.forEach((c, i) => {
        crownRef.current!.setMatrixAt(i, c.mat);
        crownRef.current!.setColorAt(i, c.color);
      });
      crownRef.current.instanceMatrix.needsUpdate = true;
      if (crownRef.current.instanceColor) crownRef.current.instanceColor.needsUpdate = true;
    }
  }, [trunkMatrices, crownEntries]);

  // 飘落花瓣 + 溪面漂浮花瓣
  const driftData = useMemo(() => {
    const rng = makeRng(808);
    return Array.from({ length: 150 }, (_, i) => {
      const onWater = i < 45;
      const x = onWater ? -22 + rng() * 44 : -16 + rng() * 32;
      const z = onWater ? streamZ(x) + (rng() - 0.5) * 2.6 : -16 + rng() * 32;
      return {
        onWater,
        x,
        y: onWater ? -0.06 : 0.4 + rng() * 8,
        z,
        vx: onWater ? 0.42 + rng() * 0.3 : 0.28 + rng() * 0.28,
        vy: onWater ? 0 : -(0.38 + rng() * 0.38),
        rx: onWater ? -Math.PI / 2 : rng() * 6.28,
        ry: rng() * 6.28,
        ph: rng() * 6.28,
        s: 0.65 + rng() * 0.55,
      };
    });
  }, []);

  useEffect(() => {
    if (!driftRef.current) return;
    const pal = SAKURA_COLORS.map((c) => new THREE.Color(c));
    for (let i = 0; i < driftData.length; i++) {
      driftRef.current.setColorAt(i, pal[i % pal.length]);
    }
    if (driftRef.current.instanceColor) driftRef.current.instanceColor.needsUpdate = true;
  }, [driftData]);

  // 点击爆发花瓣池
  const BURST_N = 96;
  const burstPool = useRef(
    Array.from({ length: BURST_N }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      ph: 0,
      s: 1,
      life: 0,
      max: 2.8,
    }))
  );
  const burstPtr = useRef(0);

  useEffect(() => {
    if (!burstEvent || !burstRef.current) return;
    const cols = (burstEvent.colors || [0xff9ec0, 0xffb7cf, 0xffd1e0, 0xffeaf1]).map((c) => new THREE.Color(c));
    const count = Math.min(burstEvent.count || 28, BURST_N);
    const [ox, oy, oz] = burstEvent.origin;
    for (let i = 0; i < count; i++) {
      const idx = burstPtr.current;
      burstPtr.current = (burstPtr.current + 1) % BURST_N;
      const b = burstPool.current[idx];
      b.active = true;
      b.x = ox + (Math.random() - 0.5) * 2.0;
      b.y = oy + (Math.random() - 0.3) * 1.2;
      b.z = oz + (Math.random() - 0.5) * 2.0;
      b.vx = (Math.random() - 0.35) * 1.0;
      b.vy = -(0.45 + Math.random() * 0.65);
      b.vz = (Math.random() - 0.5) * 1.0;
      b.rx = Math.random() * 6.28;
      b.ry = Math.random() * 6.28;
      b.ph = Math.random() * 6.28;
      b.s = 0.75 + Math.random() * 0.65;
      b.life = 0;
      b.max = 2.6 + Math.random() * 1.2;
      burstRef.current.setColorAt(idx, cols[i % cols.length]);
    }
    if (burstRef.current.instanceColor) burstRef.current.instanceColor.needsUpdate = true;
  }, [burstEvent]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const zeroMat = useMemo(() => new THREE.Matrix4().makeScale(0, 0, 0), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (driftRef.current) {
      driftData.forEach((p, i) => {
        if (p.onWater) {
          p.x += p.vx * dt;
          if (p.x > 24) p.x = -24;
          p.z = streamZ(p.x) + Math.sin(t + p.ph) * 0.65;
          p.ry += dt * 0.8;
        } else {
          p.y += p.vy * dt;
          p.x += (p.vx + Math.sin(t * 1.5 + p.ph) * 0.35) * dt;
          p.z += Math.cos(t * 1.2 + p.ph) * 0.25 * dt;
          p.rx += dt * 2.0;
          p.ry += dt * 1.5;
          if (p.y < -0.05) {
            p.y = 7.2 + (i % 4) * 0.8;
            p.x = -16 + ((i * 7.3) % 32);
          }
        }
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx, p.ry, 0);
        dummy.scale.setScalar(p.s);
        dummy.updateMatrix();
        driftRef.current!.setMatrixAt(i, dummy.matrix);
      });
      driftRef.current.instanceMatrix.needsUpdate = true;
    }

    if (burstRef.current) {
      let any = false;
      burstPool.current.forEach((b, i) => {
        if (!b.active) {
          burstRef.current!.setMatrixAt(i, zeroMat);
          return;
        }
        any = true;
        b.life += dt;
        b.x += (b.vx + Math.sin(t * 2.2 + b.ph) * 0.35) * dt;
        b.y += b.vy * dt;
        b.z += (b.vz + Math.cos(t * 1.8 + b.ph) * 0.25) * dt;
        const fade = b.life > b.max * 0.75 ? Math.max(0, 1 - (b.life - b.max * 0.75) / (b.max * 0.25)) : 1;
        if (b.life >= b.max || b.y < 0.02 || fade <= 0.02) {
          b.active = false;
          burstRef.current!.setMatrixAt(i, zeroMat);
        } else {
          dummy.position.set(b.x, b.y, b.z);
          dummy.rotation.set(b.rx + b.life * 2.5, b.ry + b.life * 1.8, Math.sin(t * 3 + b.ph) * 0.5);
          dummy.scale.setScalar(b.s * fade);
          dummy.updateMatrix();
          burstRef.current!.setMatrixAt(i, dummy.matrix);
        }
      });
      if (any) burstRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const handleCrownClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    onTreeClick([e.point.x, e.point.y, e.point.z]);
  };

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, trunkMatrices.length]} castShadow receiveShadow>
        <cylinderGeometry args={[0.45, 0.85, 1, 8]} />
        <meshStandardMaterial color="#5c3e32" roughness={0.92} />
      </instancedMesh>

      <instancedMesh
        ref={crownRef}
        args={[blossomGeo, undefined, crownEntries.length]}
        castShadow
        receiveShadow
        onClick={handleCrownClick}
      >
        <meshStandardMaterial roughness={0.78} side={THREE.DoubleSide} />
      </instancedMesh>

      <instancedMesh ref={driftRef} args={[petalGeo, undefined, driftData.length]} frustumCulled={false}>
        <meshBasicMaterial side={THREE.DoubleSide} />
      </instancedMesh>

      <instancedMesh ref={burstRef} args={[petalGeo, undefined, BURST_N]} frustumCulled={false}>
        <meshBasicMaterial side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
}
