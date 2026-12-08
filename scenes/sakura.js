/* scenes/sakura.js (v11) — 日式春日樱花溪谷（溪流游动锦鲤 + 水岸波纹圈 + 岸景樱花粉倒影 + 高精溪岸） */
(function (global) {
  'use strict';
  global.SCN = global.SCN || {};

  global.SCN.sakura = function (S, H) {
    const { T, PI, V, dm, toon, basic, bx, cyl, ball, cone, ao, addGlow, addLampPool, addWaterRing, addBoxObstacle, addCircleObstacle, mkNPC, mkFineTree, addMidgroundTreeRing, mkRiverWater, mkParticles, spawnPetalBurst, addSkyDome, addInfiniteGround, addDistantHills, addClouds, createSheep3D, PETAL_GEO, tex } = H;

    S.tgt.set(0.0, 2.0, 0.2);
    S.th = 0.5; S.ph = 1.15; S.dB = 20.4;
    S.todOverrides = { dusk: { sun: [0xffadc4, 0.90, [-13, 6.5, 9]], hs: 0xe6bce0, hg: 0xf0bcc8, hi: 0.72 } };

    addSkyDome({
      day:   { skyTop: 0x99d0fa, skyHor: 0xffebf2, skyBot: 0xf7dbe5, fog: 0xfce9f0, fogD: 0.0052 },
      dusk:  { skyTop: 0x8e7bc7, skyHor: 0xffb8c2, skyBot: 0xd9a3b4, fog: 0xf2bac8, fogD: 0.0064 },
      night: { skyTop: 0x161940, skyHor: 0x352c63, skyBot: 0x1a1c3d, fog: 0x2b2554, fogD: 0.008 }
    });
    addClouds(8, 22, 62, 501);
    addDistantHills(0xdcb8d2, 86, 18, 12, 26, 502);

    const streamZ = (x) => Math.sin(x * 0.14) * 1.5 - 0.6;
    const hFn = (x, z) => {
      const dz = Math.abs(z - streamZ(x));
      if (dz < 1.9) return -0.58 + (dz / 1.9) * 0.58;
      return Math.min(7.5, Math.pow(Math.max(0, dz - 1.9), 1.12) * 0.15) + 0.24 * Math.sin(x * 0.1) * Math.cos(z * 0.1);
    };

    addInfiniteGround({
      size: 280, heightFn: hFn, caustics: true,
      colorFn: (x, z, y) => (y < 0.02 ? 0xa8c7cf : (Math.sin(x * 0.55 + z * 0.55) > 0.28 ? 0xf7d2df : 0xa4d982))
    });

    mkRiverWater({ width: 4.5, length: 240, y: -0.1, streamZ, bankTint: 0xffb6d2 });

    const world = new T.Group();
    S.scene.add(world);

    const M = {
      red: toon(0xd94848, { rim: true }), redD: toon(0xb03232),
      wood: toon(0xc99668, { map: tex.wood, worldTex: 0.6 }), woodD: toon(0x8c5e3c, { map: tex.wood, worldTex: 0.6 }),
      stone: toon(0xc4c7cf, { map: tex.plaster, worldTex: 0.45 }), stoneD: toon(0x9ca1ad),
      gold: S.goldM, cream: toon(0xfff7ea, { map: tex.plaster, worldTex: 0.4 }), black: toon(0x2e2a38, { map: tex.roof, worldTex: 0.5 })
    };
    const sakPal = [0xff9ec0, 0xffb7cf, 0xffd1e0, 0xffeaf1, 0xffc4d8];

    // ===== #19 精雕流线花色锦鲤（红白大正三色/黄金锦鲤贴图 + 燕尾分叉尾鳍，10 条） =====
    const mkKoiTex = (kind) => {
      const c = document.createElement('canvas'); c.width = 128; c.height = 64;
      const g = c.getContext('2d');
      if (kind === 0) {
        g.fillStyle = '#fff9f2'; g.fillRect(0, 0, 128, 64);
        g.fillStyle = '#e8432e'; g.beginPath(); g.ellipse(38, 32, 22, 18, 0.2, 0, PI * 2); g.fill();
        g.beginPath(); g.ellipse(86, 30, 18, 16, -0.2, 0, PI * 2); g.fill();
      } else if (kind === 1) {
        g.fillStyle = '#ffb536'; g.fillRect(0, 0, 128, 64);
        g.fillStyle = '#ffe27a'; g.fillRect(0, 22, 128, 20);
      } else {
        g.fillStyle = '#fff9f2'; g.fillRect(0, 0, 128, 64);
        g.fillStyle = '#e8432e'; g.beginPath(); g.ellipse(46, 32, 20, 18, 0, 0, PI * 2); g.fill();
        g.fillStyle = '#242228'; g.beginPath(); g.ellipse(76, 28, 12, 11, 0.3, 0, PI * 2); g.fill();
      }
      g.fillStyle = '#181414'; g.beginPath(); g.arc(16, 28, 3.2, 0, PI * 2); g.fill();
      return new T.CanvasTexture(c);
    };
    const koiBodyGeo = (() => {
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const u = i / 12, y = (u - 0.5) * 0.34, r = Math.max(0.002, Math.sin(Math.pow(u, 0.72) * PI) * 0.068);
        pts.push(new T.Vector2(r, y));
      }
      const g = new T.LatheGeometry(pts, 12);
      g.rotateZ(-PI / 2); g.scale(1.0, 0.92, 0.72); g.computeVertexNormals(); return g;
    })();
    const koiTailGeo = (() => {
      const s = new T.Shape();
      s.moveTo(0, 0); s.quadraticCurveTo(-0.05, 0.05, -0.12, 0.08);
      s.quadraticCurveTo(-0.08, 0, -0.12, -0.08); s.quadraticCurveTo(-0.05, -0.05, 0, 0);
      return new T.ShapeGeometry(s, 3);
    })();
    const koiMats = [0, 1, 2].map((k) => toon(0xffffff, { map: mkKoiTex(k), rim: true }));
    const koiFinMats = [toon(0xfff5ec, { side: T.DoubleSide }), toon(0xffc95c, { side: T.DoubleSide }), toon(0xff6b52, { side: T.DoubleSide })];
    const koiList = [];
    for (let i = 0; i < 10; i++) {
      const kg = new T.Group(), km = koiMats[i % 3], fm = koiFinMats[i % 3];
      kg.add(new T.Mesh(koiBodyGeo, km));
      const tail = new T.Group(); tail.position.set(-0.16, 0, 0);
      tail.add(new T.Mesh(koiTailGeo, fm)); kg.add(tail);
      world.add(kg);
      koiList.push({ g: kg, tail, x: -13 + i * 2.9, dir: i % 2 ? 1 : -1, lane: ((i % 3) - 1) * 0.62, sp: 0.55 + (i % 4) * 0.13, ph: i * 1.25 });
    }
    S.anim.push((dt, t) => {
      for (const k of koiList) {
        k.x += k.dir * k.sp * dt;
        if (k.x > 14) k.dir = -1; else if (k.x < -14) k.dir = 1;
        const z = streamZ(k.x) + k.lane + Math.sin(t * 1.6 + k.ph) * 0.22;
        const dzdx = Math.cos(k.x * 0.14) * 1.5 * 0.14;
        k.g.position.set(k.x, -0.22, z);
        k.g.rotation.y = Math.atan2(-dzdx * k.dir, k.dir);
        k.tail.rotation.y = Math.sin(t * 10.5 + k.ph) * 0.45;
      }
    });

    // 溪中石块 + 入水波纹圈
    for (const [rx, lane] of [[-5.2, 0.65], [3.8, -0.75], [7.5, 0.45], [-9.2, -0.55]]) {
      const rz = streamZ(rx) + lane;
      ball(world, M.stoneD, rx, -0.14, rz, 1, true).scale.set(0.46, 0.22, 0.36);
      addWaterRing(world, rx, -0.08, rz, 0.68);
    }

    const R = H.rng(555);
    const pebIM = new T.InstancedMesh(new T.SphereGeometry(0.18, 7, 5), toon(0xffffff), 240);
    const pCols = [0x9eb2b8, 0xb8c2c7, 0x8799a1, 0xd4cfc7].map((c) => new T.Color(c));
    for (let i = 0; i < 240; i++) {
      const px = (R() - 0.5) * 90, dz = (R() - 0.5) * 3.6, pz = streamZ(px) + dz;
      dm.position.set(px, hFn(px, pz) + 0.04, pz);
      const sc = 0.6 + R() * 1.15; dm.scale.set(sc * 1.2, sc * 0.55, sc); dm.rotation.set(0, R() * 6, 0); dm.updateMatrix();
      pebIM.setMatrixAt(i, dm.matrix); pebIM.setColorAt(i, pCols[i % pCols.length]);
    }
    pebIM.instanceMatrix.needsUpdate = true; if (pebIM.instanceColor) pebIM.instanceColor.needsUpdate = true; pebIM.frustumCulled = false; world.add(pebIM);

    const addArchBridge = (bx0, isMain) => {
      const bridge = new T.Group(); bridge.position.set(bx0, -0.05, streamZ(bx0)); world.add(bridge);
      for (let i = 0; i < 13; i++) {
        const u = (i / 12) * 2 - 1, bz = u * 2.45, by = (1 - u * u) * 0.78 + 0.16;
        bx(bridge, M.wood, 0, by, bz, 2.05, 0.1, 0.36, isMain).rotation.x = -u * 0.42;
        if (i % 2 === 0) for (const sx of [-0.96, 0.96]) { bx(bridge, M.red, sx, by + 0.42, bz, 0.11, 0.82, 0.11, isMain); ball(bridge, M.gold, sx, by + 0.86, bz, 0.075, false); }
        if (i < 12) {
          const u2 = ((i + 1) / 12) * 2 - 1, bz2 = u2 * 2.45, by2 = (1 - u2 * u2) * 0.78 + 0.16, mz = (bz + bz2) / 2, my = (by + by2) / 2, ang = Math.atan2(by2 - by, bz2 - bz);
          for (const sx of [-0.96, 0.96]) { bx(bridge, M.red, sx, my + 0.72, mz, 0.08, 0.08, 0.48, isMain).rotation.x = -ang; bx(bridge, M.redD, sx, my + 0.36, mz, 0.06, 0.06, 0.48, false).rotation.x = -ang; }
        }
      }
      if (isMain) for (const sx of [-0.9, 0.9]) for (const sz of [-1.2, 1.2]) addWaterRing(bridge, sx, -0.03, sz, 0.55);
    };
    addArchBridge(0, true); addArchBridge(-18.5, false);

    for (let i = 0; i < 28; i++) { const sz = -3.4 - i * 0.95; bx(world, M.stone, 0, hFn(0, sz) + 0.04, sz, 1.95, 0.1, 0.74, false); }

    for (const tz of [-8.6, -17.5, -26.0]) {
      const ty = hFn(0, tz), torii = new T.Group(); torii.position.set(0, ty, tz); world.add(torii);
      ao(world, 0, tz, 3.8, 1.4, ty + 0.025);
      for (const sx of [-1.45, 1.45]) { cyl(torii, M.red, sx, 1.85, 0, 0.15, 3.7, false); cyl(torii, M.black, sx, 0.2, 0, 0.2, 0.4, false); }
      bx(torii, M.black, 0, 3.78, 0, 4.1, 0.18, 0.36, false); bx(torii, M.red, 0, 3.55, 0, 3.7, 0.14, 0.28, false);
      bx(torii, M.red, 0, 2.9, 0, 3.2, 0.14, 0.16, false); bx(torii, M.black, 0, 3.24, 0, 0.38, 0.56, 0.12, false);
      if (tz === -8.6) S.clickables.push({ mesh: torii, onClick: () => { spawnPetalBurst(V(0, ty + 3.2, tz), sakPal, 32); if (S.focus) S.focus(V(0, ty + 2.2, tz + 1.5), 16, 1.15, 1.5); if (global.SYD_AUDIO) global.SYD_AUDIO.chime(); if (global.sydBubbleSay) global.sydBubbleSay('穿过朱红鸟居许个心愿吧 ⛩️'); } });
    }

    const shrine = new T.Group(); shrine.position.set(0, hFn(0, -31.0), -31.0); world.add(shrine);
    bx(shrine, M.stoneD, 0, 0.25, 0, 6.2, 0.5, 4.8, false); bx(shrine, M.cream, 0, 1.8, 0, 5.2, 2.6, 3.8, false);
    for (const sx of [-2.4, -0.8, 0.8, 2.4]) cyl(shrine, M.red, sx, 1.8, 1.95, 0.14, 2.6, false);
    cone(shrine, M.black, 0, 4.1, 0, 4.6, 2.1, false).rotation.y = PI / 4;
    addGlow(shrine, 0, 2.2, 2.1, 2.4, 0xffcf7a, 0.65);

    for (const [pavX, pavZ, rot] of [[11.2, -11.5, -0.4], [-14.5, -14.5, 0.45]]) {
      const py = hFn(pavX, pavZ), pav = new T.Group(); pav.position.set(pavX, py, pavZ); pav.rotation.y = rot; world.add(pav);
      ao(world, pavX, pavZ, 4.5, 4.5, py + 0.03);
      bx(pav, M.stoneD, 0, 0.16, 0, 3.4, 0.32, 3.4, false);
      for (const [lx, lz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) cyl(pav, M.woodD, lx, 1.45, lz, 0.11, 2.5, false);
      cone(pav, M.black, 0, 3.35, 0, 2.85, 1.45, false).rotation.y = PI / 4; ball(pav, M.gold, 0, 4.12, 0, 0.14, false);
      addGlow(pav, 0, 2.1, 0, 1.6, 0xffcf7a, 0.55);
    }

    const addLantern = (x, z, noLight) => {
      const y = hFn(x, z), lg = new T.Group(); lg.position.set(x, y, z); world.add(lg);
      bx(lg, M.stoneD, 0, 0.12, 0, 0.65, 0.24, 0.65, !noLight); cyl(lg, M.stone, 0, 0.62, 0, 0.16, 0.82, !noLight);
      bx(lg, M.stoneD, 0, 1.08, 0, 0.56, 0.12, 0.56, false); bx(lg, H.lampMat, 0, 1.32, 0, 0.32, 0.36, 0.32, false);
      cone(lg, M.stoneD, 0, 1.66, 0, 0.52, 0.36, false); ball(lg, M.stone, 0, 1.88, 0, 0.09, false);
      ao(world, x, z, 1.0, 1.0, y + 0.025);
      if (!noLight) {
        const L = new T.PointLight(0xffca7a, 0, 10, 1.5); L.position.set(0, 1.32, 0); lg.add(L); S.lamps.push(L);
        addCircleObstacle(x, z, 0.42, 0.3);
        S.clickables.push({ mesh: lg, onClick: () => { spawnPetalBurst(V(x, y + 1.5, z), [0xffe08a, 0xffb7cf], 16); if (global.SYD_AUDIO) global.SYD_AUDIO.chime(); if (global.sydBubbleSay) global.sydBubbleSay('石灯笼暖暖的亮起来了 🏮'); } });
      }
      addGlow(lg, 0, 1.35, 0, 1.35, 0xffd280, 0.62);
      addLampPool(world, x, y + 0.03, z, 1.85, 0xffcf78, 0.36);
    };
    addLantern(-2.2, 2.2, false); addLantern(2.4, -2.9, false);
    for (const [lx, lz] of [[-2.1, -6.5], [2.1, -6.5], [-2.1, -13.5], [2.1, -13.5], [-2.1, -22.0], [2.1, -22.0], [7.8, 3.2], [-9.5, 3.6], [13.5, 4.2]]) addLantern(lx, lz, true);

    const bx0 = 3.2, bz0 = 2.3, by0 = hFn(bx0, bz0), bench = new T.Group();
    bench.position.set(bx0, by0, bz0); bench.rotation.y = -0.35; world.add(bench);
    bx(bench, M.wood, 0, 0.42, 0, 1.68, 0.09, 0.56, true); bx(bench, M.red, 0, 0.47, 0, 1.52, 0.025, 0.48, false);
    bx(bench, M.redD, -0.66, 0.21, 0, 0.12, 0.42, 0.46, true); bx(bench, M.redD, 0.66, 0.21, 0, 0.12, 0.42, 0.46, true);
    cyl(bench, M.wood, 0.85, 1.05, -0.25, 0.03, 2.1, true); cone(bench, M.red, 0.85, 2.1, -0.25, 1.15, 0.36, true); cone(bench, M.cream, 0.85, 2.28, -0.25, 0.22, 0.08, false);
    ao(world, bx0, bz0, 2.0, 1.0, by0 + 0.025); addBoxObstacle(bx0 - 1.0, bx0 + 1.1, bz0 - 0.5, bz0 + 0.5, 0.3);

    const coreTrees = [[-4.6, -2.8, 6.8, 71], [4.2, -3.2, 7.2, 72], [-5.4, 2.8, 5.8, 73], [5.5, 2.4, 6.1, 74], [-2.2, -5.8, 7.6, 75], [2.8, -6.2, 6.9, 76], [-8.5, -0.5, 6.2, 77]];
    for (const [tx, tz, th, sd] of coreTrees) mkFineTree(world, tx, hFn(tx, tz), tz, th, sd, { pal: sakPal, dense: 2, blob: 1.02 });

    const sakSpots = [];
    for (let i = 0; i < 95; i++) {
      const a = (i / 95) * PI * 2 + (R() - 0.5) * 0.22, rad = 11.5 + R() * 50.0, tx = Math.cos(a) * rad, tz = Math.sin(a) * rad;
      if (Math.abs(tz - streamZ(tx)) < 3.4 || (Math.abs(tx) < 2.6 && tz < -2.0 && tz > -34.0)) continue;
      sakSpots.push([tx, hFn(tx, tz), tz, 6.0 + R() * 2.6]);
    }
    addMidgroundTreeRing(world, sakSpots, sakPal, 588);

    mkParticles({
      geo: PETAL_GEO, mat: basic(0xffffff, { side: T.DoubleSide }), n: 160, pal: sakPal, seed: 707,
      spawn(p, i, init) {
        if (i < 50) { p.x = -24 + p.R() * 48; p.z = streamZ(p.x) + (p.R() - 0.5) * 2.8; p.y = -0.07; p.vx = 0.45 + p.R() * 0.35; p.vy = 0; p.s = 0.75 + p.R() * 0.45; p.rx = -PI / 2; }
        else { p.x = -16 + p.R() * 32; p.z = -16 + p.R() * 32; p.y = init ? 0.4 + p.R() * 8 : 6.8 + p.R() * 3.5; p.vy = -(0.4 + p.R() * 0.42); p.vx = 0.32 + p.R() * 0.32; p.s = 0.68 + p.R() * 0.6; }
      },
      step(p, dt, t, i) {
        if (i < 50) { p.x += p.vx * dt; if (p.x > 26) p.x = -26; p.z = streamZ(p.x) + Math.sin(t + p.ph) * 0.6; p.ry += dt * 0.8; }
        else { p.y += p.vy * dt; p.x += (p.vx + Math.sin(t * 1.5 + p.ph) * 0.38) * dt; p.z += Math.cos(t * 1.2 + p.ph) * 0.28 * dt; p.rx += dt * 2.1; p.ry += dt * 1.6; if (p.y < -0.08) this.spawn(p, i, false); }
      }
    });


    // #18 红拱桥下游天然青石汀步石（附带入水波纹圈）+ 摇曳翠竹丛
    for (let i = 0; i < 6; i++) {
      const sx = 5.6 + (i % 2 ? 0.28 : -0.22), sz = streamZ(5.6) - 1.5 + i * 0.60;
      cyl(world, M.stoneD, sx, -0.10, sz, 0.30, 0.16, true).scale.set(1.15, 1, 0.88);
      addWaterRing(world, sx, -0.08, sz, 0.48);
    }
    const bamM = toon(0x4ea358, { rim: true }), bamL = toon(0x6ec96b, { side: T.DoubleSide });
    for (const [bx0, bz0] of [[-3.6, 2.2], [8.8, -9.2], [-11.5, -11.5]]) {
      const by0 = hFn(bx0, bz0);
      for (let k = 0; k < 5; k++) {
        const px = bx0 + (k - 2) * 0.24, pz = bz0 + (k % 2 ? 0.22 : -0.18), h = 3.8 + (k % 3) * 0.85;
        const stalk = cyl(world, bamM, px, by0 + h * 0.5, pz, 0.048, h, true);
        stalk.rotation.z = (k - 2) * 0.04;
        for (let lf = 0; lf < 3; lf++) bx(world, bamL, px + (lf - 1) * 0.22, by0 + h - 0.5 - lf * 0.4, pz, 0.42, 0.02, 0.11, false).rotation.z = 0.35;
      }
    }

    // #20 主鸟居注连绳与白色锯齿纸垂 + 参道绘马许愿木牌架
    const ty0 = hFn(0, -8.6);
    const shimeC = new T.CatmullRomCurve3([V(-1.35, ty0 + 2.86, -8.52), V(0, ty0 + 2.62, -8.46), V(1.35, ty0 + 2.86, -8.52)]);
    world.add(new T.Mesh(new T.TubeGeometry(shimeC, 12, 0.075, 7, false), toon(0xd6b476)));
    for (const sx of [-0.68, -0.22, 0.22, 0.68]) bx(world, M.cream, sx, ty0 + 2.54, -8.45, 0.08, 0.26, 0.02, false).rotation.z = sx > 0 ? 0.16 : -0.16;

    const ema = new T.Group(); ema.position.set(2.45, hFn(2.45, -5.8), -5.8); ema.rotation.y = -0.35; world.add(ema);
    cyl(ema, M.woodD, -0.78, 0.85, 0, 0.055, 1.7, true); cyl(ema, M.woodD, 0.78, 0.85, 0, 0.055, 1.7, true);
    bx(ema, M.black, 0, 1.75, 0, 1.95, 0.12, 0.46, true);
    const emaCols = [0xf7d694, 0xffb7cf, 0xa8d8ff, 0xfff2cc];
    for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) bx(ema, toon(emaCols[(r * 6 + c) % 4]), -0.60 + c * 0.24, 1.32 - r * 0.34, 0.04, 0.16, 0.20, 0.025, false);
    addCircleObstacle(2.45, -5.8, 0.9, 0.25);

    // 赏樱和服游人（红拱桥漫步、绘马架许愿、樱花树下拍照）
    mkNPC(world, { mode: 'walk', speed: 0.78, path: [[0, -6.5], [0, 2.8], [0, -6.5]], u0: 0.42, top: 0xff9ec4, outfit: 'kimono', obi: 0xd94848, hair: 0x261d1c, hairStyle: 'bun', getH: (x, z) => { const u = (z - streamZ(0)) / 2.45; return Math.abs(u) < 1 ? (1 - u * u) * 0.78 + 0.18 : hFn(x, z); } });
    mkNPC(world, { mode: 'stand', x: 1.95, z: -4.9, rotY: 2.5, top: 0x98b5e8, outfit: 'kimono', obi: 0xf2c06b, hair: 0x2b2220, hairStyle: 'bun' });
    mkNPC(world, { mode: 'photo', x: -3.2, z: 2.4, rotY: 2.6, top: 0x5c6f94, bot: 0x363b4a, hair: 0x26201e, prop: 'camera' });

    createSheep3D({ sceneKey: 'sakura', sheepSpawn: [0.2, hFn(0.2, 3.0), 3.0], sheepScale: 1.0, getHeight: hFn, isWalkable: (x, z) => Math.hypot(x, z) < 9.2 && Math.abs(z - streamZ(x)) > 1.85 });
  };
})(window);
