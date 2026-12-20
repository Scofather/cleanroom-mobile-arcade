# Abyssal Rift & Outbreak Protocol Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Survivor.io-inspired movement/combat juice, Rift Tier Affixes, and backward-compatible meta-progression (Outbreak Talent Ranks & Abyssal Rift Paragon levels) to both games.

**Architecture:** All simulation mechanics live in the deterministic engines (`src/survivor-engine.mjs`, `src/arpg-engine.mjs`) with zero DOM coupling so Node unit tests exercise every behavior directly. Save schema additions default safely on load in `src/save-storage.mjs`. UI/Canvas polish (`src/mobile-survivor-ui.mjs`, `src/mobile-arpg-ui.mjs`) renders the new engine state cleanly.

**Tech Stack:** ES Modules (`.mjs`), Node 22 built-in test runner (`node --test`), Canvas 2D, offline WebView APKs.

**Spec:** [2026-12-20-arpg-survivor-overhaul-design.md](file:///home/antigravity/cleanroom-mobile-arcade/docs/superpowers/specs/2026-12-20-arpg-survivor-overhaul-design.md)

## Global Constraints
- Zero breaking changes to existing v1.8.0 offline saves (missing fields default safely).
- Zero external SDKs, URLs, or `INTERNET` permission.
- Preserve 60Hz fixed-timestep deterministic simulation.
- Do not modify *Blokemons* or *Apex Shift*.
- All 47 existing tests + all new unit tests must pass (`npm test`).

## Review Focus
1. Loading an old v1.8.0 Survivor meta save without `talentRanks` or `dailySeed` must initialize safely without throwing.
2. Loading an old v1.8.0 ARPG save without `paragonLevel` or `paragonXp` must default to level `0`, XP `0`.
3. `purchaseTalentRank` must reject unknown talent keys or insufficient gold without mutating state.
4. `claimSupplyChest` multi-roll (1×/3×/5×) must never exceed max slots or throw when skills are already maxed.
5. `stepArpgWorld` with Rift Tier Affixes (`frenzied`, `vampiric`, `explosive`) must remain deterministic and never produce `NaN` stats.

---

### Task 1: Outbreak Protocol Talent Ranks & Combat Juice (`src/survivor-engine.mjs`)

**Files:**
- Modify: `src/survivor-engine.mjs`
- Test: `tests/survivor-engine.test.mjs`

**Interfaces:**
- Produces: `TALENT_UPGRADES` (exported const), `purchaseTalentRank(meta, key)` (returns `{ ok, meta, reason? }`), `rollLuckyChestCount(rng)` (returns `1 | 3 | 5`).

- [ ] **Step 1: Write failing unit tests in `tests/survivor-engine.test.mjs`**
  - Verify `createInitialSurvivorMeta()` initializes `talentRanks` safely.
  - Verify `purchaseTalentRank(meta, 'vitality')` deducts gold, increments rank, and rejects insufficient gold or unknown key without mutating `meta`.
  - Verify `rollLuckyChestCount` returns only `1`, `3`, or `5` deterministically from seeded RNG.
- [ ] **Step 2: Run `node --test tests/survivor-engine.test.mjs` to verify failure**
- [ ] **Step 3: Implement `TALENT_UPGRADES`, `purchaseTalentRank`, `rollLuckyChestCount`, and XP gem pull-back recoil flag in `src/survivor-engine.mjs`**
- [ ] **Step 4: Run `node --test tests/survivor-engine.test.mjs` to verify pass**
- [ ] **Step 5: Commit `feat(outbreak): add talent ranks, lucky chest multi-roll, and gem pull-back`**

### Task 2: Abyssal Rift Affixes & Paragon Progression (`src/arpg-engine.mjs`)

**Files:**
- Modify: `src/arpg-engine.mjs`
- Test: `tests/arpg-engine.test.mjs`

**Interfaces:**
- Produces: `RIFT_AFFIXES` (exported const), `getRiftAffixesForTier(tier)` (returns array of affix ids), `awardParagonXp(state, amount)` (returns `{ leveledUp, paragonLevel }`).

- [ ] **Step 1: Write failing unit tests in `tests/arpg-engine.test.mjs`**
  - Verify `getRiftAffixesForTier(1)` returns `[]`, higher tiers assign deterministic affixes from `['frenzied', 'vampiric', 'explosive']`.
  - Verify `awardParagonXp` levels up `state.player.paragonLevel` safely and increases stats cleanly with no `NaN`.
- [ ] **Step 2: Run `node --test tests/arpg-engine.test.mjs` to verify failure**
- [ ] **Step 3: Implement `RIFT_AFFIXES`, `getRiftAffixesForTier`, and `awardParagonXp` in `src/arpg-engine.mjs` (defaulting `paragonLevel = 0`, `paragonXp = 0` in `createArpgGameState`)**
- [ ] **Step 4: Run `node --test tests/arpg-engine.test.mjs` to verify pass**
- [ ] **Step 5: Commit `feat(arpg): add rift tier affixes and paragon progression`**

### Task 3: Save Compatibility & Full Verification

**Files:**
- Modify: `src/save-storage.mjs`
- Test: `tests/mobile-apk.test.mjs`

- [ ] **Step 1: Add backward-compatibility tests for v1.8.0 Survivor and ARPG saves missing new fields**
- [ ] **Step 2: Ensure `save-storage.mjs` defaults `talentRanks`, `paragonLevel`, and `paragonXp` safely on deserialize**
- [ ] **Step 3: Run full `npm test` and verify all tests pass**
- [ ] **Step 4: Commit `feat(save): preserve v1.8.0 save compatibility for talents and paragon`**
