import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = process.cwd();
const displayName = (process.env.APP_NAME || '胶片日记').trim() || '胶片日记';
const asciiName = /^[A-Za-z0-9 ]+$/.test(displayName) ? displayName : 'FilmDiary';
const bundleId = (process.env.BUNDLE_ID || 'com.kkg.filmdiary').trim() || 'com.kkg.filmdiary';

// 1. Update capacitor.config.json (ASCII appName so SideStore/Apple appIdName always succeeds)
const capCfgPath = path.join(root, 'capacitor.config.json');
const capCfg = JSON.parse(fs.readFileSync(capCfgPath, 'utf8'));
capCfg.appName = asciiName;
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

// 7. Patch Info.plist (ASCII CFBundleDisplayName/CFBundleName for SideStore + zh-Hans localization)
const plistPath = path.join(appDir, 'Info.plist');
let plist = fs.readFileSync(plistPath, 'utf8');
const escapeXml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

plist = plist.replace(
  /(<key>CFBundleDisplayName<\/key>\s*<string>)([\s\S]*?)(<\/string>)/,
  `$1${escapeXml(asciiName)}$3`
);
plist = plist.replace(
  /(<key>CFBundleName<\/key>\s*<string>)([\s\S]*?)(<\/string>)/,
  `$1${escapeXml(asciiName)}$3`
);

const extraPlistEntries = `
\t<key>CFBundleLocalizations</key>
\t<array>
\t\t<string>zh-Hans</string>
\t\t<string>zh-Hant</string>
\t\t<string>en</string>
\t</array>
\t<key>NSLocationWhenInUseUsageDescription</key>
\t<string>用于在高德地图中定位当前位置，记录美食与足迹</string>
\t<key>NSPhotoLibraryUsageDescription</key>
\t<string>用于从相册选择照片上传到胶片日记</string>
\t<key>NSPhotoLibraryAddUsageDescription</key>
\t<string>用于将胶片照片保存到系统相册</string>
\t<key>NSCameraUsageDescription</key>
\t<string>用于拍摄照片添加到胶片日记</string>
\t<key>UIStatusBarStyle</key>
\t<string>UIStatusBarStyleDarkContent</string>
\t<key>LSApplicationQueriesSchemes</key>
\t<array>
\t\t<string>iosamap</string>
\t\t<string>baidumap</string>
\t</array>
\t<key>CFBundleURLTypes</key>
\t<array>
\t\t<dict>
\t\t\t<key>CFBundleURLName</key>
\t\t\t<string>${escapeXml(bundleId)}</string>
\t\t\t<key>CFBundleURLSchemes</key>
\t\t\t<array>
\t\t\t\t<string>filmdiary</string>
\t\t\t</array>
\t\t</dict>
\t</array>
`;

if (!plist.includes('NSLocationWhenInUseUsageDescription')) {
  plist = plist.replace(/<\/dict>\s*<\/plist>/, `${extraPlistEntries}</dict>\n</plist>`);
}
fs.writeFileSync(plistPath, plist, 'utf8');

console.log(`Prepared iOS project: asciiName="${asciiName}", localizedDisplayName="${displayName}", bundleId="${bundleId}"`);
