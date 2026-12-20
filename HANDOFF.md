# Handoff Checklist — Antigravity ↔ Hermes (Termux)

Branch: `docs/play-store-launch-pack`
Goal: Ship all 4 `cleanroom-mobile-arcade` games to Google Play.

## Completed (Antigravity)
- [x] Verified `npm test` passes (47/47 tests, including all 4 signed APKs)
- [x] Created `docs/play-store/privacy.html` (ready to copy to `scofather.github.io/privacy.html`)
- [x] Created `docs/play-store/PLAY_STORE_LISTING.md` (titles, descriptions, Data Safety answers)

## Next Steps (User + Hermes in Termux)
- [ ] Copy `docs/play-store/privacy.html` to `Scofather/scofather.github.io` and confirm `https://scofather.github.io/privacy.html` loads
- [ ] Register / verify Google Play Console account (\$25 one-time fee)
- [ ] Decide final monetization per app: **Paid upfront** (fastest, no SDKs) vs **Free + AdMob**
- [ ] Build signed `.aab` (Android App Bundle) release artifacts for Play Console upload
- [ ] Generate `512×512` icons, `1024×500` feature graphics, and 2+ phone screenshots per game
- [ ] Upload to Closed Testing (12 testers × 14 days if new personal account), then promote to Production

## Coordination Notes
- Pull this branch in Termux:
  ```bash
  git fetch origin docs/play-store-launch-pack
  git checkout docs/play-store-launch-pack
  ```
- Update checkboxes above and commit back when completing items.
