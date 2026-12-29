# New look step 1 implementation plan

**Goal:** Move the city to Three.js 0.187 without changing how it looks, and add a desktop switch and frame-rate display for judging the next steps.

**Spec:** `docs/superpowers/specs/2026-12-28-maple-street-test-block-design.md`

## Constraints

- Three.js is exactly 0.187.0 in the import map, the KTX2 transcoder path and `package.json`.
- The classic look must match 0.180 at day, sunset and night. It stays the default.
- Phones get no new options, effects or added downloads.
- Look preferences never touch story saves or the picture-quality preference.

## Tasks

- [x] **Upgrade.** Import map, transcoder path, dev dependency, shadow constant, frame timer. Test: every pinned version agrees.
- [x] **Sky.** `assets/city-sky.js`: `installCitySky(sky)`, `applySkyLook(uniforms, newLook, rain, sunHeight)`, `skyGain(sunHeight)`. Tests: classic curve, night colour, unknown shader refused, capture order, smooth exposure.
- [x] **Brightness match.** `BLOOM_STRENGTH` in `cinematic-renderer.js`, `ENVIRONMENT_MATCH` in `city-atmosphere.js`. Check: same-camera renders on both versions.
- [x] **Switch.** `assets/new-look.js`: `restoreLook(saved, mobile)`; atmosphere `setNewLook(value)`; Settings buttons. Tests: both directions, pause, rain, reflections, bad data, phones.
- [x] **Frame-rate display.** `assets/performance-readout.js`: `createFrameStats()`, `createPerformanceReadout()`. Tests: average, slowest frame, worst full second, hidden tab, DOM lifecycle.
- [ ] **Owner checks.** Frame rate on the M4 MacBook; first load, car entry and house entry on an iPhone.
