// Readable scoring weights for the six free-will life choice points.

export const CHOICE_WEIGHTS = {
  education: {
    study: {
      base: 2.0,
      ambitiousWeight: 0.95,
      curiousWeight: 0.75,
      lazyPenalty: -0.65,
      schoolAvailabilityBonus: 5.5,
      wealthBonus: {
        poor: -1.5,
        modest: 0.5,
        comfortable: 2.2,
        rich: 3.4,
      },
      randomJitter: 1.6,
    },
    workEarly: {
      base: 2.5,
      lazyWeight: 0.55,
      cautiousWeight: 0.45,
      lowMoneyNeedBonus: 2.6,
      poorFamilyBonus: 2.4,
      randomJitter: 1.6,
    },
  },
  career: {
    farm: { base: 2.8, cautious: 0.4, lazy: 0.25, jobBonus: 1.8, jitter: 1.4 },
    trade: { base: 2.0, ambitious: 0.5, curious: 0.5, jobBonus: 2.5, jitter: 1.4 },
    craft: { base: 2.4, ambitious: 0.45, kind: 0.3, jobBonus: 2.0, jitter: 1.4 },
    study: { base: 1.0, curious: 0.85, ambitious: 0.7, studiedBonus: 4.5, schoolBonus: 2.5, jitter: 1.4 },
    serve: { base: 1.8, kind: 0.75, cautious: 0.45, safetyNeedBonus: 1.2, jitter: 1.4 },
  },
  partner: {
    seek: {
      base: 3.2,
      kindWeight: 0.65,
      belongingNeedWeight: 0.04,
      happinessWeight: 0.02,
      jitter: 1.5,
    },
    single: {
      base: 1.6,
      cautiousWeight: 0.45,
      ambitiousWeight: 0.3,
      jitter: 1.5,
    },
  },
  stayOrLeave: {
    stay: {
      base: 4.5,
      cautiousWeight: 0.6,
      kindWeight: 0.35,
      belongingWeight: 0.045,
      happinessWeight: 0.03,
      bondCountBonus: 0.9,
      jitter: 1.4,
    },
    leave: {
      base: 1.2,
      curiousWeight: 0.55,
      ambitiousWeight: 0.45,
      lowJobAvailBonus: 2.8,
      lowHappinessBonus: 2.2,
      jitter: 1.4,
    },
  },
  children: {
    now: {
      base: 3.0,
      hasPartnerBonus: 4.0,
      happinessWeight: 0.035,
      moneyWeight: 0.025,
      kindWeight: 0.5,
      jitter: 1.4,
    },
    later: {
      base: 2.4,
      cautiousWeight: 0.5,
      ambitiousWeight: 0.35,
      lowMoneyPenaltyBonus: 2.2,
      jitter: 1.4,
    },
    not: {
      base: 1.1,
      lazyWeight: 0.45,
      noPartnerBonus: 3.2,
      jitter: 1.4,
    },
  },
  care: {
    careForParent: {
      base: 2.6,
      kindWeight: 0.9,
      cautiousWeight: 0.35,
      familyBondBonus: 2.0,
      jitter: 1.3,
    },
    ownGoals: {
      base: 2.1,
      ambitiousWeight: 0.75,
      lazyWeight: 0.4,
      lowMoneyBonus: 1.5,
      jitter: 1.3,
    },
  },
} as const;
