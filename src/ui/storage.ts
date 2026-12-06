// Browser localStorage persistence for autosaving world state, camera position, and settings.
import type { QualityLevel } from '../render';
import type { SimState } from '../sim';

const SAVE_KEY = 'genesis_world_save_v1';
const PREFS_KEY = 'genesis_prefs_v1';

export interface SavedPrefs {
  masterVolume: number;
  musicVolume: number;
  effectsVolume: number;
  soundOn: boolean;
  quality: QualityLevel;
  showFps: boolean;
  tutorialSeen: boolean;
  toolHintSeen: boolean;
}

export interface SavedWorld {
  version: number;
  savedAt: number;
  country: string;
  era: string;
  startingPeople: number;
  seed: number;
  simState: SimState;
  camera: { x: number; z: number; zoom: 0 | 1 | 2 };
}

export function defaultQualityForDevice(): QualityLevel {
  if (typeof navigator !== 'undefined' && navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) {
    return 'low';
  }
  return 'medium';
}

export function loadPrefs(): SavedPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedPrefs>;
      return {
        masterVolume: parsed.masterVolume ?? 0.75,
        musicVolume: parsed.musicVolume ?? 0.65,
        effectsVolume: parsed.effectsVolume ?? 0.8,
        soundOn: parsed.soundOn ?? true,
        quality: parsed.quality ?? defaultQualityForDevice(),
        showFps: parsed.showFps ?? false,
        tutorialSeen: parsed.tutorialSeen ?? false,
        toolHintSeen: parsed.toolHintSeen ?? false,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    masterVolume: 0.75,
    musicVolume: 0.65,
    effectsVolume: 0.8,
    soundOn: true,
    quality: defaultQualityForDevice(),
    showFps: false,
    tutorialSeen: false,
    toolHintSeen: false,
  };
}

export function savePrefs(prefs: SavedPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota errors
  }
}

export function hasSavedWorld(): boolean {
  try {
    return Boolean(localStorage.getItem(SAVE_KEY));
  } catch {
    return false;
  }
}

export function saveWorld(world: Omit<SavedWorld, 'version' | 'savedAt'>): void {
  try {
    const payload: SavedWorld = {
      version: 1,
      savedAt: Date.now(),
      ...world,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedWorld(): SavedWorld | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedWorld;
    if (!parsed || !parsed.simState || !Array.isArray(parsed.simState.tiles)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function deleteSavedWorld(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore errors
  }
}
