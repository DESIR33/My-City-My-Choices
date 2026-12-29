# New look for the cafe, bakery, clothing store and stations

**Goal:** The places kids visit most look as real as the buildings beside them, without moving a doorway, wall or piece of furniture.

**Spec:** `docs/superpowers/specs/2026-12-28-maple-street-test-block-design.md` (After this block)

**Approach:** New walls on the old wall line, swapped together with the downtown buildings. Rebuilding the rooms as closed scenery was ruled out because kids shop and eat in them.

## Tasks

- [x] **Shared tools.** `assets/facade-kit.js`: `createFacadeKit`, `solidSpans`, `pile`. Test: openings leave exactly the masonry around them.
- [x] **Replaced pieces.** `civicWorld.classic`, `clothingWorld.classic`. Test: hidden and restored; glass, floors and colliders untouched.
- [x] **Exteriors.** `buildCivicExteriors({visualKit, document})`, `CIVIC_SHOPS`. Tests: doorways clear, nothing away from a collider, extinguisher wall clear, budget.
- [x] **Fallback.** One failure keeps all classic buildings. Test.
- [ ] **Not done:** indoor furniture, homes.
- [ ] **Owner checks.** Look and frame rate on the M4 MacBook, and a walk into each shop.
