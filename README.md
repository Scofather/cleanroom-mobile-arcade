# Cleanroom Mobile Arcade

Clean-room original mobile arcade games featuring deterministic simulation engines, automated test suites, offline mobile WebView shells, and signed Android release APKs.

## Included Games

1. **Apex Shift: Street Drag** (`com.cleanroom.apexshift`)
   - Clean-room 1/4-mile and 1/2-mile street drag racing game with staging RPM launch control, multi-gear shift zones, nitrous boost, garage upgrades, dyno tuning, and boss tiers.
2. **Abyssal Rift: Immortal** (`com.cleanroom.abyssalrift`)
   - Clean-room isometric action RPG featuring 3 playable hero classes (Vanguard, Arcanist, Gravewarden), skill cooldowns, slotted gems, legendary gear essences, and scaling rift tiers.

## Direct Android APK Downloads

Download the latest signed Android APKs from the [GitHub Release v1.2.0](https://github.com/Scofather/cleanroom-mobile-arcade/releases/tag/v1.2.0) page or directly below:

- **Apex Shift (`ApexShift-v1.2.0-release.apk`)** — `67,233` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.2.0/apks/ApexShift-v1.2.0-release.apk`
  - SHA-256: `f116ed06e06ce5330c2593dcb760d794ef3b84787bd8f4b3f0484568d63f5a5b`
- **Abyssal Rift (`AbyssalRift-v1.2.0-release.apk`)** — `71,329` bytes
  - Direct link: `https://github.com/Scofather/cleanroom-mobile-arcade/raw/v1.2.0/apks/AbyssalRift-v1.2.0-release.apk`
  - SHA-256: `b127f54a80c69f0e1ca480725848ee68de374367afb7f8a42eb012e68fdafbaa`

## Installing on Android

1. Tap a `.apk` download link above on your Android phone (Android 8.0+ / API 26+).
2. Open the downloaded file from your browser Downloads or Files app and allow **"Install unknown apps"** if prompted.
3. Both apps run 100% offline with zero network permissions and save progress locally on device.

## Development & Building Locally

Run the automated engine and packaging test suite:

```bash
npm test
```

Compile, align, and sign both release APKs locally (requires Android SDK 35 build-tools and JDK 11+):

```bash
node scripts/build-apks.mjs
```
