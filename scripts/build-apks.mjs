#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const ARTIFACT_DIR = process.env.ARTIFACT_DIR || '';
const BUILD_TOOLS = '/opt/android-sdk/build-tools/35.0.0';
const ANDROID_JAR = '/opt/android-sdk/platforms/android-35/android.jar';
const KEYSTORE_DIR = path.join(ROOT, 'android', 'keystore');
const KEYSTORE_PATH = path.join(KEYSTORE_DIR, 'cleanroom-release.p12');
const APKS_DIR = path.join(ROOT, 'apks');

function stripEsmModuleSyntax(source) {
  return source
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];\s*$/gm, '')
    .replace(/^export\s+(?=(const|let|var|function|class)\b)/gm, '')
    .trim();
}

const ENGINE_UI_MAP = {
  apexshift: { engine: 'drag-engine.mjs', ui: 'mobile-apex-ui.mjs' },
  abyssalrift: { engine: 'arpg-engine.mjs', ui: 'mobile-arpg-ui.mjs' },
  outbreakprotocol: { engine: 'survivor-engine.mjs', ui: 'mobile-survivor-ui.mjs' },
  blokemons: { engine: 'blokemons-engine.mjs', ui: 'mobile-blokemons-ui.mjs' }
};

function bundleAppJs(appKey) {
  const map = ENGINE_UI_MAP[appKey];
  if (!map) throw new Error(`Unknown appKey: ${appKey}`);
  const saveSrc = stripEsmModuleSyntax(fs.readFileSync(path.join(ROOT, 'src', 'save-storage.mjs'), 'utf8'));
  const engineSrc = stripEsmModuleSyntax(fs.readFileSync(path.join(ROOT, 'src', map.engine), 'utf8'));
  const uiSrc = stripEsmModuleSyntax(fs.readFileSync(path.join(ROOT, 'src', map.ui), 'utf8'));

  const bundled = [
    '(function () {',
    "  'use strict';",
    engineSrc,
    saveSrc,
    uiSrc,
    '})();',
    ''
  ].join('\n\n');

  const outPath = path.join(ROOT, 'android', appKey, 'assets', 'app.js');
  fs.writeFileSync(outPath, bundled, 'utf8');
  execFileSync('node', ['--check', outPath], { stdio: 'pipe' });
}

function ensureKeystore() {
  fs.mkdirSync(KEYSTORE_DIR, { recursive: true });
  if (fs.existsSync(KEYSTORE_PATH)) return;
  execFileSync('keytool', [
    '-genkeypair', '-v',
    '-keystore', KEYSTORE_PATH,
    '-storetype', 'PKCS12',
    '-alias', 'cleanroom',
    '-keyalg', 'RSA',
    '-keysize', '2048',
    '-validity', '10000',
    '-storepass', 'cleanroom2026',
    '-keypass', 'cleanroom2026',
    '-dname', 'CN=Cleanroom Arcade, OU=Mobile, O=Cleanroom Arcade, L=San Francisco, ST=CA, C=US'
  ], { stdio: 'pipe' });
}

function walkFiles(dir, extFilter) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, extFilter));
    } else if (!extFilter || entry.name.endsWith(extFilter)) {
      results.push(full);
    }
  }
  return results;
}

function buildApk({ appKey, apkFileName, homeCopyName }) {
  const appDir = path.join(ROOT, 'android', appKey);
  const resDir = path.join(appDir, 'res');
  const assetsDir = path.join(appDir, 'assets');
  const buildDir = path.join(appDir, 'build');
  const genDir = path.join(buildDir, 'gen');
  const classesDir = path.join(buildDir, 'classes');
  const dexDir = path.join(buildDir, 'dex');

  fs.rmSync(buildDir, { recursive: true, force: true });
  fs.mkdirSync(genDir, { recursive: true });
  fs.mkdirSync(classesDir, { recursive: true });
  fs.mkdirSync(dexDir, { recursive: true });

  // 1. Generate multi-DPI & adaptive icons
  execFileSync('python3', [path.join(ROOT, 'scripts', 'generate-icons.py'), appKey, resDir], { stdio: 'pipe' });

  // 2. Bundle app.js cleanly from TDD-verified engine + save storage + mobile UI
  bundleAppJs(appKey);

  // 3. Compile Android resources
  const resZip = path.join(buildDir, 'res.zip');
  execFileSync(path.join(BUILD_TOOLS, 'aapt2'), ['compile', '--dir', resDir, '-o', resZip], { stdio: 'pipe' });

  // 4. Link APK + assets + generate R.java
  const linkedApk = path.join(buildDir, 'linked.apk');
  execFileSync(path.join(BUILD_TOOLS, 'aapt2'), [
    'link',
    '-o', linkedApk,
    '-I', ANDROID_JAR,
    '--manifest', path.join(appDir, 'AndroidManifest.xml'),
    '--java', genDir,
    '--min-sdk-version', '26',
    '--target-sdk-version', '35',
    '--version-code', '109',
    '--version-name', '1.8.0',
    '-A', assetsDir,
    '--auto-add-overlay',
    resZip
  ], { stdio: 'pipe' });

  // 5. Compile Java sources (MainActivity + R.java)
  const javaFiles = [
    ...walkFiles(path.join(appDir, 'src'), '.java'),
    ...walkFiles(genDir, '.java')
  ];
  execFileSync('javac', [
    '--release', '11',
    '-classpath', ANDROID_JAR,
    '-d', classesDir,
    ...javaFiles
  ], { stdio: 'pipe' });

  // 6. Convert all .class files (including inner classes) to classes.dex via d8
  const classFiles = walkFiles(classesDir, '.class');
  execFileSync(path.join(BUILD_TOOLS, 'd8'), [
    '--lib', ANDROID_JAR,
    '--min-api', '26',
    '--release',
    '--output', dexDir,
    ...classFiles
  ], { stdio: 'pipe' });

  // 7. Inject classes.dex into linked APK
  execFileSync('python3', [
    '-c',
    'import sys, zipfile; z=zipfile.ZipFile(sys.argv[1],"a",zipfile.ZIP_DEFLATED); z.write(sys.argv[2],"classes.dex"); z.close()',
    linkedApk,
    path.join(dexDir, 'classes.dex')
  ], { stdio: 'pipe' });

  // 8. Zipalign
  const alignedApk = path.join(buildDir, 'aligned.apk');
  execFileSync(path.join(BUILD_TOOLS, 'zipalign'), ['-p', '-f', '4', linkedApk, alignedApk], { stdio: 'pipe' });

  // 9. Sign v1 + v2 + v3
  fs.mkdirSync(APKS_DIR, { recursive: true });
  const finalApk = path.join(APKS_DIR, apkFileName);
  execFileSync(path.join(BUILD_TOOLS, 'apksigner'), [
    'sign',
    '--ks', KEYSTORE_PATH,
    '--ks-pass', 'pass:cleanroom2026',
    '--key-pass', 'pass:cleanroom2026',
    '--ks-key-alias', 'cleanroom',
    '--v1-signing-enabled', 'true',
    '--v2-signing-enabled', 'true',
    '--v3-signing-enabled', 'true',
    '--out', finalApk,
    alignedApk
  ], { stdio: 'pipe' });

  // Optional convenience copies when destination directories exist and are writable
  if (fs.existsSync('/home/antigravity')) {
    try {
      fs.accessSync('/home/antigravity', fs.constants.W_OK);
      fs.copyFileSync(finalApk, path.join('/home/antigravity', homeCopyName));
    } catch {
      // Ignore non-writable fallback path outside devbox
    }
  }
  if (ARTIFACT_DIR && fs.existsSync(ARTIFACT_DIR)) {
    fs.copyFileSync(finalApk, path.join(ARTIFACT_DIR, homeCopyName));
  }

  return finalApk;
}

ensureKeystore();
const out1 = buildApk({
  appKey: 'apexshift',
  apkFileName: 'ApexShift-v1.8.0-release.apk',
  homeCopyName: 'ApexShift.apk'
});
const out2 = buildApk({
  appKey: 'abyssalrift',
  apkFileName: 'AbyssalRift-v1.8.0-release.apk',
  homeCopyName: 'AbyssalRift.apk'
});
const out3 = buildApk({
  appKey: 'outbreakprotocol',
  apkFileName: 'OutbreakProtocol-v1.8.0-release.apk',
  homeCopyName: 'OutbreakProtocol.apk'
});
const out4 = buildApk({
  appKey: 'blokemons',
  apkFileName: 'Blokemons-v1.8.0-release.apk',
  homeCopyName: 'Blokemons.apk'
});

console.log(JSON.stringify({ built: [out1, out2, out3, out4] }, null, 2));
