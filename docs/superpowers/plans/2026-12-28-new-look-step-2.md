# New look step 2 implementation plan

**Goal:** Real sky light, long layered shadows and a sharp Retina picture in the desktop New look, with the classic look and phones unchanged.

**Spec:** `docs/superpowers/specs/2026-12-28-maple-street-test-block-design.md`

## Tasks

- [x] **Shadows.** `assets/layered-sun.js`: `createLayeredSun()`, layers ending at 18, 60 and 200 m. Tests: visible points fall inside their layer, texel size, stability while turning, shader constant.
- [x] **Light balance.** `assets/new-look-light.js`: `newLookLight(hour, rain, fog)`, `skyChanged(last, now)`. Tests: continuity, rain, exact restore of classic values, rooms keep their fill.
- [x] **Reflections.** `city-visuals.js` recaptures sky and ground when the sky visibly changes. `scene.userData.skyEnvironment` stays the fixed classic capture for cars and the wardrobe.
- [x] **Ultra.** 3 million pixels with four-sample edges, falling to 1.35 million when slow. Tests: budget, pass order, step-down, phones.
- [ ] **Owner checks.** Frame rate in Ultra with New look on the M4 MacBook, including sunset cycling and driving.
