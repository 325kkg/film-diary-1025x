import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = process.cwd();
const appName = (process.env.APP_NAME || '胶片日记').trim() || '胶片日记';
const bundleId = (process.env.BUNDLE_ID || 'com.kkg.filmdiary').trim() || 'com.kkg.filmdiary';

// 1. Update capacitor.config.json
const capCfgPath = path.join(root, 'capacitor.config.json');
const capCfg = JSON.parse(fs.readFileSync(capCfgPath, 'utf8'));
capCfg.appName = appName;
capCfg.appId = bundleId;
fs.writeFileSync(capCfgPath, JSON.stringify(capCfg, null, 2) + '\n', 'utf8');

// 2. Add iOS platform if missing, then sync web assets + plugins
if (!fs.existsSync(path.join(root, 'ios'))) {
  execSync('npx cap add ios', { stdio: 'inherit' });
}
execSync('npx cap sync ios', { stdio: 'inherit' });

const appDir = path.join(root, 'ios', 'App', 'App');
const assetsDir = path.join(appDir, 'Assets.xcassets');
const iconsSrc = path.join(root, 'custom-icons');

// 3. Install custom AppDelegate.swift (includes AppIconPlugin + FilmDiaryViewController)
fs.copyFileSync(path.join(root, 'native', 'AppDelegate.swift'), path.join(appDir, 'AppDelegate.swift'));

// 4. Wire FilmDiaryViewController in Main.storyboard
const sbPath = path.join(appDir, 'Base.lproj', 'Main.storyboard');
let sb = fs.readFileSync(sbPath, 'utf8');
sb = sb.replace(
  'customClass="CAPBridgeViewController" customModule="Capacitor"',
  'customClass="FilmDiaryViewController" customModule="App"'
);
fs.writeFileSync(sbPath, sb, 'utf8');

// 5. Write primary AppIcon + 3 alternate .appiconset folders into Assets.xcassets
const writeIconSet = (setName, pngFile) => {
  const src = path.join(iconsSrc, pngFile);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing icon file: ${src}`);
  }
  const destDir = path.join(assetsDir, `${setName}.appiconset`);
  fs.mkdirSync(destDir, { recursive: true });
  const targetPng = 'AppIcon-512@2x.png';
  fs.copyFileSync(src, path.join(destDir, targetPng));
  fs.writeFileSync(
    path.join(destDir, 'Contents.json'),
    JSON.stringify(
      {
        images: [
          {
            filename: targetPng,
            idiom: 'universal',
            platform: 'ios',
            size: '1024x1024',
          },
        ],
        info: { author: 'xcode', version: 1 },
      },
      null,
      2
    ) + '\n',
    'utf8'
  );
};

writeIconSet('AppIcon', 'default.png');
writeIconSet('kangkang_front', 'kangkang_front.png');
writeIconSet('kangkang_side', 'kangkang_side.png');
writeIconSet('vintage_film', 'vintage_film.png');

// 6. Copy vintage warm-cream splash screen
const splashSrc = path.join(iconsSrc, 'splash-2732x2732.png');
const splashDir = path.join(assetsDir, 'Splash.imageset');
if (fs.existsSync(splashSrc) && fs.existsSync(splashDir)) {
  for (const target of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) {
    fs.copyFileSync(splashSrc, path.join(splashDir, target));
  }
}

// 7. Patch Info.plist (display name, permissions, URL scheme, map schemes, status bar)
const plistPath = path.join(appDir, 'Info.plist');
let plist = fs.readFileSync(plistPath, 'utf8');
const escapeXml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

plist = plist.replace(
  /(<key>CFBundleDisplayName<\/key>\s*<string>)([\s\S]*?)(<\/string>)/,
  `$1${escapeXml(appName)}$3`
);

const extraPlistEntries = `
	<key>NSLocationWhenInUseUsageDescription</key>
	<string>用于在高德地图中定位当前位置，记录美食与足迹</string>
	<key>NSPhotoLibraryUsageDescription</key>
	<string>用于从相册选择照片上传到胶片日记</string>
	<key>NSPhotoLibraryAddUsageDescription</key>
	<string>用于将胶片照片保存到系统相册</string>
	<key>NSCameraUsageDescription</key>
	<string>用于拍摄照片添加到胶片日记</string>
	<key>UIStatusBarStyle</key>
	<string>UIStatusBarStyleDarkContent</string>
	<key>LSApplicationQueriesSchemes</key>
	<array>
		<string>iosamap</string>
		<string>baidumap</string>
	</array>
	<key>CFBundleURLTypes</key>
	<array>
		<dict>
			<key>CFBundleURLName</key>
			<string>${escapeXml(bundleId)}</string>
			<key>CFBundleURLSchemes</key>
			<array>
				<string>filmdiary</string>
			</array>
		</dict>
	</array>
`;

if (!plist.includes('NSLocationWhenInUseUsageDescription')) {
  plist = plist.replace(/<\/dict>\s*<\/plist>/, `${extraPlistEntries}</dict>
</plist>`);
}
fs.writeFileSync(plistPath, plist, 'utf8');

console.log(`Prepared iOS project: appName="${appName}", bundleId="${bundleId}"`);
