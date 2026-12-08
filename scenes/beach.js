/* scenes/beach.js (v11) — 精雕玻璃海与海洋生态
   修复并升级：
   1. 彻底修复所有 ball().scale.set() 尺寸放大 bug（珊瑚/热带鱼/魔鬼鱼/海龟/海豚/海鸥/礁石/冲浪板全按真实比例）
   2. 精雕热带鱼（流线型旋转体机身 + 背鳍/胸鳍/分叉尾鳍 + 手绘条纹贴图：小丑鱼/蓝倒吊/蝴蝶鱼）
   3. 精雕魔鬼鱼（菱形翼展挤出 + 头鳍 + 细鞭尾）、精雕海龟（六边形龟甲纹理 + 划水桨蹼）、精雕跃水海豚（流线吻部 + 镰状背鳍 + 水平尾叶）
   4. 精致小巧的浅海分支鹿角珊瑚、扇珊瑚与摇曳海草
   */
(function (global) {
  'use strict';
  global.SCN = global.SCN || {};

  global.SCN.beach = function (S, H) {
    const { T, PI, V, dm, BX, SP, toon, basic, addOutline, bx, cyl, ball, cone, ao, addGlow, addWaterRing, addBoxObstacle, addCircleObstacle, addCamCollider, mkNPC, mkPalm, addMidgroundPalmRing, mkCoastOcean, spawnPetalBurst, addSkyDome, addClouds, createSheep3D, tex } = H;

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
      if (d > 0) return -Math.min(5.5, d * 0.21);
      const land = -d;
      if (land < 6.5) return 0.1 + land * 0.12;
      return Math.min(11.5, 0.88 + (land - 6.5) * 0.24 + Math.sin(x * 0.09) * 1.1 + Math.cos(z * 0.08) * 0.85);
    };
    S.getGroundH = coastH;

    // 辅助函数：按真实半径比例缩放球体，杜绝 scale.set 覆盖 rad
    const ell = (par, m, x, y, z, rx, ry, rz, cast) => {
      const mesh = ball(par, m, x, y, z, 1, cast);
      mesh.scale.set(rx, ry, rz);
      return mesh;
    };

    // ===== 真实海底地形 + 动态阳光焦散光网 + 海底沙波纹 =====
    const uTime = { value: 0 }, uNight = { value: 0 };
    const gGeo = new T.PlaneGeometry(250, 200, 104, 84);
    gGeo.rotateX(-PI / 2);
    const pos = gGeo.attributes.position, cols = new Float32Array(pos.count * 3);
    const cDry = new T.Color(0xf7e9c1), cWet = new T.Color(0xcfa872), cBedShallow = new T.Color(0xe6dcb8), cBedDeep = new T.Color(0x52a6b8), cGrass = new T.Color(0x82c762), cGrass2 = new T.Color(0x6fb552), cTmp = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i) - 24;
      pos.setZ(i, z);
      const y = coastH(x, z), land = shoreZ(x) - z;
      pos.setY(i, y);
      if (land > 9.0) cTmp.copy(cGrass).lerp(cGrass2, 0.5 + 0.5 * Math.sin(x * 0.12 + z * 0.12));
      else if (land > 6.2) cTmp.copy(cDry).lerp(cGrass, (land - 6.2) / 2.8);
      else if (land > 1.1) cTmp.copy(cDry);
      else if (land > -0.5) cTmp.copy(cWet).lerp(cDry, Math.max(0, (land + 0.5) / 1.6));
      else cTmp.copy(cBedShallow).lerp(cBedDeep, Math.min(1, Math.max(0, -y / 3.6)));
      cols[i * 3] = cTmp.r; cols[i * 3 + 1] = cTmp.g; cols[i * 3 + 2] = cTmp.b;
    }
    gGeo.setAttribute('color', new T.BufferAttribute(cols, 3));
    gGeo.computeVertexNormals();

    const landMat = toon(0xffffff, { vertexColors: true });
    landMat.customProgramCacheKey = () => 'beach-seabed-caustics-v9';
    const prevComp = landMat.onBeforeCompile;
    landMat.onBeforeCompile = (sh) => {
      if (prevComp) prevComp(sh);
      sh.uniforms.uCTime = uTime;
      sh.uniforms.uCNight = uNight;
      sh.vertexShader = 'varying vec3 vSBPos;\n' + sh.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvSBPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'
      );
      sh.fragmentShader = 'uniform float uCTime, uCNight;\nvarying vec3 vSBPos;\n' + sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `// 流动云影
         vec2 _bcu = vSBPos.xz * 0.04 + vec2(uCTime * 0.03, uCTime * 0.015);
         float _bcl = sin(_bcu.x * 2.0 + sin(_bcu.y * 1.6)) * cos(_bcu.y * 2.2 - cos(_bcu.x * 1.4));
         gl_FragColor.rgb *= (1.0 - smoothstep(0.3, 0.88, _bcl) * 0.10 * (1.0 - uCNight * 0.85));
         if (vSBPos.y < 0.04) {
           float depth = clamp(-vSBPos.y, 0.0, 4.5);
           float mask = smoothstep(0.04, -0.08, vSBPos.y) * (1.0 - smoothstep(1.2, 4.2, depth));
           vec2 q = vSBPos.xz * 0.72;
           float c1 = sin(q.x * 2.4 + uCTime * 1.45 + sin(q.y * 2.1 - uCTime * 1.15));
           float c2 = cos(q.y * 2.6 - uCTime * 1.35 + cos(q.x * 2.0 + uCTime * 1.25));
           float net = pow(clamp(1.0 - abs(c1 + c2) * 0.55, 0.0, 1.0), 4.2);
           float ripple = sin(vSBPos.z * 5.2 + sin(vSBPos.x * 0.8) * 1.6) * 0.045;
           gl_FragColor.rgb += vec3(0.42, 0.62, 0.58) * net * mask * (1.0 - uCNight * 0.82);
           gl_FragColor.rgb += vec3(ripple) * mask;
         } else if (vSBPos.y < 1.15) {
           // #16 干沙风吹波纹与沙粒微闪光
           float dryM = smoothstep(0.12, 0.35, vSBPos.y) * (1.0 - smoothstep(0.85, 1.15, vSBPos.y));
           float windRip = sin(vSBPos.x * 4.5 + sin(vSBPos.z * 1.8) * 1.2) * 0.025;
           vec2 sCell = floor(vSBPos.xz * 9.0);
           float sRnd = fract(sin(dot(sCell, vec2(127.1, 311.7))) * 43758.5453);
           float sGlint = pow(max(0.0, sin(sRnd * 50.0 + uCTime * 0.5)), 24.0) * step(0.86, sRnd) * 0.22;
           gl_FragColor.rgb += vec3(windRip + sGlint) * dryM * (1.0 - uCNight * 0.85);
         }
         #include <dithering_fragment>`
      );
    };
    const landMesh = new T.Mesh(gGeo, landMat);
    landMesh.receiveShadow = true; S.scene.add(landMesh); S.groundMeshes.push(landMesh);

    // 潮间带湿沙反光水膜
    const uCam = { value: S.cam.position }, uSunDir = { value: new T.Vector3(0.5, 0.75, 0.4) }, uSkyCol = { value: new T.Color(0xa6e0ff) }, uSunCol = { value: new T.Color(0xfff5d6) };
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

    const oceanMesh = mkCoastOcean({ shoreZ: 2.8, y: 0.02, shallow: 0x8ef7ee, mid: 0x1ab8d4, deep: 0x0a5394 });

    const world = new T.Group();
    S.scene.add(world);

    // 轻盈蕾丝白浪
    const surfGeo = new T.PlaneGeometry(116, 0.54, 88, 2); surfGeo.rotateX(-PI / 2);
    for (let r = 0; r < 3; r++) {
      const sMat = new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uTime, uPhase: { value: r / 3 }, uNight },
        vertexShader: `
          uniform float uTime, uPhase; varying vec2 vUv; varying float vLife; varying vec2 vXZ;
          float shoreFn(float x){ return 2.8 + sin(x * 0.075) * 1.9 + cos(x * 0.032) * 1.4; }
          float coastFn(float x, float z){ float d = z - shoreFn(x); return d > 0.0 ? -min(5.5, d * 0.21) : 0.1 + (-d) * 0.12; }
          void main(){
            vUv = uv; float u = fract(uTime * 0.22 + uPhase); vLife = u;
            float dist = (1.0 - u) * 5.0 - 0.30; vec3 p = position;
            float sz = shoreFn(p.x) + dist + sin(p.x * 0.26 + uTime * 1.4) * 0.24;
            p.z += sz; p.y = max(0.05, coastFn(p.x, sz) + 0.05 + (1.0 - u) * 0.06); vXZ = p.xz;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }`,
        fragmentShader: `
          uniform float uTime, uNight; varying vec2 vUv; varying float vLife; varying vec2 vXZ;
          float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
          void main(){
            float edgeY = smoothstep(0.0, 0.36, vUv.y) * smoothstep(1.0, 0.42, vUv.y);
            float edgeX = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
            float n1 = vn(vXZ * 2.1 + vec2(uTime * 0.3, -uTime * 0.5));
            float n2 = vn(vXZ * 5.2 - vec2(uTime * 0.4, uTime * 0.6));
            float lace = smoothstep(0.36, 0.84, (1.0 - abs(n1 * 2.0 - 1.0)) * 0.65 + n2 * 0.55);
            float alpha = edgeY * edgeX * lace * sin(vLife * 3.14159) * 0.60;
            if (alpha < 0.02) discard;
            gl_FragColor = vec4(vec3(0.98, 0.99, 1.0) * (1.0 - uNight * 0.38), alpha);
          }`
      });
      const rMesh = new T.Mesh(surfGeo, sMat); rMesh.renderOrder = 3; world.add(rMesh);
    }
    S.anim.push((dt, t) => { uTime.value = t; });
    S.hooks.push((cur, k) => {
      uSunDir.value.copy(cur.sp).normalize(); uSunCol.value.copy(cur.sc); uSkyCol.value.lerp(cur.hs, k);
      uNight.value = Math.max(0, Math.min(1, (1 - cur.pet) * 1.7));
    });

    const M = {
      wood: toon(0xc9935b, { map: tex.wood, worldTex: 0.65 }), woodD: toon(0x96673b, { map: tex.wood, worldTex: 0.65 }),
      woodWet: toon(0x523620), roof: toon(0x2d8a86, { map: tex.roof, worldTex: 0.55, rim: true }), roofD: toon(0x236f6c, { map: tex.roof, worldTex: 0.55 }),
      wall: toon(0xf6e5be, { map: tex.plaster, worldTex: 0.4, rim: true }), umbR: toon(0xf26457, { rim: true }), umbW: toon(0xfffaf0),
      rock: toon(0x7c8a99), rockD: toon(0x525e6e), boat: toon(0xdba062, { map: tex.wood, worldTex: 0.7, rim: true }), sail: toon(0xfffcf2, { side: T.DoubleSide, rim: true }),
      bush: toon(0x47a85d), bush2: toon(0x5ec26e), surf1: toon(0x52c4e8), surf2: toon(0xffb347), star: toon(0xff7b66), red: toon(0xd95048, { rim: true }), brass: S.goldM
    };

    // ===== 1. 精致浅海珊瑚礁与摇曳海草（真实小巧比例 0.18–0.38m） =====
    const R = H.rng(222);
    const coralCols = [toon(0xff7d94, { rim: true }), toon(0xffa652, { rim: true }), toon(0xb586f7, { rim: true }), toon(0x4fd1b5, { rim: true })];
    const coralSpots = [[3.2, 6.8], [5.9, 8.0], [1.4, 8.6], [-2.8, 7.8], [7.2, 6.4], [-5.2, 9.2], [4.5, 11.0], [-0.4, 10.2]];
    coralSpots.forEach(([cx, cz], idx) => {
      const cy = coastH(cx, cz), cg = new T.Group(); cg.position.set(cx, cy, cz); world.add(cg);
      // 小巧礁石底座（严格按 0.32m 半径）
      ell(cg, M.rockD, 0, 0.04, 0, 0.36, 0.14, 0.30, false);
      const cm1 = coralCols[idx % coralCols.length], cm2 = coralCols[(idx + 1) % coralCols.length];
      // 小脑珊瑚圆丘
      ell(cg, cm1, -0.14, 0.14, 0.08, 0.15, 0.11, 0.14, false);
      // 精致鹿角珊瑚分枝
      for (let b = 0; b < 5; b++) {
        const ang = (b / 5) * PI * 2 + idx, tilt = 0.28 + (b % 2) * 0.2;
        const br = cyl(cg, cm2, Math.cos(ang) * 0.12, 0.18, Math.sin(ang) * 0.12, 0.026, 0.28, false);
        br.rotation.set(Math.sin(ang) * tilt, 0, -Math.cos(ang) * tilt);
        ball(cg, cm2, Math.cos(ang) * 0.19, 0.31, Math.sin(ang) * 0.19, 0.032, false);
      }
    });

    // GPU 摇曳海底海草
    const kelpMat = toon(0x2fa876, { side: T.DoubleSide });
    kelpMat.customProgramCacheKey = () => 'beach-kelp-sway-v9';
    const prevKelp = kelpMat.onBeforeCompile;
    kelpMat.onBeforeCompile = (sh) => {
      if (prevKelp) prevKelp(sh);
      sh.uniforms.uKTime = uTime;
      sh.vertexShader = 'uniform float uKTime;\n' + sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         #ifdef USE_INSTANCING
         vec2 _kw = instanceMatrix[3].xz;
         transformed.x += sin(uKTime * 2.1 + _kw.x * 0.8 + transformed.y * 2.8) * transformed.y * 0.28;
         transformed.z += cos(uKTime * 1.7 + _kw.y * 0.8 + transformed.y * 2.2) * transformed.y * 0.18;
         #endif`
      );
    };
    const kelpGeo = new T.PlaneGeometry(0.065, 0.48, 1, 4);
    kelpGeo.translate(0, 0.24, 0);
    const kelpN = 90, kelpIM = new T.InstancedMesh(kelpGeo, kelpMat, kelpN);
    for (let i = 0; i < kelpN; i++) {
      const sp = coralSpots[i % coralSpots.length];
      const kx = sp[0] + (R() - 0.5) * 2.8, kz = sp[1] + (R() - 0.5) * 2.4;
      const ky = coastH(kx, kz);
      dm.position.set(kx, ky - 0.03, kz); dm.rotation.set(0, R() * PI, 0);
      const sc = 0.65 + R() * 0.85; dm.scale.set(sc, sc, sc); dm.updateMatrix();
      kelpIM.setMatrixAt(i, dm.matrix);
    }
    kelpIM.instanceMatrix.needsUpdate = true; kelpIM.frustumCulled = false; world.add(kelpIM);

    // ===== 2. GPU 实例化精雕热带鱼群（54 条鱼仅 3 次 Draw Call，顶点着色器驱动鱼尾摆动） =====
    const mkFishTex = (kind) => {
      const c = document.createElement('canvas'); c.width = 128; c.height = 64;
      const g = c.getContext('2d');
      if (kind === 'clown') {
        g.fillStyle = '#ff6b2b'; g.fillRect(0, 0, 128, 64);
        for (const [x, w] of [[32, 16], [70, 18], [104, 10]]) {
          g.fillStyle = '#1c1512'; g.fillRect(x - 3, 0, w + 6, 64);
          g.fillStyle = '#fffdf8'; g.fillRect(x, 0, w, 64);
        }
      } else if (kind === 'tang') {
        g.fillStyle = '#1e74f5'; g.fillRect(0, 0, 128, 64);
        g.fillStyle = '#141e38'; g.beginPath(); g.ellipse(68, 22, 34, 16, 0, 0, PI * 2); g.fill();
        g.fillStyle = '#ffe03d'; g.fillRect(102, 0, 26, 64);
      } else {
        g.fillStyle = '#ffdf4d'; g.fillRect(0, 0, 128, 64);
        g.fillStyle = '#fff9df'; g.fillRect(36, 0, 56, 64);
        g.fillStyle = '#24201c'; g.fillRect(20, 0, 10, 64); g.fillRect(96, 0, 10, 64);
      }
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(16, 26, 5.5, 0, PI * 2); g.fill();
      g.fillStyle = '#111111'; g.beginPath(); g.arc(15, 26, 3.2, 0, PI * 2); g.fill();
      const t = new T.CanvasTexture(c); t.needsUpdate = true; return t;
    };

    // 单一合并精模几何体（流线机身 + 背鳍 + 燕尾分叉尾鳍，UV 映射完整）
    const fishMergedGeo = (() => {
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const u = i / 12, y = (u - 0.5) * 0.24, r = Math.max(0.002, Math.sin(Math.pow(u, 0.72) * PI) * 0.068);
        pts.push(new T.Vector2(r, y));
      }
      const bGeo = new T.LatheGeometry(pts, 12);
      bGeo.rotateZ(-PI / 2); bGeo.scale(1.0, 1.15, 0.44);
      const bNon = bGeo.index ? bGeo.toNonIndexed() : bGeo;

      const sTail = new T.Shape();
      sTail.moveTo(-0.11, 0); sTail.quadraticCurveTo(-0.15, 0.045, -0.205, 0.072);
      sTail.quadraticCurveTo(-0.175, 0, -0.205, -0.072); sTail.quadraticCurveTo(-0.15, -0.045, -0.11, 0);
      const tGeo = new T.ShapeGeometry(sTail, 3);
      const tNon = tGeo.index ? tGeo.toNonIndexed() : tGeo;

      const sDor = new T.Shape();
      sDor.moveTo(0.045, 0.04); sDor.quadraticCurveTo(0.0, 0.115, -0.068, 0.082); sDor.lineTo(-0.072, 0.03); sDor.closePath();
      const dGeo = new T.ShapeGeometry(sDor, 3);
      const dNon = dGeo.index ? dGeo.toNonIndexed() : dGeo;

      const parts = [bNon, tNon, dNon];
      let total = 0; parts.forEach((g) => { total += g.attributes.position.count; });
      const P = new Float32Array(total * 3), N = new Float32Array(total * 3), U = new Float32Array(total * 2);
      let off = 0;
      parts.forEach((g, pi) => {
        const gp = g.attributes.position, gn = g.attributes.normal, gu = g.attributes.uv;
        for (let i = 0; i < gp.count; i++) {
          const x = gp.getX(i), y = gp.getY(i), z = gp.getZ(i);
          P[(off + i) * 3] = x; P[(off + i) * 3 + 1] = y; P[(off + i) * 3 + 2] = z;
          N[(off + i) * 3] = gn ? gn.getX(i) : 0; N[(off + i) * 3 + 1] = gn ? gn.getY(i) : 0; N[(off + i) * 3 + 2] = gn ? gn.getZ(i) : 1;
          // 统一按机身 X 坐标投影 UV，让条纹自然贯穿鱼身与尾鳍
          U[(off + i) * 2] = pi === 0 && gu ? gu.getY(i) : Math.max(0.02, Math.min(0.98, 0.5 - x * 2.4));
          U[(off + i) * 2 + 1] = pi === 0 && gu ? gu.getX(i) : 0.5 + y * 3.0;
        }
        off += gp.count;
      });
      bGeo.dispose(); tGeo.dispose(); dGeo.dispose();
      const mg = new T.BufferGeometry();
      mg.setAttribute('position', new T.BufferAttribute(P, 3));
      mg.setAttribute('normal', new T.BufferAttribute(N, 3));
      mg.setAttribute('uv', new T.BufferAttribute(U, 2));
      mg.computeVertexNormals();
      return mg;
    })();

    const mkFishInstMat = (kind) => {
      const m = toon(0xffffff, { map: mkFishTex(kind), side: T.DoubleSide, rim: true });
      m.customProgramCacheKey = () => 'beach-fish-gpu-v10-' + kind;
      const prevF = m.onBeforeCompile;
      m.onBeforeCompile = (sh) => {
        if (prevF) prevF(sh);
        sh.uniforms.uFTime = uTime;
        sh.vertexShader = 'uniform float uFTime;\n' + sh.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           #ifdef USE_INSTANCING
           float _fph = instanceMatrix[3].x * 2.3 + instanceMatrix[3].z * 1.9;
           float _tailW = smoothstep(0.06, -0.20, transformed.x);
           transformed.z += sin(uFTime * 14.5 + _fph + transformed.x * 16.0) * 0.045 * _tailW;
           #endif`
        );
      };
      return m;
    };

    const fishSchools = [];
    const buildSchool = (kind, count, cx0, cz0, rx0, rz0, spBase) => {
      const im = new T.InstancedMesh(fishMergedGeo, mkFishInstMat(kind), count);
      im.frustumCulled = false; world.add(im);
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push({
          cx: cx0 + (R() - 0.5) * 3.6, cz: cz0 + (R() - 0.5) * 2.6,
          rx: rx0 + R() * 1.4, rz: rz0 + R() * 0.9,
          sp: spBase * (0.82 + R() * 0.36), ph: R() * 6.28,
          sc: 0.85 + R() * 0.38, depthOff: 0.26 + R() * 0.38
        });
      }
      fishSchools.push({ im, list });
    };
    buildSchool('clown', 20, 3.6, 7.6, 1.8, 1.2, 0.54);
    buildSchool('tang',  20, -1.8, 9.0, 2.2, 1.4, -0.48);
    buildSchool('buttr', 14, 1.2, 6.4, 1.5, 1.0, 0.50);

    // ===== 3. 精雕魔鬼鱼（优雅菱形蝠鲼翼展 0.88m + 头鳍 + 细鞭尾） =====
    const rayWingGeo = (side) => {
      const s = new T.Shape();
      s.moveTo(0, 0.18);
      s.quadraticCurveTo(side * 0.24, 0.12, side * 0.44, -0.02);
      s.quadraticCurveTo(side * 0.22, -0.14, 0, -0.22);
      s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 });
      g.rotateX(-PI / 2);
      g.computeVertexNormals();
      return g;
    };
    const rayWLGeo = rayWingGeo(-1), rayWRGeo = rayWingGeo(1);
    const rays = [];
    const rayMat = toon(0x364d6e, { rim: true }), rayBelly = toon(0xdcebf5);
    for (let i = 0; i < 2; i++) {
      const rg = new T.Group();
      ell(rg, rayMat, 0, 0.015, 0, 0.13, 0.038, 0.24, false);
      ell(rg, rayBelly, 0, -0.01, 0, 0.11, 0.024, 0.20, false);
      // 标志性一对前头鳍
      for (const sx of [-0.055, 0.055]) ell(rg, rayMat, sx, 0.005, 0.23, 0.018, 0.014, 0.065, false);
      const wL = new T.Group(); wL.position.set(-0.08, 0, 0); wL.add(new T.Mesh(rayWLGeo, rayMat)); rg.add(wL);
      const wR = new T.Group(); wR.position.set(0.08, 0, 0); wR.add(new T.Mesh(rayWRGeo, rayMat)); rg.add(wR);
      cyl(rg, rayMat, 0, 0, -0.44, 0.009, 0.48, false).rotation.x = PI / 2;
      world.add(rg);
      rays.push({ g: rg, wL, wR, cx: i === 0 ? 1.8 : -4.2, cz: i === 0 ? 9.8 : 11.4, rx: 4.0, rz: 2.0, sp: i === 0 ? 0.24 : -0.21, ph: i * 2.8 });
    }

    // ===== 4. 精雕小海龟（六边形龟甲纹理 + 划水长桨蹼，身长 ~0.52m） =====
    const turtleTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#3c7548'; g.fillRect(0, 0, 128, 128);
      g.strokeStyle = '#d4c37a'; g.lineWidth = 3;
      for (let r = 0; r < 4; r++) for (let col = 0; col < 4; col++) {
        const cx = col * 34 + (r % 2 ? 17 : 0), cy = r * 30 + 15;
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * PI * 2;
          const px = cx + Math.cos(a) * 14, py = cy + Math.sin(a) * 14;
          if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.closePath(); g.fillStyle = '#4e915b'; g.fill(); g.stroke();
      }
      return new T.CanvasTexture(c);
    })();
    const turtle = new T.Group();
    const tShellM = toon(0xffffff, { map: turtleTex, rim: true }), tSkinM = toon(0x78b56c, { rim: true });
    ell(turtle, tShellM, 0, 0.03, 0, 0.19, 0.095, 0.24, false);
    ell(turtle, toon(0xdcc88c), 0, -0.02, 0, 0.16, 0.035, 0.21, false);
    ell(turtle, tSkinM, 0, 0.015, 0.28, 0.055, 0.048, 0.075, false);
    for (const sx of [-0.036, 0.036]) ball(turtle, basic(0x181412), sx, 0.03, 0.32, 0.012, false);
    const tFlips = [];
    for (const [fx, fz, sc] of [[-0.17, 0.11, 1.0], [0.17, 0.11, 1.0], [-0.14, -0.17, 0.6], [0.14, -0.17, 0.6]]) {
      const fp = new T.Group(); fp.position.set(fx, 0, fz); turtle.add(fp);
      ell(fp, tSkinM, fx > 0 ? 0.11 * sc : -0.11 * sc, 0, -0.02, 0.13 * sc, 0.018 * sc, 0.055 * sc, false);
      tFlips.push({ fp, side: fx > 0 ? 1 : -1, front: fz > 0 });
    }
    world.add(turtle);

    // ===== 5. 精雕跃水海豚（流线型纺锤体 + 吻部 + 镰状背鳍 + 胸鳍 + 水平尾叶，身长 ~1.45m） =====
    const dolpBodyGeo = (() => {
      const pts = [];
      for (let i = 0; i <= 18; i++) {
        const u = i / 18; // 0=tail, 1=rostrum tip
        const y = (u - 0.5) * 1.42;
        let r;
        if (u > 0.86) r = 0.042 * Math.sin(((1 - u) / 0.14) * PI * 0.5); // 细长海豚吻部
        else r = 0.165 * Math.sin(Math.pow(u / 0.86, 0.72) * PI);
        pts.push(new T.Vector2(Math.max(0.002, r), y));
      }
      const g = new T.LatheGeometry(pts, 16);
      g.rotateX(PI / 2); // +Z = nose, -Z = tail
      g.scale(0.88, 1.0, 1.0);
      g.computeVertexNormals();
      return g;
    })();
    const dolpFinGeo = (() => {
      const s = new T.Shape();
      s.moveTo(0.14, 0); s.quadraticCurveTo(0.02, 0.22, -0.14, 0.18); s.quadraticCurveTo(-0.06, 0.08, -0.10, 0); s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false });
      g.translate(0, 0, -0.01); g.rotateY(PI / 2); g.computeVertexNormals(); return g;
    })();
    const dolpM = toon(0x6394bf, { rim: true }), dolpBelly = toon(0xe2f4fc);
    const dolphins = [];
    let dolpTrigger = 0;
    for (let i = 0; i < 2; i++) {
      const dg = new T.Group();
      const dBody = new T.Mesh(dolpBodyGeo, dolpM); dBody.castShadow = true; dg.add(dBody);
      ell(dg, dolpBelly, 0, -0.065, 0.08, 0.11, 0.075, 0.42, false);
      const dFin = new T.Mesh(dolpFinGeo, dolpM); dFin.position.set(0, 0.13, -0.04); dg.add(dFin);
      // 胸鳍与水平尾叶
      for (const sx of [-1, 1]) {
        const pf = ell(dg, dolpM, sx * 0.15, -0.05, 0.18, 0.14, 0.018, 0.065, false);
        pf.rotation.set(0, sx * -0.45, sx * -0.35);
      }
      ell(dg, dolpM, 0, 0, -0.68, 0.24, 0.018, 0.10, true);
      world.add(dg);
      const dObj = { g: dg, x0: i === 0 ? -4.5 : -2.4, z0: i === 0 ? 16.2 : 17.8, phase: i * 0.42, splashedIn: false, splashedOut: false };
      dolphins.push(dObj);
      S.clickables.push({ mesh: dg, onClick: () => triggerDolphinJump() });
    }
    const triggerDolphinJump = () => {
      dolpTrigger = 2.6;
      if (S.focus) S.focus(V(-3.2, 1.4, 15.2), 21, 1.15, 1.8);
      if (global.SYD_AUDIO) global.SYD_AUDIO.chime();
      if (global.sydBubbleSay) global.sydBubbleSay('哇！海豚跃出玻璃海面啦 🐬✨');
    };
    S.clickables.push({
      mesh: oceanMesh,
      onClick: (pt) => {
        if (pt && pt.z > shoreZ(pt.x) + 4.5) triggerDolphinJump();
        else if (pt) {
          spawnPetalBurst(pt.clone().add(V(0, 0.3, 0)), [0xffffff, 0x8ef7ee, 0x52c4e8], 16);
          const tx = Math.max(-9, Math.min(9, pt.x)), tz = shoreZ(tx) - 0.55;
          if (S.sheep && S.sheep.interactAt) S.sheep.interactAt(tx, tz, 'splash', { exact: true, faceY: 0, dur: 4.5 });
          if (global.sydBubbleSay) global.sydBubbleSay('踩踩清凉的海浪水花呀 💦');
        }
      }
    });

    // ===== 6. 海岸小屋、木栈道、栈桥、遮阳伞、棕榈林 =====
    const addBeachHut = (hx, hz, rot, sc, isMain) => {
      const hy = coastH(hx, hz), cafe = new T.Group();
      cafe.position.set(hx, hy, hz); cafe.rotation.y = rot; cafe.scale.setScalar(sc); world.add(cafe);
      for (const [lx, lz] of [[-1.9, -1.2], [1.9, -1.2], [-1.9, 1.4], [1.9, 1.4]]) cyl(cafe, M.woodD, lx, 0.1, lz, 0.09, 0.7, isMain);
      bx(cafe, M.wood, 0, 0.36, 0.1, 4.2, 0.09, 3.0, isMain);
      const hw = bx(cafe, M.wall, -0.3, 1.25, -0.25, 3.0, 1.72, 1.85, isMain); if (isMain) addCamCollider(hw);
      bx(cafe, M.roof, 0, 2.38, -0.68, 4.0, 0.12, 1.55, isMain).rotation.x = -0.4;
      bx(cafe, M.roofD, 0, 2.38, 0.35, 4.0, 0.12, 1.55, isMain).rotation.x = 0.4;
      bx(cafe, H.glassL, -0.95, 1.32, 0.7, 0.88, 0.68, 0.06, false);
      bx(cafe, M.woodD, 0.45, 1.05, 0.7, 0.7, 1.26, 0.06, false);
      ao(world, hx, hz, 4.8 * sc, 3.6 * sc, hy + 0.03);
      if (isMain) {
        bx(cafe, M.woodD, 1.6, 0.9, 0.1, 0.1, 1.1, 1.2, true);
        ell(cafe, M.surf1, 1.65, 1.15, 0.3, 0.048, 0.75, 0.19, true);
        ell(cafe, M.surf2, 1.72, 1.08, -0.15, 0.045, 0.64, 0.17, true);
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

    const addPier = (px0, lenSegs, isMain) => {
      const pz0 = shoreZ(px0) - 0.6, pier = new T.Group();
      pier.position.set(px0, 0.34, pz0); pier.rotation.y = 0.08; world.add(pier);
      for (let i = 0; i < lenSegs; i++) bx(pier, i % 2 ? M.wood : M.woodD, 0, 0, i * 0.45, 1.56, 0.09, 0.36, isMain);
      const endZ = lenSegs * 0.45 + 0.1;
      bx(pier, M.wood, 0, 0, endZ, 2.4, 0.1, 0.9, isMain);
      for (let z = 0.5; z <= endZ; z += 2.4) {
        for (const sx of [-0.72, 0.72]) {
          cyl(pier, M.woodD, sx, -0.45, z, 0.085, 1.7, isMain);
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

    const palmSpots = [];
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

    for (const [rx, rz, rs, ry] of [[-28, 3.5, 4.2, 0.3], [-35, 6.2, 5.5, 1.1], [-44, 9.0, 6.5, 0.7], [27, 4.0, 4.0, -0.4], [34, 7.2, 5.2, 0.8], [43, 10.5, 6.2, 1.5]]) {
      const rk = ell(world, M.rock, rx, 0.4, rz, rs * 1.45, rs * 0.65, rs * 1.15, false); rk.rotation.y = ry;
      ell(world, M.rockD, rx + rs * 0.55, 0.2, rz + rs * 0.35, rs * 0.84, rs * 0.36, rs * 0.72, false);
      addWaterRing(world, rx, 0.14, rz, rs * 1.65);
    }

    const lh = new T.Group(); lh.position.set(-18.5, -0.2, 20.5); world.add(lh);
    ell(lh, M.rock, 0, 0.3, 0, 3.6, 1.5, 3.1, false);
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

    // 精模帆船
    const hullSh = new T.Shape();
    hullSh.moveTo(-1.15, -0.35); hullSh.quadraticCurveTo(0, -0.58, 1.25, 0);
    hullSh.quadraticCurveTo(0, 0.58, -1.15, 0.35); hullSh.closePath();
    const hullGeo = new T.ExtrudeGeometry(hullSh, { depth: 0.36, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 });
    hullGeo.rotateX(PI / 2);

    const sailGeo = new T.PlaneGeometry(0.95, 1.45, 6, 8);
    const spPos = sailGeo.attributes.position;
    for (let i = 0; i < spPos.count; i++) {
      const x = spPos.getX(i), y = spPos.getY(i), u = (y + 0.725) / 1.45, taper = 1.0 - u * 0.82;
      spPos.setXYZ(i, x * taper + (1 - taper) * 0.32, y, Math.sin(u * PI) * Math.cos(x * 2.2) * 0.22);
    }
    sailGeo.computeVertexNormals();

    const boats = [];
    for (const [bx0, bz0, rot, sc] of [[-3.2, 10.5, 0.5, 1.0], [12.5, 15.5, -0.4, 1.15], [-11.5, 17.5, 0.35, 1.05], [22.0, 21.0, -0.55, 1.2]]) {
      const bt = new T.Group(); bt.position.set(bx0, 0.14, bz0); bt.rotation.y = rot; bt.scale.setScalar(sc); world.add(bt);
      const hull = new T.Mesh(hullGeo, M.boat); hull.position.y = 0.24; hull.castShadow = true; bt.add(hull);
      addOutline(hull, 0.025);
      bx(bt, M.umbW, -0.25, 0.36, 0, 0.72, 0.24, 0.52, true);
      cyl(bt, M.woodD, 0.18, 1.12, 0, 0.036, 1.82, true);
      const mainSail = new T.Mesh(sailGeo, M.sail); mainSail.position.set(-0.22, 1.18, 0.04); mainSail.castShadow = true; bt.add(mainSail);
      cone(bt, M.red, 0.02, 2.02, 0, 0.08, 0.28, false).rotation.z = PI / 2;
      addWaterRing(bt, 0, 0.02, 0, 1.45);
      const bObj = { bt, ph: bx0, rock: 0 };
      boats.push(bObj);
      S.clickables.push({ mesh: bt, onClick: () => { bObj.rock = 1.2; spawnPetalBurst(V(bx0, 0.9, bz0), [0xffffff, 0x8ef5ec, 0x52c4e8], 18); if (S.focus) S.focus(V(bx0 * 0.7, 1.5, bz0 * 0.75), 18, 1.15, 1.5); if (global.sydBubbleSay) global.sydBubbleSay('扬帆起航，去海盗惊鱼岛探险吗 ⛵'); } });
    }

    // 精模海鸥（真实比例 ~0.25m 躯干）
    const gulls = [];
    for (let i = 0; i < 6; i++) {
      const gg = new T.Group();
      ell(gg, M.umbW, 0, 0, 0, 0.095, 0.085, 0.24, false);
      cone(gg, M.surf2, 0, -0.01, 0.28, 0.032, 0.11, false).rotation.x = PI / 2;
      const wLG = new T.Group(); gg.add(wLG); const wRG = new T.Group(); gg.add(wRG);
      bx(wLG, M.umbW, -0.26, 0, -0.03, 0.52, 0.026, 0.15, false).rotation.y = 0.22;
      bx(wRG, M.umbW, 0.26, 0, -0.03, 0.52, 0.026, 0.15, false).rotation.y = -0.22;
      world.add(gg); gulls.push({ gg, wL: wLG, wR: wRG, cx: (i - 2.5) * 7, cz: 9 + (i % 3) * 4, r: 4.5 + i * 0.8, h: 4.5 + (i % 3) * 1.1, ph: i * 1.1 });
    }

    // ===== 全部海滩生态与动态动画 =====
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

      // GPU 实例化热带鱼群巡游（54 条仅 3 次 Draw Call）
      for (const sc of fishSchools) {
        for (let i = 0; i < sc.list.length; i++) {
          const f = sc.list[i], a = t * f.sp + f.ph;
          const fx = f.cx + Math.cos(a) * f.rx, fz = f.cz + Math.sin(a) * f.rz;
          const dx = -Math.sin(a) * f.rx * f.sp, dz = Math.cos(a) * f.rz * f.sp;
          const fy = Math.min(-0.18, coastH(fx, fz) + f.depthOff + Math.sin(t * 2.1 + f.ph) * 0.07);
          dm.position.set(fx, fy, fz); dm.rotation.set(0, Math.atan2(-dz, dx), 0); dm.scale.setScalar(f.sc); dm.updateMatrix();
          sc.im.setMatrixAt(i, dm.matrix);
        }
        sc.im.instanceMatrix.needsUpdate = true;
      }

      // 魔鬼鱼优雅拍翼滑翔
      for (const r of rays) {
        const a = t * r.sp + r.ph;
        const rx = r.cx + Math.cos(a) * r.rx, rz = r.cz + Math.sin(a) * r.rz;
        const dx = -Math.sin(a) * r.rx * r.sp, dz = Math.cos(a) * r.rz * r.sp;
        r.g.position.set(rx, Math.min(-0.38, coastH(rx, rz) + 0.32), rz);
        r.g.rotation.y = Math.atan2(dx, dz);
        const w = Math.sin(t * 2.8 + r.ph) * 0.28; r.wL.rotation.z = w; r.wR.rotation.z = -w;
      }

      // 小海龟悠然划水
      const ta = t * 0.18;
      const tx = 1.2 + Math.cos(ta) * 3.8, tz = 7.6 + Math.sin(ta) * 2.0;
      const tdx = -Math.sin(ta) * 3.8, tdz = Math.cos(ta) * 2.0;
      turtle.position.set(tx, Math.min(-0.24, coastH(tx, tz) + 0.38 + Math.sin(t * 1.2) * 0.05), tz);
      turtle.rotation.y = Math.atan2(tdx, tdz);
      for (const fl of tFlips) {
        fl.fp.rotation.y = Math.sin(t * 2.6 + (fl.front ? 0 : 1.5)) * 0.42 * fl.side;
        fl.fp.rotation.z = Math.cos(t * 2.6) * 0.18 * fl.side;
      }

      // 远海跃水海豚
      if (dolpTrigger > 0) dolpTrigger = Math.max(0, dolpTrigger - dt);
      for (const d of dolphins) {
        const cycle = dolpTrigger > 0 ? Math.max(0, 1 - dolpTrigger / 2.6 - d.phase * 0.25) : ((t * 0.125 + d.phase) % 1);
        const jumpWindow = dolpTrigger > 0 ? 0.65 : 0.24;
        if (cycle > 0 && cycle < jumpWindow) {
          const u = cycle / jumpWindow;
          const x = d.x0 + (u - 0.5) * 6.8;
          const y = -0.65 + Math.sin(u * PI) * 2.45;
          const dy = Math.cos(u * PI) * 2.45;
          d.g.visible = true;
          d.g.position.set(x, y, d.z0);
          d.g.rotation.set(-Math.atan2(dy, 6.8) * 1.15, PI / 2, 0);
          if (u > 0.08 && !d.splashedOut) { d.splashedOut = true; spawnPetalBurst(V(x, 0.2, d.z0), [0xffffff, 0xb8f5ff], 14); }
          if (u > 0.88 && !d.splashedIn) { d.splashedIn = true; spawnPetalBurst(V(x, 0.2, d.z0), [0xffffff, 0xb8f5ff], 18); }
        } else {
          d.g.visible = false; d.splashedOut = false; d.splashedIn = false;
        }
      }
    });


    // ===== 远景地标剪影：热带远海海岛群 + 远海缓行邮轮剪影（夜晚亮起暖色舷窗灯） =====
    const islMat = toon(0x6da6b8), islTop = toon(0x529970);
    for (const [ix, iz, rx, ry, rz] of [[-58, 96, 22, 11, 14], [48, 108, 28, 15, 16], [86, 86, 18, 9, 12]]) {
      ell(world, islMat, ix, -1.5, iz, rx, ry, rz, false);
      ell(world, islTop, ix + rx * 0.15, ry * 0.45, iz, rx * 0.65, ry * 0.55, rz * 0.65, false);
    }
    const cruise = new T.Group(); cruise.position.set(-22, 0.4, 82); world.add(cruise);
    bx(cruise, toon(0x3a4c6b), 0, 0.6, 0, 12.0, 1.4, 2.2, false);
    bx(cruise, toon(0xf4f7fc), 0.2, 2.0, 0, 9.6, 1.6, 1.9, false);
    bx(cruise, toon(0xf4f7fc), 0.6, 3.2, 0, 6.8, 1.1, 1.5, false);
    cyl(cruise, toon(0xd95048), -1.8, 4.3, 0, 0.48, 1.5, false);
    for (let w = -4; w <= 4; w++) bx(cruise, H.glassL, w * 0.95, 2.0, -1.0, 0.45, 0.35, 0.08, false);
    S.anim.push((dt) => { cruise.position.x += dt * 0.55; if (cruise.position.x > 75) cruise.position.x = -75; });


    // #15 浅海沙床散布扇贝壳、彩色海螺与光滑鹅卵石（水深 0.3–1.8m）
    const shellN = 110, shellIM = new T.InstancedMesh(new T.ConeGeometry(0.09, 0.14, 7), toon(0xffffff), shellN);
    const shCols = [0xfff2dc, 0xffc4b8, 0xffe0a3, 0xd8c8e8, 0xb8ccd4].map((c) => new T.Color(c));
    for (let i = 0; i < shellN; i++) {
      const sx = (R() - 0.5) * 32, sz = shoreZ(sx) + 1.4 + R() * 6.8, sy = coastH(sx, sz);
      dm.position.set(sx, sy + 0.02, sz); dm.rotation.set(PI * 0.42, R() * 6.28, (R() - 0.5) * 0.5);
      const sc = 0.65 + R() * 0.95; dm.scale.set(sc * 1.2, sc * 0.55, sc); dm.updateMatrix();
      shellIM.setMatrixAt(i, dm.matrix); shellIM.setColorAt(i, shCols[i % shCols.length]);
    }
    shellIM.instanceMatrix.needsUpdate = true; if (shellIM.instanceColor) shellIM.instanceColor.needsUpdate = true; world.add(shellIM);

    // #17 主栈桥海港细节：红白救生圈、系船缆绳、木桶与叠放渔网
    const pZ0 = shoreZ(4.6) - 0.6, pEndZ = pZ0 + 15 * 0.45 + 0.1;
    const buoyRing = new T.Mesh(new T.TorusGeometry(0.28, 0.075, 8, 18), M.red);
    buoyRing.position.set(5.42, 0.48, pEndZ - 0.9); buoyRing.rotation.y = PI / 2; world.add(buoyRing);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * PI * 2; bx(world, M.umbW, 5.42, 0.48 + Math.sin(a) * 0.28, pEndZ - 0.9 + Math.cos(a) * 0.28, 0.16, 0.09, 0.09, false); }
    cyl(world, M.woodD, 3.85, 0.62, pEndZ - 0.15, 0.22, 0.52, true);
    cyl(world, M.wood,  4.26, 0.58, pEndZ - 0.28, 0.19, 0.44, true);
    const netM = ball(world, toon(0x7c9c8e), 4.08, 0.44, pEndZ + 0.18, 1, false); netM.scale.set(0.32, 0.10, 0.26);

    // 海滩生动人物：栈桥垂钓者、冲浪板旁冲浪客、伞下休闲游客、海滨漫步情侣
    mkNPC(world, { mode: 'sit', x: 5.05, y: 0.54, z: pEndZ + 0.42, rotY: 0.1, top: 0x5288b5, bot: 0xd9c29c, hair: 0x3b2c26, hairStyle: 'hat', hatCol: 0xf2d58f, prop: 'rod' });
    mkNPC(world, { mode: 'stand', x: -0.25, z: -3.2, rotY: 0.5, top: 0xff8a65, bot: 0x3b6e8c, hair: 0x4a3324 });
    mkNPC(world, { mode: 'sit', x: 1.05, y: coastH(1.05, 0.55) + 0.22, z: 0.55, rotY: -0.18, top: 0xff9eb5, bot: 0xfff8ee, hair: 0x2e211b, hairStyle: 'hat', hatCol: 0xf7e6c4, prop: 'coffee' });
    mkNPC(world, { mode: 'walk', speed: 0.92, path: [[-8.5, 1.4], [0.5, 2.2], [-8.5, 1.4]], u0: 0.25, top: 0x6ec3d9, outfit: 'dress', hair: 0x4f3524, hairStyle: 'long' });

    createSheep3D({ sceneKey: 'beach', footprints: 'sand', sheepSpawn: [-0.6, coastH(-0.6, 0.8), 0.8], sheepScale: 1.0, getHeight: (x, z) => Math.max(0.08, coastH(x, z)), isWalkable: (x, z) => z < shoreZ(x) - 0.5 && z > -5.5 && Math.abs(x) < 10.5 });
  };
})(window);
