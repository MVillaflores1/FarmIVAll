import { FM, building, wallOf, roofOf } from '../../shared/build.js';

export const swineTypes = {
  piggery: {
    label: 'Piggery', group: 'Swine', marker: true, height: 4.5,
    dims: { w: 44, d: 6, h: 2.6 }, paint: true, footprint: (d) => [d.w, d.d],
    info: 'Pig building. Pen layout, headcount and waste handling (lagoon or biogas) can be added later.',
    build: (g, d, it) => building(g, { x: 0, z: 0, w: d.w, d: d.d, h: d.h, wall: wallOf(it, FM.wallGray), roof: roofOf(it) }),
  },
};
