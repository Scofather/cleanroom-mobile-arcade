# Handoff Checklist — Antigravity ↔ Hermes (Termux)

Branch: `docs/play-store-launch-pack`
Goal: Ship all 4 `cleanroom-mobile-arcade` games to Google Play.

## Completed (Antigravity)
- [x] Verified `npm test` passes (49/49 tests, including v1.9.0 API 36 signed APKs, save persistence, and legacy v1.8.0 migration)
- [x] Fixed save persistence for ARPG `paragonLevel`/`paragonXp` and Survivor `talentRanks`
- [x] Wired Survivor `TALENT_UPGRADES` into run multipliers, crit roll, lucky chests, and Armory UI
- [x] Wired ARPG `RIFT_AFFIXES` (`frenzied`, `vampiric`, `explosive`), loot multiplier, and deterministic boss Paragon XP
- [x] Fixed package IDs (`com.cleanroomarcade.apexshift`, `com.cleanroomarcade.abyssalrift`) across docs & `privacy.html`
- [x] Upgraded build pipeline to Android API 36 (`v1.9.0`, `versionCode 110`) with env-configurable upload keystore
- [x] Added Gradle-free `.aab` build pipeline (`scripts/build-aabs.mjs`) + verified with `bundletool validate` & `jarsigner -verify`
- [x] Generated `512×512` icons, `1024×500` feature graphics, and `1080×1920` portrait screenshots (`docs/play-store/assets/`)
- [x] Created `docs/play-store/privacy.html` & opened PR in `Scofather/scofather.github.io` (`add-privacy-policy`)
- [x] Created `docs/play-store/PLAY_STORE_LISTING.md` (titles, descriptions, Data Safety answers)

## Next Steps (User + Hermes in Termux)
- [ ] Merge `Scofather/scofather.github.io` PR and confirm `https://scofather.github.io/privacy.html` loads
- [ ] Register / verify Google Play Console account (\$25 one-time fee)
- [ ] Generate private Play upload keystore and rebuild `.aab` files with `CLEANROOM_KEYSTORE_PATH` / `CLEANROOM_KEYSTORE_PASS` / `CLEANROOM_KEY_PASS` / `CLEANROOM_KEY_ALIAS`
- [ ] Decide final monetization per app: **Paid upfront** (fastest, no SDKs) vs **Free + AdMob**
- [ ] Capture additional mid-action phone screenshots on device (at least 2 total per game) and test v1.9.0 APKs on Android hardware
- [ ] Upload `.aab` bundles to Closed Testing (12 testers × 14 days if new personal account), then promote to Production
- [ ] Audit private repos (`bronze-and-blood`, `game-ai-tester`, `My-project-1`, `My-project-2`) and report device findings back

## Coordination Notes
- Pull this branch in Termux:
  ```bash
  git fetch origin docs/play-store-launch-pack
  git checkout docs/play-store-launch-pack
  ```
- Update checkboxes above and commit back when completing items.
