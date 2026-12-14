import * as THREE from 'three';
import { HOUSE as H, D, LAYOUT as Y, POULTRY_ZONE as Z, HOUSE_Z, HOUSE_POS, FLOCK } from '../../config/poultry.js';
import { V, box } from '../../shared/helpers.js';
import { M } from '../../shared/materials.js';
import { FM, pad, road, building, fence } from '../../shared/build.js';
import { buildStructure } from './structure.js';
import { buildEquipment } from './equipment.js';
import { buildFlock } from './flock.js';
import { buildAirflow } from './airflow.js';
import { houseParts } from './parts.js';

// The poultry zone: broiler houses plus the services around them, all inside a biosecurity fence.
export function buildPoultryZone(scene, [cx, cz]) {
  const zone = new THREE.Group();
  zone.position.set(cx, 0, cz);
  scene.add(zone);
  zone.updateMatrixWorld(true);

  const houses = HOUSE_POS.map(([hx, hz, deg], i) => {
    const g = new THREE.Group();
    g.position.set(hx, 0, hz);
    g.rotation.y = THREE.MathUtils.degToRad(deg);
    zone.add(g);
    g.updateMatrixWorld(true);
    const structure = buildStructure(g);
    const equipment = buildEquipment(g);
    const flock = buildFlock(g);
    const airflow = buildAirflow(g);
    box(g, [1.4, 0.05, 1.2], M.footbath, [D.hl + 1.2, 0.17, 0]);   // footbath at the door
    // Invisible box for picking the house in the layout editor, and a footprint outline.
    const hit = new THREE.Mesh(new THREE.BoxGeometry(D.length + 2, H.ridge, D.run * 2), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = H.ridge / 2;
    hit.userData.house = i;
    g.add(hit);
    const fx = D.length / 2 + 1, fz = D.run;
    const outline = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints([V(-fx, 0.35, -fz), V(fx, 0.35, -fz), V(fx, 0.35, fz), V(-fx, 0.35, fz)]),
      new THREE.LineBasicMaterial({ color: 0x1f6fd1 }),
    );
    outline.visible = false;
    g.add(outline);
    return { group: g, structure, equipment, flock, airflow, hit, outline, home: [hx, hz, deg], name: `House ${i + 1}` };
  });

  // Biosecurity fence with the gate gap on the east side.
  const f = Z.fence, g = Y.gate;
  fence(zone, [[f, 4], [f, f], [-f, f], [-f, -f], [f, -f], [f, -4]], { closed: false, spacing: 4, height: 1.8 });
  [-4, 4].forEach((dz) => box(zone, [0.4, 2.2, 0.4], FM.wallGray, [g[0], 1.1, g[1] + dz]));

  // Roads: entry from the gate, a spine past the house doors, and spurs to each door.
  const zMin = Math.min(...HOUSE_Z) - 8, zMax = Math.max(...HOUSE_Z) + 8;
  road(zone, [g[0] + 2, 0], [Y.spineX, 0], 5, FM.gravel);
  road(zone, [Y.spineX, zMin], [Y.spineX, zMax], 5, FM.gravel);
  HOUSE_Z.forEach((hz) => road(zone, [D.hl + 0.5, hz], [Y.spineX, hz], 3, FM.gravel));
  pad(zone, g[0] - 4, 0, 5, 4.4, FM.dip, 0.08);                  // vehicle disinfection dip

  building(zone, { x: Y.guardhouse[0], z: Y.guardhouse[1], w: 8, d: 6, h: 3, roof: FM.roofRust });
  pad(zone, Y.parking[0], Y.parking[1], 9, 9, FM.gravel);
  building(zone, { x: Y.feedStore[0], z: Y.feedStore[1], w: 10, d: 7, h: 4, wall: FM.wallGray });
  building(zone, { x: Y.well[0], z: Y.well[1], w: 3.5, d: 3, h: 2.5, wall: FM.wallGray });
  building(zone, { x: Y.compost[0], z: Y.compost[1], w: 10, d: 6, h: 3, open: true });
  pad(zone, Y.compost[0], Y.compost[1], 9, 5, FM.compost, 0.1);

  // Main elevated water tank and the supply line along the spine.
  const [tx, tz] = Y.tank, th = 6;
  [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]].forEach(([a, b]) => box(zone, [0.2, th, 0.2], FM.steel, [tx + a, th / 2, tz + b]));
  box(zone, [3.6, 0.2, 3.6], FM.steel, [tx, th, tz]);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 2.6, 32), FM.water);
  tank.position.set(tx, th + 1.4, tz);
  tank.castShadow = true;
  zone.add(tank);
  const pipeX = Y.spineX + 3.2;
  road(zone, [tx, tz], [pipeX, tz], 0.12, FM.pipe, 0.12);
  road(zone, [pipeX, zMin + 4], [pipeX, tz], 0.12, FM.pipe, 0.12);
  HOUSE_Z.forEach((hz) => road(zone, [D.hl + 0.3, hz + D.bedCenter], [pipeX, hz + D.bedCenter], 0.12, FM.pipe, 0.12));

  // Power: ground-mounted solar rows facing south, battery + inverter room, generator shed.
  const [sx1, sx2] = Y.solar.x, sl = sx2 - sx1;
  Y.solar.rows.forEach((rz) => {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(sl, 0.05, 2.2), FM.solar);
    panel.position.set((sx1 + sx2) / 2, 1.35, rz);
    panel.rotation.x = 0.26;   // about 15° tilt toward the south (+Z)
    panel.castShadow = true;
    zone.add(panel);
    for (let x = sx1 + 1; x <= sx2 - 0.9; x += 4) {
      box(zone, [0.08, 1.7, 0.08], FM.steel, [x, 0.85, rz - 0.7]);
      box(zone, [0.08, 1.0, 0.08], FM.steel, [x, 0.5, rz + 0.7]);
    }
  });
  building(zone, { x: Y.battery[0], z: Y.battery[1], w: 6, d: 4, h: 3, roof: FM.roofWhite });
  building(zone, { x: Y.generator[0], z: Y.generator[1], w: 5, d: 4, h: 2.8, open: true });
  box(zone, [2.2, 1.3, 1.1], FM.genset, [Y.generator[0], 0.65, Y.generator[1]]);

  const W = (x, y, z) => V(cx + x, y, cz + z);
  const parts = [
    ['Zone gate + vehicle dip', W(g[0], 3.2, 0), 'The only way into the poultry zone. Vehicles roll through a disinfectant dip and people use a footbath before entering.'],
    ['Guardhouse + office', W(Y.guardhouse[0], 5, Y.guardhouse[1]), 'Caretaker quarters and office by the gate, so whoever comes in is checked and logged.'],
    ['Parking', W(Y.parking[0], 1.2, Y.parking[1]), 'Visitor and delivery parking outside the house area.'],
    ['Feed storage', W(Y.feedStore[0], 6, Y.feedStore[1]), 'Dry, raised feed storage near the gate so feed trucks never drive past the houses.'],
    ['Deep well + pump house', W(Y.well[0], 4, Y.well[1]), 'Well pump fills the main tank. Run it on solar during the day.'],
    ['Main water tank', W(tx, th + 3.6, tz), `Elevated tank giving gravity pressure to all ${Z.houses} houses through the supply line along the road.`],
    ['Compost shed', W(Y.compost[0], 4.5, Y.compost[1]), 'Roofed shed for manure from under the beds, composted between flocks.'],
    ['Solar array', W((sx1 + sx2) / 2, 3, Y.solar.rows[2]), 'Ground-mounted rows tilted toward the south. Size it to the fans, lights and pump, with the house roofs as extra space.'],
    ['Battery + inverter room', W(Y.battery[0], 4.6, Y.battery[1]), 'Stores solar power for night lighting and fans.'],
    ['Backup generator', W(Y.generator[0], 3.6, Y.generator[1]), 'Takes over for long cloudy spells or outages, kept away from the houses for noise and fumes.'],
    ['Broiler houses', W(0, H.ridge + 2, HOUSE_Z[0]), `${Z.houses} raised-floor houses of ${FLOCK.heads.toLocaleString()} heads each, ${(Z.houses * FLOCK.heads).toLocaleString()} birds per cycle, with ${Z.houseGap} m between houses for airflow.`],
  ];

  // House markers are stored in house-local coordinates and follow the house if it is moved.
  const mid = Math.floor(houses.length / 2);
  const hp = houseParts(V(0, 0, 0)).map((p) => [...p, houses[mid].group]);
  return { zone, houses, mid, parts, houseParts: hp, center: V(cx, 0, cz) };
}
