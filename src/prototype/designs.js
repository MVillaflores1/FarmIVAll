// PROTOTYPE: buildings on the site plan are drawn from their design in the Structures tab.
// The workspace keeps structures in localStorage; the map reads them here and redraws when told they changed.
import * as THREE from 'three';
import { FARM_ID } from './farmContext.js';
import { resolveDesign, modelOf, buildDesignModel, structureOf, DESIGNED_ITEMS } from '../shared/design.js';

const KEY = `PROTOTYPE-farmivall-project-v2-${FARM_ID}`;
let structures = [];
const read = () => { try { structures = JSON.parse(localStorage.getItem(KEY))?.structures || []; } catch (e) { structures = []; } };

export function startDesigns(world, { onChange } = {}) {
  read();
  // Existing buildings keep their traced footprint until someone draws a design for them.
  const find = (item) => {
    if (!DESIGNED_ITEMS.includes(item.type)) return null;
    const st = structureOf({ structureId: item.structureId, name: world.nameOf(item) }, structures);
    return st && (item.status !== 'existing' || st.design) ? st : null;
  };
  world.setDesignSource((item, g) => {
    const st = find(item); if (!st) return null;
    if (!item.structureId) item.structureId = st.id;   // keep the link when either side is renamed
    const m = modelOf(resolveDesign(st));
    const key = JSON.stringify([st.dims, st.design || null, st.mat?.walls, st.mat?.roof]);
    const inner = new THREE.Group(); inner.position.y = m.floorP.elev; g.add(inner);
    buildDesignModel(inner, m);
    const over = m.roof === 'None' ? 0.15 : m.roofP.over;
    return { w: m.L + 2 * over, d: m.W + 2 * over, h: Math.max(1, m.top), key };
  });
  // Redraw the items whose structure changed (or was added or removed).
  const sync = () => {
    read();
    let n = 0;
    world.list().forEach((item) => {
      if (!DESIGNED_ITEMS.includes(item.type)) return;
      const st = find(item);
      const key = st ? JSON.stringify([st.dims, st.design || null, st.mat?.walls, st.mat?.roof]) : '';
      if (key !== (item._dkey || '')) { world.rebuild(item); n++; }
    });
    if (n) onChange?.();
    return n;
  };
  world.list().forEach((item) => { if (find(item)) world.rebuild(item); });   // items loaded before this started
  return sync;
}
