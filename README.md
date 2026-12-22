# Cleanroom Mobile Arcade

Clean-room original mobile arcade games featuring deterministic simulation engines, automated test suites, offline mobile WebView shells, illustrated sprites, and signed Android release APKs.

## Included Games

1. **Blokemons** (`com.cleanroomarcade.blokemons`) — *Updated in v1.8.0 — District Biomes & Turbomutt!*
   - Clean-room 100% offline portrait **Street-Map Creature Catcher** with **8 base + 5 bespoke evolved illustrated species** (**`Arcvault`**, **`Bastionmoss`**, **`Turbomutt`**, **`Furnaceowl`**, **`Titanframe`** — 13 unique creature sprites / 16 forms!), **4 explorable District Biome zones** (*Central Plaza*, *Canal Pier*, *Foundry Row*, *Skyline Roofs*) with ambient map tinting & biome-weighted spawns, **Raid Tower** off-screen compass arrow, **side-by-side Bloké-Dex Evolution Showcase** (`X/8 Caught · Y/8 Evolved · ★ Z Gilded`), **Catch Streak** Flux multiplier (up to `+50%`), **3-v-3 Street League** rival ladder with **Shields**, **Switching**, and an **8-Element Effectiveness Matrix**, **Daily Street Streak** (Day 1–7), **Buddy Walk** partner with evolved sprites, **★ Gilded** variants, **Dynamic Weather**, **Field Research Quests**, **Supply Beacons**, flick **curveball** captures, distance **Egg** hatching, and **offline JSON Save Export / Import** + dynamic `PackageManager` version reporting.
2. **Outbreak Protocol: Tactical Survivor** (`com.cleanroomarcade.outbreakprotocol`)
   - Clean-room 1-thumb portrait bullet-heaven survivor with **420-enemy spatial-hash swarms**, fast `runner` flankers, **Horde Rush** encirclement surges, kill-streak **Combo & Overdrive**, **60Hz fixed-timestep physics** with `prevX/prevY` render interpolation, pre-baked Canvas 2D renderer, pooled decals/particles/damage numbers, decoupled directional facing (`Shotgun → Vulcan Minigun`, `6-Shot Revolver → Dual Reaper`), `Kunai → Spirit Shuriken`, `Singularity Rifle → Gloom Nova` domes, `6×6` EVOs, `Destroyer` fusion, Boss Cages, Armory upgrades, and **offline JSON Save Export / Import**.
3. **Apex Shift: Street Drag** (`com.cleanroomarcade.apexshift`)
   - Clean-room 1/4-mile and 1/2-mile street drag racing game with staging RPM launch control, multi-gear shift zones, nitrous boost, garage upgrades, dyno tuning, night street visuals, and boss tiers.
4. **Abyssal Rift: Immortal** (`com.cleanroomarcade.abyssalrift`)
   - Clean-room isometric action RPG featuring 3 playable hero classes (`Vanguard`, `Arcanist`, `Gravewarden`), illustrated sprites, skill cooldowns, slotted gems, legendary gear essences, and scaling rift tiers.

## Direct Android APK Downloads

Download the latest signed Android APKs (API 36, `versionCode 110`) from the [GitHub Release v1.9.0](https://github.com/Scofather/cleanroom-mobile-arcade/releases/tag/v1.9.0) page or directly below:

- **Blokemons (`Blokemons-v1.9.0-release.apk`)** — `1,321,657` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.9.0/apks/Blokemons-v1.9.0-release.apk`
  - SHA-256: `f9b00ebbceebdd0b8c1dcf0af0dd4bc334d58c2ecfed98334545d6b09ed7a177`
- **Outbreak Protocol (`OutbreakProtocol-v1.9.0-release.apk`)** — `440,310` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.9.0/apks/OutbreakProtocol-v1.9.0-release.apk`
  - SHA-256: `3beecc10b7b5e9d2be39410e9ae6fa0324b892ff2cfd9d1c302fd5ff00629af3`
- **Apex Shift (`ApexShift-v1.9.0-release.apk`)** — `1,124,134` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.9.0/apks/ApexShift-v1.9.0-release.apk`
  - SHA-256: `aa9c1e9765ee655c46ce8559088e4c86a1bea69da1f71575cd444119bd17886b`
- **Abyssal Rift (`AbyssalRift-v1.9.0-release.apk`)** — `1,587,243` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.9.0/apks/AbyssalRift-v1.9.0-release.apk`
  - SHA-256: `4461eae415e47f5935266b717b2fd9f88be88ece1f7b9564c2a1b7a80c4d0753`

> Note: `CardVaultScanner-v1.1.0-release.apk` and `SectorCommand-v1.1.0-release.apk` are also present in `apks/` from earlier standalone releases (`cardvault-v1.1.0` and `sector-command-v1.1.0`).

## Installing on Android

1. Tap a `.apk` download link above on your Android phone (Android 8.0+ / API 26+).
2. Open the downloaded file from your browser Downloads or Files app and allow **"Install unknown apps"** if prompted.
3. All four apps run 100% offline with zero network permissions (`VIBRATE` only) and save progress locally on device.

## Development & Building Locally

```bash
npm test
node scripts/build-apks.mjs
node scripts/build-aabs.mjs          # requires bundletool jar (BUNDLETOOL_JAR env var or /tmp/bundletool/bundletool-all-1.18.3.jar)
node scripts/capture-screenshots.mjs # captures 1080x1920 portrait PNGs to docs/play-store/assets/screenshots/
```

For Google Play Store uploads, supply your private upload keystore via `CLEANROOM_KEYSTORE_PATH`, `CLEANROOM_KEYSTORE_PASS`, `CLEANROOM_KEY_PASS`, and `CLEANROOM_KEY_ALIAS` (do not upload binaries signed with the local dev fallback keystore).
