/* scenes/meadow.js (v11) — 田园牧场花海（五瓣小雏菊花海 + 弯叶 GPU 草丛 + 蒲公英绒毛 + 彩蛋特写） */
(function (global) {
  'use strict';
  global.SCN = global.SCN || {};

  global.SCN.meadow = function (S, H) {
    const { T, PI, V, dm, FLOWER_GEO, toon, basic, bx, cyl, ball, cone, ao, addBoxObstacle, mkFineTree, mkNPC, addMidgroundTreeRing, mkLampPost, mkParticles, spawnPetalBurst, addSkyDome, addInfiniteGround, addDistantHills, addClouds, createSheep3D, PETAL_GEO, tex } = H;

    S.tgt.set(0.0, 2.1, 0.2);
    S.th = 0.45; S.ph = 1.16; S.dB = 20.2;

    addSkyDome({
      day:   { skyTop: 0x7bc3f5, skyHor: 0xf4f9ea, skyBot: 0xd2ebaa, fog: 0xe6f3da, fogD: 0.005 },
      dusk:  { skyTop: 0x8f82cc, skyHor: 0xffc69e, skyBot: 0xd1b398, fog: 0xf0c6ac, fogD: 0.0064 },
      night: { skyTop: 0x131942, skyHor: 0x29336e, skyBot: 0x172145, fog: 0x222c5c, fogD: 0.008 }
    });
    addClouds(8, 22, 64, 303);
    addDistantHills(0x8ec774, 84, 18, 10, 24, 304);

    const roadX = (z) => -0.6 + Math.sin(z * 0.14) * 2.8;
    const hFn = (x, z) => {
      const hill = 1.25 * Math.exp(-((x + 1.5) * (x + 1.5) + (z + 2.3) * (z + 2.3)) / 36);
      const backHill = 3.8 * Math.exp(-((x - 14) * (x - 14) + (z + 22) * (z + 22)) / 240);
      const leftHill = 3.4 * Math.exp(-((x + 22) * (x + 22) + (z + 16) * (z + 16)) / 220);
      const farHill = 4.2 * Math.exp(-((x + 4) * (x + 4) + (z + 44) * (z + 44)) / 320);
      return hill + backHill + leftHill + farHill + 0.3 * Math.sin(x * 0.09) * Math.cos(z * 0.09);
    };

    addInfiniteGround({
      size: 280, heightFn: hFn,
      colorFn: (x, z, y) => {
        if (Math.abs(x - roadX(z)) < 1.25 && z > 1.5 && z < 56) return 0xe3cfad;
        if (y > 3.2) return 0x84c75c;
        return Math.sin(x * 0.12 + z * 0.1) > 0.1 ? 0x9cd86a : 0x8ece5e;
      }
    });

    const world = new T.Group();
    S.scene.add(world);

    const M = {
      wood: toon(0xc98a52, { map: tex.wood, worldTex: 0.65 }), woodD: toon(0x966035, { map: tex.wood, worldTex: 0.65 }), fence: toon(0xfaf4e6),
      red: toon(0xeb5b5b, { rim: true }), white: toon(0xfffaf0), cream: toon(0xf6ecd8, { map: tex.plaster, worldTex: 0.4 }),
      roof: toon(0xd46a4e, { map: tex.roof, worldTex: 0.5 }), basket: toon(0xd99e57), apple: toon(0xe84848), lemon: toon(0xffd24c),
      tea: toon(0x88c9e8), book: toon(0x6e8ee0), vine: toon(0x52ad5e), rose: toon(0xff8fab)
    };

    const greenPal = [0x4fa348, 0x67bf57, 0x82d466, 0x9be074, 0x72c95e];
    mkFineTree(world, -1.5, hFn(-1.5, -2.3), -2.3, 7.6, 51, { pal: greenPal, dense: 2, blob: 1.08, trunk: 1.25 });
    mkFineTree(world, -8.8, hFn(-8.8, -5.2), -5.2, 6.2, 52, { pal: greenPal, dense: 2 });
    mkFineTree(world, 8.2,  hFn(8.2, -5.8),  -5.8, 6.4, 53, { pal: greenPal, dense: 2 });

    // 主角树脚与篱笆灌木丛过渡
    for (const [bx0, bz0, bs] of [[-2.4, -2.6, 0.55], [-0.4, -2.9, 0.48], [-2.1, -1.4, 0.42], [4.5, -0.4, 0.5], [-4.5, 3.6, 0.55], [4.6, 3.8, 0.5]]) {
      const by0 = hFn(bx0, bz0);
      ball(world, M.vine, bx0, by0 + bs * 0.5, bz0, 1, true).scale.set(bs * 1.25, bs * 0.78, bs * 1.15);
      ao(world, bx0, bz0, bs * 2.5, bs * 2.5, by0 + 0.02);
    }

    const R = H.rng(404), meadowTrees = [];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * PI * 2 + (R() - 0.5) * 0.25, rad = 12.5 + R() * 48.0, tx = Math.cos(a) * rad, tz = Math.sin(a) * rad;
      if (Math.abs(tx - roadX(tz)) < 2.6 && tz > 1.5) continue;
      meadowTrees.push([tx, hFn(tx, tz), tz, 5.8 + R() * 2.8]);
    }
    addMidgroundTreeRing(world, meadowTrees, greenPal, 388);

    const spinners = [];
    let windBoost = 0;
    const addWindmill = (mx0, mz0, rot, sc) => {
      const my0 = hFn(mx0, mz0), mill = new T.Group();
      mill.position.set(mx0, my0, mz0); mill.rotation.y = rot; mill.scale.setScalar(sc); world.add(mill);
      ao(world, mx0, mz0, 4.6 * sc, 4.6 * sc, my0 + 0.03);
      cyl(mill, M.cream, 0, 2.8, 0, 1.55, 5.6, false); cone(mill, M.roof, 0, 6.5, 0, 1.85, 2.0, false);
      bx(mill, M.woodD, 0, 0.9, 1.48, 0.9, 1.8, 0.14, false); bx(mill, H.glassL, 0, 3.6, 1.42, 0.72, 0.85, 0.12, false);
      const blades = new T.Group(); blades.position.set(0, 5.2, 1.65); mill.add(blades);
      cyl(blades, M.woodD, 0, 0, 0, 0.22, 0.35, false).rotation.x = PI / 2;
      for (let i = 0; i < 4; i++) {
        const arm = new T.Group(); arm.rotation.z = (i / 4) * PI * 2;
        bx(arm, M.woodD, 0, 2.2, 0, 0.14, 4.4, 0.08, false); bx(arm, M.white, 0.42, 2.6, 0.04, 0.78, 3.2, 0.03, false);
        blades.add(arm);
      }
      spinners.push(blades);
      S.clickables.push({ mesh: mill, onClick: () => { windBoost = 2.6; if (S.focus) S.focus(V(mx0 * 0.65, my0 + 3.5, mz0 * 0.65), 22, 1.15, 1.5); if (global.SYD_AUDIO) global.SYD_AUDIO.chime(); if (global.sydBubbleSay) global.sydBubbleSay('起风啦，大风车转得好快 🌬️'); } });
    };
    addWindmill(11.5, -15.5, -0.45, 1.0); addWindmill(-24.5, -24.0, 0.55, 1.15); addWindmill(26.0, -34.0, -0.35, 1.25);

    for (const [bx0, bz0, rot] of [[-16.5, -18.0, 0.35], [19.5, -24.5, -0.4]]) {
      const by0 = hFn(bx0, bz0), bg = new T.Group(); bg.position.set(bx0, by0, bz0); bg.rotation.y = rot; world.add(bg);
      ao(world, bx0, bz0, 6.2, 5.2, by0 + 0.03);
      bx(bg, M.cream, 0, 1.5, 0, 4.8, 3.0, 3.6, false); cone(bg, M.roof, 0, 4.0, 0, 3.6, 2.2, false).rotation.y = PI / 4;
      bx(bg, H.glassL, -1.0, 1.5, 1.82, 0.75, 0.75, 0.06, false); bx(bg, H.glassL, 1.0, 1.5, 1.82, 0.75, 0.75, 0.06, false);
    }

    const swG = new T.Group(), sx = 3.2, sz = -0.6, sy = hFn(sx, sz);
    swG.position.set(sx, sy, sz); swG.rotation.y = -0.35; world.add(swG);
    for (const side of [-1.25, 1.25]) {
      cyl(swG, M.wood, side, 1.45, 0.35, 0.08, 3.1, true).rotation.x = -0.22;
      cyl(swG, M.wood, side, 1.45, -0.35, 0.08, 3.1, true).rotation.x = 0.22;
      bx(swG, M.woodD, side, 0.9, 0, 0.07, 0.08, 0.9, false);
    }
    cyl(swG, M.woodD, 0, 2.88, 0, 0.09, 2.95, true).rotation.z = PI / 2;
    const pivot = new T.Group(); pivot.position.set(0, 2.85, 0); swG.add(pivot);
    cyl(pivot, M.white, -0.58, -1.08, 0, 0.02, 2.15, false); cyl(pivot, M.white, 0.58, -1.08, 0, 0.02, 2.15, false);
    bx(pivot, M.red, 0, -2.15, 0, 1.32, 0.08, 0.48, true);
    ao(world, sx, sz, 3.0, 1.8, sy + 0.025);
    addBoxObstacle(sx - 1.5, sx + 1.5, sz - 0.8, sz + 0.8, 0.35);

    let swingBoost = 0;
    S.clickables.push({ mesh: swG, onClick: () => { swingBoost = 1.0; spawnPetalBurst(V(sx, sy + 1.6, sz), [0xffe066, 0xff9ec4, 0xffffff], 16); if (S.focus) S.focus(V(sx - 0.4, sy + 1.5, sz), 14.5, 1.15, 1.4); if (global.SYD_AUDIO) global.SYD_AUDIO.chime(); if (S.sheep && S.sheep.interactAt) S.sheep.interactAt(sx - 0.5, sz + 1.25, 'sit', { faceY: -0.35, seatY: 0.08, dur: 5.5 }); if (global.sydBubbleSay) global.sydBubbleSay('跑来荡秋千飞高高～ 🌿'); } });

    S.anim.push((dt, t) => {
      if (swingBoost > 0) swingBoost = Math.max(0, swingBoost - dt * 0.38);
      if (windBoost > 0) windBoost = Math.max(0, windBoost - dt * 0.7);
      pivot.rotation.x = Math.sin(t * (1.65 + swingBoost * 1.1)) * (0.18 + swingBoost * 0.52);
      for (const b of spinners) b.rotation.z -= dt * (0.65 + windBoost * 1.8);
    });

    const archX = roadX(4.4), archZ = 4.4, archY = hFn(archX, archZ);
    const arch = new T.Group(); arch.position.set(archX, archY, archZ); world.add(arch);
    for (const side of [-1.25, 1.25]) {
      bx(arch, M.fence, side, 1.25, -0.22, 0.12, 2.5, 0.12, true); bx(arch, M.fence, side, 1.25, 0.22, 0.12, 2.5, 0.12, true);
      for (let r = 0; r < 5; r++) bx(arch, M.fence, side, 0.45 + r * 0.45, 0, 0.06, 0.06, 0.48, false);
    }
    bx(arch, M.fence, 0, 2.52, -0.22, 2.9, 0.12, 0.12, true); bx(arch, M.fence, 0, 2.52, 0.22, 2.9, 0.12, 0.12, true);
    for (let i = -4; i <= 4; i++) { ball(arch, M.vine, i * 0.3, 2.62, (i % 2 ? 0.12 : -0.12), 0.18, true); ball(arch, i % 2 ? M.rose : M.lemon, i * 0.3, 2.74, (i % 2 ? 0.15 : -0.1), 0.09, false); }

    const pic = new T.Group(), px = 1.6, pz = 2.4, py = hFn(px, pz);
    pic.position.set(px, py + 0.04, pz); pic.rotation.y = 0.18; world.add(pic);
    const pc = document.createElement('canvas'); pc.width = pc.height = 128;
    const pg = pc.getContext('2d');
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { pg.fillStyle = (r + c) % 2 === 0 ? '#f26666' : '#fffaf0'; pg.fillRect(c * 16, r * 16, 16, 16); }
    bx(pic, toon(0xffffff, { map: new T.CanvasTexture(pc) }), 0, 0, 0, 2.35, 0.04, 1.88, false);
    bx(pic, M.basket, -0.58, 0.24, -0.35, 0.72, 0.44, 0.52, true); bx(pic, M.woodD, -0.58, 0.47, -0.35, 0.76, 0.06, 0.56, true);
    const handle = new T.Mesh(new T.TorusGeometry(0.24, 0.03, 8, 16, PI), M.woodD); handle.position.set(-0.58, 0.48, -0.35); pic.add(handle);
    cyl(pic, M.white, 0.35, 0.05, 0.15, 0.28, 0.04, true);
    ball(pic, M.apple, 0.28, 0.14, 0.12, 0.09, true); ball(pic, M.lemon, 0.44, 0.13, 0.2, 0.08, true);
    ball(pic, M.tea, 0.05, 0.16, -0.38, 0.14, true); cyl(pic, M.tea, 0.35, 0.11, -0.4, 0.075, 0.15, true);
    bx(pic, M.book, -0.35, 0.04, 0.42, 0.44, 0.03, 0.32, false); bx(pic, M.white, -0.35, 0.06, 0.42, 0.4, 0.025, 0.28, false);
    addBoxObstacle(px - 1.1, px + 1.1, pz - 0.9, pz + 0.9, 0.2);

    const addFenceRun = (x0, z0, x1, z1, n) => {
      for (let i = 0; i <= n; i++) {
        const u = i / n, fx = x0 + (x1 - x0) * u, fz = z0 + (z1 - z0) * u, fy = hFn(fx, fz);
        bx(world, M.fence, fx, fy + 0.42, fz, 0.11, 0.84, 0.08, true);
        if (i < n) {
          const nx = x0 + (x1 - x0) * ((i + 1) / n), nz = z0 + (z1 - z0) * ((i + 1) / n);
          const len = Math.hypot(nx - fx, nz - fz), ang = Math.atan2(nx - fx, nz - fz);
          bx(world, M.fence, (fx + nx) / 2, fy + 0.28, (fz + nz) / 2, 0.06, 0.08, len + 0.04, false).rotation.y = ang;
          bx(world, M.fence, (fx + nx) / 2, fy + 0.62, (fz + nz) / 2, 0.06, 0.08, len + 0.04, false).rotation.y = ang;
        }
      }
    };
    addFenceRun(-22.0, 3.8, archX - 1.35, 4.4, 26); addFenceRun(archX + 1.35, 4.4, 22.0, 3.6, 26);
    mkLampPost(world, 3.3, hFn(3.3, 3.5), 3.5, -2.2, 3.0);

    // 弯曲自然草叶 + 纯 GPU 风场
    const uWindTime = { value: 0 };
    const grassMat = toon(0xffffff, { side: T.DoubleSide });
    grassMat.customProgramCacheKey = () => 'grass-wind-v7';
    grassMat.onBeforeCompile = (sh) => {
      sh.uniforms.uWindTime = uWindTime;
      sh.vertexShader = 'uniform float uWindTime;\n' + sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         #ifdef USE_INSTANCING
         vec2 _gw = instanceMatrix[3].xz;
         float _gsw = sin(uWindTime * 2.3 + _gw.x * 0.42 + _gw.y * 0.35);
         transformed.x += _gsw * transformed.y * 0.44;
         transformed.z += cos(uWindTime * 1.9 + _gw.y * 0.42) * transformed.y * 0.28;
         #endif`
      );
    };
    S.anim.push((dt, t) => { uWindTime.value = t; });

    const bladeGeo = new T.PlaneGeometry(0.11, 0.46, 1, 3);
    const bp = bladeGeo.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const y = bp.getY(i) + 0.23, u = y / 0.46;
      bp.setXYZ(i, bp.getX(i) * (1.0 - u * 0.88), y, u * u * 0.14);
    }
    bladeGeo.computeVertexNormals();

    const grassCount = 860, grassIM = new T.InstancedMesh(bladeGeo, grassMat, grassCount);
    const gCols = [0x6ec95b, 0x86db69, 0x5ab84c, 0xa2e677].map((c) => new T.Color(c));
    let gk = 0;
    for (let i = 0; i < grassCount; i++) {
      const gx = (R() - 0.5) * 86, gz = (R() - 0.5) * 86;
      if (Math.hypot(gx - px, gz - pz) < 1.7 || (Math.abs(gx - roadX(gz)) < 1.35 && gz > 1.5)) continue;
      dm.position.set(gx, hFn(gx, gz), gz); dm.rotation.set(0, R() * 6.28, 0);
      const sc = 0.75 + R() * 0.95; dm.scale.set(sc, sc, sc); dm.updateMatrix();
      grassIM.setMatrixAt(gk, dm.matrix); grassIM.setColorAt(gk, gCols[i % gCols.length]); gk++;
    }
    grassIM.count = gk; grassIM.instanceMatrix.needsUpdate = true;
    if (grassIM.instanceColor) grassIM.instanceColor.needsUpdate = true;
    grassIM.frustumCulled = false; world.add(grassIM);

    // 五瓣小雏菊花海（替代压扁小球）
    const flN = 960, flIM = new T.InstancedMesh(FLOWER_GEO, basic(0xffffff, { side: T.DoubleSide }), flN);
    const bandCols = [[0xffe866, 0xffd24c, 0xfff49c], [0xff9ec4, 0xffb8d4, 0xffe0ec], [0x9a7de8, 0xb49cf2, 0xc9b8fa]];
    let fk = 0;
    for (let i = 0; i < flN; i++) {
      const fx = (R() - 0.5) * 96, fz = (R() - 0.5) * 96;
      if (Math.hypot(fx - px, fz - pz) < 1.75 || (Math.abs(fx - roadX(fz)) < 1.4 && fz > 1.5)) continue;
      const pal = bandCols[Math.abs(Math.floor(fx * 0.1 + Math.sin(fz * 0.12) * 1.6)) % 3];
      dm.position.set(fx, hFn(fx, fz) + 0.12, fz);
      dm.rotation.set((R() - 0.5) * 0.35, R() * 6.28, (R() - 0.5) * 0.35);
      const sc = 1.0 + R() * 1.1; dm.scale.setScalar(sc); dm.updateMatrix();
      flIM.setMatrixAt(fk, dm.matrix); flIM.setColorAt(fk, new T.Color(pal[i % pal.length])); fk++;
    }
    flIM.count = fk; flIM.instanceMatrix.needsUpdate = true;
    if (flIM.instanceColor) flIM.instanceColor.needsUpdate = true;
    flIM.frustumCulled = false; world.add(flIM);

    // 蝴蝶群 + 蒲公英绒毛
    mkParticles({
      geo: PETAL_GEO, mat: basic(0xffffff, { side: T.DoubleSide }), n: 24, pal: [0xffe066, 0xffa6c9, 0x9ce2ff], seed: 505,
      spawn(p) { p.a = p.R() * 6.28; p.vx = 1.6 + p.R() * 6.0; p.y = 1.2 + p.R() * 1.6; p.s = 1.1 + p.R() * 0.5; },
      step(p, dt, t) {
        p.a += dt * (0.4 + (p.sp % 0.5)); p.x = Math.cos(p.a) * p.vx; p.z = Math.sin(p.a) * p.vx;
        p.y = hFn(p.x, p.z) + 1.15 + Math.sin(t * 3.5 + p.ph) * 0.35; p.ry = -p.a; p.rz = Math.sin(t * 18 + p.ph) * 0.6;
      }
    });
    mkParticles({
      geo: new T.SphereGeometry(0.045, 6, 5), mat: basic(0xfffdf5, { transparent: true, opacity: 0.85 }), n: 45, seed: 515,
      spawn(p, _, init) { p.x = -14 + p.R() * 28; p.z = -14 + p.R() * 28; p.y = init ? 0.5 + p.R() * 4.5 : 0.4; p.vx = 0.35 + p.R() * 0.3; p.vy = 0.14 + p.R() * 0.18; p.s = 0.7 + p.R() * 0.6; },
      step(p, dt, t) { p.x += (p.vx + Math.sin(t * 1.2 + p.ph) * 0.25) * dt; p.y += (p.vy + Math.cos(t * 1.5 + p.ph) * 0.12) * dt; p.z += Math.cos(t + p.ph) * 0.2 * dt; if (p.y > 6.5 || p.x > 16) this.spawn(p, 0, false); }
    });


    // #21 多品种高低错落花海：挺拔紫色薰衣草花穗 + 毛绒白色蒲公英球
    const lavN = 240, lavIM = new T.InstancedMesh(new T.ConeGeometry(0.055, 0.42, 6), toon(0x8e6cd8), lavN);
    const danN = 140, danIM = new T.InstancedMesh(new T.SphereGeometry(0.085, 7, 6), basic(0xfffdf8), danN);
    for (let i = 0; i < lavN; i++) {
      const lx = (R() - 0.5) * 44, lz = (R() - 0.5) * 44;
      if (Math.hypot(lx - px, lz - pz) < 2.0 || (Math.abs(lx - roadX(lz)) < 1.5 && lz > 1.5)) continue;
      dm.position.set(lx, hFn(lx, lz) + 0.22, lz); dm.rotation.set((R() - 0.5) * 0.22, R() * 6.28, (R() - 0.5) * 0.22);
      const sc = 0.8 + R() * 0.7; dm.scale.set(sc, sc * 1.15, sc); dm.updateMatrix();
      lavIM.setMatrixAt(i, dm.matrix);
    }
    for (let i = 0; i < danN; i++) {
      const dx = (R() - 0.5) * 34, dz = (R() - 0.5) * 34;
      if (Math.hypot(dx - px, dz - pz) < 2.0) continue;
      dm.position.set(dx, hFn(dx, dz) + 0.34, dz); dm.rotation.set(0, 0, 0);
      dm.scale.setScalar(0.75 + R() * 0.6); dm.updateMatrix();
      danIM.setMatrixAt(i, dm.matrix);
    }
    lavIM.instanceMatrix.needsUpdate = true; danIM.instanceMatrix.needsUpdate = true;
    world.add(lavIM); world.add(danIM);

    // #22 土路两侧零星碎石自然收口（遮盖顶点色边缘接缝）
    const rPebN = 120, rPebIM = new T.InstancedMesh(new T.SphereGeometry(0.11, 6, 5), toon(0xc4b9a5), rPebN);
    for (let i = 0; i < rPebN; i++) {
      const rz = 2.0 + (i / rPebN) * 32.0, side = i % 2 ? 1 : -1;
      const rx = roadX(rz) + side * (1.15 + R() * 0.35);
      dm.position.set(rx, hFn(rx, rz) + 0.03, rz); dm.rotation.set(0, R() * 6, 0);
      const sc = 0.65 + R() * 0.85; dm.scale.set(sc * 1.3, sc * 0.5, sc); dm.updateMatrix();
      rPebIM.setMatrixAt(i, dm.matrix);
    }
    rPebIM.instanceMatrix.needsUpdate = true; world.add(rPebIM);

    // 田园人物：画架前的写生画家 + 野餐垫上看书的朋友 + 土路散步路人
    const easel = new T.Group(), ex = -3.8, ez = 1.6, ey = hFn(ex, ez);
    easel.position.set(ex, ey, ez); easel.rotation.y = 0.55; world.add(easel);
    for (const sx of [-0.26, 0.26]) cyl(easel, M.woodD, sx, 0.72, 0, 0.025, 1.5, true).rotation.z = sx > 0 ? 0.14 : -0.14;
    cyl(easel, M.woodD, 0, 0.72, -0.35, 0.025, 1.5, true).rotation.x = 0.38;
    bx(easel, M.white, 0, 1.08, 0.05, 0.72, 0.54, 0.04, true).rotation.x = -0.15;
    bx(easel, toon(0x88c9e8), 0, 1.18, 0.075, 0.64, 0.22, 0.01, false).rotation.x = -0.15;
    bx(easel, toon(0x7cc35b), 0, 0.96, 0.075, 0.64, 0.22, 0.01, false).rotation.x = -0.15;
    mkNPC(world, { mode: 'stand', x: ex + 0.52, z: ez + 0.65, rotY: -2.4, top: 0xf4a261, bot: 0x455a64, hair: 0x3d2a20, hairStyle: 'hat', hatCol: 0x8e6cd8 });
    mkNPC(world, { mode: 'sit', x: px - 0.45, y: py + 0.08, z: pz + 0.35, rotY: 0.4, top: 0xffb3c1, outfit: 'dress', hair: 0x4a3326, hairStyle: 'long' });
    mkNPC(world, { mode: 'walk', speed: 0.85, path: [[roadX(5.5), 5.5], [roadX(14.0), 14.0], [roadX(5.5), 5.5]], u0: 0.2, top: 0x6ea8d8, bot: 0xd9cbb5, hair: 0x3b2c26 });

    createSheep3D({ sceneKey: 'meadow', sheepSpawn: [-1.4, hFn(-1.4, 2.2), 2.2], sheepScale: 1.0, getHeight: hFn, isWalkable: (x, z) => Math.hypot(x, z) < 9.5 });
  };
})(window);
