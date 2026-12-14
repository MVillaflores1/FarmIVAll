import { HOUSE as H, D, PAES_SPACE } from '../../config/poultry.js';
import { V } from '../../shared/helpers.js';

// Numbered hotspots for one broiler house, placed relative to that house's world position.
export function houseParts(o) {
  const B = H.bedHeight;
  const P = (x, y, z) => V(o.x + x, o.y + y, o.z + z);
  return [
    ['Raised slat floor', P(D.hl * 0.3, B + 0.12, D.bedCenter),
      `Plastic slats or mesh on a steel frame about ${B} m off the floor. Two beds give ${Math.round(D.bedArea)} m² of floor, enough for ${D.capacity.toLocaleString()} birds at the PAES minimum of ${PAES_SPACE.over4Weeks} m² per 100 birds over 4 weeks old. Droppings fall through, so birds stay dry and there is no litter to buy.`],
    ['Center aisle', P(-D.hl * 0.4, 0.25, 0),
      `A ${H.aisle} m concrete walkway for feeding, checking birds and catching at harvest. Low mesh fences on each side keep birds on their beds.`],
    ['Tube feeders', P(1.25, B + 0.7, D.bedInner + D.bedWidth * 0.28),
      'Hopper-and-pan feeders hang from a winch line, so the whole row can be raised as the birds grow, keeping the pan rim at back height.'],
    ['Nipple drinkers', P(D.hl * 0.45, B + 0.38, D.bedCenter),
      'Closed water lines with a nipple and drip cup at each point. Less spilled water means drier beds and less ammonia under the slats.'],
    ['Tarp curtains', P(-D.hl * 0.5, H.eave - 0.25, D.hw + 0.2),
      'Blue tarps roll down from the eave. Lowered at night and during brooding to hold heat, raised in the day to let the cross breeze through.'],
    ['Ridge vent', P(2, H.ridge + 0.55, 0),
      'A raised cap at the peak leaves a gap so hot air rising off the flock escapes. Keeps air moving even when there is no wind.'],
    ['Roof solar panels', P(-D.hl * 0.3, D.roofY(3.6) + 0.35, 3.6),
      'Panels on one roof slope add to the ground array for the fans, lights and pump.'],
    ['Manure under beds', P(-D.hl * 0.7, 0.3, -D.bedCenter),
      'Droppings collect on the concrete under the slats and are cleared between flocks to the compost shed.'],
    ['Brooding lights', P(-2, H.eave - 0.45, -D.bedCenter),
      'Bulbs give light and, in the first two weeks, extra warmth for chicks. Curtains are kept down during brooding.'],
    ['Circulation fans', P(-D.hl + 0.5 * D.length / Math.max(1, Math.round(D.length / 14)), H.eave - 0.1, 0),
      'Fans over the aisle push air down the house on still, hot days. Optional in open-sided houses but useful near harvest.'],
    ['Wide eaves', P(-D.hl * 0.75, D.eaveLow + 0.1, -D.run),
      'The roof overhangs past the walls to shade the sides and keep monsoon rain off the beds. GI sheets are the usual roofing.'],
    ['Footbath', P(D.hl + 1.2, 0.6, 0),
      'Disinfectant footbath at the door. Everyone steps through it on the way in.'],
  ];
}
