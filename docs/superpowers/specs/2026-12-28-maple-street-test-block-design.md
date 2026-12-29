# Maple Street test block: design

Approved by the owner on 2026-12-28. Condensed from the project copy; every decision is kept. Step 1 is proposed on branch `new-look-step-1`; steps 2 to 5 are not built.

## Why and goal

The game should look as real as a browser allows, moving toward a GTA 6 feel. It is mostly played in a browser on an M4 MacBook. We prove the look on one block before spending effort on the whole city: the opening view from 205 Maple Street should look like a believable street by day, at sunset and at night, and run smoothly.

**Not included:** other districts, interiors, vehicles, gameplay, better faces/hair/pets, better phone graphics.

**It has failed if** it stutters when moving; signs, prompts or lesson markers get harder for a 6 year old to see; saves, money, collisions, doors or missions change; or it costs too much to repeat across the city.

## The block

Home at 205 Maple Street with its lawn, drive and walk; the road in front and the corner crossing to the east; the four buildings across the road. World units x -115 to -5, z -50 to 45. Player start is (-83, -22).

## What is wrong today

- Buildings across the road face away, so the opening view shows back walls
- The sky is blank white
- Best quality is capped at 1.25 million pixels, about a quarter of a Retina window
- One 2048 shadow map covers 140 m, so shadows are soft and stop at 70 m
- Grass is a flat texture with hard edges
- Buildings use strong green and orange, one repeated window and no wear
- Distant hills show coarse colour patches

## Approaches considered

1. **Three.js 0.187 on WebGL (picked).** Keeps existing materials and the phone version.
2. **WebGPU.** Custom materials in about 15 files need rewriting first. Revisit after this block.
3. **Unreal.** Highest ceiling, but close to a full rebuild, and it loses easy browser play.

0.188 is avoided because it removes `GTAOPass`.

## Steps, one pull request each

1. **Upgrade and safety net.** 0.187; match today's brightness first; desktop-only New look switch; frame rate, slowest frame and draw-call display.
2. **Sky, light and sharpness.** Clouds; haze, sun and exposure tuned together for day, sunset, night and rain; layered shadows to about 200 m; matching reflections; a top quality level near 3 million pixels that drops automatically.
3. **Buildings.** Storefronts, awnings, signs and doors facing the home; natural colours; recessed windows with rooms behind glass; cornices, downpipes, rooftop units, light staining. Outlines and collisions unchanged.
4. **Ground and plants.** Grass blades within about 25 m; softer lawn edges; two better tree types with distance versions; road wear; repainted hills.
5. **Bounce light.** Baked, daytime only, fading toward night. Optional if steps 1 to 4 already look right.

## Rules

- CC0 or original assets only, with attribution recorded. No purchases without asking.
- Phones keep Basic defaults and get no added downloads. They share the Three.js upgrade, so check an iPhone before release.
- At most 25 MB of added desktop download, loaded after the game is playable.
- New visuals live in their own modules and fall back to today's version if an asset fails.
- Every step ends with before and after shots from the same cameras.

## Acceptance

- **Look (the owner decides):** home, street, corner, storefront close-up, sunset and night each beat today's version side by side.
- **Speed on the M4 MacBook, plugged in and on battery:** 60 fps for most of a walk and a drive; no drop below 45 lasting over a second; still smooth after 10 minutes.
- **Nothing broken:** all tests pass; an existing save opens with the same money, home and progress; doors, prompts, traffic and the first lesson work.

If it passes, roll steps 2 to 4 out to the rest of Maple Street, then the neighborhood, then other districts. Story characters come next.
