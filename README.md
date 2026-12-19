# Cleanroom Mobile Arcade

Clean-room original mobile arcade games featuring deterministic simulation engines, automated test suites, offline mobile WebView shells, illustrated sprites, and signed Android release APKs.

## Included Games

1. **Blokemons** (`com.cleanroomarcade.blokemons`) — *Updated in v1.8.0 — District Biomes & Turbomutt!*
   - Clean-room 100% offline portrait **Street-Map Creature Catcher** with **8 base + 5 bespoke evolved illustrated species** (**`Arcvault`**, **`Bastionmoss`**, **`Turbomutt`**, **`Furnaceowl`**, **`Titanframe`** — 13 unique creature sprites / 16 forms!), **4 explorable District Biome zones** (*Central Plaza*, *Canal Pier*, *Foundry Row*, *Skyline Roofs*) with ambient map tinting & biome-weighted spawns, **Raid Tower** off-screen compass arrow, **side-by-side Bloké-Dex Evolution Showcase** (`X/8 Caught · Y/8 Evolved · ★ Z Gilded`), **Catch Streak** Flux multiplier (up to `+50%`), **3-v-3 Street League** rival ladder with **Shields**, **Switching**, and an **8-Element Effectiveness Matrix**, **Daily Street Streak** (Day 1–7), **Buddy Walk** partner with evolved sprites, **★ Gilded** variants, **Dynamic Weather**, **Field Research Quests**, **Supply Beacons**, flick **curveball** captures, distance **Egg** hatching, and **offline JSON Save Export / Import** + dynamic `PackageManager` version reporting.
2. **Outbreak Protocol: Tactical Survivor** (`com.cleanroomarcade.outbreakprotocol`)
   - Clean-room 1-thumb portrait bullet-heaven survivor with **420-enemy spatial-hash swarms**, fast `runner` flankers, **Horde Rush** encirclement surges, kill-streak **Combo & Overdrive**, **60Hz fixed-timestep physics** with `prevX/prevY` render interpolation, pre-baked Canvas 2D renderer, pooled decals/particles/damage numbers, decoupled directional facing (`Shotgun → Vulcan Minigun`, `6-Shot Revolver → Dual Reaper`), `Kunai → Spirit Shuriken`, `Singularity Rifle → Gloom Nova` domes, `6×6` EVOs, `Destroyer` fusion, Boss Cages, Armory upgrades, and **offline JSON Save Export / Import**.
3. **Apex Shift: Street Drag** (`com.cleanroom.apexshift`)
   - Clean-room 1/4-mile and 1/2-mile street drag racing game with staging RPM launch control, multi-gear shift zones, nitrous boost, garage upgrades, dyno tuning, night street visuals, and boss tiers.
4. **Abyssal Rift: Immortal** (`com.cleanroom.abyssalrift`)
   - Clean-room isometric action RPG featuring 3 playable hero classes (`Vanguard`, `Arcanist`, `Gravewarden`), illustrated sprites, skill cooldowns, slotted gems, legendary gear essences, and scaling rift tiers.

## Direct Android APK Downloads

Download the latest signed Android APKs from the [GitHub Release v1.8.0](https://github.com/Scofather/cleanroom-mobile-arcade/releases/tag/v1.8.0) page or directly below:

- **Blokemons (`Blokemons-v1.8.0-release.apk`)** — `1,321,657` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.8.0/apks/Blokemons-v1.8.0-release.apk`
  - SHA-256: `f6aa0771fee93286c3efdc8dad384e8a8e290af42672a7b1f828eb25e944d770`
- **Outbreak Protocol (`OutbreakProtocol-v1.8.0-release.apk`)** — `436,214` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.8.0/apks/OutbreakProtocol-v1.8.0-release.apk`
  - SHA-256: `f7f4249e70d62d8c8a025e9e0016836e23904a0694ae5c04775ac67a40c0104e`
- **Apex Shift (`ApexShift-v1.8.0-release.apk`)** — `1,124,134` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.8.0/apks/ApexShift-v1.8.0-release.apk`
  - SHA-256: `774c309eec30fe4869acba669f86348c2a2e6e27991329dd1d6bcec5383d5aae`
- **Abyssal Rift (`AbyssalRift-v1.8.0-release.apk`)** — `1,587,243` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.8.0/apks/AbyssalRift-v1.8.0-release.apk`
  - SHA-256: `6d0d8a7e9be2af69505026b9e5fe138c03d172eebf86ea64d2b51920d8635ea8`

## Installing on Android

1. Tap a `.apk` download link above on your Android phone (Android 8.0+ / API 26+).
2. Open the downloaded file from your browser Downloads or Files app and allow **"Install unknown apps"** if prompted.
3. All four apps run 100% offline with zero network permissions (`VIBRATE` only) and save progress locally on device.

## Development & Building Locally

```bash
npm test
node scripts/build-apks.mjs
```
