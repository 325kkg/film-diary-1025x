/* scenes/night.js (v6) — 山顶星空露营地（银河岸景倒影镜湖 + 望远镜仰望流星彩蛋 + 三层群山松林） */
(function (global) {
  'use strict';
  global.SCN = global.SCN || {};

  global.SCN.night = function (S, H) {
    const { T, PI, V, toon, metal, basic, bx, cyl, ball, cone, ao, addGlow, addCircleObstacle, addMidgroundPineRing, mkPine, addSkyDome, addInfiniteGround, addDistantHills, createSheep3D, tex } = H;

    S.tgt.set(0.0, 2.0, 0.2);
    S.th = 0.48;
    S.ph = 1.14;
    S.dB = 20.5;

    addSkyDome({
      day:   { skyTop: 0x6eaef0, skyHor: 0xdff0ff, skyBot: 0xb6d6cc, fog: 0xd8ebfa, fogD: 0.0052 },
      dusk:  { skyTop: 0x4b469c, skyHor: 0xf09d9c, skyBot: 0x6d6191, fog: 0xba8ea6, fogD: 0.0064 },
      night: { skyTop: 0x090e2c, skyHor: 0x1d2458, skyBot: 0x111538, fog: 0x171e4a, fogD: 0.0058 }
    });
    addDistantHills(0x161f45, 44, 16, 6, 13, 802);
    addDistantHills(0x1c2754, 68, 20, 12, 24, 801);
    addDistantHills(0x233063, 94, 22, 18, 34, 803);

    const lakeCx = 3.2, lakeCz = 1.6, lakeR = 3.0;
    const hFn = (x, z) => {
      const dl = Math.hypot(x - lakeCx, z - lakeCz);
      if (dl < lakeR) return -0.45 * (1 - dl / lakeR);
      const r = Math.hypot(x, z), edge = Math.min(1, Math.max(0, (r - 7.0) / 11));
      return edge * (1.8 + 0.75 * Math.sin(x * 0.11) * Math.cos(z * 0.11));
    };

    addInfiniteGround({ size: 280, segs: 64, heightFn: hFn, colorFn: (x, z, y) => (y < -0.05 ? 0x263861 : (y > 1.0 ? 0x386656 : 0x4b7d65)) });

    const world = new T.Group();
    S.scene.add(world);

    const M = {
      tentGlow: metal(0xfff0c2, { emissive: 0xffb347, emissiveIntensity: 0.45, shininess: 20 }),
      tent2: metal(0xffe0b2, { emissive: 0xffa64d, emissiveIntensity: 0.4, shininess: 18 }),
      wood: toon(0x9c683e, { map: tex.wood }), blanket1: toon(0xd96b70, { rim: true }), blanket2: toon(0xf6e6c9),
      pillow: toon(0xfff4dc), reed: toon(0x527d5a), brass: S.goldM, iron: S.ironM
    };

    const tent = new T.Group(); tent.position.set(-2.2, 0, -1.4); tent.rotation.y = 0.52; world.add(tent);
    ao(world, -2.2, -1.4, 4.6, 4.6, 0.025);
    addCircleObstacle(-2.2, -1.4, 2.05, 0.35);
    cone(tent, M.tentGlow, 0, 1.45, 0, 2.05, 2.9, true);
    cyl(tent, M.wood, 0, 1.55, 0, 0.06, 3.1, false);
    bx(tent, M.wood, 0, 0.72, 1.45, 0.92, 1.35, 0.08, false);
    const tL = new T.PointLight(0xffc66e, 0, 13, 1.5); tL.position.set(0, 1.15, 0.6); tent.add(tL); S.lamps.push(tL);
    addGlow(tent, 0, 1.1, 1.5, 2.1, 0xffcf7a, 0.65);

    const posts = [[-2.2, 2.9, -1.4], [0.8, 2.1, -2.6], [3.5, 2.0, -1.6]];
    for (let i = 1; i < posts.length; i++) cyl(world, M.wood, posts[i][0], 1.05, posts[i][2], 0.06, 2.1, true);
    const bulbMat = basic(0xffe99e);
    for (let s = 0; s < posts.length - 1; s++) {
      const a = V(...posts[s]), b = V(...posts[s + 1]);
      for (let i = 1; i <= 7; i++) {
        const u = i / 8, p = a.clone().lerp(b, u); p.y -= Math.sin(u * PI) * 0.45;
        ball(world, bulbMat, p.x, p.y, p.z, 0.06, false); addGlow(world, p.x, p.y, p.z, 0.68, 0xffe08a, 0.55);
      }
    }

    const bl = new T.Group(); bl.position.set(-0.2, 0.03, 1.8); bl.rotation.y = -0.25; world.add(bl);
    bx(bl, M.blanket1, 0, 0, 0, 2.4, 0.04, 1.8, false); bx(bl, M.blanket2, 0, 0.01, 0, 2.1, 0.04, 1.5, false); bx(bl, M.blanket1, 0, 0.02, 0, 1.75, 0.04, 1.15, false);
    ball(bl, M.pillow, 0.65, 0.14, -0.45, 0.24, true).scale.set(1.2, 0.55, 0.9);
    cyl(bl, M.iron, -0.8, 0.22, -0.55, 0.12, 0.36, true); cyl(bl, H.lampMat, -0.8, 0.22, -0.55, 0.09, 0.22, false);
    const campL = new T.PointLight(0xffcb78, 0, 9, 1.5); campL.position.set(-0.8, 0.35, -0.55); bl.add(campL); S.lamps.push(campL);
    addGlow(bl, -0.8, 0.28, -0.55, 1.2, 0xffd280, 0.65);

    // 黄铜望远镜（点击仰拍银河 + 立刻划过一颗流星！）
    const scope = new T.Group(); scope.position.set(0.65, 0, -0.4); scope.rotation.y = -0.65; world.add(scope);
    addCircleObstacle(0.65, -0.4, 0.4, 0.25);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * PI * 2, leg = cyl(scope, M.wood, Math.cos(a) * 0.22, 0.62, Math.sin(a) * 0.22, 0.03, 1.35, true);
      leg.rotation.z = Math.cos(a) * 0.28; leg.rotation.x = -Math.sin(a) * 0.28;
    }
    cyl(scope, M.brass, 0, 1.42, 0, 0.11, 1.35, true).rotation.x = 0.88;
    cyl(scope, M.iron, 0, 1.78, -0.44, 0.13, 0.12, false).rotation.x = 0.88;

    let metT = 0, gazeT = 0;
    S.clickables.push({
      mesh: scope,
      onClick: () => {
        metT = 0.02; gazeT = 1.6;
        if (global.SYD_AUDIO) global.SYD_AUDIO.chime();
        if (global.sydBubbleSay) global.sydBubbleSay('快看望远镜！流星划过银河啦 🌠');
      }
    });

    // ===== 银河 + 岸边松影 + 暖帐篷倒影镜湖 =====
    const uLT = { value: 0 };
    const lakeMat = new T.ShaderMaterial({
      transparent: true, uniforms: { uT: uLT },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uT; varying vec2 vUv;
        void main(){
          vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
          float rip = sin(p.x * 18.0 + uT * 1.6) * cos(p.y * 18.0 - uT * 1.3);
          vec3 col = mix(vec3(0.08, 0.14, 0.36), vec3(0.20, 0.26, 0.58), smoothstep(-0.4, 0.8, rip));
          // 银河淡紫光带倒影
          float mwDist = abs(p.y * 0.85 - p.x * 0.45 + rip * 0.04);
          col += vec3(0.32, 0.24, 0.58) * exp(-mwDist * 4.5) * 0.85;
          // 岸边松林暗影倒影
          col *= mix(1.0, 0.58, smoothstep(0.62, 0.96, r));
          // 闪烁星光与帐篷暖光倒影
          float spark = pow(max(0.0, sin(p.x * 31.0 + uT) * cos(p.y * 33.0 - uT * 1.5)), 12.0);
          col += vec3(1.0, 0.92, 0.72) * spark * 1.4;
          float warm = exp(-length(p - vec2(-0.55, -0.35)) * 2.6) * (0.85 + 0.15 * sin(uT * 3.5 + p.x * 10.0));
          col += vec3(0.58, 0.38, 0.16) * warm;
          gl_FragColor = vec4(col, smoothstep(1.0, 0.82, r) * 0.92);
        }`
    });
    const lake = new T.Mesh(new T.CircleGeometry(lakeR * 0.96, 40), lakeMat);
    lake.rotation.x = -PI / 2; lake.position.set(lakeCx, -0.05, lakeCz); world.add(lake);
    addCircleObstacle(lakeCx, lakeCz, lakeR, 0.3);

    for (let i = 0; i < 16; i++) { const a = 0.4 + i * 0.22, rx = lakeCx + Math.cos(a) * (lakeR - 0.15), rz = lakeCz + Math.sin(a) * (lakeR - 0.15); cyl(world, M.reed, rx, hFn(rx, rz) + 0.35, rz, 0.025, 0.75, false).rotation.z = Math.sin(i) * 0.15; }

    for (const [px, pz, ph] of [[-5.8, -3.5, 6.2], [-4.5, -5.8, 7.0], [5.8, -4.5, 6.5], [-6.2, 2.2, 5.2]]) mkPine(world, px, hFn(px, pz), pz, ph, { c1: 0x265952, c2: 0x326e64 });
    const R = H.rng(999), nightPines = [];
    for (let i = 0; i < 95; i++) { const a = (i / 95) * PI * 2 + (R() - 0.5) * 0.2, rad = 11.5 + R() * 50.0, px = Math.cos(a) * rad, pz = Math.sin(a) * rad; nightPines.push([px, hFn(px, pz), pz, 6.6 + R() * 4.5]); }
    addMidgroundPineRing(world, nightPines, { seed: 844, c1: 0x1d4547, c2: 0x275758 });

    for (const [t2x, t2z, sc] of [[-12.5, -11.5, 1.0], [18.5, -18.0, 1.1], [-22.0, 14.0, 1.05]]) {
      const t2 = new T.Group(); t2.position.set(t2x, hFn(t2x, t2z), t2z); t2.scale.setScalar(sc); world.add(t2);
      cone(t2, M.tent2, 0, 1.1, 0, 1.5, 2.2, false); addGlow(t2, 0, 0.9, 1.1, 2.6, 0xffc970, 0.65);
    }

    const starN = 520, sPos = new Float32Array(starN * 3);
    for (let i = 0; i < starN; i++) {
      const th = R() * PI * 2, ph = R() * PI * 0.47, rr = 125 + R() * 25;
      sPos[i * 3] = rr * Math.sin(ph) * Math.cos(th); sPos[i * 3 + 1] = rr * Math.cos(ph) + 4; sPos[i * 3 + 2] = rr * Math.sin(ph) * Math.sin(th);
    }
    const sGeo = new T.BufferGeometry(); sGeo.setAttribute('position', new T.BufferAttribute(sPos, 3));
    const sMat = new T.PointsMaterial({ color: 0xfff8dc, size: 1.65, transparent: true, opacity: 0.9, fog: false });
    const stars = new T.Points(sGeo, sMat); S.scene.add(stars);

    const mwC = document.createElement('canvas'); mwC.width = 256; mwC.height = 64;
    const mwg = mwC.getContext('2d'), mwGr = mwg.createLinearGradient(0, 0, 0, 64);
    mwGr.addColorStop(0, 'rgba(150,130,255,0)'); mwGr.addColorStop(0.5, 'rgba(180,165,255,0.34)'); mwGr.addColorStop(1, 'rgba(150,130,255,0)');
    mwg.fillStyle = mwGr; mwg.fillRect(0, 0, 256, 64);
    const mwMat = new T.MeshBasicMaterial({ map: new T.CanvasTexture(mwC), transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false });
    const mw = new T.Mesh(new T.PlaneGeometry(180, 26), mwMat);
    mw.position.set(0, 50, -82); mw.rotation.set(0.35, 0, 0.28); S.scene.add(mw);

    const metGeo = new T.CylinderGeometry(0.03, 0.14, 5.5, 6); metGeo.rotateZ(PI / 2);
    const metMat = basic(0xfff5cc, { transparent: true, opacity: 0, fog: false });
    const meteor = new T.Mesh(metGeo, metMat); S.scene.add(meteor);

    S.anim.push((dt, t) => {
      uLT.value = t;
      stars.rotation.y = t * 0.008;
      if (gazeT > 0) { gazeT = Math.max(0, gazeT - dt); S.ph += (1.38 - S.ph) * Math.min(1, dt * 3.5); }
      metT = (metT + dt) % 5.5;
      if (metT < 1.0 && S.cur.lamp > 0.6) {
        const u = metT; meteor.position.set(28 - u * 52, 34 - u * 16, -42); meteor.rotation.z = 0.3; metMat.opacity = Math.sin(u * PI) * 0.95;
      } else metMat.opacity = 0;
    });
    S.hooks.push((cur) => {
      sMat.opacity = Math.min(0.95, cur.lamp * 0.72); mwMat.opacity = Math.min(0.75, cur.lamp * 0.55);
      M.tentGlow.emissiveIntensity = cur.win * 0.65; M.tent2.emissiveIntensity = cur.win * 0.55;
    });

    createSheep3D({ sceneKey: 'night', sheepSpawn: [-0.1, 0.05, 1.85], sheepScale: 1.0, getHeight: hFn, isWalkable: (x, z) => Math.hypot(x, z) < 8.5 });
  };
})(window);
