// PROTOTYPE bridge: when the planner is embedded in the project workspace, the workspace draws every control
// (item tree, inspector, toolbar) and the planner is just the 3D map. They talk by postMessage, same origin only.
import { TYPES } from '../catalog.js';
import { WALLS, ROOFS } from '../editor/editor.js';

export function startBridge({ editor, world, view, focusItem, clickEl, layers, measureOn, syncDesigns }) {
  const post = (msg) => parent.postMessage(msg, location.origin);
  const pick = (i) => {
    const t = TYPES[i.type];
    const dims = Object.fromEntries(Object.entries(i.dims || {}).filter(([, v]) => typeof v === 'number'));
    return { id: i.id, type: i.type, typeLabel: t.label, group: t.group, name: world.nameOf(i), status: i.status || '', phase: i.phase || '',
      x: +i.x.toFixed(2), n: +(-i.z).toFixed(2), ry: Math.round(i.ry || 0), dims, locked: !!i.locked, notes: i.notes || '', cost: i.cost ?? '',
      structureId: i.structureId || '', designed: !!i._fp,
      paint: !!t.paint && !i._fp, wallColor: i.wallColor || '', roofColor: i.roofColor || '' };
  };
  let t = 0;
  const send = () => {
    clearTimeout(t);
    t = setTimeout(() => {
      const all = world.list().filter((i) => !TYPES[i.type].pooled && !TYPES[i.type].hidden);
      post({ type: 'farmivall:state', items: all.map(pick), trees: world.list('tree').length, selection: editor.items.filter((i) => !TYPES[i.type].pooled).map((i) => i.id),
        canUndo: editor.canUndo, canRedo: editor.canRedo, layers: layers(), measure: measureOn(), colors: { walls: WALLS, roofs: ROOFS } });
    }, 30);
  };
  addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.data?.type !== 'farmivall:cmd') return;
    const d = e.data, one = () => editor.selected;
    switch (d.cmd) {
      case 'hello': dispatchEvent(new Event('resize')); break;
      case 'select': { const i = world.items.get(d.id); if (i) { editor.select([i]); if (d.focus) focusItem(i); } break; }
      case 'deselect': editor.select([]); break;
      case 'designs': if (syncDesigns?.()) editor.select(editor.items.filter((i) => world.items.has(i.id))); break;
      case 'view': view(d.name); break;
      case 'layer': clickEl(d.id); break;
      case 'measure': clickEl('tMeasure'); break;
      case 'undo': editor.undo(); break;
      case 'redo': editor.redo(); break;
      case 'rotate': editor.rotate(d.deg); break;
      case 'duplicate': editor.duplicate(); break;
      case 'delete': editor.remove(); break;
      case 'lock': editor.toggleLock(); break;
      case 'set': if (one()) editor.set(d.key, d.value); break;
      case 'dim': editor.setDim(d.key, +d.value); break;
      case 'place': editor.place(+d.e, +d.n, +d.r); break;
      case 'paint': editor.paint(d.key, d.color); break;
      case 'add': editor.add(d.itemType); break;
      default: break;
    }
    send();
  });
  return send;
}
