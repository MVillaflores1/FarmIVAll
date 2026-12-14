# FarmIVAll roadmap

Goal: a professional planning app to **visualize and build** the 22-acre farm. Every feature should be something you can see on the map, change by hand, and trust for decisions.

Status key: `[x]` done · `[ ]` to do. Ordered by priority within each stage.

## Done so far

- [x] 22-acre boundary traced from satellite, real scale (0.66 m/px), satellite map underlay
- [x] Raised-floor broiler houses sized to PAES 402:2001 (2,000 heads each), with flock growth, curtains, airflow, cutaway, aisle walk
- [x] Editable farm: catalog, select / box-select, move, rotate, resize, duplicate, delete, undo/redo, save to claude.ai
- [x] Project plan: status, phase, cost, notes per item; timeline slider; budget; color by status or phase
- [x] User-drawn named zones with area, color, reshape handles
- [x] Measure tool (distance and area)
- [x] App layout: top bar, catalog, selection toolbar, tabbed inspector

## Stage 1: Precise editing (make the plan trustworthy)

- [ ] **Connected roads, pipes and fences**: draw them as lines with draggable bends that stay joined, instead of separate pieces
- [ ] **Snapping and alignment**: grid snap on/off, snap to other items' edges and to zone edges, alignment guides while dragging
- [ ] **Type exact numbers**: position, rotation, length, width and height boxes for the selected item
- [ ] **Lock and group**: lock items so they can't be moved by accident; group items (e.g. "House 1 + its road + pipe") to move together
- [ ] **Distance labels while dragging**: live distance to the nearest building, boundary and road
- [ ] **Item appearance**: roof color, wall material and height per item; a "custom building" type of any size and shape
- [ ] **Layers by category**: show or hide poultry, swine, cattle, utilities, roads, trees, zones independently

## Stage 2: Construction planning (from picture to build)

- [ ] **Bill of materials per item**: posts, trusses, roof sheets, slats, hollow blocks, cement, wire, from each item's size, with your unit prices
- [ ] **Costs from materials**: budget fills itself from the bill of materials; totals by zone, phase and category
- [ ] **Construction schedule**: start and finish dates per item, dependencies (road before houses), a Gantt view, and the timeline slider by date
- [ ] **Progress tracking**: percent complete and site photos pinned to each item
- [ ] **Printable 2D site plan**: scale bar, north arrow, dimensions, labels and a legend, exported as PDF or PNG for builders and permits
- [ ] **Building drawings**: floor plan and cross-section with dimensions for each building type
- [ ] **Rules and setbacks**: configurable distances (from the boundary, between poultry and swine, from wells and houses) with red warnings

## Stage 3: Site conditions (put things in the right place)

- [ ] **Terrain**: elevation and slope from survey or contour data; drainage paths and low spots
- [ ] **Sun and shade**: sun position by date and time with live shadows
- [ ] **Wind**: prevailing seasonal winds (amihan and habagat) shown as arrows, so smell and dust zones go downwind
- [ ] **Exact positions**: import a Google Earth KML or GPS points for the true boundary and building corners

## Stage 4: Livestock and utilities detail

- [ ] **Swine**: pen layout, farrowing and grower pens, headcount, lagoon or biogas digester, animated pigs
- [ ] **Cattle**: corrals, rotational paddocks, shed, water troughs, stocking per hectare, animated cattle
- [ ] **Poultry**: other house designs (tunnel-ventilated, litter floor); per-house flock status
- [ ] **Water sizing**: daily demand from flock and herd sizes, giving tank and pump size
- [ ] **Solar sizing**: load from fans, lights and pumps, giving panel and battery counts
- [ ] **Manure sizing**: volume per species, giving compost shed or digester size

## Stage 5: Data, sharing and polish

- [ ] **Scenarios**: save Plan A / Plan B and compare them side by side
- [ ] **Link the broiler app**: color houses by live flock data (day, mortality, weights) from the 45-day app
- [ ] **Share and comment**: share with family or a builder; comments pinned to places on the map
- [ ] **Settings**: units (m or ft), currency, default prices
- [ ] **Touch editing**: two-finger rotate, long-press select, for phones and tablets
- [ ] **Onboarding**: a short guided tour and a keyboard-shortcut sheet
- [ ] **Quality**: unit tests for sizing and geometry, screenshot tests in CI, pre-commit checks
- [ ] **Hosting**: deploy to GitHub Pages or Vercel with access control
