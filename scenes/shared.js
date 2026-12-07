/* ============================================================================
   scenes/shared.js (v7) — 动漫电影级公共美术库
   升级项：
   1. 三渲二冷暖色偏阴影（蓝紫暗面） + 菲涅尔边缘光 + 可选世界空间防拉伸微纹理 + 外轮廓描边
   2. 双层同心高精地形（中心 36m 96×96 细腻网格，彻底消除路边/河岸锯齿）
   3. 有机连绵山脊远山（告别几何圆锥） + 平底蓬松银边动漫积云 + 360° 球面银河天穹
   4. 柔和团簇花冠 + 锯齿枝杈精模松树 + 水岸互动波纹圈 + 雪地/沙滩动态脚印对象池
   5. 全 16 物种 3D 宠物建模（猫/柴犬/兔/熊/熊猫/狐狸/企鹅/小鸡/仓鼠/青蛙/恐龙/绵羊/小猪/猫头鹰/六角龙/史莱姆）
   ============================================================================ */
(function (global) {
  'use strict';

  function makeRng(seed) {
    let a = seed | 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createShared(THREE, S, E) {
    const T = THREE;
    const PI = Math.PI;
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const dm = new T.Object3D();

    // ===== 全局共享缓存（精模几何体 + 程序化手绘微纹理 + 贴图） =====
    if (!E.cache) {
      const C = (E.cache = {});
      C.BX = new T.BoxGeometry(1, 1, 1);
      C.CY = new T.CylinderGeometry(1, 1, 1, 12);
      C.SP = new T.SphereGeometry(1, 14, 10);
      C.CN = new T.ConeGeometry(1, 1, 14);

      // 柔和团簇花冠几何体（平滑圆润花球簇，彻底告别尖刺三角面）
      const mkPuffyBlossom = (puffs, det) => {
        const P = [], N = [];
        const baseGeo = new T.IcosahedronGeometry(1, det);
        const nonIdx = baseGeo.index ? baseGeo.toNonIndexed() : baseGeo;
        const bp = nonIdx.attributes.position;
        for (const pf of puffs) {
          for (let i = 0; i < bp.count; i++) {
            const vx = bp.getX(i), vy = bp.getY(i), vz = bp.getZ(i);
            const sx = pf.ox + vx * pf.s * 1.08;
            const sy = pf.oy + vy * pf.s * 0.86;
            const sz = pf.oz + vz * pf.s * 1.08;
            P.push(sx, sy, sz);
            // 柔和向外法线（卡通球形法线，让树冠整体呈现手绘团块明暗）
            const len = Math.hypot(sx, sy + 0.15, sz) || 1;
            N.push(sx / len, (sy + 0.15) / len, sz / len);
          }
        }
        baseGeo.dispose();
        if (nonIdx !== baseGeo) nonIdx.dispose();
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
        return g;
      };

      C.BLOSSOM_GEO = mkPuffyBlossom([
        { ox: 0, oy: 0.12, oz: 0, s: 0.56 },
        { ox: 0.36, oy: -0.06, oz: 0.2, s: 0.44 },
        { ox: -0.34, oy: -0.08, oz: 0.22, s: 0.42 },
        { ox: 0.04, oy: -0.1, oz: -0.36, s: 0.42 }
      ], 1);

      C.MID_BLOSSOM_GEO = mkPuffyBlossom([
        { ox: 0, oy: 0.14, oz: 0, s: 0.68 },
        { ox: 0.36, oy: -0.08, oz: 0.2, s: 0.52 },
        { ox: -0.34, oy: -0.1, oz: -0.22, s: 0.50 }
      ], 0);

      // 锯齿枝杈精模松树层（替代光滑圆锥）
      C.PINE_TIER_GEO = (() => {
        const g = new T.ConeGeometry(1, 1, 14, 2, false);
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          if (y < 0.15) {
            const ang = Math.atan2(z, x);
            const lobe = 1.0 + 0.22 * Math.sin(ang * 7.0) + 0.09 * Math.cos(ang * 3.0);
            const droop = y < -0.35 ? -0.08 * Math.max(0, Math.sin(ang * 7.0)) : 0;
            pos.setXYZ(i, x * lobe, y + droop, z * lobe);
          }
        }
        g.computeVertexNormals();
        return g;
      })();

      // 五瓣小雏菊花朵几何体（用于草地花海）
      C.FLOWER_GEO = (() => {
        const P = [], N = [];
        const pushTri = (a, b, c) => {
          P.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
          N.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
        };
        const ctr = V(0, 0.02, 0);
        for (let k = 0; k < 5; k++) {
          const a0 = (k / 5) * PI * 2, a1 = ((k + 0.36) / 5) * PI * 2, a2 = ((k + 0.72) / 5) * PI * 2;
          const p0 = V(Math.cos(a0) * 0.05, 0.03, Math.sin(a0) * 0.05);
          const p1 = V(Math.cos(a1) * 0.16, 0.06, Math.sin(a1) * 0.16);
          const p2 = V(Math.cos(a2) * 0.05, 0.03, Math.sin(a2) * 0.05);
          pushTri(ctr, p0, p1); pushTri(ctr, p1, p2);
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
        return g;
      })();

      // 屋脊坡屋顶棱柱（用于悉尼洋楼实例化精模）
      C.ROOF_PRISM_GEO = (() => {
        const s = new T.Shape();
        s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 0.55); s.closePath();
        const g = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
        g.translate(0, 0, -0.5);
        g.rotateY(PI / 2);
        g.computeVertexNormals();
        return g;
      })();

      C.PETAL_GEO = (() => {
        const sh = new T.Shape();
        sh.moveTo(0, -0.09);
        sh.quadraticCurveTo(0.085, -0.02, 0.055, 0.065);
        sh.quadraticCurveTo(0, 0.11, -0.055, 0.065);
        sh.quadraticCurveTo(-0.085, -0.02, 0, -0.09);
        const g = new T.ShapeGeometry(sh, 4);
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i);
          pos.setZ(i, x * x * 3.5 - y * y * 1.6);
        }
        g.computeVertexNormals();
        return g;
      })();

      // 程序化手绘微纹理
      const mkTex = (drawFn) => {
        const c = document.createElement('canvas'); c.width = c.height = 128;
        drawFn(c.getContext('2d'));
        const t = new T.CanvasTexture(c);
        t.wrapS = t.wrapT = T.RepeatWrapping;
        return t;
      };
      C.plasterTex = mkTex((g) => {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
        const R = makeRng(11);
        for (let i = 0; i < 460; i++) {
          const v = 234 + Math.floor(R() * 21);
          g.fillStyle = `rgb(${v},${v - 2},${v - 5})`;
          g.fillRect(R() * 128, R() * 128, 2 + R() * 5, 2 + R() * 4);
        }
      });
      C.woodTex = mkTex((g) => {
        g.fillStyle = '#f5f0e8'; g.fillRect(0, 0, 128, 128);
        const R = makeRng(22);
        for (let y = 0; y < 128; y += 3) {
          g.fillStyle = `rgba(90, 58, 30, ${0.045 + R() * 0.085})`;
          g.fillRect(0, y, 128, 1 + R() * 1.5);
        }
        g.fillStyle = 'rgba(70, 45, 22, 0.16)';
        for (let y = 0; y < 128; y += 32) g.fillRect(0, y, 128, 1.5);
      });
      C.roofTex = mkTex((g) => {
        g.fillStyle = '#f6f6f6'; g.fillRect(0, 0, 128, 128);
        g.strokeStyle = 'rgba(30, 30, 50, 0.16)'; g.lineWidth = 2;
        for (let r = 0; r < 8; r++) {
          const y = r * 16;
          g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke();
          for (let c = 0; c < 8; c++) {
            const x = c * 16 + (r % 2 ? 8 : 0);
            g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke();
          }
        }
      });

      C.aoTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 64;
        const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 3, 32, 32, 32);
        gr.addColorStop(0, 'rgba(46, 38, 78, 0.34)');
        gr.addColorStop(0.65, 'rgba(46, 38, 78, 0.12)');
        gr.addColorStop(1, 'rgba(46, 38, 78, 0)');
        g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
        return new T.CanvasTexture(c);
      })();

      C.glowTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 64;
        const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 1, 32, 32, 32);
        gr.addColorStop(0, 'rgba(255, 244, 204, 0.96)');
        gr.addColorStop(0.35, 'rgba(255, 210, 138, 0.44)');
        gr.addColorStop(1, 'rgba(255, 190, 100, 0)');
        g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
        return new T.CanvasTexture(c);
      })();

      C.zzzTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 64;
        const g = c.getContext('2d');
        g.font = 'bold 42px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = '#dce6ff'; g.strokeStyle = '#384688'; g.lineWidth = 4;
        g.strokeText('Z', 32, 34); g.fillText('Z', 32, 34);
        return new T.CanvasTexture(c);
      })();

      C.eyeTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 128;
        const g = c.getContext('2d'); g.clearRect(0, 0, 128, 128);
        g.fillStyle = '#fffdf9'; g.beginPath(); g.ellipse(64, 66, 48, 54, 0, 0, PI * 2); g.fill();
        const ig = g.createRadialGradient(64, 72, 8, 64, 68, 42);
        ig.addColorStop(0, '#855946'); ig.addColorStop(0.52, '#3d251e'); ig.addColorStop(1, '#1a100d');
        g.fillStyle = ig; g.beginPath(); g.ellipse(64, 68, 37, 43, 0, 0, PI * 2); g.fill();
        g.fillStyle = 'rgba(232, 174, 126, 0.58)'; g.beginPath(); g.ellipse(64, 90, 23, 11, 0, 0, PI * 2); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(48, 49, 13, 0, PI * 2); g.fill();
        g.beginPath(); g.arc(79, 83, 5.5, 0, PI * 2); g.fill();
        g.strokeStyle = '#1f1411'; g.lineWidth = 7.5; g.lineCap = 'round';
        g.beginPath(); g.arc(64, 68, 45, -PI * 0.85, -PI * 0.15); g.stroke();
        return new T.CanvasTexture(c);
      })();

      C.hatTex = (() => {
        const c = document.createElement('canvas'); c.width = 128; c.height = 128;
        const g = c.getContext('2d');
        g.fillStyle = '#4e8ce6'; g.fillRect(0, 0, 128, 128);
        g.fillStyle = '#6da6f5'; for (let i = 0; i < 8; i++) g.fillRect(i * 16, 0, 5, 128);
        g.fillStyle = '#ffd966'; g.fillRect(0, 82, 128, 18);
        g.fillStyle = '#fffaf0'; g.fillRect(0, 108, 128, 20);
        return new T.CanvasTexture(c);
      })();

      C.blushTex = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 64;
        const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 4, 32, 32, 30);
        gr.addColorStop(0, 'rgba(255, 138, 160, 0.85)');
        gr.addColorStop(0.6, 'rgba(255, 148, 168, 0.35)');
        gr.addColorStop(1, 'rgba(255, 148, 168, 0)');
        g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
        return new T.CanvasTexture(c);
      })();

      C.AO_GEO = new T.PlaneGeometry(1, 1); C.AO_GEO.rotateX(-PI / 2);
      C.FOOT_GEO = new T.CircleGeometry(0.11, 10); C.FOOT_GEO.rotateX(-PI / 2);

      C.keepGeo = new Set([C.BX, C.CY, C.SP, C.CN, C.BLOSSOM_GEO, C.MID_BLOSSOM_GEO, C.PINE_TIER_GEO, C.FLOWER_GEO, C.ROOF_PRISM_GEO, C.PETAL_GEO, C.AO_GEO, C.FOOT_GEO]);
      C.keepTex = new Set([C.plasterTex, C.woodTex, C.roofTex, C.aoTex, C.glowTex, C.zzzTex, C.eyeTex, C.hatTex, C.blushTex, E.gt, E.envT]);
    }

    const { BX, CY, SP, CN, BLOSSOM_GEO, MID_BLOSSOM_GEO, PINE_TIER_GEO, FLOWER_GEO, ROOF_PRISM_GEO, PETAL_GEO, AO_GEO, FOOT_GEO, plasterTex, woodTex, roofTex, aoTex, glowTex, zzzTex, eyeTex, hatTex, blushTex } = E.cache;
    const tex = { plaster: plasterTex, wood: woodTex, roof: roofTex };

    // ===== 三渲二核心着色：冷暖色偏阴影（蓝紫暗面） + 菲涅尔边缘光 + 世界空间防拉伸纹理 =====
    const toonU = {
      uRimCol: { value: new T.Color(0xfff5e0) },
      uRimStr: { value: 0.22 },
      uShadTint: { value: new T.Color(0x6e6ba8) },
      uShadAmt: { value: 0.22 }
    };
    const rimTgt = new T.Color(0xfff5e0), shadTgt = new T.Color(0x6e6ba8);
    let rimStrTgt = 0.22, shadAmtTgt = 0.22;
    S.hooks.push((cur, k) => {
      if (S.name === 'night') {
        rimTgt.set(0x8aaeff); rimStrTgt = 0.36;
        shadTgt.set(0x283278); shadAmtTgt = 0.32;
      } else if (S.name === 'dusk') {
        rimTgt.set(0xffb580); rimStrTgt = 0.34;
        shadTgt.set(0x6f559c); shadAmtTgt = 0.28;
      } else {
        rimTgt.set(0xfff8e6); rimStrTgt = 0.18;
        shadTgt.set(0x747eb8); shadAmtTgt = 0.18;
      }
      toonU.uRimCol.value.lerp(rimTgt, k);
      toonU.uRimStr.value += (rimStrTgt - toonU.uRimStr.value) * k;
      toonU.uShadTint.value.lerp(shadTgt, k);
      toonU.uShadAmt.value += (shadAmtTgt - toonU.uShadAmt.value) * k;
    });

    const toon = (color, opts) => {
      const o = Object.assign({ color, gradientMap: E.gt }, opts || {});
      const useRim = !!o.rim;
      const worldScale = o.worldTex ? (typeof o.worldTex === 'number' ? o.worldTex : 0.42) : 0;
      const wMap = worldScale ? o.map : null;
      delete o.rim;
      delete o.worldTex;
      if (worldScale) delete o.map;

      const m = new T.MeshToonMaterial(o);
      const cacheKey = `toon-v7-r${useRim ? 1 : 0}-w${worldScale ? 1 : 0}`;
      m.customProgramCacheKey = () => cacheKey;
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uRimCol = toonU.uRimCol;
        sh.uniforms.uRimStr = toonU.uRimStr;
        sh.uniforms.uShadTint = toonU.uShadTint;
        sh.uniforms.uShadAmt = toonU.uShadAmt;
        if (worldScale && wMap) {
          sh.uniforms.uWMap = { value: wMap };
          sh.uniforms.uWScale = { value: worldScale };
          sh.vertexShader = 'varying vec3 vWPos7;\nvarying vec3 vWNrm7;\n' + sh.vertexShader.replace(
            '#include <worldpos_vertex>',
            `#include <worldpos_vertex>
             vec4 _wp7 = vec4(transformed, 1.0);
             #ifdef USE_INSTANCING
             _wp7 = instanceMatrix * _wp7;
             #endif
             _wp7 = modelMatrix * _wp7;
             vWPos7 = _wp7.xyz;
             vWNrm7 = normalize(mat3(modelMatrix) * objectNormal);`
          );
          sh.fragmentShader = 'uniform sampler2D uWMap;\nuniform float uWScale;\nvarying vec3 vWPos7;\nvarying vec3 vWNrm7;\n' + sh.fragmentShader.replace(
            '#include <map_fragment>',
            `#include <map_fragment>
             vec3 _an7 = abs(vWNrm7);
             vec2 _wuv7 = _an7.y > 0.65 ? vWPos7.xz : (_an7.x > _an7.z ? vWPos7.zy : vWPos7.xy);
             diffuseColor.rgb *= mix(vec3(1.0), texture2D(uWMap, _wuv7 * uWScale).rgb, 0.85);`
          );
        }
        sh.fragmentShader = 'uniform vec3 uRimCol;\nuniform float uRimStr;\nuniform vec3 uShadTint;\nuniform float uShadAmt;\n' + sh.fragmentShader.replace(
          '#include <dithering_fragment>',
          `// 日式三渲二蓝紫冷暖阴影色偏（避免暗面发灰发脏）
           float _lum7 = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
           float _shM7 = smoothstep(0.58, 0.12, _lum7);
           gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * uShadTint * 1.42, _shM7 * uShadAmt);
           ${useRim ? `vec3 _rN = normalize(vNormal); vec3 _rV = normalize(vViewPosition);
           float _rF = pow(1.0 - clamp(abs(dot(_rN, _rV)), 0.0, 1.0), 3.0);
           gl_FragColor.rgb += uRimCol * _rF * uRimStr;` : ''}
           #include <dithering_fragment>`
        );
      };
      return m;
    };

    // 轻量化外轮廓描边（用于主角宠物/建筑/核心道具的动漫插画感）
    const outlineMat = new T.MeshBasicMaterial({ color: 0x2d243b, side: T.BackSide });
    const addOutline = (mesh, scalePad) => {
      if (!mesh || !mesh.geometry) return null;
      const om = new T.Mesh(mesh.geometry, outlineMat);
      const s = 1 + (scalePad || 0.045);
      om.scale.set(s, s, s);
      mesh.add(om);
      return om;
    };

    const metal = (color, opts) =>
      new T.MeshPhongMaterial(
        Object.assign({ color, specular: 0xe6e8ff, shininess: 85, reflectivity: 0.34, envMap: E.envT, combine: T.AddOperation }, opts || {})
      );

    const mkGlass = (lit) =>
      new T.MeshPhongMaterial({
        color: lit ? 0x6c87b8 : 0x5c749e,
        specular: 0xffffff,
        shininess: 135,
        reflectivity: 0.56,
        envMap: E.envT,
        combine: T.AddOperation,
        emissive: lit ? 0xffb74d : 0x26315e,
        emissiveIntensity: 0
      });

    const basic = (color, opts) =>
      new T.MeshBasicMaterial(Object.assign({ color }, opts || {}));

    const add = (par, geo, mat, x, y, z, sx, sy, sz, cast) => {
      const m = new T.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.castShadow = !!cast;
      m.receiveShadow = true;
      par.add(m);
      return m;
    };
    const bx = (par, m, x, y, z, w, h, d, cast) => add(par, BX, m, x, y, z, w, h, d, cast);
    const cyl = (par, m, x, y, z, rad, h, cast) => add(par, CY, m, x, y, z, rad, h, rad, cast);
    const ball = (par, m, x, y, z, rad, cast) => add(par, SP, m, x, y, z, rad, rad, rad, !!cast);
    const cone = (par, m, x, y, z, rad, h, cast) => add(par, CN, m, x, y, z, rad, h, rad, cast);

    S.lampMat = basic(0xfff3d4);
    S.gL = mkGlass(true);
    S.gD = mkGlass(false);
    S.ironM = metal(0x282938, { specular: 0xb8c0dc, shininess: 68, reflectivity: 0.25 });
    S.silverM = metal(0xd8dde8, { specular: 0xffffff, shininess: 95, reflectivity: 0.4 });
    S.goldM = metal(0xe2b44f, { specular: 0xffffff, shininess: 105, reflectivity: 0.38 });
    S.groundMeshes = S.groundMeshes || [];

    // ===== 零穿模障碍注册表 =====
    const obstacles = [];
    const addBoxObstacle = (x0, x1, z0, z1, pad) => {
      const p = pad || 0.42;
      obstacles.push({ type: 'box', x0: Math.min(x0, x1) - p, x1: Math.max(x0, x1) + p, z0: Math.min(z0, z1) - p, z1: Math.max(z0, z1) + p });
    };
    const addCircleObstacle = (cx, cz, r, pad) => {
      obstacles.push({ type: 'circle', cx, cz, r: r + (pad !== undefined ? pad : 0.42) });
    };
    const isBlocked = (x, z) => {
      for (const o of obstacles) {
        if (o.type === 'box') { if (x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) return true; }
        else { if (Math.hypot(x - o.cx, z - o.cz) < o.r) return true; }
      }
      return false;
    };
    const resolveObstacles = (x, z) => {
      let rx = x, rz = z;
      for (let iter = 0; iter < 3; iter++) {
        for (const o of obstacles) {
          if (o.type === 'circle') {
            const dx = rx - o.cx, dz = rz - o.cz, d = Math.hypot(dx, dz);
            if (d < o.r) {
              const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0;
              rx = o.cx + nx * (o.r + 0.02); rz = o.cz + nz * (o.r + 0.02);
            }
          } else {
            if (rx > o.x0 && rx < o.x1 && rz > o.z0 && rz < o.z1) {
              const dl = rx - o.x0, dr = o.x1 - rx, dt = rz - o.z0, db = o.z1 - rz;
              const m = Math.min(dl, dr, dt, db);
              if (m === dl) rx = o.x0 - 0.02;
              else if (m === dr) rx = o.x1 + 0.02;
              else if (m === dt) rz = o.z0 - 0.02;
              else rz = o.z1 + 0.02;
            }
          }
        }
      }
      return [rx, rz];
    };

    const aoMat = new T.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false });
    const ao = (par, x, z, w, d, y) => {
      const m = new T.Mesh(AO_GEO, aoMat);
      m.position.set(x, y !== undefined ? y : 0.02, z);
      m.scale.set(w, 1, d);
      par.add(m);
      return m;
    };

    const addGlow = (par, x, y, z, scale, color, maxOp) => {
      const mat = new T.SpriteMaterial({ map: glowTex, color: color || 0xffd27d, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
      const sp = new T.Sprite(mat); sp.position.set(x, y, z); sp.scale.set(scale, scale, 1); par.add(sp);
      S.glows.push({ mat, max: maxOp !== undefined ? maxOp : 0.72 }); return sp;
    };

    // ===== 水岸互动波纹圈（栈桥桩柱 / 礁石 / 溪石入水处的动态白沫环） =====
    const uRipTime = { value: 0 };
    const ripMat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide,
      uniforms: { uTime: uRipTime },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime; varying vec2 vUv;
        void main(){
          vec2 p = vUv * 2.0 - 1.0; float r = length(p);
          if (r > 1.0 || r < 0.25) discard;
          float ang = atan(p.y, p.x);
          float w1 = sin((r - uTime * 0.42) * 18.0 + sin(ang * 4.0) * 0.8);
          float ring = smoothstep(0.35, 0.9, w1) * smoothstep(1.0, 0.45, r) * smoothstep(0.25, 0.42, r);
          float inner = smoothstep(0.46, 0.28, r) * (0.65 + 0.35 * sin(ang * 6.0 + uTime * 2.0));
          float a = clamp(ring * 0.68 + inner * 0.72, 0.0, 0.85);
          if (a < 0.04) discard;
          gl_FragColor = vec4(0.96, 0.99, 1.0, a);
        }`
    });
    S.anim.push((dt, t) => { uRipTime.value = t; });
    const addWaterRing = (par, x, y, z, radius) => {
      const m = new T.Mesh(AO_GEO, ripMat);
      m.position.set(x, y, z);
      m.scale.set(radius * 2, 1, radius * 2);
      m.renderOrder = 3;
      par.add(m);
      return m;
    };

    // ===== 统一昼夜天体天空穹顶（太阳 + 弯月 + 繁星 + 360° 无死角球面银河） =====
    const addSkyDome = (todPalette) => {
      const uTop = { value: new T.Color(todPalette.day.skyTop) };
      const uHor = { value: new T.Color(todPalette.day.skyHor) };
      const uBot = { value: new T.Color(todPalette.day.skyBot || todPalette.day.skyHor) };
      const uSunDir = { value: new T.Vector3(0.5, 0.7, 0.4).normalize() };
      const uSunCol = { value: new T.Color(0xfff5d6) };
      const uNight = { value: 0 };
      const uTime = { value: 0 };
      const uMilky = { value: todPalette.milkyWay ? 1.0 : 0.32 };

      const mat = new T.ShaderMaterial({
        side: T.BackSide, depthWrite: false, fog: false,
        uniforms: { uTop, uHor, uBot, uSunDir, uSunCol, uNight, uTime, uMilky },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform vec3 uTop, uHor, uBot, uSunDir, uSunCol;
          uniform float uNight, uTime, uMilky;
          varying vec3 vDir;
          float h21(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
          float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
          void main(){
            vec3 d = normalize(vDir);
            float h = d.y;
            vec3 col = h >= 0.0 ? mix(uHor, uTop, pow(clamp(h, 0.0, 1.0), 0.55)) : mix(uHor, uBot, clamp(-h * 3.0, 0.0, 1.0));
            float sDot = max(dot(d, normalize(uSunDir)), 0.0);
            float sunHalo = pow(sDot, 12.0) * 0.28 + pow(sDot, 160.0) * 0.95;
            float sunDisc = smoothstep(0.9972, 0.9988, sDot);
            col += uSunCol * (sunHalo + sunDisc * 1.1) * (1.0 - uNight * 0.92);
            if (uNight > 0.05 && h > 0.01) {
              // 360° 球面倾斜银河带（任何旋转角度都不会穿帮）
              vec3 gAxis = normalize(vec3(0.45, 0.72, -0.52));
              float gLat = abs(dot(d, gAxis));
              float band = exp(-gLat * gLat * 14.0) * smoothstep(0.02, 0.25, h);
              vec2 gUv = vec2(atan(d.z, d.x) * 3.5, d.y * 5.0);
              float neb1 = vn(gUv * 2.2), neb2 = vn(gUv * 5.4 + 2.1);
              float dust = smoothstep(0.32, 0.78, neb1 * 0.65 + neb2 * 0.35);
              vec3 mwCol = mix(vec3(0.28, 0.32, 0.72), vec3(0.72, 0.58, 0.98), neb2);
              col += mwCol * band * dust * uNight * uMilky * 0.62;

              // 弯月
              vec3 mDir = normalize(vec3(-0.42, 0.54, -0.72));
              float mDot = dot(d, mDir);
              float mGlow = pow(max(mDot, 0.0), 32.0) * 0.26;
              float mDisc = smoothstep(0.9978, 0.9986, mDot);
              vec3 mCutDir = normalize(mDir + vec3(0.032, 0.018, 0.0));
              float crescent = mDisc * (1.0 - smoothstep(0.9981, 0.9988, dot(d, mCutDir)));
              col += vec3(1.0, 0.96, 0.82) * (crescent * 1.15 + mGlow) * uNight;

              // 球面繁星（银河带内星点更密）
              vec2 uv = vec2(atan(d.z, d.x) * 30.0, asin(clamp(h, 0.0, 1.0)) * 46.0);
              vec2 id = floor(uv), gv = fract(uv) - 0.5;
              float rnd = h21(id);
              float thresh = 0.935 - band * 0.08 * uMilky;
              if (rnd > thresh) {
                float tw = 0.55 + 0.45 * sin(uTime * (1.8 + rnd * 3.0) + rnd * 40.0);
                float st = smoothstep(0.22, 0.02, length(gv)) * tw * smoothstep(0.03, 0.26, h);
                col += mix(vec3(0.92, 0.96, 1.0), vec3(1.0, 0.92, 0.76), fract(rnd * 13.7)) * st * uNight;
              }
            }
            gl_FragColor = vec4(col, 1.0);
          }`
      });
      const dome = new T.Mesh(new T.SphereGeometry(220, 24, 16), mat);
      S.scene.add(dome);
      S.scene.fog = new T.FogExp2(todPalette.day.fog, todPalette.day.fogD || 0.0055);
      const tTop = new T.Color(todPalette.day.skyTop), tHor = new T.Color(todPalette.day.skyHor), tBot = new T.Color(todPalette.day.skyBot || todPalette.day.skyHor), tFog = new T.Color(todPalette.day.fog);
      let tFogD = todPalette.day.fogD || 0.0055;
      S.anim.push((dt, t) => { uTime.value = t; });
      S.hooks.push((cur, k) => {
        uTop.value.lerp(tTop, k); uHor.value.lerp(tHor, k); uBot.value.lerp(tBot, k);
        uSunDir.value.copy(cur.sp).normalize(); uSunCol.value.copy(cur.sc);
        uNight.value = Math.max(0, Math.min(1, (1 - cur.pet) * 1.75));
        S.scene.fog.color.lerp(tFog, k); S.scene.fog.density += (tFogD - S.scene.fog.density) * k;
      });
      const prevApply = S.onApply;
      S.onApply = (mode) => {
        if (prevApply) prevApply(mode);
        const p = todPalette[mode] || todPalette.day;
        tTop.set(p.skyTop); tHor.set(p.skyHor); tBot.set(p.skyBot || p.skyHor); tFog.set(p.fog);
        tFogD = p.fogD !== undefined ? p.fogD : 0.0055;
      };
      return dome;
    };

    // ===== 双层同心高精地形（中心 36×36m 96×96 精细网格 + 外围 280m 延展） =====
    const addInfiniteGround = (opts) => {
      const hFn = opts.heightFn || (() => 0), cFn = opts.colorFn || (() => opts.color || 0xa8d97c);
      S.getGroundH = hFn;

      const buildPatch = (size, segs, yOff, dropInner) => {
        const geo = new T.PlaneGeometry(size, size, segs, segs);
        geo.rotateX(-PI / 2);
        const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3), cTmp = new T.Color();
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), z = pos.getZ(i);
          let y = hFn(x, z) + yOff;
          if (dropInner && Math.abs(x) < 16.2 && Math.abs(z) < 16.2) y -= 0.14;
          pos.setY(i, y);
          cTmp.set(cFn(x, z, y));
          cols[i * 3] = cTmp.r; cols[i * 3 + 1] = cTmp.g; cols[i * 3 + 2] = cTmp.b;
        }
        geo.setAttribute('color', new T.BufferAttribute(cols, 3));
        geo.computeVertexNormals();
        const mesh = new T.Mesh(geo, toon(0xffffff, { vertexColors: true }));
        mesh.receiveShadow = true;
        S.scene.add(mesh);
        return mesh;
      };

      const outer = buildPatch(opts.size || 280, 52, -0.02, true);
      const inner = buildPatch(36, 92, 0.0, false);
      S.groundMeshes.push(inner, outer);
      return inner;
    };

    // ===== 有机连绵山脊远山（多频噪声雕塑山脉环，彻底告别圆锥金字塔） =====
    const addDistantHills = (color, radius, count, minH, maxH, seed) => {
      const R = makeRng(seed || 77);
      const segs = 128, rOut = radius + 24, rIn = radius - 14;
      const geo = new T.PlaneGeometry(1, 1, segs, 6);
      const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3);
      const baseC = new T.Color(color), topC = baseC.clone().lerp(new T.Color(0xffffff), 0.18), botC = baseC.clone().lerp(new T.Color(0x283058), 0.22), cTmp = new T.Color();
      const ph1 = R() * 6.28, ph2 = R() * 6.28, ph3 = R() * 6.28, f1 = Math.max(4, Math.round((count || 16) * 0.45));
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i) + 0.5; // 0..1 around ring
        const v = pos.getY(i) + 0.5; // 0 (inner skirt) .. 1 (outer)
        const ang = u * PI * 2;
        const ridge = Math.sin(v * PI); // 0 at edges, 1 at crest
        const n = 0.5 + 0.28 * Math.sin(ang * f1 + ph1) + 0.15 * Math.cos(ang * (f1 * 2 + 1) + ph2) + 0.09 * Math.sin(ang * (f1 * 3 + 2) + ph3);
        const h = (minH + (maxH - minH) * Math.max(0, Math.min(1, n))) * Math.pow(ridge, 0.85) - 2.2;
        const rad = rIn + (rOut - rIn) * v;
        pos.setXYZ(i, Math.cos(ang) * rad, h, Math.sin(ang) * rad);
        cTmp.copy(botC).lerp(topC, Math.max(0, Math.min(1, (h + 2) / (maxH + 1))));
        cols[i * 3] = cTmp.r; cols[i * 3 + 1] = cTmp.g; cols[i * 3 + 2] = cTmp.b;
      }
      geo.setAttribute('color', new T.BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      const mesh = new T.Mesh(geo, toon(0xffffff, { vertexColors: true, side: T.DoubleSide }));
      S.scene.add(mesh);
      return mesh;
    };

    // ===== 平底蓬松银边动漫积云（新海诚/吉卜力风格） =====
    const addClouds = (count, height, radius, seed) => {
      const R = makeRng(seed || 31), g = new T.Group(), clouds = [];
      const uCCol = { value: new T.Color(0xfffdf8) }, uCShad = { value: new T.Color(0xcbd7f2) };
      const mat = new T.ShaderMaterial({
        uniforms: { uCCol, uCShad },
        vertexShader: `varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform vec3 uCCol, uCShad; varying vec3 vN;
          void main(){
            float up = smoothstep(-0.25, 0.65, vN.y);
            vec3 c = mix(uCShad, uCCol, up);
            float rim = pow(1.0 - clamp(abs(vN.z), 0.0, 1.0), 2.5) * up * 0.25;
            gl_FragColor = vec4(c + vec3(rim), 1.0);
          }`
      });
      // 平底积云单元球（底部压平）
      const puffGeo = new T.SphereGeometry(1, 12, 9);
      const pp = puffGeo.attributes.position;
      for (let i = 0; i < pp.count; i++) {
        const y = pp.getY(i);
        if (y < 0) pp.setY(i, y * 0.28);
      }
      puffGeo.computeVertexNormals();

      for (let i = 0; i < count; i++) {
        const cg = new T.Group(), a = (i / count) * PI * 2 + R() * 0.55, r = radius * (0.68 + R() * 0.48);
        cg.position.set(Math.cos(a) * r, height + (R() - 0.5) * 3.5, Math.sin(a) * r);
        cg.rotation.y = -a + PI / 2;
        const s = 1.05 + R() * 0.7;
        const layout = [
          [-2.0, 0.0, 0.0, 1.25], [-0.9, 0.35, 0.15, 1.65], [0.25, 0.72, -0.1, 1.9],
          [1.35, 0.28, 0.12, 1.45], [2.25, 0.0, 0.0, 1.05], [-0.2, 0.15, 0.75, 1.1]
        ];
        for (const [lx, ly, lz, lr] of layout) {
          const b = new T.Mesh(puffGeo, mat);
          b.position.set(lx * s, ly * s, lz * s);
          b.scale.set(lr * s, lr * s * 0.85, lr * s * 0.82);
          cg.add(b);
        }
        g.add(cg); clouds.push({ g: cg, a, r, sp: 0.009 + R() * 0.01 });
      }
      S.scene.add(g);
      S.anim.push((dt) => { for (const c of clouds) { c.a += dt * c.sp; c.g.position.x = Math.cos(c.a) * c.r; c.g.position.z = Math.sin(c.a) * c.r; c.g.rotation.y = -c.a + PI / 2; } });
      S.hooks.push((cur) => {
        if (S.name === 'dusk') { uCCol.value.set(0xffe0c4); uCShad.value.set(0x9b7bb8); }
        else if (S.name === 'night') { uCCol.value.set(0x364278); uCShad.value.set(0x181f47); }
        else { uCCol.value.set(0xfffdf9); uCShad.value.set(0xc9d9f2); }
      });
      return g;
    };

    // ===== 对象池 + 单次 InstancedMesh 落花爆发 =====
    const POOL_N = 128;
    const poolIM = new T.InstancedMesh(PETAL_GEO, basic(0xffffff, { side: T.DoubleSide }), POOL_N);
    poolIM.frustumCulled = false;
    const pool = [], zeroM = new T.Matrix4().makeScale(0, 0, 0), tmpCol = new T.Color();
    for (let i = 0; i < POOL_N; i++) {
      pool.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, ph: 0, s: 1, life: 0, max: 3 });
      poolIM.setMatrixAt(i, zeroM); poolIM.setColorAt(i, tmpCol.setHex(0xffffff));
    }
    poolIM.instanceMatrix.needsUpdate = true; if (poolIM.instanceColor) poolIM.instanceColor.needsUpdate = true;
    S.scene.add(poolIM);
    let poolPtr = 0, poolActive = 0;

    const spawnPetalBurst = (worldPos, paletteHex, count) => {
      const n = Math.min(count || 24, POOL_N);
      for (let i = 0; i < n; i++) {
        const idx = poolPtr; poolPtr = (poolPtr + 1) % POOL_N;
        const b = pool[idx]; if (!b.active) poolActive++;
        b.active = true;
        b.x = worldPos.x + (Math.random() - 0.5) * 2.2; b.y = worldPos.y + (Math.random() - 0.4) * 1.3; b.z = worldPos.z + (Math.random() - 0.5) * 2.2;
        b.vx = (Math.random() - 0.35) * 0.9; b.vy = -(0.5 + Math.random() * 0.65); b.vz = (Math.random() - 0.5) * 0.9;
        b.rx = Math.random() * 6; b.ry = Math.random() * 6; b.ph = Math.random() * 6.28;
        b.s = 0.75 + Math.random() * 0.65; b.life = 0; b.max = 2.8 + Math.random() * 1.3;
        poolIM.setColorAt(idx, tmpCol.setHex(paletteHex[i % paletteHex.length]));
      }
      if (poolIM.instanceColor) poolIM.instanceColor.needsUpdate = true;
    };

    S.anim.push((dt, t) => {
      if (!poolActive) return;
      for (let i = 0; i < POOL_N; i++) {
        const b = pool[i]; if (!b.active) continue;
        b.life += dt;
        b.x += (b.vx + Math.sin(t * 2.2 + b.ph) * 0.35) * dt; b.y += b.vy * dt; b.z += (b.vz + Math.cos(t * 1.8 + b.ph) * 0.25) * dt;
        const fade = b.y < 0.12 || b.life > b.max * 0.78 ? Math.max(0, 1 - (b.life - b.max * 0.78) / (b.max * 0.22)) : 1;
        if (b.life >= b.max || b.y < 0.04 || fade <= 0.02) { b.active = false; poolActive--; poolIM.setMatrixAt(i, zeroM); }
        else { dm.position.set(b.x, b.y, b.z); dm.rotation.set(b.rx + b.life * 2.6, b.ry + b.life * 1.9, Math.sin(t * 3 + b.ph) * 0.5); dm.scale.setScalar(b.s * fade); dm.updateMatrix(); poolIM.setMatrixAt(i, dm.matrix); }
      }
      poolIM.instanceMatrix.needsUpdate = true;
    });

    const tubeInto = (A, pts, r0, r1, seg, rad) => {
      const cv = new T.CatmullRomCurve3(pts), fr = cv.computeFrenetFrames(seg, false);
      for (let i = 0; i <= seg; i++) {
        const u = i / seg, p = cv.getPoint(u), rr = r0 + (r1 - r0) * u, n = fr.normals[i], b = fr.binormals[i];
        for (let j = 0; j < rad; j++) {
          const a = (j / rad) * PI * 2, c = Math.cos(a), s = Math.sin(a);
          const nx = n.x * c + b.x * s, ny = n.y * c + b.y * s, nz = n.z * c + b.z * s;
          A.P.push(p.x + nx * rr, p.y + ny * rr, p.z + nz * rr); A.N.push(nx, ny, nz);
        }
      }
      for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) {
        const a = A.vc + i * rad + j, b = A.vc + i * rad + ((j + 1) % rad), c = a + rad, d = b + rad;
        A.I.push(a, b, c, b, d, c);
      }
      A.vc += (seg + 1) * rad; return cv;
    };

    const barkMat = toon(0x4a3228, { map: woodTex, worldTex: 0.7 });

    // ===== 核心高精四级分叉树（柔和团簇花冠 + 三渲二蓝紫阴影） =====
    const mkFineTree = (par, x, y, z, Ht, seed, o) => {
      o = o || {};
      const R0 = makeRng(seed), A = { P: [], N: [], I: [], vc: 0 }, FL = [];
      const palHex = o.pal || [0x6f57c9, 0x8d74e6, 0xa892f5, 0xc3b4fc, 0x7c64d8];
      const pal = palHex.map((c) => new T.Color(c)), np = pal.length;
      const tk = o.trunk || 1.0, bs = o.blob || 1.06;
      const leanX = o.leanX !== undefined ? o.leanX : (R0() - 0.5) * Ht * 0.16;
      const leanZ = o.leanZ !== undefined ? o.leanZ : (R0() - 0.5) * Ht * 0.16;

      const tp = [
        V(0, -0.1, 0),
        V(leanX * 0.2 + (R0() - 0.5) * 0.14, Ht * 0.2, leanZ * 0.2 + (R0() - 0.5) * 0.14),
        V(leanX * 0.55 + (R0() - 0.5) * 0.2, Ht * 0.44, leanZ * 0.55 + (R0() - 0.5) * 0.2),
        V(leanX * 0.95, Ht * 0.72, leanZ * 0.95)
      ];
      const trunk = tubeInto(A, tp, Ht * 0.044 * tk, Ht * 0.018 * tk, 8, 6);
      for (let r = 0; r < 3; r++) {
        const ra = (r / 3) * PI * 2 + R0() * 0.6;
        tubeInto(A, [trunk.getPoint(0.1), V(Math.cos(ra) * Ht * 0.05, Ht * 0.02, Math.sin(ra) * Ht * 0.05), V(Math.cos(ra) * Ht * 0.09, -0.08, Math.sin(ra) * Ht * 0.09)], Ht * 0.022 * tk, Ht * 0.008 * tk, 3, 4);
      }
      const addCluster = (p, count, spread, outer) => {
        for (let i = 0; i < count; i++) {
          const droop = -R0() * spread * 0.3;
          const ci = outer ? Math.min(np - 1, Math.floor(1 + R0() * (np - 1))) : Math.floor(R0() * Math.max(2, np - 1));
          const sz = (0.36 + R0() * 0.26) * (Ht / 6.2) * bs;
          FL.push([p.x + (R0() - 0.5) * spread, p.y + (R0() - 0.35) * spread * 0.55 + droop, p.z + (R0() - 0.5) * spread, sz, ci]);
        }
      };

      const nl = o.limbs || 4, dn = o.dense || 2;
      for (let i = 0; i < nl; i++) {
        const p0 = trunk.getPoint(Math.min(0.95, 0.54 + (i / nl) * 0.34));
        const ang = (i / nl) * PI * 2 + (R0() - 0.5) * 0.5 + (o.angOff || 0);
        const dx = Math.cos(ang), dz = Math.sin(ang), out = Ht * (0.34 + R0() * 0.16), rise = Ht * (0.22 + R0() * 0.12);
        const lb = tubeInto(A, [p0, V(p0.x + dx * out * 0.36, p0.y + rise * 0.45, p0.z + dz * out * 0.36), V(p0.x + dx * out, p0.y + rise, p0.z + dz * out)], Ht * 0.018 * tk, Ht * 0.007 * tk, 5, 5);
        for (let j = 0; j < 2; j++) {
          const so = lb.getPoint(0.46 + j * 0.44);
          const sa = ang + (j ? 0.65 : -0.65) + (R0() - 0.5) * 0.4, sl = Ht * (0.18 + R0() * 0.1);
          const sb = tubeInto(A, [so, V(so.x + Math.cos(sa) * sl * 0.5, so.y + sl * 0.42, so.z + Math.sin(sa) * sl * 0.5), V(so.x + Math.cos(sa) * sl, so.y + sl * (0.45 + R0() * 0.3), so.z + Math.sin(sa) * sl)], Ht * 0.008 * tk, Ht * 0.003 * tk, 4, 4);
          for (let q = 0; q < dn; q++) {
            const to = sb.getPoint(0.5 + R0() * 0.48), ta = sa + (R0() - 0.5) * 2.0, tl = Ht * (0.1 + R0() * 0.07);
            const tb = tubeInto(A, [to, V(to.x + Math.cos(ta) * tl, to.y + tl * (0.2 + R0() * 0.3), to.z + Math.sin(ta) * tl)], Ht * 0.0035 * tk, Ht * 0.0014 * tk, 2, 3);
            addCluster(tb.getPoint(0.65), 2, Ht * 0.09, false);
            addCluster(tb.getPoint(1.0), 3, Ht * 0.11, true);
          }
          addCluster(sb.getPoint(1.0), 2, Ht * 0.095, true);
        }
        addCluster(lb.getPoint(1.0), 2, Ht * 0.1, true);
      }

      const g = new T.Group(); g.position.set(x, y, z); par.add(g);
      const bg = new T.BufferGeometry();
      bg.setAttribute('position', new T.Float32BufferAttribute(A.P, 3));
      bg.setAttribute('normal', new T.Float32BufferAttribute(A.N, 3));
      bg.setIndex(A.I);
      const bm = new T.Mesh(bg, o.bark || barkMat); bm.castShadow = true; bm.receiveShadow = true; g.add(bm);

      const im = new T.InstancedMesh(BLOSSOM_GEO, o.mat || toon(0xffffff, { rim: true }), FL.length);
      im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
      FL.forEach((f, i) => {
        dm.position.set(f[0], f[1], f[2]); dm.rotation.set(R0() * 6.28, R0() * 6.28, R0() * 6.28);
        dm.scale.set(f[3], f[3], f[3]); dm.updateMatrix();
        im.setMatrixAt(i, dm.matrix); im.setColorAt(i, pal[f[4]]);
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      g.add(im);

      if (o.obstacle !== false) addCircleObstacle(x, z, Ht * 0.08 + 0.25, 0.35);
      if (o.ao !== false) ao(par, x, z, Ht * 0.45, Ht * 0.45, y + 0.018);

      const tr = { g, im, H: Ht, x, z, ph: R0() * 6.28, shake: 0 };
      S.trees.push(tr);
      S.clickables.push({ mesh: im, onClick: (hitPt) => { spawnPetalBurst(hitPt || V(x, y + Ht * 0.72, z), palHex, 24); tr.shake = 1.0; if (global.SYD_AUDIO) global.SYD_AUDIO.chime(); } });
      return tr;
    };

    const addMidgroundTreeRing = (par, spots, palHex, seed) => {
      if (!spots || !spots.length) return;
      const R0 = makeRng(seed || 888), A = { P: [], N: [], I: [], vc: 0 }, localFL = [];
      const tp = [V(0, -0.1, 0), V(0.18, 1.5, -0.12), V(-0.14, 3.2, 0.16), V(0.08, 4.6, -0.05)];
      const trunk = tubeInto(A, tp, 0.28, 0.11, 6, 4);
      for (let i = 0; i < 4; i++) {
        const p0 = trunk.getPoint(0.55 + (i / 4) * 0.35), ang = (i / 4) * PI * 2 + 0.3;
        const dx = Math.cos(ang), dz = Math.sin(ang);
        const lb = tubeInto(A, [p0, V(p0.x + dx * 1.1, p0.y + 0.85, p0.z + dz * 1.1), V(p0.x + dx * 2.1, p0.y + 1.55, p0.z + dz * 2.1)], 0.11, 0.04, 4, 4);
        for (let j = 0; j < 2; j++) {
          const so = lb.getPoint(0.5 + j * 0.45), sa = ang + (j ? 0.65 : -0.65);
          const sb = tubeInto(A, [so, V(so.x + Math.cos(sa) * 1.05, so.y + 0.68, so.z + Math.sin(sa) * 1.05)], 0.045, 0.02, 2, 3);
          const tip = sb.getPoint(1.0);
          for (let k = 0; k < 3; k++) localFL.push([tip.x + (R0() - 0.5) * 1.15, tip.y + (R0() - 0.4) * 0.78, tip.z + (R0() - 0.5) * 1.15, 0.58 + R0() * 0.26]);
        }
      }
      const trunkGeo = new T.BufferGeometry();
      trunkGeo.setAttribute('position', new T.Float32BufferAttribute(A.P, 3));
      trunkGeo.setAttribute('normal', new T.Float32BufferAttribute(A.N, 3));
      trunkGeo.setIndex(A.I);

      const nTrees = spots.length;
      const trunkIM = new T.InstancedMesh(trunkGeo, barkMat, nTrees);
      const crownIM = new T.InstancedMesh(MID_BLOSSOM_GEO, toon(0xffffff), nTrees * localFL.length);
      const pal = palHex.map((c) => new T.Color(c));
      const mTree = new T.Matrix4(), mSub = new T.Matrix4(), qSub = new T.Quaternion(), eSub = new T.Euler(), sSub = new T.Vector3(), pSub = new T.Vector3();
      let ci = 0;
      for (let t = 0; t < nTrees; t++) {
        const [tx, ty, tz, th] = spots[t], sc = (th || 6.2) / 6.2;
        dm.position.set(tx, ty, tz); dm.rotation.set(0, R0() * PI * 2, 0); dm.scale.set(sc, sc, sc); dm.updateMatrix();
        mTree.copy(dm.matrix); trunkIM.setMatrixAt(t, mTree);
        for (let f = 0; f < localFL.length; f++) {
          const lf = localFL[f];
          pSub.set(lf[0], lf[1], lf[2]); eSub.set(R0() * 6.28, R0() * 6.28, R0() * 6.28); qSub.setFromEuler(eSub); sSub.setScalar(lf[3]);
          mSub.compose(pSub, qSub, sSub).premultiply(mTree);
          crownIM.setMatrixAt(ci, mSub); crownIM.setColorAt(ci, pal[(t + f) % pal.length]); ci++;
        }
      }
      trunkIM.instanceMatrix.needsUpdate = true; crownIM.instanceMatrix.needsUpdate = true;
      if (crownIM.instanceColor) crownIM.instanceColor.needsUpdate = true;
      trunkIM.frustumCulled = false; crownIM.frustumCulled = false;
      par.add(trunkIM); par.add(crownIM);
    };

    // ===== 锯齿枝杈精模松树（5 层错落枝杈，告别圆锥叠罗汉） =====
    const addMidgroundPineRing = (par, spots, opts) => {
      if (!spots || !spots.length) return;
      opts = opts || {};
      const R0 = makeRng(opts.seed || 777), n = spots.length;
      const trunkIM = new T.InstancedMesh(CY, barkMat, n);
      const c1IM = new T.InstancedMesh(PINE_TIER_GEO, toon(opts.c1 || 0x357a52), n * 3);
      const c2IM = new T.InstancedMesh(PINE_TIER_GEO, toon(opts.c2 || 0x459162), n * 2);
      const snowIM = opts.snow ? new T.InstancedMesh(PINE_TIER_GEO, toon(0xf0f6fc), n * 3) : null;
      let i1 = 0, i2 = 0, isw = 0;
      for (let i = 0; i < n; i++) {
        const [x, y, z, Ht] = spots[i], k = (Ht || 7.5) / 6, rotY = R0() * PI;
        dm.position.set(x, y + Ht * 0.12 - 0.08, z); dm.rotation.set(0, rotY, 0); dm.scale.set(0.15 * k, Ht * 0.28, 0.15 * k); dm.updateMatrix();
        trunkIM.setMatrixAt(i, dm.matrix);
        for (let L = 0; L < 5; L++) {
          const th = Ht * 0.30, rr = k * (1.58 - 0.26 * L), cy = y + Ht * 0.18 + L * Ht * 0.145 + th * 0.5 - 0.06;
          dm.position.set(x, cy, z); dm.rotation.set(0, rotY + L * 0.72, 0); dm.scale.set(rr, th, rr); dm.updateMatrix();
          if (L % 2 === 0) c1IM.setMatrixAt(i1++, dm.matrix); else c2IM.setMatrixAt(i2++, dm.matrix);
          if (snowIM && L >= 2) {
            dm.position.set(x, cy + th * 0.15, z); dm.scale.set(rr * 0.80, th * 0.70, rr * 0.80); dm.updateMatrix();
            snowIM.setMatrixAt(isw++, dm.matrix);
          }
        }
      }
      [trunkIM, c1IM, c2IM, snowIM].forEach((m) => { if (m) { m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; par.add(m); } });
    };

    const mkPine = (par, x, y, z, Ht, o) => {
      o = o || {};
      const g = new T.Group(); g.position.set(x, y - 0.06, z); par.add(g);
      const k = Ht / 6, c1 = toon(o.c1 || 0x3b8c58, { rim: true }), c2 = toon(o.c2 || 0x4ca368, { rim: true }), sw = toon(0xf0f6fc, { rim: true });
      cyl(g, barkMat, 0, Ht * 0.12, 0, 0.14 * k, Ht * 0.26, true);
      for (let i = 0; i < 5; i++) {
        const th = Ht * 0.31, rr = k * (1.58 - 0.26 * i), cy = Ht * 0.18 + i * Ht * 0.145 + th * 0.5;
        const m = add(g, PINE_TIER_GEO, i % 2 ? c2 : c1, 0, cy, 0, rr, th, rr, true);
        m.rotation.y = i * 0.72;
        if (o.snow && i >= 1) {
          const sm = add(g, PINE_TIER_GEO, sw, 0, cy + th * 0.14, 0, rr * 0.79, th * 0.70, rr * 0.79, false);
          sm.rotation.y = i * 0.72;
        }
      }
      if (o.obstacle !== false) addCircleObstacle(x, z, 0.55 * k, 0.35);
      if (o.ao !== false) ao(par, x, z, Ht * 0.46, Ht * 0.46, y + 0.02);
      const tr = { g, H: Ht, x, z, ph: (x * 1.3 + z) % 6.28, shake: 0 };
      S.trees.push(tr);
      S.clickables.push({ mesh: g, onClick: (hitPt) => { spawnPetalBurst(hitPt || V(x, y + Ht * 0.65, z), o.snow ? [0xffffff, 0xe2f0ff] : [0x4ca368, 0x86d466, 0xffe066], 18); tr.shake = 1.0; if (global.SYD_AUDIO) global.SYD_AUDIO.chime(); } });
      return g;
    };

    const addMidgroundPalmRing = (par, spots, seed) => {
      if (!spots || !spots.length) return;
      const R0 = makeRng(seed || 333), A = { P: [], N: [], I: [], vc: 0 }, top = V(0.85, 6.0, 0.15);
      tubeInto(A, [V(0, -0.1, 0), V(0.28, 2.1, 0.05), V(0.68, 4.3, 0.12), top], 0.25, 0.11, 7, 5);
      const trunkGeo = new T.BufferGeometry();
      trunkGeo.setAttribute('position', new T.Float32BufferAttribute(A.P, 3));
      trunkGeo.setAttribute('normal', new T.Float32BufferAttribute(A.N, 3));
      trunkGeo.setIndex(A.I);

      const LP = [], LN = [];
      const pushTri = (a, b, c) => {
        const ab = b.clone().sub(a), ac = c.clone().sub(a), n = ab.cross(ac).normalize();
        LP.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
        LN.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
      };
      for (let i = 0; i < 8; i++) {
        const fa = (i / 8) * PI * 2, cf = Math.cos(fa), sf = Math.sin(fa), px = -sf, pz = cf, fLen = 2.6 + (i % 2) * 0.4, droop = 0.25 + (i % 2) * 0.25;
        let prev = top.clone();
        for (let s = 1; s <= 4; s++) {
          const u = s / 4, d = u * fLen, dy = Math.sin(u * PI * 0.7) * 0.55 - u * u * (1.05 + droop);
          const cur = V(top.x + cf * d, top.y + dy, top.z + sf * d), w = Math.sin(u * PI) * 0.62 + 0.12;
          pushTri(prev, cur, V(cur.x + px * w, cur.y - 0.14, cur.z + pz * w));
          pushTri(prev, V(cur.x - px * w, cur.y - 0.14, cur.z - pz * w), cur);
          prev = cur;
        }
      }
      const leafGeo = new T.BufferGeometry();
      leafGeo.setAttribute('position', new T.Float32BufferAttribute(LP, 3));
      leafGeo.setAttribute('normal', new T.Float32BufferAttribute(LN, 3));

      const n = spots.length;
      const trunkIM = new T.InstancedMesh(trunkGeo, toon(0x875f3f, { map: woodTex, worldTex: 0.7 }), n);
      const leafIM = new T.InstancedMesh(leafGeo, toon(0x43ad56, { side: T.DoubleSide }), n);
      for (let i = 0; i < n; i++) {
        const [x, y, z, Ht] = spots[i], sc = (Ht || 6.0) / 6.0;
        dm.position.set(x, y, z); dm.rotation.set(0, R0() * PI * 2, 0); dm.scale.set(sc, sc, sc); dm.updateMatrix();
        trunkIM.setMatrixAt(i, dm.matrix); leafIM.setMatrixAt(i, dm.matrix);
      }
      trunkIM.instanceMatrix.needsUpdate = true; leafIM.instanceMatrix.needsUpdate = true;
      trunkIM.frustumCulled = false; leafIM.frustumCulled = false;
      par.add(trunkIM); par.add(leafIM);
    };

    const mkPalm = (par, x, y, z, Ht, seed) => {
      const R = makeRng(seed || 17), g = new T.Group(); g.position.set(x, y, z); par.add(g);
      const leanA = R() * PI * 2, lean = Ht * (0.16 + R() * 0.14);
      const pts = [V(0, -0.08, 0), V(Math.cos(leanA) * lean * 0.35, Ht * 0.35, Math.sin(leanA) * lean * 0.35), V(Math.cos(leanA) * lean * 0.82, Ht * 0.72, Math.sin(leanA) * lean * 0.82), V(Math.cos(leanA) * lean, Ht, Math.sin(leanA) * lean)];
      const A = { P: [], N: [], I: [], vc: 0 };
      tubeInto(A, pts, Ht * 0.044, Ht * 0.02, 10, 6);
      const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(A.P, 3)); tg.setAttribute('normal', new T.Float32BufferAttribute(A.N, 3)); tg.setIndex(A.I);
      const trunkM = new T.Mesh(tg, toon(0x875f3f, { map: woodTex, worldTex: 0.7 })); trunkM.castShadow = true; trunkM.receiveShadow = true; g.add(trunkM);

      const crown = new T.Group(); crown.position.copy(pts[3]); g.add(crown);
      const nutMat = toon(0x634128);
      for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2 + R(); ball(crown, nutMat, Math.cos(a) * 0.16, -0.14, Math.sin(a) * 0.16, 0.12, true); }
      const leafMats = [toon(0x3ba34f, { side: T.DoubleSide, rim: true }), toon(0x52bd60, { side: T.DoubleSide, rim: true }), toon(0x2d8741, { side: T.DoubleSide })];
      for (let i = 0; i < 9; i++) {
        const fa = (i / 9) * PI * 2 + (R() - 0.5) * 0.22, fLen = Ht * (0.43 + R() * 0.11);
        const fGroup = new T.Group(); fGroup.rotation.y = fa; fGroup.rotation.z = -0.14 - (i % 2) * 0.22;
        const lm = leafMats[i % leafMats.length];
        for (let s = 1; s <= 6; s++) {
          const u = s / 6, px = u * fLen, py = Math.sin(u * PI * 0.72) * fLen * 0.22 - u * u * fLen * 0.38, lw = Math.sin(u * PI) * fLen * 0.24 + 0.06;
          for (const side of [-1, 1]) {
            const blade = new T.Mesh(BX, lm);
            blade.position.set(px, py - 0.03, side * lw * 0.52);
            blade.scale.set(fLen / 6 * 0.88, 0.02, lw * 1.05);
            blade.rotation.set(side * 0.32, side * 0.22, -u * 0.62);
            blade.castShadow = true; fGroup.add(blade);
          }
        }
        crown.add(fGroup);
      }
      addCircleObstacle(x, z, 0.45, 0.35);
      ao(par, x, z, Ht * 0.48, Ht * 0.48, y + 0.02);
      const tr = { g, im: crown, H: Ht, x, z, ph: R() * 6.28, shake: 0 };
      S.trees.push(tr);
      S.clickables.push({ mesh: crown, onClick: (hitPt) => { spawnPetalBurst(hitPt || V(x, y + Ht, z), [0x52bd60, 0xffe066, 0xff8fab], 18); tr.shake = 1.0; if (global.SYD_AUDIO) global.SYD_AUDIO.chime(); } });
      return g;
    };

    const mkLampPost = (par, x, y, z, rotY, height, noLight) => {
      const H0 = height || 3.1, g = new T.Group();
      g.position.set(x, y || 0, z); if (rotY) g.rotation.y = rotY; par.add(g);
      cyl(g, S.ironM, 0, 0.16, 0, 0.12, 0.32, !noLight);
      cyl(g, S.ironM, 0, H0 * 0.5, 0, 0.042, H0, !noLight);
      bx(g, S.lampMat, 0, H0 + 0.12, 0, 0.2, 0.26, 0.2, false);
      cone(g, S.ironM, 0, H0 + 0.32, 0, 0.2, 0.16, false);
      ball(g, S.goldM, 0, H0 + 0.42, 0, 0.04, false);
      if (!noLight) {
        const L = new T.PointLight(0xffc773, 0, 11, 1.6); L.position.set(0, H0 + 0.1, 0); g.add(L); S.lamps.push(L);
        addCircleObstacle(x, z, 0.24, 0.28);
        ao(par, x, z, 0.65, 0.65, (y || 0) + 0.018);
      }
      addGlow(g, 0, H0 + 0.12, 0, noLight ? 1.0 : 1.35, 0xffcf7a, 0.62);
      return g;
    };

    // ===== Gerstner 涌浪 + 次表面散射 + 蜂窝蕾丝海沫海水 Shader =====
    const mkCoastOcean = (opts) => {
      const uTime = { value: 0 }, uCam = { value: S.cam.position };
      const uSunDir = { value: new T.Vector3(0.5, 0.75, 0.4) }, uSunCol = { value: new T.Color(1.0, 0.95, 0.82) };
      const uSkyA = { value: new T.Color(0x9bd6fa) }, uSkyB = { value: new T.Color(0x3a88d8) };
      const uShallow = { value: new T.Color(opts.shallow || 0x8ef5ec) }, uMid = { value: new T.Color(opts.mid || 0x1fb3d6) }, uDeep = { value: new T.Color(opts.deep || 0x0b5e9c) };
      const uNight = { value: 0 }, uShoreZ = { value: opts.shoreZ !== undefined ? opts.shoreZ : 2.8 };

      const mat = new T.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { uTime, uCam, uSunDir, uSunCol, uSkyA, uSkyB, uShallow, uMid, uDeep, uNight, uShoreZ },
        vertexShader: `
          uniform float uTime, uShoreZ;
          varying vec3 vW; varying vec3 vN; varying float vDist; varying float vCrest;
          void gerstner(vec2 pos, float t, float dist, out vec3 disp, out vec3 norm, out float crest){
            float shoal = smoothstep(-0.6, 4.5, dist);
            float steepBoost = 1.0 + (1.0 - smoothstep(1.5, 16.0, dist)) * 0.48;
            disp = vec3(0.0); vec3 tang = vec3(1.0, 0.0, 0.0); vec3 bino = vec3(0.0, 0.0, 1.0); crest = 0.0;
            vec2 d1 = normalize(vec2(0.14, -0.99)); float k1 = 0.42, a1 = 0.22 * shoal * steepBoost, p1 = dot(d1, pos) * k1 + t * 1.95;
            disp.xz += d1 * (0.45 * a1 * cos(p1)); disp.y += a1 * sin(p1);
            tang += vec3(-d1.x * d1.x * k1 * a1 * sin(p1), d1.x * k1 * a1 * cos(p1), -d1.x * d1.y * k1 * a1 * sin(p1));
            bino += vec3(-d1.x * d1.y * k1 * a1 * sin(p1), d1.y * k1 * a1 * cos(p1), -d1.y * d1.y * k1 * a1 * sin(p1));
            crest += sin(p1) * 0.55;
            vec2 d2 = normalize(vec2(-0.34, -0.94)); float k2 = 0.68, a2 = 0.13 * shoal * steepBoost, p2 = dot(d2, pos) * k2 + t * 2.45;
            disp.xz += d2 * (0.4 * a2 * cos(p2)); disp.y += a2 * sin(p2);
            tang += vec3(-d2.x * d2.x * k2 * a2 * sin(p2), d2.x * k2 * a2 * cos(p2), -d2.x * d2.y * k2 * a2 * sin(p2));
            bino += vec3(-d2.x * d2.y * k2 * a2 * sin(p2), d2.y * k2 * a2 * cos(p2), -d2.y * d2.y * k2 * a2 * sin(p2));
            crest += sin(p2) * 0.35;
            vec2 d3 = normalize(vec2(0.26, -0.96)); float k3 = 1.15, a3 = 0.065 * shoal, p3 = dot(d3, pos) * k3 + t * 3.1;
            disp.y += a3 * sin(p3); tang.y += d3.x * k3 * a3 * cos(p3); bino.y += d3.y * k3 * a3 * cos(p3); crest += sin(p3) * 0.25;
            norm = normalize(cross(bino, tang));
          }
          void main(){
            vec4 wp = modelMatrix * vec4(position, 1.0);
            float curve = sin(wp.x * 0.075) * 1.9 + cos(wp.x * 0.032) * 1.4;
            float swashRunup = sin(uTime * 1.65 + sin(wp.x * 0.18) * 1.2) * 0.42;
            float dist = wp.z - (uShoreZ + curve - swashRunup);
            vec3 disp, norm; float crest;
            gerstner(wp.xz, uTime, dist, disp, norm, crest);
            wp.xyz += disp;
            vW = wp.xyz; vN = norm; vDist = dist; vCrest = crest;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }`,
        fragmentShader: `
          uniform float uTime, uNight;
          uniform vec3 uCam, uSunDir, uSunCol, uSkyA, uSkyB, uShallow, uMid, uDeep;
          varying vec3 vW; varying vec3 vN; varying float vDist; varying float vCrest;
          float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float vnoise(vec2 p){
            vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
          }
          float cellFoam(vec2 p, float t){
            float n1 = vnoise(p * 1.8 + vec2(t * 0.35, -t * 0.55));
            float n2 = vnoise(p * 4.2 - vec2(t * 0.45, t * 0.65));
            return smoothstep(0.62, 0.94, (1.0 - abs(n1 * 2.0 - 1.0)) * 0.72 + n2 * 0.38);
          }
          float caust(vec2 p, float t){
            vec2 q = p; float v = 0.0;
            for(int i=0;i<2;i++){
              q += vec2(sin(q.y * 1.2 + t * 0.85 + float(i)*1.9), cos(q.x * 1.1 - t * 0.75 + float(i)*2.3)) * 0.78;
              v += 1.0 - abs(sin(q.x * 1.5)*0.5 + cos(q.y * 1.5)*0.5);
            }
            return pow(clamp(v * 0.5, 0.0, 1.0), 3.6);
          }
          void main(){
            if (vDist < -0.15) discard;
            vec2 p = vW.xz;
            vec2 r1 = vec2(sin(p.x * 1.6 + uTime * 1.5) + cos(p.y * 1.4 - uTime * 1.2) * 0.6, cos(p.y * 1.9 - uTime * 1.7) + sin(p.x * 1.1 + uTime * 1.3) * 0.5) * 0.14;
            vec2 r2 = vec2(sin(p.x * 4.3 - uTime * 2.4 + p.y * 1.5), cos(p.y * 4.8 + uTime * 2.1 - p.x * 1.3)) * 0.075;
            vec3 N = normalize(vN + vec3(-(r1.x + r2.x), 0.0, -(r1.y + r2.y)));
            vec3 V = normalize(uCam - vW), L = normalize(uSunDir);
            float fres = 0.04 + 0.92 * pow(1.0 - max(dot(N, V), 0.0), 3.6);
            vec3 Rf = reflect(-V, N);
            vec3 sky = mix(uSkyA, uSkyB, clamp(Rf.y * 1.45, 0.0, 1.0));
            float sparkleNoise = vnoise(p * 3.8 + vec2(uTime * 1.4, -uTime * 1.8));
            float specCore = pow(max(dot(Rf, L), 0.0), 160.0) * 2.3;
            float specGlint = pow(max(dot(Rf, L), 0.0), 34.0) * smoothstep(0.45, 0.88, sparkleNoise) * 0.95;
            vec3 base = mix(uShallow, uMid, smoothstep(0.0, 5.8, vDist));
            base = mix(base, uDeep, smoothstep(5.0, 34.0, vDist));
            float cs = caust(p * 0.6, uTime * 0.95);
            base += vec3(0.32, 0.48, 0.42) * cs * (1.0 - smoothstep(0.2, 7.8, vDist)) * smoothstep(-0.05, 0.55, vDist) * (1.0 - uNight * 0.78);
            float sss = clamp(vCrest, 0.0, 1.0) * (0.45 + 0.55 * max(dot(V, -L), 0.0));
            base += vec3(0.08, 0.46, 0.44) * sss * (1.0 - uNight * 0.82);
            float cell = cellFoam(p, uTime);
            float nearShore = (1.0 - smoothstep(0.0, 6.2, vDist)) * smoothstep(-0.1, 0.3, vDist);
            float surfLine = smoothstep(0.56, 0.93, sin(vDist * 1.55 + uTime * 2.3 + sin(p.x * 0.3) * 1.5)) * nearShore * (0.65 + 0.35 * cell);
            float surfLine2 = smoothstep(0.72, 0.96, sin(vDist * 2.85 + uTime * 3.0 + cos(p.x * 0.48) * 1.2)) * nearShore * (0.45 + 0.55 * cell);
            float swashLace = (1.0 - smoothstep(-0.08, 1.35, vDist)) * smoothstep(-0.15, 0.12, vDist) * (0.58 + 0.42 * cell);
            float whitecap = smoothstep(0.68, 0.98, vCrest) * smoothstep(0.55, 0.88, cell) * smoothstep(2.0, 12.0, vDist) * 0.65;
            float totalFoam = clamp(surfLine + surfLine2 + swashLace + whitecap, 0.0, 0.96);
            base = mix(base, base * vec3(0.28, 0.36, 0.62), uNight);
            vec3 col = mix(base, sky, fres * 0.76) + (specCore + specGlint) * uSunCol;
            col = mix(col, vec3(0.98, 0.99, 1.0) * (1.0 - uNight * 0.4), totalFoam);
            float alpha = mix(0.38, 0.97, smoothstep(-0.05, 3.6, vDist)) * smoothstep(-0.15, 0.14, vDist);
            gl_FragColor = vec4(col, clamp(alpha + totalFoam * 0.52 + fres * 0.22, 0.0, 0.98));
          }`
      });

      const geo = new T.PlaneGeometry(250, 150, 88, 56); geo.rotateX(-PI / 2);
      const mesh = new T.Mesh(geo, mat); mesh.position.set(0, opts.y !== undefined ? opts.y : 0.02, 70); mesh.renderOrder = 2;
      S.scene.add(mesh);

      const SK = { day: [0xb4e3fa, 0x3b89d9], dusk: [0xffc79e, 0x7664b8], night: [0x223366, 0x0d1536] };
      const tmpC = new T.Color();
      S.anim.push((dt, t) => { uTime.value = t; });
      S.hooks.push((cur, k) => {
        uSunDir.value.copy(cur.sp).normalize(); uSunCol.value.copy(cur.sc);
        const sk = SK[S.name] || SK.day;
        uSkyA.value.lerp(tmpC.set(sk[0]), k); uSkyB.value.lerp(tmpC.set(sk[1]), k);
        uNight.value = Math.max(0, Math.min(1, (1 - cur.pet) * 1.7));
      });
      return mesh;
    };

    // ===== 岸景近似倒影清澈溪流 Shader =====
    const mkRiverWater = (opts) => {
      const uTime = { value: 0 }, uCam = { value: S.cam.position }, uSunDir = { value: new T.Vector3(0.5, 0.75, 0.4) }, uNight = { value: 0 };
      const uBankTint = { value: new T.Color(opts.bankTint || 0x9ad8b8) };
      const width = opts.width || 4.8, length = opts.length || 200;
      const geo = new T.PlaneGeometry(length, width, 84, 8); geo.rotateX(-PI / 2);
      const pos = geo.attributes.position, streamZ = opts.streamZ || ((x) => Math.sin(x * 0.14) * 1.5 - 0.6);
      for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) + streamZ(pos.getX(i)));
      geo.computeVertexNormals();

      const mat = new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uTime, uCam, uSunDir, uNight, uBankTint },
        vertexShader: `uniform float uTime; varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); wp.y += sin(wp.x * 1.1 - uTime * 2.4 + wp.z * 0.9) * 0.022; vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
        fragmentShader: `
          uniform float uTime, uNight; uniform vec3 uCam, uSunDir, uBankTint; varying vec3 vW; varying vec2 vUv;
          void main(){
            vec2 p = vW.xz; float edge = abs(vUv.y * 2.0 - 1.0);
            vec2 g1 = vec2(sin(p.x * 2.1 - uTime * 2.8) + cos(p.y * 2.8 + uTime * 1.4) * 0.5, cos(p.y * 3.2 - uTime * 2.1)) * 0.16;
            vec3 N = normalize(vec3(-g1.x, 1.0, -g1.y)); vec3 V = normalize(uCam - vW);
            float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.65 + 0.08;
            vec3 Rf = reflect(-V, N);
            float spec = pow(max(dot(Rf, normalize(uSunDir)), 0.0), 90.0) * 1.5;
            float flow = sin(p.x * 2.6 - uTime * 3.1 + sin(p.y * 2.4) * 1.2) * cos(p.y * 3.5 + uTime * 1.6);
            vec3 base = mix(vec3(0.30, 0.74, 0.88), vec3(0.56, 0.88, 0.96), smoothstep(-0.3, 0.8, flow));
            float bankMask = smoothstep(0.28, 0.92, edge) * (0.55 + 0.45 * sin(p.x * 0.6 + g1.x * 4.0));
            base = mix(base, uBankTint, bankMask * 0.48 * (1.0 - uNight * 0.55));
            base += vec3(0.24, 0.28, 0.28) * smoothstep(0.65, 0.97, flow) * (1.0 - uNight * 0.65);
            base = mix(base, base * vec3(0.32, 0.38, 0.64), uNight);
            float edgeFoam = smoothstep(0.76, 0.96, edge) * (0.5 + 0.5 * sin(p.x * 3.0 - uTime * 2.6));
            vec3 col = mix(base, vec3(0.96, 0.98, 1.0), fres * 0.42 + edgeFoam * 0.55) + vec3(1.0, 0.96, 0.85) * spec * (1.0 - uNight * 0.5);
            float alpha = mix(0.68, 0.84, 1.0 - edge) * smoothstep(1.0, 0.86, edge);
            gl_FragColor = vec4(col, alpha);
          }`
      });
      const mesh = new T.Mesh(geo, mat); mesh.position.y = opts.y !== undefined ? opts.y : -0.1; mesh.renderOrder = 2; S.scene.add(mesh);
      S.anim.push((dt, t) => { uTime.value = t; });
      S.hooks.push((cur) => { uSunDir.value.copy(cur.sp).normalize(); uNight.value = Math.max(0, Math.min(1, (1 - cur.pet) * 1.7)); });
      return mesh;
    };

    const mkParticles = (o) => {
      const im = new T.InstancedMesh(o.geo || PETAL_GEO, o.mat, o.n);
      const R = makeRng(o.seed || 99), ps = [], pal = o.pal ? o.pal.map((c) => new T.Color(c)) : null;
      for (let i = 0; i < o.n; i++) {
        const p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ph: R() * 6.28, sp: 1 + R() * 2.2, a: R() * 6, s: 1, rx: 0, ry: 0, rz: 0, R };
        o.spawn(p, i, true); ps.push(p);
        if (pal) im.setColorAt(i, pal[i % pal.length]);
      }
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false; (o.parent || S.scene).add(im);
      if (o.dim !== false) S.pm.push(o.mat);
      S.anim.push((dt, t) => {
        for (let i = 0; i < o.n; i++) {
          const p = ps[i]; o.step(p, dt, t, i);
          dm.position.set(p.x, p.y, p.z); dm.rotation.set(p.rx, p.ry, p.rz); dm.scale.set(p.s, p.s, p.s); dm.updateMatrix();
          im.setMatrixAt(i, dm.matrix);
        }
        im.instanceMatrix.needsUpdate = true;
      });
      return im;
    };

    // ===== 全 16 物种 3D 宠物（自动同步 species/配色/6饰品 + 动漫描边 + 情绪睡眠 + 脚印 + 绕障） =====
    const createSheep3D = (cfg) => {
      const root = new T.Group(), bodyG = new T.Group();
      root.add(bodyG);

      const petCfg = (global.items && global.items.pet) || {};
      const spRaw = petCfg.species || 'sheep';
      const sp = ({ dog: 'shiba', duck: 'chick' })[spRaw] || spRaw;
      const DEF_COL = { cat: 0xf4a65e, shiba: 0xe3a15f, bunny: 0xf6f1ec, bear: 0xb88a64, panda: 0xf7f7f7, fox: 0xf2863a, penguin: 0x46567a, chick: 0xffd84d, hamster: 0xeab676, frog: 0x79cb6a, dino: 0x7cc8a5, sheep: 0xfdf9f0, pig: 0xf9aebb, owl: 0xb58b66, axolotl: 0xffb6ca, slime: 0x7fd6ff };
      const baseHex = DEF_COL[sp] || 0xfdf9f0;
      const mainC = petCfg.color ? new T.Color(petCfg.color) : new T.Color(baseHex);
      const hiC = mainC.clone().lerp(new T.Color(0xffffff), 0.48);
      const warmC = mainC.clone().lerp(new T.Color(0xd8c3a5), 0.3);
      const darkC = mainC.clone().multiplyScalar(0.55);

      const isSlime = sp === 'slime';
      const mainM = isSlime ? metal(mainC, { transparent: true, opacity: 0.84, shininess: 140, specular: 0xffffff }) : toon(mainC, { rim: true });
      const hiM = toon(hiC, { rim: true });
      const warmM = toon(warmC, { rim: true });
      const creamM = toon(0xfff5e4, { rim: true });
      const darkM = toon(sp === 'panda' ? 0x262630 : (sp === 'sheep' ? 0x6d5044 : darkC), { rim: true });
      const hoofM = toon(sp === 'sheep' ? 0x3f2d26 : (sp === 'penguin' || sp === 'chick' || sp === 'owl' ? 0xff9f43 : darkC));
      const earInM = toon(0xf4b0bc), noseM = toon(sp === 'sheep' || sp === 'bunny' || sp === 'cat' || sp === 'hamster' ? 0xeb9e96 : 0x2b1d18);
      const beakM = toon(0xffa43a, { rim: true });
      const blushM = new T.MeshBasicMaterial({ map: blushTex, transparent: true, depthWrite: false });
      const hatM = toon(0xffffff, { map: hatTex, rim: true }), hatGold = toon(0xffcf54);

      const legs = [];
      const isBird = sp === 'penguin' || sp === 'chick' || sp === 'owl';
      if (!isSlime) {
        const legPos = isBird ? [[-0.17, 0.28, 0.04], [0.17, 0.28, 0.04]] : [[-0.19, 0.33, 0.19], [0.19, 0.33, 0.19], [-0.19, 0.33, -0.21], [0.19, 0.33, -0.21]];
        const legMat = (sp === 'sheep' || sp === 'panda') ? darkM : mainM;
        for (const [lx, ly, lz] of legPos) {
          const pivot = new T.Group(); pivot.position.set(lx, ly, lz); bodyG.add(pivot);
          if (!isBird) cyl(pivot, legMat, 0, -0.13, 0, 0.064, 0.22, true);
          const hoof = ball(pivot, hoofM, 0, isBird ? -0.20 : -0.26, isBird ? 0.06 : 0, 0.068, true);
          hoof.scale.set(isBird ? 0.11 : 0.072, 0.052, isBird ? 0.15 : 0.08);
          legs.push(pivot);
        }
      }

      // 身体与描边
      const core = ball(bodyG, mainM, 0, isSlime ? 0.42 : (isBird ? 0.52 : 0.56), -0.02, 1, true);
      core.scale.set(isSlime ? 0.46 : (isBird ? 0.38 : 0.39), isSlime ? 0.38 : (isBird ? 0.42 : 0.34), isSlime ? 0.46 : (isBird ? 0.36 : 0.45));
      addOutline(core, 0.045);

      if (sp === 'sheep') {
        const wMats = [mainM, hiM, warmM];
        const curls = [
          [0, 0.49, 0.33, 0.22, 1], [-0.18, 0.51, 0.27, 0.21, 0], [0.18, 0.51, 0.27, 0.21, 0],
          [-0.31, 0.56, 0.13, 0.24, 0], [0.31, 0.56, 0.13, 0.24, 0], [-0.33, 0.55, -0.1, 0.25, 2], [0.33, 0.55, -0.1, 0.25, 2],
          [-0.24, 0.53, -0.29, 0.23, 0], [0.24, 0.53, -0.29, 0.23, 0], [0, 0.76, 0.11, 0.26, 1], [0, 0.78, -0.13, 0.27, 1],
          [-0.19, 0.73, 0.02, 0.22, 0], [0.19, 0.73, 0.02, 0.22, 0], [0, 0.6, -0.36, 0.26, 1]
        ];
        for (const [px, py, pz, pr, mi] of curls) { const cm = ball(bodyG, wMats[mi], px, py, pz, 1, true); cm.scale.set(pr, pr * 0.94, pr); }
      } else if (!isSlime) {
        // 肚皮浅色斑块
        const belly = ball(bodyG, creamM, 0, isBird ? 0.49 : 0.48, isBird ? 0.18 : 0.12, 1, false);
        belly.scale.set(0.26, isBird ? 0.32 : 0.22, 0.28);
        if (isBird) {
          for (const sx of [-1, 1]) {
            const wg = ball(bodyG, mainM, sx * 0.36, 0.52, -0.02, 1, true);
            wg.scale.set(0.09, 0.24, 0.18); wg.rotation.z = sx * 0.24;
          }
        }
      }

      // 尾巴（按物种区分）
      const tailPivot = new T.Group(); tailPivot.position.set(0, 0.54, -0.46); bodyG.add(tailPivot);
      if (sp === 'cat' || sp === 'fox' || sp === 'dino') {
        const tCurve = new T.CatmullRomCurve3([V(0, 0, 0), V(0, 0.14, -0.22), V(0, 0.38, -0.26), V(0, 0.46, -0.16)]);
        const tMesh = new T.Mesh(new T.TubeGeometry(tCurve, 10, sp === 'fox' ? 0.105 : 0.055, 7, false), mainM);
        tMesh.castShadow = true; tailPivot.add(tMesh);
        if (sp === 'fox') ball(tailPivot, creamM, 0, 0.44, -0.18, 0.105, true);
      } else if (sp === 'shiba') {
        const tRing = new T.Mesh(new T.TorusGeometry(0.11, 0.05, 8, 14, PI * 1.4), mainM);
        tRing.position.set(0, 0.12, -0.06); tRing.rotation.y = PI / 2; tailPivot.add(tRing);
      } else if (sp === 'pig') {
        const tRing = new T.Mesh(new T.TorusGeometry(0.065, 0.022, 7, 12), toon(0xf58ba0));
        tRing.position.set(0, 0.04, -0.04); tailPivot.add(tRing);
      } else if (!isSlime && !isBird) {
        ball(tailPivot, sp === 'bunny' || sp === 'sheep' ? hiM : mainM, 0, 0.02, -0.06, 0.13, true);
      }

      // 头部组
      const headG = new T.Group();
      headG.position.set(0, isSlime ? 0.45 : (isBird ? 0.88 : 0.74), isSlime ? 0.05 : (isBird ? 0.08 : 0.36));
      headG.scale.setScalar(1.04);
      bodyG.add(headG);

      if (!isSlime) {
        const headMat = sp === 'sheep' ? darkM : mainM;
        const headPts = [];
        for (let i = 0; i <= 12; i++) {
          const t = i / 12, ang = t * PI;
          headPts.push(new T.Vector2(Math.max(0.002, Math.sin(ang) * (0.285 + 0.03 * Math.sin(t * PI * 2))), -Math.cos(ang) * 0.268));
        }
        const headMesh = new T.Mesh(new T.LatheGeometry(headPts, 18), headMat);
        headMesh.scale.set(1.06, 1.0, 0.94); headMesh.castShadow = true; headMesh.receiveShadow = true; headG.add(headMesh);
        addOutline(headMesh, 0.042);

        if (sp === 'sheep') {
          const wMats = [mainM, hiM, warmM];
          for (const [bx0, by0, bz0, br, mi] of [[0, 0.24, 0.02, 0.175, 1], [-0.14, 0.21, 0.02, 0.135, 0], [0.14, 0.21, 0.02, 0.135, 0], [0, 0.2, -0.14, 0.15, 0]]) ball(headG, wMats[mi], bx0, by0, bz0, br, true);
        } else if (sp === 'shiba' || sp === 'fox' || sp === 'bear' || sp === 'hamster') {
          const muzzle = ball(headG, creamM, 0, -0.06, 0.18, 1, false);
          muzzle.scale.set(0.22, 0.14, 0.15);
        } else if (sp === 'panda') {
          for (const sx of [-1, 1]) {
            const pEye = ball(headG, darkM, sx * 0.12, 0.03, 0.22, 1, false);
            pEye.scale.set(0.095, 0.115, 0.055); pEye.rotation.z = -sx * 0.25;
          }
        } else if (sp === 'dino') {
          const spM = toon(0xf3a64b, { rim: true });
          for (let k = 0; k < 3; k++) cone(headG, spM, 0, 0.28 - k * 0.06, -0.04 - k * 0.11, 0.055, 0.14, true).rotation.x = -0.3 - k * 0.35;
        } else if (sp === 'axolotl') {
          const gM = toon(0xff7fa0, { rim: true });
          for (const sx of [-1, 1]) for (let k = -1; k <= 1; k++) cyl(headG, gM, sx * 0.34, 0.02 + k * 0.08, -0.02, 0.024, 0.18, true).rotation.z = sx * (PI / 2 - k * 0.28);
        }
      }

      // 耳朵（按物种精准造型）
      const mkEar = (sx) => {
        const ep = new T.Group();
        headG.add(ep);
        if (sp === 'sheep') {
          ep.position.set(sx * 0.265, 0.04, -0.01); ep.rotation.z = -sx * 0.58;
          ball(ep, darkM, sx * 0.09, -0.03, 0, 1, true).scale.set(0.155, 0.078, 0.066);
          ball(ep, earInM, sx * 0.09, -0.04, 0.037, 1, false).scale.set(0.115, 0.05, 0.036);
        } else if (sp === 'cat' || sp === 'shiba' || sp === 'fox' || sp === 'owl') {
          ep.position.set(sx * 0.18, 0.22, -0.02); ep.rotation.z = -sx * 0.24;
          cone(ep, mainM, 0, 0.11, 0, 0.105, 0.24, true);
          cone(ep, earInM, 0, 0.09, 0.03, 0.06, 0.15, false);
        } else if (sp === 'bunny') {
          ep.position.set(sx * 0.12, 0.25, -0.02); ep.rotation.z = sx > 0 ? -0.45 : 0.16;
          ball(ep, mainM, 0, 0.22, 0, 1, true).scale.set(0.082, 0.26, 0.055);
          ball(ep, earInM, 0, 0.22, 0.03, 1, false).scale.set(0.045, 0.19, 0.028);
        } else if (sp === 'bear' || sp === 'panda' || sp === 'hamster' || sp === 'pig') {
          ep.position.set(sx * 0.21, 0.22, -0.02);
          ball(ep, sp === 'panda' ? darkM : mainM, 0, 0, 0, 0.105, true);
          ball(ep, earInM, 0, 0, 0.05, 0.055, false);
        } else if (sp === 'frog') {
          ep.position.set(sx * 0.16, 0.24, 0.06);
          ball(ep, mainM, 0, 0, 0, 0.105, true);
        }
        return ep;
      };
      const earL = mkEar(-1), earR = mkEar(1);

      const eyeMat = new T.MeshBasicMaterial({ map: eyeTex, transparent: true }), eyePlane = new T.PlaneGeometry(0.15, 0.17), eyes = [];
      const eyeZ = isSlime ? 0.39 : 0.264, eyeY = sp === 'frog' ? 0.23 : 0.032, eyeX = sp === 'frog' ? 0.16 : 0.115;
      for (const sx of [-1, 1]) {
        const em = new T.Mesh(eyePlane, eyeMat); em.position.set(sx * eyeX, eyeY, eyeZ); em.rotation.y = sx * 0.22; headG.add(em); eyes.push(em);
        const bl = new T.Mesh(new T.PlaneGeometry(0.13, 0.085), blushM); bl.position.set(sx * 0.185, -0.052, eyeZ - 0.025); bl.rotation.y = sx * 0.42; headG.add(bl);
      }

      if (isBird) {
        cone(headG, beakM, 0, -0.02, 0.30, 0.068, 0.14, true).rotation.x = PI / 2;
      } else if (sp === 'pig') {
        const snout = ball(headG, toon(0xf58ba0), 0, -0.04, 0.27, 1, true); snout.scale.set(0.11, 0.08, 0.07);
        ball(headG, darkM, -0.036, -0.04, 0.33, 0.018, false); ball(headG, darkM, 0.036, -0.04, 0.33, 0.018, false);
      } else {
        ball(headG, noseM, 0, -0.04, eyeZ + 0.014, 1, false).scale.set(0.042, 0.03, 0.028);
        const smileCurve = new T.CatmullRomCurve3([V(-0.056, -0.086, eyeZ + 0.004), V(-0.026, -0.106, eyeZ + 0.012), V(0, -0.082, eyeZ + 0.016), V(0.026, -0.106, eyeZ + 0.012), V(0.056, -0.086, eyeZ + 0.004)]);
        headG.add(new T.Mesh(new T.TubeGeometry(smileCurve, 12, 0.0085, 5, false), toon(sp === 'sheep' ? 0xf6dfd2 : 0x3b241d)));
      }

      // 6 种 3D 饰品
      const acc = petCfg.acc || 'hat';
      const hatY = isSlime ? 0.34 : 0.36;
      const hatG = new T.Group(); hatG.position.set(0, hatY, -0.01); hatG.rotation.z = -0.09; hatG.visible = (acc === 'hat' || !petCfg.acc); headG.add(hatG);
      cone(hatG, hatM, 0, 0.15, 0, 0.148, 0.34, true);
      const hatBrim = new T.Mesh(new T.TorusGeometry(0.148, 0.034, 8, 18), hiM); hatBrim.rotation.x = PI / 2; hatBrim.position.y = 0.01; hatG.add(hatBrim);
      ball(hatG, hatGold, 0, 0.335, 0, 0.058, true);

      const bowG = new T.Group(); bowG.position.set(0.19, 0.28, 0.06); bowG.rotation.z = -0.35; bowG.visible = acc === 'bow'; headG.add(bowG);
      const bowM = toon(0xff5c7a, { rim: true });
      cone(bowG, bowM, -0.09, 0, 0, 0.07, 0.14, true).rotation.z = -PI / 2;
      cone(bowG, bowM, 0.09, 0, 0, 0.07, 0.14, true).rotation.z = PI / 2;
      ball(bowG, toon(0xd93c5a), 0, 0, 0, 0.045, true);

      const crownG = new T.Group(); crownG.position.set(0, hatY + 0.01, 0.0); crownG.visible = acc === 'crown'; headG.add(crownG);
      cyl(crownG, S.goldM, 0, 0.05, 0, 0.125, 0.09, true);
      for (let k = 0; k < 5; k++) { const a = (k / 5) * PI * 2; cone(crownG, S.goldM, Math.cos(a) * 0.11, 0.13, Math.sin(a) * 0.11, 0.04, 0.1, true); ball(crownG, k === 0 ? toon(0xff5c7a) : toon(0x5bb8ff), Math.cos(a) * 0.11, 0.18, Math.sin(a) * 0.11, 0.022, false); }

      const flG = new T.Group(); flG.position.set(0.2, 0.27, 0.08); flG.rotation.z = -0.32; flG.visible = acc === 'flower'; headG.add(flG);
      const flPM = toon(0xff9fc0, { rim: true });
      for (let k = 0; k < 5; k++) { const a = (k / 5) * PI * 2; ball(flG, flPM, Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07, 0.048, true); }
      ball(flG, hatGold, 0, 0.02, 0, 0.042, true);

      const shadesG = new T.Group(); shadesG.position.set(0, eyeY + 0.003, eyeZ + 0.018); shadesG.visible = (acc === 'glass' || cfg.sceneKey === 'beach'); headG.add(shadesG);
      const lensM = cfg.sceneKey === 'beach' ? metal(0x1b2033, { specular: 0xa4f4ff, shininess: 160, reflectivity: 0.8 }) : metal(0xd8f0ff, { transparent: true, opacity: 0.36, shininess: 140 });
      for (const sx of [-1, 1]) {
        const fr = new T.Mesh(new T.TorusGeometry(0.072, 0.012, 7, 16), S.goldM); fr.position.set(sx * eyeX, 0, 0); fr.rotation.y = sx * 0.18; shadesG.add(fr);
        const ln = new T.Mesh(new T.CircleGeometry(0.068, 14), lensM); ln.position.set(sx * eyeX, 0, 0.005); ln.rotation.y = sx * 0.18; shadesG.add(ln);
      }
      bx(shadesG, S.goldM, 0, 0.01, 0.01, 0.075, 0.016, 0.016, false);

      const scarfG = new T.Group(); scarfG.position.set(0, 0.55, 0.20); scarfG.visible = !isSlime && (acc === 'scarf' || cfg.sceneKey === 'snow'); bodyG.add(scarfG);
      const scarfM = toon(0xe64848, { rim: true }), scRing = new T.Mesh(new T.TorusGeometry(0.24, 0.065, 10, 18), scarfM);
      scRing.rotation.x = PI / 2 + 0.32; scarfG.add(scRing);
      bx(scarfG, scarfM, 0.16, -0.15, 0.19, 0.1, 0.28, 0.045, true); bx(scarfG, hiM, 0.16, -0.29, 0.19, 0.105, 0.04, 0.048, false);

      const zzzSprites = [];
      for (let i = 0; i < 2; i++) {
        const spZ = new T.Sprite(new T.SpriteMaterial({ map: zzzTex, transparent: true, opacity: 0, depthWrite: false }));
        spZ.scale.setScalar(0.28 - i * 0.06); bodyG.add(spZ); zzzSprites.push({ sp: spZ, ph: i * 1.4 });
      }

      // ===== 雪地 / 沙滩动态脚印对象池 =====
      const fpMode = cfg.footprints || (cfg.sceneKey === 'snow' ? 'snow' : cfg.sceneKey === 'beach' ? 'sand' : null);
      const FP_N = 36;
      let fpIM = null, fpList = [], fpPtr = 0, fpDist = 0, fpSide = 1;
      if (fpMode) {
        fpIM = new T.InstancedMesh(FOOT_GEO, basic(fpMode === 'snow' ? 0xb5cae6 : 0xb58f5c, { transparent: true, opacity: 0.52, depthWrite: false }), FP_N);
        fpIM.frustumCulled = false;
        for (let i = 0; i < FP_N; i++) { fpList.push({ life: 0, max: 7.5, x: 0, y: 0, z: 0, ry: 0 }); fpIM.setMatrixAt(i, zeroM); }
        fpIM.instanceMatrix.needsUpdate = true; S.scene.add(fpIM);
      }

      const shadow = ao(root, 0, 0, 1.16, 1.16, 0.025);
      const ringM = basic(0xfff1a8, { transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false });
      const ring = new T.Mesh(new T.RingGeometry(0.26, 0.4, 24), ringM); ring.rotation.x = -PI / 2; S.scene.add(ring);

      const fxList = [];
      const spawnFx = (type) => {
        const count = type === 'bubble' ? 10 : 7;
        for (let i = 0; i < count; i++) {
          const isBub = type === 'bubble';
          const mat = isBub ? metal(0xc8f0ff, { transparent: true, opacity: 0.72, specular: 0xffffff, shininess: 140 }) : basic(i % 2 ? 0xff7da8 : 0xffb3c6, { transparent: true, opacity: 0.95, side: T.DoubleSide });
          const m = new T.Mesh(isBub ? SP : PETAL_GEO, mat);
          m.scale.setScalar(isBub ? 0.08 + Math.random() * 0.08 : 0.8 + Math.random() * 0.45);
          m.position.set(root.position.x + (Math.random() - 0.5) * 0.85, root.position.y + 0.85 + Math.random() * 0.35, root.position.z + (Math.random() - 0.5) * 0.85);
          S.scene.add(m);
          fxList.push({ m, vx: (Math.random() - 0.5) * 0.55, vy: 0.85 + Math.random() * 0.75, vz: (Math.random() - 0.5) * 0.55, life: 0, max: 1.1 + Math.random() * 0.4 });
        }
      };

      const spawn = cfg.sheepSpawn || [0, 0, 2.5];
      const getH = cfg.getHeight || (() => 0);
      const baseWalk = cfg.isWalkable || ((x, z) => Math.hypot(x, z) < 9.5);
      const isWalk = (x, z) => baseWalk(x, z) && !isBlocked(x, z);
      const scale = cfg.sheepScale || 1.0;

      const [sx0, sz0] = resolveObstacles(spawn[0], spawn[2]);
      root.position.set(sx0, getH(sx0, sz0), sz0);
      root.scale.setScalar(scale);
      S.scene.add(root);

      const state = { root, target: null, ringT: 0, action: null, actT: 0, idleTimer: 4.5, stareNight: cfg.sceneKey === 'night', blinkT: 2.8, curBodyY: 0, curHeadX: 0, stuckT: 0 };

      const walkTo = (x, z) => {
        if (!isFinite(x) || !isFinite(z)) return false;
        const [rx, rz] = resolveObstacles(x, z);
        if (!baseWalk(rx, rz)) return false;
        state.target = V(rx, getH(rx, rz), rz); state.stareNight = false; state.stuckT = 0;
        ring.position.set(rx, getH(rx, rz) + 0.04, rz); state.ringT = 0.75;
        return true;
      };
      const trigger = (kind) => { state.action = kind || 'hop'; state.actT = 0; spawnFx(kind === 'wash' ? 'bubble' : 'heart'); };

      const SCENE_LINES = {
        sydney: ['点一下蓝花楹树冠，会下花瓣雨哦 🪻', '点一下复古单车或紫色长椅试试～', '整片街区都开满蓝花楹啦！'],
        beach: ['墨镜戴好啦，点一下帆船或灯塔看看 🕶️', '涌浪拍打着栈桥，沙滩上留下小脚印啦！', '湿漉漉的沙滩反着天空的光呢～'],
        meadow: ['点一下木秋千或风车会有惊喜哦 🌿', '蒲公英和蝴蝶在花海里飞舞呀～', '野餐垫上好像有小点心！'],
        room: ['点一下红砖烟囱，会冒爱心烟圈哦 🏡', '院子外面的果树林和邻居小屋好温馨', '今晚小屋的灯一定很暖和'],
        sakura: ['快看溪流里，有彩色小锦鲤在游呀 🎏', '点一下鸟居或石灯笼会有花瓣旋风 🌸', '溪水里映着岸边粉粉的樱花呢～'],
        forest: ['点一下树屋风铃，萤火虫会飞出来 ✨', '阳光透过树梢洒在青苔上好柔和 🌲', '被整片大森林温柔包围着真好'],
        snow: ['点一下雪人或火塘看看会有啥反应 ❄️', '踩在雪地里会留下一串小脚印呢 🐾', '坐在火塘边烤火暖呼呼的～'],
        night: ['点一下黄铜望远镜，一起仰望银河流星 ✨', '360° 满天银河倒映在小镜湖里好浪漫 🌙', '四周群山松林环抱着我们呢']
      };
      const getLine = () => (SCENE_LINES[cfg.sceneKey] || SCENE_LINES.meadow)[Math.floor(Math.random() * 3)];

      S.anim.push((dt, t) => {
        if (state.ringT > 0) {
          state.ringT = Math.max(0, state.ringT - dt);
          const p = 1 - state.ringT / 0.75; ring.scale.setScalar(0.6 + p * 1.35); ringM.opacity = (1 - p) * 0.85;
        } else ringM.opacity = 0;

        for (let i = fxList.length - 1; i >= 0; i--) {
          const f = fxList[i]; f.life += dt;
          f.m.position.x += f.vx * dt; f.m.position.y += f.vy * dt; f.m.position.z += f.vz * dt;
          f.m.rotation.y += dt * 3; f.m.material.opacity = Math.max(0, 1 - f.life / f.max);
          if (f.life >= f.max) { S.scene.remove(f.m); f.m.material.dispose(); fxList.splice(i, 1); }
        }

        // 更新脚印淡出
        if (fpIM) {
          let dirty = false;
          for (let i = 0; i < FP_N; i++) {
            const fp = fpList[i];
            if (fp.life > 0) {
              fp.life -= dt; dirty = true;
              if (fp.life <= 0) fpIM.setMatrixAt(i, zeroM);
              else {
                const sc = Math.min(1, fp.life / 1.8);
                dm.position.set(fp.x, fp.y, fp.z); dm.rotation.set(0, fp.ry, 0); dm.scale.set(sc, 1, sc * 1.25); dm.updateMatrix();
                fpIM.setMatrixAt(i, dm.matrix);
              }
            }
          }
          if (dirty) fpIM.instanceMatrix.needsUpdate = true;
        }

        const mood = (global.petMood && global.items && global.items.pet) ? global.petMood(global.items.pet) : 'ok';
        const isSleeping = mood === 'sleep' && !state.target && !state.action;

        state.blinkT -= dt; if (state.blinkT < 0) state.blinkT = 2.8 + Math.random() * 2.4;
        const eyeSy = isSleeping ? 0.08 : (state.blinkT < 0.11 ? 0.1 : 1);
        eyes.forEach((e) => (e.scale.y = eyeSy));

        for (const z of zzzSprites) {
          if (isSleeping) {
            const u = ((t * 0.45 + z.ph) % 1);
            z.sp.position.set(0.28 + u * 0.26, 1.05 + u * 0.55, 0.35);
            z.sp.material.opacity = Math.sin(u * PI) * 0.9;
          } else z.sp.material.opacity = 0;
        }

        let moving = false;
        if (state.target) {
          const dx = state.target.x - root.position.x, dz = state.target.z - root.position.z, dist = Math.hypot(dx, dz);
          if (dist < 0.16) { state.target = null; state.idleTimer = 4.2 + Math.random() * 3.5; }
          else {
            moving = true;
            const step = Math.min(dist, 2.55 * dt);
            let dirX = dx / dist, dirZ = dz / dist;
            let candX = root.position.x + dirX * step, candZ = root.position.z + dirZ * step;
            if (!isWalk(candX, candZ)) {
              const baseAng = Math.atan2(dirZ, dirX);
              let found = false;
              for (const off of [0.85, -0.85, 1.55, -1.55]) {
                const a = baseAng + off;
                const tx = root.position.x + Math.cos(a) * step, tz = root.position.z + Math.sin(a) * step;
                if (isWalk(tx, tz)) { dirX = Math.cos(a); dirZ = Math.sin(a); candX = tx; candZ = tz; found = true; break; }
              }
              if (!found) {
                const [rx, rz] = resolveObstacles(candX, candZ); candX = rx; candZ = rz;
                state.stuckT += dt; if (state.stuckT > 0.65) { state.target = null; moving = false; }
              } else state.stuckT = Math.max(0, state.stuckT - dt * 2);
            } else state.stuckT = 0;

            if (moving && baseWalk(candX, candZ)) {
              const movedD = Math.hypot(candX - root.position.x, candZ - root.position.z);
              root.position.x = candX; root.position.z = candZ; root.position.y = getH(candX, candZ);
              const wantY = Math.atan2(dirX, dirZ);
              let diff = wantY - root.rotation.y;
              while (diff > PI) diff -= PI * 2; while (diff < -PI) diff += PI * 2;
              root.rotation.y += diff * Math.min(1, dt * 10);
              if (fpIM) {
                fpDist += movedD;
                if (fpDist > 0.42) {
                  fpDist = 0; fpSide = -fpSide;
                  const fp = fpList[fpPtr]; fpPtr = (fpPtr + 1) % FP_N;
                  const px = candX + Math.cos(root.rotation.y) * 0.16 * fpSide;
                  const pz = candZ - Math.sin(root.rotation.y) * 0.16 * fpSide;
                  fp.x = px; fp.z = pz; fp.y = getH(px, pz) + 0.032; fp.ry = root.rotation.y; fp.life = fp.max;
                }
              }
            }
          }
        } else {
          state.idleTimer -= dt;
          if (state.idleTimer <= 0 && !state.action && !state.stareNight && !isSleeping) {
            state.idleTimer = 5 + Math.random() * 4;
            const ang = Math.random() * PI * 2, rad = 1.0 + Math.random() * 2.1;
            const nx = sx0 + Math.cos(ang) * rad, nz = sz0 + Math.sin(ang) * rad;
            if (isWalk(nx, nz)) state.target = V(nx, getH(nx, nz), nz);
          }
        }

        let wantY = Math.sin(t * (mood === 'happy' ? 3.2 : 2.2)) * (mood === 'happy' ? 0.032 : 0.02);
        let wantHeadX = (mood === 'hungry' || mood === 'sad') ? 0.24 : 0;
        let wantBodyZ = 0, wantBodyYRot = 0;

        if (state.action) {
          state.actT += dt;
          if (state.action === 'hop' || state.action === 'play') {
            const dur = state.action === 'play' ? 1.1 : 0.72, u = Math.min(1, state.actT / dur);
            wantY = Math.abs(Math.sin(u * PI * (state.action === 'play' ? 2 : 1))) * 0.52;
            wantBodyYRot = u * PI * 2;
            if (u >= 1) state.action = null;
          } else if (state.action === 'feed') {
            const u = Math.min(1, state.actT / 1.2); wantHeadX = 0.42 + Math.sin(u * PI * 8) * 0.14;
            if (u >= 1) state.action = null;
          } else if (state.action === 'wash') {
            const u = Math.min(1, state.actT / 1.0); wantBodyZ = Math.sin(u * PI * 10) * 0.2; wantY = Math.abs(Math.sin(u * PI * 2)) * 0.18;
            if (u >= 1) state.action = null;
          }
        } else if (moving) {
          wantY = Math.abs(Math.sin(t * 14)) * 0.13; wantBodyZ = Math.sin(t * 14) * 0.07;
          legs.forEach((lg, idx) => { lg.rotation.x = Math.sin(t * 14 + (idx % 2 ? PI : 0)) * 0.55; });
        } else if (isSleeping) {
          wantY = -0.17 + Math.sin(t * 1.4) * 0.015; wantHeadX = 0.26;
          legs.forEach((lg) => (lg.rotation.x *= 0.85));
        } else if (state.stareNight) {
          wantY = -0.18; wantHeadX = -0.36 + Math.sin(t * 1.2) * 0.05;
          legs.forEach((lg) => (lg.rotation.x *= 0.85));
        } else {
          headG.rotation.y = Math.sin(t * 1.1) * 0.13;
          legs.forEach((lg) => (lg.rotation.x *= 0.85));
        }

        if (sp === 'sheep') {
          const earBase = isSleeping ? 0.92 : ((mood === 'hungry' || mood === 'sad') ? 0.88 : (mood === 'happy' ? 0.42 : 0.58));
          earL.rotation.z = earBase + Math.sin(t * 2.4) * 0.05; earR.rotation.z = -earBase - Math.sin(t * 2.4) * 0.05;
        }

        const sm = Math.min(1, dt * 14);
        state.curBodyY += (wantY - state.curBodyY) * sm;
        state.curHeadX += (wantHeadX - state.curHeadX) * sm;
        bodyG.position.y = state.curBodyY;
        bodyG.rotation.z += (wantBodyZ - bodyG.rotation.z) * sm;
        bodyG.rotation.y = wantBodyYRot;
        headG.rotation.x = state.curHeadX;
        tailPivot.rotation.y = Math.sin(t * (mood === 'happy' ? 8.5 : 5.5)) * 0.26;
        shadow.scale.setScalar(Math.max(0.65, 1 - Math.max(0, state.curBodyY) * 0.48));
      });

      const controller = { root, walkTo, trigger, getLine, getBubblePos: () => { const p = root.position.clone(); p.y += 1.52 * scale; return p; } };
      S.sheep = controller;
      return controller;
    };

    return {
      T, PI, V, dm, rng: makeRng, toon, metal, basic, addOutline,
      BX, CY, SP, CN, BLOSSOM_GEO, MID_BLOSSOM_GEO, PINE_TIER_GEO, FLOWER_GEO, ROOF_PRISM_GEO, PETAL_GEO, tex,
      add, bx, cyl, ball, cone, ao, addGlow, addWaterRing,
      addBoxObstacle, addCircleObstacle, isBlocked, resolveObstacles,
      addSkyDome, addInfiniteGround, addDistantHills, addClouds,
      tubeInto, mkFineTree, addMidgroundTreeRing, addMidgroundPineRing, addMidgroundPalmRing, mkPalm, mkPine, mkLampPost, mkCoastOcean, mkRiverWater, mkParticles, spawnPetalBurst,
      createSheep3D, barkMat, glassL: S.gL, glassD: S.gD, lampMat: S.lampMat
    };
  }

  global.SYD_SHARED = { createShared, makeRng };
})(window);
