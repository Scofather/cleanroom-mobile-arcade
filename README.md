# Cleanroom Mobile Arcade

Clean-room original mobile arcade games featuring deterministic simulation engines, automated test suites, offline mobile WebView shells, illustrated sprites, and signed Android release APKs.

## Included Games

1. **Outbreak Protocol: Tactical Survivor** (`com.cleanroomarcade.outbreakprotocol`)
   - Clean-room 1-thumb portrait bullet-heaven survivor with floating analog movement, decoupled directional facing (`Shotgun → Vulcan Minigun`, `6-Shot Revolver → Dual Reaper`), nearest-target `Kunai → Spirit Shuriken`, gravity-pull `Singularity Rifle → Gloom Nova` shield domes, `6×6` EVO breakthroughs, `Type-A + Type-B Drone → Destroyer` slot-fusion, 6-minute swarm waves, fenced Boss Cages, and persistent Armory tech upgrades.
2. **Apex Shift: Street Drag** (`com.cleanroom.apexshift`)
   - Clean-room 1/4-mile and 1/2-mile street drag racing game with staging RPM launch control, multi-gear shift zones, nitrous boost, garage upgrades, dyno tuning, night street visuals, and boss tiers.
3. **Abyssal Rift: Immortal** (`com.cleanroom.abyssalrift`)
   - Clean-room isometric action RPG featuring 3 playable hero classes (`Vanguard`, `Arcanist`, `Gravewarden`), illustrated sprites, skill cooldowns, slotted gems, legendary gear essences, and scaling rift tiers.

## Direct Android APK Downloads

Download the latest signed Android APKs from the [GitHub Release v1.3.0](https://github.com/Scofather/cleanroom-mobile-arcade/releases/tag/v1.3.0) page or directly below:

- **Outbreak Protocol (`OutbreakProtocol-v1.3.0-release.apk`)** — `423,926` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.3.0/apks/OutbreakProtocol-v1.3.0-release.apk`
  - SHA-256: `4738427d73fc9a34b1fb347c23252caa157a75c620cb7f3f98f39a1ec5334dba`
- **Apex Shift (`ApexShift-v1.3.0-release.apk`)** — `1,120,038` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.3.0/apks/ApexShift-v1.3.0-release.apk`
  - SHA-256: `780c3522313f781ac1c2f4dedd2c4071fd1137ee196dd3317e996d410239b108`
- **Abyssal Rift (`AbyssalRift-v1.3.0-release.apk`)** — `1,583,147` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.3.0/apks/AbyssalRift-v1.3.0-release.apk`
  - SHA-256: `87713bd0390a2158f0d8b145f13041f5e8cb5a52462297d86b998405c413467f`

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
