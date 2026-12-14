// All house dimensions in metres. Change these and the whole model rebuilds to match.
// Illustrative values for the model — confirm against PAES 402:2001 and your builder
// before using them for real plans.

// PAES 402:2001 Table 1 minimum floor space for broilers, m² per 100 birds.
export const PAES_SPACE = { upTo4Weeks: 6.25, over4Weeks: 12.5 };

export const FLOCK = {
  heads: 2000,       // design capacity
  days: 45,          // grow-out cycle
  broodingDays: 14,
  nearHarvestDay: 38,
};

export const HOUSE = {
  width: 12,         // wall to wall, along Z (PAES suggests 10–12 m)
  eave: 3,           // top of side wall
  ridge: 5.6,        // roof peak
  overhang: 1,       // roof past the wall
  bedHeight: 0.6,    // top of the slatted floor
  aisle: 1.2,        // center walkway
  bay: 4,            // spacing of posts and trusses
  endClearance: 1,   // walkway at the gable ends, not counted as bed area
  // length is derived below from FLOCK.heads so the beds meet the PAES minimum
};

// Equipment spacing (adjust to your supplier's ratings).
export const EQUIP = {
  feederSpacing: 2.5,   // m between tube feeders along a row
  feederRows: 2,        // rows per bed
  drinkerLines: 2,      // nipple lines per bed
  nippleSpacing: 0.6,   // m between nipples
};

// Derived values used across modules.
export const D = (() => {
  const H = HOUSE;
  const hw = H.width / 2;
  const inner = H.aisle / 2;
  const outer = hw - 0.4;
  const bedWidth = outer - inner;
  const areaNeeded = FLOCK.heads * PAES_SPACE.over4Weeks / 100;          // m²
  const bedLengthNeeded = areaNeeded / (2 * bedWidth);
  // Round the house up to whole bays.
  const length = Math.ceil((bedLengthNeeded + H.endClearance) / H.bay) * H.bay;
  const bedLength = length - H.endClearance;
  const bedArea = 2 * bedWidth * bedLength;
  const capacity = Math.floor(bedArea / (PAES_SPACE.over4Weeks / 100));
  const eaveLow = H.eave - 0.25;
  const run = hw + H.overhang;
  return {
    length,
    hl: length / 2,
    hw,
    bedInner: inner,
    bedOuter: outer,
    bedCenter: (inner + outer) / 2,
    bedWidth,
    bedLength,
    bedArea,
    areaNeeded,
    capacity,
    run,
    eaveLow,
    // Height of the roof surface at distance z from the center line.
    roofY: (z) => H.ridge - (H.ridge - eaveLow) * Math.abs(z) / run,
  };
})();

// ---------- poultry zone layout ----------
// The zone is placed on the farm by ZONES.poultry in config/site.js.
export const POULTRY_ZONE = {
  houses: 3,                 // identical houses, each sized for FLOCK.heads
  houseGap: 24,              // clear ground between houses (about 2× house width) for airflow
  fence: 50,                 // half-size of the square biosecurity fence around the zone
  // Optional: exact house placements from the layout editor, [x, z, rotationDegrees]
  // in metres from the zone center. Paste the editor's "Copy layout" output here.
  housePositions: null,
};

// Positions are [x, z] in metres from the zone center. +X is east, -Z is north.
export const LAYOUT = {
  gate: [50, 0],             // single entrance on the east side of the zone fence
  spineX: 24,                // north–south service road past the house doors
  guardhouse: [40, -14],     // caretaker's quarters + office by the gate
  parking: [40, 12],
  feedStore: [33, -26],
  well: [33, 20],            // deep well + pump house
  tank: [33, 29],            // main elevated water tank
  compost: [40, 40],         // manure / compost shed
  solar: { x: [-44, -24], rows: [14, 20, 26, 32, 38] },  // ground-mounted array rows
  battery: [-34, -4],        // battery + inverter room
  generator: [-34, -16],     // backup generator shed
};

export const HOUSE_Z = Array.from({ length: POULTRY_ZONE.houses },
  (_, i) => (i - (POULTRY_ZONE.houses - 1) / 2) * (HOUSE.width + POULTRY_ZONE.houseGap));

// Where each house sits: the saved layout if there is one, otherwise evenly spaced north to south.
export const HOUSE_POS = POULTRY_ZONE.housePositions || HOUSE_Z.map((z) => [0, z, 0]);
