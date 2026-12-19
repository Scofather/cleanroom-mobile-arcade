# Cleanroom Mobile Arcade

Clean-room original mobile arcade games featuring deterministic simulation engines, automated test suites, offline mobile WebView shells, illustrated sprites, and signed Android release APKs.

## Included Games

1. **Blokemons** (`com.cleanroomarcade.blokemons`) — *Updated in v1.6.0 — District Expansion!*
   - Clean-room 100% offline portrait **Street-Map Creature Catcher** with **8 original illustrated twilight city-block creatures** (`Voltbox → Arcvault`, `Mossbrick → Bastionmoss`, `Hydromutt → Turbomutt`, `Kilnowl → Furnaceowl`, `Signalfin → Beacondrift`, `Pigeonbolt → Stormwing`, `Subwaymole → Tunnelbore`, `Ironcrane → Titanframe`), **Buddy Walk** partner trailing you for bonus Core Shards every `180m`, **★ Gilded (Shiny)** variants (~5.5% wild / 8% egg hatch), rotating **Dynamic Weather** (`Clear Dusk`, `Neon Rain`, `Storm Surge`, `Ember Heat`) with elemental CP/Flux boosts & live particles, **3 rotating Field Research Quests**, **Squad Sort & Release**, **Supply Beacon** spinning, flick **curveball** captures into shrinking timing rings, distance **Egg** incubation & hatching, **Ironcrane Raid Tower** battles, and **offline JSON Save Export / Import** (with full v1.5.0 save migration) + dynamic `PackageManager` version reporting.
2. **Outbreak Protocol: Tactical Survivor** (`com.cleanroomarcade.outbreakprotocol`)
   - Clean-room 1-thumb portrait bullet-heaven survivor with **420-enemy spatial-hash swarms**, fast `runner` flankers, **Horde Rush** encirclement surges, kill-streak **Combo & Overdrive**, **60Hz fixed-timestep physics** with `prevX/prevY` render interpolation, pre-baked Canvas 2D renderer, pooled decals/particles/damage numbers, decoupled directional facing (`Shotgun → Vulcan Minigun`, `6-Shot Revolver → Dual Reaper`), `Kunai → Spirit Shuriken`, `Singularity Rifle → Gloom Nova` domes, `6×6` EVOs, `Destroyer` fusion, Boss Cages, Armory upgrades, and **offline JSON Save Export / Import**.
3. **Apex Shift: Street Drag** (`com.cleanroom.apexshift`)
   - Clean-room 1/4-mile and 1/2-mile street drag racing game with staging RPM launch control, multi-gear shift zones, nitrous boost, garage upgrades, dyno tuning, night street visuals, and boss tiers.
4. **Abyssal Rift: Immortal** (`com.cleanroom.abyssalrift`)
   - Clean-room isometric action RPG featuring 3 playable hero classes (`Vanguard`, `Arcanist`, `Gravewarden`), illustrated sprites, skill cooldowns, slotted gems, legendary gear essences, and scaling rift tiers.

## Direct Android APK Downloads

Download the latest signed Android APKs from the [GitHub Release v1.6.0](https://github.com/Scofather/cleanroom-mobile-arcade/releases/tag/v1.6.0) page or directly below:

- **Blokemons (`Blokemons-v1.6.0-release.apk`)** — `833,880` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.6.0/apks/Blokemons-v1.6.0-release.apk`
  - SHA-256: `1deccd35ffdc5d4990909dceb89e0ef40d636f610dbc256d2c620f8d8c9af1ab`
- **Outbreak Protocol (`OutbreakProtocol-v1.6.0-release.apk`)** — `436,214` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.6.0/apks/OutbreakProtocol-v1.6.0-release.apk`
  - SHA-256: `016ac04b5be1286bfefb364ef3848c6b6e3213d17ac7051a40e37e07b2a93c96`
- **Apex Shift (`ApexShift-v1.6.0-release.apk`)** — `1,124,134` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.6.0/apks/ApexShift-v1.6.0-release.apk`
  - SHA-256: `4f18ee8b6ac29659ad5ef08067ce21ce7bc488694407a49ea3c148f8825783cb`
- **Abyssal Rift (`AbyssalRift-v1.6.0-release.apk`)** — `1,587,243` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.6.0/apks/AbyssalRift-v1.6.0-release.apk`
  - SHA-256: `650da717917d655ae09a7c40192ca642d1f251729ec9d0640e2dcf77ba834758`

## Installing on Android

1. Tap a `.apk` download link above on your Android phone (Android 8.0+ / API 26+).
2. Open the downloaded file from your browser Downloads or Files app and allow **"Install unknown apps"** if prompted.
3. All four apps run 100% offline with zero network permissions (`VIBRATE` only) and save progress locally on device.

## Development & Building Locally

```bash
npm test
node scripts/build-apks.mjs
```
