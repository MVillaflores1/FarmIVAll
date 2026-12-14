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

- [x] **Connected roads, pipes and fences**: draw them as lines with draggable bends that stay joined, instead of separate pieces
- [x] **Snapping and alignment**: grid snap on/off, snap to other items' edges and to zone edges, alignment guides while dragging
- [x] **Type exact numbers**: position, rotation, length, width and height boxes for the selected item
- [x] **Lock and group**: lock items so they can't be moved by accident; group items (e.g. "House 1 + its road + pipe") to move together
- [x] **Distance labels while dragging**: live distance to the nearest building, boundary and road
- [x] **Item appearance**: roof color, wall material and height per item; a "custom building" type of any size and shape
- [x] **Layers by category**: show or hide poultry, swine, cattle, utilities, roads, trees, zones independently

## Stage 2: Construction planning (from picture to build)

- [x] **Bill of materials per item**: posts, trusses, roof sheets, slats, hollow blocks, cement, wire, from each item's size, with your unit prices
- [x] **Costs from materials**: budget fills itself from the bill of materials; totals by zone, phase and category
- [x] **Construction schedule**: start and finish dates per item, dependencies (road before houses), a Gantt view, and the timeline slider by date
- [x] **Progress tracking**: percent complete and site photos pinned to each item
- [x] **Printable 2D site plan**: scale bar, north arrow, dimensions, labels and a legend, exported as PDF or PNG for builders and permits
- [x] **Building drawings**: floor plan and cross-section with dimensions for each building type
- [x] **Rules and setbacks**: configurable distances (from the boundary, between poultry and swine, from wells and houses) with red warnings

## Stage 3: Site conditions (put things in the right place)

- [x] **Terrain**: elevation and slope from survey or contour data; drainage paths and low spots
- [x] **Sun and shade**: sun position by date and time with live shadows
- [x] **Wind**: prevailing seasonal winds (amihan and habagat) shown as arrows, so smell and dust zones go downwind
- [x] **Exact positions**: import a Google Earth KML or GPS points for the true boundary and building corners

## Stage 4: Livestock and utilities detail

- [x] **Swine**: pen layout, farrowing and grower pens, headcount, lagoon or biogas digester, animated pigs
- [x] **Cattle**: corrals, rotational paddocks, shed, water troughs, stocking per hectare, animated cattle
- [x] **Poultry**: other house designs (tunnel-ventilated, litter floor); per-house flock status
- [x] **Water sizing**: daily demand from flock and herd sizes, giving tank and pump size
- [x] **Solar sizing**: load from fans, lights and pumps, giving panel and battery counts
- [x] **Manure sizing**: volume per species, giving compost shed or digester size

## Stage 5: Data, sharing and polish

- [x] **Scenarios**: save named plans (Plan A, Plan B) in the Plan tab and compare houses, birds, animals, buildings, road length and cost side by side
- [x] **Link the broiler app**: import a flock CSV (house, day, alive, deaths, avg kg) in the Livestock tab; color houses by mortality
- [x] **Share and comment**: Note pins (Survey group) to mark places on the map; share and comment through the artifact's Share menu on claude.ai
- [x] **Settings**: units (m or ft) and currency in Layers; default prices and rates in the Plan tab
- [x] **Touch editing**: in Edit, one finger selects and drags, two fingers zoom and turn
- [x] **Onboarding**: quick-start and keyboard-shortcut sheet (? button), shown on first visit
- [x] **Quality**: unit tests (`npm test`) for schedule, settings, materials and KML; CI runs tests and build on every push
- [x] **Hosting**: optional GitHub Pages workflow (manual run; Pages sites are public). The private claude.ai artifact stays the main copy

## Stage 6: Polish and production planning

- [x] **Phone layout**: the farm and plan views fit the whole boundary on any screen; the catalog folds away in Edit; touch wording for the edit hint
- [x] **Accessibility**: automated WCAG 2 AA check (axe) is clean on every tab; rule dropdowns labelled; status colors darkened for contrast
- [x] **Production year**: flocks per house per year, birds sold, live weight, feed per flock and per year, staggered placement calendar (Livestock tab)
- [ ] **Your numbers**: real costs, pig pens and head counts, cattle corral size and herd
- [ ] **Feed storage check**: compare feed per placement with the feed store's size
- [ ] **Cash flow**: once prices are entered, money in and out across the production year

