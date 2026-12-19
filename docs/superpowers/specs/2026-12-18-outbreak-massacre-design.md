# Outbreak Protocol v1.4.0 — Massive Massacre & 60fps Fluidity Design

## Intent & Why
Focus development into **one flagship game** — **Outbreak Protocol** — built around **massive hordes, visceral chain-carnage, and locked-60fps mobile fluidity**. Rather than splitting effort across three separate titles, this pass transforms Outbreak Protocol's combat feel, horde density, and frame pacing while keeping the existing release tooling and test suite green.

## Goals
- Raise simultaneous horde capacity from `95` to `420` active enemies with periodic **Horde Rush** encirclement surges and a fast-flanking `runner` enemy archetype.
- Replace O(n²) crowd separation and linear projectile scans with a reusable **spatial hash grid** so 350–420 enemies run smoothly in mobile WebView.
- Deliver silky-smooth visual motion: **60Hz fixed-timestep physics accumulator** with `prevX/prevY` render interpolation, **critically-damped camera follow** with subtle look-ahead, **frame-rate-independent knockback decay**, eased facing flips, and kinetic lean.
- Eliminate per-frame DOM thrashing and modal rebuilds (dirty-checked HUD, state-keyed modal rendering, cached canvas rect via `ResizeObserver`).
- Pre-bake Canvas 2D assets (street tile `CanvasPattern`, ambient vignette, radial glow sprites) and replace `shadowBlur` + per-frame actor closures with zero-churn pooled rendering.
- Add visceral massacre feedback: pooled particles (blood/sparks/smoke/muzzle flashes), fading ground splatter & blast decals, pooled floating damage numbers, screen-shake trauma, kill-streak **Combo** counter, and **Overdrive** surge.
- Smart XP gem consolidation so massive kills never stall rendering with thousands of pickups.

## Non-Goals
- Rewriting the renderer in WebGL2 (deferred; Canvas 2D with spatial grid + pre-baked stamps comfortably handles 400+ sprites across Android WebViews).
- Modifying Apex Shift or Abyssal Rift gameplay logic (both still build cleanly as part of the v1.4.0 suite).
- External assets, online services, or purple/violet theme tokens.

## Constraints
- Clean-room code and existing local illustrated sprites only.
- Must preserve `stepSurvivorWorld(state, dt, input)` compatibility and pass all existing tests (including proportional analog movement and crisp stop-on-release).
- Zero external `http(s)://` URLs, zero purple/violet tokens, full CSS class coverage in `mobile.css`.
- Bundler (`scripts/build-apks.mjs`) strips ESM `import`/`export` and wraps engine + `save-storage.mjs` + UI in one IIFE — no top-level collisions.

## Approaches Considered
1. **Approach A — High-Density Canvas Overhaul (Selected)**: Spatial hash grid + 420-enemy cap + fixed timestep with interpolation + pre-baked Canvas 2D stamps + pooled VFX + dirty-checked DOM. Fast, rock-solid across Android WebViews, preserves all chapters/armory/tests.
2. **Approach B — WebGL2 Instanced Engine**: Higher ceiling (1,000–2,000+ sprites) but full renderer rewrite and shader compatibility risk across varied WebViews.
3. **Approach C — Horde-Cluster LOD**: Merges distant mobs into blobs, causing visible popping and weaker individual combat readability.

## Builder Calls
- Zoom camera out slightly (`PX_PER_UNIT = 18` vs `24`) so massive swarms fill the frame with readable tactical lanes.
- Keep crisp stop-on-release velocity in `stepSurvivorWorld` (preserving tight bullet-hell control and existing test assertions) while smoothing perceived motion via camera follow, render interpolation, banking tilt, and eased sprite flip.
- Cap ground gems at `260` by upgrading/merging nearby excess gems so massive massacres remain buttery-smooth.
- Maintain a clean `v1.4.0` release across the repo so APK test assertions, GitHub release tag, and QR download cards match cleanly.
