# Cleanroom Mobile Arcade

Clean-room original mobile arcade games featuring deterministic simulation engines, automated test suites, offline mobile WebView shells, illustrated sprites, and signed Android release APKs.

## Included Games

1. **Outbreak Protocol: Tactical Survivor** (`com.cleanroomarcade.outbreakprotocol`) — *Flagship v1.4.0 Massive Massacre Overhaul*
   - Clean-room 1-thumb portrait bullet-heaven survivor with **420-enemy spatial-hash swarms**, fast `runner` flankers, scheduled **Horde Rush** encirclement surges, kill-streak **Combo & Overdrive** mode, **60Hz fixed-timestep physics** with `prevX/prevY` render interpolation, pre-baked sprite/stamp/pattern Canvas 2D renderer, pooled ground splatters/particles/damage numbers, decoupled directional facing (`Shotgun → Vulcan Minigun`, `6-Shot Revolver → Dual Reaper`), nearest-target `Kunai → Spirit Shuriken`, `Singularity Rifle → Gloom Nova` shield domes, `6×6` EVO breakthroughs, `Type-A + Type-B Drone → Destroyer` slot-fusion, fenced Boss Cages, and Armory upgrades.
2. **Apex Shift: Street Drag** (`com.cleanroom.apexshift`)
   - Clean-room 1/4-mile and 1/2-mile street drag racing game with staging RPM launch control, multi-gear shift zones, nitrous boost, garage upgrades, dyno tuning, night street visuals, and boss tiers.
3. **Abyssal Rift: Immortal** (`com.cleanroom.abyssalrift`)
   - Clean-room isometric action RPG featuring 3 playable hero classes (`Vanguard`, `Arcanist`, `Gravewarden`), illustrated sprites, skill cooldowns, slotted gems, legendary gear essences, and scaling rift tiers.

## Direct Android APK Downloads

Download the latest signed Android APKs from the [GitHub Release v1.4.0](https://github.com/Scofather/cleanroom-mobile-arcade/releases/tag/v1.4.0) page or directly below:

- **Outbreak Protocol (`OutbreakProtocol-v1.4.0-release.apk`)** — `432,118` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.4.0/apks/OutbreakProtocol-v1.4.0-release.apk`
  - SHA-256: `e5efe2784fb4c7e7afffe8dc8bfc42147d30edb08cd7c0e5582e6be6f9a8a8ea`
- **Apex Shift (`ApexShift-v1.4.0-release.apk`)** — `1,120,038` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.4.0/apks/ApexShift-v1.4.0-release.apk`
  - SHA-256: `3a6580a99efa77c335b01e23694165435b01b79493a5e92c128c48f9dc7520a7`
- **Abyssal Rift (`AbyssalRift-v1.4.0-release.apk`)** — `1,583,147` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.4.0/apks/AbyssalRift-v1.4.0-release.apk`
  - SHA-256: `7404546c5454d4bb5bc474ff286dff224efe0f232bf0be110b0dc80518b97660`

## Installing on Android

1. Tap a `.apk` download link above on your Android phone (Android 8.0+ / API 26+).
2. Open the downloaded file from your browser Downloads or Files app and allow **"Install unknown apps"** if prompted.
3. All three apps run 100% offline with zero network permissions and save progress locally on device.

## Development & Building Locally

Run the automated engine and packaging test suite:

```bash
npm test
```

Compile, align, and sign all three release APKs locally (requires Android SDK 35 build-tools and JDK 11+):

```bash
node scripts/build-apks.mjs
```
