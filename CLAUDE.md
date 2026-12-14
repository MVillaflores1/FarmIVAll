# FarmIVAll 3D farm

Interactive 3D planner for Mark's 22-acre mixed livestock farm in the Philippines (poultry, swine, cattle). Three.js + Vite, plain ES modules, no framework. See `README.md` for features and layout.

## How the code is organised

- `src/config/`: site (boundary traced from satellite, scale 0.66 m/px, zone placement) and poultry (flock size, house dimensions derived from PAES 402:2001 floor space).
- `src/catalog.js` gathers every placeable item type from `src/site/types.js` and `src/zones/<zone>/types.js`. A type is `{ label, group, dims, footprint(dims), height, info, build(group, dims) }`, built centered on the origin with length along local X.
- `src/world/items.js` is the live farm: items keyed by id, trees in an instanced pool, picking, footprints, plan tint blocks. `src/world/defaults.js` builds the starting layout from config.
- `src/editor/` holds the editor (select, box-select, move, rotate, resize, duplicate, delete, undo, plan fields), storage (browser draft + Save to the artifact database on claude.ai), and the measure tool.
- `src/plan.js` defines project statuses and phases.

## Conventions

- World axes: +X east, -Z north, metres. `rotation.y` in degrees on items (`ry`).
- `beam()` and anything using `lookAt` must convert targets to world space (see `shared/helpers.js`).
- Thin ground layers rely on the logarithmic depth buffer and polygon offset; keep new flat items at y ≥ 0.04.
- Sizes and costs are planning figures, not construction specs. Don't invent prices; costs are entered by the user.
- The satellite screenshot `public/site-map.jpg` is gitignored (Google imagery, reveals location). The repo is public.

## Commands

```bash
npm install
npm run dev
npm run build
```

## Agent skills

### Issue tracker

Issues and specs live in this repo's GitHub Issues (`MVillaflores1/FarmIVAll`), via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root, created lazily. See `docs/agents/domain.md`.
