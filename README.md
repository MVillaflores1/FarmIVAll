# FarmIVAll 3D farm

An interactive 3D model of the FarmIVAll farm: a 22-acre (about 8.9 ha) mixed livestock farm in the Philippines with poultry, swine and cattle. Built with [Three.js](https://threejs.org/) and [Vite](https://vitejs.dev/).

Fly from the whole property down into a single broiler house, walk its aisle, cut it open, grow the flock through a 45-day cycle, and toggle airflow, curtains, roofs and the satellite map. Numbered markers explain every part at three levels: **Farm**, **Poultry zone** and **House**.

## What's modeled

| Zone | Status | What's in it |
|---|---|---|
| Site | Traced from satellite | 22-acre boundary and fence, main gate, farm road, ~660 trees placed where the satellite image shows tree crowns |
| Poultry | Designed | 3 raised slatted-floor broiler houses × 2,000 heads (6,000 birds per cycle), biosecurity fence and gate with vehicle dip, guardhouse, parking, feed store, deep well and pump house, main elevated tank and supply line, compost shed, ground solar array, battery and inverter room, backup generator |
| Swine | Existing, placeholder | The existing buildings by the placemark, with the long one assumed to be the piggery. Pens, headcount and waste handling to add later. |
| Cattle | Planned, placeholder | Dashed outline for the future corral. Location and herd size to add later. |

## How the site is scaled

The boundary corners were traced in pixels from a 1143 × 706 satellite screenshot. The scale (**0.66 m per pixel**) comes from setting the boundary's area equal to 22 acres. Everything else (houses, roads, buildings) is placed in real metres on top of that.

## Moving houses (layout editor)

Turn on **Move houses** in the side panel, then:

- **Tap a house** to select it and **drag** it across the ground (snaps to 0.5 m)
- **Rotate** in 15° steps (buttons, or `R` / `Shift+R`) or turn 90°
- Outlines show at a glance: blue = selected, amber = closer than the recommended gap to another house, red = overlapping or outside the farm boundary
- The panel reads out position, rotation, whether the house is inside the boundary and the clear gap to the nearest house
- The layout is kept in your browser. **Copy layout** gives `housePositions` lines to paste into `src/config/poultry.js` so the layout becomes the default for everyone.

Roads, pipes and the zone fence don't follow a moved house yet.

## Changing things

All settings are in `src/config/`:

- **`site.js`**: boundary, gate, farm road, where each zone sits, existing buildings and the cattle corral placeholder
- **`poultry.js`**: flock size, house dimensions, equipment spacing, number of houses, the gap between houses and the layout of the zone's services

The broiler house length is **derived from the flock size**, so the beds meet the PAES 402:2001 minimum of 12.5 m² per 100 broilers over 4 weeks old. With 2,000 heads that gives 28 m × 12 m houses with 270 m² of beds, which fits 2,160 birds.

> These sizes and placements are for planning and visualizing, not a construction spec. Confirm them with your builder and against PAES 402:2001.

## Satellite map

The ground can show the satellite screenshot used to trace the boundary. That image is Google imagery and shows the farm's location, so it is **not committed** (see `.gitignore`). To use it, save your screenshot (1143 × 706, cropped the same way) as `public/site-map.jpg`. Without it, the farm shows plain grass inside the boundary.

## Run it

```bash
npm install
npm run dev      # local dev server with hot reload
npm run build    # production build to dist/
npm run preview  # serve the build
```

The build uses relative paths, so `dist/` can be hosted on GitHub Pages or any static host.

## Project layout

```
index.html                 page shell and control panel
src/
  main.js                  renderer, camera views, marker sets, UI, render loop
  editor/layout.js         drag/rotate houses, boundary and spacing checks
  styles.css
  config/
    site.js                boundary, gate, road, zone placement
    poultry.js             flock, house, equipment, zone layout
  shared/
    helpers.js             mesh, beam and instancing helpers, cutaway plane
    materials.js           house materials
    build.js               site materials, buildings, roads, pads, fences
  site/index.js            ground, satellite underlay, boundary, gate, road, trees, sun
  zones/
    poultry/               zone.js, structure, equipment, flock, airflow, parts
    swine/index.js         existing buildings (placeholder)
    cattle/index.js        future corral (placeholder)
  data/trees.json          tree positions detected from the satellite image
```

## Next steps

- **Swine zone:** pen layout, headcount, and waste handling (lagoon or biogas digester) for the existing piggery
- **Cattle zone:** corral location and size, herd count, shade, water and feed
- Link the poultry houses to the 45-day broiler management app (daily logs, mortality, weights)
- Export a materials list (posts, trusses, roof sheets, slats) from the config
