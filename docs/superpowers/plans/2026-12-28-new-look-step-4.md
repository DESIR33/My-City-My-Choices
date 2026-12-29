# New look step 4 implementation plan

**Goal:** Real grass, fuller trees, worn streets and natural hills in the desktop New look, at no more draw calls than step 3.

**Spec:** `docs/superpowers/specs/2026-12-28-maple-street-test-block-design.md`

## Tasks

- [x] **Grass.** `assets/grass-field.js`: `createGrassField({scene, renderer, groundLevel})`. Blades wrap around the player on the GPU; a picture from above marks lawns. Tests: lawn detection, capture count, state restore, budget, thinning.
- [x] **Trees.** `assets/street-trees.js`: `createStreetTrees({scene, trees, ...})`. Three shared kinds, near and far versions. Tests: every tree once, fixed draws, size limits.
- [x] **Street wear and hills.** `assets/street-wear.js`: `planWear()`, `createStreetWear()`, `hillMaterial()`. Tests: lanes only, no patch on a crossing, repeatable.
- [x] **Switching.** `assets/new-look-ground.js`: `createNewLookGround().set(on)`, `.update(position, {quality, adaptive})`, `grassShare()`. Tests: restore, area limits, each part failing alone.
- [ ] **Not done:** soil along lawn edges. Blades already break up the hard edge.
- [ ] **Owner checks.** Look and frame rate on the M4 MacBook.
