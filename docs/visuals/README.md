# Cars and crossing signals

These images are WebGL renders of the shipped geometry and runtime materials.
The two detailed car views use a controlled studio environment. They show asset
quality, rather than a new lighting treatment for the entire city.

## Detailed civilian cars

![Detailed McLaren with clear-coated paint, tinted glass, alloys and fixed calipers](premium-senna.webp)

![Detailed Mercedes SUV with a satin metallic finish and a complete cabin](premium-gls.webp)

The two compressed model downloads total 2.8 MB. Instances share geometry and
use three geometric detail levels. At most four nearby cars use near detail on
desktop; touch devices use at most two. The game captures one static neighborhood
reflection map after loading; it does not render live reflections for each car.

The supplied source files did not include their external textures. Materials
are rebuilt in the runtime. These are substantial asset improvements, while the
reference images' texture detail, cinematic lighting, and overall scene fidelity
remain a further art and rendering effort.

## Existing Mustang and crossing signals

The Mustang rig remains in use for police vehicles and as a loading fallback.
Its before/after captures use the same camera and lighting.

![Original closed wheel caps and flat shading](vehicle-before.webp)

![Open alloy rims, shaped tires, smoother shading and flush trim](vehicle-after.webp)

![Recessed rotor, fixed caliper and tire sidewall](wheel-detail.webp)

![Orange raised hand and white walking silhouette in recessed LED housings](pedestrian-signals.webp)

## Validation

All 14 Node test files pass, including the actual compressed models, collision
footprints, road contact, steering, wheel rotation, fixed calipers, lamp states,
detail budgets, reflection assignment, and partial/total asset-load failure.

A full-city Chromium check loaded 40 cars (35 detailed civilian vehicles and five
police cars), both detailed model types, all character assets, the neighborhood
reflection, and 132 pedestrian faces. It checked signal phases and detail budgets
and reported no JavaScript or WebGL errors. The browser check uses software
rendering with reduced resolution and shadows disabled. Physical-device frame
rate and a broad gameplay session remain unverified.

## New look, step 1 (2026-12-28)

Rows 1 to 3 compare Three.js 0.180 (left) with 0.187 (right) at day, sunset and
night in the classic look. Row 4 is the new sky preview at day and sunset. These
are software renders at reduced size in Smooth mode, taken before the player's
detailed model finished loading.

![Classic look on both versions, then the new sky preview](new-look-step-1.webp)

## New look, step 2 (2026-12-28)

Classic on the left, new look on the right: home by day, the corner by day, the
corner at sunset and home at night. Software renders at reduced size with the
player's loading placeholder. The corner by day was taken just before the final
colour balance, which made shade slightly less blue.

![Classic look beside the new look](new-look-step-2.webp)

## New look, step 3 (2026-12-28)

Rows 1 and 2 show the classic look on the left and the new look on the right,
from the home and in front of the middle building. Row 3 is the new look at
sunset and at night. Software renders with the player's loading placeholder.

![New Maple Street buildings](new-look-step-3.webp)

## New look, step 4 (2026-12-28)

Rows 1 and 2 show the classic look on the left and all four new-look steps on the
right. Row 3 is the new look on the home lawn by day and from the home at sunset.
Software renders in Cinematic with the player's loading placeholder.

![Grass, trees and worn streets](new-look-step-4.webp)

## Lifelike people (2026-12-28)

Top row is before, bottom row is after, in the same light and with the same chosen
colours: two players, Mom's model and the cafe cashier. Software renders in Cinematic
with New look on.

![Characters before and after](lifelike-people.webp)

## New look downtown (2026-12-28)

Rows 1 and 2 show the classic look on the left and New look on the right, from the same
spots in the full game. Row 3 shows two shopfronts in a small test scene, where shops use
their fallback names. Oil stains were softened after row 1 was taken. Software renders.

![Downtown before and after](new-look-downtown.webp)

## New look civic buildings (2026-12-28)

Rows 1 to 3 show the classic look on the left and New look on the right, from the same
spots in the full game. Row 4 shows the cafe and clothing store doorways in a small test
scene. Software renders.

![Cafe, stations and clothing store before and after](new-look-civic.webp)

## New look homes (2026-12-28)

Rows 1 to 3 show the classic look on the left and New look on the right, from the same
spots in the full game: 205 Maple Street by day and at sunset, and Maple Grove Lane. Row 4
shows more homes in a small test scene. Software renders.

![Homes before and after](new-look-homes.webp)

## New look daylight (2026-12-28)

Both columns are New look: before the light rebalance on the left, after on the right.
Full game, software renders.

![Daylight before and after](new-look-daylight.webp)

## New look street light (2026-12-28)

Both columns are New look: light captured from sky alone on the left, with the nearby street
on the right. Look at the upper windows, most clearly at night. Full game, software renders.

![Street light before and after](new-look-street-light.webp)

## Better road and brick scans (2026-12-28)

Before on the left, after on the right. The first three rows are close-ups in a small test
scene. The last row is the full game. Software renders.

![Road and brick before and after](new-look-real-surfaces.webp)

## New look wet streets (2026-12-28)

The first three rows are the same soaked streets in New look, before on the left and after on
the right, in the full game. The last row is a small test scene in heavy rain. Software renders.

![Wet streets before and after](new-look-wet-streets.webp)

## New look cafe and bakery interiors (2026-12-29)

The first row is the cafe in New look, with the old furniture on the left and the new on the
right, in the full game. The rest are close-ups in a small test scene. Software renders.

![Cafe and bakery interiors](new-look-cafe-bakery.webp)

## Late afternoon as the default light (2026-12-29)

Three views in New look in the full game: `main` with its Daylight choice on the left, the new
Late afternoon default on the right. Software renders.

![Daylight before and late afternoon after](new-look-golden-light.webp)

## Lamp light and fuller rooms (2026-12-29)

The first two rows are the cafe in the full game, before on the left and after on the right.
The last row is the west side of the cafe in the full game and the bakery in a small test
scene. Software renders.

![Cafe and bakery before and after lamp light](new-look-room-light.webp)

## Grounded people, cloth and hair (2026-12-29)

Before on the left, after on the right. The first two rows are the full game, at night under a
street lamp and by day. The rest are close-ups in a small test scene. Software renders.

![People before and after ground shadows, cloth texture and finer hair](new-look-grounded-people.webp)

## Worn ground (2026-12-29)

The first three rows are the full game, before on the left and after on the right. The last row
is close-ups of the new road and paint in a small test scene. Software renders.

![Roads, paint, paving, lawns and floorboards before and after wear](new-look-worn-ground.webp)

## Horizon haze

Before on the left and after on the right, enlarged from the full game: Northstar at sunset, the
mountains at the end of the street at sunset, and Northstar at night. Software renders.

![Distant towers and mountains before and after sky-matched haze](new-look-horizon-haze.webp)

## Rooms behind the glass

Before on the left and after on the right for Maple Diner and Flower & Root in the full game, by day
in shade. The last row is the new look only, in a small test scene, seen at an angle and at sunset.
Software renders.

![Shop windows before and after modelled rooms](new-look-window-rooms.webp)

## Street life

Before on the left and after on the right for Willow Way, Cedar Run and a downtown street. The last
row is the new look only: a downtown corner, and Willow Way at night. All full game, software renders.

![Streets before and after parked cars, hydrants, bins and power lines](new-look-street-life.webp)

## Vehicle visual floor

Before on the left and after on the right at noon, dusk and night, from the same spot. Fleet cars were
lined up on one downtown street for the comparison, and the parked neighbour cars were hidden.
All full game, software renders.

![Cars before and after dark glass, lamps, two-part wheels and contact shadows](vehicle-visual-floor.webp)

## Neighborhood at night

Before on the left and after on the right for Willow Way and Cedar Run at 10 PM. Full game, software renders.

![Streets and homes before and after pole lamps and lantern light](new-look-neighborhood-night.webp)

## Clothing store and home lamps

Before on the left and after on the right: Thread & Sole from the door and from the tables, and the
living room at 139 Willow Way. Full game, software renders.

![Clothing store and living room before and after fittings and lamps](new-look-store-and-home-lamps.webp)

## People in the city

Main Avenue at noon, a crossing on WALK, the Maple Cafe, Thread & Sole and Maple Diner with walkers,
guests and shoppers. Full game, New look (the store uses the shared interior), software renders.

![Walkers, guests and shoppers in five places](people-in-the-city.webp)

## Real cars at the kerb

Before on the left and after on the right, from the family home and at the kerb outside it. Full game,
New look, software renders.

![Parked cars before and after using the traffic models](real-parked-cars.webp)

## The school dance

The invitation, Maple Hall with its guests, one conversation and the photo finish with the hair ribbon.
Full game, classic look, software renders.

![Invitation, hall, conversation and framed photo](school-dance.webp)

## Maple Hall as a ballroom

The same quest after the hall was rebuilt: from the door and the banquet side on a
tablet, and five guests in evening clothes. Full game, classic look, software renders. The hall in the picture above is the earlier version.

![Ballroom and guests in evening clothes](school-dance-ballroom.webp)

## Talking to guests at the dance

The four conversations on a tablet. The panel sits low, the camera frames both people and the guest looks
at the player. Full game, software renders.

![Four conversations in the ballroom](school-dance-talks.webp)

## Baked light in the ballroom

Chandelier light traced through the room, surface detail, and background blur in conversations on
computers. Top: tablet. Bottom: desktop. Full game, software renders.

![Ballroom with baked light and conversations with background blur](school-dance-light.webp)

## Faces and reflections in the ballroom

Phone profile, software renders. Top row: before. Middle row: after. Bottom: blinking, and guests reflected in
the marble.

![Guests before and after, blinking, and reflected in the marble](school-dance-people.webp)

## Maple Cafe for every device

First two rows: the default computer picture before (left) and after (right). Bottom: a guest, the
player's juice and a latte on the pick-up tray (phone profile for the last two), and the cafe at night.
Full game, software renders.

![Maple Cafe before and after](maple-cafe.webp)

## A shift at the Maple Cafe

Top: taking an order and handing it over (computer profile). Bottom, phone profile: the picture menu, taking
an order, counting out change, and collecting the player's own latte. Full game, software renders.

![Ordering and working at the Maple Cafe](cafe-shift.webp)

## Maple Bakery for every device

Top row: the default computer picture before. Second row: after. Bottom: ordering, being handed a croissant
and carrying it (phone profile), and the bakery at 9:30 PM. Full game, software renders.

![Maple Bakery before and after](maple-bakery.webp)

## Camera behind a seated player

Top: sitting at a bakery table before the fix (the plain bakery of that time). Bottom: the same seat and directions after.

![Seated camera before and after](sitting-camera.webp)

## Steps that match the speed

Rows: walking before, walking after, running before, running after. Same moments, same speed.

![Walking and running before and after](walking-stride.webp)

## Dancing at the school dance

Top: Clara shows a pattern, and the last dance with other guests. Bottom, phone: watching, a hint, and the last dance.

![Dancing with Clara](school-dance-dancing.webp)

## A baking shift at Maple Bakery

Top: measuring for 18 from a card for 6, and the finished batch. Bottom, phone: measuring, a hint, the oven, the result.

![Baking shift](baking-shift.webp)

## A working bakery

Rows 1 to 3: before and after. Below: the oven corner, the bread table, the baker, and the room in the evening.

![Bakery before and after](bakery-realism.webp)

## Real surfaces in the cafe and bakery

Before on the left and after on the right. Last row: the cashier's apron and the cafe in the evening.

![Cafe and bakery surfaces](shop-realism.webp)

## Real people in the phone cafe

The customer at the back table was a stand-in figure on phones.

![Phone cafe before and after](phone-people.webp)
