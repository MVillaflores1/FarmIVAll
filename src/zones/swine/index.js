import { ZONES } from '../../config/site.js';
import { V } from '../../shared/helpers.js';
import { FM, building, pad } from '../../shared/build.js';

// Existing buildings seen on the satellite image. Placeholders until the piggery details are added.
export function buildSwineZone(scene) {
  const { buildings } = ZONES.swine;
  const yard = buildings[0].at;
  pad(scene, yard[0] + 10, yard[1] - 6, 70, 30, FM.gravel, 0.03);
  buildings.forEach((b, i) => building(scene, {
    x: b.at[0], z: b.at[1], w: b.size[0], d: b.size[1], h: i === 0 ? 2.6 : 3,
    wall: i === 0 ? FM.wallGray : FM.wall, roof: i === 1 ? FM.roofWhite : i === 2 ? FM.roofRust : FM.roofGI,
  }));
  return buildings.map((b) => [b.name, V(b.at[0], 5, b.at[1]), b.note]);
}
