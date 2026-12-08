/* scenes/room.js (v11) — 吉卜力风乡间村落（世界空间防拉伸材质 + 主屋描边 + 邻居小屋接地阴影 + 烟囱特写） */
(function (global) {
  'use strict';
  global.SCN = global.SCN || {};

  global.SCN.room = function (S, H) {
    const { T, PI, V, toon, basic, addOutline, bx, cyl, ball, cone, ao, addGlow, addBoxObstacle, addCircleObstacle, addCamCollider, mkNPC, mkFineTree, addMidgroundTreeRing, mkLampPost, mkParticles, spawnPetalBurst, addSkyDome, addInfiniteGround, addDistantHills, addClouds, createSheep3D, tex } = H;

    S.tgt.set(0.0, 2.4, 0.3);
    S.th = 0.56; S.ph = 1.15; S.dB = 20.5;
    S.todOverrides = { dusk: { sun: [0xffad6e, 0.94, [-12, 6.5, 10]], hs: 0xd6b8f2, hg: 0xf2c299, hi: 0.72 } };

    addSkyDome({
      day:   { skyTop: 0x8cc9f5, skyHor: 0xfbf4e4, skyBot: 0xd9e8b5, fog: 0xf2f0df, fogD: 0.0052 },
      dusk:  { skyTop: 0x877ac4, skyHor: 0xffc096, skyBot: 0xc9a394, fog: 0xeec0a8, fogD: 0.0066 },
      night: { skyTop: 0x141a3f, skyHor: 0x2a3166, skyBot: 0x161c3d, fog: 0x222958, fogD: 0.0082 }
    });
    addClouds(8, 22, 62, 404);
    addDistantHills(0x88bf74, 84, 18, 10, 24, 405);

    const hFn = (x, z) => {
      const flat = Math.min(1, Math.max(0, (Math.hypot(x, z) - 7.5) / 10));
      return flat * (1.4 + 0.85 * Math.sin(x * 0.08) * Math.cos(z * 0.08));
    };

    addInfiniteGround({
      size: 280, heightFn: hFn,
      colorFn: (x, z) => (Math.hypot(x, z) < 7.5 ? 0xa3d977 : (Math.sin(x * 0.13 + z * 0.11) > 0 ? 0x91c968 : 0x85bf5e))
    });

    const world = new T.Group();
    S.scene.add(world);

    const M = {
      cream: toon(0xf9f0dc, { map: tex.plaster, worldTex: 0.38, rim: true, rootAO: true }), trim: toon(0xfffaf0),
      wood: toon(0xb87b48, { map: tex.wood, worldTex: 0.6 }), woodD: toon(0x8a5830, { map: tex.wood, worldTex: 0.6 }),
      roof: toon(0xd46b4e, { map: tex.roof, worldTex: 0.55, rim: true }), roofD: toon(0xb55339, { map: tex.roof, worldTex: 0.55 }),
      brick: toon(0xc76850, { map: tex.plaster, worldTex: 0.45 }), stone: toon(0xd6cfc2, { map: tex.plaster, worldTex: 0.45 }),
      stoneD: toon(0xb3aba0), door: toon(0x6e9e75, { map: tex.wood, worldTex: 0.6 }), shutter: toon(0x5b8c6b),
      bush: toon(0x5bb562), vine: toon(0x4a9e58), soil: toon(0x7c593e), veg: toon(0x66c458),
      pumpkin: toon(0xf5923e, { rim: true }), hay: toon(0xebd078), flower1: toon(0xff8fab), flower2: toon(0xffe066), mail: toon(0xeb5e55)
    };

    const house = new T.Group(); house.position.set(-0.5, 0, -1.2); world.add(house);
    ao(world, -0.5, -1.2, 8.6, 7.6, 0.025);
    addBoxObstacle(-3.4, 2.4, -3.7, 1.5, 0.45);

    bx(house, M.stone, 0, 0.22, 0, 5.4, 0.44, 4.4, true);
    const bodyWall = addCamCollider(bx(house, M.cream, 0, 1.85, 0, 5.1, 2.85, 4.1, true));
    addOutline(bodyWall, 0.015);
    for (const sx of [-2.54, 0, 2.54]) { bx(house, M.wood, sx, 1.85, 2.06, 0.16, 2.85, 0.08, true); bx(house, M.wood, sx, 1.85, -2.06, 0.16, 2.85, 0.08, true); }
    bx(house, M.wood, 0, 2.25, 2.07, 5.2, 0.14, 0.1, true);
    const gableGeo = new T.ConeGeometry(2.9, 2.0, 4); gableGeo.rotateY(PI / 4);
    const gable = new T.Mesh(gableGeo, M.cream); gable.position.set(0, 4.25, 0); gable.scale.set(1.24, 1.0, 1.0); gable.castShadow = true; house.add(gable);

    for (let i = 0; i < 14; i++) {
      const rx = -2.92 + (i + 0.5) * (5.84 / 14);
      bx(house, i % 2 ? M.roof : M.roofD, rx, 4.2, -1.32, 0.4, 0.22, 3.25, true).rotation.x = -0.64;
      bx(house, i % 2 ? M.roof : M.roofD, rx, 4.2, 1.32, 0.4, 0.22, 3.25, true).rotation.x = 0.64;
    }
    bx(house, M.roofD, 0, 5.22, 0, 6.02, 0.24, 0.34, true);
    const chim = bx(house, M.brick, 1.65, 5.15, -0.75, 0.72, 1.75, 0.72, true);
    addOutline(chim, 0.035);
    bx(house, M.trim, 1.65, 6.02, -0.75, 0.84, 0.14, 0.84, true);
    // #14 屋顶阁楼老虎窗（Dormer Window）与深色金属排水槽/落水管
    const dorm = new T.Group(); dorm.position.set(-0.85, 4.15, 1.48); house.add(dorm);
    bx(dorm, M.cream, 0, 0, 0, 1.12, 0.92, 0.92, true);
    bx(dorm, H.glassL, 0, 0.02, 0.48, 0.68, 0.58, 0.04, false);
    bx(dorm, M.trim, 0, 0.02, 0.51, 0.05, 0.58, 0.02, false);
    bx(dorm, M.roof, -0.34, 0.58, 0.05, 0.72, 0.10, 1.15, true).rotation.z = 0.52;
    bx(dorm, M.roofD, 0.34, 0.58, 0.05, 0.72, 0.10, 1.15, true).rotation.z = -0.52;
    const gutM = toon(0x4a4f5c);
    bx(house, gutM, 0, 3.22, 2.38, 5.9, 0.09, 0.11, false);
    cyl(house, gutM, 2.66, 1.68, 2.18, 0.045, 3.05, false);

    S.clickables.push({ mesh: chim, onClick: () => { spawnPetalBurst(V(1.15, 6.4, -1.95), [0xff8fab, 0xffb7cf, 0xfff0f5], 24); if (S.focus) S.focus(V(0.5, 4.4, -1.5), 17, 1.15, 1.4); if (global.SYD_AUDIO) global.SYD_AUDIO.chime(); if (global.sydBubbleSay) global.sydBubbleSay('小屋烟囱冒出暖暖的爱心烟圈啦 💗'); } });

    bx(house, M.wood, -0.8, 0.24, 2.55, 1.9, 0.22, 1.1, true); bx(house, M.woodD, -0.8, 0.08, 3.15, 1.5, 0.16, 0.42, true);
    cyl(house, M.wood, -1.62, 1.35, 2.95, 0.07, 2.1, true); cyl(house, M.wood, 0.02, 1.35, 2.95, 0.07, 2.1, true);
    bx(house, M.roof, -0.8, 2.48, 2.65, 2.15, 0.14, 1.35, true).rotation.x = 0.32;
    bx(house, M.woodD, -0.8, 1.25, 2.08, 1.05, 1.78, 0.1, true); bx(house, M.door, -0.8, 1.23, 2.12, 0.86, 1.62, 0.08, false);
    ball(house, S.goldM, -0.5, 1.2, 2.19, 0.055, false);
    for (let k = 0; k < 7; k++) ball(house, M.vine, 2.45 + (k % 2 ? 0.1 : -0.05), 0.55 + k * 0.36, 2.05, 0.14, false);

    bx(house, H.lampMat, -0.1, 2.05, 2.28, 0.22, 0.28, 0.22, false);
    const porchL = new T.PointLight(0xffc670, 0, 11, 1.5); porchL.position.set(-0.1, 2.0, 2.45); house.add(porchL); S.lamps.push(porchL);
    addGlow(house, -0.1, 2.05, 2.35, 1.5, 0xffcf7a, 0.65);

    const addWindowBox = (x, y, z, rotY) => {
      const wg = new T.Group(); wg.position.set(x, y, z); wg.rotation.y = rotY; house.add(wg);
      bx(wg, M.wood, 0, 0, 0, 1.15, 1.08, 0.12, false); bx(wg, H.glassL, 0, 0, 0.045, 0.94, 0.88, 0.05, false);
      bx(wg, M.trim, 0, 0, 0.085, 0.06, 0.9, 0.03, false); bx(wg, M.trim, 0, 0, 0.085, 0.96, 0.06, 0.03, false);
      bx(wg, M.shutter, -0.72, 0, 0.05, 0.26, 1.04, 0.05, true); bx(wg, M.shutter, 0.72, 0, 0.05, 0.26, 1.04, 0.05, true);
      bx(wg, M.woodD, 0, -0.62, 0.2, 1.12, 0.24, 0.32, true);
      for (let i = -2; i <= 2; i++) { ball(wg, M.bush, i * 0.2, -0.45, 0.2, 0.14, false); ball(wg, i % 2 ? M.flower1 : M.flower2, i * 0.2, -0.36, 0.24, 0.075, false); }
    };
    addWindowBox(1.25, 1.45, 2.08, 0); addWindowBox(2.58, 1.45, 0.3, PI / 2); addWindowBox(-2.58, 1.45, 0.3, -PI / 2);
    cyl(house, M.wood, 0, 3.65, 2.08, 0.45, 0.1, false).rotation.x = PI / 2;
    cyl(house, H.glassL, 0, 3.65, 2.11, 0.36, 0.06, false).rotation.x = PI / 2;

    for (let i = 0; i < 36; i++) { const sz = 2.4 + i * 1.15, sx = -1.2 + Math.sin(i * 0.25) * 2.4; cyl(world, M.stone, sx, hFn(sx, sz) + 0.03, sz, 0.46, 0.06, false).scale.set(1.2, 1, 0.85); }
    const addStoneWall = (x0, z0, x1, z1, segs) => {
      for (let i = 0; i <= segs; i++) { const u = i / segs, wx = x0 + (x1 - x0) * u, wz = z0 + (z1 - z0) * u; bx(world, i % 2 ? M.stone : M.stoneD, wx, hFn(wx, wz) + 0.36, wz, 0.88, 0.72, 0.36, true); }
    };
    addStoneWall(-14.0, 4.8, -1.8, 4.8, 14); addStoneWall(1.4, 4.8, 14.0, 4.8, 14);
    for (const gx of [-1.4, 1.0]) {
      bx(world, M.stoneD, gx, 0.55, 4.8, 0.44, 1.1, 0.44, true); bx(world, H.lampMat, gx, 1.24, 4.8, 0.24, 0.26, 0.24, false);
      cone(world, M.stoneD, gx, 1.48, 4.8, 0.32, 0.22, false); addGlow(world, gx, 1.25, 4.8, 1.2, 0xffd280, 0.6);
      ao(world, gx, 4.8, 1.0, 1.0, 0.025);
    }

    const veg = new T.Group(); veg.position.set(4.8, 0, 2.4); world.add(veg);
    ao(world, 4.8, 2.4, 3.3, 2.4, 0.025);
    bx(veg, M.woodD, 0, 0.16, 0, 2.8, 0.32, 1.9, true); bx(veg, M.soil, 0, 0.28, 0, 2.55, 0.12, 1.65, false);
    // #13 精雕菜园：分层展开叶片卷心菜 + 胡萝卜缨子 + 棱瓣南瓜配瓜蒂
    const leafOutM = toon(0x4fa64a), carrotM = toon(0xf27d32);
    for (let r = -1; r <= 1; r++) {
      for (let c = -2; c <= 0; c++) {
        const vx = c * 0.56, vz = r * 0.50;
        if (r === -1) {
          // 胡萝卜缨子（露头橙色萝卜 + 羽状绿叶）
          cone(veg, carrotM, vx, 0.35, vz, 0.065, 0.14, true).rotation.x = PI;
          for (let k = 0; k < 4; k++) { const a = (k / 4) * PI * 2; cone(veg, M.veg, vx + Math.cos(a) * 0.05, 0.48, vz + Math.sin(a) * 0.05, 0.04, 0.18, false).rotation.z = Math.cos(a) * 0.4; }
        } else {
          // 卷心菜（圆芯 + 4 片外展菜叶）
          ball(veg, M.veg, vx, 0.42, vz, 0.14, true);
          for (let k = 0; k < 4; k++) { const a = (k / 4) * PI * 2 + c; const lf = ball(veg, leafOutM, vx + Math.cos(a) * 0.13, 0.38, vz + Math.sin(a) * 0.13, 1, false); lf.scale.set(0.11, 0.05, 0.11); }
        }
      }
    }
    const addRibbedPumpkin = (px, py, pz, s) => {
      const pg = new T.Group(); pg.position.set(px, py, pz); veg.add(pg);
      for (let k = 0; k < 4; k++) { const rib = ball(pg, M.pumpkin, 0, 0, 0, 1, true); rib.scale.set(0.26 * s, 0.19 * s, 0.16 * s); rib.rotation.y = (k / 4) * PI; }
      cyl(pg, M.woodD, 0, 0.21 * s, 0, 0.028 * s, 0.11 * s, false).rotation.z = 0.28;
    };
    addRibbedPumpkin(0.82, 0.48, 0.28, 1.0);
    addRibbedPumpkin(0.68, 0.42, -0.35, 0.78);
    addBoxObstacle(3.3, 6.3, 1.4, 3.4, 0.35);

    for (const [hx0, hz0] of [[11.5, 9.5], [13.2, 10.2], [-12.5, 11.0], [-14.0, 12.2]]) {
      const hy0 = hFn(hx0, hz0);
      cyl(world, M.hay, hx0, hy0 + 0.55, hz0, 0.72, 1.1, false).rotation.z = PI / 2;
      ao(world, hx0, hz0, 2.0, 1.6, hy0 + 0.03);
    }

    cyl(world, M.woodD, 1.4, 0.48, 3.6, 0.06, 0.96, true); bx(world, M.mail, 1.4, 0.96, 3.6, 0.34, 0.28, 0.46, true);
    bx(world, M.wood, 2.6, 0.42, 0.6, 1.35, 0.08, 0.48, true); bx(world, M.wood, 2.6, 0.72, 0.38, 1.35, 0.1, 0.07, true);
    bx(world, M.woodD, 2.05, 0.22, 0.6, 0.08, 0.44, 0.42, true); bx(world, M.woodD, 3.15, 0.22, 0.6, 0.08, 0.44, 0.42, true);
    ao(world, 2.6, 0.6, 1.7, 0.9, 0.025);
    addBoxObstacle(1.9, 3.3, 0.2, 0.95, 0.25);

    const cart = new T.Group(); cart.position.set(-3.2, 0, 2.1); cart.rotation.y = 0.5; world.add(cart);
    bx(cart, M.wood, 0, 0.36, 0, 0.72, 0.32, 0.48, true); cyl(cart, M.woodD, 0.46, 0.18, 0, 0.18, 0.08, true).rotation.x = PI / 2;
    for (let i = 0; i < 5; i++) { ball(cart, M.bush, (i - 2) * 0.13, 0.56, (i % 2 ? 0.08 : -0.08), 0.14, true); ball(cart, i % 2 ? M.flower1 : M.flower2, (i - 2) * 0.13, 0.68, (i % 2 ? 0.08 : -0.08), 0.08, false); }
    ao(world, -3.2, 2.1, 1.3, 1.0, 0.025);
    addCircleObstacle(-3.2, 2.1, 0.65, 0.25);
    mkLampPost(world, -3.1, 0, 3.8, 0.5, 3.0);

    const treePal = [0x50a34c, 0x67bf5c, 0x82d46e, 0x9ce07c];
    mkFineTree(world, -5.8, 0, -2.5, 6.4, 61, { pal: treePal, dense: 2 });
    mkFineTree(world, 4.8,  0, -3.4, 6.8, 62, { pal: treePal, dense: 2 });
    mkFineTree(world, -4.2, 0, -6.5, 7.2, 63, { pal: treePal, dense: 2 });
    mkFineTree(world, 6.6,  0, -0.2, 5.4, 64, { pal: treePal, dense: 2 });

    const R = H.rng(606), orchardSpots = [];
    for (let i = 0; i < 68; i++) {
      const a = (i / 68) * PI * 2 + (R() - 0.5) * 0.24, rad = 11.5 + R() * 48.0, tx = Math.cos(a) * rad, tz = Math.sin(a) * rad;
      if (Math.abs(tx + 1.2) < 2.5 && tz > 4.0) continue;
      orchardSpots.push([tx, hFn(tx, tz), tz, 5.8 + R() * 2.4]);
    }
    addMidgroundTreeRing(world, orchardSpots, treePal, 688);

    for (const [nx, nz, rot, sc] of [[-14.5, -14.0, 0.4, 1.0], [14.0, -15.5, -0.5, 1.0], [-26.0, -6.5, 0.7, 1.05], [25.5, -8.5, -0.65, 1.05], [-18.5, 18.5, 2.4, 0.95], [19.5, 17.5, -2.2, 0.95]]) {
      const ny = hFn(nx, nz), nh = new T.Group(); nh.position.set(nx, ny, nz); nh.rotation.y = rot; nh.scale.setScalar(sc); world.add(nh);
      ao(world, nx, nz, 5.6 * sc, 4.8 * sc, ny + 0.03);
      bx(nh, M.cream, 0, 1.4, 0, 4.4, 2.8, 3.6, false); cone(nh, M.roof, 0, 3.7, 0, 3.3, 2.0, false).rotation.y = PI / 4;
      bx(nh, H.glassL, -0.85, 1.4, 1.82, 0.72, 0.72, 0.06, false); bx(nh, H.glassL, 0.85, 1.4, 1.82, 0.72, 0.72, 0.06, false);
      addGlow(nh, 0, 1.6, 2.0, 2.0, 0xffcf7a, 0.5);
    }

    mkParticles({
      geo: new T.SphereGeometry(0.24, 9, 7), mat: basic(0xfffaf2, { transparent: true, opacity: 0.62 }), n: 18, seed: 606, dim: false,
      spawn(p, i, init) { p.x = 1.15 + (p.R() - 0.5) * 0.18; p.z = -1.95 + (p.R() - 0.5) * 0.18; p.y = init ? 6.1 + (i / 18) * 3.8 : 6.1; p.vy = 0.65 + p.R() * 0.25; p.s = 0.5; },
      step(p, dt, t) { p.y += p.vy * dt; const u = (p.y - 6.1) / 3.8; p.x += (0.28 + Math.sin(t * 1.2 + p.ph) * 0.15) * dt; p.s = 0.45 + u * 1.45; if (p.y > 9.9) this.spawn(p, 0, false); }
    });


    // #12 院落弧形晾衣绳（彩色小衣物随风轻晃）+ 石矮墙垂挂花藤
    const lineA = V(-3.05, 2.35, -1.2), lineB = V(-5.45, 2.45, -2.3);
    const lCurve = new T.CatmullRomCurve3([lineA, lineA.clone().lerp(lineB, 0.5).add(V(0, -0.34, 0)), lineB]);
    world.add(new T.Mesh(new T.TubeGeometry(lCurve, 12, 0.015, 5, false), M.trim));
    const clothes = [], clCols = [0xff8fab, 0x82c4f5, 0xffe066, 0x98d88a];
    for (let i = 0; i < 4; i++) {
      const u = 0.2 + i * 0.2, pt = lCurve.getPoint(u), cg = new T.Group();
      cg.position.copy(pt); world.add(cg);
      bx(cg, toon(clCols[i], { rim: true }), 0, -0.26, 0, 0.34, 0.44, 0.04, true);
      clothes.push({ g: cg, ph: i * 1.1 });
    }
    S.anim.push((dt, t) => { for (const c of clothes) c.g.rotation.x = Math.sin(t * 2.2 + c.ph) * 0.18; });

    for (const vx of [-8.5, -5.2, -2.8, 3.0, 6.4, 9.8]) {
      const vy = hFn(vx, 4.8);
      for (let k = 0; k < 3; k++) {
        ball(world, M.vine, vx + (k - 1) * 0.28, vy + 0.74 - k * 0.10, 4.98, 0.14, false);
        ball(world, k % 2 ? M.flower1 : M.flower2, vx + (k - 1) * 0.28, vy + 0.78 - k * 0.08, 5.08, 0.065, false);
      }
    }

    // 温馨乡间邻居人物（菜园照料者 + 石门边散步打招呼的邻居）
    mkNPC(world, { mode: 'stand', x: 3.3, z: 3.1, rotY: 1.1, top: 0x7cb578, bot: 0x5c4a3b, hair: 0x4a3426, hairStyle: 'hat', hatCol: 0xf2d28b });
    mkNPC(world, { mode: 'walk', speed: 0.85, path: [[-5.5, 6.2], [5.5, 6.2], [-5.5, 6.2]], u0: 0.3, top: 0xe88a7d, outfit: 'dress', hair: 0x3b2820, hairStyle: 'bun', prop: 'bag', bagCol: 0xd99e57 });

    createSheep3D({ sceneKey: 'room', sheepSpawn: [0.4, 0.02, 2.8], sheepScale: 1.0, getHeight: hFn, isWalkable: (x, z) => Math.hypot(x, z) < 8.5 && z < 4.3 });
  };
})(window);
