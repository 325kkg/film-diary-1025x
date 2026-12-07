/* scenes/beach.js (v7) — 电影级海岸（精模帆船/海鸥 + 栈桥礁石水岸浪花圈 + 沙滩脚印 + GPU 羽化白浪） */
(function (global) {
  'use strict';
  global.SCN = global.SCN || {};

  global.SCN.beach = function (S, H) {
    const { T, PI, V, dm, BX, SP, toon, basic, addOutline, bx, cyl, ball, cone, ao, addGlow, addWaterRing, addBoxObstacle, addCircleObstacle, mkPalm, addMidgroundPalmRing, mkCoastOcean, spawnPetalBurst, addSkyDome, addClouds, createSheep3D, tex } = H;

    S.tgt.set(0.0, 1.5, -0.5);
    S.th = 0.24; S.ph = 1.12; S.dB = 20.5;
    S.todOverrides = { dusk: { sun: [0xff8c4a, 0.98, [-16, 4.8, 12]], hs: 0xc2b2f0, hg: 0xf0b284, hi: 0.72 } };

    addSkyDome({
      day:   { skyTop: 0x6ec5f5, skyHor: 0xe2f6ff, skyBot: 0x3ebce0, fog: 0xcdf0fc, fogD: 0.0044 },
      dusk:  { skyTop: 0x7b78c7, skyHor: 0xffc098, skyBot: 0x8f7ca8, fog: 0xf4c0a6, fogD: 0.0058 },
      night: { skyTop: 0x0d173b, skyHor: 0x20356b, skyBot: 0x0f1d40, fog: 0x1a2d5c, fogD: 0.0076 }
    });
    addClouds(8, 23, 66, 202);

    const shoreZ = (x) => 2.8 + Math.sin(x * 0.075) * 1.9 + Math.cos(x * 0.032) * 1.4;
    const coastH = (x, z) => {
      const d = z - shoreZ(x);
      if (d > 0) return -Math.min(5.5, d * 0.24);
      const land = -d;
      if (land < 6.5) return 0.1 + land * 0.12;
      return Math.min(11.5, 0.88 + (land - 6.5) * 0.24 + Math.sin(x * 0.09) * 1.1 + Math.cos(z * 0.08) * 0.85);
    };
    S.getGroundH = coastH;

    const gGeo = new T.PlaneGeometry(250, 200, 96, 80);
    gGeo.rotateX(-PI / 2);
    const pos = gGeo.attributes.position, cols = new Float32Array(pos.count * 3);
    const cDry = new T.Color(0xf7e9c1), cWet = new T.Color(0xcfa872), cBed = new T.Color(0x9bd7de), cGrass = new T.Color(0x82c762), cGrass2 = new T.Color(0x6fb552), cTmp = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i) - 24;
      pos.setZ(i, z);
      const y = coastH(x, z), land = shoreZ(x) - z;
      pos.setY(i, y);
      if (land > 9.0) cTmp.copy(cGrass).lerp(cGrass2, 0.5 + 0.5 * Math.sin(x * 0.12 + z * 0.12));
      else if (land > 6.2) cTmp.copy(cDry).lerp(cGrass, (land - 6.2) / 2.8);
      else if (land > 1.1) cTmp.copy(cDry);
      else if (land > -0.6) cTmp.copy(cWet).lerp(cDry, Math.max(0, (land + 0.6) / 1.7));
      else cTmp.copy(cBed).lerp(cWet, Math.max(0, (y + 1.6) / 1.45));
      cols[i * 3] = cTmp.r; cols[i * 3 + 1] = cTmp.g; cols[i * 3 + 2] = cTmp.b;
    }
    gGeo.setAttribute('color', new T.BufferAttribute(cols, 3));
    gGeo.computeVertexNormals();
    const landMesh = new T.Mesh(gGeo, toon(0xffffff, { vertexColors: true }));
    landMesh.receiveShadow = true; S.scene.add(landMesh); S.groundMeshes.push(landMesh);

    // 潮间带湿沙反光水膜
    const uTime = { value: 0 }, uCam = { value: S.cam.position }, uSunDir = { value: new T.Vector3(0.5, 0.75, 0.4) }, uSkyCol = { value: new T.Color(0xa6e0ff) }, uSunCol = { value: new T.Color(0xfff5d6) };
    const wetGeo = new T.PlaneGeometry(130, 3.0, 96, 6); wetGeo.rotateX(-PI / 2);
    const wPos = wetGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) { const x = wPos.getX(i), z = shoreZ(x) + wPos.getZ(i) - 0.55; wPos.setZ(i, z); wPos.setY(i, coastH(x, z) + 0.028); }
    wetGeo.computeVertexNormals();
    const wetMat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime, uCam, uSunDir, uSkyCol, uSunCol },
      vertexShader: `varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uCam, uSunDir, uSkyCol, uSunCol; varying vec3 vW; varying vec2 vUv;
        void main(){
          float tide = 0.55 + 0.45 * sin(uTime * 1.65 + sin(vW.x * 0.18) * 1.2);
          float band = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
          vec3 V = normalize(uCam - vW), N = vec3(0.0, 1.0, 0.0), L = normalize(uSunDir);
          float fres = 0.14 + 0.72 * pow(1.0 - max(dot(N, V), 0.0), 3.2);
          float spec = pow(max(dot(reflect(-V, N), L), 0.0), 96.0) * 1.4;
          vec3 col = mix(vec3(0.58, 0.46, 0.30), uSkyCol, fres * 0.65) + uSunCol * spec;
          gl_FragColor = vec4(col, band * tide * (0.24 + fres * 0.34));
        }`
    });
    const wetMesh = new T.Mesh(wetGeo, wetMat); wetMesh.renderOrder = 1; S.scene.add(wetMesh);

    mkCoastOcean({ shoreZ: 2.8, y: 0.02, shallow: 0x8ef5ec, mid: 0x1fb3d6, deep: 0x0b5e9c });

    const world = new T.Group();
    S.scene.add(world);

    // 纯 GPU 羽化气泡拍岸白浪带
    const surfGeo = new T.PlaneGeometry(116, 0.85, 88, 2); surfGeo.rotateX(-PI / 2);
    for (let r = 0; r < 4; r++) {
      const sMat = new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uTime, uPhase: { value: r / 4 }, uNight: { value: 0 } },
        vertexShader: `
          uniform float uTime, uPhase; varying vec2 vUv; varying float vLife; varying vec2 vXZ;
          float shoreFn(float x){ return 2.8 + sin(x * 0.075) * 1.9 + cos(x * 0.032) * 1.4; }
          float coastFn(float x, float z){ float d = z - shoreFn(x); return d > 0.0 ? -min(5.5, d * 0.24) : 0.1 + (-d) * 0.12; }
          void main(){
            vUv = uv; float u = fract(uTime * 0.23 + uPhase); vLife = u;
            float dist = (1.0 - u) * 7.2 - 0.38; vec3 p = position;
            float sz = shoreFn(p.x) + dist + sin(p.x * 0.26 + uTime * 1.4) * 0.26;
            p.z += sz; p.y = max(0.05, coastFn(p.x, sz) + 0.06 + (1.0 - u) * 0.09); vXZ = p.xz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }`,
        fragmentShader: `
          uniform float uTime, uNight; varying vec2 vUv; varying float vLife; varying vec2 vXZ;
          float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
          void main(){
            float edgeY = smoothstep(0.0, 0.36, vUv.y) * smoothstep(1.0, 0.42, vUv.y);
            float edgeX = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
            float n1 = vn(vXZ * 1.9 + vec2(uTime * 0.3, -uTime * 0.5));
            float n2 = vn(vXZ * 4.8 - vec2(uTime * 0.4, uTime * 0.6));
            float lace = smoothstep(0.28, 0.78, (1.0 - abs(n1 * 2.0 - 1.0)) * 0.65 + n2 * 0.55);
            float alpha = edgeY * edgeX * lace * sin(vLife * 3.14159) * 0.88;
            if (alpha < 0.02) discard;
            gl_FragColor = vec4(vec3(0.98, 0.99, 1.0) * (1.0 - uNight * 0.38), alpha);
          }`
      });
      const rMesh = new T.Mesh(surfGeo, sMat); rMesh.renderOrder = 3; world.add(rMesh);
      S.hooks.push((cur) => { sMat.uniforms.uNight.value = Math.max(0, Math.min(1, (1 - cur.pet) * 1.7)); });
    }
    S.anim.push((dt, t) => { uTime.value = t; });
    S.hooks.push((cur, k) => { uSunDir.value.copy(cur.sp).normalize(); uSunCol.value.copy(cur.sc); uSkyCol.value.lerp(cur.hs, k); });

    const M = {
      wood: toon(0xc9935b, { map: tex.wood, worldTex: 0.65 }), woodD: toon(0x96673b, { map: tex.wood, worldTex: 0.65 }),
      woodWet: toon(0x523620), roof: toon(0x2d8a86, { map: tex.roof, worldTex: 0.55, rim: true }), roofD: toon(0x236f6c, { map: tex.roof, worldTex: 0.55 }),
      wall: toon(0xf6e5be, { map: tex.plaster, worldTex: 0.4, rim: true }), umbR: toon(0xf26457, { rim: true }), umbW: toon(0xfffaf0),
      rock: toon(0x7c8a99), rockD: toon(0x525e6e), boat: toon(0xdba062, { map: tex.wood, worldTex: 0.7, rim: true }), sail: toon(0xfffcf2, { side: T.DoubleSide, rim: true }),
      bush: toon(0x47a85d), bush2: toon(0x5ec26e), surf1: toon(0x52c4e8), surf2: toon(0xffb347), star: toon(0xff7b66), red: toon(0xd95048, { rim: true }), brass: S.goldM
    };

    const addBeachHut = (hx, hz, rot, sc, isMain) => {
      const hy = coastH(hx, hz), cafe = new T.Group();
      cafe.position.set(hx, hy, hz); cafe.rotation.y = rot; cafe.scale.setScalar(sc); world.add(cafe);
      for (const [lx, lz] of [[-1.9, -1.2], [1.9, -1.2], [-1.9, 1.4], [1.9, 1.4]]) cyl(cafe, M.woodD, lx, 0.1, lz, 0.09, 0.7, isMain);
      bx(cafe, M.wood, 0, 0.36, 0.1, 4.2, 0.09, 3.0, isMain);
      bx(cafe, M.wall, -0.3, 1.25, -0.25, 3.0, 1.72, 1.85, isMain);
      bx(cafe, M.roof, 0, 2.38, -0.68, 4.0, 0.12, 1.55, isMain).rotation.x = -0.4;
      bx(cafe, M.roofD, 0, 2.38, 0.35, 4.0, 0.12, 1.55, isMain).rotation.x = 0.4;
      bx(cafe, H.glassL, -0.95, 1.32, 0.7, 0.88, 0.68, 0.06, false);
      bx(cafe, M.woodD, 0.45, 1.05, 0.7, 0.7, 1.26, 0.06, false);
      ao(world, hx, hz, 4.8 * sc, 3.6 * sc, hy + 0.03);
      if (isMain) {
        bx(cafe, M.woodD, 1.6, 0.9, 0.1, 0.1, 1.1, 1.2, true);
        ball(cafe, M.surf1, 1.65, 1.15, 0.3, 0.34, true).scale.set(0.14, 2.2, 0.55);
        ball(cafe, M.surf2, 1.72, 1.08, -0.15, 0.32, true).scale.set(0.14, 2.0, 0.52);
        const cafeL = new T.PointLight(0xffcb78, 0, 11, 1.5); cafeL.position.set(0, 1.75, 1.4); cafe.add(cafeL); S.lamps.push(cafeL);
        addBoxObstacle(hx - 2.3, hx + 2.3, hz - 1.7, hz + 1.7, 0.4);
      }
      addGlow(cafe, 0, 1.8, 1.1, 1.5, 0xffd280, 0.62);
    };
    addBeachHut(-2.4, -4.2, 0.12, 1.0, true);
    addBeachHut(-18.5, -6.5, 0.22, 0.92, false);
    addBeachHut(17.5, -5.8, -0.18, 0.95, false);
    addBeachHut(-34.0, -9.5, 0.3, 0.9, false);
    addBeachHut(33.5, -8.5, -0.25, 0.9, false);

    const bwCount = 129, bwIM = new T.InstancedMesh(BX, M.wood, bwCount);
    const cW1 = new T.Color(0xc9935b), cW2 = new T.Color(0xa67444);
    for (let i = 0; i < bwCount; i++) {
      const bx0 = (i - 64) * 0.65, bz0 = shoreZ(bx0) - 5.2, by0 = coastH(bx0, bz0);
      dm.position.set(bx0, by0 + 0.08, bz0); dm.rotation.set(0, 0, 0); dm.scale.set(0.56, 0.08, 1.55); dm.updateMatrix();
      bwIM.setMatrixAt(i, dm.matrix); bwIM.setColorAt(i, i % 2 ? cW1 : cW2);
    }
    bwIM.instanceMatrix.needsUpdate = true; if (bwIM.instanceColor) bwIM.instanceColor.needsUpdate = true; bwIM.frustumCulled = false; world.add(bwIM);

    // 栈桥（含入水桩柱湿润深色水线 + 拍打浪花波纹圈！）
    const addPier = (px0, lenSegs, isMain) => {
      const pz0 = shoreZ(px0) - 0.6, pier = new T.Group();
      pier.position.set(px0, 0.34, pz0); pier.rotation.y = 0.08; world.add(pier);
      for (let i = 0; i < lenSegs; i++) bx(pier, i % 2 ? M.wood : M.woodD, 0, 0, i * 0.45, 1.56, 0.09, 0.36, isMain);
      const endZ = lenSegs * 0.45 + 0.1;
      bx(pier, M.wood, 0, 0, endZ, 2.4, 0.1, 0.9, isMain);
      for (let z = 0.5; z <= endZ; z += 2.4) {
        for (const sx of [-0.72, 0.72]) {
          cyl(pier, M.woodD, sx, -0.45, z, 0.085, 1.7, isMain);
          // 入水湿润深色木环 + 动态白沫波纹圈
          cyl(pier, M.woodWet, sx, -0.34, z, 0.092, 0.34, false);
          if (z > 1.2) addWaterRing(pier, sx, -0.26, z, 0.48);
        }
      }
      cyl(pier, M.woodD, 0.98, 0.72, endZ + 0.15, 0.05, 1.4, isMain);
      bx(pier, H.lampMat, 0.98, 1.42, endZ + 0.15, 0.22, 0.28, 0.22, false);
      if (isMain) { const pierL = new T.PointLight(0xffcb78, 0, 11, 1.5); pierL.position.set(0.98, 1.4, endZ + 0.15); pier.add(pierL); S.lamps.push(pierL); }
      addGlow(pier, 0.98, 1.42, endZ + 0.15, 1.5, 0xffd280, 0.65);
    };
    addPier(4.6, 15, true); addPier(-22.5, 12, false);

    const addUmbrellaSet = (ux, uz, rot) => {
      const uy = coastH(ux, uz), g = new T.Group(); g.position.set(ux, uy, uz); g.rotation.y = rot; world.add(g);
      cyl(g, M.woodD, 0, 1.0, 0, 0.045, 2.0, true);
      for (let i = 0; i < 8; i++) { const seg = new T.Mesh(new T.ConeGeometry(1.36, 0.46, 6, 1, false, (i / 8) * PI * 2, PI / 4), i % 2 ? M.umbR : M.umbW); seg.position.y = 2.0; seg.castShadow = true; g.add(seg); }
      for (const sx of [-0.75, 0.75]) { bx(g, M.wood, sx, 0.22, 0.45, 0.64, 0.07, 1.32, true); bx(g, sx < 0 ? M.umbR : M.surf1, sx, 0.46, -0.02, 0.58, 0.06, 0.52, true).rotation.x = 0.65; }
      ao(world, ux, uz, 2.5, 2.5, uy + 0.03);
      addCircleObstacle(ux, uz, 1.15, 0.3);
    };
    addUmbrellaSet(1.8, 0.2, -0.18); addUmbrellaSet(-5.8, -0.2, 0.22); addUmbrellaSet(11.5, -0.6, -0.25); addUmbrellaSet(-12.5, -0.8, 0.2);

    for (const [sx, sz] of [[0.2, 2.1], [-2.5, 1.8], [3.1, 1.5], [-4.2, 2.2]]) {
      const sy = coastH(sx, sz) + 0.04;
      for (let k = 0; k < 5; k++) { const a = (k / 5) * PI * 2; cone(world, M.star, sx + Math.cos(a) * 0.08, sy, sz + Math.sin(a) * 0.08, 0.045, 0.16, false).rotation.set(PI / 2, 0, -a - PI / 2); }
    }

    const corePalms = [[-6.8, -3.5, 5.4, 11], [-4.8, -6.2, 6.0, 22], [1.2, -4.8, 5.6, 33], [5.8, -3.8, 5.2, 44], [8.5, -2.5, 5.8, 55], [-9.2, -1.8, 5.1, 66]];
    for (const [px, pz, ph, sd] of corePalms) {
      const py = coastH(px, pz); mkPalm(world, px, py, pz, ph, sd);
      for (let j = 0; j < 3; j++) ball(world, M.bush, px + (j - 1) * 0.35, py + 0.18, pz + (j % 2 ? 0.25 : -0.2), 0.28, true);
    }

    const R = H.rng(222), palmSpots = [];
    for (let i = 0; i < 54; i++) {
      const px = -64 + R() * 128, pz = shoreZ(px) - (4.5 + R() * 40.0);
      if (Math.hypot(px + 2.4, pz + 4.2) < 4.8) continue;
      palmSpots.push([px, coastH(px, pz), pz, 5.4 + R() * 2.4]);
    }
    addMidgroundPalmRing(world, palmSpots, 244);

    const bushIM = new T.InstancedMesh(SP, M.bush2, 220);
    for (let i = 0; i < 220; i++) {
      const bx0 = -68 + R() * 136, bz0 = shoreZ(bx0) - (6.8 + R() * 44.0);
      dm.position.set(bx0, coastH(bx0, bz0) + 0.25, bz0); dm.rotation.set(0, 0, 0);
      const sc = 0.45 + R() * 0.75; dm.scale.set(sc * 1.3, sc * 0.75, sc * 1.2); dm.updateMatrix();
      bushIM.setMatrixAt(i, dm.matrix);
    }
    bushIM.instanceMatrix.needsUpdate = true; bushIM.frustumCulled = false; world.add(bushIM);

    // 海岸礁石 + 浪花环绕水线
    for (const [rx, rz, rs, ry] of [[-28, 3.5, 4.2, 0.3], [-35, 6.2, 5.5, 1.1], [-44, 9.0, 6.5, 0.7], [27, 4.0, 4.0, -0.4], [34, 7.2, 5.2, 0.8], [43, 10.5, 6.2, 1.5]]) {
      const rk = ball(world, M.rock, rx, 0.4, rz, rs, false); rk.scale.set(1.45, 0.65, 1.15); rk.rotation.y = ry;
      ball(world, M.rockD, rx + rs * 0.55, 0.2, rz + rs * 0.35, rs * 0.65, false).scale.set(1.3, 0.55, 1.1);
      addWaterRing(world, rx, 0.14, rz, rs * 1.65);
    }

    const lh = new T.Group(); lh.position.set(-18.5, -0.2, 20.5); world.add(lh);
    ball(lh, M.rock, 0, 0.3, 0, 2.8, false).scale.set(1.3, 0.55, 1.1);
    addWaterRing(world, -18.5, 0.12, 20.5, 4.2);
    for (let i = 0; i < 4; i++) cyl(lh, i % 2 ? M.red : M.umbW, 0, 1.4 + i * 1.4, 0, 0.92 - i * 0.1, 1.4, false);
    cyl(lh, H.lampMat, 0, 6.85, 0, 0.52, 0.8, false);
    cone(lh, M.red, 0, 7.6, 0, 0.72, 0.75, false);
    const lhGlow = addGlow(lh, 0, 6.9, 0, 2.6, 0xffe08a, 0.75);
    let lhFlash = 0;
    S.clickables.push({ mesh: lh, onClick: () => { lhFlash = 1.5; if (S.focus) S.focus(V(-12, 3.2, 14), 22, 1.15, 1.6); if (global.SYD_AUDIO) global.SYD_AUDIO.chime(); if (global.sydBubbleSay) global.sydBubbleSay('灯塔亮起信号灯啦 🏮'); } });

    const buoy = new T.Group(); buoy.position.set(8.2, 0.12, 9.5); world.add(buoy);
    cyl(buoy, M.red, 0, 0.22, 0, 0.24, 0.45, true); cyl(buoy, M.brass, 0, 0.58, 0, 0.04, 0.45, false); ball(buoy, H.lampMat, 0, 0.85, 0, 0.08, false);
    addWaterRing(world, 8.2, 0.1, 9.5, 0.85);
    addGlow(buoy, 0, 0.85, 0, 1.2, 0xffd280, 0.7);

    // ===== 精模帆船（流线型尖艏船身 + 船舱 + 鼓风曲面三角帆 + 彩旗） =====
    const hullSh = new T.Shape();
    hullSh.moveTo(-1.15, -0.35); hullSh.quadraticCurveTo(0, -0.58, 1.25, 0);
    hullSh.quadraticCurveTo(0, 0.58, -1.15, 0.35); hullSh.closePath();
    const hullGeo = new T.ExtrudeGeometry(hullSh, { depth: 0.36, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 });
    hullGeo.rotateX(PI / 2);

    const sailGeo = new T.PlaneGeometry(0.95, 1.45, 6, 8);
    const spPos = sailGeo.attributes.position;
    for (let i = 0; i < spPos.count; i++) {
      const x = spPos.getX(i), y = spPos.getY(i);
      const u = (y + 0.725) / 1.45;
      const taper = 1.0 - u * 0.82;
      const nx = x * taper + (1 - taper) * 0.32;
      const bulge = Math.sin(u * PI) * Math.cos(x * 2.2) * 0.22;
      spPos.setXYZ(i, nx, y, bulge);
    }
    sailGeo.computeVertexNormals();

    const boats = [];
    for (const [bx0, bz0, rot, sc] of [[-3.2, 10.5, 0.5, 1.0], [12.5, 15.5, -0.4, 1.15], [-11.5, 17.5, 0.35, 1.05], [22.0, 21.0, -0.55, 1.2]]) {
      const bt = new T.Group(); bt.position.set(bx0, 0.14, bz0); bt.rotation.y = rot; bt.scale.setScalar(sc); world.add(bt);
      const hull = new T.Mesh(hullGeo, M.boat); hull.position.y = 0.24; hull.castShadow = true; bt.add(hull);
      addOutline(hull, 0.03);
      bx(bt, M.umbW, -0.25, 0.36, 0, 0.72, 0.24, 0.52, true);
      cyl(bt, M.woodD, 0.18, 1.12, 0, 0.036, 1.82, true);
      const mainSail = new T.Mesh(sailGeo, M.sail); mainSail.position.set(-0.22, 1.18, 0.04); mainSail.castShadow = true; bt.add(mainSail);
      cone(bt, M.red, 0.02, 2.02, 0, 0.08, 0.28, false).rotation.z = PI / 2;
      addWaterRing(bt, 0, 0.02, 0, 1.45);
      const bObj = { bt, ph: bx0, rock: 0 };
      boats.push(bObj);
      S.clickables.push({ mesh: bt, onClick: () => { bObj.rock = 1.2; spawnPetalBurst(V(bx0, 0.9, bz0), [0xffffff, 0x8ef5ec, 0x52c4e8], 18); if (S.focus) S.focus(V(bx0 * 0.7, 1.5, bz0 * 0.75), 18, 1.15, 1.5); if (global.sydBubbleSay) global.sydBubbleSay('扬帆起航，去海盗惊鱼岛探险吗 ⛵'); } });
    }

    // ===== 精模海鸥（流线型机身 + 尾羽 + 尖喙 + 后掠双翼） =====
    const gulls = [];
    for (let i = 0; i < 6; i++) {
      const gg = new T.Group();
      ball(gg, M.umbW, 0, 0, 0, 0.12, false).scale.set(0.85, 0.75, 2.1);
      cone(gg, M.surf2, 0, -0.01, 0.28, 0.035, 0.12, false).rotation.x = PI / 2;
      const wLG = new T.Group(); gg.add(wLG); const wRG = new T.Group(); gg.add(wRG);
      const wL = bx(wLG, M.umbW, -0.26, 0, -0.03, 0.52, 0.028, 0.16, false); wL.rotation.y = 0.22;
      const wR = bx(wRG, M.umbW, 0.26, 0, -0.03, 0.52, 0.028, 0.16, false); wR.rotation.y = -0.22;
      world.add(gg); gulls.push({ gg, wL: wLG, wR: wRG, cx: (i - 2.5) * 7, cz: 9 + (i % 3) * 4, r: 4.5 + i * 0.8, h: 4.5 + (i % 3) * 1.1, ph: i * 1.1 });
    }

    S.anim.push((dt, t) => {
      if (lhFlash > 0) { lhFlash = Math.max(0, lhFlash - dt); lhGlow.scale.setScalar(2.6 + lhFlash * 3.0); lhGlow.material.opacity = Math.min(1, 0.75 + lhFlash * 0.25); }
      else lhGlow.scale.setScalar(2.6);
      buoy.position.y = 0.12 + Math.sin(t * 2.2) * 0.11; buoy.rotation.z = Math.sin(t * 1.9) * 0.14;
      for (const b of boats) {
        if (b.rock > 0) b.rock = Math.max(0, b.rock - dt * 1.2);
        b.bt.position.y = 0.14 + Math.sin(t * 1.7 + b.ph) * 0.1 + b.rock * Math.sin(t * 10) * 0.12;
        b.bt.rotation.z = Math.sin(t * 1.4 + b.ph) * 0.07 + Math.sin(t * 11) * 0.22 * b.rock;
        b.bt.rotation.x = Math.cos(t * 1.2 + b.ph) * 0.045;
      }
      for (const g of gulls) {
        const a = t * 0.42 + g.ph;
        g.gg.position.set(g.cx + Math.cos(a) * g.r, g.h + Math.sin(t * 1.5 + g.ph) * 0.35, g.cz + Math.sin(a) * g.r * 0.7);
        g.gg.rotation.y = -a;
        const flap = Math.sin(t * 6.5 + g.ph) * 0.42; g.wL.rotation.z = flap; g.wR.rotation.z = -flap;
      }
    });

    createSheep3D({ sceneKey: 'beach', footprints: 'sand', sheepSpawn: [-0.6, coastH(-0.6, 0.8), 0.8], sheepScale: 1.0, getHeight: (x, z) => Math.max(0.08, coastH(x, z)), isWalkable: (x, z) => z < shoreZ(x) - 0.5 && z > -5.5 && Math.abs(x) < 10.5 });
  };
})(window);
