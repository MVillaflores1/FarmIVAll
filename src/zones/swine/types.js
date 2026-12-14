import { FM, building } from '../../shared/build.js';

export const swineTypes = {
  piggery: {
    label: 'Piggery', group: 'Swine', marker: true, height: 4.5,
    dims: { w: 44, d: 6 }, footprint: (d) => [d.w, d.d],
    info: 'Pig building. Pen layout, headcount and waste handling (lagoon or biogas) can be added later.',
    build: (g, d) => building(g, { x: 0, z: 0, w: d.w, d: d.d, h: 2.6, wall: FM.wallGray }),
  },
};
