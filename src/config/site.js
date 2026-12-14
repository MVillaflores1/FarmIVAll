// Farm site, traced from a satellite screenshot of the 22-acre boundary.
// Pixel coordinates are in that 1143 × 706 screenshot; the scale comes from the
// boundary's pixel area matching 22 acres (about 0.66 m per pixel).
// World axes: +X east, -Z north, metres from the screenshot's center.

export const SITE = {
  name: 'FarmIVAll',
  acres: 22,
  metersPerPx: 0.6603884,
  mapPx: [1143, 706],
  originPx: [580.5, 353],
  // Boundary corners, clockwise from the northwest corner.
  boundaryPx: [
    [33, 12], [553, 346], [680, 510], [790, 609], [986, 664],
    [1139, 652], [1141, 681], [422, 694], [419, 380], [53, 385],
  ],
  // Assumed main gate at the southeast tip, off the public road.
  gatePx: [1136, 667],
  // Assumed internal farm road from the gate, along the northeast side, to the poultry zone gate.
  roadPx: [
    [1130, 668], [960, 668], [760, 598], [662, 505], [548, 358],
    [470, 346], [330, 318], [236, 276],
  ],
};

const [ox, oy] = SITE.originPx;
const s = SITE.metersPerPx;
export const px = ([x, y]) => [(x - ox) * s, (y - oy) * s];

export const ZONES = {
  // Center of the poultry zone (3 broiler houses + services), in the open west lobe.
  poultry: { center: px([160, 276]) },

  // Buildings already on the farm, seen on the satellite image. Which one is the
  // piggery is a guess; details (pens, headcount, waste) to be added later.
  swine: {
    buildings: [
      { name: 'Existing piggery', at: px([361.5, 370.5]), size: [44, 6], note: 'Long building by the placemark, assumed to be the piggery. Pen layout, headcount and waste handling can be added later.' },
      { name: 'Existing building', at: px([403.5, 354]), size: [28, 5], note: 'White-roofed building east of the piggery. Tell me what it is and it can be modeled properly.' },
      { name: 'Existing shed', at: px([343, 333]), size: [8, 6], note: 'Small structure north of the piggery.' },
      { name: 'Existing shed', at: px([488, 357]), size: [6, 5], note: 'Small structure east of the main buildings.' },
    ],
  },

  // Cattle corral is planned but not designed yet. Placeholder in the open
  // southeast strip near the public road, far from the poultry zone.
  cattle: {
    corralPx: [[880, 645], [960, 645], [960, 680], [880, 680]],
  },
};
