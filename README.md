# Cleanroom Mobile Arcade

Clean-room original mobile arcade games featuring deterministic simulation engines, automated test suites, offline mobile WebView shells, illustrated sprites, and signed Android release APKs.

## Included Games

1. **Outbreak Protocol: Tactical Survivor** (`com.cleanroomarcade.outbreakprotocol`) — *Flagship v1.4.1*
   - Clean-room 1-thumb portrait bullet-heaven survivor with **420-enemy spatial-hash swarms**, fast `runner` flankers, **Horde Rush** encirclement surges, kill-streak **Combo & Overdrive**, **60Hz fixed-timestep physics** with `prevX/prevY` render interpolation, pre-baked Canvas 2D renderer, pooled decals/particles/damage numbers, decoupled directional facing (`Shotgun → Vulcan Minigun`, `6-Shot Revolver → Dual Reaper`), `Kunai → Spirit Shuriken`, `Singularity Rifle → Gloom Nova` domes, `6×6` EVOs, `Destroyer` fusion, Boss Cages, Armory upgrades, and **offline JSON Save Export / Import** (`Copy JSON`, Android `ACTION_SEND` share / `.json` download, `.json` file loader, strict validation).
2. **Apex Shift: Street Drag** (`com.cleanroom.apexshift`)
   - Clean-room 1/4-mile and 1/2-mile street drag racing game with staging RPM launch control, multi-gear shift zones, nitrous boost, garage upgrades, dyno tuning, night street visuals, and boss tiers.
3. **Abyssal Rift: Immortal** (`com.cleanroom.abyssalrift`)
   - Clean-room isometric action RPG featuring 3 playable hero classes (`Vanguard`, `Arcanist`, `Gravewarden`), illustrated sprites, skill cooldowns, slotted gems, legendary gear essences, and scaling rift tiers.

## Direct Android APK Downloads

Download the latest signed Android APKs from the [GitHub Release v1.4.1](https://github.com/Scofather/cleanroom-mobile-arcade/releases/tag/v1.4.1) page or directly below:

- **Outbreak Protocol (`OutbreakProtocol-v1.4.1-release.apk`)** — `436,214` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.4.1/apks/OutbreakProtocol-v1.4.1-release.apk`
  - SHA-256: `83c552cfdb9a8f1b54c4cb14a26ead733701f27c2120e038bc9ac45f52370d4c`
- **Apex Shift (`ApexShift-v1.4.1-release.apk`)** — `1,120,038` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.4.1/apks/ApexShift-v1.4.1-release.apk`
  - SHA-256: `fbf35303c6353f913a767eb0f1b413c54bf59f408b975028cd4c485872f6fdb7`
- **Abyssal Rift (`AbyssalRift-v1.4.1-release.apk`)** — `1,583,147` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.4.1/apks/AbyssalRift-v1.4.1-release.apk`
  - SHA-256: `20a8e03d6f55fb5e079dcf8640b30ede27cd1c795b937d02010bf1601dba6b6f`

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
