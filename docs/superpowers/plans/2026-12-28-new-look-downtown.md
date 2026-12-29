# New look for all of downtown

**Goal:** Every downtown shop building looks as real as the four on the test block, with no more draw calls than the classic look.

**Spec:** `docs/superpowers/specs/2026-12-28-maple-street-test-block-design.md` (After this block)

**Owner decision:** testing happens later, so cost is held to the classic look's draw calls instead of a measured frame rate.

## Tasks

- [x] **Styles.** `assets/downtown-styles.js`: `BLOCK_STYLES`, `isMapleBlock(x, z)`, `blockChunk(b)`. One style for each building that `index.html` places. Test: the two lists match exactly.
- [x] **Variety.** `buildMapleBlock` extras: `oriels`, `pilasters`, `escape`, `tank`, `keystones`, `belts`, `garage`. Tests: collision margin, height, budget.
- [x] **Names and stock.** `b.shopName` on each building; `shopKind(name)` picks the window display. Test: names map to the right display.
- [x] **Forecourts.** `forecourtDepth(b, side, streets)` stops before the pavement. Test: never within a road.
- [x] **Road wear.** All downtown roads, checked with `worldDrivable`.
- [ ] **Not done:** cafe, clothing store, public buildings and homes.
- [ ] **Owner checks.** Look and frame rate on the M4 MacBook.
