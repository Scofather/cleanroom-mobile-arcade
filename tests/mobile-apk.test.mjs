import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import {
  createInitialGarageState,
  purchaseUpgrade,
  purchaseCar,
  tuneCar,
  recordRaceOutcome,
  RACE_EVENTS
} from '../src/drag-engine.mjs';
import {
  createArpgGameState,
  equipBagItem,
  upgradeGemRank,
  upgradeGearSlotRank,
  awardParagonXp,
  stepArpgWorld
} from '../src/arpg-engine.mjs';
import {
  serializeGarageSave,
  hydrateGarageSave,
  serializeArpgSave,
  hydrateArpgSave,
  serializeSurvivorSave,
  hydrateSurvivorSave,
  parseSurvivorSaveImport
} from '../src/save-storage.mjs';
import {
  createInitialSurvivorMeta,
  selectPrimaryWeapon,
  purchaseArmoryUpgrade,
  purchaseTalentRank,
  recordRunSummary
} from '../src/survivor-engine.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const SDK = [
  process.env.ANDROID_HOME,
  process.env.ANDROID_SDK_ROOT,
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk'),
  '/opt/android-sdk'
].find((dir) => dir && fs.existsSync(path.join(dir, 'build-tools')));
const BUILD_TOOLS = SDK && path.join(SDK, 'build-tools', fs.readdirSync(path.join(SDK, 'build-tools')).sort().at(-1));

test('garage save serialization round-trips upgrades, unlocked cars, tuning, finishes, and bosses; rejects corrupt input safely', () => {
  let g = createInitialGarageState();
  g = { ...g, cash: 95000 };
  g = purchaseCar(g, 'kurogane-rz34').state;
  g = purchaseUpgrade(g, 'kurogane-rz34', 'turbo').state;
  g = tuneCar(g, 'kurogane-rz34', { n2oRatio: 0.78, finalDrive: 3.41, tirePsi: 24 });
  g.ownedCars['kurogane-rz34'].paint = '#dc2626';
  g = recordRaceOutcome(g, true, RACE_EVENTS.find((e) => e.kind === 'boss'));

  const json = serializeGarageSave(g);
  const restored = hydrateGarageSave(json);

  assert.equal(restored.selectedCarId, 'kurogane-rz34');
  assert.equal(restored.cash, g.cash);
  assert.equal(restored.wins, 1);
  assert.equal(restored.defeatedBosses.includes('boss-t1'), true);
  assert.equal(restored.ownedCars['kurogane-rz34'].upgrades.turbo, 1);
  assert.equal(restored.ownedCars['kurogane-rz34'].tuning.finalDrive, 3.41);
  assert.equal(restored.ownedCars['kurogane-rz34'].paint, '#dc2626');

  for (const bad of [null, '', '{broken', '{"cash":"nan"}']) {
    const fallback = hydrateGarageSave(bad);
    assert.equal(fallback.selectedCarId, 'vortex-gt4');
    assert.equal(fallback.cash, 18500);
  }
});

test('ARPG save serialization round-trips all 3 classes, gear essences, gem ranks, and restores functional _rng', () => {
  const profiles = {
    vanguard: createArpgGameState({ classId: 'vanguard', seed: 101 }),
    arcanist: createArpgGameState({ classId: 'arcanist', seed: 202 }),
    gravewarden: createArpgGameState({ classId: 'gravewarden', seed: 303 })
  };

  const arc = profiles.arcanist;
  arc.riftTier = 4;
  arc.player.gold = 1420;
  arc.player.scrap = 85;
  arc.player.gemFragments = 12;
  arc.player.bag.push({
    id: 'item-test-leg',
    name: 'Emberforged Spellstaff',
    slot: 'weapon',
    rarity: 'legendary',
    combatRating: 110,
    bonusHp: 90,
    essence: { id: 'meteor_shower', name: 'Skyfall Mantle', skillId: 'meteor', desc: 'Molten Meteor radius +25% & +25% Impact' },
    classId: 'arcanist'
  });
  equipBagItem(arc, 'item-test-leg');
  upgradeGemRank(arc, 0);
  upgradeGearSlotRank(arc, 'weapon');
  awardParagonXp(arc, 240);

  const json = serializeArpgSave(profiles, 'arcanist');
  const hydrated = hydrateArpgSave(json);

  assert.equal(hydrated.activeClassId, 'arcanist');
  assert.equal(hydrated.profiles.arcanist.riftTier, 4);
  assert.equal(hydrated.profiles.arcanist.player.gold, 1420);
  assert.equal(hydrated.profiles.arcanist.player.gear.weapon.essence.id, 'meteor_shower');
  assert.equal(hydrated.profiles.arcanist.player.gems[0].rank, 2);
  assert.equal(hydrated.profiles.arcanist.player.slotRanks.weapon, 1);
  assert.equal(hydrated.profiles.arcanist.player.paragonLevel, arc.player.paragonLevel);
  assert.equal(hydrated.profiles.arcanist.player.paragonXp, arc.player.paragonXp);
  assert.equal(hydrated.profiles.arcanist.player.combatRating, arc.player.combatRating);
  assert.equal(typeof hydrated.profiles.arcanist._rng, 'function');

  // Legacy v1.8.0 save missing paragon fields must default safely to 0
  const legacyObj = JSON.parse(json);
  delete legacyObj.profiles.arcanist.player.paragonLevel;
  delete legacyObj.profiles.arcanist.player.paragonXp;
  const legacyHydrated = hydrateArpgSave(JSON.stringify(legacyObj));
  assert.equal(legacyHydrated.profiles.arcanist.player.paragonLevel, 0);
  assert.equal(legacyHydrated.profiles.arcanist.player.paragonXp, 0);

  // Ensure restored state runs world ticks without errors
  stepArpgWorld(hydrated.profiles.arcanist, 0.05, { dx: 1, dy: 0 });
  assert.equal(hydrated.profiles.arcanist.time > 0, true);

  const fallback = hydrateArpgSave('not-json');
  assert.equal(fallback.activeClassId, 'vanguard');
  assert.ok(fallback.profiles.gravewarden);
});

test('Survivor meta save serialization round-trips gold, blueprints, selectedWeaponId, armoryRanks, talentRanks, and rejects corrupt JSON safely', () => {
  let meta = createInitialSurvivorMeta();
  meta = selectPrimaryWeapon(meta, 'revolver').meta;
  meta = purchaseArmoryUpgrade(meta, 'atk').meta;
  meta = purchaseTalentRank(meta, 'vitality').meta;
  meta = recordRunSummary(meta, { runStatus: 'victory', chapter: 1, chapterTime: 360, kills: 145, goldEarned: 320, blueprintsEarned: 3 });

  const json = serializeSurvivorSave(meta);
  const restored = hydrateSurvivorSave(json);

  assert.equal(restored.selectedWeaponId, 'revolver');
  assert.equal(restored.armoryRanks.atk, 1);
  assert.equal(restored.talentRanks.vitality, 1);
  assert.equal(restored.talentRanks.greed, 0);
  assert.equal(restored.highestChapterUnlocked, 2);
  assert.equal(restored.victories, 1);
  assert.equal(restored.totalKills, 145);
  assert.equal(restored.gold, meta.gold);
  assert.equal(restored.blueprints, meta.blueprints);

  // Legacy v1.8.0 save missing talentRanks must default cleanly to zeros
  const legacyObj = JSON.parse(json);
  delete legacyObj.survivor.talentRanks;
  const legacyRestored = hydrateSurvivorSave(JSON.stringify(legacyObj));
  assert.deepEqual(legacyRestored.talentRanks, { vitality: 0, greed: 0, crit: 0, magnetism: 0 });
  const legacyImport = parseSurvivorSaveImport(JSON.stringify(legacyObj));
  assert.equal(legacyImport.ok, true);
  assert.deepEqual(legacyImport.meta.talentRanks, { vitality: 0, greed: 0, crit: 0, magnetism: 0 });

  for (const bad of [null, '', '{bad', '{"gold":-50}']) {
    const fb = hydrateSurvivorSave(bad);
    assert.equal(fb.selectedWeaponId, 'shotgun');
    assert.equal(fb.gold, 400);
    assert.equal(fb.highestChapterUnlocked, 1);
  }
});

test('parseSurvivorSaveImport accepts valid exported JSON, rejects corrupt/wrong-schema payloads, and Outbreak MainActivity avoids stale hardcoded versions', () => {
  let meta = createInitialSurvivorMeta();
  meta = selectPrimaryWeapon(meta, 'kunai').meta;
  meta = { ...meta, gold: 1234, blueprints: 9, highestChapterUnlocked: 3, victories: 2, totalKills: 912 };
  const exported = serializeSurvivorSave(meta);

  const okRes = parseSurvivorSaveImport(exported);
  assert.equal(okRes.ok, true);
  assert.equal(okRes.meta.gold, 1234);
  assert.equal(okRes.meta.blueprints, 9);
  assert.equal(okRes.meta.selectedWeaponId, 'kunai');
  assert.equal(okRes.meta.highestChapterUnlocked, 3);
  assert.equal(okRes.meta.victories, 2);
  assert.equal(okRes.meta.totalKills, 912);

  // Also reject invalid/corrupt/negative/wrong-version inputs strictly
  for (const bad of ['', '   ', '{broken', '[]', '123', '{}', '{"version":2,"survivor":{"gold":100}}', '{"version":1,"survivor":{"gold":-5}}', '{"gold":"abc"}']) {
    const res = parseSurvivorSaveImport(bad);
    assert.equal(res.ok, false, `Expected invalid import rejection for: ${bad}`);
    assert.equal(typeof res.error, 'string');
  }

  const mainJava = fs.readFileSync(
    path.join(ROOT, 'android', 'outbreakprotocol', 'src', 'com', 'cleanroomarcade', 'outbreakprotocol', 'MainActivity.java'),
    'utf8'
  );
  assert.equal(/\\"version\\":\\"\d+\.\d+\.\d+\\"/.test(mainJava), false, 'MainActivity.getAppInfo() must not hardcode a stale version string');
  assert.equal(mainJava.includes('getPackageInfo'), true, 'MainActivity.getAppInfo() should read versionName dynamically from PackageManager');
});

function extractCssClassSelectors(cssText) {
  const classes = new Set();
  for (const m of cssText.matchAll(/\.([a-zA-Z_][a-zA-Z0-9_-]*)/g)) {
    classes.add(m[1]);
  }
  return classes;
}

function extractHtmlClasses(text) {
  const cleaned = text.replace(/\$\{[^}]*\}/g, ' ');
  const found = new Set();
  for (const m of cleaned.matchAll(/class="([^"]+)"/g)) {
    for (const tok of m[1].trim().split(/\s+/)) {
      if (tok) {
        found.add(tok);
      }
    }
  }
  return found;
}

test('offline APK web assets contain zero external URLs, zero purple tokens, and full CSS class coverage', () => {
  const hookOnly = new Set(['nav-tab', 'cam-btn', 'cls-btn', 'skill-btn']);
  for (const app of ['apexshift', 'abyssalrift', 'outbreakprotocol', 'blokemons']) {
    const assetDir = path.join(ROOT, 'android', app, 'assets');
    const html = fs.readFileSync(path.join(assetDir, 'index.html'), 'utf8');
    const css = fs.readFileSync(path.join(assetDir, 'mobile.css'), 'utf8');
    const js = fs.readFileSync(path.join(assetDir, 'app.js'), 'utf8');

    for (const [name, content] of [['index.html', html], ['mobile.css', css], ['app.js', js]]) {
      assert.equal(/https?:\/\//i.test(content), false, `${app}/${name} must not contain external http(s) URLs`);
      assert.equal(/(purple|violet|#8b5cf6|#a855f7)/i.test(content), false, `${app}/${name} must not contain purple tokens`);
    }

    const definedCss = extractCssClassSelectors(css);
    const usedHtml = extractHtmlClasses(html);
    const usedJs = extractHtmlClasses(js);
    for (const cls of [...usedHtml, ...usedJs]) {
      if (hookOnly.has(cls)) continue;
      assert.equal(definedCss.has(cls), true, `${app} uses class "${cls}" missing from mobile.css`);
    }
  }
});

test('all four signed Android release APKs pass zipalign, apksigner verify, and contain required entries', { skip: BUILD_TOOLS ? false : 'Android build-tools not found (set ANDROID_HOME)' }, () => {
  const apks = [
    path.join(ROOT, 'apks', 'ApexShift-v1.9.0-release.apk'),
    path.join(ROOT, 'apks', 'AbyssalRift-v1.9.0-release.apk'),
    path.join(ROOT, 'apks', 'OutbreakProtocol-v1.9.0-release.apk'),
    path.join(ROOT, 'apks', 'Blokemons-v1.9.0-release.apk')
  ];

  const blkMainJava = fs.readFileSync(
    path.join(ROOT, 'android', 'blokemons', 'src', 'com', 'cleanroomarcade', 'blokemons', 'MainActivity.java'),
    'utf8'
  );
  assert.equal(/\\"version\\":\\"\d+\.\d+\.\d+\\"/.test(blkMainJava), false, 'Blokemons MainActivity must not hardcode version');
  assert.equal(blkMainJava.includes('getPackageInfo'), true, 'Blokemons MainActivity should read version dynamically');

  for (const apkPath of apks) {
    assert.equal(fs.existsSync(apkPath), true, `Missing APK: ${apkPath}`);
    const stat = fs.statSync(apkPath);
    assert.equal(stat.size > 40 * 1024, true, `APK unexpectedly small: ${stat.size} bytes`);

    execFileSync(path.join(BUILD_TOOLS, process.platform === 'win32' ? 'zipalign.exe' : 'zipalign'), ['-c', '4', apkPath], { stdio: 'pipe' });
    // apksigner is a .bat on Windows, so run its jar directly on every platform.
    execFileSync('java', ['-jar', path.join(BUILD_TOOLS, 'lib', 'apksigner.jar'), 'verify', apkPath], { stdio: 'pipe' });

    const entriesRaw = execFileSync(
      process.platform === 'win32' ? 'python' : 'python3',
      ['-c', 'import sys, zipfile; print("\\n".join(zipfile.ZipFile(sys.argv[1]).namelist()))', apkPath],
      { encoding: 'utf8' }
    );
    const entries = new Set(entriesRaw.trim().split(/\r?\n/));

    for (const req of ['AndroidManifest.xml', 'classes.dex', 'resources.arsc', 'assets/index.html', 'assets/mobile.css', 'assets/app.js', 'res/mipmap-anydpi-v26/ic_launcher.xml']) {
      assert.equal(entries.has(req), true, `${apkPath} missing entry ${req}`);
    }
    const hasXxxhdpi =
      entries.has('res/mipmap-xxxhdpi-v4/ic_launcher.png') ||
      entries.has('res/mipmap-xxxhdpi/ic_launcher.png');
    assert.equal(hasXxxhdpi, true, `${apkPath} missing xxxhdpi launcher icon`);
  }
});
