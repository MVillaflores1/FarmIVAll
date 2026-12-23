import * as THREE from 'three';
import { TYPES } from '../catalog.js';
import { fmat } from '../shared/build.js';

const rad = THREE.MathUtils.degToRad;

// Trees are drawn as two instanced meshes with spare slots, so hundreds stay cheap.
function createTreePool(scene, capacity) {
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.25, 1, 6), fmat(0x6b4f33), capacity);
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), fmat(0xffffff, { flatShading: true }), capacity);
  const d = new THREE.Object3D(), c = new THREE.Color();
  const free = [], owner = new Array(capacity).fill(null);
  for (let i = capacity - 1; i >= 0; i--) free.push(i);
  const park = (i) => {
    d.position.set(0, -9999, 0); d.scale.setScalar(0.001); d.rotation.set(0, 0, 0); d.updateMatrix();
    trunk.setMatrixAt(i, d.matrix); crown.setMatrixAt(i, d.matrix);
  };
  for (let i = 0; i < capacity; i++) {
    park(i);
    crown.setColorAt(i, c.setHSL(0.27 + (i % 7) * 0.01, 0.45, 0.22 + (i % 5) * 0.025));
  }
  [trunk, crown].forEach((m) => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); });
  const base = (i) => c.setHSL(0.27 + (i % 7) * 0.01, 0.45, 0.22 + (i % 5) * 0.025);
  const dirty = () => { trunk.instanceMatrix.needsUpdate = crown.instanceMatrix.needsUpdate = true; crown.computeBoundingSphere(); };

  let lift = () => 0;
  const byOwner = new Map();
  function set(i, item) {
    byOwner.set(i, item);
    const size = item.dims?.size ?? 5, h = size * 0.9, y0 = lift(item.x, item.z);
    d.rotation.set(0, 0, 0);
    d.position.set(item.x, y0 + h * 0.35, item.z); d.scale.set(1, h * 0.7, 1); d.updateMatrix(); trunk.setMatrixAt(i, d.matrix);
    d.position.set(item.x, y0 + h * 0.75, item.z); d.scale.set(size * 0.55, size * 0.5, size * 0.55); d.rotation.y = i; d.updateMatrix(); crown.setMatrixAt(i, d.matrix);
    dirty();
  }
  return {
    crown,
    trunk,
    add(item) { const i = free.pop(); if (i === undefined) return -1; owner[i] = item.id; set(i, item); return i; },
    set(i, item) { if (i >= 0) set(i, item); },
    remove(i) { if (i < 0) return; owner[i] = null; park(i); crown.setColorAt(i, base(i)); crown.instanceColor.needsUpdate = true; free.push(i); dirty(); },
    lift(fn) { lift = fn; byOwner.forEach((item, i) => { if (owner[i] === item.id) set(i, item); }); },
    highlight(i, on) { if (i < 0) return; crown.setColorAt(i, on ? c.set(0x4aa3ff) : base(i)); crown.instanceColor.needsUpdate = true; },
    owner: (i) => owner[i],
  };
}

// The farm's editable items: every building, utility, road, fence and tree.
export function createWorld(scene, { treeCapacity = 3000 } = {}) {
  const root = new THREE.Group();
  scene.add(root);
  const pool = createTreePool(scene, treeCapacity);
  const items = new Map();
  let nextId = 1;
  let heightAt = () => 0;                     // ground height, set when terrain is on
  let designOf = null;                        // (item, group) => { w, d, h, key } after drawing a structure's design, or null

  const dimsOf = (item) => ({ ...(TYPES[item.type].dims || {}), ...(item.dims || {}) });

  function build(item) {
    const T = TYPES[item.type];
    item.dims = dimsOf(item);
    if (T.pooled) { item.slot = pool.add(item); return; }
    const g = new THREE.Group();
    g.position.set(item.x, heightAt(item.x, item.z), item.z);
    g.rotation.y = rad(item.ry || 0);
    root.add(g);
    g.updateMatrixWorld(true);
    // A building that has a design in the Structures tab is drawn from that design, not from the type's stock model.
    const custom = designOf ? designOf(item, g) : null;
    item._fp = custom ? [custom.w, custom.d] : null;
    item._dkey = custom ? custom.key : '';
    if (!custom) item.handle = T.build(g, item.dims, item) || null;
    const TH = custom ? custom.h : T.height;
    const [fw, fd] = custom ? item._fp : T.footprint(item.dims);
    const [ox, oz] = T.center ? T.center(item.dims) : [0, 0];
    const hit = new THREE.Mesh(T.hitGeometry && !custom ? T.hitGeometry(item.dims) : new THREE.BoxGeometry(fw, TH, fd), new THREE.MeshBasicMaterial({ visible: false }));
    if (!T.hitGeometry || custom) hit.position.set(ox, TH / 2, oz);
    hit.userData.itemId = item.id;
    g.add(hit);
    const fx = fw / 2, fz = fd / 2;
    const ring = T.outlinePts && !custom ? T.outlinePts(item.dims) : [[-fx, -fz], [fx, -fz], [fx, fz], [-fx, fz]];
    const outline = new (T.openOutline ? THREE.Line : THREE.LineLoop)(
      new THREE.BufferGeometry().setFromPoints(ring.map(([x, z]) => new THREE.Vector3(x, 0.38, z))),
      new THREE.LineBasicMaterial({ color: 0xffffff }),
    );
    outline.visible = false;
    g.add(outline);
    // Translucent block used when the plan colors items by status or phase.
    if (T.noTint) { Object.assign(item, { group: g, hit, outline, tint: null }); return; }
    const th = Math.max(TH, 0.6);
    const tint = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.4, th, fd + 0.4),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, depthWrite: false }));
    tint.position.set(ox, th / 2, oz);
    tint.visible = false;
    tint.renderOrder = 2;
    g.add(tint);
    Object.assign(item, { group: g, hit, outline, tint });
  }

  function unbuild(item) {
    if (TYPES[item.type].pooled) { pool.remove(item.slot); return; }
    root.remove(item.group);
    item.group.traverse((o) => {
      o.geometry?.dispose();
      if (o === item.outline || o === item.hit || o === item.tint) o.material.dispose();
    });
    item.group = item.hit = item.outline = item.tint = item.handle = null;
  }

  const api = {
    root,
    items,
    add(data) {
      if (!TYPES[data.type]) return null;
      const item = { ...data, id: data.id ?? nextId };
      nextId = Math.max(nextId, item.id + 1);
      items.set(item.id, item);
      build(item);
      return item;
    },
    remove(id) { const it = items.get(id); if (!it) return; unbuild(it); items.delete(id); },
    rebuild(item) { unbuild(item); build(item); },
    setDesignSource(fn) { designOf = fn; },
    move(item) {
      if (TYPES[item.type].pooled) { pool.set(item.slot, item); return; }
      item.group.position.set(item.x, heightAt(item.x, item.z), item.z);
      item.group.rotation.y = rad(item.ry || 0);
      item.group.updateMatrixWorld(true);
    },
    clear() { [...items.keys()].forEach(api.remove); nextId = 1; },
    load(list) { api.clear(); list.forEach((d) => api.add(d)); },
    serialize() {
      return [...items.values()].map(({ id, type, x, z, ry, dims, name, status, phase, cost, notes, color, locked, gid, wallColor, roofColor, ...extra }) => {
        const o = { id, type, x: +x.toFixed(2), z: +z.toFixed(2) };
        if (ry) o.ry = +(+ry).toFixed(1);
        if (dims && Object.keys(dims).length) o.dims = dims;
        if (name) o.name = name;
        if (status) o.status = status;
        if (phase) o.phase = phase;
        if (cost) o.cost = cost;
        if (notes) o.notes = notes;
        if (color) o.color = color;
        if (locked) o.locked = true;
        if (gid) o.gid = gid;
        if (wallColor) o.wallColor = wallColor;
        if (roofColor) o.roofColor = roofColor;
        // Plan, schedule and other per-item fields added by later features.
        ['start', 'days', 'after', 'progress', 'photos', 'design', 'heads', 'flockLog', 'structureId'].forEach((k) => { if (extra[k] != null && extra[k] !== '') o[k] = extra[k]; });
        return o;
      });
    },
    list: (type) => [...items.values()].filter((i) => !type || i.type === type),
    // Nearest item under a ray. Trees are optional because there are many of them.
    pick(ray, withTrees, accept = () => true) {
      const hits = ray.intersectObjects([...items.values()].filter((i) => i.hit && accept(i)).map((i) => i.hit), false);
      let best = hits[0] ? { d: hits[0].distance, id: hits[0].object.userData.itemId } : null;
      if (withTrees) {
        const t = ray.intersectObject(pool.crown, false)[0];
        if (t && (!best || t.distance < best.d)) best = { d: t.distance, id: pool.owner(t.instanceId) };
      }
      return best ? items.get(best.id) : null;
    },
    // World-space [x, z] corners of an item's footprint.
    corners(item) {
      const T = TYPES[item.type], d = dimsOf(item);
      const [fw, fd] = item._fp || T.footprint(d);
      const a = rad(item.ry || 0), c = Math.cos(a), s = Math.sin(a);
      const local = T.outlinePts && !item._fp ? T.outlinePts(d) : [[-fw / 2, -fd / 2], [fw / 2, -fd / 2], [fw / 2, fd / 2], [-fw / 2, fd / 2]];
      return local.map(([x, z]) => [item.x + x * c + z * s, item.z - x * s + z * c]);
    },
    nameOf: (item) => item.name || TYPES[item.type].label,
    // Sit every item on the ground surface (terrain on) or back on y = 0.
    setHeight(fn) {
      heightAt = fn || (() => 0);
      pool.lift(heightAt);
      items.forEach((i) => { if (i.group) { i.group.position.y = heightAt(i.x, i.z); i.group.updateMatrixWorld(true); } });
    },
    setTreesVisible(v) { pool.crown.visible = v; pool.trunk.visible = v; },
    // Selection look for trees (other items use their outline).
    highlight(item, on) { if (TYPES[item.type].pooled) pool.highlight(item.slot, on); },
    // Color an item's plan block, or hide it with null.
    tint(item, color) {
      if (!item.tint) return;
      item.tint.visible = color != null;
      if (color != null) item.tint.material.color.set(color);
    },
  };
  return api;
}
