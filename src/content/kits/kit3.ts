// Placeholder Kit 3 and Default fallback kit used when a chosen country/era has no dedicated kit.
import type { ContentKit } from './types';
import { KIT_2 } from './kit2';

export const KIT_3: ContentKit = {
  ...KIT_2,
  id: 'kit-3',
  name: 'Kit 3 (Placeholder)',
  country: 'Placeholder 3',
  era: 'modern',
  roadType: 'paved',
  vegetation: 'broadleaf',
  palette: {
    ...KIT_2.palette,
    ground: '#5b6e52',
    groundAlt: '#506147',
    road: '#494c57',
  },
};

export const DEFAULT_KIT: ContentKit = {
  ...KIT_2,
  id: 'default',
  name: 'Default Town Kit',
  country: 'Default',
  era: 'default',
  isPlaceholder: true,
  vegetation: 'broadleaf',
  roadType: 'stone',
};
