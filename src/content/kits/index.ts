// Content kit registry resolving country and era choices to concrete kit data objects.
import { EGYPT_ANCIENT_KIT } from './egyptAncient';
import { DEFAULT_KIT, KIT_3 } from './kit3';
import { KIT_2 } from './kit2';
import type { ContentKit } from './types';

export type { ContentKit, JobDefinition, BuildingLook, KitPalette } from './types';

export type EraId = 'ancient' | 'medieval' | 'colonial' | 'modern';

export interface EraOption {
  id: EraId;
  label: string;
  span: string;
}

export const ERA_OPTIONS: EraOption[] = [
  { id: 'ancient', label: 'Ancient times', span: 'before 500 AD' },
  { id: 'medieval', label: 'Medieval', span: '500 to 1500' },
  { id: 'colonial', label: 'Colonial', span: '1500 to 1900' },
  { id: 'modern', label: 'Modern', span: '1900 to now' },
];

export interface KitResolution {
  kitId: string;
  isPlaceholder: boolean;
}

export const ALL_KITS: Record<string, ContentKit> = {
  'egypt-ancient': EGYPT_ANCIENT_KIT,
  'kit-2': KIT_2,
  'kit-3': KIT_3,
  default: DEFAULT_KIT,
};

export function resolveKit(country: string, era: string): KitResolution {
  if (country.trim().toLowerCase() === 'egypt' && era === 'ancient') {
    return { kitId: 'egypt-ancient', isPlaceholder: false };
  }
  return { kitId: 'default', isPlaceholder: true };
}

export function getKitById(kitId: string): ContentKit {
  return ALL_KITS[kitId] ?? DEFAULT_KIT;
}

export function getEraLabel(eraId: string): string {
  const found = ERA_OPTIONS.find((e) => e.id === eraId);
  return found ? found.label : eraId;
}
