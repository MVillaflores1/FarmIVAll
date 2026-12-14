import * as THREE from 'three';
import { HOUSE as H, D } from '../../config/poultry.js';
import { V, box, beam, instances, SIDES } from '../../shared/helpers.js';
import { M } from '../../shared/materials.js';

// Floor, raised beds, walls, posts, trusses, roof, solar panels and curtains.
export function buildStructure(house) {
  const L = D.length, hl = D.hl, hw = D.hw, B = H.bedHeight;
  const bedL = D.bedLength;

  box(house, [L + 0.6, 0.15, H.width + 0.6], M.concrete, [0, 0.075, 0]);

  const legs = [];
  SIDES.forEach((s) => {
    // Manure collects on the floor under each bed.
    box(house, [bedL, 0.04, D.bedWidth - 0.2], M.manure, [0, 0.17, s * D.bedCenter]);
    // Slatted deck and its steel frame.
    box(house, [bedL, 0.05, D.bedWidth], M.slat, [0, B + 0.06, s * D.bedCenter]);
    [D.bedInner + 0.05, D.bedCenter, D.bedOuter - 0.05].forEach((z) => {
      box(house, [bedL, 0.08, 0.08], M.steel, [0, B, s * z]);
      for (let x = -bedL / 2 + 0.5; x <= bedL / 2 - 0.4; x += 2) legs.push([x, (0.15 + B) / 2, s * z]);
    });
    // Low mesh fence along the aisle.
    box(house, [bedL, 0.5, 0.02], M.fence, [0, B + 0.33, s * D.bedInner]);
    // Knee wall, wire mesh side, top plate.
    box(house, [L, 0.5, 0.15], M.chb, [0, 0.4, s * hw]);
    box(house, [L, H.eave - 0.6, 0.01], M.wireMesh, [0, 0.65 + (H.eave - 0.6) / 2, s * (hw + 0.02)]);
    box(house, [L, 0.15, 0.15], M.steel, [0, H.eave, s * hw]);
    // Gable-end knee walls, leaving the aisle open as the door.
    [-hl, hl].forEach((x) => box(house, [0.15, 0.5, hw - D.bedInner], M.chb, [x, 0.4, s * (D.bedInner + (hw - D.bedInner) / 2)]));
  });
  instances(house, new THREE.CylinderGeometry(0.04, 0.04, B - 0.15, 6), M.steel, legs);

  // Posts and trusses every bay.
  const posts = [];
  const postH = H.eave - 0.1;
  for (let x = -hl; x <= hl + 0.01; x += H.bay) {
    posts.push([x, 0.1 + postH / 2, -hw], [x, 0.1 + postH / 2, hw]);
    box(house, [0.1, 0.12, H.width + 0.2], M.steel, [x, H.eave, 0]);
    SIDES.forEach((s) => {
      beam(house, V(x, D.eaveLow, s * D.run), V(x, H.ridge, 0), 0.1, 0.14, M.steel);
      const zs = hw * 0.58;
      beam(house, V(x, H.eave, 0), V(x, D.roofY(zs) - 0.08, s * zs), 0.07, 0.07, M.steel);
    });
    beam(house, V(x, H.eave, 0), V(x, H.ridge, 0), 0.08, 0.08, M.steel);
  }
  instances(house, new THREE.BoxGeometry(0.15, postH, 0.15), M.steel, posts);

  // Roof sheets with a raised ridge vent, and solar panels on the +Z slope.
  const roof = new THREE.Group();
  house.add(roof);
  const gap = 0.4;
  SIDES.forEach((s) => {
    beam(roof, V(0, D.roofY(gap) + 0.1, s * gap), V(0, D.roofY(D.run) + 0.1, s * D.run), L + 1.6, 0.05, M.gi);
    beam(roof, V(0, H.ridge + 0.45, 0), V(0, H.ridge + 0.02, s * 1.05), L + 1.6, 0.05, M.gi);
  });
  const z1 = 1.6, z2 = D.hw - 0.4;
  for (let x = -hl + 2.15; x <= hl - 2.1; x += 2.1) {
    beam(roof, V(x, D.roofY(z1) + 0.22, z1), V(x, D.roofY(z2) + 0.22, z2), 2, 0.05, M.solar);
    beam(roof, V(x, D.roofY(z1) + 0.17, z1), V(x, D.roofY(z2) + 0.17, z2), 2.04, 0.03, M.solarFrame);
  }

  // Tarp curtains that roll down from the eave.
  const top = H.eave - 0.1, maxDrop = H.eave - 0.55;
  const curtains = SIDES.map((s) => {
    const c = box(house, [L, 1, 0.03], M.tarp, [0, 2, s * (hw + 0.18)]);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, L, 12), M.tarp);
    r.rotation.z = Math.PI / 2;
    r.position.set(0, top, s * (hw + 0.2));
    r.castShadow = true;
    house.add(r);
    return { c, r };
  });
  const setCurtains = (f) => curtains.forEach(({ c, r }) => {
    const h = Math.max(0.04, maxDrop * f);
    c.scale.y = h;
    c.position.y = top - h / 2;
    r.position.y = top - h;
  });
  setCurtains(0);

  return { roof, setCurtains };
}
