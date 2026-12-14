import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette, BrightnessContrast, HueSaturation } from '@react-three/postprocessing';
import * as THREE from 'three';
import {
  Sun,
  Sunset,
  Moon,
  CloudRain,
  CloudFog,
  Sparkles,
  Move,
  RotateCw,
  RotateCcw,
  Upload,
  Film,
  Zap,
} from 'lucide-react';
import type { CameraPresetKey, PetalBurstEvent, QualityTier, SceneId, TimeOfDay, WeatherMode } from './types';
import { createSceneTextures } from './scene/textures';
import { CameraRig } from './scene/CameraRig';
import { Atmosphere } from './scene/Atmosphere';
import { SakuraTerrain } from './scene/SakuraTerrain';
import { GrassField } from './scene/GrassField';
import { SakuraProps } from './scene/SakuraProps';
import { SakuraTrees } from './scene/SakuraTrees';
import { BeachScene, getBeachWalkH, isBeachWalkable } from './scene/BeachScene';
import { SydneyScene, getSydneyWalkH, isSydneyWalkable } from './scene/SydneyScene';
import { RoomScene, getRoomWalkH, isRoomWalkable } from './scene/RoomScene';
import { WeatherFX } from './scene/WeatherFX';
import { PetKangKang } from './scene/PetKangKang';
import { FullSceneGlb, checkAssetExists } from './scene/GlbSlot';
import { getWalkH as getSakuraWalkH, isWalkable as isSakuraWalkable } from './scene/terrain';

interface SceneMeta {
  id: SceneId;
  label: string;
  title: string;
  subtitleCinema: string;
  welcome: string;
  spotALabel: string;
  spotBLabel: string;
  spawnPos: [number, number, number];
  getWalkH: (x: number, z: number) => number;
  isWalkable: (x: number, z: number) => boolean;
  petLines: string[];
}

const SCENE_META: Record<SceneId, SceneMeta> = {
  sakura: {
    id: 'sakura',
    label: '🌸 樱花溪谷',
    title: '🌸 樱花溪谷 · 电影级精修 v13',
    subtitleCinema: '电影档：繁茂3D花冠 · 有机焦散清溪 · 灵动锦鲤',
    welcome: '欢迎来到樱花溪谷，微风吹过花瓣飘落啦 🌸',
    spotALabel: '🌉 红拱桥',
    spotBLabel: '⛩️ 鸟居',
    spawnPos: [0.2, 0.2, 3.0],
    getWalkH: getSakuraWalkH,
    isWalkable: isSakuraWalkable,
    petLines: [
      '快看清澈溪水里，红桥倒影和小锦鲤都在呢 🎏',
      '抬头看蓝天积云和满树樱花，太治愈啦 🌸',
      '草地软绵绵的，康康走过去还会把草叶压平呢 🌿',
    ],
  },
  beach: {
    id: 'beach',
    label: '🏖️ 热带海滩',
    title: '🏖️ 清透热带海滩 · 电影级精修 v13',
    subtitleCinema: '电影档：1024px镜面海湾 · 3D羽状椰林 · 拍岸白浪',
    welcome: '欢迎来到清透热带海滩，点击栈道让康康去看海吧 🏖️',
    spotALabel: '🛶 海边栈道',
    spotBLabel: '⛱️ 椰林躺椅',
    spawnPos: [0.4, 0.2, 3.2],
    getWalkH: getBeachWalkH,
    isWalkable: isBeachWalkable,
    petLines: [
      '海浪轻轻拍打沙滩，水底的阳光焦散好清澈 🌊',
      '点击木栈道，康康可以走上去吹海风看海鸥哦 🕊️',
      '椰子树叶随海风摇曳，来杯冰镇椰青吧 🥥',
    ],
  },
  sydney: {
    id: 'sydney',
    label: '💜 悉尼蓝花楹',
    title: '💜 悉尼蓝花楹街区 · 电影级精修 v13',
    subtitleCinema: '电影档：真3D蓝花楹花廊 · 砂岩排屋 · 悉尼海港大桥',
    welcome: '欢迎来到悉尼蓝花楹历史街区，满街紫色花雨 💜',
    spotALabel: '💜 花楹大道',
    spotBLabel: '🌉 海港远眺',
    spawnPos: [0.3, 0.2, 3.2],
    getWalkH: getSydneyWalkH,
    isWalkable: isSydneyWalkable,
    petLines: [
      '抬头看满树紫蓝色的蓝花楹，好像走进了紫色隧道 💜',
      '顺着砂岩小街往前走，远处就是悉尼海港大桥呢 🌉',
      '人行道上铺满了软软的蓝花楹落花地毯 ✨',
    ],
  },
  room: {
    id: 'room',
    label: '🏡 温馨小屋',
    title: '🏡 温馨乡间小屋 · 电影级精修 v13',
    subtitleCinema: '电影档：摇曳壁炉暖火 · 橡木地板 · 柔绒沙发与书架',
    welcome: '欢迎回到温馨乡间小屋，烤着壁炉翻翻胶片日记吧 🏡',
    spotALabel: '🔥 暖炉茶几',
    spotBLabel: '🪟 阳光窗边',
    spawnPos: [0.4, 0.04, 1.0],
    getWalkH: getRoomWalkH,
    isWalkable: isRoomWalkable,
    petLines: [
      '壁炉里的木柴烧得暖烘烘的，好想打个盹呀 🔥',
      '茶几上摆着草莓蛋糕和摊开的胶片日记本 📷🍰',
      '地毯软乎乎的，康康最喜欢在小屋里转圈圈啦 🐑',
    ],
  },
};

function detectDefaultQuality(): QualityTier {
  if (typeof window === 'undefined') return 'cinema';
  const isTouch = navigator.maxTouchPoints > 0 && window.innerWidth < 860;
  return isTouch ? 'smooth' : 'cinema';
}

export default function App() {
  const [sceneId, setSceneId] = useState<SceneId>('sakura');
  const [tod, setTod] = useState<TimeOfDay>('day');
  const [weather, setWeather] = useState<WeatherMode>('clear');
  const [quality, setQuality] = useState<QualityTier>(detectDefaultQuality);
  const [panMode, setPanMode] = useState(false);
  const [preset, setPreset] = useState<CameraPresetKey>('overview');
  const [presetNonce, setPresetNonce] = useState(0);
  const [bubble, setBubble] = useState(SCENE_META.sakura.welcome);
  const [walkTarget, setWalkTarget] = useState<THREE.Vector3 | null>(null);
  const [burstEvent, setBurstEvent] = useState<PetalBurstEvent | null>(null);
  const [customGlbUrl, setCustomGlbUrl] = useState<string | null>(null);
  const [draggingFile, setDraggingFile] = useState(false);

  const meta = SCENE_META[sceneId];
  const petPosRef = useRef(new THREE.Vector3(0.2, 0.2, 3.0));
  const fileInputRef = useRef<HTMLInputElement>(null);

  const textures = useMemo(() => createSceneTextures(), []);
  useEffect(() => () => textures.dispose(), [textures]);

  useEffect(() => {
    checkAssetExists('./models/sakura.glb').then((ok) => {
      if (ok) {
        setCustomGlbUrl('./models/sakura.glb');
        setBubble('已自动加载整景模型 models/sakura.glb ✨');
      }
    });
  }, []);

  const handleSelectScene = useCallback((next: SceneId) => {
    setSceneId(next);
    setWalkTarget(null);
    setPreset('overview');
    setBubble(SCENE_META[next].welcome);
  }, []);

  const triggerPreset = useCallback((key: CameraPresetKey) => {
    setPreset(key);
    setPresetNonce((n) => n + 1);
  }, []);

  const triggerBurst = useCallback((origin: [number, number, number], message?: string, colors?: number[]) => {
    setBurstEvent({ id: Date.now() + Math.random(), origin, colors, count: 32 });
    if (message) setBubble(message);
  }, []);

  const loadLocalGlb = useCallback(
    (file: File) => {
      const lower = file.name.toLowerCase();
      if (!lower.endsWith('.glb') && !lower.endsWith('.gltf')) {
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
    },
    [triggerPreset]
  );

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
        dpr={quality === 'cinema' ? [1, 2] : [1, 1.5]}
        camera={{ fov: 40, near: 0.25, far: 300, position: [5.8, 2.75, 11.2] }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0 }}
      >
        <CameraRig sceneId={sceneId} preset={preset} presetNonce={presetNonce} panMode={panMode} petPosRef={petPosRef} />
        <Atmosphere sceneId={sceneId} tod={tod} weather={weather} quality={quality} />

        {customGlbUrl ? (
          <FullSceneGlb
            url={customGlbUrl}
            onClick={(pt, name) => triggerBurst([pt.x, pt.y + 0.4, pt.z], `点击了：${name} 🌸`)}
          />
        ) : (
          <>
            {sceneId === 'sakura' && (
              <>
                <SakuraTerrain
                  tod={tod}
                  quality={quality}
                  textures={textures}
                  onGroundClick={(pt) => setWalkTarget(pt)}
                />
                <Suspense fallback={null}>
                  <GrassField quality={quality} textures={textures} petPosRef={petPosRef} />
                </Suspense>
                <SakuraProps
                  tod={tod}
                  textures={textures}
                  onInteract={(pos, msg, cols) => triggerBurst(pos, msg, cols)}
                />
                <Suspense fallback={null}>
                  <SakuraTrees
                    quality={quality}
                    textures={textures}
                    burstEvent={burstEvent}
                    onTreeClick={(pos) => triggerBurst(pos, '微风拂过，樱花瓣飘落啦 🌸')}
                  />
                </Suspense>
              </>
            )}

            {sceneId === 'beach' && (
              <BeachScene
                tod={tod}
                quality={quality}
                textures={textures}
                onGroundClick={(pt) => setWalkTarget(pt)}
                onInteract={(pos, msg, cols) => triggerBurst(pos, msg, cols)}
              />
            )}

            {sceneId === 'sydney' && (
              <SydneyScene
                tod={tod}
                quality={quality}
                textures={textures}
                burstEvent={burstEvent}
                onGroundClick={(pt) => setWalkTarget(pt)}
                onInteract={(pos, msg, cols) => triggerBurst(pos, msg, cols)}
              />
            )}

            {sceneId === 'room' && (
              <RoomScene
                tod={tod}
                quality={quality}
                textures={textures}
                onGroundClick={(pt) => setWalkTarget(pt)}
                onInteract={(pos, msg, cols) => triggerBurst(pos, msg, cols)}
              />
            )}

            <PetKangKang
              sceneId={sceneId}
              spawnPos={meta.spawnPos}
              getWalkHeight={meta.getWalkH}
              checkWalkable={meta.isWalkable}
              textures={textures}
              walkTarget={walkTarget}
              petPosRef={petPosRef}
              onPetClick={() => {
                const lines = meta.petLines;
                const line = lines[Math.floor(Math.random() * lines.length)];
                const pp = petPosRef.current;
                triggerBurst([pp.x, pp.y + 1.0, pp.z], line);
              }}
            />

            {quality === 'cinema' && sceneId !== 'room' && (
              <ContactShadows
                position={[0, 0.02, 0]}
                opacity={0.3}
                scale={36}
                blur={2.4}
                far={6}
                color="#352842"
                resolution={512}
              />
            )}
          </>
        )}

        {sceneId !== 'room' && <WeatherFX weather={weather} />}

        <EffectComposer multisampling={0}>
          <Bloom
            intensity={tod === 'night' ? 0.85 : 0.22}
            luminanceThreshold={tod === 'night' ? 0.62 : 0.94}
            luminanceSmoothing={0.38}
            mipmapBlur
          />
          <BrightnessContrast brightness={0.01} contrast={0.04} />
          <HueSaturation hue={0} saturation={0.06} />
          <Vignette eskil={false} offset={0.28} darkness={0.3} />
        </EffectComposer>
      </Canvas>

      <div className="hud-top">
        <div className="hud-left">
          <div className="hud-title">
            <h1>{meta.title}</h1>
            <p>
              {customGlbUrl
                ? '自定义 GLB 预览模式'
                : quality === 'cinema'
                ? meta.subtitleCinema
                : '流畅档：轻量实时渲染 · 保持丝滑帧率'}
            </p>
          </div>

          {/* 四场景快速切换栏 */}
          <div className="pill-group scene-switcher">
            {(['sakura', 'beach', 'sydney', 'room'] as SceneId[]).map((sid) => (
              <button
                key={sid}
                className={`pill-btn ${sceneId === sid ? 'active' : ''}`}
                onClick={() => handleSelectScene(sid)}
              >
                {SCENE_META[sid].label}
              </button>
            ))}
          </div>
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
              className={`pill-btn ${quality === 'cinema' ? 'cinema-on' : ''}`}
              onClick={() => setQuality((q) => (q === 'cinema' ? 'smooth' : 'cinema'))}
              title="切换电影画质与手机流畅模式"
            >
              {quality === 'cinema' ? <Film size={14} /> : <Zap size={14} />}
              {quality === 'cinema' ? '电影画质' : '流畅画质'}
            </button>
            <button
              className={`pill-btn ${panMode ? 'active' : ''}`}
              onClick={() => setPanMode((v) => !v)}
              title="切换单指旋转/平移"
            >
              {panMode ? <Move size={14} /> : <RotateCw size={14} />}
              {panMode ? '平移' : '旋转'}
            </button>
            <button className="pill-btn" onClick={() => fileInputRef.current?.click()} title="预览本地 .glb 模型">
              <Upload size={14} /> GLB
            </button>
            {customGlbUrl && (
              <button
                className="pill-btn"
                onClick={() => {
                  setCustomGlbUrl(null);
                  setBubble(`已切回内置场景：${meta.label}`);
                }}
              >
                恢复
              </button>
            )}
            <button className="pill-btn" onClick={() => triggerPreset('overview')} title="复位视角">
              <RotateCcw size={14} />
            </button>
          </div>
        </div>
      </div>

      <div className="hud-bottom">
        <div key={bubble} className="speech-bubble">
          {bubble}
        </div>
        <div className="preset-bar">
          <button
            className={`pill-btn ${preset === 'overview' ? 'active' : ''}`}
            onClick={() => triggerPreset('overview')}
          >
            🏞️ 全景
          </button>
          <button
            className={`pill-btn ${preset === 'spotA' ? 'active' : ''}`}
            onClick={() => triggerPreset('spotA')}
          >
            {meta.spotALabel}
          </button>
          <button
            className={`pill-btn ${preset === 'spotB' ? 'active' : ''}`}
            onClick={() => triggerPreset('spotB')}
          >
            {meta.spotBLabel}
          </button>
          <button className={`pill-btn ${preset === 'pet' ? 'active' : ''}`} onClick={() => triggerPreset('pet')}>
            🐑 康康
          </button>
        </div>
        <div className="hint-bar">
          左键/单指旋转 · 右键/双指平移 · 滚轮/双指缩放 · 点击地面让康康自由散步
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
