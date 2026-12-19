# Cleanroom Mobile Arcade

Clean-room original mobile arcade games featuring deterministic simulation engines, automated test suites, offline mobile WebView shells, illustrated sprites, and signed Android release APKs.

## Included Games

1. **Blokemons** (`com.cleanroomarcade.blokemons`) — *New in v1.5.0*
   - Clean-room 100% offline portrait **Street-Map Creature Catcher** with original illustrated twilight city-block creatures (`Voltbox → Arcvault`, `Mossbrick → Bastionmoss`, `Hydromutt → Turbomutt`, `Kilnowl → Furnaceowl`, `Ironcrane → Titanframe`), 1-thumb analog roaming over seamless city blocks, **Supply Beacon** spinning (Orbs, Berries, Flux, Eggs), flick **curveball** captures into shrinking timing rings (`Normal` / `Great` / `Excellent`), distance **Egg** incubation & hatching, dual-currency **Flux + Core Shard** Power Up & Evolution, **Ironcrane Raid Tower** tap/charge/dodge battles, and **offline JSON Save Export / Import** (`Copy JSON`, `ACTION_SEND` share / `.json` download, `.json` file picker, strict validation) with dynamic `PackageManager` version reporting.
2. **Outbreak Protocol: Tactical Survivor** (`com.cleanroomarcade.outbreakprotocol`)
   - Clean-room 1-thumb portrait bullet-heaven survivor with **420-enemy spatial-hash swarms**, fast `runner` flankers, **Horde Rush** encirclement surges, kill-streak **Combo & Overdrive**, **60Hz fixed-timestep physics** with `prevX/prevY` render interpolation, pre-baked Canvas 2D renderer, pooled decals/particles/damage numbers, decoupled directional facing (`Shotgun → Vulcan Minigun`, `6-Shot Revolver → Dual Reaper`), `Kunai → Spirit Shuriken`, `Singularity Rifle → Gloom Nova` domes, `6×6` EVOs, `Destroyer` fusion, Boss Cages, Armory upgrades, and **offline JSON Save Export / Import**.
3. **Apex Shift: Street Drag** (`com.cleanroom.apexshift`)
   - Clean-room 1/4-mile and 1/2-mile street drag racing game with staging RPM launch control, multi-gear shift zones, nitrous boost, garage upgrades, dyno tuning, night street visuals, and boss tiers.
4. **Abyssal Rift: Immortal** (`com.cleanroom.abyssalrift`)
   - Clean-room isometric action RPG featuring 3 playable hero classes (`Vanguard`, `Arcanist`, `Gravewarden`), illustrated sprites, skill cooldowns, slotted gems, legendary gear essences, and scaling rift tiers.

## Direct Android APK Downloads

Download the latest signed Android APKs from the [GitHub Release v1.5.0](https://github.com/Scofather/cleanroom-mobile-arcade/releases/tag/v1.5.0) page or directly below:

- **Blokemons (`Blokemons-v1.5.0-release.apk`)** — `579,716` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.5.0/apks/Blokemons-v1.5.0-release.apk`
  - SHA-256: `34150967f6813a9fe34b7e3fd72a157d1329abe4c137a9ef4154a0f407e85174`
- **Outbreak Protocol (`OutbreakProtocol-v1.5.0-release.apk`)** — `436,214` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.5.0/apks/OutbreakProtocol-v1.5.0-release.apk`
  - SHA-256: `890525191eb6ff47aa28b6394741253b9fb8181aa145690ace2e3c4ab46273a4`
- **Apex Shift (`ApexShift-v1.5.0-release.apk`)** — `1,124,134` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.5.0/apks/ApexShift-v1.5.0-release.apk`
  - SHA-256: `8bd58c5fa5a290c3ae7ea0896b36bd970653c7a244f7ea8f8ef30b1ece0db9ef`
- **Abyssal Rift (`AbyssalRift-v1.5.0-release.apk`)** — `1,583,147` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.5.0/apks/AbyssalRift-v1.5.0-release.apk`
  - SHA-256: `43522e167b4fd9ecafe5761cbc394f3a8e8634102ff781665588724bef747bd1`

## Installing on Android

1. Tap a `.apk` download link above on your Android phone (Android 8.0+ / API 26+).
2. Open the downloaded file from your browser Downloads or Files app and allow **"Install unknown apps"** if prompted.
3. All four apps run 100% offline with zero network permissions (`VIBRATE` only) and save progress locally on device.

## Development & Building Locally

Run the automated engine and packaging test suite:

```bash
npm test
```

Compile, align, and sign all four release APKs locally (requires Android SDK 35 build-tools and JDK 11+):

```bash
node scripts/build-apks.mjs
```
