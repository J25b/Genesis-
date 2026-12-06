// Per-kit audio manifest mapping tracks, cues, and ambient loops to /public/audio paths or synth fallbacks.

export interface KitAudioManifest {
  kitId: string;
  music: {
    morning: string | null;
    afternoon: string | null;
    evening: string | null;
    night: string | null;
    intro: string | null;
  };
  cues: {
    tap: string | null;
    build: string | null;
    blocked: string | null;
    birth: string | null;
    death: string | null;
    milestone: string | null;
  };
  ambient: {
    wind: string | null;
    river: string | null;
    market: string | null;
    nightInsects: string | null;
    lanternCrackle: string | null;
  };
}

// Replace null with '/audio/<filename>.mp3' after dropping files into /public/audio.
const MANIFESTS: Record<string, KitAudioManifest> = {
  'egypt-ancient': {
    kitId: 'egypt-ancient',
    music: {
      morning: null,
      afternoon: null,
      evening: null,
      night: null,
      intro: null,
    },
    cues: {
      tap: null,
      build: null,
      blocked: null,
      birth: null,
      death: null,
      milestone: null,
    },
    ambient: {
      wind: null,
      river: null,
      market: null,
      nightInsects: null,
      lanternCrackle: null,
    },
  },
  default: {
    kitId: 'default',
    music: {
      morning: null,
      afternoon: null,
      evening: null,
      night: null,
      intro: null,
    },
    cues: {
      tap: null,
      build: null,
      blocked: null,
      birth: null,
      death: null,
      milestone: null,
    },
    ambient: {
      wind: null,
      river: null,
      market: null,
      nightInsects: null,
      lanternCrackle: null,
    },
  },
};

export function getAudioManifest(kitId: string): KitAudioManifest {
  return MANIFESTS[kitId] ?? MANIFESTS.default;
}
