import { HOUSE as H, D, FLOCK, PAES_SPACE } from '../../config/poultry.js';
import * as THREE from 'three';
import { box } from '../../shared/helpers.js';
import { fmat } from '../../shared/build.js';
import { M } from '../../shared/materials.js';
import { buildStructure } from './structure.js';
import { buildEquipment } from './equipment.js';
import { buildFlock } from './flock.js';
import { buildAirflow } from './airflow.js';

export const poultryTypes = {
  broilerHouse: {
    label: `Broiler house (${FLOCK.heads.toLocaleString()} heads)`, group: 'Poultry', marker: true, height: H.ridge + 2,
    footprint: () => [D.length + 2, D.run * 2],
    designs: { open: 'Open-sided, curtain sides', tunnel: 'Tunnel-ventilated (closed, fans + cooling pads)' },
    info: `Raised slatted-floor broiler house, ${D.length} m × ${H.width} m with ${Math.round(D.bedArea)} m² of beds: room for ${D.capacity.toLocaleString()} birds at the PAES minimum of ${PAES_SPACE.over4Weeks} m² per 100 birds. Use the House views to look inside.`,
    build(g, d, it) {
      const structure = buildStructure(g);
      const equipment = buildEquipment(g);
      const flock = buildFlock(g);
      const airflow = buildAirflow(g);
      box(g, [1.4, 0.05, 1.2], M.footbath, [D.hl + 1.2, 0.17, 0]);   // footbath at the door
      const tunnel = it?.design === 'tunnel';
      if (tunnel) {
        // Closed sides, exhaust fans at the west gable, cooling pads at the east end.
        const panel = fmat(0xdfe3e6, { side: THREE.DoubleSide });
        [-1, 1].forEach((s) => box(g, [D.length, H.eave - 0.6, 0.06], panel, [0, 0.65 + (H.eave - 0.6) / 2, s * (D.hw + 0.12)]));
        box(g, [0.06, H.eave - 0.3, H.width], panel, [-D.hl - 0.05, 0.15 + (H.eave - 0.3) / 2, 0]);
        const fanMat = fmat(0x2b2f33), padMat = fmat(0x9db7a0, { roughness: 1 });
        [-3.6, -1.2, 1.2, 3.6].forEach((z) => {
          box(g, [0.5, 1.4, 1.4], fanMat, [-D.hl - 0.3, 1.4, z]);
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 6, 20), fmat(0xb0b6bb, { metalness: 0.5 }));
          ring.rotation.y = Math.PI / 2; ring.position.set(-D.hl - 0.56, 1.4, z); g.add(ring);
        });
        [-1, 1].forEach((s) => box(g, [6, 1.8, 0.12], padMat, [D.hl - 3.5, 1.6, s * (D.hw + 0.18)]));
      }
      return { structure, equipment, flock, airflow, tunnel };
    },
  },
};
