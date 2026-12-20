# Design: Abyssal Rift & Outbreak Protocol Full Overhaul

- **Date:** 2026-12-20
- **Branch:** `docs/play-store-launch-pack` (or feature branch when pushing)
- **Status:** Draft — awaiting approval

## Intent & Why
Make **Outbreak Protocol** and **Abyssal Rift** stand out on Google Play with punchier combat feel, clean-room Survivor.io-inspired mobile movement/battling mechanics, and deeper meta-progression that keeps players coming back.

## Goals
1. **Outbreak Protocol (`src/survivor-engine.mjs`, `src/mobile-survivor-ui.mjs`)**
   - **Follow-thumb floating joystick:** re-centers origin when dragged past max radius, with deadzone and directional facing chevron around the player.
   - **XP gem pull-back curve:** gems briefly recoil outward before accelerating into the player's magnet radius.
   - **Boss attack telegraphs:** ground warning rings/lines before slam/dash attacks.
   - **Lucky chest multi-roll:** 1× / 3× / 5× upgrade bursts from boss chests.
   - **Combat juice:** white hit-flash, bold gold crit popups, subtle screen shake on bombs/boss kills.
   - **Meta-progression:** Survivor **Talent Ranks** (unlockable with gold between runs) and daily challenge seed flag.
2. **Abyssal Rift (`src/arpg-engine.mjs`, `src/mobile-arpg-ui.mjs`)**
   - **Combat juice:** micro screen-shake, bold crit numbers, Rift Guardian ground telegraphs.
   - **Rift Tier Affixes:** *Frenzied*, *Vampiric*, *Explosive* modifiers that scale gold/loot rewards.
   - **Meta-progression:** **Paragon levels** earned from Rift clears (granting small persistent stat bonuses) and safe backward-compatible save migration.

## Non-Goals / Anti-Goals
- No breaking existing v1.8.0 offline saves (all new fields default safely on load).
- No external SDKs, network permissions, or ads in this pass.
- No changes to *Blokemons* or *Apex Shift*.

## Constraints
- Preserve deterministic simulation engines and 60Hz fixed-timestep physics.
- Keep `npm test` passing (47 existing tests + new unit tests for every added mechanic).
- Keep all APK web assets 100% offline with zero external URLs.

## Approaches Considered
1. **Feel & Clarity First:** Juice, telegraphs, and follow-thumb stick only; zero save changes. Rejected because the user requested deeper replayability/progression too.
2. **Full Progression Overhaul (Selected):** Everything in Approach 1 **plus** Outbreak Talent Ranks and Abyssal Rift Paragon levels with backward-compatible save migration.
3. **Outbreak Protocol Only:** Deep dive on one game. Rejected because both games are being upgraded together.

## What's Left to the Builder
- Exact numeric tuning for Talent Ranks, Paragon XP curve, and affix bonus multipliers (validated by unit tests).
- Minor Canvas 2D styling choices (chevron size, telegraph opacity, crit popup font scaling) matching existing game palettes.
