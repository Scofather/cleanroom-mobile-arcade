# Google Play Store Launch Pack — Cleanroom Mobile Arcade (`v1.9.0`, API 36)

Ready-to-paste copy and Play Console form answers for all four offline games (`versionCode 110`, `minSdk 26`, `targetSdk 36`).
Default monetization assumption: **Paid upfront (no ads, no `INTERNET` permission, zero SDKs)** — fastest path to revenue.

> Privacy Policy URL (after merging `add-privacy-policy` in `scofather.github.io`):
> `https://scofather.github.io/privacy.html`

---

## Shared Play Console Answers (All 4 Games)

- **Contains ads:** No
- **Internet / Network access:** No (`VIBRATE` permission only)
- **Data Safety:**
  - Does your app collect or share any of the required user data types? **No**
  - All save data stays on device (with optional user-initiated JSON export/import).
- **Content rating (IARC):** Complete questionnaire in Play Console (check mild fantasy/cartoon violence as appropriate for *Outbreak Protocol* and *Abyssal Rift*).
- **Target audience:** 13+ (avoids extra Families Policy requirements unless you specifically target children).
- **Required Graphics per App (generated under `docs/play-store/assets/`):**
  - Hi-res icon: `512×512` PNG (`<slug>-icon-512.png`)
  - Feature graphic: `1024×500` PNG (`<slug>-feature-1024x500.png`)
  - Phone screenshots: minimum 2 (9:16 portrait or 16:9 landscape; first capture saved at `screenshots/<slug>-screen-1.png`)
- **Signed AAB Build:** run `node scripts/build-aabs.mjs` with your private upload keystore env vars (`CLEANROOM_KEYSTORE_PATH`, `CLEANROOM_KEYSTORE_PASS`, `CLEANROOM_KEY_PASS`, `CLEANROOM_KEY_ALIAS`). Outputs to `aabs/<App>-v1.9.0-release.aab` (gitignored).

---

## 1. Blokemons

- **Package ID:** `com.cleanroomarcade.blokemons`
- **Category:** Game → Role Playing (or Casual)
- **Suggested Price:** \$1.99
- **Short description (78 chars):**
  `Offline street-map creature catcher with 16 forms, 4 biomes & 3v3 battles.`
- **Full description:**
  > Explore 4 vibrant District Biomes — Central Plaza, Canal Pier, Foundry Row, and Skyline Roofs — in a 100% offline portrait street-map creature catcher.
  >
  > Features:
  > - 8 base + 5 bespoke evolved illustrated species (16 forms total)
  > - Dynamic weather, Field Research Quests, Supply Beacons & Egg hatching
  > - Flick curveball captures with Catch Streak Flux multipliers
  > - 3-v-3 Street League rival ladder with Shields, Switching & an 8-element matrix
  > - Daily Street Streak rewards, Buddy Walk partner & ★ Gilded variants
  > - Offline JSON save export/import — no accounts, no ads, no tracking

---

## 2. Outbreak Protocol: Tactical Survivor

- **Package ID:** `com.cleanroomarcade.outbreakprotocol`
- **Category:** Game → Action
- **Suggested Price:** \$1.99
- **Short description (76 chars):**
  `One-thumb offline horde survivor with 420-enemy swarms, EVOs & boss cages.`
- **Full description:**
  > Hold the line in a fast, one-thumb portrait bullet-heaven survivor built for 60Hz precision and massive swarms.
  >
  > Features:
  > - Spatial-hash hordes up to 420 enemies with Horde Rush surges
  > - Decoupled directional facing & distinct weapons: Shotgun → Vulcan Minigun, Revolver → Dual Reaper, Kunai → Spirit Shuriken, Singularity Rifle → Gloom Nova
  > - 6×6 EVO breakthroughs & Destroyer fusion
  > - Boss Cages, Armory meta-progression & kill-streak Overdrive
  > - 100% offline with zero ads and offline JSON save export/import

---

## 3. Apex Shift: Street Drag

- **Package ID:** `com.cleanroomarcade.apexshift`
- **Category:** Game → Racing
- **Suggested Price:** \$0.99
- **Short description (73 chars):**
  `Offline 1/4 & 1/2-mile street drag racing with dyno tuning & nitrous.`
- **Full description:**
  > Nail your launch RPM, hit perfect shift zones, and burn nitrous down 1/4-mile and 1/2-mile night strips.
  >
  > Features:
  > - Deterministic engine torque curves, traction slip & shift-delay physics
  > - Tiers T1–T5 car roster with 7 upgrade subsystems
  > - Dyno tuning simulator, nitrous boost & boss ladder
  > - 100% offline — no ads, no timers, no pay-to-win

---

## 4. Abyssal Rift: Immortal

- **Package ID:** `com.cleanroomarcade.abyssalrift`
- **Category:** Game → Role Playing
- **Suggested Price:** \$1.99
- **Short description (74 chars):**
  `Offline isometric ARPG with 3 hero classes, gems, gear essences & rifts.`
- **Full description:**
  > Descend into scaling isometric rifts with three distinct hero classes in a clean-room offline action RPG.
  >
  > Features:
  > - 3 playable classes: Vanguard, Arcanist & Gravewarden
  > - Skill cooldowns, slotted gems & legendary gear essences
  > - Scaling rift tiers with illustrated sprites
  > - 100% offline — no ads, no tracking, no internet required

---

## Switching to Free + Ads Later (Optional)

If you decide to monetize with AdMob instead of paid upfront:
1. Add `android.permission.INTERNET` and the Google Mobile Ads SDK to the Android project.
2. Update `docs/play-store/privacy.html` to disclose AdMob data collection.
3. Update **Contains ads: Yes** and the **Data Safety** form in Play Console.
