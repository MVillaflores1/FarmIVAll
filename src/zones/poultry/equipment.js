import * as THREE from 'three';
import { HOUSE as H, D, EQUIP } from '../../config/poultry.js';
import { box, instances, mat, SIDES } from '../../shared/helpers.js';
import { M } from '../../shared/materials.js';

// Tube feeders, nipple drinker lines, lights and aisle fans.
export function buildEquipment(house) {
  const B = H.bedHeight, bedL = D.bedLength;
  const winchY = H.eave - 0.5;

  // Feeder rows sit at 1/4 and 3/4 across each bed; drinker lines at 1/2 and near the outer edge.
  const feederZ = EQUIP.feederRows === 1 ? [D.bedCenter]
    : [D.bedInner + D.bedWidth * 0.28, D.bedInner + D.bedWidth * 0.72];
  const drinkerZ = EQUIP.drinkerLines === 1 ? [D.bedCenter] : [D.bedCenter, D.bedOuter - 0.4];

  const hop = [], pan = [], wire = [];
  const hopTop = B + 0.645;
  const wireH = winchY - hopTop;
  SIDES.forEach((s) => feederZ.forEach((z) => {
    box(house, [bedL, 0.03, 0.03], M.steel, [0, winchY, s * z]);
    for (let x = -bedL / 2 + EQUIP.feederSpacing / 2; x <= bedL / 2; x += EQUIP.feederSpacing) {
      hop.push([x, B + 0.42, s * z]);
      pan.push([x, B + 0.14, s * z]);
      wire.push([x, hopTop + wireH / 2, s * z]);
    }
  }));
  instances(house, new THREE.CylinderGeometry(0.17, 0.11, 0.45, 14), M.red, hop);
  instances(house, new THREE.CylinderGeometry(0.32, 0.22, 0.08, 18), M.red, pan);
  instances(house, new THREE.BoxGeometry(0.012, wireH, 0.012), M.steel, wire);

  const cups = [];
  SIDES.forEach((s) => drinkerZ.forEach((z) => {
    box(house, [bedL, 0.04, 0.04], M.yellow, [0, B + 0.38, s * z]);
    for (let x = -bedL / 2 + 0.3; x <= bedL / 2 - 0.2; x += EQUIP.nippleSpacing) cups.push([x, B + 0.3, s * z]);
  }));
  instances(house, new THREE.CylinderGeometry(0.055, 0.03, 0.05, 8), M.yellow, cups);

  // Bulbs over each bed, a few warm point lights for the glow.
  const bulbs = [];
  for (let x = -D.hl + 2; x <= D.hl - 1.9; x += 4) SIDES.forEach((s) => bulbs.push([x, H.eave - 0.45, s * D.bedCenter]));
  instances(house, new THREE.SphereGeometry(0.09, 12, 10), M.bulb, bulbs).castShadow = false;
  // Fans and lamps evenly spaced, about one per 14 m of house.
  const n = Math.max(1, Math.round(D.length / 14));
  const lampXs = Array.from({ length: n }, (_, i) => -D.hl + (i + 0.5) * D.length / n);
  const lamps = lampXs.map((x) => {
    const p = new THREE.PointLight(0xffc477, 4, 14, 2);
    p.position.set(x, H.eave - 0.7, 0);
    house.add(p);
    return p;
  });

  // Circulation fans hung over the aisle, blowing along the house.
  const fans = lampXs.map((x) => {
    const g = new THREE.Group();
    g.position.set(x, H.eave - 0.65, 0);
    house.add(g);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.045, 8, 28), M.steel);
    ring.rotation.y = Math.PI / 2;
    g.add(ring);
    const blades = new THREE.Group();
    g.add(blades);
    [0, 1, 2].forEach((i) => {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.42, 0.14), M.fanBlade);
      blade.position.y = 0.21;
      const hub = new THREE.Group();
      hub.rotation.x = i * (Math.PI * 2 / 3);
      hub.add(blade);
      blades.add(hub);
    });
    return blades;
  });

  return {
    fans,
    setLights(on) {
      M.bulb.emissiveIntensity = on ? 1.6 : 0;
      lamps.forEach((l) => (l.visible = on));
    },
    counts: { feeders: hop.length, nipples: cups.length, bulbs: bulbs.length, fans: lampXs.length },
  };
}
