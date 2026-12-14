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

## Editing the farm

Everything on the farm is an editable item: broiler houses, the piggery, corrals and cattle sheds, buildings, water tanks, pumps, solar rows, generators, roads, pipes, fences, gates, gravel pads and every tree. Only the property boundary and main gate are fixed.

Turn on **Edit farm** in the side panel, then:

- **Tap** anything to select it and **drag** to move it (snaps to 0.5 m)
- **Box-select:** drag across empty ground to select everything inside; `Shift` adds to the selection, `Ctrl+A` selects all. Move, rotate (about the group's center), duplicate, delete or set status/phase for the whole selection at once. While editing, right-drag turns the camera.
- **Rotate** in 15° steps or turn 90° (`R` / `Shift+R`)
- **Rename** it and set its **size** (length, width, or tree size)
- **Duplicate** (`Ctrl+D`) or **Delete** (`Delete` key)
- **Add** a new item from the menu; it appears where the camera is looking
- **Clear trees under it** removes trees inside a building's footprint
- **Undo / Redo** (`Ctrl+Z` / `Ctrl+Shift+Z`) and **Reset farm**
- Outlines: blue = selected, amber = broiler houses closer than the recommended wall-to-wall gap, red = overlapping another item or outside the boundary

Outside edit mode, tapping anything shows what it is.

The app is laid out as a top bar (View / Edit mode, undo/redo, Save), the 3D map with a camera-view toolbar, a catalog on the left in Edit mode, a floating toolbar for the current selection, and an inspector on the right with **Details, Zones, Plan, Flock and Layers** tabs.

**Saving:** every edit is kept as a draft in your browser, and the panel shows **Unsaved changes** until you press **Save** (or `Ctrl+S`). On claude.ai, Save stores the layout with the artifact, so it opens the same on any device; run locally or elsewhere, Save keeps it in the browser. **Download layout** (on claude.ai) or **Copy layout** gives the whole farm as JSON. Paste it into `src/data/layout.json` and commit it, and that becomes the starting layout for everyone. Layout load order: browser edits, then `src/data/layout.json`, then the defaults built from `src/config/`.

### Adding a new kind of item

Item types live with their zone: `src/site/types.js` (buildings, utilities, access, trees), `src/zones/poultry/types.js`, `src/zones/swine/types.js` and `src/zones/cattle/types.js`. Each type has a label, a menu group, default dimensions, a footprint and a `build(group, dims)` function that draws it centered on the origin. Add one there and it appears in the Add menu.

## Zones

Draw your own zones on the **Zones** tab (or **Draw a zone** in the Edit catalog): click the map to place each corner, then click the first corner or press Enter. Each zone gets a name, a color, a shaded area and a floating label with its size in m² and acres. Select a zone in Edit mode to rename or recolor it, drag it to move it, or drag its white corner handles to reshape it. The Zones tab lists every zone with its area and how many items sit inside. Zones save with the rest of the layout.

## Project plan

Every item carries project fields you set in the editor: **status** (Existing, Under construction, Planned, Idea), **phase** (1–4), **cost** in pesos and **notes**.

- **Color by status or phase** tints the farm so the plan reads at a glance, with a legend on the map
- The **timeline slider** shows the farm today, then through each phase, then with every idea, so you can watch it grow
- The **budget** totals planned cost by phase and flags planned items that don't have a cost yet
- The **project list** groups planned items by phase; tap one to fly to it

**Plans** (Plan tab): name the open plan, press *Save copy*, make changes, save another copy, and compare up to four plans side by side (houses, birds, pigs, cattle, buildings, road length, zones, planned cost). *Open* restores a saved plan; Undo takes you back.

**Flock records** (Livestock tab): import a CSV from the broiler app with one row per house, `house,day,alive,deaths,weight_kg`. The house column can be the house name (House 1) or its number. Choose *Color by: Flock* in the Plan tab to color houses by mortality (under 3%, 3–6%, over 6%).

**Production year** (Livestock tab): set days growing, days cleaning, sale weight, mortality and feed conversion to see flocks per year, birds sold, feed per flock (tonnes and bags) and a 12-month calendar of each house, staggered or placed together. These are planning assumptions; change them to match your own flocks.

**Units and currency** live in the Layers tab. The **?** button in the top bar opens the quick start and keyboard shortcuts.

The **Measure** tool (in the view bar) measures distances by tapping points on the ground, and the area in m², hectares and acres once you have three or more points.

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
npm test         # unit tests (vitest)
```

GitHub Actions runs the tests and the build on every push (`.github/workflows/ci.yml`). `pages.yml` can publish the app to GitHub Pages: turn on Pages with source *GitHub Actions*, then run *Deploy to Pages* by hand. A Pages site is public, so anyone with the link sees the layout; the satellite photo is never included.

The build uses relative paths, so `dist/` can be hosted on GitHub Pages or any static host.

## Project layout

```
index.html                 page shell and control panel
src/
  main.js                  renderer, camera views, marker sets, UI, render loop
  catalog.js               every placeable item type, gathered from the zones
  world/items.js           the live farm: items, trees (instanced), picking, footprints
  world/defaults.js        starting layout built from the config
  editor/editor.js         select, move, rotate, resize, add, delete, undo, checks
  editor/storage.js        browser drafts, Save to claude.ai, download
  editor/measure.js        distance and area tool
  editor/zoneTool.js       draw zones, drag zone corners, zone area
  plan.js                  statuses, phases, peso formatting
  styles.css
  config/
    site.js                boundary, gate, road, zone placement
    poultry.js             flock, house, equipment, zone layout
  shared/
    helpers.js             mesh, beam and instancing helpers, cutaway plane
    materials.js           house materials
    build.js               site materials, buildings, roads, pads, fences
  site/index.js            ground, satellite underlay, boundary, main gate, sun
  site/types.js            buildings, utilities, roads, fences, pipes, trees
  zones/
    poultry/               types, structure, equipment, flock, airflow, parts
    swine/types.js         piggery
    cattle/types.js        corral, cattle shed
  data/trees.json          tree positions detected from the satellite image
  data/layout.json         optional committed layout (null = use the defaults)
```

## Next steps

See `docs/ROADMAP.md`. Stages 1–6 are in place; pig pens and the cattle corral are ready to be filled in with real numbers.
