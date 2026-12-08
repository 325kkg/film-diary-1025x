/* scenes/sydney.js (v12) — 悉尼蓝花楹历史街区（坡屋顶精模洋楼合批 + 世界空间防拉伸灰泥 + 彩蛋特写） */
(function (global) {
  'use strict';
  global.SCN = global.SCN || {};

  global.SCN.sydney = function (S, H) {
    const { T, PI, V, dm, BX, ROOF_PRISM_GEO, toon, metal, basic, bx, cyl, ball, cone, ao, addGlow, addLampPool, addBoxObstacle, addCircleObstacle, addCamCollider, mkNPC, mkCuteDog, mkFineTree, addMidgroundTreeRing, mkLampPost, mkParticles, spawnPetalBurst, addSkyDome, addInfiniteGround, addClouds, createSheep3D, PETAL_GEO, tex } = H;

    S.tgt.set(0.0, 2.55, 0.25);
    S.th = 0.68; S.ph = 1.2; S.dB = 19.8;
    S.todOverrides = { dusk: { sun: [0xffa088, 0.92, [-14, 6.2, 9]], hs: 0xcfb4f5, hg: 0xe6b8c4, hi: 0.72 } };

    addSkyDome({
      day:   { skyTop: 0xd8e0f5, skyHor: 0xf4f0f5, skyBot: 0xe6e4ec, fog: 0xeeeaf2, fogD: 0.0052 },
      dusk:  { skyTop: 0x867cc8, skyHor: 0xf9c6b4, skyBot: 0xc9b0c7, fog: 0xe8bec0, fogD: 0.0064 },
      night: { skyTop: 0x161b40, skyHor: 0x2c2e68, skyBot: 0x1a1c3d, fog: 0x252859, fogD: 0.0076 }
    });
    addClouds(7, 23, 64, 101);

    const roadHex = 0x7a7c91, walkHex = 0xe8e2d8;
    const isRoad = (x, z) => {
      if ((x >= 4.4 && x <= 10.6) || (z >= 4.4 && z <= 10.6)) return true;
      if ((x >= -26.0 && x <= -21.0) || (z >= -26.0 && z <= -21.0)) return true;
      if ((x >= 28.0 && x <= 33.0) || (z >= 28.0 && z <= 33.0)) return true;
      return false;
    };

    addInfiniteGround({ size: 280, heightFn: () => 0, colorFn: (x, z) => (isRoad(x, z) ? roadHex : walkHex) });

    const M = {
      cream: toon(0xf2ece0, { map: tex.plaster, worldTex: 0.38, rim: true, rootAO: true }), cream2: toon(0xe6dfd1, { map: tex.plaster, worldTex: 0.38 }), trim: toon(0xfaf6ee), plinth: toon(0xd8d2c6),
      parapet: toon(0xebe5d9, { map: tex.plaster, worldTex: 0.38 }), roof: toon(0x6d748a, { map: tex.roof, worldTex: 0.52 }), brick: toon(0xc97b63, { map: tex.plaster, worldTex: 0.45 }),
      doorW: toon(0xfaf8f3), doorPanel: toon(0xe6dfd3), awning: toon(0x5b657d), awningTrim: toon(0x464f66),
      walk: toon(0xede7dc, { map: tex.pave, worldTex: 0.62 }), kerb: toon(0xd8d2c8), drain: metal(0x454958, { shininess: 60 }),
      dash: toon(0xf4f0e8), bench: toon(0x8e6cd8, { rim: true }), silver: S.silverM,
      wood: toon(0xa8744c, { map: tex.wood, worldTex: 0.6 }), woodD: toon(0x7c5334, { map: tex.wood, worldTex: 0.6 }), pot: toon(0xc97453),
      leaf: toon(0x59a66b), vine: toon(0x4a8f5c), flP: toon(0xff9ec4), posterBg: toon(0xfcf8f0),
      posterArt: toon(0x9070db), iron: S.ironM, gold: S.goldM, glassL: H.glassL, glassD: H.glassD
    };

    const world = new T.Group();
    S.scene.add(world);

    const walkShape = new T.Shape();
    walkShape.moveTo(-21, -21); walkShape.lineTo(4.4, -21); walkShape.lineTo(4.4, 3.2);
    walkShape.quadraticCurveTo(4.4, 4.4, 3.2, 4.4); walkShape.lineTo(-21, 4.4); walkShape.closePath();
    const walkGeo = new T.ExtrudeGeometry(walkShape, { depth: 0.14, bevelEnabled: false, curveSegments: 14 });
    walkGeo.rotateX(-PI / 2);
    const walkMesh = new T.Mesh(walkGeo, M.walk); walkMesh.receiveShadow = true; world.add(walkMesh);
    S.groundMeshes.push(walkMesh);

    const blocks = [
      [19.3, -8.3, 17.4, 25.4], [-8.3, 19.3, 25.4, 17.4], [19.3, 19.3, 17.4, 17.4],
      [-42.0, -8.3, 32.0, 25.4], [-8.3, -42.0, 25.4, 32.0], [19.3, -42.0, 17.4, 32.0],
      [-42.0, 19.3, 32.0, 17.4], [48.0, -8.3, 30.0, 25.4], [-8.3, 48.0, 25.4, 30.0],
      [48.0, 19.3, 30.0, 17.4], [19.3, 48.0, 17.4, 30.0]
    ];
    for (const [bx0, bz0, bw, bd] of blocks) bx(world, M.walk, bx0, 0.07, bz0, bw, 0.14, bd, false);
    bx(world, M.kerb, -8.3, 0.145, 4.42, 25.2, 0.04, 0.14, false);
    bx(world, M.kerb, 4.42, 0.145, -8.3, 0.14, 0.04, 25.2, false);
    // 路缘石雨水井盖（#8 街景写实细节）
    for (const [gx, gz, ry] of [[-1.2, 4.72, 0], [2.4, 4.72, 0], [4.72, -1.8, PI / 2], [4.72, -6.2, PI / 2]]) {
      const gr = new T.Group(); gr.position.set(gx, 0.016, gz); gr.rotation.y = ry; world.add(gr);
      bx(gr, M.drain, 0, 0, 0, 0.72, 0.02, 0.36, false);
      for (let k = -2; k <= 2; k++) bx(gr, M.iron, k * 0.12, 0.012, 0, 0.04, 0.01, 0.30, false);
    }

    const dashList = [];
    for (const [cx, cz] of [[6.2, 6.2], [-23.5, 6.2], [6.2, -23.5], [30.5, 6.2], [6.2, 30.5]]) {
      for (let i = 0; i < 6; i++) { dashList.push([cx - 6.7 + i * 0.65, 0.015, cz, 0.34, 0.015, 1.8]); dashList.push([cx, 0.015, cz - 6.7 + i * 0.65, 1.8, 0.015, 0.34]); }
    }
    for (let i = -20; i <= 20; i += 2) {
      const p = i * 2.5;
      if (!isRoad(p, 7.5)) dashList.push([p, 0.012, 7.5, 1.1, 0.015, 0.12]);
      if (!isRoad(7.5, p)) dashList.push([7.5, 0.012, p, 0.12, 0.015, 1.1]);
    }
    const dashIM = new T.InstancedMesh(BX, M.dash, dashList.length);
    dashList.forEach((d, idx) => { dm.position.set(d[0], d[1], d[2]); dm.rotation.set(0, 0, 0); dm.scale.set(d[3], d[4], d[5]); dm.updateMatrix(); dashIM.setMatrixAt(idx, dm.matrix); });
    dashIM.instanceMatrix.needsUpdate = true; dashIM.frustumCulled = false; world.add(dashIM);

    const addTreeGrate = (x, z) => {
      const tg = new T.Group(); tg.position.set(x, 0.145, z);
      bx(tg, toon(0x523f35), 0, -0.01, 0, 1.05, 0.02, 1.05, false);
      for (const s of [-0.52, 0.52]) { bx(tg, M.iron, 0, 0.01, s, 1.1, 0.025, 0.05, false); bx(tg, M.iron, s, 0.01, 0, 0.05, 0.025, 1.1, false); }
      world.add(tg);
    };

    const bldg = new T.Group(); bldg.position.set(-1.35, 0.14, -1.35); world.add(bldg);
    ao(world, -1.35, -1.35, 9.2, 9.2, 0.148);
    addBoxObstacle(-4.55, 2.05, -4.15, 1.65, 0.45);

    const mkRoundRect = (w, d, r) => {
      const s = new T.Shape(), hw = w / 2, hd = d / 2;
      s.moveTo(-hw + r, -hd); s.lineTo(hw - r, -hd); s.quadraticCurveTo(hw, -hd, hw, -hd + r);
      s.lineTo(hw, hd - r); s.quadraticCurveTo(hw, hd, hw - r, hd); s.lineTo(-hw + r, hd);
      s.quadraticCurveTo(-hw, hd, -hw, hd - r); s.lineTo(-hw, -hd + r); s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
      return s;
    };
    const extrudeLevel = (w, d, r, h, mat, y0) => {
      const geo = new T.ExtrudeGeometry(mkRoundRect(w, d, r), { depth: h, bevelEnabled: false, curveSegments: 14 });
      geo.rotateX(-PI / 2);
      const m = new T.Mesh(geo, mat); m.position.y = y0; m.castShadow = true; m.receiveShadow = true; bldg.add(m); return m;
    };

    extrudeLevel(6.3, 5.5, 1.15, 0.28, M.plinth, 0);
    addCamCollider(extrudeLevel(6.2, 5.4, 1.1, 3.82, M.cream, 0.28));
    extrudeLevel(6.42, 5.62, 1.18, 0.14, M.trim, 2.08);
    extrudeLevel(6.48, 5.68, 1.2, 0.18, M.trim, 4.02);
    extrudeLevel(5.86, 5.06, 1.0, 1.88, M.cream, 4.2);
    extrudeLevel(6.04, 5.24, 1.06, 0.14, M.trim, 6.02);
    extrudeLevel(5.96, 5.16, 1.02, 0.34, M.parapet, 6.16);
    extrudeLevel(5.6, 4.8, 0.85, 0.08, M.roof, 6.26);

    const addMultiPaneWin = (x, y, z, rotY, w, h, glowing, cols, rows, withBox) => {
      const wg = new T.Group(); wg.position.set(x, y, z); wg.rotation.y = rotY; bldg.add(wg);
      bx(wg, M.trim, 0, 0, 0.02, w + 0.18, h + 0.16, 0.11, false);
      bx(wg, glowing ? M.glassL : M.glassD, 0, 0, 0.06, w, h, 0.04, false);
      for (let c = 1; c < cols; c++) bx(wg, M.trim, -w / 2 + (c / cols) * w, 0, 0.088, 0.045, h, 0.03, false);
      for (let r = 1; r < rows; r++) bx(wg, M.trim, 0, -h / 2 + (r / rows) * h, 0.088, w, 0.045, 0.03, false);
      bx(wg, M.cream2, 0, -h / 2 - 0.08, 0.1, w + 0.26, 0.09, 0.22, true);
      if (withBox) {
        bx(wg, M.pot, 0, -h / 2 + 0.02, 0.17, w * 0.84, 0.14, 0.15, true);
        for (let k = -1; k <= 1; k++) { ball(wg, M.leaf, k * w * 0.24, -h / 2 + 0.13, 0.18, 0.09, false); ball(wg, k === 0 ? M.flP : M.bench, k * w * 0.24, -h / 2 + 0.2, 0.2, 0.05, false); }
      }
    };
    addMultiPaneWin(-1.85, 5.15, 2.54, 0, 0.68, 1.24, true, 2, 3, true);
    addMultiPaneWin(-0.62, 5.15, 2.54, 0, 0.68, 1.24, false, 2, 3, false);
    addMultiPaneWin(0.62,  5.15, 2.54, 0, 0.68, 1.24, true, 2, 3, true);
    addMultiPaneWin(2.26,  5.15, 1.88, PI / 4, 0.72, 1.24, true, 2, 3, true);
    addMultiPaneWin(2.94,  5.15, 0.52, PI / 2, 0.68, 1.24, true, 2, 3, false);
    addMultiPaneWin(2.94,  5.15, -0.78, PI / 2, 0.68, 1.24, false, 2, 3, true);
    addMultiPaneWin(-1.9, 3.1, 2.71, 0, 0.82, 1.48, true, 2, 3, false);
    addMultiPaneWin(-0.6, 3.1, 2.71, 0, 0.82, 1.48, true, 2, 3, false);
    addMultiPaneWin(0.7,  3.1, 2.71, 0, 0.82, 1.48, false, 2, 3, false);
    addMultiPaneWin(2.38, 3.1, 1.98, PI / 4, 0.92, 1.56, true, 2, 3, false);
    addMultiPaneWin(3.11, 3.1, 0.5,  PI / 2, 0.82, 1.48, true, 2, 3, false);
    addMultiPaneWin(3.11, 3.1, -0.85, PI / 2, 0.82, 1.48, true, 2, 3, false);
    addMultiPaneWin(-1.95, 1.22, 2.71, 0, 0.98, 1.28, true, 2, 3, false);
    addMultiPaneWin(-0.55, 1.22, 2.71, 0, 0.98, 1.28, true, 2, 3, false);
    addMultiPaneWin(3.11,  1.22, -0.75, PI / 2, 0.98, 1.28, true, 2, 3, false);

    const entry = new T.Group(); entry.position.set(2.36, 0.0, 1.96); entry.rotation.y = PI / 4; bldg.add(entry);
    bx(entry, M.plinth, 0, 0.08, 0.25, 1.5, 0.16, 0.55, true);
    bx(entry, M.trim, 0, 1.05, 0.02, 1.38, 1.96, 0.14, true);
    for (const sx of [-0.3, 0.3]) {
      bx(entry, M.doorW, sx, 0.88, 0.08, 0.56, 1.48, 0.07, false); bx(entry, M.doorPanel, sx, 0.48, 0.115, 0.42, 0.54, 0.03, false);
      bx(entry, M.glassL, sx, 1.15, 0.11, 0.42, 0.58, 0.03, false); cyl(entry, M.gold, sx > 0 ? sx - 0.2 : sx + 0.2, 0.84, 0.14, 0.018, 0.14, false);
    }
    bx(entry, M.glassL, 0, 1.78, 0.09, 1.16, 0.28, 0.04, false); ball(entry, H.lampMat, 0, 1.98, 0.22, 0.085, false);
    const entL = new T.PointLight(0xffc978, 0, 8, 1.6); entL.position.set(0, 1.9, 0.55); entry.add(entL); S.lamps.push(entL);
    addGlow(entry, 0, 1.96, 0.26, 1.1, 0xffd280, 0.58);

    const balcY = 2.18;
    extrudeLevel(7.42, 6.62, 1.68, 0.12, M.cream2, balcY - 0.12);
    const railPts = [];
    for (let i = 0; i <= 11; i++) railPts.push([-3.1 + i * 0.47, 3.24]);
    for (let i = 1; i <= 7; i++) { const a = (i / 8) * (PI / 2); railPts.push([2.06 + Math.sin(a) * 1.58, 1.66 + Math.cos(a) * 1.58]); }
    for (let i = 0; i <= 9; i++) railPts.push([3.64, 1.66 - i * 0.46]);

    const scrollGeo = new T.TorusGeometry(0.11, 0.016, 6, 12);
    for (let i = 0; i < railPts.length; i++) {
      const [rx, rz] = railPts[i];
      cyl(bldg, M.iron, rx, balcY + 0.4, rz, 0.018, 0.8, false);
      if (i % 5 === 0 || i === railPts.length - 1) cyl(bldg, M.iron, rx, balcY + 0.85, rz, 0.026, 1.72, true);
      if (i < railPts.length - 1) {
        const [nx, nz] = railPts[i + 1], mx = (rx + nx) / 2, mz = (rz + nz) / 2, len = Math.hypot(nx - rx, nz - rz), ang = Math.atan2(nx - rx, nz - rz);
        bx(bldg, M.iron, mx, balcY + 0.8, mz, 0.042, 0.036, len + 0.03, false).rotation.y = ang;
        bx(bldg, M.iron, mx, balcY + 0.14, mz, 0.025, 0.022, len + 0.02, false).rotation.y = ang;
        const ring = new T.Mesh(scrollGeo, M.iron); ring.position.set(mx, balcY + 0.42, mz); ring.rotation.y = ang + PI / 2; bldg.add(ring);
      }
    }
    const awningG = new T.Group(); bldg.add(awningG);
    for (let i = 0; i < 16; i++) { const sx = -3.15 + (i + 0.5) * (5.25 / 16); bx(awningG, i % 2 ? M.awning : M.awningTrim, sx, 3.88, 3.12, 5.25 / 16 * 0.96, 0.055, 1.16, true).rotation.x = 0.26; }
    for (let i = 0; i < 14; i++) { const sz = -2.55 + (i + 0.5) * (4.22 / 14); bx(awningG, i % 2 ? M.awning : M.awningTrim, 3.52, 3.88, sz, 1.16, 0.055, 4.22 / 14 * 0.96, true).rotation.z = -0.26; }
    for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 10) * (PI / 2), cg = new T.Group(); cg.position.set(2.06, 3.88, 1.66); cg.rotation.y = a; bx(cg, i % 2 ? M.awning : M.awningTrim, 0, 0, 1.46, 0.32, 0.055, 1.2, true).rotation.x = 0.26; awningG.add(cg); }
    const awnL = new T.PointLight(0xffc978, 0, 7, 1.6); awnL.position.set(2.8, 3.55, 2.4); bldg.add(awnL); S.lamps.push(awnL);
    // 二楼阳台锻铁花架、陶土盆栽与垂吊常春藤（#9）
    for (const [px, pz] of [[-2.4, 3.05], [-0.4, 3.05], [2.95, 2.55], [3.42, 0.9], [3.42, -0.8]]) {
      cyl(bldg, M.pot, px, balcY + 0.16, pz, 0.17, 0.28, true);
      ball(bldg, M.leaf, px, balcY + 0.36, pz, 0.19, false);
      ball(bldg, M.flP, px + 0.06, balcY + 0.45, pz + 0.05, 0.08, false);
      for (let k = 0; k < 4; k++) ball(bldg, M.vine, px + (px > 3 ? 0.22 : 0), balcY + 0.12 - k * 0.16, pz + (pz > 2.8 ? 0.22 : 0), 0.075 - k * 0.01, false);
    }

    const jacPal = [0x6e54c7, 0x896ee3, 0xa28af2, 0xbca9fa, 0x7b60d9];
    const bench = new T.Group(); bench.position.set(-2.95, 0.14, 2.45); bench.rotation.y = 0.04; world.add(bench);
    for (let i = 0; i < 4; i++) bx(bench, M.bench, 0, 0.42, -0.15 + i * 0.1, 1.46, 0.042, 0.072, true);
    for (let i = 0; i < 3; i++) bx(bench, M.bench, 0, 0.58 + i * 0.115, -0.23 - i * 0.025, 1.46, 0.075, 0.036, true).rotation.x = -0.18;
    for (const sx of [-0.62, 0.62]) { bx(bench, M.silver, sx, 0.21, 0.15, 0.045, 0.42, 0.045, true); bx(bench, M.silver, sx, 0.46, -0.22, 0.045, 0.88, 0.045, true); }
    ao(world, -2.95, 2.45, 1.7, 0.85, 0.148);
    addBoxObstacle(-3.75, -2.15, 2.1, 2.8, 0.3);
    S.clickables.push({ mesh: bench, onClick: () => { spawnPetalBurst(V(-2.95, 1.1, 2.45), jacPal, 18); if (S.focus) S.focus(V(-2.4, 1.2, 2.2), 14, 1.18, 1.4); if (S.sheep && S.sheep.interactAt) S.sheep.interactAt(-2.95, 2.48, 'sit', { exact: true, seatY: 0.25, faceY: 0.04, dur: 7.0 }); if (global.sydBubbleSay) global.sydBubbleSay('坐到紫色长椅上吹吹悉尼的风 🪻'); } });

    const rack = new T.Group(); rack.position.set(-1.35, 0.14, 2.05); rack.rotation.y = 0.08; world.add(rack);
    bx(rack, M.wood, 0, 0.44, 0, 0.58, 0.88, 0.28, true);
    const magCols = [0x9070db, 0xff92a5, 0x6ec3f5, 0xffd25a, 0x73c98a];
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) bx(rack, toon(magCols[(r * 3 + c) % 5]), -0.15 + c * 0.15, 0.26 + r * 0.34, 0.16, 0.12, 0.22, 0.025, false);
    addCircleObstacle(-1.35, 2.05, 0.4, 0.25);

    const poster = new T.Group(); poster.position.set(1.55, 0.14, 2.25); poster.rotation.y = -0.45; world.add(poster);
    bx(poster, M.wood, 0, 0.42, 0.1, 0.54, 0.76, 0.04, true).rotation.x = -0.18;
    bx(poster, M.posterBg, 0, 0.44, 0.125, 0.44, 0.56, 0.02, false).rotation.x = -0.18;
    cyl(poster, M.posterArt, 0, 0.46, 0.14, 0.11, 0.02, false).rotation.x = PI / 2 - 0.18;
    addCircleObstacle(1.55, 2.25, 0.38, 0.25);

    const bike = new T.Group(); bike.position.set(2.15, 0.14, 0.45); bike.rotation.set(-0.12, PI / 2, 0); world.add(bike);
    const wheelGeo = new T.TorusGeometry(0.28, 0.026, 7, 18);
    for (const wx of [-0.46, 0.46]) { const w = new T.Mesh(wheelGeo, M.iron); w.position.set(wx, 0.28, 0); w.castShadow = true; bike.add(w); }
    const frameC = toon(0x526b96, { rim: true });
    bx(bike, frameC, -0.02, 0.48, 0, 0.58, 0.03, 0.03, true).rotation.z = 0.08;
    bx(bike, frameC, -0.14, 0.38, 0, 0.56, 0.03, 0.03, true).rotation.z = -0.58;
    bx(bike, frameC, 0.34, 0.46, 0, 0.03, 0.52, 0.03, true).rotation.z = 0.25;
    bx(bike, M.woodD, -0.22, 0.62, 0, 0.18, 0.05, 0.09, false);
    bx(bike, M.silver, 0.28, 0.72, 0, 0.03, 0.03, 0.38, false);
    let bikeWig = 0;
    S.clickables.push({ mesh: bike, onClick: () => { bikeWig = 1.0; spawnPetalBurst(V(2.15, 0.9, 0.45), jacPal, 14); if (S.focus) S.focus(V(1.6, 1.3, 0.5), 13.5, 1.18, 1.4); if (global.SYD_AUDIO) global.SYD_AUDIO.chime(); if (global.sydBubbleSay) global.sydBubbleSay('叮铃铃～骑单车去兜风吧 🚲'); } });
    S.anim.push((dt, t) => { if (bikeWig > 0) { bikeWig = Math.max(0, bikeWig - dt * 2.2); bike.rotation.z = Math.sin(t * 28) * 0.14 * bikeWig; } else bike.rotation.z = 0; });

    mkLampPost(world, -3.55, 0.14, 3.35, 0, 3.0);
    mkLampPost(world, 2.65,  0.14, 3.35, 0, 3.0);
    mkLampPost(world, 3.55,  0.14, -2.4, 0, 3.0);

    // ===== 28 栋联排洋楼精模实例化（双坡屋顶棱柱 + 阳台铁艺栏杆 + 烟囱帽 + 接地阴影） =====
    const terraceList = [
      [-11.2, -2.2, 0, 6.4, 5.2, 5.2, 0xe8d9be], [-17.8, -2.4, 0, 6.2, 4.9, 5.0, 0xc97b63],
      [-2.0, -12.8, 0, 7.2, 5.6, 5.4, 0xe6dfd1], [-10.5, -12.6, 0, 6.8, 5.1, 5.2, 0x9ab09e],
      [-17.5, -12.8, 0, 6.2, 5.4, 5.2, 0xdfb882], [14.8, -4.5, -PI / 2, 7.0, 5.1, 5.2, 0xe8d9be],
      [15.2, -13.0, -PI / 2, 6.8, 5.5, 5.2, 0xc97b63], [14.8, 14.5, -PI / 2, 6.8, 4.9, 5.2, 0xe6dfd1],
      [15.2, 22.5, -PI / 2, 6.6, 5.3, 5.2, 0x9ab09e], [-4.5, 15.2, PI, 7.4, 5.1, 5.2, 0xc97b63],
      [-12.8, 15.2, PI, 7.0, 5.4, 5.2, 0xe8d9be], [-31.0, -2.5, 0, 8.0, 5.4, 5.6, 0xe6dfd1],
      [-40.5, -2.5, 0, 8.5, 5.8, 5.6, 0xc97b63], [-50.5, -2.5, 0, 8.0, 5.0, 5.6, 0x9ab09e],
      [-32.0, -14.0, 0, 8.2, 5.6, 5.6, 0xdfb882], [-42.5, -14.0, 0, 8.5, 5.2, 5.6, 0xe8d9be],
      [-3.5, -31.0, 0, 8.4, 5.8, 5.6, 0xc97b63], [-13.5, -31.0, 0, 8.2, 5.2, 5.6, 0xf2ece0],
      [-24.0, -31.0, 0, 8.0, 5.5, 5.6, 0x9ab09e], [16.5, -31.0, -PI / 2, 8.4, 5.6, 5.6, 0xe8d9be],
      [16.5, -42.0, -PI / 2, 8.2, 5.2, 5.6, 0xdfb882], [38.0, -4.5, -PI / 2, 8.4, 5.4, 5.6, 0xe6dfd1],
      [38.0, -15.5, -PI / 2, 8.6, 5.8, 5.6, 0xc97b63], [38.0, 16.5, -PI / 2, 8.2, 5.1, 5.6, 0x9ab09e],
      [-32.0, 15.5, PI, 8.4, 5.5, 5.6, 0xdfb882], [-4.5, 38.0, PI, 8.6, 5.4, 5.6, 0xe8d9be],
      [-15.5, 38.0, PI, 8.4, 5.8, 5.6, 0xc97b63], [16.5, 38.0, PI, 8.2, 5.2, 5.6, 0xe6dfd1]
    ];

    const nH = terraceList.length;
    const wallIM = new T.InstancedMesh(BX, toon(0xffffff, { map: tex.plaster, worldTex: 0.35, rootAO: true }), nH);
    const trimIM = new T.InstancedMesh(BX, M.trim, nH);
    const roofIM = new T.InstancedMesh(ROOF_PRISM_GEO, M.roof, nH);
    const chimIM = new T.InstancedMesh(BX, M.brick, nH);
    const awnIM  = new T.InstancedMesh(BX, M.awning, nH);
    const balcIM = new T.InstancedMesh(BX, M.iron, nH);
    const winLitMats = [], winDarkMats = [];
    const mH = new T.Matrix4(), mSub = new T.Matrix4(), qSub = new T.Quaternion(), eSub = new T.Euler(), sSub = new T.Vector3(), pSub = new T.Vector3(), cTmp = new T.Color();

    terraceList.forEach(([x, z, rotY, w, h, d, hex], i) => {
      ao(world, x, z, w + 1.8, d + 1.8, 0.146);
      dm.position.set(x, 0.14, z); dm.rotation.set(0, rotY, 0); dm.scale.set(1, 1, 1); dm.updateMatrix();
      mH.copy(dm.matrix);
      const setPart = (im, px, py, pz, sx, sy, sz, rx) => {
        pSub.set(px, py, pz); eSub.set(rx || 0, 0, 0); qSub.setFromEuler(eSub); sSub.set(sx, sy, sz);
        mSub.compose(pSub, qSub, sSub).premultiply(mH); im.setMatrixAt(i, mSub);
      };
      setPart(wallIM, 0, h / 2, 0, w, h, d); wallIM.setColorAt(i, cTmp.setHex(hex));
      setPart(trimIM, 0, h + 0.1, 0, w + 0.24, 0.2, d + 0.24);
      setPart(roofIM, 0, h + 0.2, 0, w + 0.2, 2.35, d + 0.25);
      setPart(chimIM, w * 0.28, h + 1.15, -d * 0.12, 0.56, 1.35, 0.56);
      setPart(awnIM, 0, 2.35, d / 2 + 0.48, w * 0.94, 0.08, 0.96, 0.24);
      setPart(balcIM, 0, 2.95, d / 2 + 0.62, w * 0.92, 0.55, 0.08);

      const cols = Math.max(2, Math.floor(w / 1.9));
      for (let fl = 0; fl < 2; fl++) {
        for (let c = 0; c < cols; c++) {
          const wx = -w / 2 + ((c + 0.5) / cols) * w;
          pSub.set(wx, 1.3 + fl * 2.1, d / 2 + 0.04); eSub.set(0, 0, 0); qSub.setFromEuler(eSub); sSub.set(0.72, 1.12, 0.07);
          const wm = new T.Matrix4().compose(pSub, qSub, sSub).premultiply(mH);
          if ((fl + c) % 2) winLitMats.push(wm); else winDarkMats.push(wm);
        }
      }
    });
    const winLIM = new T.InstancedMesh(BX, M.glassL, winLitMats.length);
    const winDIM = new T.InstancedMesh(BX, M.glassD, winDarkMats.length);
    winLitMats.forEach((m, i) => winLIM.setMatrixAt(i, m));
    winDarkMats.forEach((m, i) => winDIM.setMatrixAt(i, m));
    [wallIM, trimIM, roofIM, chimIM, awnIM, balcIM, winLIM, winDIM].forEach((im) => {
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.frustumCulled = false; world.add(im);
    });

    for (const [lx, lz] of [[10.6, 10.8], [-9.8, 3.6], [-20.8, 3.6], [10.6, -20.8], [10.6, 27.8], [-20.8, 10.8], [27.8, 3.6]]) mkLampPost(world, lx, 0.14, lz, 0, 3.0, true);

    const treeSpecs = [
      [1.05, 3.55, 4.6, 101, 0.22, -0.18], [-4.65, 2.35, 5.7, 102, -0.15, 0.12], [3.55, 1.25, 5.6, 103, 0.18, -0.10],
      [-5.35, -1.85, 6.4, 104, -0.20, -0.10], [3.55, -3.65, 6.6, 105, 0.15, 0.15], [-3.45, -5.45, 7.5, 106, 0.10, -0.12], [0.85, -5.65, 7.7, 107, -0.12, -0.15]
    ];
    for (const [tx, tz, th, sd, lx, lz] of treeSpecs) {
      addTreeGrate(tx, tz);
      mkFineTree(world, tx, 0.14, tz, th, sd, { pal: jacPal, dense: 2, blob: 0.96, leanX: lx * th * 0.4, leanZ: lz * th * 0.4 });
    }

    const aveSpots = [];
    for (let k = -8; k <= 8; k++) {
      const p = k * 6.5;
      if (Math.abs(p) > 6.5 && !isRoad(p, 3.4)) aveSpots.push([p, 0.14, 3.4, 5.6 + (Math.abs(k) % 3) * 0.6]);
      if (Math.abs(p) > 6.5 && !isRoad(p, 11.4)) aveSpots.push([p, 0.14, 11.4, 5.8 + (Math.abs(k) % 3) * 0.5]);
      if (Math.abs(p) > 6.5 && !isRoad(3.4, p)) aveSpots.push([3.4, 0.14, p, 5.8 + (Math.abs(k) % 3) * 0.6]);
      if (Math.abs(p) > 6.5 && !isRoad(11.4, p)) aveSpots.push([11.4, 0.14, p, 6.0 + (Math.abs(k) % 3) * 0.5]);
      if (Math.abs(p) > 8 && !isRoad(p, -20.0)) aveSpots.push([p, 0.14, -20.0, 6.4]);
      if (Math.abs(p) > 8 && !isRoad(-20.0, p)) aveSpots.push([-20.0, 0.14, p, 6.2]);
      if (Math.abs(p) > 8 && !isRoad(p, 27.0)) aveSpots.push([p, 0.14, 27.0, 6.0]);
      if (Math.abs(p) > 8 && !isRoad(27.0, p)) aveSpots.push([27.0, 0.14, p, 6.2]);
    }
    addMidgroundTreeRing(world, aveSpots, jacPal, 188);

    const R = H.rng(2026), groundN = 340;
    const gPetIM = new T.InstancedMesh(PETAL_GEO, basic(0xffffff, { side: T.DoubleSide }), groundN);
    const cList = jacPal.map((c) => new T.Color(c));
    for (let i = 0; i < groundN; i++) {
      let px, pz, py;
      if (i < 170) { const ts = treeSpecs[i % treeSpecs.length], a = R() * PI * 2, rad = 0.4 + R() * 2.2; px = ts[0] + Math.cos(a) * rad; pz = ts[1] + Math.sin(a) * rad; py = !isRoad(px, pz) ? 0.152 : 0.02; }
      else if (i < 300) { px = -26 + R() * 54; pz = -26 + R() * 54; py = !isRoad(px, pz) ? 0.152 : 0.02; }
      else { px = -4.2 + R() * 4.8; pz = 1.45 + R() * 0.9; py = 4.18; }
      dm.position.set(px, py, pz); dm.rotation.set(-PI / 2, R() * 6.28, 0); dm.scale.setScalar(0.65 + R() * 0.75); dm.updateMatrix();
      gPetIM.setMatrixAt(i, dm.matrix); gPetIM.setColorAt(i, cList[i % cList.length]);
    }
    gPetIM.instanceMatrix.needsUpdate = true; if (gPetIM.instanceColor) gPetIM.instanceColor.needsUpdate = true; world.add(gPetIM);

    mkParticles({
      geo: PETAL_GEO, mat: basic(0xffffff, { side: T.DoubleSide }), n: 90, pal: jacPal, seed: 303,
      spawn(p, _, init) { p.x = -12 + p.R() * 26; p.z = -12 + p.R() * 26; p.y = init ? 0.5 + p.R() * 7.5 : 6.2 + p.R() * 3.0; p.vy = -(0.38 + p.R() * 0.36); p.vx = 0.22 + p.R() * 0.22; p.s = 0.65 + p.R() * 0.55; },
      step(p, dt, t) { p.y += p.vy * dt; p.x += (p.vx + Math.sin(t * 1.4 + p.ph) * 0.32) * dt; p.z += Math.cos(t * 1.1 + p.ph) * 0.22 * dt; p.rx += dt * 1.9; p.ry += dt * 1.3; if (p.y < 0.16) this.spawn(p, 0, false); }
    });


    // ===== 远景地标剪影：悉尼海港大桥 + 悉尼歌剧院白帆天际线 =====
    const lmG = new T.Group(); lmG.position.set(16, 0, -96); lmG.rotation.y = -0.18; world.add(lmG);
    const bridgeM = toon(0x7e8ba8), pylonM = toon(0x9ca3b5), sailM = toon(0xf6f4f0, { side: T.DoubleSide });
    // 悉尼海港大桥（双花岗岩桥塔 + 钢拱 + 桥面 + 吊索）
    for (const px of [-24, 24]) bx(lmG, pylonM, px, 11, 0, 3.6, 22, 3.6, false);
    bx(lmG, bridgeM, 0, 8.5, 0, 74, 1.4, 2.4, false);
    const archC = new T.CatmullRomCurve3([V(-23, 8.5, 0), V(-12, 18.5, 0), V(0, 22.5, 0), V(12, 18.5, 0), V(23, 8.5, 0)]);
    lmG.add(new T.Mesh(new T.TubeGeometry(archC, 20, 0.65, 6, false), bridgeM));
    const archLow = new T.CatmullRomCurve3([V(-23, 6.2, 0), V(-12, 15.2, 0), V(0, 18.8, 0), V(12, 15.2, 0), V(23, 6.2, 0)]);
    lmG.add(new T.Mesh(new T.TubeGeometry(archLow, 20, 0.45, 6, false), bridgeM));
    for (let x = -20; x <= 20; x += 4) { const h = 10.5 * (1 - (x / 23) * (x / 23)); bx(lmG, bridgeM, x, 8.5 + h * 0.5, 0, 0.25, h, 0.25, false); }
    // 悉尼歌剧院（标志性白色层叠风帆剪影）
    const opG = new T.Group(); opG.position.set(42, 0, 10); lmG.add(opG);
    bx(opG, pylonM, 0, 1.2, 0, 22, 2.4, 10, false);
    for (const [sx, sh, sr, rot] of [[-6.5, 8.5, 3.8, -0.25], [-2.5, 11.2, 4.6, -0.22], [1.8, 7.6, 3.4, -0.18], [5.8, 9.6, 4.0, 0.22], [9.2, 6.4, 3.0, 0.25]]) {
      const shM = new T.Mesh(new T.SphereGeometry(sr, 10, 8, 0, PI * 0.72, 0, PI * 0.55), sailM);
      shM.position.set(sx, 2.2, 0); shM.scale.set(1.0, sh / sr, 0.9); shM.rotation.z = rot; opG.add(shM);
    }
    // 悉尼海港大桥拱顶暖白夜景灯串 + 歌剧院白帆底部洗墙暖光（#11）
    for (let x = -22; x <= 22; x += 4.4) {
      const y = 8.5 + 14.0 * (1 - (x / 23) * (x / 23));
      addGlow(lmG, x, y + 0.4, 0.6, 2.6, 0xfff0c4, 0.72);
    }
    for (const sx of [-6.5, -2.5, 2.2, 6.2]) addGlow(opG, sx, 3.5, 3.2, 6.5, 0xffd28a, 0.42);


    // ===== 主转角楼底商：JACARANDA CAFÉ（手绘店招横幅 + 铁艺侧挂牌 + 暖色条纹雨篷 + 橱窗甜品柜） =====
    const mkShopSignTex = (title, sub, bgHex, txtHex, accentHex) => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 72;
      const g = c.getContext('2d');
      g.fillStyle = bgHex; g.fillRect(0, 0, 256, 72);
      g.strokeStyle = accentHex; g.lineWidth = 4; g.strokeRect(5, 5, 246, 62);
      g.fillStyle = txtHex; g.font = 'bold 25px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(title, 128, 30);
      g.fillStyle = accentHex; g.font = '600 13px sans-serif';
      g.fillText(sub, 128, 53);
      const t = new T.CanvasTexture(c); t.needsUpdate = true; return t;
    };

    // 主楼正立面底商招牌与咖啡雨篷
    const mainSign = new T.Mesh(BX, toon(0xffffff, { map: mkShopSignTex('JACARANDA CAFÉ', 'COFFEE · PATISSERIE', '#382a4d', '#fff8ee', '#e8c27a') }));
    mainSign.position.set(-1.25, 2.02, 2.80); mainSign.scale.set(2.85, 0.56, 0.12); mainSign.castShadow = true; bldg.add(mainSign);
    addGlow(bldg, -1.25, 2.02, 2.95, 1.8, 0xffe09c, 0.45);
    // 复古悬挑铁艺侧挂招牌（Blade Sign）
    bx(bldg, M.iron, 2.86, 2.05, 2.38, 0.55, 0.04, 0.04, false).rotation.y = -PI / 4;
    const blade = new T.Mesh(BX, toon(0xffffff, { map: mkShopSignTex('CAFÉ', 'OPEN', '#382a4d', '#fff8ee', '#e8c27a') }));
    blade.position.set(3.05, 1.82, 2.58); blade.rotation.y = -PI / 4; blade.scale.set(0.56, 0.36, 0.05); bldg.add(blade);
    // 主楼底商条纹遮阳篷
    for (let i = 0; i < 8; i++) {
      bx(bldg, toon(i % 2 ? 0x6d57c2 : 0xfff8ee), -2.5 + (i + 0.5) * 0.36, 1.76, 3.05, 0.35, 0.04, 0.72, true).rotation.x = 0.36;
    }

    // ===== #10 澳洲红邮筒、街角路牌与露天咖啡遮阳伞座 =====
    const postbox = new T.Group(); postbox.position.set(3.45, 0.14, 3.35); world.add(postbox);
    cyl(postbox, toon(0xd63c36, { rim: true }), 0, 0.52, 0, 0.22, 1.04, true);
    ball(postbox, toon(0xc22e28), 0, 1.04, 0, 0.23, true);
    bx(postbox, M.iron, 0, 0.84, 0.20, 0.18, 0.045, 0.06, false);
    addCircleObstacle(3.45, 3.35, 0.35, 0.22);

    const signP = new T.Group(); signP.position.set(3.85, 0.14, 3.85); world.add(signP);
    cyl(signP, M.iron, 0, 1.35, 0, 0.035, 2.7, true);
    bx(signP, toon(0x284b7a), 0.36, 2.52, 0, 0.76, 0.16, 0.04, true);
    bx(signP, toon(0x284b7a), 0, 2.34, -0.36, 0.04, 0.16, 0.76, true);
    addCircleObstacle(3.85, 3.85, 0.22, 0.2);

    const addCafeTable = (tx, tz, clothHex, umbHex) => {
      const cg = new T.Group(); cg.position.set(tx, 0.14, tz); world.add(cg);
      cyl(cg, M.iron, 0, 0.36, 0, 0.03, 0.72, true);
      cyl(cg, M.iron, 0, 0.03, 0, 0.24, 0.04, false);
      cyl(cg, toon(clothHex || 0xfff8ee, { rim: true }), 0, 0.73, 0, 0.44, 0.05, true);
      cyl(cg, M.cream, -0.14, 0.80, 0.08, 0.04, 0.09, false);
      cyl(cg, M.cream, 0.15, 0.80, -0.06, 0.04, 0.09, false);
      cyl(cg, M.pot, 0, 0.82, 0, 0.045, 0.12, false);
      ball(cg, M.flP, 0, 0.91, 0, 0.055, false);
      if (umbHex) {
        cyl(cg, M.woodD, 0, 1.38, 0, 0.028, 1.35, true);
        for (let i = 0; i < 6; i++) {
          const seg = new T.Mesh(new T.ConeGeometry(1.05, 0.34, 4, 1, false, (i / 6) * PI * 2, PI / 3), toon(i % 2 ? umbHex : 0xfffaf0, { rim: true }));
          seg.position.y = 2.08; seg.castShadow = true; cg.add(seg);
        }
      }
      for (const sx of [-0.62, 0.62]) {
        const ch = new T.Group(); ch.position.set(sx, 0, 0); ch.rotation.y = sx < 0 ? PI / 2 : -PI / 2; cg.add(ch);
        bx(ch, M.wood, 0, 0.42, 0, 0.38, 0.045, 0.38, true);
        bx(ch, M.wood, 0, 0.68, -0.17, 0.36, 0.48, 0.04, true);
        for (const [lx, lz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) cyl(ch, M.iron, lx, 0.21, lz, 0.018, 0.42, false);
      }
      ao(world, tx, tz, 1.6, 1.2, 0.148);
    };
    addCafeTable(-6.8, 2.75, 0xfff4e6, 0xe86b6b);
    addCafeTable(-9.8, 2.75, 0xfce4ec, 0x7a64c9);
    addCafeTable(12.4, -3.0, 0xe8f5e9, 0x4ca372);
    addCafeTable(-4.5, 11.4, 0xfff4e6, 0xf2a649);

    // ===== 沿街 8 间完整实体商铺（独立配色外墙围框 + 手绘店招 + 玻璃门 + 橱窗陈列 + 悬挑挂牌） =====
    const addShopFront = (x, z, rotY, w, cfg) => {
      const sg = new T.Group(); sg.position.set(x, 0.14, z); sg.rotation.y = rotY; world.add(sg);
      const frameM = toon(cfg.frame, { rim: true });
      // 一楼独立木质/彩漆商铺外立面边框（打破千篇一律的洋楼墙面！）
      bx(sg, frameM, 0, 1.28, 0.06, w * 0.92, 2.56, 0.16, true);
      // 精致手绘文字店招
      const sTex = mkShopSignTex(cfg.title, cfg.sub, cfg.signBg, '#fffaf0', cfg.accent);
      const signM = new T.Mesh(BX, toon(0xffffff, { map: sTex }));
      signM.position.set(0, 2.38, 0.16); signM.scale.set(w * 0.80, 0.48, 0.08); sg.add(signM);
      addGlow(sg, 0, 2.38, 0.28, 1.7, 0xffdc96, 0.52);
      // 悬挑小侧挂牌
      bx(sg, M.iron, w * 0.45, 2.32, 0.36, 0.04, 0.04, 0.45, false);
      bx(sg, toon(cfg.signBg), w * 0.45, 2.12, 0.48, 0.04, 0.32, 0.36, false);

      // 彩色条纹遮阳篷
      for (let i = 0; i < 8; i++) {
        const sx = -w * 0.42 + (i + 0.5) * (w * 0.84 / 8);
        bx(sg, toon(i % 2 ? cfg.aw1 : cfg.aw2), sx, 2.02, 0.54, (w * 0.84 / 8) * 0.96, 0.045, 0.92, true).rotation.x = 0.34;
      }

      // 左侧玻璃店门 + 右侧宽大明亮陈列橱窗
      bx(sg, M.trim, -w * 0.27, 0.98, 0.14, 1.04, 1.88, 0.06, false);
      bx(sg, M.glassL, -w * 0.27, 1.12, 0.16, 0.84, 1.32, 0.04, false);
      bx(sg, frameM, -w * 0.27, 0.34, 0.165, 0.86, 0.44, 0.03, false);
      cyl(sg, M.gold, -w * 0.27 + 0.32, 0.95, 0.20, 0.018, 0.16, false);

      bx(sg, M.trim, w * 0.14, 1.10, 0.14, w * 0.48, 1.48, 0.06, false);
      bx(sg, M.glassL, w * 0.14, 1.10, 0.16, w * 0.44, 1.32, 0.04, false);
      bx(sg, M.cream2, w * 0.14, 0.34, 0.22, w * 0.48, 0.12, 0.22, true);
      addLampPool(sg, 0, 0.02, 1.0, 2.1, 0xffd584, 0.34);

      if (cfg.kind === 'florist') {
        bx(sg, M.wood, w * 0.14, 0.24, 0.68, w * 0.52, 0.46, 0.48, true);
        const fCols = [0xff8fab, 0xffe066, 0x9c7ef0, 0xff7b54, 0xffffff];
        for (let k = 0; k < 5; k++) {
          const fx = w * 0.14 - w * 0.20 + k * (w * 0.10);
          cyl(sg, M.pot, fx, 0.56, 0.68, 0.11, 0.22, true);
          ball(sg, toon(fCols[k], { rim: true }), fx, 0.74, 0.68, 0.16, false);
        }
      } else if (cfg.kind === 'bakery') {
        bx(sg, M.woodD, -w * 0.36, 0.46, 0.68, 0.48, 0.72, 0.07, true).rotation.x = -0.18;
        bx(sg, toon(0x282d36), -w * 0.36, 0.48, 0.72, 0.38, 0.50, 0.03, false).rotation.x = -0.18;
        bx(sg, M.wood, w * 0.14, 0.40, 0.58, 1.25, 0.78, 0.44, true);
        for (let k = -1; k <= 1; k++) ball(sg, toon(0xe6a154), w * 0.14 + k * 0.34, 0.85, 0.58, 0.11, false);
      } else if (cfg.kind === 'bookshop') {
        bx(sg, M.wood, w * 0.14, 0.38, 0.64, 1.55, 0.68, 0.42, true);
        const bCols = [0xd9534f, 0x428bca, 0x5cb85c, 0xf0ad4e, 0x9b59b6];
        for (let k = 0; k < 8; k++) bx(sg, toon(bCols[k % 5]), w * 0.14 - 0.56 + k * 0.16, 0.80, 0.64, 0.09, 0.22, 0.18, false);
      } else if (cfg.kind === 'gelato') {
        bx(sg, toon(0xfffaf0), w * 0.14, 0.46, 0.64, 1.35, 0.82, 0.52, true);
        for (let k = -1; k <= 1; k++) ball(sg, toon([0xff9ec4, 0x98e6c4, 0xffe066][k + 1]), w * 0.14 + k * 0.32, 0.94, 0.64, 0.12, false);
      } else if (cfg.kind === 'grocer') {
        for (let k = 0; k < 3; k++) {
          const gx = w * 0.14 + (k - 1) * 0.56;
          bx(sg, M.wood, gx, 0.28, 0.66, 0.48, 0.34, 0.42, true).rotation.x = 0.22;
          const fc = [0xff8c42, 0xe84848, 0xffd24c][k];
          for (let j = -1; j <= 1; j++) ball(sg, toon(fc), gx + j * 0.12, 0.48, 0.66, 0.075, false);
        }
      } else {
        for (const sx of [-w * 0.38, w * 0.38]) { cyl(sg, M.pot, sx, 0.22, 0.55, 0.16, 0.34, true); ball(sg, M.leaf, sx, 0.52, 0.55, 0.22, false); }
      }
    };

    addShopFront(-11.2, 0.44, 0, 5.8, { title: 'SWEET BAKERY', sub: 'FRESH CROISSANTS', frame: 0x8c3c36, signBg: 0xb8463e, accent: 0xffe09c, aw1: 0xe86b6b, aw2: 0xfff8ee, kind: 'bakery' });
    addShopFront(-17.8, 0.12, 0, 5.6, { title: 'BLOOM FLORIST', sub: 'FRESH FLOWERS', frame: 0x356b4c, signBg: 0x2d5e42, accent: 0xffe2a8, aw1: 0x5aa86e, aw2: 0xfffaf0, kind: 'florist' });
    addShopFront(12.2, -4.5, -PI / 2, 6.2, { title: 'HARBOUR BOOKS', sub: 'RARE & COFFEE', frame: 0x2c486b, signBg: 0x223854, accent: 0xf2d08a, aw1: 0x4a78a8, aw2: 0xfff8ee, kind: 'bookshop' });
    addShopFront(12.6, -13.0, -PI / 2, 6.0, { title: 'GELATO BAR', sub: 'ARTISAN ICE CREAM', frame: 0x529e8d, signBg: 0x3d8273, accent: 0xffd2dc, aw1: 0xff9eb5, aw2: 0xfffaf0, kind: 'gelato' });
    addShopFront(-4.5, 12.6, PI, 6.6, { title: 'VINYL & BREW', sub: 'RECORDS · ESPRESSO', frame: 0x8c5630, signBg: 0x4a3122, accent: 0xf5b962, aw1: 0xf2a649, aw2: 0xfff8ee, kind: 'bakery' });
    addShopFront(-12.8, 12.6, PI, 6.2, { title: 'CORNER GROCER', sub: 'ORGANIC MARKET', frame: 0x5b7a44, signBg: 0x466332, accent: 0xffe885, aw1: 0xe6b84c, aw2: 0xfffaf0, kind: 'grocer' });
    addShopFront(12.2, 14.5, -PI / 2, 6.0, { title: 'ART GALLERY', sub: 'SYDNEY STUDIO', frame: 0x593a6b, signBg: 0x422852, accent: 0xe6c8f5, aw1: 0x7c5ca8, aw2: 0xfffaf0, kind: 'gallery' });
    addShopFront(12.6, 22.5, -PI / 2, 5.8, { title: 'TEA HOUSE', sub: 'MATCHA & SWEETS', frame: 0x7c5c42, signBg: 0x5c422c, accent: 0xd8ebba, aw1: 0x6ea66c, aw2: 0xfffaf0, kind: 'gallery' });

    // ===== 街角意式冰淇淋小推车（红白条纹棚） + 夜间暖色街景串灯 =====
    const gCart = new T.Group(); gCart.position.set(11.4, 0.14, 1.4); gCart.rotation.y = -PI / 2; world.add(gCart);
    bx(gCart, toon(0xfff5e8, { rim: true }), 0, 0.56, 0, 1.25, 0.68, 0.66, true);
    bx(gCart, toon(0xff9eb5), 0, 0.92, 0, 1.32, 0.08, 0.72, true);
    for (const sx of [-0.56, 0.56]) {
      cyl(gCart, M.woodD, sx, 1.35, -0.28, 0.025, 0.95, true);
      cyl(gCart, M.woodD, sx, 1.35,  0.28, 0.025, 0.95, true);
      cyl(gCart, M.iron, sx * 0.7, 0.24, 0.34, 0.22, 0.06, true).rotation.x = PI / 2;
      cyl(gCart, M.iron, sx * 0.7, 0.24, -0.34, 0.22, 0.06, true).rotation.x = PI / 2;
    }
    for (let i = 0; i < 6; i++) bx(gCart, toon(i % 2 ? 0xff7b89 : 0xfffaf0), -0.58 + (i + 0.5) * 0.23, 1.85, 0, 0.22, 0.06, 0.92, true);
    addGlow(gCart, 0, 1.62, 0, 1.3, 0xffd890, 0.55);

    // 街道暖色串灯（挂在主街行道树与商铺之间）
    const sBulbM = basic(0xffeaa8);
    for (const [a, b] of [[V(-4.6, 3.8, 2.3), V(-11.2, 3.6, 0.6)], [V(-11.2, 3.6, 0.6), V(-17.8, 3.6, 0.3)], [V(3.5, 3.8, -3.6), V(12.0, 3.6, -4.5)]]) {
      for (let i = 1; i <= 6; i++) {
        const u = i / 7, p = a.clone().lerp(b, u); p.y -= Math.sin(u * PI) * 0.42;
        ball(world, sBulbM, p.x, p.y, p.z, 0.048, false);
        addGlow(world, p.x, p.y, p.z, 0.62, 0xffe08a, 0.45);
      }
    }

    // ===== 路边停靠的 2 辆复古莫兰迪色小轿车 =====
    const addRetroCar = (cx, cz, rotY, bodyHex) => {
      const car = new T.Group(); car.position.set(cx, 0.02, cz); car.rotation.y = rotY; world.add(car);
      const bm = toon(bodyHex, { rim: true }), roofM = toon(0xfffaf0, { rim: true });
      bx(car, bm, 0, 0.48, 0, 1.52, 0.54, 3.15, true);
      bx(car, roofM, 0, 0.96, -0.12, 1.32, 0.48, 1.62, true);
      bx(car, M.glassD, 0, 0.96, 0.70, 1.18, 0.38, 0.06, false);
      bx(car, M.glassD, 0, 0.96, -0.94, 1.18, 0.38, 0.06, false);
      for (const [wx, wz] of [[-0.76, 0.98], [0.76, 0.98], [-0.76, -0.98], [0.76, -0.98]]) cyl(car, M.iron, wx, 0.26, wz, 0.26, 0.16, true).rotation.z = PI / 2;
      for (const sx of [-0.52, 0.52]) {
        ball(car, H.lampMat, sx, 0.52, 1.58, 0.10, false);
        ball(car, toon(0xe64848), sx, 0.52, -1.58, 0.08, false);
      }
      ao(world, cx, cz, 2.2, 3.8, 0.02);
    };
    addRetroCar(5.55, -8.5, 0, 0x82b3b8);
    addRetroCar(-8.8, 5.55, PI / 2, 0xe8b27c);

    // ===== 热闹的悉尼街区人物（平滑曲线漫步 + 驻足逛橱窗 + 咖啡客 + 拍照游客 + 遛狗人） =====
    mkNPC(world, { mode: 'walk', y: 0.14, speed: 1.05, path: [[-18, 3.0], [-9, 3.1], [2.6, 3.1], [2.7, -4], [2.7, -13], [3.5, -13], [3.5, 3.6], [-9, 3.6], [-18, 3.5]], u0: 0.12, top: 0xe67e73, bot: 0x3b4861, hair: 0x2e211b, hairStyle: 'long', prop: 'bag', bagCol: 0xf4c266 });
    mkNPC(world, { mode: 'walk', y: 0.14, speed: 0.95, path: [[11.2, 15], [11.2, 2], [11.2, -14], [11.9, -14], [11.9, 2], [11.9, 15]], u0: 0.35, top: 0x5c85b8, bot: 0xd9ccb8, hair: 0x4a3525, prop: 'coffee' });
    mkNPC(world, { mode: 'walk', y: 0.14, speed: 1.08, path: [[-18, 11.2], [-4, 11.2], [12, 11.2], [12, 12.0], [-4, 12.0], [-18, 12.0]], u0: 0.22, top: 0x7cb588, outfit: 'dress', hair: 0x5c3c28, hairStyle: 'bun', prop: 'bag', bagCol: 0xff9eb5 });
    const dogPath = [[2.3, -13], [2.3, 2.8], [-12, 2.8], [-12, 3.4], [2.9, 3.4], [2.9, -13]];
    mkNPC(world, { mode: 'walk', y: 0.14, speed: 1.0, path: dogPath, u0: 0.0, top: 0xdba058, bot: 0x4a5568, hair: 0x362820, hairStyle: 'hat', hatCol: 0x526b96 });
    mkCuteDog(world, dogPath, 0.14, 1.0);
    // 露天遮阳伞咖啡座聊天的顾客
    mkNPC(world, { mode: 'sit', x: -7.42, y: 0.14, z: 2.75, rotY: PI / 2, top: 0x9b7ed8, bot: 0x3a3f54, hair: 0x382820, hairStyle: 'bun', prop: 'coffee' });
    mkNPC(world, { mode: 'sit', x: -6.18, y: 0.14, z: 2.75, rotY: -PI / 2, top: 0xf2c06b, bot: 0x4a5a6e, hair: 0x523b2c });
    mkNPC(world, { mode: 'sit', x: 11.78, y: 0.14, z: -3.0, rotY: PI / 2, top: 0x6ca898, bot: 0x3b4252, hair: 0x2a201b, prop: 'coffee' });
    mkNPC(world, { mode: 'sit', x: -5.12, y: 0.14, z: 11.4, rotY: PI / 2, top: 0xe68a7c, outfit: 'dress', hair: 0x4a3224, hairStyle: 'long', prop: 'coffee' });
    // 蓝花楹树下拍照游客（带偶尔快门闪光）
    mkNPC(world, { mode: 'photo', x: -1.8, y: 0.14, z: 3.35, rotY: 2.45, top: 0xff9eb5, outfit: 'dress', hair: 0x3d2a22, hairStyle: 'long', prop: 'camera' });
    mkNPC(world, { mode: 'photo', x: 11.4, y: 0.14, z: 2.6, rotY: -2.2, top: 0x6b9bd2, bot: 0xe6dcc8, hair: 0x2c221d, prop: 'camera' });
    // 逛花店、烘焙店、书店与冰淇淋车的顾客
    mkNPC(world, { mode: 'stand', x: -17.6, y: 0.14, z: 1.55, rotY: PI, top: 0xf2a2b8, outfit: 'dress', hair: 0x4f3524, hairStyle: 'hat', hatCol: 0xf5e3c4 });
    mkNPC(world, { mode: 'stand', x: -11.6, y: 0.14, z: 1.65, rotY: PI - 0.3, top: 0x7a96c9, bot: 0x3e4554, hair: 0x2e2420, prop: 'bag', bagCol: 0xe68a5c });
    mkNPC(world, { mode: 'stand', x: 11.1, y: 0.14, z: -4.6, rotY: PI / 2, top: 0x85b378, bot: 0x454e5e, hair: 0x3b2c26 });
    mkNPC(world, { mode: 'stand', x: 10.65, y: 0.14, z: 1.4, rotY: PI / 2, top: 0xffb366, bot: 0x4a5568, hair: 0x3b2c26, hairStyle: 'beanie', hatCol: 0x6d57c2 });

    createSheep3D({ sceneKey: 'sydney', sheepSpawn: [-0.25, 0.14, 3.15], sheepScale: 0.92, getHeight: (x, z) => (!isRoad(x, z) ? 0.14 : 0.02), isWalkable: (x, z) => Math.hypot(x, z) < 9.2 });
  };
})(window);
