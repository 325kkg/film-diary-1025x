/* scenes/snow.js (v11) — 北欧童话雪谷村落（踩雪脚印 + 锯齿覆雪松林 + 描边雪人彩蛋 + 接地阴影） */
(function (global) {
  'use strict';
  global.SCN = global.SCN || {};

  global.SCN.snow = function (S, H) {
    const { T, PI, V, toon, basic, addOutline, bx, cyl, ball, cone, ao, addGlow, addBoxObstacle, addCircleObstacle, addCamCollider, mkNPC, addMidgroundPineRing, mkPine, mkParticles, spawnPetalBurst, addSkyDome, addInfiniteGround, addDistantHills, createSheep3D, tex } = H;

    S.tgt.set(0.0, 2.2, 0.3);
    S.th = 0.56; S.ph = 1.15; S.dB = 20.5;
    S.todOverrides = { day: { sun: [0xf4faff, 0.96, [12, 14, 10]], hs: 0xd0e6ff, hg: 0xdbe6f5, hi: 0.85 } };

    addSkyDome({
      day:   { skyTop: 0x9ac6f0, skyHor: 0xeef5fc, skyBot: 0xd9e8f5, fog: 0xe6f0fa, fogD: 0.0054 },
      dusk:  { skyTop: 0x7e7fc7, skyHor: 0xffc6b8, skyBot: 0xc2b8d9, fog: 0xe8c4cc, fogD: 0.0068 },
      night: { skyTop: 0x10193d, skyHor: 0x223469, skyBot: 0x162247, fog: 0x1e2e5c, fogD: 0.008 }
    });
    addDistantHills(0xd4e4f5, 86, 18, 16, 32, 701);

    const hFn = (x, z) => {
      const r = Math.hypot(x, z), flat = Math.min(1, Math.max(0, (r - 6.0) / 10));
      return flat * (2.2 + 1.1 * Math.sin(x * 0.09) * Math.cos(z * 0.09));
    };

    addInfiniteGround({ size: 280, heightFn: hFn, snowSparkle: true, colorFn: (x, z, y) => (y > 0.65 ? 0xf0f5fc : 0xe4eef9) });

    const world = new T.Group();
    S.scene.add(world);

    const M = {
      wood: toon(0xa86b42, { map: tex.wood, worldTex: 0.6, rim: true, rootAO: true }), woodD: toon(0x7c4b2c, { map: tex.wood, worldTex: 0.6 }),
      birch: toon(0xf0e8dc), snow: toon(0xf4f8fd, { rim: true }), ice: toon(0xc4e6ff),
      stone: toon(0x98a4b2, { map: tex.plaster, worldTex: 0.45 }), scarf: toon(0xe64848, { rim: true }), carrot: toon(0xff8a3d),
      coal: basic(0x282830), fire1: basic(0xffb83d), fire2: basic(0xff6b35), foot: toon(0xcad9ed)
    };

    const cab = new T.Group(); cab.position.set(-1.3, 0, -1.6); world.add(cab);
    ao(world, -1.3, -1.6, 7.2, 6.6, 0.025);
    addBoxObstacle(-3.6, 1.0, -3.7, 0.5, 0.45);

    bx(cab, M.stone, 0, 0.2, 0, 4.4, 0.4, 3.8, true);
    const cabWall = addCamCollider(bx(cab, M.wood, 0, 1.55, 0, 4.1, 2.35, 3.5, true));
    addOutline(cabWall, 0.016);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) cyl(cab, M.birch, -1.7 + c * 0.14, 0.48 + r * 0.12, 1.98, 0.06, 0.42, true).rotation.x = PI / 2;
    bx(cab, M.woodD, 0, 3.65, -1.12, 4.75, 0.18, 3.05, true).rotation.x = -0.82; bx(cab, M.woodD, 0, 3.65, 1.12, 4.75, 0.18, 3.05, true).rotation.x = 0.82;
    bx(cab, M.snow, 0, 3.82, -1.1, 4.85, 0.22, 3.12, true).rotation.x = -0.82; bx(cab, M.snow, 0, 3.82, 1.1, 4.85, 0.22, 3.12, true).rotation.x = 0.82;
    for (let i = -4; i <= 4; i++) cone(cab, M.ice, i * 0.52, 2.48, 2.15, 0.045, 0.28 + (i % 2 ? 0.1 : 0), false).rotation.x = PI;
    bx(cab, M.woodD, -0.75, 1.15, 1.78, 0.92, 1.55, 0.08, false);
    bx(cab, H.lampMat, -0.75, 2.12, 1.98, 0.2, 0.24, 0.2, false);
    addGlow(cab, -0.75, 2.12, 2.02, 1.35, 0xffd280, 0.62);
    bx(cab, H.glassL, 0.85, 1.45, 1.78, 0.95, 0.95, 0.08, false); bx(cab, M.snow, 0.85, 0.96, 1.88, 1.08, 0.1, 0.2, false);
    bx(cab, M.woodD, 0.85, 1.45, 1.83, 0.06, 0.95, 0.03, false); bx(cab, M.woodD, 0.85, 1.45, 1.83, 0.95, 0.06, 0.03, false);
    bx(cab, H.glassL, 2.08, 1.45, 0, 0.08, 0.95, 0.95, false);
    bx(cab, M.stone, 1.2, 4.35, -0.65, 0.62, 1.4, 0.62, true); bx(cab, M.snow, 1.2, 5.1, -0.65, 0.72, 0.14, 0.72, false);

    const sled = new T.Group(); sled.position.set(1.65, 0.04, 2.35); sled.rotation.y = -0.35; cab.add(sled);
    bx(sled, M.scarf, 0, 0.22, 0, 0.56, 0.06, 1.15, true);
    for (const sx of [-0.24, 0.24]) bx(sled, M.woodD, sx, 0.08, 0, 0.05, 0.08, 1.32, true);

    const pit = new T.Group(); pit.position.set(2.3, 0.05, 1.8); world.add(pit);
    addCircleObstacle(2.3, 1.8, 0.95, 0.35);
    ao(world, 2.3, 1.8, 1.9, 1.9, 0.025);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; ball(pit, M.stone, Math.cos(a) * 0.62, 0.14, Math.sin(a) * 0.62, 0.2, true); }
    const l1 = cyl(pit, M.woodD, 0, 0.14, 0, 0.07, 0.85, true); l1.rotation.z = PI / 2; l1.rotation.y = 0.5;
    const l2 = cyl(pit, M.woodD, 0, 0.14, 0, 0.07, 0.85, true); l2.rotation.z = PI / 2; l2.rotation.y = -0.7;
    const fl1 = cone(pit, M.fire2, 0, 0.48, 0, 0.28, 0.68, false), fl2 = cone(pit, M.fire1, 0.05, 0.42, 0.04, 0.18, 0.52, false);
    const fireL = new T.PointLight(0xff9a44, 1.1, 13, 1.5); fireL.position.set(0, 0.85, 0); pit.add(fireL);
    const fireGlow = addGlow(pit, 0, 0.55, 0, 1.9, 0xff9e44, 0.55); fireGlow.material.opacity = 0.4;
    let fireFlare = 0;
    S.clickables.push({ mesh: pit, onClick: () => { fireFlare = 1.2; spawnPetalBurst(V(2.3, 1.1, 1.8), [0xffb83d, 0xff6b35, 0xffe885], 18); if (S.focus) S.focus(V(2.0, 1.0, 1.6), 14, 1.15, 1.4); if (S.sheep && S.sheep.interactAt) S.sheep.interactAt(1.35, 2.45, 'warm', { lookAt: V(2.3, 0, 1.8), dur: 7.5 }); if (global.sydBubbleSay) global.sydBubbleSay('凑到火塘边烤火暖呼呼 🔥'); } });

    const sm = new T.Group(); sm.position.set(-2.6, 0, 2.6); sm.rotation.y = 0.45; world.add(sm);
    addCircleObstacle(-2.6, 2.6, 0.62, 0.3);
    addOutline(ball(sm, M.snow, 0, 0.48, 0, 0.52, true), 0.035);
    addOutline(ball(sm, M.snow, 0, 1.12, 0, 0.36, true), 0.04);
    const scRing = new T.Mesh(new T.TorusGeometry(0.26, 0.07, 10, 18), M.scarf); scRing.rotation.x = PI / 2; scRing.position.y = 0.86; sm.add(scRing);
    bx(sm, M.scarf, 0.18, 0.72, 0.22, 0.12, 0.34, 0.06, true);
    cone(sm, M.carrot, 0, 1.12, 0.42, 0.055, 0.24, true).rotation.x = PI / 2;
    ball(sm, M.coal, -0.12, 1.2, 0.32, 0.04, false); ball(sm, M.coal, 0.12, 1.2, 0.32, 0.04, false);
    const smHat = new T.Group(); smHat.position.set(0, 1.46, 0); sm.add(smHat);
    cyl(smHat, M.coal, 0, 0, 0, 0.28, 0.05, true); cyl(smHat, M.coal, 0, 0.16, 0, 0.19, 0.28, true);
    ao(world, -2.6, 2.6, 1.3, 1.3, 0.025);
    let smHop = 0;
    S.clickables.push({ mesh: sm, onClick: () => { smHop = 1.0; spawnPetalBurst(V(-2.6, 1.6, 2.6), [0xffffff, 0xd8ecff], 20); if (S.focus) S.focus(V(-2.2, 1.2, 2.3), 13.5, 1.15, 1.4); if (global.SYD_AUDIO) global.SYD_AUDIO.chime(); if (global.sydBubbleSay) global.sydBubbleSay('小雪人给你脱帽致敬啦 ⛄'); } });

    S.anim.push((dt, t) => {
      if (fireFlare > 0) fireFlare = Math.max(0, fireFlare - dt * 0.9);
      const flick = (0.9 + Math.sin(t * 12) * 0.14 + Math.cos(t * 19) * 0.08) * (1 + fireFlare * 0.45);
      fl1.scale.set(0.28 * flick, 0.68 * flick, 0.28 * flick);
      fl2.scale.set(0.18 * flick, 0.52 * flick, 0.18 * flick);
      fireL.intensity = (0.7 + S.cur.lamp * 0.85 + fireFlare * 0.8) * flick;
      if (smHop > 0) {
        smHop = Math.max(0, smHop - dt * 1.4);
        sm.position.y = Math.sin(smHop * PI) * 0.35;
        smHat.position.y = 1.46 + Math.sin(smHop * PI) * 0.24;
        smHat.rotation.z = Math.sin(smHop * PI * 2) * 0.3;
      } else { sm.position.y = 0; smHat.position.y = 1.46; smHat.rotation.z = 0; }
    });

    const logBench = cyl(world, M.wood, 3.85, 0.22, 1.65, 0.22, 1.65, true);
    logBench.rotation.x = PI / 2; logBench.rotation.z = 0.25;
    ao(world, 3.85, 1.65, 1.0, 2.0, 0.025);
    addBoxObstacle(3.5, 4.2, 0.8, 2.5, 0.25);

    for (let i = 0; i < 36; i++) { const fz = 0.8 + i * 0.72, fx = -2.0 + Math.sin(i * 0.3) * 1.8 + (i % 2 ? 0.14 : -0.14); cyl(world, M.foot, fx, hFn(fx, fz) + 0.015, fz, 0.11, 0.02, false).scale.z = 1.5; }
    cyl(world, M.woodD, 3.6, 0.65, -0.5, 0.06, 1.3, true); bx(world, M.wood, 3.85, 1.12, -0.5, 0.85, 0.24, 0.06, true); bx(world, M.snow, 3.85, 1.26, -0.5, 0.88, 0.07, 0.09, false);

    const village = [[-12.5, -10.5, 0.5, 1.0], [11.5, -11.5, -0.45, 1.0], [14.5, 5.5, -1.2, 0.95], [-16.5, 6.5, 1.1, 0.95], [-24.0, -22.0, 0.6, 1.1], [23.5, -24.0, -0.55, 1.1], [-28.0, 16.0, 2.1, 1.0], [26.0, 19.0, -2.1, 1.0]];
    for (const [vx, vz, rot, sc] of village) {
      const vy = hFn(vx, vz), vg = new T.Group(); vg.position.set(vx, vy, vz); vg.rotation.y = rot; vg.scale.setScalar(sc); world.add(vg);
      ao(world, vx, vz, 4.8 * sc, 4.2 * sc, vy + 0.03);
      bx(vg, M.wood, 0, 1.2, 0, 3.6, 2.4, 3.0, false); cone(vg, M.snow, 0, 3.2, 0, 2.9, 1.9, false).rotation.y = PI / 4;
      bx(vg, H.glassL, -0.68, 1.3, 1.52, 0.65, 0.65, 0.05, false); bx(vg, H.glassL, 0.68, 1.3, 1.52, 0.65, 0.65, 0.05, false);
      addGlow(vg, 0, 1.4, 1.7, 2.2, 0xffcf7a, 0.55);
    }

    for (const [px, pz, ph] of [[-5.6, -3.5, 7.2], [-3.2, -5.8, 8.2], [2.4, -5.2, 7.6], [5.4, -2.8, 6.8], [-6.5, 2.2, 6.2], [6.2, 2.5, 6.4]]) mkPine(world, px, hFn(px, pz), pz, ph, { snow: true, c1: 0x3b7d60, c2: 0x4c9172 });

    const R = H.rng(717), snowPines = [];
    for (let i = 0; i < 105; i++) { const a = (i / 105) * PI * 2 + (R() - 0.5) * 0.2, rad = 11.2 + R() * 50.0, px = Math.cos(a) * rad, pz = Math.sin(a) * rad; snowPines.push([px, hFn(px, pz), pz, 7.0 + R() * 4.8]); }
    addMidgroundPineRing(world, snowPines, { seed: 733, snow: true, c1: 0x346f58, c2: 0x44856b });

    mkParticles({
      geo: new T.SphereGeometry(0.062, 6, 6), mat: basic(0xffffff), n: 170, seed: 909, dim: false,
      spawn(p, _, init) { p.x = -16 + p.R() * 32; p.z = -16 + p.R() * 32; p.y = init ? 0.5 + p.R() * 10 : 8.5 + p.R() * 3.5; p.vy = -(0.52 + p.R() * 0.42); p.s = 0.65 + p.R() * 0.65; },
      step(p, dt, t) { p.y += p.vy * dt; p.x += Math.sin(t * 1.1 + p.ph) * 0.35 * dt; p.z += Math.cos(t * 0.9 + p.ph) * 0.25 * dt; if (p.y < 0.05) this.spawn(p, 0, false); }
    });


    // #26 雪屋木门冬青松枝花环 + 石烟囱暖白炊烟粒子
    const wrG = new T.Group(); wrG.position.set(-0.75, 1.56, 1.84); cab.add(wrG);
    wrG.add(new T.Mesh(new T.TorusGeometry(0.20, 0.055, 7, 16), toon(0x3a7d4c, { rim: true })));
    for (let k = 0; k < 6; k++) { const a = (k / 6) * PI * 2; ball(wrG, M.scarf, Math.cos(a) * 0.20, Math.sin(a) * 0.20, 0.04, 0.032, false); }
    bx(wrG, M.scarf, 0, -0.22, 0.04, 0.14, 0.10, 0.03, false);

    mkParticles({
      geo: new T.SphereGeometry(0.24, 8, 6), mat: basic(0xf7fbff, { transparent: true, opacity: 0.58 }), n: 18, seed: 711, dim: false,
      spawn(p, i, init) { p.x = -0.1 + (p.R() - 0.5) * 0.18; p.z = -2.25 + (p.R() - 0.5) * 0.18; p.y = init ? 5.2 + (i / 18) * 3.8 : 5.2; p.vy = 0.62 + p.R() * 0.25; p.s = 0.5; },
      step(p, dt, t) { p.y += p.vy * dt; const u = (p.y - 5.2) / 3.8; p.x += (0.26 + Math.sin(t * 1.1 + p.ph) * 0.14) * dt; p.s = 0.45 + u * 1.45; if (p.y > 9.0) this.spawn(p, 0, false); }
    });

    // 雪谷人物：穿冬装戴毛线帽堆雪人的小朋友 + 原木长凳旁烤火取暖的旅人
    mkNPC(world, { mode: 'stand', x: -1.75, z: 2.85, rotY: -1.35, scale: 0.78, top: 0xe66a6a, bot: 0x3b4e6b, hair: 0x3b2c26, hairStyle: 'beanie', hatCol: 0x5c9ad6, scarf: 0xffe066, wave: true });
    mkNPC(world, { mode: 'sit', x: 3.65, y: 0.22, z: 1.65, rotY: -1.45, top: 0x4c8068, bot: 0x3e3a38, hair: 0x2e211b, hairStyle: 'beanie', hatCol: 0xe64848, scarf: 0xf7e6c4, prop: 'coffee' });

    createSheep3D({ sceneKey: 'snow', footprints: 'snow', sheepSpawn: [0.3, 0.02, 2.5], sheepScale: 1.0, getHeight: hFn, isWalkable: (x, z) => Math.hypot(x, z) < 9.0 });
  };
})(window);
