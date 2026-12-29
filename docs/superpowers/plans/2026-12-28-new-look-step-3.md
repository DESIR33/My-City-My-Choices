# New look step 3 implementation plan

**Goal:** Believable storefront buildings across from 205 Maple Street in the desktop New look, without raising the per-frame drawing cost.

**Spec:** `docs/superpowers/specs/2026-12-28-maple-street-test-block-design.md`

## Tasks

- [x] **Windows.** `assets/room-windows.js`: `roomPane()`, `roomPanesGeometry()`, `createRoomGlass()`. Rooms, blinds, shelves and night lights are computed per pixel.
- [x] **Buildings.** `assets/maple-block.js`: `buildMapleBlock()`, `createMapleBlock().set(on)`. Tests: outline, collision margin, triangle and mesh budget, restore, failed build.
- [x] **Swap.** Classic versions of the four buildings and their added details batch separately on desktop so they can be hidden.
- [x] **Surfaces.** `pbr.surface(kind, hex, {weathered})` adds vertex tint and rain streaks. Tests: separate programs, scanned texture upgrade.
- [x] **Frame cost.** Shadows once per frame, new-look shadows on alternate frames, small objects skipped in far layers, contact shading from existing depth. Tests: depth source, caster filter.
- [ ] **Owner checks.** Look and frame rate on the M4 MacBook.
