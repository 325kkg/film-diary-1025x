import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { Sun, Sunset, Moon, CloudRain, CloudFog, Sparkles, Move, RotateCw, RotateCcw, Upload } from 'lucide-react';
import type { CameraPresetKey, PetalBurstEvent, TimeOfDay, WeatherMode } from './types';
import { CameraRig } from './scene/CameraRig';
import { Atmosphere } from './scene/Atmosphere';
import { SakuraTerrain } from './scene/SakuraTerrain';
import { SakuraProps } from './scene/SakuraProps';
import { SakuraTrees } from './scene/SakuraTrees';
import { WeatherFX } from './scene/WeatherFX';
import { PetKangKang } from './scene/PetKangKang';
import { CustomGlbSlot } from './scene/CustomGlbSlot';

const PET_LINES = [
  '快看溪流里，有彩色小锦鲤在游呀 🎏',
  '点一下樱花树冠或鸟居，会下花瓣雨哦 🌸',
  '现在用官方 CameraControls，缩放平移超丝滑 ✨',
  '把 Blender 导出的 .glb 拖进页面就能直接预览！',
];

export default function App() {
  const [tod, setTod] = useState<TimeOfDay>('day');
  const [weather, setWeather] = useState<WeatherMode>('clear');
  const [panMode, setPanMode] = useState(false);
  const [preset, setPreset] = useState<CameraPresetKey>('overview');
  const [presetNonce, setPresetNonce] = useState(0);
  const [bubble, setBubble] = useState('欢迎来到新版樱花溪谷 3D 实验场 🌸');
  const [walkTarget, setWalkTarget] = useState<THREE.Vector3 | null>(null);
  const [burstEvent, setBurstEvent] = useState<PetalBurstEvent | null>(null);
  const [customGlbUrl, setCustomGlbUrl] = useState<string | null>(null);
  const [draggingFile, setDraggingFile] = useState(false);
  const petPosRef = useRef(new THREE.Vector3(0.2, 0.2, 3.0));
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 自动检测 public/models/sakura.glb 是否存在；若你放了 Blender 模型会自动加载
  useEffect(() => {
    fetch('./models/sakura.glb', { method: 'HEAD' })
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        if (res.ok && !ct.includes('text/html')) {
          setCustomGlbUrl('./models/sakura.glb');
          setBubble('已自动加载 Blender 模型 models/sakura.glb ✨');
        }
      })
      .catch(() => {});
  }, []);

  const triggerPreset = useCallback((key: CameraPresetKey) => {
    setPreset(key);
    setPresetNonce((n) => n + 1);
  }, []);

  const triggerBurst = useCallback((origin: [number, number, number], message?: string, colors?: number[]) => {
    setBurstEvent({ id: Date.now() + Math.random(), origin, colors, count: 28 });
    if (message) setBubble(message);
  }, []);

  const loadLocalGlb = useCallback((file: File) => {
    if (!file.name.toLowerCase().endsWith('.glb') && !file.name.toLowerCase().endsWith('.gltf')) {
      setBubble('请拖入 .glb 或 .gltf 格式的 3D 模型文件');
      return;
    }
    const url = URL.createObjectURL(file);
    setCustomGlbUrl((prev) => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return url;
    });
    setBubble(`已加载自定义模型：${file.name} ✨`);
    triggerPreset('overview');
  }, [triggerPreset]);

  return (
    <div
      className={tod === 'night' ? 'night' : ''}
      style={{ width: '100%', height: '100%', position: 'relative' }}
      onDragOver={(e) => {
        e.preventDefault();
        setDraggingFile(true);
      }}
      onDragLeave={() => setDraggingFile(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDraggingFile(false);
        const file = e.dataTransfer.files?.[0];
        if (file) loadLocalGlb(file);
      }}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ fov: 38, near: 0.25, far: 300, position: [11.5, 9.2, 16.5] }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.96 }}
      >
        <CameraRig preset={preset} presetNonce={presetNonce} panMode={panMode} petPosRef={petPosRef} />
        <Atmosphere tod={tod} weather={weather} />

        {customGlbUrl ? (
          <CustomGlbSlot
            url={customGlbUrl}
            onObjectClick={(name, pt) => triggerBurst([pt.x, pt.y + 0.4, pt.z], `点击了：${name} 🌸`)}
          />
        ) : (
          <>
            <SakuraTerrain tod={tod} onGroundClick={(pt) => setWalkTarget(pt)} />
            <SakuraProps tod={tod} onInteract={(pos, msg, cols) => triggerBurst(pos, msg, cols)} />
            <SakuraTrees
              burstEvent={burstEvent}
              onTreeClick={(pos) => triggerBurst(pos, '微风拂过，樱花瓣飘落啦 🌸')}
            />
            <PetKangKang
              walkTarget={walkTarget}
              petPosRef={petPosRef}
              onPetClick={() => {
                const line = PET_LINES[Math.floor(Math.random() * PET_LINES.length)];
                const pp = petPosRef.current;
                triggerBurst([pp.x, pp.y + 1.0, pp.z], line);
              }}
            />
          </>
        )}

        <WeatherFX weather={weather} />

        <EffectComposer multisampling={0}>
          <Bloom
            intensity={tod === 'night' ? 0.85 : 0.32}
            luminanceThreshold={tod === 'night' ? 0.65 : 0.92}
            luminanceSmoothing={0.4}
            mipmapBlur
          />
          <Vignette eskil={false} offset={0.28} darkness={0.35} />
        </EffectComposer>
      </Canvas>

      {/* 顶部 HUD */}
      <div className="hud-top">
        <div className="hud-title">
          <h1>🌸 樱花溪谷 · R3F 实验版</h1>
          <p>{customGlbUrl ? '当前：自定义 GLB 模型模式' : 'Vite + React Three Fiber + CameraControls'}</p>
        </div>

        <div className="hud-right">
          <div className="pill-group">
            <button className={`pill-btn ${tod === 'day' ? 'active' : ''}`} onClick={() => setTod('day')}>
              <Sun size={14} /> 白天
            </button>
            <button className={`pill-btn ${tod === 'dusk' ? 'active' : ''}`} onClick={() => setTod('dusk')}>
              <Sunset size={14} /> 黄昏
            </button>
            <button className={`pill-btn ${tod === 'night' ? 'active' : ''}`} onClick={() => setTod('night')}>
              <Moon size={14} /> 夜晚
            </button>
          </div>

          <div className="pill-group">
            <button
              className={`pill-btn ${weather === 'clear' ? 'active' : ''}`}
              onClick={() => setWeather('clear')}
            >
              <Sparkles size={14} /> 晴朗
            </button>
            <button
              className={`pill-btn ${weather === 'rain' ? 'active' : ''}`}
              onClick={() => setWeather('rain')}
            >
              <CloudRain size={14} /> 细雨
            </button>
            <button
              className={`pill-btn ${weather === 'mist' ? 'active' : ''}`}
              onClick={() => setWeather('mist')}
            >
              <CloudFog size={14} /> 薄雾
            </button>
          </div>

          <div className="pill-group">
            <button
              className={`pill-btn ${panMode ? 'active' : ''}`}
              onClick={() => setPanMode((v) => !v)}
              title="切换单指旋转/平移"
            >
              {panMode ? <Move size={14} /> : <RotateCw size={14} />}
              {panMode ? '平移中' : '旋转中'}
            </button>
            <button className="pill-btn" onClick={() => fileInputRef.current?.click()} title="本地预览 Blender 导出的 .glb">
              <Upload size={14} /> 预览GLB
            </button>
            {customGlbUrl && (
              <button
                className="pill-btn"
                onClick={() => {
                  setCustomGlbUrl(null);
                  setBubble('已切回内置樱花溪谷场景 🌸');
                }}
              >
                恢复内置
              </button>
            )}
            <button className="pill-btn" onClick={() => triggerPreset('overview')} title="复位视角">
              <RotateCcw size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* 底部视角预设与气泡 */}
      <div className="hud-bottom">
        <div key={bubble} className="speech-bubble">
          {bubble}
        </div>
        <div className="preset-bar">
          <button className={`pill-btn ${preset === 'overview' ? 'active' : ''}`} onClick={() => triggerPreset('overview')}>
            🏞️ 全景
          </button>
          <button className={`pill-btn ${preset === 'bridge' ? 'active' : ''}`} onClick={() => triggerPreset('bridge')}>
            🌉 红拱桥
          </button>
          <button className={`pill-btn ${preset === 'torii' ? 'active' : ''}`} onClick={() => triggerPreset('torii')}>
            ⛩️ 鸟居
          </button>
          <button className={`pill-btn ${preset === 'pet' ? 'active' : ''}`} onClick={() => triggerPreset('pet')}>
            🐑 康康
          </button>
        </div>
        <div className="hint-bar">
          左键/单指旋转 · 右键/双指平移 · 滚轮/双指缩放 · 点击草地让康康走过去
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".glb,.gltf"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) loadLocalGlb(f);
          e.target.value = '';
        }}
      />

      {draggingFile && <div className="drop-overlay">松开鼠标即可预览你的 Blender .glb 模型 ✨</div>}
    </div>
  );
}
