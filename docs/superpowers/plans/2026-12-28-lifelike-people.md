# Lifelike people

**Goal:** The player, Mom and the main characters look and move like people up close, and nobody's colours land on the wrong part of the body.

**Why now:** With the street rebuilt, people are the least real thing on screen. Close-up renders also showed faults already in the live game.

**Approach:** Keep the Rocketbox models. Fix how they are coloured for every device, then add skin, eye and hair shading plus moving faces to the desktop New look. Buying or making new characters was considered and left out: the scans hold up well once they are coloured and lit properly.

## Tasks

- [x] **Colour maps.** `tools/make-character-masks.py` makes a head and body map for each of the six recolourable models. `CHARACTER_TONES` holds each region's mean brightness.
- [x] **Hair.** `assets/character-hair.js`: curls, a short crop and a bun grown from the real scalp. Each is built the first time it is worn.
- [x] **Skin, eyes and hair shine.** `assets/character-looks.js`, switched by one shared uniform. Phones compile without it.
- [x] **Faces.** `assets/character-face.js`: blinks, glances, eye contact, slight smile and lip movement within 14 m.
- [x] **Switching.** `characters.setRealistic(on, {smooth})`, called by the New look and picture-quality settings.
- [ ] **Not done:** lip movement while a story character is speaking to the player; only townspeople's talking clips move the mouth.
- [ ] **Owner checks.** Look and frame rate on the M4 MacBook; an iPhone check of the corrected colours and hair.
