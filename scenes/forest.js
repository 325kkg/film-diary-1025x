/* scenes/forest.js (v11) — 静谧密林谷地树屋（动态太阳角度丁达尔光束 + 锯齿精模松林 + 溪石波纹） */
(function (global) {
  'use strict';
  global.SCN = global.SCN || {};

  global.SCN.forest = function (S, H) {
    const { T, PI, V, dm, toon, basic, addOutline, bx, cyl, ball, ao, addGlow, addWaterRing, addBoxObstacle, addCircleObstacle, addCamCollider, mkNPC, mkFineTree, addMidgroundTreeRing, addMidgroundPineRing, mkPine, mkRiverWater, mkParticles, spawnPetalBurst, addSkyDome, addInfiniteGround, addDistantHills, createSheep3D, tex } = H;

    S.tgt.set(0.0, 2.4, 0.2);
    S.th = 0.55; S.ph = 1.15; S.dB = 20.8;
    S.todOverrides = { day: { sun: [0xf2ffe8, 0.88, [10, 17, 11]], hs: 0xcbeed8, hg: 0xc4d9b0, hi: 0.84 } };

    addSkyDome({
      day:   { skyTop: 0x86c9b8, skyHor: 0xe6f5dc, skyBot: 0xc2dfb0, fog: 0xdff0d4, fogD: 0.0065 },
      dusk:  { skyTop: 0x6f73b8, skyHor: 0xf7b992, skyBot: 0x998882, fog: 0xdfb49b, fogD: 0.0078 },
      night: { skyTop: 0x0e1836, skyHor: 0x1d2f52, skyBot: 0x101c30, fog: 0x182845, fogD: 0.0095 }
    });
    addDistantHills(0x3f7d52, 82, 18, 14, 28, 601);

    const creekZ = (x) => 4.2 + Math.sin(x * 0.16) * 1.4;
    const hFn = (x, z) => {
      const dz = Math.abs(z - creekZ(x));
      if (dz < 1.35) return -0.42 + (dz / 1.35) * 0.42;
      const r = Math.hypot(x, z), basin = Math.min(1, Math.max(0, (r - 6.0) / 11));
      return basin * (3.2 + 0.9 * Math.sin(x * 0.11) * Math.cos(z * 0.11));
    };

    addInfiniteGround({
      size: 280, heightFn: hFn, caustics: true,
      colorFn: (x, z, y) => {
        if (y < -0.02) return 0x8faea8;
        const pathD = Math.abs(x - Math.sin(z * 0.25) * 1.8);
        if (pathD < 0.95 && z > -1 && z < 36) return 0xc9ab82;
        return Math.sin(x * 0.22 + z * 0.22) > 0 ? 0x64a65a : 0x579950;
      }
    });

    mkRiverWater({ width: 2.8, length: 220, y: -0.08, streamZ: creekZ, bankTint: 0x4ca358 });

    const world = new T.Group();
    S.scene.add(world);

    const M = {
      wood: toon(0xb57b48, { map: tex.wood, worldTex: 0.6, rim: true }), woodD: toon(0x825530, { map: tex.wood, worldTex: 0.6 }),
      roof: toon(0x4a7d52, { map: tex.roof, worldTex: 0.55, rim: true }), roofD: toon(0x3a6642, { map: tex.roof, worldTex: 0.55 }),
      moss: toon(0x7cc464), rock: toon(0x98a4a6), mRed: toon(0xe85454, { rim: true }),
      mStem: toon(0xfaf0dc), vine: toon(0x4a9452), white: basic(0xffffff)
    };

    const deck = new T.Group(); deck.position.set(-1.2, 0, -1.6); world.add(deck);
    ao(world, -1.2, -1.6, 5.5, 5.5, 0.025);
    addBoxObstacle(-3.1, 0.8, -3.3, 0.3, 0.4);

    for (const [lx, lz] of [[-1.4, -1.2], [1.4, -1.2], [-1.4, 1.2], [1.4, 1.2]]) {
      cyl(deck, M.woodD, lx, 1.15, lz, 0.14, 2.35, true);
      for (let k = 0; k < 4; k++) ball(deck, M.vine, lx + Math.cos(k * 1.5) * 0.16, 0.4 + k * 0.48, lz + Math.sin(k * 1.5) * 0.16, 0.085, false);
    }
    for (let i = 0; i < 9; i++) bx(deck, i % 2 ? M.wood : M.woodD, 0, 2.25, -1.32 + i * 0.33, 3.55, 0.12, 0.28, true);
    const cabinBody = addCamCollider(bx(deck, M.wood, -0.25, 3.2, -0.2, 2.3, 1.75, 2.0, true));
    addOutline(cabinBody, 0.02);
    bx(deck, H.glassL, -0.25, 3.25, 0.82, 0.72, 0.65, 0.06, false); bx(deck, H.glassL, 0.92, 3.25, -0.2, 0.06, 0.65, 0.72, false);
    for (let i = 0; i < 10; i++) {
      const rx = -1.6 + (i + 0.5) * (2.75 / 10);
      bx(deck, i % 2 ? M.roof : M.roofD, rx, 4.45, -0.78, 0.25, 0.14, 1.65, true).rotation.x = -0.58;
      bx(deck, i % 2 ? M.roof : M.roofD, rx, 4.45, 0.38, 0.25, 0.14, 1.65, true).rotation.x = 0.58;
    }
    for (const sx of [-1.5, -0.75, 0, 0.75, 1.5]) bx(deck, M.woodD, sx, 2.68, 1.42, 0.07, 0.72, 0.07, true);
    bx(deck, M.woodD, 0, 3.02, 1.42, 3.2, 0.08, 0.08, true);

    const lad = new T.Group(); lad.position.set(1.15, 0, 1.65); lad.rotation.x = -0.34; deck.add(lad);
    cyl(lad, M.woodD, -0.26, 1.25, 0, 0.045, 2.55, true); cyl(lad, M.woodD, 0.26, 1.25, 0, 0.045, 2.55, true);
    for (let i = 0; i < 6; i++) bx(lad, M.wood, 0, 0.35 + i * 0.38, 0, 0.56, 0.06, 0.07, true);
    for (let i = 0; i < 7; i++) { const u = i / 6; bx(deck, M.wood, 1.9 + u * 2.6, 2.2 - Math.sin(u * PI) * 0.28, -0.4, 0.32, 0.06, 0.95, true); }
    // #23 悬索桥两侧下垂麻绳护栏与竖向吊绳
    const ropeM = toon(0xd4b684);
    for (const sz of [-0.88, 0.08]) {
      const rCurve = new T.CatmullRomCurve3([V(1.72, 3.02, sz), V(3.2, 2.66, sz), V(4.62, 3.05, sz)]);
      deck.add(new T.Mesh(new T.TubeGeometry(rCurve, 12, 0.024, 5, false), ropeM));
      for (let i = 1; i < 6; i++) {
        const u = i / 6, px = 1.9 + u * 2.6, pyBot = 2.2 - Math.sin(u * PI) * 0.28, pyTop = rCurve.getPoint(u).y;
        cyl(deck, ropeM, px, (pyBot + pyTop) * 0.5, sz, 0.012, pyTop - pyBot, false);
      }
    }

    const chime = new T.Group(); chime.position.set(-1.35, 3.6, 1.15); deck.add(chime);
    for (let i = -1; i <= 1; i++) cyl(chime, M.mStem, i * 0.09, -0.25, 0, 0.02, 0.36 + (i === 0 ? 0.1 : 0), false);
    let chimeBoost = 0;
    S.clickables.push({ mesh: deck, onClick: () => { chimeBoost = 1.4; spawnPetalBurst(V(-1.4, 3.6, -0.4), [0xffe97d, 0x8ad975, 0xfff5cc], 22); if (S.focus) S.focus(V(-1.0, 3.0, -1.2), 15.5, 1.15, 1.4); if (global.SYD_AUDIO) global.SYD_AUDIO.chime(); if (global.sydBubbleSay) global.sydBubbleSay('叮咚～风铃响起，萤火虫飞过来啦 ✨'); } });
    S.anim.push((dt, t) => { if (chimeBoost > 0) chimeBoost = Math.max(0, chimeBoost - dt * 0.8); chime.rotation.z = Math.sin(t * (2.4 + chimeBoost * 5)) * (0.14 + chimeBoost * 0.32); });

    bx(deck, H.lampMat, 1.35, 3.15, 1.35, 0.22, 0.28, 0.22, false);
    const dL = new T.PointLight(0xffcb78, 0, 12, 1.5); dL.position.set(1.35, 3.1, 1.45); deck.add(dL); S.lamps.push(dL);
    addGlow(deck, 1.35, 3.15, 1.35, 1.5, 0xffd280, 0.65);

    for (const bx0 of [0.5, -16.5]) {
      const fBr = new T.Group(); fBr.position.set(bx0, 0.04, creekZ(bx0)); world.add(fBr);
      for (let i = -4; i <= 4; i++) bx(fBr, i % 2 ? M.wood : M.woodD, 0, 0.16, i * 0.34, 1.55, 0.08, 0.28, bx0 === 0.5);
      for (const sx of [-0.72, 0.72]) bx(fBr, M.woodD, sx, 0.56, 0, 0.07, 0.07, 2.8, false);
      if (bx0 === 0.5) for (const sx of [-0.68, 0.68]) addWaterRing(fBr, sx, -0.06, 0, 0.52);
    }

    for (const [px, pz, ph] of [[-5.5, -4.5, 8.2], [-3.2, -6.2, 9.0], [1.8, -5.8, 8.6], [5.2, -4.2, 7.8], [-6.8, 0.8, 7.2], [6.4, 0.5, 7.5], [-5.8, 6.2, 6.6], [6.2, 6.0, 6.8]]) mkPine(world, px, hFn(px, pz), pz, ph, { c1: 0x3b8c58, c2: 0x4ca667 });
    const leafPal = [0x449c4c, 0x5ab55c, 0x74cc68, 0x8ad975];
    mkFineTree(world, 3.6, hFn(3.6, -2.2), -2.2, 6.6, 81, { pal: leafPal, dense: 2 });
    mkFineTree(world, -4.8, hFn(-4.8, 2.2), 2.2, 5.8, 82, { pal: leafPal, dense: 2 });

    const R = H.rng(616), pineSpots = [], broadSpots = [];
    for (let i = 0; i < 126; i++) {
      const a = (i / 126) * PI * 2 + (R() - 0.5) * 0.2, rad = 11.2 + R() * 50.0, px = Math.cos(a) * rad, pz = Math.sin(a) * rad;
      if (Math.abs(pz - creekZ(px)) < 2.2) continue;
      if (i % 5 === 0) broadSpots.push([px, hFn(px, pz), pz, 6.2 + R() * 2.8]); else pineSpots.push([px, hFn(px, pz), pz, 7.2 + R() * 4.8]);
    }
    addMidgroundPineRing(world, pineSpots, { seed: 622, c1: 0x2f784c, c2: 0x3e8f5c });
    addMidgroundTreeRing(world, broadSpots, leafPal, 633);

    const addMushroom = (x, z, s) => {
      const y = hFn(x, z), mg = new T.Group(); mg.position.set(x, y, z); mg.scale.setScalar(s); world.add(mg);
      ao(world, x, z, 0.65 * s, 0.65 * s, y + 0.02);
      cyl(mg, M.mStem, 0, 0.16, 0, 0.08, 0.32, true);
      const cap = new T.Mesh(new T.SphereGeometry(0.24, 10, 7, 0, PI * 2, 0, PI * 0.6), M.mRed); cap.position.y = 0.28; cap.castShadow = true; mg.add(cap);
      ball(mg, M.white, 0.1, 0.42, 0.08, 0.04, false); ball(mg, M.white, -0.11, 0.39, 0.1, 0.035, false);
    };
    addMushroom(2.4, 1.8, 1.15); addMushroom(2.8, 2.1, 0.78); addMushroom(-2.8, 2.4, 1.05); addMushroom(-3.2, 2.1, 0.72); addMushroom(1.8, -0.5, 0.9);
    for (const [rx, rz, rs] of [[3.5, 2.4, 0.55], [-3.8, 1.0, 0.62], [4.2, 0.4, 0.48], [-9.5, 6.2, 0.85], [10.5, -4.5, 0.95]]) {
      const ry = hFn(rx, rz);
      ao(world, rx, rz, rs * 2.6, rs * 2.2, ry + 0.025);
      ball(world, M.rock, rx, ry + rs * 0.38, rz, 1, true).scale.set(rs * 1.25, rs * 0.75, rs * 1.05);
      ball(world, M.moss, rx, ry + rs * 0.72, rz, 1, false).scale.set(rs * 0.60, rs * 0.20, rs * 0.50);
      if (Math.hypot(rx, rz) < 8) addCircleObstacle(rx, rz, rs, 0.25);
    }
    cyl(world, M.woodD, 2.2, hFn(2.2, 2.9) + 0.28, 2.9, 0.42, 0.56, true);
    cyl(world, M.mStem, 2.2, hFn(2.2, 2.9) + 0.565, 2.9, 0.38, 0.02, false);
    ao(world, 2.2, 2.9, 1.1, 1.1, hFn(2.2, 2.9) + 0.025);
    addCircleObstacle(2.2, 2.9, 0.45, 0.25);

    // ===== 动态跟随太阳角度的柔和体积丁达尔光束（边缘视角自动羽化，永不穿帮） =====
    const uRayOp = { value: 0.14 }, uRayCol = { value: new T.Color(0xfff5cc) };
    const rayMat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      uniforms: { uOp: uRayOp, uCol: uRayCol },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform float uOp; uniform vec3 uCol; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){
          float across = sin(vUv.x * 3.14159);
          float along = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
          float facing = pow(abs(dot(normalize(vN), normalize(vV))), 1.4);
          float a = across * across * along * facing * uOp;
          if (a < 0.005) discard;
          gl_FragColor = vec4(uCol, a);
        }`
    });
    const rayGeo = new T.PlaneGeometry(3.2, 13.0);
    const rays = [];
    for (const [bx0, bz0] of [[-1.5, 0.5], [1.8, -0.5], [0.2, 2.0]]) {
      const gRay = new T.Group(); gRay.position.set(bx0, 5.5, bz0);
      const p1 = new T.Mesh(rayGeo, rayMat), p2 = new T.Mesh(rayGeo, rayMat); p2.rotation.y = PI / 2;
      gRay.add(p1, p2); world.add(gRay); rays.push(gRay);
    }
    const qUp = new T.Vector3(0, 1, 0), tmpSun = new T.Vector3();
    S.hooks.push((cur) => {
      uRayOp.value = Math.max(0, (cur.pet - 0.5) * 0.28);
      uRayCol.value.copy(cur.sc);
      tmpSun.copy(cur.sp).normalize();
      for (const r of rays) r.quaternion.setFromUnitVectors(qUp, tmpSun);
    });

    const ffMat = basic(0xffe97d, { transparent: true, opacity: 0 });
    mkParticles({
      geo: new T.SphereGeometry(0.075, 7, 5), mat: ffMat, n: 55, seed: 808, dim: false,
      spawn(p) { p.x = -14 + p.R() * 28; p.z = -14 + p.R() * 28; p.y = 0.6 + p.R() * 4.2; p.s = 0.6 + p.R() * 0.7; },
      step(p, dt, t) { p.x += Math.sin(t * 0.9 + p.ph) * 0.45 * dt; p.y += Math.cos(t * 1.1 + p.ph) * 0.25 * dt; p.z += Math.cos(t * 0.8 + p.ph) * 0.45 * dt; p.s = 0.55 + Math.abs(Math.sin(t * 2.5 + p.ph)) * 0.75; }
    });
    S.hooks.push((cur) => { ffMat.opacity = Math.min(0.95, cur.lamp * 0.65 + chimeBoost * 0.5); });


    // #23 大树树根发光暖黄树洞
    const holG = new T.Group(); holG.position.set(3.6, hFn(3.6, -2.2), -2.2); world.add(holG);
    const hol = ball(holG, H.lampMat, -0.18, 0.45, 0.28, 1, false); hol.scale.set(0.16, 0.24, 0.10);
    addGlow(holG, -0.22, 0.45, 0.36, 1.2, 0xffd27d, 0.55);

    // #24 林间弯叶蕨类灌丛 + 树根暖棕/金黄落叶斑点
    const fernGeo = new T.PlaneGeometry(0.18, 0.58, 1, 3);
    const fp = fernGeo.attributes.position;
    for (let i = 0; i < fp.count; i++) { const y = fp.getY(i) + 0.29, u = y / 0.58; fp.setXYZ(i, fp.getX(i) * (1.0 - u * 0.8), y, u * u * 0.28); }
    fernGeo.computeVertexNormals();
    const fernIM = new T.InstancedMesh(fernGeo, toon(0x3f8f4e, { side: T.DoubleSide }), 180);
    let fi = 0;
    for (let c = 0; c < 36; c++) {
      const fx = (R() - 0.5) * 26, fz = (R() - 0.5) * 24;
      if (Math.abs(fz - creekZ(fx)) < 1.8) continue;
      const fy = hFn(fx, fz);
      for (let k = 0; k < 5 && fi < 180; k++) {
        dm.position.set(fx, fy, fz); dm.rotation.set(0.28, (k / 5) * PI * 2 + c, 0);
        const sc = 0.75 + R() * 0.65; dm.scale.setScalar(sc); dm.updateMatrix();
        fernIM.setMatrixAt(fi++, dm.matrix);
      }
    }
    fernIM.count = fi; fernIM.instanceMatrix.needsUpdate = true; world.add(fernIM);

    const leafGeo = new T.CircleGeometry(0.11, 5); leafGeo.rotateX(-PI / 2);
    const fallIM = new T.InstancedMesh(leafGeo, toon(0xffffff), 160);
    const fallCols = [0xc97b42, 0xe0a64c, 0x9c5a32, 0xd48e48].map((c) => new T.Color(c));
    for (let i = 0; i < 160; i++) {
      const lx = (R() - 0.5) * 24, lz = (R() - 0.5) * 24;
      if (Math.abs(lz - creekZ(lx)) < 1.6) continue;
      dm.position.set(lx, hFn(lx, lz) + 0.025, lz); dm.rotation.set(0, R() * 6.28, 0);
      dm.scale.set(0.7 + R() * 0.9, 1, 0.7 + R() * 0.9); dm.updateMatrix();
      fallIM.setMatrixAt(i, dm.matrix); fallIM.setColorAt(i, fallCols[i % 4]);
    }
    fallIM.instanceMatrix.needsUpdate = true; if (fallIM.instanceColor) fallIM.instanceColor.needsUpdate = true; world.add(fallIM);

    // 森林探险人物：背着登山包走过溪桥的旅人 + 树桩旁观察蘑菇的伙伴
    mkNPC(world, { mode: 'walk', speed: 0.85, path: [[0.5, 1.8], [0.5, 6.2], [0.5, 1.8]], u0: 0.35, top: 0xd98a4a, bot: 0x4a5c46, hair: 0x3b2c26, hairStyle: 'hat', hatCol: 0x6b533b, backpack: true, getH: (x, z) => (Math.abs(z - creekZ(0.5)) < 1.5 ? 0.24 : hFn(x, z)) });
    mkNPC(world, { mode: 'sit', x: 2.2, y: hFn(2.2, 2.9) + 0.42, z: 2.9, rotY: -0.6, top: 0x5c946e, bot: 0x3b4252, hair: 0x2e211b, hairStyle: 'bun', prop: 'coffee' });

    createSheep3D({ sceneKey: 'forest', sheepSpawn: [0.3, hFn(0.3, 1.8), 1.8], sheepScale: 1.0, getHeight: hFn, isWalkable: (x, z) => Math.hypot(x, z) < 8.5 && z < creekZ(x) - 1.5 });
  };
})(window);
