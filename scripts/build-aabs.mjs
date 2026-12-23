#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const BUILD_TOOLS = '/opt/android-sdk/build-tools/35.0.0';
const ANDROID_JAR = '/opt/android-sdk/platforms/android-36/android.jar';
const BUNDLETOOL_JAR = process.env.BUNDLETOOL_JAR || '/tmp/bundletool/bundletool-all-1.18.3.jar';
const KEYSTORE_DIR = path.join(ROOT, 'android', 'keystore');
// For Google Play uploads, set CLEANROOM_KEYSTORE_PATH / CLEANROOM_KEYSTORE_PASS /
// CLEANROOM_KEY_PASS / CLEANROOM_KEY_ALIAS to your private upload keystore.
// Do NOT upload bundles signed with the local dev fallback password to Google Play.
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
const AABS_DIR = path.join(ROOT, 'aabs');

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
  if (!fs.existsSync(dir)) return results;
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

function buildAab({ appKey, aabFileName }) {
  if (!fs.existsSync(BUNDLETOOL_JAR)) {
    throw new Error(`bundletool jar not found at ${BUNDLETOOL_JAR}. Set BUNDLETOOL_JAR or download bundletool-all-1.18.3.jar.`);
  }
  const appDir = path.join(ROOT, 'android', appKey);
  const resDir = path.join(appDir, 'res');
  const assetsDir = path.join(appDir, 'assets');
  const buildDir = path.join(appDir, 'build-aab');
  const genDir = path.join(buildDir, 'gen');
  const classesDir = path.join(buildDir, 'classes');
  const dexDir = path.join(buildDir, 'dex');
  const protoZip = path.join(buildDir, 'proto.zip');
  const baseZip = path.join(buildDir, 'base.zip');

  fs.rmSync(buildDir, { recursive: true, force: true });
  fs.mkdirSync(genDir, { recursive: true });
  fs.mkdirSync(classesDir, { recursive: true });
  fs.mkdirSync(dexDir, { recursive: true });

  // 1. Compile resources
  const resZip = path.join(buildDir, 'res.zip');
  execFileSync(path.join(BUILD_TOOLS, 'aapt2'), ['compile', '--dir', resDir, '-o', resZip], { stdio: 'pipe' });

  // 2. Link resources in protobuf format (required for Android App Bundle base module)
  execFileSync(path.join(BUILD_TOOLS, 'aapt2'), [
    'link',
    '--proto-format',
    '-o', protoZip,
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

  // 3. Compile Java sources (MainActivity + R.java)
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

  // 4. Convert bytecode to classes.dex via d8
  const classFiles = walkFiles(classesDir, '.class');
  execFileSync(path.join(BUILD_TOOLS, 'd8'), [
    '--lib', ANDROID_JAR,
    '--min-api', '26',
    '--release',
    '--output', dexDir,
    ...classFiles
  ], { stdio: 'pipe' });

  // 5. Repackage proto output into bundletool base.zip layout:
  //    manifest/AndroidManifest.xml, resources.pb, res/**, assets/**, dex/classes.dex
  const pyScript = `
import sys, zipfile
proto_path, dex_path, out_path = sys.argv[1], sys.argv[2], sys.argv[3]
with zipfile.ZipFile(proto_path, 'r') as src, zipfile.ZipFile(out_path, 'w', zipfile.ZIP_DEFLATED) as dst:
    for info in src.infolist():
        name = info.filename
        if name.endswith('/'):
            continue
        data = src.read(name)
        if name == 'AndroidManifest.xml':
            dst.writestr('manifest/AndroidManifest.xml', data)
        elif name == 'resources.pb' or name.startswith('res/') or name.startswith('assets/'):
            dst.writestr(name, data)
    dst.write(dex_path, 'dex/classes.dex')
`;
  execFileSync('python3', ['-c', pyScript, protoZip, path.join(dexDir, 'classes.dex'), baseZip], { stdio: 'pipe' });

  // 6. Build .aab via bundletool
  fs.mkdirSync(AABS_DIR, { recursive: true });
  const finalAab = path.join(AABS_DIR, aabFileName);
  fs.rmSync(finalAab, { force: true });
  execFileSync('java', [
    '-jar', BUNDLETOOL_JAR,
    'build-bundle',
    `--modules=${baseZip}`,
    `--output=${finalAab}`
  ], { stdio: 'pipe' });

  // 7. Sign .aab with jarsigner (SHA256withRSA / SHA-256)
  execFileSync('jarsigner', [
    '-keystore', KEYSTORE_PATH,
    '-storetype', 'PKCS12',
    '-storepass', KEYSTORE_PASS,
    '-keypass', KEY_PASS,
    '-sigalg', 'SHA256withRSA',
    '-digestalg', 'SHA-256',
    finalAab,
    KEY_ALIAS
  ], { stdio: 'pipe' });

  // 8. Validate structure and signature
  execFileSync('java', ['-jar', BUNDLETOOL_JAR, 'validate', `--bundle=${finalAab}`], { stdio: 'pipe' });
  execFileSync('jarsigner', ['-verify', finalAab], { stdio: 'pipe' });

  fs.rmSync(buildDir, { recursive: true, force: true });
  return finalAab;
}

ensureKeystore();
const built = [
  { appKey: 'apexshift', title: 'ApexShift' },
  { appKey: 'abyssalrift', title: 'AbyssalRift' },
  { appKey: 'outbreakprotocol', title: 'OutbreakProtocol' },
  { appKey: 'blokemons', title: 'Blokemons' }
]
  .filter(({ appKey }) => !ONLY.length || ONLY.includes(appKey))
  .map(({ title, ...app }) => buildAab({ ...app, aabFileName: `${title}-v${versionFor(app.appKey).name}-release.aab` }));

console.log(JSON.stringify({ built }, null, 2));
