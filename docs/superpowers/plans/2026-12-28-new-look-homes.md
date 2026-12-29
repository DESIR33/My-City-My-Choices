# New look for the homes

**Goal:** The neighborhood, starting with 205 Maple Street, looks as real as downtown without moving a wall, door or room.

**Spec:** `docs/superpowers/specs/2026-12-28-maple-street-test-block-design.md` (After this block)

**Approach:** Cladding, roofs and porches placed just outside the standing houses. Rebuilding the houses was ruled out because they are enterable and hold saves, doors and furniture.

## Tasks

- [x] **Tag replaced pieces.** `dressed()` in `planned-community.js`, desktop only. Tests: swap and restore; phones have no tagged pieces.
- [x] **Exteriors.** `buildHomeExteriors({visualKit})`, `homeLayout(home)`, `HOME_STYLES`, `HOME_PALETTES`. Tests: openings clear, nothing indoors, nothing away from a collider, 139's windows open, budget.
- [x] **Siding that does not shimmer.** `boards` and `battens` materials in `facade-kit.js`.
- [x] **Readable house numbers.** Plaques clear the porch post and garage. Test.
- [ ] **Not done:** 101 Maple Grove Lane, door leaves, room interiors.
- [ ] **Owner checks.** Look and frame rate on the M4 MacBook.
