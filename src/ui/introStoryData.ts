// Editable script, line timings, and copy for the six-scene Genesis intro story.

export interface IntroTextBeat {
  lines: string[];
  delayMs: number;
}

export interface IntroSceneSpec {
  id: number;
  durationMs: number;
  beats: IntroTextBeat[];
}

export const INTRO_SCENES: IntroSceneSpec[] = [
  {
    id: 1,
    durationMs: 8500,
    beats: [
      {
        lines: ['Before there were towns,', 'there was only the land.'],
        delayMs: 900,
      },
    ],
  },
  {
    id: 2,
    durationMs: 9000,
    beats: [
      {
        lines: [
          'Then came water.',
          'Then fire.',
          'Then the first spark of life.',
        ],
        delayMs: 800,
      },
    ],
  },
  {
    id: 3,
    durationMs: 9000,
    beats: [
      {
        lines: ['Small at first.', 'Hungry. Curious.', 'Never alone.'],
        delayMs: 800,
      },
    ],
  },
  {
    id: 4,
    durationMs: 9500,
    beats: [
      {
        lines: ['They built. They loved.', 'They lost. They began again.'],
        delayMs: 900,
      },
    ],
  },
  {
    id: 5,
    durationMs: 10500,
    beats: [
      {
        lines: ['Every life is a choice.', 'Every choice leaves a mark.'],
        delayMs: 700,
      },
      {
        lines: [
          'You are not their ruler.',
          'You are the ground beneath their feet.',
        ],
        delayMs: 5200,
      },
    ],
  },
];

export const INTRO_TITLE_CARD = {
  title: 'GENESIS',
  subtitle: 'A life, then another, then another.',
  beginLabel: 'Begin',
  skipLabel: 'Skip',
};
