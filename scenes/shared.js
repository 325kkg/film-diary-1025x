/* ============================================================================
   scenes/shared.js (v12) — 动漫电影级公共美术库
   v8 核心升级：
   1. 树叶回退原版 5 瓣星状细叶簇（mkBlossomGeo）+ 暗色内衬体积 + 2.2× 茂盛密度 + 5-6 主枝；松树/棕榈保留精模
   2. 玻璃海物理水深透明度衰减（0-6m 极清透、6-16m 翡翠绿、16m+ 深海蓝）+ 收薄细腻蕾丝白浪
   3. 康康双轨 3D 建模：支持自动加载 models/kangkang.glb（GLTFLoader），内置 Q 版盲盒手办级精雕兜底
      - 立体眼球 + 眼眶/睫毛 + 动态表情（开心弯眼/委屈眉/困倦半眯）
      - 手绘绒毛微纹理（woolTex）+ 雕塑圆润头颊 + 分瓣小蹄 + 蓬松分层羊毛
      - 其余 15 物种同步升级立体五官与动态表情系统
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

    // ===== 全局共享缓存（原版 5 瓣细叶簇 + 精模几何体 + 程序化手绘微纹理） =====
    if (!E.cache) {
      const C = (E.cache = {});
      C.BX = new T.BoxGeometry(1, 1, 1);
      C.CY = new T.CylinderGeometry(1, 1, 1, 12);
      C.SP = new T.SphereGeometry(1, 14, 10);
      C.CN = new T.ConeGeometry(1, 1, 14);

      // 原版 5 瓣星状精细花叶簇（通透精致剪影）
      const mkBlossomGeo = (florets, lobes) => {
        const P = [], N = [], eu = new T.Euler();
        const pushTri = (a, b, c) => {
          const ab = b.clone().sub(a), ac = c.clone().sub(a), n = ab.cross(ac).normalize();
          P.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
          N.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
        };
        for (const fl of florets) {
          eu.set(fl.rx, 0, fl.rz);
          const base = V(fl.ox, fl.oy - 0.12 * fl.s, fl.oz);
          for (let k = 0; k < lobes; k++) {
            const a0 = (k / lobes) * PI * 2, a1 = ((k + 0.48) / lobes) * PI * 2, a2 = ((k + 0.96) / lobes) * PI * 2;
            const p0 = V(Math.cos(a0) * 0.44 * fl.s, 0.26 * fl.s, Math.sin(a0) * 0.44 * fl.s).applyEuler(eu).add(V(fl.ox, fl.oy, fl.oz));
            const p1 = V(Math.cos(a1) * 0.72 * fl.s, 0.44 * fl.s, Math.sin(a1) * 0.72 * fl.s).applyEuler(eu).add(V(fl.ox, fl.oy, fl.oz));
            const p2 = V(Math.cos(a2) * 0.44 * fl.s, 0.26 * fl.s, Math.sin(a2) * 0.44 * fl.s).applyEuler(eu).add(V(fl.ox, fl.oy, fl.oz));
            pushTri(base, p0, p1);
            pushTri(base, p1, p2);
          }
        }
        // 球面平滑法线重塑（Stylized Normals）：让花叶簇呈现宫崎骏动画般的柔和体积明暗
        const SN = [];
        for (let i = 0; i < P.length; i += 3) {
          const v = V(P[i], P[i + 1] + 0.18, P[i + 2]).normalize();
          SN.push(v.x * 0.72 + N[i] * 0.28, v.y * 0.72 + N[i + 1] * 0.28, v.z * 0.72 + N[i + 2] * 0.28);
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(SN, 3));
        return g;
      };

      C.BLOSSOM_GEO = mkBlossomGeo([
        { ox: 0, oy: 0.14, oz: 0, rx: 0.2, rz: 0.1, s: 0.68 },
        { ox: 0.34, oy: -0.08, oz: 0.22, rx: 0.8, rz: -0.4, s: 0.60 },
        { ox: -0.32, oy: -0.1, oz: 0.24, rx: 0.7, rz: 0.5, s: 0.58 }
      ], 5);

      C.MID_BLOSSOM_GEO = mkBlossomGeo([
        { ox: 0, oy: 0.14, oz: 0, rx: 0.2, rz: 0.1, s: 0.78 },
        { ox: 0.32, oy: -0.1, oz: 0.22, rx: 0.75, rz: -0.4, s: 0.70 },
        { ox: -0.3, oy: -0.12, oz: -0.22, rx: -0.75, rz: 0.45, s: 0.68 }
      ], 3);

      // 锯齿枝杈精模松树层（保留 v7 精模）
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

      // 五瓣小雏菊花朵几何体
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

      // 屋脊坡屋顶棱柱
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

      // 程序化手绘微纹理（灰泥、木纹、屋瓦、手办绒毛）
      const maxAniso = (E.r && E.r.capabilities && E.r.capabilities.getMaxAnisotropy) ? Math.min(4, E.r.capabilities.getMaxAnisotropy()) : 1;
      const mkTex = (drawFn) => {
        const c = document.createElement('canvas'); c.width = c.height = 128;
        drawFn(c.getContext('2d'));
        const t = new T.CanvasTexture(c);
        t.wrapS = t.wrapT = T.RepeatWrapping;
        t.anisotropy = maxAniso;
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
      C.paveTex = mkTex((g) => {
        g.fillStyle = '#f2ede4'; g.fillRect(0, 0, 128, 128);
        const R = makeRng(47);
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            const v = 232 + Math.floor(R() * 18);
            g.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
            g.fillRect(c * 32 + 1, r * 32 + 1, 30, 30);
          }
        }
        g.strokeStyle = 'rgba(110, 96, 82, 0.24)'; g.lineWidth = 2;
        for (let i = 0; i <= 128; i += 32) {
          g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke();
          g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke();
        }
      });
      // 手绘毛绒/羊毛微纹理（用于康康手办质感）
      C.woolTex = mkTex((g) => {
        g.fillStyle = '#fdfbf6'; g.fillRect(0, 0, 128, 128);
        const R = makeRng(39);
        for (let i = 0; i < 360; i++) {
          const cx = R() * 128, cy = R() * 128, rad = 3 + R() * 6;
          g.strokeStyle = `rgba(175, 152, 128, ${0.08 + R() * 0.11})`;
          g.lineWidth = 1.4;
          g.beginPath(); g.arc(cx, cy, rad, R() * PI, R() * PI + PI * 1.15); g.stroke();
          g.fillStyle = `rgba(255, 255, 255, ${0.18 + R() * 0.2})`;
          g.beginPath(); g.arc(cx - 1, cy - 1, rad * 0.45, 0, PI * 2); g.fill();
        }
      });

      // 室内纵深窗户贴图（窗帘褶皱 + 暖光台灯 + 书架剪影，彻底告别纯色发光片）
      C.winLitTex = mkTex((g) => {
        const bg = g.createLinearGradient(0, 0, 0, 128);
        bg.addColorStop(0, '#ffd48a'); bg.addColorStop(0.55, '#ffe5a8'); bg.addColorStop(1, '#c98648');
        g.fillStyle = bg; g.fillRect(0, 0, 128, 128);
        // 室内暖光台灯晕染
        const lg = g.createRadialGradient(84, 78, 4, 84, 78, 46);
        lg.addColorStop(0, 'rgba(255,252,235,0.95)'); lg.addColorStop(0.45, 'rgba(255,212,130,0.5)'); lg.addColorStop(1, 'rgba(255,180,90,0)');
        g.fillStyle = lg; g.fillRect(0, 0, 128, 128);
        // 书架/桌台剪影
        g.fillStyle = 'rgba(115, 68, 42, 0.42)';
        g.fillRect(18, 92, 92, 36);
        g.fillRect(26, 62, 26, 30);
        g.fillStyle = 'rgba(155, 92, 56, 0.35)';
        g.fillRect(30, 68, 6, 22); g.fillRect(38, 72, 5, 18); g.fillRect(45, 66, 5, 24);
        // 暖色灯罩剪影
        g.fillStyle = '#fff5d4';
        g.beginPath(); g.moveTo(74, 82); g.lineTo(94, 82); g.lineTo(89, 68); g.lineTo(79, 68); g.closePath(); g.fill();
        g.fillStyle = 'rgba(110, 66, 40, 0.55)'; g.fillRect(82, 82, 4, 14);
        // 两侧垂坠窗帘褶皱
        for (const side of [0, 1]) {
          g.fillStyle = 'rgba(165, 108, 78, 0.56)';
          g.beginPath();
          if (!side) { g.moveTo(0, 0); g.lineTo(30, 0); g.quadraticCurveTo(22, 62, 12, 128); g.lineTo(0, 128); }
          else { g.moveTo(128, 0); g.lineTo(98, 0); g.quadraticCurveTo(106, 62, 116, 128); g.lineTo(128, 128); }
          g.closePath(); g.fill();
        }
      });
      C.winDarkTex = mkTex((g) => {
        const bg = g.createLinearGradient(0, 0, 128, 128);
        bg.addColorStop(0, '#8ca8d4'); bg.addColorStop(0.5, '#647da8'); bg.addColorStop(1, '#465a80');
        g.fillStyle = bg; g.fillRect(0, 0, 128, 128);
        // 玻璃斜向天光反光条
        g.fillStyle = 'rgba(235, 245, 255, 0.24)';
        g.beginPath(); g.moveTo(14, 0); g.lineTo(42, 0); g.lineTo(0, 56); g.lineTo(0, 26); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(64, 0); g.lineTo(80, 0); g.lineTo(0, 102); g.lineTo(0, 84); g.closePath(); g.fill();
        // 柔和深色窗帘轮廓
        g.fillStyle = 'rgba(38, 46, 74, 0.42)';
        g.fillRect(0, 0, 18, 128); g.fillRect(110, 0, 18, 128);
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
        gr.addColorStop(0, 'rgba(255, 132, 158, 0.88)');
        gr.addColorStop(0.6, 'rgba(255, 148, 168, 0.36)');
        gr.addColorStop(1, 'rgba(255, 148, 168, 0)');
        g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
        return new T.CanvasTexture(c);
      })();

      C.AO_GEO = new T.PlaneGeometry(1, 1); C.AO_GEO.rotateX(-PI / 2);
      C.FOOT_GEO = new T.CircleGeometry(0.11, 10); C.FOOT_GEO.rotateX(-PI / 2);

      C.keepGeo = new Set([C.BX, C.CY, C.SP, C.CN, C.BLOSSOM_GEO, C.MID_BLOSSOM_GEO, C.PINE_TIER_GEO, C.FLOWER_GEO, C.ROOF_PRISM_GEO, C.PETAL_GEO, C.AO_GEO, C.FOOT_GEO]);
      C.keepTex = new Set([C.plasterTex, C.woodTex, C.roofTex, C.paveTex, C.woolTex, C.winLitTex, C.winDarkTex, C.aoTex, C.glowTex, C.zzzTex, C.hatTex, C.blushTex, E.gt, E.envT]);
    }

    const { BX, CY, SP, CN, BLOSSOM_GEO, MID_BLOSSOM_GEO, PINE_TIER_GEO, FLOWER_GEO, ROOF_PRISM_GEO, PETAL_GEO, AO_GEO, FOOT_GEO, plasterTex, woodTex, roofTex, paveTex, woolTex, winLitTex, winDarkTex, aoTex, glowTex, zzzTex, hatTex, blushTex } = E.cache;
    const tex = { plaster: plasterTex, wood: woodTex, roof: roofTex, pave: paveTex, wool: woolTex };

    // ===== 三渲二核心着色：冷暖色偏阴影（蓝紫暗面） + 菲涅尔边缘光 + 世界空间防拉伸纹理 =====
    const toonU = {
      uRimCol: { value: new T.Color(0xfff5e0) },
      uRimStr: { value: 0.22 },
      uShadTint: { value: new T.Color(0x6e6ba8) },
      uShadAmt: { value: 0.22 },
      uMistStr: { value: 0.0 },
      uMistCol: { value: new T.Color(0xeef2f8) }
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
      const _mTgt = S.weather === 'mist' ? 0.58 : (S.weather === 'rain' ? 0.22 : 0.0);
      toonU.uMistStr.value += (_mTgt - toonU.uMistStr.value) * k;
      if (S.scene.fog) toonU.uMistCol.value.copy(S.scene.fog.color);
    });

    const toon = (color, opts) => {
      const o = Object.assign({ color, gradientMap: E.gt }, opts || {});
      const useRim = !!o.rim;
      const useRootAO = !!o.rootAO;
      const worldScale = o.worldTex ? (typeof o.worldTex === 'number' ? o.worldTex : 0.42) : 0;
      const wMap = worldScale ? o.map : null;
      delete o.rim;
      delete o.rootAO;
      delete o.worldTex;
      if (worldScale) delete o.map;

      const m = new T.MeshToonMaterial(o);
      const cacheKey = `toon-v11-r${useRim ? 1 : 0}-w${worldScale ? 1 : 0}-a${useRootAO ? 1 : 0}`;
      m.customProgramCacheKey = () => cacheKey;
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uRimCol = toonU.uRimCol;
        sh.uniforms.uRimStr = toonU.uRimStr;
        sh.uniforms.uShadTint = toonU.uShadTint;
        sh.uniforms.uShadAmt = toonU.uShadAmt;
        sh.uniforms.uMistStr = toonU.uMistStr;
        sh.uniforms.uMistCol = toonU.uMistCol;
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
        if (worldScale && wMap) {
          sh.uniforms.uWMap = { value: wMap };
          sh.uniforms.uWScale = { value: worldScale };
          sh.fragmentShader = 'uniform sampler2D uWMap;\nuniform float uWScale;\n' + sh.fragmentShader.replace(
            '#include <map_fragment>',
            `#include <map_fragment>
             vec3 _an7 = abs(vWNrm7);
             vec2 _wuv7 = _an7.y > 0.65 ? vWPos7.xz : (_an7.x > _an7.z ? vWPos7.zy : vWPos7.xy);
             diffuseColor.rgb *= mix(vec3(1.0), texture2D(uWMap, _wuv7 * uWScale).rgb, 0.85);`
          );
        }
        sh.fragmentShader = 'varying vec3 vWPos7;\nvarying vec3 vWNrm7;\nuniform vec3 uRimCol;\nuniform float uRimStr;\nuniform vec3 uShadTint;\nuniform float uShadAmt;\nuniform float uMistStr;\nuniform vec3 uMistCol;\n' + sh.fragmentShader.replace(
          '#include <dithering_fragment>',
          `float _lum7 = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
           float _shM7 = smoothstep(0.58, 0.12, _lum7);
           gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * uShadTint * 1.42, _shM7 * uShadAmt);
           ${useRootAO ? `float _rAO = smoothstep(0.0, 0.85, max(0.0, vWPos7.y - 0.12)); gl_FragColor.rgb *= mix(0.76, 1.0, _rAO);` : ''}
           ${useRim ? `vec3 _rN = normalize(vNormal); vec3 _rV = normalize(vViewPosition);
           float _rF = pow(1.0 - clamp(abs(dot(_rN, _rV)), 0.0, 1.0), 3.0);
           gl_FragColor.rgb += uRimCol * _rF * uRimStr;` : ''}
           if (uMistStr > 0.01) {
             float _hMist = exp(-max(0.0, vWPos7.y) * 0.24) * smoothstep(6.0, 48.0, length(vWPos7.xz));
             gl_FragColor.rgb = mix(gl_FragColor.rgb, uMistCol, clamp(_hMist * uMistStr, 0.0, 0.72));
           }
           #include <dithering_fragment>`
        );
      };
      return m;
    };

    const outlineMat = new T.MeshBasicMaterial({ color: 0x2d243b, side: T.BackSide });
    const addOutline = (mesh, scalePad) => {
      if (!mesh || !mesh.geometry) return null;
      const om = new T.Mesh(mesh.geometry, outlineMat);
      const s = 1 + (scalePad || 0.04);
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
        color: lit ? 0x8ea6cc : 0x768eb5,
        map: lit ? winDarkTex : winDarkTex,
        emissiveMap: lit ? winLitTex : winDarkTex,
        specular: 0xffffff,
        shininess: 140,
        reflectivity: 0.52,
        envMap: E.envT,
        combine: T.AddOperation,
        emissive: lit ? 0xffdfa0 : 0x35457d,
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
    S.camColliders = S.camColliders || [];
    const addCamCollider = (obj) => { if (obj) S.camColliders.push(obj); return obj; };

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
      const col = color || 0xffd27d, mo = maxOp !== undefined ? maxOp : 0.72;
      const mat = new T.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
      const sp = new T.Sprite(mat); sp.position.set(x, y, z); sp.scale.set(scale, scale, 1); par.add(sp);
      S.glows.push({ mat, max: mo });
      // 外层柔和泛光散射（模拟半分辨率 Bloom 晕染，移动端零额外 RT 开销）
      const mat2 = new T.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
      const sp2 = new T.Sprite(mat2); sp2.position.set(x, y, z); sp2.scale.set(scale * 2.25, scale * 2.25, 1); par.add(sp2);
      S.glows.push({ mat: mat2, max: mo * 0.34 });
      return sp;
    };

    // 路灯/石灯笼地面暖光斑（无点光源的远景灯柱夜晚脚下也有暖黄光池）
    const addLampPool = (par, x, y, z, radius, color, maxOp) => {
      const mat = new T.MeshBasicMaterial({ map: glowTex, color: color || 0xffcf78, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
      const m = new T.Mesh(AO_GEO, mat);
      m.position.set(x, y, z);
      m.scale.set(radius * 2, 1, radius * 2);
      m.renderOrder = 1;
      par.add(m);
      S.glows.push({ mat, max: maxOp !== undefined ? maxOp : 0.42 });
      return m;
    };

    // ===== 水岸互动波纹圈 =====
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
          float a = clamp(ring * 0.58 + inner * 0.62, 0.0, 0.78);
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

    // ===== 统一昼夜天体天空穹顶（太阳 + 弯月 + 繁星 + 360° 球面银河） =====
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
            // 太阳方位霞光带（向阳暖金橘、背阳清冷蓝紫）
            float horBand = exp(-max(0.0, h) * 4.8);
            float aziGlow = pow(sDot, 2.2) * horBand * 0.42;
            col += mix(uSunCol, vec3(1.0, 0.56, 0.34), 0.45) * aziGlow * (1.0 - uNight * 0.92);
            float sunHalo = pow(sDot, 12.0) * 0.28 + pow(sDot, 160.0) * 0.95;
            float sunDisc = smoothstep(0.9972, 0.9988, sDot);
            col += uSunCol * (sunHalo + sunDisc * 1.1) * (1.0 - uNight * 0.92);
            if (uNight > 0.05 && h > 0.01) {
              vec3 gAxis = normalize(vec3(0.45, 0.72, -0.52));
              float gLat = abs(dot(d, gAxis));
              float band = exp(-gLat * gLat * 14.0) * smoothstep(0.02, 0.25, h);
              vec2 gUv = vec2(atan(d.z, d.x) * 3.5, d.y * 5.0);
              float neb1 = vn(gUv * 2.2), neb2 = vn(gUv * 5.4 + 2.1);
              float dust = smoothstep(0.32, 0.78, neb1 * 0.65 + neb2 * 0.35);
              vec3 mwCol = mix(vec3(0.28, 0.32, 0.72), vec3(0.72, 0.58, 0.98), neb2);
              col += mwCol * band * dust * uNight * uMilky * 0.62;

              vec3 mDir = normalize(vec3(-0.42, 0.54, -0.72));
              float mDot = dot(d, mDir);
              float mGlow = pow(max(mDot, 0.0), 32.0) * 0.26;
              float mDisc = smoothstep(0.9978, 0.9986, mDot);
              vec3 mCutDir = normalize(mDir + vec3(0.032, 0.018, 0.0));
              float crescent = mDisc * (1.0 - smoothstep(0.9981, 0.9988, dot(d, mCutDir)));
              col += vec3(1.0, 0.96, 0.82) * (crescent * 1.15 + mGlow) * uNight;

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
        const _wMul = S.weatherFogMul || 1.0; S.scene.fog.color.lerp(tFog, k); S.scene.fog.density += (tFogD * _wMul - S.scene.fog.density) * k;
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

    // ===== 双层同心高精地形 =====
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
        const gMat = toon(0xffffff, { vertexColors: true });
        const uGTime = { value: 0 }, uGNight = { value: 0 }, uGCam = { value: S.cam.position };
        S.anim.push((dt, t) => { uGTime.value = t; });
        S.hooks.push((cur) => { uGNight.value = Math.max(0, Math.min(1, (1 - cur.pet) * 1.7)); });
        const useCaustics = !!opts.caustics, useSparkle = !!opts.snowSparkle;
        gMat.customProgramCacheKey = () => `ground-v11-c${useCaustics ? 1 : 0}-s${useSparkle ? 1 : 0}`;
        const prevGC = gMat.onBeforeCompile;
        gMat.onBeforeCompile = (shd) => {
          if (prevGC) prevGC(shd);
          shd.uniforms.uGT = uGTime; shd.uniforms.uGN = uGNight; shd.uniforms.uGCam = uGCam;
          shd.fragmentShader = 'uniform float uGT, uGN;\nuniform vec3 uGCam;\n' + shd.fragmentShader.replace(
            '#include <dithering_fragment>',
            `// 地表缓慢流动云影（微风掠过的动态光影层次）
             vec2 _cuv = vWPos7.xz * 0.042 + vec2(uGT * 0.032, uGT * 0.018);
             float _cld = sin(_cuv.x * 2.1 + sin(_cuv.y * 1.7)) * cos(_cuv.y * 2.3 - cos(_cuv.x * 1.5));
             float _cShad = smoothstep(0.28, 0.88, _cld) * 0.11 * (1.0 - uGN * 0.85);
             gl_FragColor.rgb *= (1.0 - _cShad);
             ${useCaustics ? `if (vWPos7.y < 0.03) {
               float mask = smoothstep(0.03, -0.06, vWPos7.y);
               vec2 q = vWPos7.xz * 1.15;
               float c1 = sin(q.x * 2.5 - uGT * 2.1 + sin(q.y * 2.3 + uGT * 1.3));
               float c2 = cos(q.y * 2.7 - uGT * 1.7 + cos(q.x * 2.1 - uGT * 1.5));
               float net = pow(clamp(1.0 - abs(c1 + c2) * 0.55, 0.0, 1.0), 3.8);
               gl_FragColor.rgb += vec3(0.36, 0.58, 0.56) * net * mask * (1.0 - uGN * 0.78);
             }` : ''}
             ${useSparkle ? `vec3 _sv = normalize(uGCam - vWPos7);
             vec2 _spCell = floor(vWPos7.xz * 7.5);
             float _spRnd = fract(sin(dot(_spCell, vec2(127.1, 311.7))) * 43758.5453);
             float _spGlint = pow(max(0.0, sin(_spRnd * 62.8 + _sv.x * 18.0 + _sv.z * 18.0)), 26.0);
             gl_FragColor.rgb += vec3(0.55, 0.72, 0.95) * _spGlint * step(0.84, _spRnd) * (1.0 - uGN * 0.65);` : ''}
             #include <dithering_fragment>`
          );
        };
        if (false) {
          const uCT = { value: 0 }, uCN = { value: 0 };
          S.anim.push((dt, t) => { uCT.value = t; });
          S.hooks.push((cur) => { uCN.value = Math.max(0, Math.min(1, (1 - cur.pet) * 1.7)); });
          gMat.customProgramCacheKey = () => 'riverbed-caustics-v10';
          const prevC = gMat.onBeforeCompile;
          gMat.onBeforeCompile = (shd) => {
            if (prevC) prevC(shd);
            shd.uniforms.uRCT = uCT; shd.uniforms.uRCN = uCN;
            shd.vertexShader = 'varying vec3 vRBPos;\n' + shd.vertexShader.replace(
              '#include <worldpos_vertex>',
              '#include <worldpos_vertex>\nvRBPos = (modelMatrix * vec4(transformed, 1.0)).xyz;'
            );
            shd.fragmentShader = 'uniform float uRCT, uRCN;\nvarying vec3 vRBPos;\n' + shd.fragmentShader.replace(
              '#include <dithering_fragment>',
              `if (vRBPos.y < 0.03) {
                 float mask = smoothstep(0.03, -0.06, vRBPos.y);
                 vec2 q = vRBPos.xz * 1.15;
                 float c1 = sin(q.x * 2.5 - uRCT * 2.1 + sin(q.y * 2.3 + uRCT * 1.3));
                 float c2 = cos(q.y * 2.7 - uRCT * 1.7 + cos(q.x * 2.1 - uRCT * 1.5));
                 float net = pow(clamp(1.0 - abs(c1 + c2) * 0.55, 0.0, 1.0), 3.8);
                 gl_FragColor.rgb += vec3(0.36, 0.58, 0.56) * net * mask * (1.0 - uRCN * 0.78);
               }
               #include <dithering_fragment>`
            );
          };
        }
        const mesh = new T.Mesh(geo, gMat);
        mesh.receiveShadow = true;
        S.scene.add(mesh);
        return mesh;
      };
      const outer = buildPatch(opts.size || 280, 52, -0.02, true);
      const inner = buildPatch(36, 92, 0.0, false);
      S.groundMeshes.push(inner, outer);
      return inner;
    };

    // ===== 有机连绵山脊远山 =====
    const addDistantHills = (color, radius, count, minH, maxH, seed) => {
      const R = makeRng(seed || 77);
      const segs = 128, rOut = radius + 24, rIn = radius - 14;
      const geo = new T.PlaneGeometry(1, 1, segs, 6);
      const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3);
      const baseC = new T.Color(color), topC = baseC.clone().lerp(new T.Color(0xffffff), 0.18), botC = baseC.clone().lerp(new T.Color(0x283058), 0.22), cTmp = new T.Color();
      const ph1 = R() * 6.28, ph2 = R() * 6.28, ph3 = R() * 6.28, f1 = Math.max(4, Math.round((count || 16) * 0.45));
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i) + 0.5, v = pos.getY(i) + 0.5, ang = u * PI * 2, ridge = Math.sin(v * PI);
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

    // ===== 平底蓬松银边动漫积云 =====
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
      const puffGeo = new T.SphereGeometry(1, 12, 9);
      const pp = puffGeo.attributes.position;
      for (let i = 0; i < pp.count; i++) { const y = pp.getY(i); if (y < 0) pp.setY(i, y * 0.28); }
      puffGeo.computeVertexNormals();

      for (let i = 0; i < count; i++) {
        const cg = new T.Group(), a = (i / count) * PI * 2 + R() * 0.55, r = radius * (0.68 + R() * 0.48);
        cg.position.set(Math.cos(a) * r, height + (R() - 0.5) * 3.5, Math.sin(a) * r);
        cg.rotation.y = -a + PI / 2;
        const s = 1.05 + R() * 0.7;
        const layout = [[-2.0, 0.0, 0.0, 1.25], [-0.9, 0.35, 0.15, 1.65], [0.25, 0.72, -0.1, 1.9], [1.35, 0.28, 0.12, 1.45], [2.25, 0.0, 0.0, 1.05], [-0.2, 0.15, 0.75, 1.1]];
        for (const [lx, ly, lz, lr] of layout) {
          const b = new T.Mesh(puffGeo, mat);
          b.position.set(lx * s, ly * s, lz * s); b.scale.set(lr * s, lr * s * 0.85, lr * s * 0.82); cg.add(b);
        }
        g.add(cg); clouds.push({ g: cg, a, r, sp: 0.009 + R() * 0.01 });
      }
      S.scene.add(g);
      S.anim.push((dt) => { for (const c of clouds) { c.a += dt * c.sp; c.g.position.x = Math.cos(c.a) * c.r; c.g.position.z = Math.sin(c.a) * c.r; c.g.rotation.y = -c.a + PI / 2; } });
      S.hooks.push(() => {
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

    // ===== 纯 5 瓣精细花叶簇茂盛树冠（零大圆球填充，靠 5-6 主枝 + 内深外浅双层细叶自然饱满） =====
    const mkFineTree = (par, x, y, z, Ht, seed, o) => {
      o = o || {};
      const R0 = makeRng(seed), A = { P: [], N: [], I: [], vc: 0 }, FL = [];
      const palHex = o.pal || [0x6f57c9, 0x8d74e6, 0xa892f5, 0xc3b4fc, 0x7c64d8];
      const pal = palHex.map((c) => new T.Color(c)), np = pal.length;
      const deepPal = pal[0].clone().multiplyScalar(0.82);
      const tk = o.trunk || 1.0, bs = o.blob || 1.08;
      const leanX = o.leanX !== undefined ? o.leanX : (R0() - 0.5) * Ht * 0.16;
      const leanZ = o.leanZ !== undefined ? o.leanZ : (R0() - 0.5) * Ht * 0.16;

      const tp = [
        V(0, -0.1, 0),
        V(leanX * 0.2 + (R0() - 0.5) * 0.14, Ht * 0.2, leanZ * 0.2 + (R0() - 0.5) * 0.14),
        V(leanX * 0.55 + (R0() - 0.5) * 0.2, Ht * 0.44, leanZ * 0.55 + (R0() - 0.5) * 0.2),
        V(leanX * 0.95, Ht * 0.74, leanZ * 0.95)
      ];
      const trunk = tubeInto(A, tp, Ht * 0.046 * tk, Ht * 0.018 * tk, 8, 6);
      for (let r = 0; r < 3; r++) {
        const ra = (r / 3) * PI * 2 + R0() * 0.6;
        tubeInto(A, [trunk.getPoint(0.1), V(Math.cos(ra) * Ht * 0.05, Ht * 0.02, Math.sin(ra) * Ht * 0.05), V(Math.cos(ra) * Ht * 0.09, -0.08, Math.sin(ra) * Ht * 0.09)], Ht * 0.022 * tk, Ht * 0.008 * tk, 3, 4);
      }

      const addCluster = (p, count, spread, outer, sizeMul) => {
        const sm = sizeMul || 1.0;
        for (let i = 0; i < count; i++) {
          const droop = -R0() * spread * 0.32;
          const ci = outer ? Math.min(np - 1, Math.floor(1 + R0() * (np - 1))) : (R0() < 0.45 ? -1 : Math.floor(R0() * Math.max(2, np - 1)));
          const sz = (0.36 + R0() * 0.27) * (Ht / 6.2) * bs * sm;
          FL.push([p.x + (R0() - 0.5) * spread, p.y + (R0() - 0.34) * spread * 0.58 + droop, p.z + (R0() - 0.5) * spread, sz, ci]);
        }
      };

      // 树冠顶心茂盛细叶封顶（无球体，纯分层细叶簇）
      const crownTop = trunk.getPoint(0.95);
      addCluster(V(crownTop.x, crownTop.y + Ht * 0.10, crownTop.z), 12, Ht * 0.26, false, 1.12);
      addCluster(V(crownTop.x, crownTop.y + Ht * 0.19, crownTop.z), 12, Ht * 0.28, true, 1.02);

      // 5–6 根主枝 + 丰富的二级/三级细枝与双层细叶簇
      const nl = o.limbs || (Ht > 6.4 ? 6 : 5), dn = o.dense || 2;
      for (let i = 0; i < nl; i++) {
        const p0 = trunk.getPoint(Math.min(0.95, 0.50 + (i / nl) * 0.38));
        const ang = (i / nl) * PI * 2 + (R0() - 0.5) * 0.42 + (o.angOff || 0);
        const dx = Math.cos(ang), dz = Math.sin(ang), out = Ht * (0.35 + R0() * 0.15), rise = Ht * (0.21 + R0() * 0.12);
        const lb = tubeInto(A, [p0, V(p0.x + dx * out * 0.36, p0.y + rise * 0.46, p0.z + dz * out * 0.36), V(p0.x + dx * out, p0.y + rise, p0.z + dz * out)], Ht * 0.018 * tk, Ht * 0.007 * tk, 5, 5);
        addCluster(lb.getPoint(0.68), 5, Ht * 0.18, false, 1.1);
        for (let j = 0; j < 2; j++) {
          const so = lb.getPoint(0.42 + j * 0.46);
          const sa = ang + (j ? 0.66 : -0.66) + (R0() - 0.5) * 0.38, sl = Ht * (0.19 + R0() * 0.1);
          const sb = tubeInto(A, [so, V(so.x + Math.cos(sa) * sl * 0.5, so.y + sl * 0.42, so.z + Math.sin(sa) * sl * 0.5), V(so.x + Math.cos(sa) * sl, so.y + sl * (0.44 + R0() * 0.28), so.z + Math.sin(sa) * sl)], Ht * 0.008 * tk, Ht * 0.003 * tk, 4, 4);
          addCluster(sb.getPoint(0.62), 4, Ht * 0.15, false, 1.08);
          for (let q = 0; q < dn; q++) {
            const to = sb.getPoint(0.45 + R0() * 0.5), ta = sa + (R0() - 0.5) * 2.0, tl = Ht * (0.11 + R0() * 0.07);
            const tb = tubeInto(A, [to, V(to.x + Math.cos(ta) * tl, to.y + tl * (0.2 + R0() * 0.3), to.z + Math.sin(ta) * tl)], Ht * 0.0035 * tk, Ht * 0.0014 * tk, 2, 3);
            addCluster(tb.getPoint(0.55), 3, Ht * 0.13, false, 1.04);
            addCluster(tb.getPoint(1.0), 5, Ht * 0.14, true, 0.98);
          }
          addCluster(sb.getPoint(1.0), 5, Ht * 0.14, true, 1.02);
        }
        addCluster(lb.getPoint(1.0), 5, Ht * 0.14, true, 1.0);
      }

      const g = new T.Group(); g.position.set(x, y, z); par.add(g);
      const bg = new T.BufferGeometry();
      bg.setAttribute('position', new T.Float32BufferAttribute(A.P, 3));
      bg.setAttribute('normal', new T.Float32BufferAttribute(A.N, 3));
      bg.setIndex(A.I);
      const bm = new T.Mesh(bg, o.bark || barkMat); bm.castShadow = true; bm.receiveShadow = true; g.add(bm); addCamCollider(bm);

      const im = new T.InstancedMesh(BLOSSOM_GEO, o.mat || toon(0xffffff, { side: T.DoubleSide, rim: true }), FL.length);
      im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
      FL.forEach((f, i) => {
        dm.position.set(f[0], f[1], f[2]); dm.rotation.set(R0() * 6.28, R0() * 6.28, R0() * 6.28);
        dm.scale.set(f[3], f[3], f[3]); dm.updateMatrix();
        im.setMatrixAt(i, dm.matrix); im.setColorAt(i, f[4] < 0 ? deepPal : pal[f[4]]);
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      g.add(im);

      if (o.obstacle !== false) addCircleObstacle(x, z, Ht * 0.08 + 0.25, 0.35);
      if (o.ao !== false) ao(par, x, z, Ht * 0.48, Ht * 0.48, y + 0.018);

      const tr = { g, im, H: Ht, x, z, ph: R0() * 6.28, shake: 0 };
      S.trees.push(tr);
      S.clickables.push({ mesh: im, onClick: (hitPt) => { spawnPetalBurst(hitPt || V(x, y + Ht * 0.72, z), palHex, 26); tr.shake = 1.0; if (global.SYD_AUDIO) global.SYD_AUDIO.chime(); } });
      return tr;
    };

    // ===== 中远景林带（纯细叶簇 56 簇/棵，零球体填充，2 次 drawcall） =====
    const addMidgroundTreeRing = (par, spots, palHex, seed) => {
      if (!spots || !spots.length) return;
      const R0 = makeRng(seed || 888), A = { P: [], N: [], I: [], vc: 0 }, localFL = [];
      const tp = [V(0, -0.1, 0), V(0.18, 1.5, -0.12), V(-0.14, 3.2, 0.16), V(0.08, 4.6, -0.05)];
      const trunk = tubeInto(A, tp, 0.28, 0.11, 6, 4);
      // 树冠中心 6 簇深色细叶
      for (let k = 0; k < 6; k++) localFL.push([0.08 + (R0() - 0.5) * 1.4, 5.1 + (R0() - 0.4) * 0.9, -0.05 + (R0() - 0.5) * 1.4, 0.78 + R0() * 0.26]);
      for (let i = 0; i < 5; i++) {
        const p0 = trunk.getPoint(0.52 + (i / 5) * 0.38), ang = (i / 5) * PI * 2 + 0.3;
        const dx = Math.cos(ang), dz = Math.sin(ang);
        const lb = tubeInto(A, [p0, V(p0.x + dx * 1.15, p0.y + 0.85, p0.z + dz * 1.15), V(p0.x + dx * 2.15, p0.y + 1.58, p0.z + dz * 2.15)], 0.11, 0.04, 4, 4);
        for (let j = 0; j < 2; j++) {
          const so = lb.getPoint(0.45 + j * 0.48), sa = ang + (j ? 0.65 : -0.65);
          const sb = tubeInto(A, [so, V(so.x + Math.cos(sa) * 1.1, so.y + 0.68, so.z + Math.sin(sa) * 1.1)], 0.045, 0.02, 2, 3);
          const tip = sb.getPoint(1.0);
          for (let k = 0; k < 5; k++) localFL.push([tip.x + (R0() - 0.5) * 1.45, tip.y + (R0() - 0.38) * 0.95, tip.z + (R0() - 0.5) * 1.45, 0.68 + R0() * 0.28]);
        }
      }
      const trunkGeo = new T.BufferGeometry();
      trunkGeo.setAttribute('position', new T.Float32BufferAttribute(A.P, 3));
      trunkGeo.setAttribute('normal', new T.Float32BufferAttribute(A.N, 3));
      trunkGeo.setIndex(A.I);

      const nTrees = spots.length;
      const pal = palHex.map((c) => new T.Color(c));
      const trunkIM = new T.InstancedMesh(trunkGeo, barkMat, nTrees);
      const crownIM = new T.InstancedMesh(MID_BLOSSOM_GEO, toon(0xffffff, { side: T.DoubleSide }), nTrees * localFL.length);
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
      trunkIM.boundingSphere = new T.Sphere(V(0, 3, 0), 85); crownIM.boundingSphere = new T.Sphere(V(0, 5, 0), 85); trunkIM.frustumCulled = true; crownIM.frustumCulled = true;
      par.add(trunkIM); par.add(crownIM);
    };

    // ===== 锯齿枝杈精模松树（保留 v7 精模） =====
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
      [trunkIM, c1IM, c2IM, snowIM].forEach((m) => { if (m) { m.instanceMatrix.needsUpdate = true; m.boundingSphere = new T.Sphere(V(0, 4, 0), 85); m.frustumCulled = true; par.add(m); } });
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
      trunkIM.boundingSphere = new T.Sphere(V(0, 3, 0), 88); leafIM.boundingSphere = new T.Sphere(V(0, 5, 0), 88); trunkIM.frustumCulled = true; leafIM.frustumCulled = true;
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
      addLampPool(par, x, (y || 0) + 0.025, z, noLight ? 2.1 : 2.6, 0xffcf78, noLight ? 0.34 : 0.42);
      return g;
    };

    // ===== 分支 2（2.1A）：玻璃海物理水深衰减海水 Shader（近岸 0-6m 极清透、6-16m 翡翠绿、16m+ 深海蓝） =====
    const mkCoastOcean = (opts) => {
      const uTime = { value: 0 }, uCam = { value: S.cam.position };
      const uSunDir = { value: new T.Vector3(0.5, 0.75, 0.4) }, uSunCol = { value: new T.Color(1.0, 0.95, 0.82) };
      const uSkyA = { value: new T.Color(0x9bd6fa) }, uSkyB = { value: new T.Color(0x3a88d8) };
      const uShallow = { value: new T.Color(opts.shallow || 0x8ef7ee) }, uMid = { value: new T.Color(opts.mid || 0x1ab8d4) }, uDeep = { value: new T.Color(opts.deep || 0x0a5394) };
      const uNight = { value: 0 }, uShoreZ = { value: opts.shoreZ !== undefined ? opts.shoreZ : 2.8 };

      const mat = new T.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { uTime, uCam, uSunDir, uSunCol, uSkyA, uSkyB, uShallow, uMid, uDeep, uNight, uShoreZ },
        vertexShader: `
          uniform float uTime, uShoreZ;
          varying vec3 vW; varying vec3 vN; varying float vDist; varying float vCrest;
          void gerstner(vec2 pos, float t, float dist, out vec3 disp, out vec3 norm, out float crest){
            float shoal = smoothstep(-0.4, 5.0, dist);
            float steepBoost = 1.0 + (1.0 - smoothstep(1.8, 18.0, dist)) * 0.42;
            disp = vec3(0.0); vec3 tang = vec3(1.0, 0.0, 0.0); vec3 bino = vec3(0.0, 0.0, 1.0); crest = 0.0;
            vec2 d1 = normalize(vec2(0.14, -0.99)); float k1 = 0.42, a1 = 0.19 * shoal * steepBoost, p1 = dot(d1, pos) * k1 + t * 1.9;
            disp.xz += d1 * (0.45 * a1 * cos(p1)); disp.y += a1 * sin(p1);
            tang += vec3(-d1.x * d1.x * k1 * a1 * sin(p1), d1.x * k1 * a1 * cos(p1), -d1.x * d1.y * k1 * a1 * sin(p1));
            bino += vec3(-d1.x * d1.y * k1 * a1 * sin(p1), d1.y * k1 * a1 * cos(p1), -d1.y * d1.y * k1 * a1 * sin(p1));
            crest += sin(p1) * 0.55;
            vec2 d2 = normalize(vec2(-0.34, -0.94)); float k2 = 0.68, a2 = 0.11 * shoal * steepBoost, p2 = dot(d2, pos) * k2 + t * 2.4;
            disp.xz += d2 * (0.4 * a2 * cos(p2)); disp.y += a2 * sin(p2);
            tang += vec3(-d2.x * d2.x * k2 * a2 * sin(p2), d2.x * k2 * a2 * cos(p2), -d2.x * d2.y * k2 * a2 * sin(p2));
            bino += vec3(-d2.x * d2.y * k2 * a2 * sin(p2), d2.y * k2 * a2 * cos(p2), -d2.y * d2.y * k2 * a2 * sin(p2));
            crest += sin(p2) * 0.35;
            vec2 d3 = normalize(vec2(0.26, -0.96)); float k3 = 1.15, a3 = 0.055 * shoal, p3 = dot(d3, pos) * k3 + t * 3.0;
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
            float n1 = vnoise(p * 2.1 + vec2(t * 0.35, -t * 0.55));
            float n2 = vnoise(p * 4.8 - vec2(t * 0.45, t * 0.65));
            return smoothstep(0.66, 0.95, (1.0 - abs(n1 * 2.0 - 1.0)) * 0.72 + n2 * 0.38);
          }
          void main(){
            if (vDist < -0.15) discard;
            vec2 p = vW.xz;
            vec2 r1 = vec2(sin(p.x * 1.6 + uTime * 1.5) + cos(p.y * 1.4 - uTime * 1.2) * 0.6, cos(p.y * 1.9 - uTime * 1.7) + sin(p.x * 1.1 + uTime * 1.3) * 0.5) * 0.13;
            vec2 r2 = vec2(sin(p.x * 4.5 - uTime * 2.4 + p.y * 1.5), cos(p.y * 4.9 + uTime * 2.1 - p.x * 1.3)) * 0.07;
            vec3 N = normalize(vN + vec3(-(r1.x + r2.x), 0.0, -(r1.y + r2.y)));
            vec3 V = normalize(uCam - vW), L = normalize(uSunDir);
            float ndv = max(dot(N, V), 0.0);
            // 物理菲涅尔：俯视看海底极清透，平视反射蓝天
            float fres = 0.03 + 0.88 * pow(1.0 - ndv, 4.2);
            vec3 Rf = reflect(-V, N);
            vec3 sky = mix(uSkyA, uSkyB, clamp(Rf.y * 1.45, 0.0, 1.0));
            float sparkleNoise = vnoise(p * 4.2 + vec2(uTime * 1.4, -uTime * 1.8));
            float specCore = pow(max(dot(Rf, L), 0.0), 180.0) * 2.4;
            float specGlint = pow(max(dot(Rf, L), 0.0), 38.0) * smoothstep(0.48, 0.9, sparkleNoise) * 0.9;

            // 分层玻璃海水色：0-6m 清澈浅青 -> 6-16m 通透翡翠 -> 16m+ 深海蓝
            vec3 base = mix(uShallow, uMid, smoothstep(1.5, 11.5, vDist));
            base = mix(base, uDeep, smoothstep(12.0, 34.0, vDist));
            float sss = clamp(vCrest, 0.0, 1.0) * (0.45 + 0.55 * max(dot(V, -L), 0.0));
            base += vec3(0.06, 0.52, 0.48) * sss * (1.0 - uNight * 0.82);

            // 收薄细腻蕾丝白沫，绝不糊住清澈海底
            float cell = cellFoam(p, uTime);
            float nearShore = (1.0 - smoothstep(0.0, 4.2, vDist)) * smoothstep(-0.1, 0.25, vDist);
            float surfLine = smoothstep(0.68, 0.96, sin(vDist * 1.6 + uTime * 2.2 + sin(p.x * 0.32) * 1.4)) * nearShore * (0.45 + 0.55 * cell);
            float swashLace = (1.0 - smoothstep(-0.08, 0.85, vDist)) * smoothstep(-0.15, 0.1, vDist) * (0.48 + 0.52 * cell);
            float whitecap = smoothstep(0.72, 0.98, vCrest) * smoothstep(0.60, 0.90, cell) * smoothstep(4.0, 16.0, vDist) * 0.55;
            float totalFoam = clamp(surfLine * 0.72 + swashLace * 0.82 + whitecap, 0.0, 0.92);

            base = mix(base, base * vec3(0.28, 0.36, 0.62), uNight);
            vec3 col = mix(base, sky, fres * 0.72) + (specCore + specGlint) * uSunCol;
            col = mix(col, vec3(0.98, 0.99, 1.0) * (1.0 - uNight * 0.4), totalFoam);

            // Beer-Lambert 风格水深透明度衰减：近岸 0-6m 保持 0.14~0.44 极透，中海 0.44~0.82，远海 0.95
            float depthAlpha = mix(0.14, 0.44, smoothstep(0.0, 6.2, vDist));
            depthAlpha = mix(depthAlpha, 0.80, smoothstep(6.2, 16.5, vDist));
            depthAlpha = mix(depthAlpha, 0.95, smoothstep(16.5, 32.0, vDist));
            float edgeFeather = smoothstep(-0.15, 0.22, vDist);
            float alpha = clamp((depthAlpha + fres * 0.34 + totalFoam * 0.58) * edgeFeather, 0.0, 0.97);
            gl_FragColor = vec4(col, alpha);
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
            float bankMask = smoothstep(0.18, 0.92, edge) * (0.58 + 0.42 * sin(p.x * 0.55 + g1.x * 4.2));
            base = mix(base, uBankTint, bankMask * 0.54 * (1.0 - uNight * 0.52));
            // 溪心浅景倒影波带（树冠/桥影随水流微漾）
            float midRefl = smoothstep(0.45, 0.95, sin(p.x * 0.35 + g1.y * 3.5)) * (1.0 - edge) * 0.22;
            base = mix(base, uBankTint * 0.95, midRefl * (1.0 - uNight * 0.6));
            base += vec3(0.26, 0.32, 0.32) * smoothstep(0.62, 0.96, flow) * (1.0 - uNight * 0.65);
            base = mix(base, base * vec3(0.32, 0.38, 0.64), uNight);
            float edgeFoam = smoothstep(0.78, 0.96, edge) * (0.5 + 0.5 * sin(p.x * 3.0 - uTime * 2.6));
            vec3 col = mix(base, vec3(0.96, 0.99, 1.0), fres * 0.44 + edgeFoam * 0.52) + vec3(1.0, 0.96, 0.85) * spec * (1.0 - uNight * 0.5);
            // 更通透的溪水，让水底焦散、卵石与游动锦鲤清晰可见
            float alpha = mix(0.36, 0.64, 1.0 - edge * 0.5) * smoothstep(1.0, 0.86, edge);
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



    // ===== 动漫风精雕手办级场景人物（圆润肩颈 + 分层发型 + 立体眉眼腮红 + 关节屈膝 + 曲线漫步与驻足张望） =====
    const npcHeadGeo = (() => {
      const pts = [];
      for (let i = 0; i <= 14; i++) {
        const u = i / 14, ang = u * PI;
        const r = Math.sin(u * PI) * (0.165 + 0.022 * Math.sin(Math.pow(u, 0.72) * PI));
        pts.push(new T.Vector2(Math.max(0.002, r), -Math.cos(ang) * 0.175));
      }
      const g = new T.LatheGeometry(pts, 18); g.scale(1.04, 1.0, 0.96); g.computeVertexNormals(); return g;
    })();
    const npcDressGeo = (() => {
      // 圆润双肩 + 微收腰 + 优雅微张裙摆（彻底告别尖顶圆锥！）
      const pts = [
        new T.Vector2(0.002, 0.34), new T.Vector2(0.068, 0.335), new T.Vector2(0.145, 0.295),
        new T.Vector2(0.155, 0.21), new T.Vector2(0.125, 0.07), new T.Vector2(0.165, -0.08),
        new T.Vector2(0.225, -0.26), new T.Vector2(0.245, -0.34), new T.Vector2(0.002, -0.34)
      ];
      const g = new T.LatheGeometry(pts, 16); g.scale(1.0, 1.0, 0.84); g.computeVertexNormals(); return g;
    })();
    const npcJacketGeo = (() => {
      // 圆润肩颈 + 休闲外套/毛衣躯干
      const pts = [
        new T.Vector2(0.002, 0.26), new T.Vector2(0.072, 0.255), new T.Vector2(0.168, 0.215),
        new T.Vector2(0.172, 0.11), new T.Vector2(0.152, -0.06), new T.Vector2(0.162, -0.23),
        new T.Vector2(0.145, -0.26), new T.Vector2(0.002, -0.26)
      ];
      const g = new T.LatheGeometry(pts, 16); g.scale(1.0, 1.0, 0.78); g.computeVertexNormals(); return g;
    })();

    const mkNPC = (par, o) => {
      o = o || {};
      const g = new T.Group();
      const sc = o.scale || 0.94;
      const skinM = toon(o.skin || 0xfde2cc, { rim: true });
      const hairM = toon(o.hair || 0x3b2c26, { rim: true });
      const topM = toon(o.top || 0x5c80bc, { rim: true });
      const collarM = toon(o.collar || 0xfffaf2);
      const botM = toon(o.bot || 0x3b4252, { rim: true });
      const shoeM = toon(o.shoe || 0x362a24, { rim: true });
      const soleM = toon(0xf5f0e8);
      const scleraM = basic(0xfffdf8), irisM = basic(0x231713), catchM = basic(0xffffff);
      const blushM = new T.MeshBasicMaterial({ map: blushTex, transparent: true, depthWrite: false });

      const bodyRoot = new T.Group(); g.add(bodyRoot);

      // 1. 雕塑级躯干 + 精致脖子与衣领
      const isDress = o.outfit === 'dress' || o.outfit === 'kimono';
      const torso = new T.Group(); torso.position.set(0, 0.94, 0); bodyRoot.add(torso);
      const tMesh = new T.Mesh(isDress ? npcDressGeo : npcJacketGeo, topM);
      tMesh.position.y = isDress ? -0.02 : 0.02; tMesh.castShadow = true; tMesh.receiveShadow = true; torso.add(tMesh);

      // 脖子与衣领过渡
      cyl(torso, skinM, 0, 0.30, 0, 0.056, 0.12, true);
      const colRing = new T.Mesh(new T.TorusGeometry(0.082, 0.024, 7, 14), o.outfit === 'kimono' ? collarM : (o.scarf ? toon(o.scarf, { rim: true }) : collarM));
      colRing.rotation.x = PI / 2; colRing.position.y = 0.27; torso.add(colRing);

      if (o.outfit === 'kimono') {
        const obiM = toon(o.obi || 0xe85d75, { rim: true });
        const obi = new T.Mesh(new T.CylinderGeometry(0.145, 0.152, 0.14, 14), obiM);
        obi.scale.set(1.0, 1.0, 0.86); obi.position.y = 0.02; torso.add(obi);
        bx(torso, obiM, 0, 0.03, -0.145, 0.17, 0.13, 0.08, true);
      } else if (o.outfit === 'dress') {
        const beltM = toon(o.obi || 0xfff5e4);
        const belt = new T.Mesh(new T.TorusGeometry(0.126, 0.022, 6, 16), beltM);
        belt.rotation.x = PI / 2; belt.scale.set(1.0, 0.86, 1.0); belt.position.y = 0.05; torso.add(belt);
      } else {
        // 外套门襟与小纽扣
        bx(torso, collarM, 0, 0.02, 0.13, 0.042, 0.42, 0.02, false);
        for (const by of [0.14, 0.03, -0.08]) ball(torso, shoeM, 0, by, 0.142, 0.012, false);
        if (o.scarf) {
          bx(torso, toon(o.scarf, { rim: true }), 0.07, 0.16, 0.14, 0.065, 0.22, 0.032, true).rotation.z = -0.12;
        }
        if (o.backpack) {
          const bp = bx(torso, toon(0xb56d3b, { rim: true }), 0, 0.02, -0.165, 0.23, 0.30, 0.13, true);
          bx(torso, toon(0x8c5228), 0, 0.11, -0.225, 0.19, 0.08, 0.03, false);
        }
      }

      // 2. 雕塑头部 + 立体五官 + 精致分层动漫发型
      const headG = new T.Group(); headG.position.set(0, 0.44, 0); torso.add(headG);
      const hd = new T.Mesh(npcHeadGeo, skinM); hd.castShadow = true; hd.receiveShadow = true; headG.add(hd);
      // 小耳朵
      for (const sx of [-1, 1]) ball(headG, skinM, sx * 0.168, -0.015, 0, 0.034, false);

      // 立体眼睛（眼白 + 深色虹膜 + 珍珠高光 + 腮红 + 浅笑弧）
      for (const sx of [-1, 1]) {
        const ew = new T.Group(); ew.position.set(sx * 0.064, -0.006, 0.152); ew.rotation.y = sx * 0.22; headG.add(ew);
        const scl = ball(ew, scleraM, 0, 0, 0, 1, false); scl.scale.set(0.032, 0.036, 0.018);
        const irs = ball(ew, irisM, 0, -0.002, 0.012, 1, false); irs.scale.set(0.024, 0.028, 0.014);
        ball(ew, catchM, -0.008, 0.011, 0.023, 0.007, false);
        const bl = new T.Mesh(new T.PlaneGeometry(0.072, 0.044), blushM);
        bl.position.set(sx * 0.098, -0.048, 0.148); bl.rotation.y = sx * 0.42; headG.add(bl);
      }
      const smC = new T.CatmullRomCurve3([V(-0.028, -0.064, 0.156), V(0, -0.074, 0.162), V(0.028, -0.064, 0.156)]);
      headG.add(new T.Mesh(new T.TubeGeometry(smC, 6, 0.005, 5, false), toon(0xb56b5e)));

      // 立体发型：主发冠 + 前额错落刘海 + 两侧贴颊鬓发 + 圆润后发/丸子头/帽子
      const hrTop = ball(headG, hairM, 0, 0.042, -0.022, 1, true); hrTop.scale.set(0.186, 0.172, 0.184);
      for (const [bx0, by0, bz0, brx, bry, rz] of [
        [-0.088, 0.085, 0.125, 0.055, 0.068, 0.28], [0, 0.102, 0.142, 0.062, 0.058, 0], [0.088, 0.085, 0.125, 0.055, 0.068, -0.28],
        [-0.145, -0.02, 0.065, 0.046, 0.11, 0.12], [0.145, -0.02, 0.065, 0.046, 0.11, -0.12]
      ]) {
        const b = ball(headG, hairM, bx0, by0, bz0, 1, false); b.scale.set(brx, bry, 0.052); b.rotation.z = rz;
      }
      if (o.hairStyle === 'bun') {
        ball(headG, hairM, 0, 0.175, -0.11, 0.078, true);
        const tie = new T.Mesh(new T.TorusGeometry(0.052, 0.015, 6, 12), toon(o.obi || 0xff8fab));
        tie.position.set(0, 0.152, -0.092); tie.rotation.x = 0.8; headG.add(tie);
      } else if (o.hairStyle === 'long') {
        // 圆润分层长发束（彻底取代方盒子！）
        for (const [hx, hz, hr] of [[-0.095, -0.105, 0.072], [0, -0.125, 0.082], [0.095, -0.105, 0.072]]) {
          const st = ball(headG, hairM, hx, -0.115, hz, 1, true); st.scale.set(hr, 0.185, 0.068);
        }
      } else if (o.hairStyle === 'hat' || o.hairStyle === 'beanie') {
        const hCol = toon(o.hatCol || 0xd96b52, { rim: true });
        if (o.hairStyle === 'beanie') {
          const bn = ball(headG, hCol, 0, 0.095, -0.01, 1, true); bn.scale.set(0.192, 0.155, 0.192);
          const cuff = new T.Mesh(new T.TorusGeometry(0.172, 0.032, 7, 16), hCol); cuff.rotation.x = PI / 2; cuff.position.y = 0.065; headG.add(cuff);
          ball(headG, toon(0xfffaf0), 0, 0.255, -0.01, 0.048, false);
        } else {
          cyl(headG, hCol, 0, 0.125, 0, 0.285, 0.028, true);
          cyl(headG, hCol, 0, 0.185, 0, 0.162, 0.115, true);
          const rib = new T.Mesh(new T.TorusGeometry(0.164, 0.014, 6, 16), toon(0x3b2c26)); rib.rotation.x = PI / 2; rib.position.y = 0.145; headG.add(rib);
        }
      }

      // 3. 无缝衔接两段式手臂（圆润肩帽 + 上臂 + 手肘关节 + 前臂 + 小手）
      const mkArm = (side) => {
        const shP = new T.Group(); shP.position.set(side * 0.168, 0.20, 0); torso.add(shP);
        ball(shP, topM, 0, 0, 0, 0.056, true);
        const up = new T.Mesh(new T.CylinderGeometry(0.048, 0.042, 0.17, 10), topM); up.position.y = -0.085; up.castShadow = true; shP.add(up);
        const elP = new T.Group(); elP.position.y = -0.17; shP.add(elP);
        ball(elP, topM, 0, 0, 0, 0.040, false);
        const lo = new T.Mesh(new T.CylinderGeometry(0.040, 0.034, 0.16, 10), topM); lo.position.y = -0.08; lo.castShadow = true; elP.add(lo);
        ball(elP, skinM, 0, -0.17, 0, 0.038, false);
        return { sh: shP, el: elP };
      };
      const armL = mkArm(-1), armR = mkArm(1);

      let flashSp = null;
      if (o.prop === 'bag') {
        const bagG = new T.Group(); bagG.position.set(0.02, -0.22, 0.02); armR.el.add(bagG);
        bx(bagG, toon(o.bagCol || 0xe89c54, { rim: true }), 0, -0.08, 0, 0.15, 0.18, 0.07, true);
        const bH = new T.Mesh(new T.TorusGeometry(0.045, 0.01, 5, 10, PI), toon(0x7c5334)); bH.position.y = 0.02; bagG.add(bH);
      } else if (o.prop === 'coffee') {
        cyl(armR.el, toon(0xfffaf0), 0, -0.17, 0.055, 0.034, 0.10, false);
        cyl(armR.el, toon(0xb57b48), 0, -0.17, 0.055, 0.036, 0.04, false);
        armR.sh.rotation.x = -0.45; armR.el.rotation.x = -0.85;
      } else if (o.prop === 'camera') {
        bx(armR.el, toon(0x282832), -0.14, -0.16, 0.08, 0.13, 0.085, 0.065, false);
        cyl(armR.el, S.silverM, -0.14, -0.16, 0.13, 0.028, 0.04, false).rotation.x = PI / 2;
        flashSp = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
        flashSp.position.set(-0.14, -0.14, 0.18); flashSp.scale.set(0.55, 0.55, 1); armR.el.add(flashSp);
        armR.sh.rotation.x = -0.95; armR.el.rotation.x = -0.75; armL.sh.rotation.x = -0.88; armL.el.rotation.x = -0.72;
      } else if (o.prop === 'rod') {
        cyl(armR.el, toon(0x6b4c35), 0, -0.16, 0.72, 0.014, 1.55, false).rotation.x = PI / 2 - 0.32;
        armR.sh.rotation.x = -0.48; armR.el.rotation.x = -0.42;
      }

      // 4. 两段式屈膝双腿（大腿 + 膝盖关节 + 小腿 + 圆润小皮鞋配白鞋底）
      const mkLeg = (side) => {
        const hip = new T.Group(); hip.position.set(side * 0.082, 0.65, 0); bodyRoot.add(hip);
        const legM = isDress ? skinM : botM;
        const th = new T.Mesh(new T.CylinderGeometry(0.056, 0.046, 0.28, 10), isDress ? botM : botM); th.position.y = -0.14; th.castShadow = true; hip.add(th);
        const kn = new T.Group(); kn.position.y = -0.28; hip.add(kn);
        const shn = new T.Mesh(new T.CylinderGeometry(0.044, 0.038, 0.28, 10), legM); shn.position.y = -0.14; shn.castShadow = true; kn.add(shn);
        const shoe = ball(kn, shoeM, 0, -0.295, 0.025, 1, true); shoe.scale.set(0.048, 0.042, 0.088);
        bx(kn, soleM, 0, -0.33, 0.025, 0.088, 0.018, 0.16, false);
        return { hip, kn };
      };
      const legL = mkLeg(-1), legR = mkLeg(1);

      g.scale.setScalar(sc);
      const gh = o.getH || S.getGroundH || (() => 0);
      const x0 = o.x || 0, z0 = o.z || 0;
      const y0 = o.y !== undefined ? o.y : gh(x0, z0);
      g.position.set(x0, y0, z0);
      if (o.rotY !== undefined) g.rotation.y = o.rotY;
      par.add(g);

      if (o.mode === 'sit') {
        // 自然 90° 屈膝坐姿（告别僵直伸腿！）
        legL.hip.rotation.x = -1.42; legR.hip.rotation.x = -1.42;
        legL.kn.rotation.x = 1.32; legR.kn.rotation.x = 1.32;
        bodyRoot.position.y = -0.14;
      }

      // 5. 平滑 Catmull-Rom 曲线轨迹 + 自然停驻张望状态机
      const ph = o.ph || (x0 * 1.7 + z0 * 2.3);
      let curve = null, curveLen = 1, u = o.u0 || 0, curSpd = o.speed || 1.05;
      const maxSpd = o.speed || 1.05;
      if (o.mode === 'walk' && o.path && o.path.length >= 2) {
        const pts = o.path.map((p) => V(p[0], 0, p[1]));
        // 若首尾相同则去重以防 CatmullRom 尖点
        if (pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 0.2) pts.pop();
        if (pts.length === 2) {
          const mid = pts[0].clone().lerp(pts[1], 0.5);
          const dir = pts[1].clone().sub(pts[0]), perp = V(-dir.z, 0, dir.x).normalize().multiplyScalar(0.55);
          curve = new T.CatmullRomCurve3([pts[0], mid.clone().add(perp), pts[1], mid.clone().sub(perp)], true, 'catmullrom', 0.5);
        } else {
          curve = new T.CatmullRomCurve3(pts, true, 'catmullrom', 0.45);
        }
        curveLen = Math.max(1, curve.getLength());
      }

      let walkTimer = 4.5 + (Math.abs(Math.sin(ph)) * 5.0), pauseTimer = 0, lookDir = 1, gaitPhase = ph;
      const tmpPt = new T.Vector3(), tmpTan = new T.Vector3();

      S.anim.push((dt, t) => {
        if (o.mode === 'walk' && curve) {
          if (pauseTimer > 0) {
            pauseTimer -= dt;
            curSpd += (0 - curSpd) * Math.min(1, dt * 4.5);
          } else {
            walkTimer -= dt;
            curSpd += (maxSpd - curSpd) * Math.min(1, dt * 3.5);
            if (walkTimer <= 0) {
              pauseTimer = 2.2 + (Math.abs(Math.cos(t + ph)) * 2.4);
              walkTimer = 5.5 + (Math.abs(Math.sin(t * 1.3 + ph)) * 5.5);
              lookDir = Math.sin(t * 3.1 + ph) >= 0 ? 1 : -1;
            }
          }
          const spdRatio = curSpd / Math.max(0.1, maxSpd);
          u = (u + (curSpd * dt) / curveLen) % 1;
          curve.getPointAt(u, tmpPt); curve.getTangentAt(u, tmpTan);
          g.position.set(tmpPt.x, o.y !== undefined ? o.y : gh(tmpPt.x, tmpPt.z), tmpPt.z);

          const wantY = Math.atan2(tmpTan.x, tmpTan.z);
          let diff = wantY - g.rotation.y;
          while (diff > PI) diff -= PI * 2; while (diff < -PI) diff += PI * 2;
          g.rotation.y += diff * Math.min(1, dt * 6.5);

          gaitPhase += dt * (2.5 + 5.2 * spdRatio);
          const sw = Math.sin(gaitPhase) * spdRatio, cs = Math.cos(gaitPhase) * spdRatio;
          // 拟真屈膝步态 + 迈步躯干弹跳 + 轻微扭肩
          legL.hip.rotation.x = sw * 0.48;
          legR.hip.rotation.x = -sw * 0.48;
          legL.kn.rotation.x = Math.max(0, -cs) * 0.52 * spdRatio;
          legR.kn.rotation.x = Math.max(0, cs) * 0.52 * spdRatio;
          if (o.prop !== 'coffee' && o.prop !== 'camera') {
            armL.sh.rotation.x = -sw * 0.36; armL.el.rotation.x = -0.18 - Math.max(0, sw) * 0.28;
            armR.sh.rotation.x = sw * 0.36;  armR.el.rotation.x = -0.18 - Math.max(0, -sw) * 0.28;
          }
          torso.position.y = 0.94 + Math.abs(sw) * 0.032 + Math.sin(t * 2.2 + ph) * 0.008;
          torso.rotation.y = sw * 0.08;
          torso.rotation.z = -sw * 0.03;
          // 停驻时自然转头左顾右盼欣赏街景/橱窗
          const wantHeadY = pauseTimer > 0 ? lookDir * (0.48 + Math.sin(t * 1.4 + ph) * 0.22) : Math.sin(t * 0.8 + ph) * 0.14;
          headG.rotation.y += (wantHeadY - headG.rotation.y) * Math.min(1, dt * 4.5);
        } else if (o.mode === 'sit') {
          headG.rotation.y = Math.sin(t * 0.85 + ph) * 0.26;
          torso.position.y = 0.94 + Math.sin(t * 1.8 + ph) * 0.008;
          if (o.prop === 'coffee') {
            const sip = Math.pow(Math.max(0, Math.sin(t * 0.65 + ph)), 6);
            armR.sh.rotation.x = -0.45 - sip * 0.52; armR.el.rotation.x = -0.85 - sip * 0.35;
          } else {
            armL.el.rotation.x = -0.45 + Math.sin(t * 1.3 + ph) * 0.1;
            armR.el.rotation.x = -0.45 + Math.cos(t * 1.1 + ph) * 0.1;
          }
        } else if (o.mode === 'photo') {
          const snap = (t * 0.28 + ph) % 1;
          headG.rotation.x = -0.18 + Math.sin(t * 0.9 + ph) * 0.08;
          headG.rotation.y = Math.sin(t * 0.65 + ph) * 0.30;
          if (flashSp) flashSp.material.opacity = snap < 0.04 ? (1 - snap / 0.04) * 0.95 : 0;
        } else {
          headG.rotation.y = Math.sin(t * 0.95 + ph) * 0.28;
          torso.position.y = 0.94 + Math.sin(t * 2.0 + ph) * 0.009;
          if (o.wave) {
            armL.sh.rotation.z = -2.35 + Math.sin(t * 5.0 + ph) * 0.25;
            armL.el.rotation.z = -0.35 + Math.sin(t * 5.0 + ph) * 0.18;
          } else {
            armL.el.rotation.x = -0.16; armR.el.rotation.x = -0.16;
          }
        }
      });
      return g;
    };

    // 路人牵着的迷你小柴犬（同步平滑曲线轨道与欢快小跑）
    const mkCuteDog = (par, path, yFixed, speed) => {
      const dg = new T.Group(), fur = toon(0xe6a15c, { rim: true }), cream = toon(0xfff2dc);
      const b = ball(dg, fur, 0, 0.24, 0, 1, true); b.scale.set(0.14, 0.13, 0.22);
      ball(dg, fur, 0, 0.36, 0.20, 0.12, true);
      ball(dg, cream, 0, 0.33, 0.29, 0.065, false);
      for (const sx of [-0.07, 0.07]) cone(dg, fur, sx, 0.47, 0.18, 0.038, 0.09, false);
      const tail = ball(dg, fur, 0, 0.34, -0.22, 0.055, false);
      const dLegs = [];
      for (const [lx, lz] of [[-0.07, 0.11], [0.07, 0.11], [-0.07, -0.11], [0.07, -0.11]]) {
        const lp = new T.Group(); lp.position.set(lx, 0.20, lz); dg.add(lp);
        cyl(lp, fur, 0, -0.09, 0, 0.026, 0.18, true); dLegs.push(lp);
      }
      par.add(dg);
      const pts = path.map((p) => V(p[0], 0, p[1]));
      if (pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 0.2) pts.pop();
      const curve = new T.CatmullRomCurve3(pts, true, 'catmullrom', 0.45);
      const cLen = Math.max(1, curve.getLength());
      let u = 0.04;
      const tp = new T.Vector3(), tt = new T.Vector3();
      S.anim.push((dt, t) => {
        u = (u + ((speed || 1.02) * dt) / cLen) % 1;
        curve.getPointAt(u, tp); curve.getTangentAt(u, tt);
        dg.position.set(tp.x, (yFixed !== undefined ? yFixed : 0) + Math.abs(Math.sin(t * 11)) * 0.035, tp.z);
        const wantY = Math.atan2(tt.x, tt.z);
        let diff = wantY - dg.rotation.y;
        while (diff > PI) diff -= PI * 2; while (diff < -PI) diff += PI * 2;
        dg.rotation.y += diff * Math.min(1, dt * 8);
        dLegs.forEach((lp, i) => { lp.rotation.x = Math.sin(t * 13 + (i % 2 ? PI : 0)) * 0.5; });
        tail.position.x = Math.sin(t * 14) * 0.035;
      });
      return dg;
    };

    // ===== 轻量级天气系统（晴 / 雨 / 雾 / 暴雪，纯实例化 + 零贴图） =====
    const initWeather = () => {
      S.weather = S.weather || 'clear';
      S.weatherFogMul = 1.0;
      const isSnowScene = S.key === 'snow';
      const RAIN_N = 180, RIP_N = 28;
      const rainGeo = new T.BoxGeometry(0.018, 0.62, 0.018);
      const rainMat = basic(isSnowScene ? 0xffffff : 0xd8ecff, { transparent: true, opacity: isSnowScene ? 0.85 : 0.46 });
      const rainIM = new T.InstancedMesh(isSnowScene ? new T.SphereGeometry(0.068, 6, 5) : rainGeo, rainMat, RAIN_N);
      rainIM.frustumCulled = false; rainIM.visible = false; S.scene.add(rainIM);

      const rDrops = [], Rw = makeRng(4242);
      for (let i = 0; i < RAIN_N; i++) {
        rDrops.push({ x: (Rw() - 0.5) * 34, y: Rw() * 14, z: (Rw() - 0.5) * 34, sp: isSnowScene ? (1.1 + Rw() * 0.9) : (13.5 + Rw() * 5.5), ph: Rw() * 6.28 });
      }

      // 雨滴落地/水面扩散涟漪环
      let ripIM = null, rips = [];
      if (!isSnowScene) {
        const rrGeo = new T.RingGeometry(0.12, 0.16, 16); rrGeo.rotateX(-PI / 2);
        ripIM = new T.InstancedMesh(rrGeo, basic(0xe6f4ff, { transparent: true, opacity: 0.45, side: T.DoubleSide, depthWrite: false }), RIP_N);
        ripIM.frustumCulled = false; ripIM.visible = false; S.scene.add(ripIM);
        for (let i = 0; i < RIP_N; i++) rips.push({ x: (Rw() - 0.5) * 20, z: (Rw() - 0.5) * 20, u: Rw() });
      }

      S.setWeather = (mode) => {
        S.weather = mode || 'clear';
        const isRain = S.weather === 'rain';
        const isMist = S.weather === 'mist';
        rainIM.visible = isRain;
        if (ripIM) ripIM.visible = isRain;
        S.weatherFogMul = isMist ? 1.42 : (isRain ? 1.32 : 1.0);
        if (global.SYD_AUDIO && global.SYD_AUDIO.setWeather) global.SYD_AUDIO.setWeather(S.weather);
      };

      S.anim.push((dt, t) => {
        if (!rainIM.visible) return;
        const ghFn = S.getGroundH || (() => 0);
        for (let i = 0; i < RAIN_N; i++) {
          const d = rDrops[i];
          d.y -= d.sp * dt;
          if (isSnowScene) {
            d.x += Math.sin(t * 1.8 + d.ph) * 0.9 * dt;
            d.z += Math.cos(t * 1.4 + d.ph) * 0.7 * dt;
          } else {
            d.x += 1.4 * dt;
          }
          if (d.y < 0.05) { d.y = 11.5 + (i % 5) * 0.7; d.x = (Rw() - 0.5) * 34; d.z = (Rw() - 0.5) * 34; }
          dm.position.set(d.x, d.y, d.z);
          dm.rotation.set(0, 0, isSnowScene ? 0 : -0.10);
          dm.scale.setScalar(1);
          dm.updateMatrix();
          rainIM.setMatrixAt(i, dm.matrix);
        }
        rainIM.instanceMatrix.needsUpdate = true;
        if (ripIM && ripIM.visible) {
          for (let i = 0; i < RIP_N; i++) {
            const rp = rips[i];
            rp.u += dt * 1.55;
            if (rp.u >= 1) { rp.u = 0; rp.x = (Rw() - 0.5) * 18; rp.z = (Rw() - 0.5) * 18; }
            const sc = 0.25 + rp.u * 2.1;
            const py = Math.max(0.04, ghFn(rp.x, rp.z) + 0.04);
            dm.position.set(rp.x, py, rp.z); dm.rotation.set(0, 0, 0); dm.scale.set(sc, 1, sc); dm.updateMatrix();
            ripIM.setMatrixAt(i, dm.matrix);
          }
          ripIM.instanceMatrix.needsUpdate = true;
        }
      });
    };
    initWeather();

    // ===== 分支 3（3.1B + 3.2A）：双轨 GLB 专业入口 + Q 版盲盒手办级精雕康康（立体眼球/眼眶/睫毛/动态表情/绒毛微纹理/分瓣蹄） =====
    const createSheep3D = (cfg) => {
      const root = new T.Group(), bodyG = new T.Group(), procG = new T.Group();
      root.add(bodyG);
      bodyG.add(procG);

      const petCfg = (global.items && global.items.pet) || {};
      const spRaw = petCfg.species || 'sheep';
      const sp = ({ dog: 'shiba', duck: 'chick' })[spRaw] || spRaw;
      const DEF_COL = { cat: 0xf4a65e, shiba: 0xe3a15f, bunny: 0xf6f1ec, bear: 0xb88a64, panda: 0xf7f7f7, fox: 0xf2863a, penguin: 0x46567a, chick: 0xffd84d, hamster: 0xeab676, frog: 0x79cb6a, dino: 0x7cc8a5, sheep: 0xfdf9f0, pig: 0xf9aebb, owl: 0xb58b66, axolotl: 0xffb6ca, slime: 0x7fd6ff };
      const baseHex = DEF_COL[sp] || 0xfdf9f0;
      const mainC = petCfg.color ? new T.Color(petCfg.color) : new T.Color(baseHex);
      const hiC = mainC.clone().lerp(new T.Color(0xffffff), 0.45);
      const warmC = mainC.clone().lerp(new T.Color(0xdcc7ab), 0.34);
      const darkC = mainC.clone().multiplyScalar(0.55);

      const isSlime = sp === 'slime';
      const isSheep = sp === 'sheep';
      const mainM = isSlime
        ? metal(mainC, { transparent: true, opacity: 0.84, shininess: 145, specular: 0xffffff })
        : toon(mainC, isSheep ? { map: woolTex, worldTex: 1.8, rim: true } : { rim: true });
      const hiM = toon(hiC, isSheep ? { map: woolTex, worldTex: 1.8, rim: true } : { rim: true });
      const warmM = toon(warmC, isSheep ? { map: woolTex, worldTex: 1.8, rim: true } : { rim: true });
      const creamM = toon(0xfff5e4, { rim: true });
      const darkM = toon(sp === 'panda' ? 0x262630 : (isSheep ? 0x6f5346 : darkC), { rim: true });
      const hoofM = toon(isSheep ? 0x3b2a23 : (sp === 'penguin' || sp === 'chick' || sp === 'owl' ? 0xff9f43 : darkC), { rim: true });
      const earInM = toon(0xf6b2c0), noseM = toon(isSheep || sp === 'bunny' || sp === 'cat' || sp === 'hamster' ? 0xee9f98 : 0x2b1d18);
      const beakM = toon(0xffa43a, { rim: true });
      const blushM = new T.MeshBasicMaterial({ map: blushTex, transparent: true, depthWrite: false });
      const hatM = toon(0xffffff, { map: hatTex, rim: true }), hatGold = toon(0xffcf54);

      // ===== 1. 四肢关节 + 分瓣小蹄（Q 版手办精致比例） =====
      const legs = [];
      const isBird = sp === 'penguin' || sp === 'chick' || sp === 'owl';
      if (!isSlime) {
        const legPos = isBird ? [[-0.17, 0.28, 0.04], [0.17, 0.28, 0.04]] : [[-0.18, 0.34, 0.17], [0.18, 0.34, 0.17], [-0.18, 0.34, -0.18], [0.18, 0.34, -0.18]];
        const legMat = (isSheep || sp === 'panda') ? darkM : mainM;
        for (const [lx, ly, lz] of legPos) {
          const pivot = new T.Group(); pivot.position.set(lx, ly, lz); procG.add(pivot);
          if (!isBird) {
            // 精致大腿毛簇过渡 + 细润锥形小腿（严格按真实半径缩放）
            const thigh = ball(pivot, isSheep ? mainM : legMat, 0, -0.01, 0, 1, true);
            thigh.scale.set(0.086, 0.082, 0.086);
            const shin = new T.Mesh(new T.CylinderGeometry(0.064, 0.052, 0.22, 12), legMat);
            shin.position.set(0, -0.14, 0); shin.castShadow = true; pivot.add(shin);
            if (isSheep) {
              for (const side of [-0.026, 0.026]) {
                const toe = ball(pivot, hoofM, side, -0.265, 0.016, 1, true);
                toe.scale.set(0.032, 0.044, 0.058);
              }
            } else {
              const paw = ball(pivot, hoofM, 0, -0.26, 0.015, 1, true);
              paw.scale.set(0.070, 0.048, 0.082);
            }
          } else {
            const foot = ball(pivot, hoofM, 0, -0.20, 0.06, 1, true);
            foot.scale.set(0.11, 0.052, 0.15);
          }
          legs.push(pivot);
        }
      }

      // ===== 2. Q 版圆润手办躯干 + 康康分层羊毛 =====
      const core = ball(procG, mainM, 0, isSlime ? 0.42 : (isBird ? 0.51 : 0.56), -0.02, 1, true);
      core.scale.set(isSlime ? 0.46 : (isBird ? 0.38 : 0.37), isSlime ? 0.38 : (isBird ? 0.42 : 0.33), isSlime ? 0.46 : (isBird ? 0.36 : 0.41));
      addOutline(core, 0.026);

      if (isSheep) {
        // 胸前围领绒毛 + 分层云朵羊毛簇（外层亮奶白、中层暖米、下缘柔灰）
        const wMats = [mainM, hiM, warmM];
        const curls = [
          // 胸口蓬松围领
          [0, 0.54, 0.33, 0.21, 1], [-0.16, 0.56, 0.28, 0.19, 1], [0.16, 0.56, 0.28, 0.19, 1],
          [0, 0.44, 0.31, 0.17, 0],
          // 身体侧翼圆润云团
          [-0.30, 0.56, 0.12, 0.23, 0], [0.30, 0.56, 0.12, 0.23, 0],
          [-0.31, 0.54, -0.10, 0.24, 2], [0.31, 0.54, -0.10, 0.24, 2],
          [-0.22, 0.52, -0.27, 0.22, 2], [0.22, 0.52, -0.27, 0.22, 2],
          // 背脊高光绒团
          [0, 0.76, 0.10, 0.24, 1], [0, 0.77, -0.12, 0.25, 1],
          [-0.18, 0.72, 0.0, 0.21, 0], [0.18, 0.72, 0.0, 0.21, 0],
          [0, 0.60, -0.33, 0.24, 1]
        ];
        for (const [px, py, pz, pr, mi] of curls) {
          const cm = ball(procG, wMats[mi], px, py, pz, 1, true);
          cm.scale.set(pr, pr * 0.92, pr);
        }
      } else if (!isSlime) {
        const belly = ball(procG, creamM, 0, isBird ? 0.49 : 0.48, isBird ? 0.18 : 0.12, 1, false);
        belly.scale.set(0.25, isBird ? 0.32 : 0.21, 0.26);
        if (isBird) {
          for (const sx of [-1, 1]) {
            const wg = ball(procG, mainM, sx * 0.36, 0.52, -0.02, 1, true);
            wg.scale.set(0.09, 0.24, 0.18); wg.rotation.z = sx * 0.24;
          }
        }
      }

      // ===== 3. 尾巴 =====
      const tailPivot = new T.Group(); tailPivot.position.set(0, 0.54, -0.44); procG.add(tailPivot);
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
      } else if (isSheep) {
        // 蓬松绒球小尾
        ball(tailPivot, hiM, 0, 0.04, -0.05, 0.13, true);
        ball(tailPivot, mainM, 0.05, 0.0, -0.08, 0.085, true);
        ball(tailPivot, mainM, -0.05, 0.0, -0.08, 0.085, true);
      } else if (!isSlime && !isBird) {
        ball(tailPivot, sp === 'bunny' ? hiM : mainM, 0, 0.02, -0.06, 0.13, true);
      }

      // ===== 4. Q 版潮玩手办头身比（更大更圆润的脸颊曲面 + 额头层次刘海） =====
      const headG = new T.Group();
      headG.position.set(0, isSlime ? 0.45 : (isBird ? 0.88 : 0.75), isSlime ? 0.05 : (isBird ? 0.08 : 0.36));
      headG.scale.setScalar(isSheep ? 1.08 : 1.05);
      procG.add(headG);

      if (!isSlime) {
        const headMat = isSheep ? darkM : mainM;
        const headPts = [];
        for (let i = 0; i <= 16; i++) {
          const u = i / 16, ang = u * PI;
          // 下颊丰满圆润、额头微收的日系手办轮廓
          const cheek = Math.sin(u * PI) * (0.28 + 0.048 * Math.sin(Math.pow(u, 0.72) * PI));
          headPts.push(new T.Vector2(Math.max(0.002, cheek), -Math.cos(ang) * 0.275));
        }
        const headMesh = new T.Mesh(new T.LatheGeometry(headPts, 24), headMat);
        headMesh.scale.set(1.09, 1.0, 0.95); headMesh.castShadow = true; headMesh.receiveShadow = true; headG.add(headMesh);
        addOutline(headMesh, 0.024);

        if (isSheep) {
          // 柔和颊腮 + 多层次额头云朵刘海
          for (const sx of [-1, 1]) {
            const ch = ball(headG, darkM, sx * 0.16, -0.055, 0.19, 1, false);
            ch.scale.set(0.115, 0.092, 0.085);
          }
          const bangs = [
            [0, 0.255, 0.05, 0.175, hiM], [-0.145, 0.225, 0.045, 0.14, mainM], [0.145, 0.225, 0.045, 0.14, mainM],
            [-0.22, 0.155, 0.01, 0.11, warmM], [0.22, 0.155, 0.01, 0.11, warmM],
            [0, 0.22, -0.13, 0.17, mainM], [-0.13, 0.19, -0.14, 0.14, warmM], [0.13, 0.19, -0.14, 0.14, warmM],
            [0.05, 0.22, 0.17, 0.095, hiM], [-0.07, 0.21, 0.16, 0.085, hiM]
          ];
          for (const [bx0, by0, bz0, br, bm] of bangs) ball(headG, bm, bx0, by0, bz0, br, true);
        } else if (sp === 'shiba' || sp === 'fox' || sp === 'bear' || sp === 'hamster') {
          const muzzle = ball(headG, creamM, 0, -0.06, 0.19, 1, false);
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

      // ===== 5. 耳朵 =====
      const mkEar = (sx) => {
        const ep = new T.Group();
        headG.add(ep);
        if (isSheep) {
          ep.position.set(sx * 0.28, 0.045, -0.01); ep.rotation.z = -sx * 0.56;
          const outer = ball(ep, darkM, sx * 0.095, -0.03, 0, 1, true); outer.scale.set(0.165, 0.082, 0.068);
          addOutline(outer, 0.028);
          ball(ep, earInM, sx * 0.095, -0.04, 0.042, 1, false).scale.set(0.12, 0.052, 0.035);
        } else if (sp === 'cat' || sp === 'shiba' || sp === 'fox' || sp === 'owl') {
          ep.position.set(sx * 0.18, 0.23, -0.02); ep.rotation.z = -sx * 0.24;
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

      // ===== 6. 立体眼球 + 眼眶睫毛 + 动态表情系统（全 16 物种共享！） =====
      const scleraM = toon(0xfffdf8, { rim: true });
      const irisM = metal(0x2c1b15, { specular: 0xffd2a8, shininess: 165, reflectivity: 0.55 });
      const pupilM = basic(0x140b09);
      const catchM = basic(0xffffff);
      const lashM = basic(0x231612);
      const tearM = metal(0x9be2ff, { transparent: true, opacity: 0.85, shininess: 160 });

      const eyeZ = isSlime ? 0.37 : 0.248, eyeY = sp === 'frog' ? 0.23 : 0.032, eyeX = sp === 'frog' ? 0.16 : 0.122;
      const openEyes = [], happyEyes = [], sleepEyes = [], brows = [], tears = [], blushes = [];
      const arcCurve = new T.CatmullRomCurve3([V(-0.052, -0.012, 0), V(0, 0.028, 0.016), V(0.052, -0.012, 0)]);
      const arcGeo = new T.TubeGeometry(arcCurve, 10, 0.011, 6, false);

      for (const sx of [-1, 1]) {
        const eWrap = new T.Group();
        eWrap.position.set(sx * eyeX, eyeY, eyeZ);
        eWrap.rotation.y = sx * 0.24;
        headG.add(eWrap);

        // 正常立体眼球组（眼白 + 立体高光虹膜 + 瞳孔 + 双珍珠高光点 + 立体睫毛弧）
        const eOpen = new T.Group(); eWrap.add(eOpen);
        const scl = ball(eOpen, scleraM, 0, 0, 0, 1, false); scl.scale.set(0.064, 0.072, 0.044);
        const irs = ball(eOpen, irisM, 0, -0.004, 0.025, 1, false); irs.scale.set(0.049, 0.056, 0.028);
        const pup = ball(eOpen, pupilM, 0, -0.004, 0.039, 1, false); pup.scale.set(0.030, 0.035, 0.018);
        ball(eOpen, catchM, -0.018, 0.022, 0.049, 0.014, false);
        ball(eOpen, catchM, 0.016, -0.016, 0.048, 0.0065, false);
        const lash = new T.Mesh(arcGeo, lashM); lash.position.set(0, 0.046, 0.026); eOpen.add(lash);
        openEyes.push(eOpen);

        // 开心弯眼（^ ^）
        const eHappy = new T.Mesh(arcGeo, lashM); eHappy.position.set(0, 0.006, 0.032); eHappy.scale.set(1.12, 1.35, 1.0); eHappy.visible = false; eWrap.add(eHappy);
        happyEyes.push(eHappy);

        // 困倦闭眼（◡ ◡）
        const eSleep = new T.Mesh(arcGeo, lashM); eSleep.position.set(0, -0.008, 0.032); eSleep.scale.set(1.05, -0.95, 1.0); eSleep.visible = false; eWrap.add(eSleep);
        sleepEyes.push(eSleep);

        // 委屈/饿肚子挑眉 + 泪滴
        const br = bx(eWrap, lashM, 0, 0.088, 0.036, 0.095, 0.018, 0.014, false);
        br.rotation.z = sx * 0.36; br.visible = false; brows.push(br);
        const tr = ball(eWrap, tearM, sx * 0.035, -0.055, 0.044, 1, false);
        tr.scale.set(0.015, 0.024, 0.015); tr.visible = false; tears.push(tr);

        // 腮红
        const bl = new T.Mesh(new T.PlaneGeometry(0.145, 0.095), blushM);
        bl.position.set(sx * 0.195, -0.055, eyeZ + 0.006); bl.rotation.y = sx * 0.44;
        headG.add(bl); blushes.push(bl);
      }

      if (isBird) {
        cone(headG, beakM, 0, -0.02, 0.30, 0.068, 0.14, true).rotation.x = PI / 2;
      } else if (sp === 'pig') {
        const snout = ball(headG, toon(0xf58ba0), 0, -0.04, 0.27, 1, true); snout.scale.set(0.11, 0.08, 0.07);
        ball(headG, darkM, -0.036, -0.04, 0.33, 0.018, false); ball(headG, darkM, 0.036, -0.04, 0.33, 0.018, false);
      } else {
        ball(headG, noseM, 0, -0.036, eyeZ + 0.038, 1, false).scale.set(0.044, 0.031, 0.028);
        const smileCurve = new T.CatmullRomCurve3([V(-0.056, -0.084, eyeZ + 0.026), V(-0.026, -0.105, eyeZ + 0.034), V(0, -0.080, eyeZ + 0.038), V(0.026, -0.105, eyeZ + 0.034), V(0.056, -0.084, eyeZ + 0.026)]);
        headG.add(new T.Mesh(new T.TubeGeometry(smileCurve, 12, 0.009, 6, false), toon(isSheep ? 0xf7e3d6 : 0x3b241d)));
      }

      // ===== 7. 6 种 3D 饰品（自动同步） =====
      const acc = petCfg.acc || 'hat';
      const hatY = isSlime ? 0.34 : 0.37;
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

      const shadesG = new T.Group(); shadesG.position.set(0, eyeY + 0.003, eyeZ + 0.052); shadesG.visible = (acc === 'glass' || cfg.sceneKey === 'beach'); headG.add(shadesG);
      const lensM = cfg.sceneKey === 'beach' ? metal(0x1b2033, { specular: 0xa4f4ff, shininess: 160, reflectivity: 0.8 }) : metal(0xd8f0ff, { transparent: true, opacity: 0.36, shininess: 140 });
      for (const sx of [-1, 1]) {
        const fr = new T.Mesh(new T.TorusGeometry(0.074, 0.012, 7, 16), S.goldM); fr.position.set(sx * eyeX, 0, 0); fr.rotation.y = sx * 0.20; shadesG.add(fr);
        const ln = new T.Mesh(new T.CircleGeometry(0.070, 14), lensM); ln.position.set(sx * eyeX, 0, 0.005); ln.rotation.y = sx * 0.20; shadesG.add(ln);
      }
      bx(shadesG, S.goldM, 0, 0.01, 0.01, 0.075, 0.016, 0.016, false);

      const scarfG = new T.Group(); scarfG.position.set(0, 0.56, 0.19); scarfG.visible = !isSlime && (acc === 'scarf' || cfg.sceneKey === 'snow'); procG.add(scarfG);
      const scarfM = toon(0xe64848, { rim: true }), scRing = new T.Mesh(new T.TorusGeometry(0.24, 0.065, 10, 18), scarfM);
      scRing.rotation.x = PI / 2 + 0.32; scarfG.add(scRing);
      bx(scarfG, scarfM, 0.16, -0.15, 0.19, 0.1, 0.28, 0.045, true); bx(scarfG, hiM, 0.16, -0.29, 0.19, 0.105, 0.04, 0.048, false);

      // ===== 8. 双轨外部 GLB 专业模型自动探测器（models/kangkang.glb 存在时自动无缝升级） =====
      let glbMixer = null;
      if (isSheep && global.sydLoadGLTF) {
        const glbUrl = 'models/kangkang.glb';
        if (E._hasGLB === undefined) {
          E._hasGLB = fetch(glbUrl, { method: 'HEAD' }).then((r) => r.ok).catch(() => false);
        }
        Promise.resolve(E._hasGLB).then((ok) => {
          if (!ok) return;
          global.sydLoadGLTF().then(() => {
            if (!T.GLTFLoader) return;
            new T.GLTFLoader().load(glbUrl, (gltf) => {
              const mdl = gltf.scene;
              if (!mdl) return;
              const box = new T.Box3().setFromObject(mdl), sz = box.getSize(new T.Vector3()), ctr = box.getCenter(new T.Vector3());
              const sc = 1.32 / Math.max(0.01, sz.y);
              mdl.scale.setScalar(sc);
              mdl.position.set(-ctr.x * sc, -box.min.y * sc, -ctr.z * sc);
              mdl.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
              bodyG.add(mdl);
              procG.visible = false;
              if (gltf.animations && gltf.animations.length) {
                glbMixer = new T.AnimationMixer(mdl);
                glbMixer.clipAction(gltf.animations[0]).play();
              }
            }, undefined, () => {});
          }).catch(() => {});
        });
      }

      const zzzSprites = [];
      for (let i = 0; i < 2; i++) {
        const spZ = new T.Sprite(new T.SpriteMaterial({ map: zzzTex, transparent: true, opacity: 0, depthWrite: false }));
        spZ.scale.setScalar(0.28 - i * 0.06); bodyG.add(spZ); zzzSprites.push({ sp: spZ, ph: i * 1.4 });
      }

      // 雪地 / 沙滩动态脚印对象池
      const fpMode = cfg.footprints || (cfg.sceneKey === 'snow' ? 'snow' : cfg.sceneKey === 'beach' ? 'sand' : null);
      const FP_N = 36;
      let fpIM = null, fpList = [], fpPtr = 0, fpDist = 0, fpSide = 1;
      if (fpMode) {
        fpIM = new T.InstancedMesh(FOOT_GEO, basic(fpMode === 'snow' ? 0xb5cae6 : 0xb58f5c, { transparent: true, opacity: 0.52, depthWrite: false }), FP_N);
        fpIM.frustumCulled = false;
        for (let i = 0; i < FP_N; i++) { fpList.push({ life: 0, max: 7.5, x: 0, y: 0, z: 0, ry: 0 }); fpIM.setMatrixAt(i, zeroM); }
        fpIM.instanceMatrix.needsUpdate = true; S.scene.add(fpIM);
      }

      const shadow = ao(root, 0, 0, 1.18, 1.18, 0.025);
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

      const state = { root, target: null, ringT: 0, action: null, actT: 0, idleTimer: 4.5, stareNight: cfg.sceneKey === 'night', blinkT: 2.8, curBodyY: 0, curHeadX: 0, stuckT: 0, propMode: null, propTimer: 0, propGoal: null, propSeatY: 0, propFaceY: 0 };

      const walkTo = (x, z) => {
        if (!isFinite(x) || !isFinite(z)) return false;
        const [rx, rz] = resolveObstacles(x, z);
        if (!baseWalk(rx, rz)) return false;
        state.target = V(rx, getH(rx, rz), rz); state.stareNight = false; state.stuckT = 0;
        state.propMode = null; state.propGoal = null;
        ring.position.set(rx, getH(rx, rz) + 0.04, rz); state.ringT = 0.75;
        return true;
      };
      const interactAt = (x, z, mode, opts) => {
        opts = opts || {};
        const [rx, rz] = opts.exact ? [x, z] : resolveObstacles(x, z);
        state.target = V(rx, getH(rx, rz), rz);
        state.stareNight = false; state.stuckT = 0; state.propMode = null;
        state.propGoal = { mode, faceY: opts.faceY, seatY: opts.seatY || 0, dur: opts.dur || 6.5, lookAt: opts.lookAt || null };
        ring.position.set(rx, getH(rx, rz) + 0.04, rz); state.ringT = 0.75;
      };
      const trigger = (kind) => { state.action = kind || 'hop'; state.actT = 0; state.propMode = null; spawnFx(kind === 'wash' ? 'bubble' : 'heart'); };

      const SCENE_LINES = {
        sydney: ['点一下蓝花楹树冠，会下花瓣雨哦 🪻', '点一下复古单车或紫色长椅试试～', '树冠开得比以前更茂盛啦！'],
        beach: ['海水清澈见底，快看浅海的热带鱼和海龟 🐠', '点一下远海跃水的海豚会有惊喜哦 🐬', '栈桥下面藏着五彩小珊瑚礁呢～'],
        meadow: ['点一下木秋千或风车会有惊喜哦 🌿', '蒲公英和蝴蝶在花海里飞舞呀～', '野餐垫上好像有小点心！'],
        room: ['点一下红砖烟囱，会冒爱心烟圈哦 🏡', '院子外面的果树林和邻居小屋好温馨', '今晚小屋的灯一定很暖和'],
        sakura: ['快看溪流里，有彩色小锦鲤在游呀 🎏', '点一下鸟居或石灯笼会有花瓣旋风 🌸', '溪水里映着岸边粉粉的樱花呢～'],
        forest: ['点一下树屋风铃，萤火虫会飞出来 ✨', '阳光透过树梢洒在青苔上好柔和 🌲', '被整片大森林温柔包围着真好'],
        snow: ['点一下雪人或火塘看看会有啥反应 ❄️', '踩在雪地里会留下一串小脚印呢 🐾', '坐在火塘边烤火暖呼呼的～'],
        night: ['点一下黄铜望远镜，一起仰望银河流星 ✨', '360° 满天银河倒映在小镜湖里好浪漫 🌙', '四周群山松林环抱着我们呢']
      };
      const getLine = () => (SCENE_LINES[cfg.sceneKey] || SCENE_LINES.meadow)[Math.floor(Math.random() * 3)];

      S.anim.push((dt, t) => {
        if (S.sheep !== controller) return;
        if (glbMixer) glbMixer.update(dt);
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
        const isJoy = state.action === 'hop' || state.action === 'play' || state.propMode === 'sit' || state.propMode === 'splash' || (mood === 'happy' && !isSleeping);
        const isSad = !isSleeping && !state.action && (mood === 'hungry' || mood === 'sad');

        state.blinkT -= dt; if (state.blinkT < 0) state.blinkT = 2.8 + Math.random() * 2.4;
        const eyeSy = state.blinkT < 0.11 ? 0.12 : 1;

        for (let i = 0; i < 2; i++) {
          openEyes[i].visible = !isSleeping && !isJoy;
          happyEyes[i].visible = isJoy;
          sleepEyes[i].visible = isSleeping;
          openEyes[i].scale.y = eyeSy;
          brows[i].visible = isSad;
          tears[i].visible = mood === 'sad' && !isSleeping && !state.action;
          blushes[i].scale.setScalar(isJoy ? 1.18 : 1.0);
        }

        for (const z of zzzSprites) {
          if (isSleeping) {
            const u = ((t * 0.45 + z.ph) % 1);
            z.sp.position.set(0.28 + u * 0.26, 1.08 + u * 0.55, 0.35);
            z.sp.material.opacity = Math.sin(u * PI) * 0.9;
          } else z.sp.material.opacity = 0;
        }

        let moving = false;
        if (state.target) {
          const dx = state.target.x - root.position.x, dz = state.target.z - root.position.z, dist = Math.hypot(dx, dz);
          if (dist < 0.22) {
            state.target = null;
            if (state.propGoal) {
              const pg = state.propGoal; state.propGoal = null;
              state.propMode = pg.mode; state.propTimer = pg.dur; state.propSeatY = pg.seatY;
              if (pg.lookAt) state.propFaceY = Math.atan2(pg.lookAt.x - root.position.x, pg.lookAt.z - root.position.z);
              else if (pg.faceY !== undefined) state.propFaceY = pg.faceY;
              else state.propFaceY = root.rotation.y;
              if (pg.mode === 'splash') spawnFx('bubble'); else spawnFx('heart');
            } else {
              state.idleTimer = 4.2 + Math.random() * 3.5;
            }
          }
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
          if (state.idleTimer <= 0 && !state.action && !state.stareNight && !isSleeping && !state.propMode) {
            state.idleTimer = 5 + Math.random() * 4;
            const ang = Math.random() * PI * 2, rad = 1.0 + Math.random() * 2.1;
            const nx = sx0 + Math.cos(ang) * rad, nz = sz0 + Math.sin(ang) * rad;
            if (isWalk(nx, nz)) state.target = V(nx, getH(nx, nz), nz);
          }
        }

        let wantY = Math.sin(t * (mood === 'happy' ? 3.2 : 2.2)) * (mood === 'happy' ? 0.032 : 0.02);
        let wantHeadX = isSad ? 0.24 : 0;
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
        } else if (state.propMode) {
          state.propTimer -= dt;
          let diff = state.propFaceY - root.rotation.y;
          while (diff > PI) diff -= PI * 2; while (diff < -PI) diff += PI * 2;
          root.rotation.y += diff * Math.min(1, dt * 8);
          if (state.propMode === 'sit') {
            wantY = state.propSeatY + Math.sin(t * 2.4) * 0.015;
            legs.forEach((lg, idx) => { lg.rotation.x = -0.85 + Math.sin(t * 4.5 + idx) * 0.22; });
            headG.rotation.y = Math.sin(t * 1.4) * 0.16;
          } else if (state.propMode === 'warm') {
            wantY = -0.10 + Math.sin(t * 3.2) * 0.02; wantHeadX = 0.14;
            wantBodyZ = Math.sin(t * 2.6) * 0.04;
            legs.forEach((lg, idx) => { lg.rotation.x = idx < 2 ? -0.45 + Math.sin(t * 5 + idx) * 0.12 : 0; });
          } else if (state.propMode === 'splash') {
            wantY = Math.abs(Math.sin(t * 10)) * 0.24; wantBodyZ = Math.sin(t * 10) * 0.12;
            legs.forEach((lg, idx) => { lg.rotation.x = Math.sin(t * 16 + idx * 1.6) * 0.65; });
            if (Math.random() < dt * 4.5) spawnFx('bubble');
          } else if (state.propMode === 'stargaze') {
            wantY = -0.12; wantHeadX = -0.42 + Math.sin(t * 1.2) * 0.05;
            legs.forEach((lg) => (lg.rotation.x *= 0.85));
          }
          if (state.propTimer <= 0) state.propMode = null;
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

        if (isSheep) {
          const earBase = isSleeping ? 0.90 : (isSad ? 0.86 : (isJoy ? 0.40 : 0.56));
          earL.rotation.z = earBase + Math.sin(t * 2.4) * 0.05; earR.rotation.z = -earBase - Math.sin(t * 2.4) * 0.05;
        }

        const sm = Math.min(1, dt * 14);
        state.curBodyY += (wantY - state.curBodyY) * sm;
        state.curHeadX += (wantHeadX - state.curHeadX) * sm;
        bodyG.position.y = state.curBodyY;
        bodyG.rotation.z += (wantBodyZ - bodyG.rotation.z) * sm;
        bodyG.rotation.y = wantBodyYRot;
        headG.rotation.x = state.curHeadX;
        tailPivot.rotation.y = Math.sin(t * (isJoy ? 8.5 : 5.5)) * 0.28;
        shadow.scale.setScalar(Math.max(0.65, 1 - Math.max(0, state.curBodyY) * 0.48));
      });

      const disposePet = () => {
        S.scene.remove(root); S.scene.remove(ring); if (fpIM) S.scene.remove(fpIM);
        for (const f of fxList) S.scene.remove(f.m);
      };
      const controller = { root, walkTo, interactAt, trigger, getLine, disposePet, _cfg: cfg, getBubblePos: () => { const p = root.position.clone(); p.y += 1.56 * scale; return p; } };
      S.sheep = controller;
      S.rebuildPet = () => { const pos = root.position.clone(), ry = root.rotation.y; disposePet(); const nc = createSheep3D(cfg); nc.root.position.copy(pos); nc.root.rotation.y = ry; return nc; };
      return controller;
    };

    return {
      T, PI, V, dm, rng: makeRng, toon, metal, basic, addOutline,
      BX, CY, SP, CN, BLOSSOM_GEO, MID_BLOSSOM_GEO, PINE_TIER_GEO, FLOWER_GEO, ROOF_PRISM_GEO, PETAL_GEO, tex,
      add, bx, cyl, ball, cone, ao, addGlow, addLampPool, addWaterRing, mkNPC, mkCuteDog,
      addBoxObstacle, addCircleObstacle, addCamCollider, isBlocked, resolveObstacles,
      addSkyDome, addInfiniteGround, addDistantHills, addClouds,
      tubeInto, mkFineTree, addMidgroundTreeRing, addMidgroundPineRing, addMidgroundPalmRing, mkPalm, mkPine, mkLampPost, mkCoastOcean, mkRiverWater, mkParticles, spawnPetalBurst,
      createSheep3D, barkMat, glassL: S.gL, glassD: S.gD, lampMat: S.lampMat
    };
  }

  global.SYD_SHARED = { createShared, makeRng };
})(window);
