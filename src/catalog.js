import { siteTypes } from './site/types.js';
import { poultryTypes } from './zones/poultry/types.js';
import { swineTypes } from './zones/swine/types.js';
import { cattleTypes } from './zones/cattle/types.js';

// Everything that can be placed on the farm. Each zone owns its own types.
export const TYPES = { ...poultryTypes, ...swineTypes, ...cattleTypes, ...siteTypes };

export const GROUPS = ['Poultry', 'Swine', 'Cattle', 'Buildings', 'Utilities', 'Access', 'Survey', 'Nature'];
