#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const ARTIFACT_DIR = process.env.ARTIFACT_DIR || '';
const BUILD_TOOLS = '/opt/android-sdk/build-tools/35.0.0';
const ANDROID_JAR = '/opt/android-sdk/platforms/android-36/android.jar';
const KEYSTORE_DIR = path.join(ROOT, 'android', 'keystore');
// For Google Play uploads, set CLEANROOM_KEYSTORE_PATH / CLEANROOM_KEYSTORE_PASS /
// CLEANROOM_KEY_PASS / CLEANROOM_KEY_ALIAS to your private upload keystore.
// Do NOT upload binaries signed with the local dev fallback password to Google Play.
const KEYSTORE_PATH = process.env.CLEANROOM_KEYSTORE_PATH || path.join(KEYSTORE_DIR, 'cleanroom-release.p12');
const KEYSTORE_PASS = process.env.CLEANROOM_KEYSTORE_PASS || 'cleanroom2026';
const KEY_PASS = process.env.CLEANROOM_KEY_PASS || KEYSTORE_PASS;
const KEY_ALIAS = process.env.CLEANROOM_KEY_ALIAS || 'cleanroom';
const VERSION_CODE = '110';
const VERSION_NAME = '1.9.0';
// Apps released ahead of the others. Pass app keys as arguments to build only those.
const APP_VERSIONS = { blokemons: { code: '111', name: '1.9.1' } };
const versionFor = (appKey) => APP_VERSIONS[appKey] || { code: VERSION_CODE, name: VERSION_NAME };
const ONLY = process.argv.slice(2);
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
  if (process.env.CLEANROOM_KEYSTORE_PATH) {
    if (!fs.existsSync(KEYSTORE_PATH)) {
      throw new Error(`CLEANROOM_KEYSTORE_PATH not found: ${KEYSTORE_PATH}`);
    }
    return;
  }
  fs.mkdirSync(KEYSTORE_DIR, { recursive: true });
  if (fs.existsSync(KEYSTORE_PATH)) return;
  execFileSync('keytool', [
    '-genkeypair', '-v',
    '-keystore', KEYSTORE_PATH,
    '-storetype', 'PKCS12',
    '-alias', KEY_ALIAS,
    '-keyalg', 'RSA',
    '-keysize', '2048',
    '-validity', '10000',
    '-storepass', KEYSTORE_PASS,
    '-keypass', KEY_PASS,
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
    '--target-sdk-version', '36',
    '--version-code', versionFor(appKey).code,
    '--version-name', versionFor(appKey).name,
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

  // 9. Sign v1 + v2 + v3 (disable v4 so no stray .idsig files are written)
  fs.mkdirSync(APKS_DIR, { recursive: true });
  const finalApk = path.join(APKS_DIR, apkFileName);
  execFileSync(path.join(BUILD_TOOLS, 'apksigner'), [
    'sign',
    '--ks', KEYSTORE_PATH,
    '--ks-pass', `pass:${KEYSTORE_PASS}`,
    '--key-pass', `pass:${KEY_PASS}`,
    '--ks-key-alias', KEY_ALIAS,
    '--v1-signing-enabled', 'true',
    '--v2-signing-enabled', 'true',
    '--v3-signing-enabled', 'true',
    '--v4-signing-enabled', 'false',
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
const built = [
  { appKey: 'apexshift', title: 'ApexShift', homeCopyName: 'ApexShift.apk' },
  { appKey: 'abyssalrift', title: 'AbyssalRift', homeCopyName: 'AbyssalRift.apk' },
  { appKey: 'outbreakprotocol', title: 'OutbreakProtocol', homeCopyName: 'OutbreakProtocol.apk' },
  { appKey: 'blokemons', title: 'Blokemons', homeCopyName: 'Blokemons.apk' }
]
  .filter(({ appKey }) => !ONLY.length || ONLY.includes(appKey))
  .map(({ title, ...app }) => buildApk({ ...app, apkFileName: `${title}-v${versionFor(app.appKey).name}-release.apk` }));

console.log(JSON.stringify({ built }, null, 2));
