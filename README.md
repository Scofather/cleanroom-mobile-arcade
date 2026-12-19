# Cleanroom Mobile Arcade

Clean-room original mobile arcade games featuring deterministic simulation engines, automated test suites, offline mobile WebView shells, illustrated sprites, and signed Android release APKs.

## Included Games

1. **Blokemons** (`com.cleanroomarcade.blokemons`) — *Updated in v1.7.0 — Evolution & League Update!*
   - Clean-room 100% offline portrait **Street-Map Creature Catcher** with **8 base + 4 bespoke evolved illustrated species** (**`Arcvault`**, **`Bastionmoss`**, **`Furnaceowl`**, **`Titanframe`** — 16 total forms!), **3-v-3 Street League** rival ladder (*Courier Kip*, *Signal Maya*, *Foundry Jax*, *Boss Vance*) with **Shields**, **Switching**, and an **8-Element Effectiveness Matrix** (`1.35× Super Effective` / `0.75× Resisted`, shared with **Raid Tower**), **Daily Street Streak** (Day 1–7 escalating rewards), **Buddy Walk** partner trailing you with its true evolved sprite for Core Shards every `180m`, **★ Gilded (Shiny)** variants, rotating **Dynamic Weather** (`Clear Dusk`, `Neon Rain`, `Storm Surge`, `Ember Heat`), **3 rotating Field Research Quests**, **Supply Beacons**, flick **curveball** captures, distance **Egg** hatching, **Squad Sort & Release**, and **offline JSON Save Export / Import** (backward-compatible with v1.5.0/v1.6.0 saves) + dynamic `PackageManager` version reporting.
2. **Outbreak Protocol: Tactical Survivor** (`com.cleanroomarcade.outbreakprotocol`)
   - Clean-room 1-thumb portrait bullet-heaven survivor with **420-enemy spatial-hash swarms**, fast `runner` flankers, **Horde Rush** encirclement surges, kill-streak **Combo & Overdrive**, **60Hz fixed-timestep physics** with `prevX/prevY` render interpolation, pre-baked Canvas 2D renderer, pooled decals/particles/damage numbers, decoupled directional facing (`Shotgun → Vulcan Minigun`, `6-Shot Revolver → Dual Reaper`), `Kunai → Spirit Shuriken`, `Singularity Rifle → Gloom Nova` domes, `6×6` EVOs, `Destroyer` fusion, Boss Cages, Armory upgrades, and **offline JSON Save Export / Import**.
3. **Apex Shift: Street Drag** (`com.cleanroom.apexshift`)
   - Clean-room 1/4-mile and 1/2-mile street drag racing game with staging RPM launch control, multi-gear shift zones, nitrous boost, garage upgrades, dyno tuning, night street visuals, and boss tiers.
4. **Abyssal Rift: Immortal** (`com.cleanroom.abyssalrift`)
   - Clean-room isometric action RPG featuring 3 playable hero classes (`Vanguard`, `Arcanist`, `Gravewarden`), illustrated sprites, skill cooldowns, slotted gems, legendary gear essences, and scaling rift tiers.

## Direct Android APK Downloads

Download the latest signed Android APKs from the [GitHub Release v1.7.0](https://github.com/Scofather/cleanroom-mobile-arcade/releases/tag/v1.7.0) page or directly below:

- **Blokemons (`Blokemons-v1.7.0-release.apk`)** — `1,235,571` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.7.0/apks/Blokemons-v1.7.0-release.apk`
  - SHA-256: `664cec23b40faed68842a95dba28ba8871bab85186b6c8b720c9346ff793c38c`
- **Outbreak Protocol (`OutbreakProtocol-v1.7.0-release.apk`)** — `436,214` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.7.0/apks/OutbreakProtocol-v1.7.0-release.apk`
  - SHA-256: `9523d19a29e99fa2acd8e2bd3c477b9ae8e750086db3d9e74f4b2e3a1f666fe2`
- **Apex Shift (`ApexShift-v1.7.0-release.apk`)** — `1,124,134` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.7.0/apks/ApexShift-v1.7.0-release.apk`
  - SHA-256: `ac3cc164a17ed5e2ea1534b20860cc5166feb52840cbfbf96a0ee80499c1a59d`
- **Abyssal Rift (`AbyssalRift-v1.7.0-release.apk`)** — `1,587,243` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.7.0/apks/AbyssalRift-v1.7.0-release.apk`
  - SHA-256: `ad6681d533096d41e9948b9cfd5903e5befc2c510e8b7efaa8c7a64db1c614a7`

## Installing on Android

1. Tap a `.apk` download link above on your Android phone (Android 8.0+ / API 26+).
2. Open the downloaded file from your browser Downloads or Files app and allow **"Install unknown apps"** if prompted.
3. All four apps run 100% offline with zero network permissions (`VIBRATE` only) and save progress locally on device.

## Development & Building Locally

```bash
npm test
node scripts/build-apks.mjs
```
