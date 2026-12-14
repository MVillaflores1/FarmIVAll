// Project-planning vocabulary: what state each item is in and which phase it belongs to.

export const STATUSES = [
  { key: 'existing', label: 'Existing', color: 0x7b8794 },
  { key: 'building', label: 'Under construction', color: 0xf2a400 },
  { key: 'planned', label: 'Planned', color: 0x1f6fd1 },
  { key: 'idea', label: 'Idea', color: 0xa259d9 },
];
export const STATUS = Object.fromEntries(STATUSES.map((s) => [s.key, s]));

export const PHASES = [
  { key: 1, label: 'Phase 1', color: 0x18a058 },
  { key: 2, label: 'Phase 2', color: 0x1f6fd1 },
  { key: 3, label: 'Phase 3', color: 0xe07b24 },
  { key: 4, label: 'Phase 4', color: 0xd1355b },
];
export const PHASE = Object.fromEntries(PHASES.map((p) => [p.key, p]));

export const statusOf = (i) => i.status || (i.type === 'tree' ? 'existing' : 'planned');
export const phaseOf = (i) => (statusOf(i) === 'existing' ? 0 : i.phase || 1);

// Philippine peso, whole numbers.
export const peso = (n) => `₱${Math.round(n).toLocaleString('en-PH')}`;
