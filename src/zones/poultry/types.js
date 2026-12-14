import { HOUSE as H, D, FLOCK, PAES_SPACE } from '../../config/poultry.js';
import { box } from '../../shared/helpers.js';
import { M } from '../../shared/materials.js';
import { buildStructure } from './structure.js';
import { buildEquipment } from './equipment.js';
import { buildFlock } from './flock.js';
import { buildAirflow } from './airflow.js';

export const poultryTypes = {
  broilerHouse: {
    label: `Broiler house (${FLOCK.heads.toLocaleString()} heads)`, group: 'Poultry', marker: true, height: H.ridge + 2,
    footprint: () => [D.length + 2, D.run * 2],
    info: `Raised slatted-floor broiler house, ${D.length} m × ${H.width} m with ${Math.round(D.bedArea)} m² of beds: room for ${D.capacity.toLocaleString()} birds at the PAES minimum of ${PAES_SPACE.over4Weeks} m² per 100 birds. Use the House views to look inside.`,
    build(g) {
      const structure = buildStructure(g);
      const equipment = buildEquipment(g);
      const flock = buildFlock(g);
      const airflow = buildAirflow(g);
      box(g, [1.4, 0.05, 1.2], M.footbath, [D.hl + 1.2, 0.17, 0]);   // footbath at the door
      return { structure, equipment, flock, airflow };
    },
  },
};
