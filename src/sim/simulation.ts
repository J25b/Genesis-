// Pure TypeScript life simulation engine driving families, free-will choices, bonds, births, deaths, and movement.
import type { ContentKit, JobDefinition } from '../content/kits';
import { CHOICE_WEIGHTS } from './choiceWeights';
import {
  computeTownConditionsAndBudget,
  createInitialGrid,
  getTile,
  GRID_SIZE,
  growZonesIfNeeded,
  hasAdjacentRoad,
  houseTypeForWealth,
} from './grid';
import { SeededRng } from './rng';
import type {
  AdvisorTip,
  BondType,
  LegacyRecord,
  LifeStage,
  NewsItem,
  Person,
  PersonActivity,
  SeasonName,
  Sex,
  SimState,
  TileCoord,
  Traits,
  WealthTier,
} from './types';

const SEASONS: SeasonName[] = ['Spring', 'Summer', 'Autumn', 'Winter'];
const DAY_CYCLES_PER_YEAR = 3;

export function getLifeStageForAge(age: number): LifeStage {
  if (age < 3) return 'infant';
  if (age < 7) return 'child';
  if (age < 18) return 'school_age';
  if (age < 30) return 'young_adult';
  if (age < 60) return 'adult';
  return 'elder';
}

function formatTemplate(
  template: string,
  vars: Record<string, string | number>
): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

function addLifeLog(person: Person, year: number, day: number, text: string): void {
  person.lifeLog.push({ year, day: Math.floor(day), text });
  if (person.lifeLog.length > 40) {
    person.lifeLog.shift();
  }
}

function pushNews(
  state: SimState,
  text: string,
  kind: NewsItem['kind']
): void {
  state.news.unshift({
    id: state.nextNewsId++,
    year: state.year,
    day: Math.floor(state.day),
    text,
    kind,
  });
  if (state.news.length > 60) {
    state.news.pop();
  }
}

function upsertBond(
  person: Person,
  otherId: number,
  type: BondType,
  deltaStrength: number
): void {
  const existing = person.bonds.find((b) => b.personId === otherId);
  if (existing) {
    existing.strength = Math.max(0, Math.min(100, existing.strength + deltaStrength));
    if (type === 'partner' || type === 'parent' || type === 'child') {
      existing.type = type;
    }
  } else {
    person.bonds.push({
      personId: otherId,
      type,
      strength: Math.max(10, Math.min(100, deltaStrength)),
    });
  }
  if (person.bonds.length > 14) {
    person.bonds.sort((a, b) => b.strength - a.strength);
    person.bonds.length = 14;
  }
}

function randomTraits(rng: SeededRng): Traits {
  return {
    ambitious: rng.int(1, 10),
    cautious: rng.int(1, 10),
    kind: rng.int(1, 10),
    lazy: rng.int(0, 9),
    curious: rng.int(1, 10),
  };
}

function pickWealthTier(rng: SeededRng): WealthTier {
  const r = rng.next();
  if (r < 0.22) return 'poor';
  if (r < 0.65) return 'modest';
  if (r < 0.9) return 'comfortable';
  return 'rich';
}

function pickInitialJob(age: number, rng: SeededRng, kit: ContentKit): JobDefinition | null {
  if (age < 15) return null;
  return rng.pick(kit.jobs);
}

function findBuildingTile(
  state: SimState,
  types: string[],
  fallback: TileCoord
): TileCoord {
  const matches = state.tiles.filter((t) => t.building && types.includes(t.building));
  if (matches.length === 0) return fallback;
  return { x: matches[0].x, z: matches[0].z };
}

function createPerson(
  state: SimState,
  rng: SeededRng,
  kit: ContentKit,
  opts: {
    sex?: Sex;
    age: number;
    familyId: number;
    familyName: string;
    wealthTier: WealthTier;
    homeTile: TileCoord;
    workTile: TileCoord;
    generation: number;
    parentIds?: number[];
  }
): Person {
  const sex: Sex = opts.sex ?? (rng.next() < 0.5 ? 'female' : 'male');
  const firstName =
    sex === 'female' ? rng.pick(kit.femaleFirstNames) : rng.pick(kit.maleFirstNames);
  const fullName = `${firstName} ${opts.familyName}`;
  const job = pickInitialJob(opts.age, rng, kit);
  const lifeStage = getLifeStageForAge(opts.age);

  const moneyStart =
    opts.wealthTier === 'rich'
      ? 80
      : opts.wealthTier === 'comfortable'
        ? 62
        : opts.wealthTier === 'modest'
          ? 45
          : 28;

  return {
    id: state.nextPersonId++,
    firstName,
    familyName: opts.familyName,
    fullName,
    sex,
    age: opts.age,
    birthYear: state.year - opts.age,
    generation: opts.generation,
    lifeStage,
    traits: randomTraits(rng),
    needs: {
      money: moneyStart,
      happiness: rng.int(55, 80),
      health: rng.int(70, 96),
      belonging: rng.int(55, 82),
    },
    familyId: opts.familyId,
    wealthTier: opts.wealthTier,
    birthplace: state.country || kit.country,
    jobId: job ? job.id : 'none',
    jobTitle: opts.age < 7 ? 'Child' : opts.age < 15 ? 'Youth' : job ? job.title : 'Apprentice',
    isStudying: opts.age >= 7 && opts.age < 15,
    partnerId: null,
    parentIds: opts.parentIds ?? [],
    childIds: [],
    alive: true,
    leftTown: false,
    deathYear: null,
    deathReason: null,
    homeTile: { ...opts.homeTile },
    workTile: { ...opts.workTile },
    activity: 'home',
    pos: { x: opts.homeTile.x + rng.range(-0.2, 0.2), z: opts.homeTile.z + rng.range(-0.2, 0.2) },
    targetPos: { x: opts.homeTile.x, z: opts.homeTile.z },
    heading: rng.range(0, Math.PI * 2),
    isMoving: false,
    clothingColorIndex: rng.int(0, kit.clothingColors.length - 1),
    skinToneIndex: rng.int(0, kit.skinTones.length - 1),
    hairColorIndex: rng.int(0, kit.hairColors.length - 1),
    bonds: [],
    lifeLog: [],
    consideringText: 'Settling into daily life',
    choices: {
      educationDone: opts.age > 14,
      careerDone: opts.age > 20,
      partnerDone: opts.age > 26,
      stayOrLeaveDone: opts.age > 28,
      childrenChoice: opts.age > 32 ? 'later' : 'pending',
      careDone: opts.age > 54,
    },
    nextChildCooldownYears: 2,
  };
}

export interface CreateSimConfig {
  seed: number;
  kit: ContentKit;
  country: string;
  era: string;
  startingPeople: number;
}

export function createInitialSimState(config: CreateSimConfig): SimState {
  const rng = new SeededRng(config.seed);
  const tiles = createInitialGrid(rng);
  const workDefault: TileCoord = { x: 10, z: 12 };

  const state: SimState = {
    seed: config.seed,
    rngState: rng.state,
    kitId: config.kit.id,
    country: config.country || config.kit.country,
    era: config.era || config.kit.era,
    gridSize: GRID_SIZE,
    tiles,
    people: [],
    archive: [],
    legacy: [],
    news: [],
    advisorTips: [],
    townConditions: {
      schoolAvailability: 0,
      clinicAvailability: 0,
      jobAvailability: 0.7,
      costOfLiving: 0.4,
      safety: 0.55,
    },
    fund: config.kit.startingFund,
    budget: { annualIncome: 0, annualUpkeep: 0, netPerYear: 0 },
    year: 1,
    day: 0,
    yearFraction: 0,
    dayTime: 0.32, // Soft morning light at start
    season: 'Spring',
    speed: 1,
    secondsPerYear: 60,
    generation: 1,
    weather: 'clear',
    nextPersonId: 1,
    nextFamilyId: 1,
    nextNewsId: 1,
    nextTipId: 1,
    allDead: false,
    milestones: {
      firstSchool: false,
      firstClinic: false,
      firstMarket: true,
      firstTemple: false,
    },
    pendingCues: [],
    pendingBirthBanner: null,
    pendingDeathCard: null,
    pendingMilestoneBanner: null,
    undoSnapshot: null,
  };

  // Group starting people into founding families with homes along the starter road
  const homeZoneSlots = state.tiles.filter(
    (t) => t.zone === 'homes' && !t.building && hasAdjacentRoad(state.tiles, t.x, t.z)
  );
  let remaining = Math.max(4, config.startingPeople);
  let slotIdx = 0;

  while (remaining > 0) {
    const familyId = state.nextFamilyId++;
    const familyName = rng.pick(config.kit.familyNames);
    const wealthTier = pickWealthTier(rng);
    const homeSlot = homeZoneSlots[slotIdx % homeZoneSlots.length] ?? { x: 8, z: 9 };
    slotIdx++;

    const tile = getTile(state.tiles, homeSlot.x, homeSlot.z);
    if (tile && !tile.building) {
      tile.building = houseTypeForWealth(wealthTier);
      tile.familyId = familyId;
      tile.wealthTier = wealthTier;
    }

    const familySize = remaining >= 4 ? rng.int(2, 4) : remaining;
    remaining -= familySize;

    // Parent 1
    const p1 = createPerson(state, rng, config.kit, {
      sex: 'female',
      age: rng.int(22, 38),
      familyId,
      familyName,
      wealthTier,
      homeTile: { x: homeSlot.x, z: homeSlot.z },
      workTile: workDefault,
      generation: 1,
    });
    addLifeLog(p1, 1, 1, `Settled in the town as a founding ${p1.jobTitle.toLowerCase()}.`);
    state.people.push(p1);

    let p2: Person | null = null;
    if (familySize >= 2) {
      p2 = createPerson(state, rng, config.kit, {
        sex: 'male',
        age: rng.int(23, 40),
        familyId,
        familyName,
        wealthTier,
        homeTile: { x: homeSlot.x, z: homeSlot.z },
        workTile: workDefault,
        generation: 1,
      });
      p1.partnerId = p2.id;
      p2.partnerId = p1.id;
      p1.choices.partnerDone = true;
      p2.choices.partnerDone = true;
      upsertBond(p1, p2.id, 'partner', 82);
      upsertBond(p2, p1.id, 'partner', 82);
      addLifeLog(p2, 1, 1, `Founded a home with ${p1.firstName}.`);
      state.people.push(p2);
    }

    for (let c = 2; c < familySize; c++) {
      const childAge = rng.int(1, 13);
      const child = createPerson(state, rng, config.kit, {
        age: childAge,
        familyId,
        familyName,
        wealthTier,
        homeTile: { x: homeSlot.x, z: homeSlot.z },
        workTile: workDefault,
        generation: 1,
        parentIds: p2 ? [p1.id, p2.id] : [p1.id],
      });
      p1.childIds.push(child.id);
      upsertBond(p1, child.id, 'child', 85);
      upsertBond(child, p1.id, 'parent', 85);
      if (p2) {
        p2.childIds.push(child.id);
        upsertBond(p2, child.id, 'child', 85);
        upsertBond(child, p2.id, 'parent', 85);
      }
      addLifeLog(
        child,
        1,
        1,
        formatTemplate(rng.pick(config.kit.templates.birth), {
          name: child.firstName,
          family: familyName,
          wealth: wealthTier,
        })
      );
      state.people.push(child);
    }
  }

  const updated = computeTownConditionsAndBudget(state, config.kit);
  state.townConditions = updated.conditions;
  state.budget = updated.budget;
  pushNews(state, `A new settlement of ${state.people.length} souls took root.`, 'milestone');

  state.rngState = rng.state;
  return state;
}

function updateConsideringText(person: Person, state: SimState): void {
  if (!person.alive) {
    person.consideringText = 'At rest in town memory';
    return;
  }
  if (person.age < 7) {
    person.consideringText = 'Growing up under family watch';
  } else if (person.age >= 10 && !person.choices.educationDone) {
    person.consideringText =
      state.townConditions.schoolAvailability > 0.2
        ? 'Considering: study at the school or start working?'
        : 'Considering: learn a trade early or wait for a school?';
  } else if (person.age >= 16 && !person.choices.careerDone) {
    person.consideringText = 'Considering: which livelihood to pursue?';
  } else if (person.age >= 20 && !person.choices.partnerDone && !person.partnerId) {
    person.consideringText = 'Considering: look for a partner or stay single?';
  } else if (person.age >= 23 && !person.choices.stayOrLeaveDone) {
    person.consideringText = 'Considering: remain in town or seek distant roads?';
  } else if (person.age >= 26 && person.choices.childrenChoice === 'pending') {
    person.consideringText = 'Considering: raise children now or wait?';
  } else if (person.age >= 48 && !person.choices.careDone) {
    person.consideringText = 'Considering: care for ageing kin or focus on own work?';
  } else if (person.lifeStage === 'elder') {
    person.consideringText = 'Sharing stories with the younger generation';
  } else {
    person.consideringText = `Working as a ${person.jobTitle.toLowerCase()}`;
  }
}

function evaluateChoicesForPerson(
  person: Person,
  state: SimState,
  rng: SeededRng,
  kit: ContentKit
): void {
  const cond = state.townConditions;
  const w = CHOICE_WEIGHTS;

  // 1. Education (~age 12)
  if (!person.choices.educationDone && person.age >= 12) {
    person.choices.educationDone = true;
    const studyScore =
      w.education.study.base +
      person.traits.ambitious * w.education.study.ambitiousWeight +
      person.traits.curious * w.education.study.curiousWeight +
      person.traits.lazy * w.education.study.lazyPenalty +
      cond.schoolAvailability * w.education.study.schoolAvailabilityBonus +
      w.education.study.wealthBonus[person.wealthTier] +
      rng.range(0, w.education.study.randomJitter);

    const workScore =
      w.education.workEarly.base +
      person.traits.lazy * w.education.workEarly.lazyWeight +
      person.traits.cautious * w.education.workEarly.cautiousWeight +
      (person.needs.money < 40 ? w.education.workEarly.lowMoneyNeedBonus : 0) +
      (person.wealthTier === 'poor' ? w.education.workEarly.poorFamilyBonus : 0) +
      rng.range(0, w.education.workEarly.randomJitter);

    if (studyScore >= workScore) {
      person.isStudying = true;
      person.jobTitle = 'Student';
      const reason =
        cond.schoolAvailability > 0.2
          ? 'she is ambitious and a school is nearby'.replace('she', person.sex === 'male' ? 'he' : 'she')
          : 'curiosity drove further learning';
      const line = formatTemplate(rng.pick(kit.templates.studyChoice), {
        name: person.firstName,
        reason,
      });
      addLifeLog(person, state.year, state.day, line);
      pushNews(state, line, 'choice');
    } else {
      person.isStudying = false;
      const starterJob = rng.pick(kit.jobs.filter((j) => j.category !== 'study'));
      person.jobId = starterJob.id;
      person.jobTitle = starterJob.title;
      const reason =
        person.wealthTier === 'poor'
          ? 'the household needed extra coin'
          : 'hands-on work suited a practical spirit';
      const line = formatTemplate(rng.pick(kit.templates.workChoice), {
        name: person.firstName,
        reason,
      });
      addLifeLog(person, state.year, state.day, line);
      pushNews(state, line, 'choice');
    }
  }

  // 2. Career (~age 18)
  if (!person.choices.careerDone && person.age >= 18) {
    person.choices.careerDone = true;
    person.isStudying = false;

    const categoryScores: Record<JobDefinition['category'], number> = {
      farm:
        w.career.farm.base +
        person.traits.cautious * w.career.farm.cautious +
        person.traits.lazy * w.career.farm.lazy +
        cond.jobAvailability * w.career.farm.jobBonus +
        rng.range(0, w.career.farm.jitter),
      trade:
        w.career.trade.base +
        person.traits.ambitious * w.career.trade.ambitious +
        person.traits.curious * w.career.trade.curious +
        cond.jobAvailability * w.career.trade.jobBonus +
        rng.range(0, w.career.trade.jitter),
      craft:
        w.career.craft.base +
        person.traits.ambitious * w.career.craft.ambitious +
        person.traits.kind * w.career.craft.kind +
        cond.jobAvailability * w.career.craft.jobBonus +
        rng.range(0, w.career.craft.jitter),
      study:
        w.career.study.base +
        person.traits.curious * w.career.study.curious +
        person.traits.ambitious * w.career.study.ambitious +
        (person.jobTitle === 'Student' ? w.career.study.studiedBonus : 0) +
        cond.schoolAvailability * w.career.study.schoolBonus +
        rng.range(0, w.career.study.jitter),
      serve:
        w.career.serve.base +
        person.traits.kind * w.career.serve.kind +
        person.traits.cautious * w.career.serve.cautious +
        cond.safety * w.career.serve.safetyNeedBonus +
        rng.range(0, w.career.serve.jitter),
    };

    let bestJob = kit.jobs[0];
    let bestScore = -999;
    for (const job of kit.jobs) {
      const score = categoryScores[job.category] ?? 1;
      if (score > bestScore) {
        bestScore = score;
        bestJob = job;
      }
    }
    person.jobId = bestJob.id;
    person.jobTitle = bestJob.title;
    const reason =
      bestJob.category === 'study'
        ? 'years of study opened the path'
        : bestJob.category === 'trade'
          ? 'trade promised steady coin'
          : 'talent matched the town’s needs';
    const line = formatTemplate(rng.pick(kit.templates.career), {
      name: person.firstName,
      job: bestJob.title.toLowerCase(),
      reason,
    });
    addLifeLog(person, state.year, state.day, line);
  }

  // 3. Partner (~age 22)
  if (!person.choices.partnerDone && person.age >= 22 && !person.partnerId) {
    person.choices.partnerDone = true;
    const seekScore =
      w.partner.seek.base +
      person.traits.kind * w.partner.seek.kindWeight +
      person.needs.belonging * w.partner.seek.belongingNeedWeight +
      person.needs.happiness * w.partner.seek.happinessWeight +
      rng.range(0, w.partner.seek.jitter);
    const singleScore =
      w.partner.single.base +
      person.traits.cautious * w.partner.single.cautiousWeight +
      person.traits.ambitious * w.partner.single.ambitiousWeight +
      rng.range(0, w.partner.single.jitter);

    const eligible = state.people.find(
      (other) =>
        other.id !== person.id &&
        other.alive &&
        !other.leftTown &&
        !other.partnerId &&
        other.familyId !== person.familyId &&
        other.age >= 18 &&
        Math.abs(other.age - person.age) <= 12
    );

    if (seekScore >= singleScore && eligible) {
      person.partnerId = eligible.id;
      eligible.partnerId = person.id;
      eligible.choices.partnerDone = true;
      upsertBond(person, eligible.id, 'partner', 86);
      upsertBond(eligible, person.id, 'partner', 86);
      person.needs.belonging = Math.min(100, person.needs.belonging + 18);
      eligible.needs.belonging = Math.min(100, eligible.needs.belonging + 18);

      const line = formatTemplate(rng.pick(kit.templates.partner), {
        name: person.firstName,
        partner: eligible.firstName,
        reason: 'shared evenings forged deep trust',
      });
      addLifeLog(person, state.year, state.day, line);
      addLifeLog(eligible, state.year, state.day, line);
      pushNews(state, line, 'choice');
    } else {
      const line = formatTemplate(rng.pick(kit.templates.single), {
        name: person.firstName,
        reason: 'quiet independence suited their temperament',
      });
      addLifeLog(person, state.year, state.day, line);
    }
  }

  // 4. Stay or leave (~age 25)
  if (!person.choices.stayOrLeaveDone && person.age >= 25) {
    person.choices.stayOrLeaveDone = true;
    const stayScore =
      w.stayOrLeave.stay.base +
      person.traits.cautious * w.stayOrLeave.stay.cautiousWeight +
      person.traits.kind * w.stayOrLeave.stay.kindWeight +
      person.needs.belonging * w.stayOrLeave.stay.belongingWeight +
      person.needs.happiness * w.stayOrLeave.stay.happinessWeight +
      person.bonds.length * w.stayOrLeave.stay.bondCountBonus +
      rng.range(0, w.stayOrLeave.stay.jitter);

    const leaveScore =
      w.stayOrLeave.leave.base +
      person.traits.curious * w.stayOrLeave.leave.curiousWeight +
      person.traits.ambitious * w.stayOrLeave.leave.ambitiousWeight +
      (1 - cond.jobAvailability) * w.stayOrLeave.leave.lowJobAvailBonus +
      (person.needs.happiness < 40 ? w.stayOrLeave.leave.lowHappinessBonus : 0) +
      rng.range(0, w.stayOrLeave.leave.jitter);

    const aliveCount = state.people.filter((p) => p.alive && !p.leftTown).length;
    if (leaveScore > stayScore && aliveCount > 6) {
      person.leftTown = true;
      person.alive = false;
      person.deathYear = state.year;
      person.deathReason = 'Departed for another town';
      const line = formatTemplate(rng.pick(kit.templates.leave), {
        name: person.firstName,
        reason: 'restless curiosity called beyond the hills',
      });
      addLifeLog(person, state.year, state.day, line);
      pushNews(state, line, 'choice');
      state.archive.push(person);
    } else {
      const line = formatTemplate(rng.pick(kit.templates.stay), {
        name: person.firstName,
        reason: 'deep bonds kept their roots firm',
      });
      addLifeLog(person, state.year, state.day, line);
    }
  }

  // 5. Children (~age 28)
  if (person.choices.childrenChoice === 'pending' && person.age >= 28) {
    const nowScore =
      w.children.now.base +
      (person.partnerId ? w.children.now.hasPartnerBonus : 0) +
      person.needs.happiness * w.children.now.happinessWeight +
      person.needs.money * w.children.now.moneyWeight +
      person.traits.kind * w.children.now.kindWeight +
      rng.range(0, w.children.now.jitter);
    const laterScore =
      w.children.later.base +
      person.traits.cautious * w.children.later.cautiousWeight +
      person.traits.ambitious * w.children.later.ambitiousWeight +
      (person.needs.money < 38 ? w.children.later.lowMoneyPenaltyBonus : 0) +
      rng.range(0, w.children.later.jitter);
    const notScore =
      w.children.not.base +
      person.traits.lazy * w.children.not.lazyWeight +
      (!person.partnerId ? w.children.not.noPartnerBonus : 0) +
      rng.range(0, w.children.not.jitter);

    if (nowScore >= laterScore && nowScore >= notScore) {
      person.choices.childrenChoice = 'now';
    } else if (laterScore >= notScore) {
      person.choices.childrenChoice = 'later';
    } else {
      person.choices.childrenChoice = 'never';
    }
  }

  // 6. Care for ageing parents (~age 50)
  if (!person.choices.careDone && person.age >= 50) {
    person.choices.careDone = true;
    const livingParent = state.people.find(
      (p) => person.parentIds.includes(p.id) && p.alive && !p.leftTown
    );
    if (livingParent) {
      const careScore =
        w.care.careForParent.base +
        person.traits.kind * w.care.careForParent.kindWeight +
        person.traits.cautious * w.care.careForParent.cautiousWeight +
        w.care.careForParent.familyBondBonus +
        rng.range(0, w.care.careForParent.jitter);
      const ownScore =
        w.care.ownGoals.base +
        person.traits.ambitious * w.care.ownGoals.ambitiousWeight +
        person.traits.lazy * w.care.ownGoals.lazyWeight +
        (person.needs.money < 40 ? w.care.ownGoals.lowMoneyBonus : 0) +
        rng.range(0, w.care.ownGoals.jitter);

      if (careScore >= ownScore) {
        livingParent.needs.health = Math.min(100, livingParent.needs.health + 12);
        livingParent.needs.belonging = Math.min(100, livingParent.needs.belonging + 15);
        person.needs.belonging = Math.min(100, person.needs.belonging + 10);
        const line = formatTemplate(rng.pick(kit.templates.care), {
          name: person.firstName,
          reason: 'kindness and family duty prevailed',
        });
        addLifeLog(person, state.year, state.day, line);
      } else {
        addLifeLog(
          person,
          state.year,
          state.day,
          `${person.firstName} pursued personal livelihood while kin stayed independent.`
        );
      }
    }
  }
}

function tryBirths(state: SimState, rng: SeededRng, kit: ContentKit): void {
  const aliveCount = state.people.filter((p) => p.alive && !p.leftTown).length;
  if (aliveCount >= 42) return; // Keep phone performance smooth

  for (const person of state.people) {
    if (!person.alive || person.leftTown || person.sex !== 'female') continue;
    if (person.age < 20 || person.age > 42) continue;
    if (!person.partnerId) continue;
    if (person.choices.childrenChoice === 'never') continue;
    if (person.nextChildCooldownYears > 0) continue;
    if (person.childIds.length >= 3) continue;

    const partner = state.people.find((p) => p.id === person.partnerId && p.alive && !p.leftTown);
    if (!partner) continue;

    const desire =
      (person.choices.childrenChoice === 'now' ? 0.34 : 0.16) +
      person.needs.happiness * 0.002 +
      person.needs.money * 0.0015 +
      person.traits.kind * 0.012;

    if (rng.next() < desire) {
      person.nextChildCooldownYears = 3;
      const gen = Math.max(person.generation, partner.generation) + 1;
      const child = createPerson(state, rng, kit, {
        age: 0,
        familyId: person.familyId,
        familyName: person.familyName,
        wealthTier: person.wealthTier,
        homeTile: person.homeTile,
        workTile: person.workTile,
        generation: gen,
        parentIds: [person.id, partner.id],
      });
      person.childIds.push(child.id);
      partner.childIds.push(child.id);
      upsertBond(person, child.id, 'child', 90);
      upsertBond(partner, child.id, 'child', 90);
      upsertBond(child, person.id, 'parent', 90);
      upsertBond(child, partner.id, 'parent', 90);

      const line = formatTemplate(rng.pick(kit.templates.birth), {
        name: child.firstName,
        family: child.familyName,
        wealth: child.wealthTier,
      });
      addLifeLog(child, state.year, state.day, line);
      addLifeLog(person, state.year, state.day, `Welcomed ${child.firstName} into the household.`);

      state.people.push(child);
      state.pendingCues.push('birth');
      state.pendingBirthBanner = {
        familyName: child.familyName,
        wealthTier: child.wealthTier,
        childName: child.fullName,
      };
      pushNews(state, line, 'birth');
      break; // At most one birth per annual pulse
    }
  }
}

function tryDeathsAndNeeds(state: SimState, rng: SeededRng, kit: ContentKit): void {
  const clinicProtection = state.townConditions.clinicAvailability * 0.45;
  const marketTile = findBuildingTile(state, ['market'], { x: 8, z: 10 });
  const schoolTile = findBuildingTile(state, ['school', 'temple'], marketTile);
  const workTile = findBuildingTile(state, ['workshop', 'market'], { x: 10, z: 12 });

  for (const person of state.people) {
    if (!person.alive || person.leftTown) continue;

    person.age += 1;
    person.lifeStage = getLifeStageForAge(person.age);
    if (person.nextChildCooldownYears > 0) person.nextChildCooldownYears -= 1;

    // Assign updated workplaces/schools if built
    person.workTile = person.isStudying ? schoolTile : workTile;

    // Update needs from town conditions & local tile happiness
    const homeTile = getTile(state.tiles, person.homeTile.x, person.homeTile.z);
    const localBonus = homeTile ? homeTile.localHappinessBonus : 0;
    const job = kit.jobs.find((j) => j.id === person.jobId);
    const wage = job ? job.incomePerYear : 10;

    if (person.age >= 15 && !person.isStudying) {
      const deltaMoney = wage * 0.45 - state.townConditions.costOfLiving * 8;
      person.needs.money = Math.max(5, Math.min(100, person.needs.money + deltaMoney));
    }

    const healthDrift =
      state.townConditions.clinicAvailability * 5 +
      state.townConditions.safety * 3 -
      (person.age > 55 ? (person.age - 50) * 0.35 : 0.8);
    person.needs.health = Math.max(5, Math.min(100, person.needs.health + healthDrift + rng.range(-3, 3)));

    const bondStrength = Math.min(20, person.bonds.length * 3);
    const targetHappiness =
      38 +
      localBonus +
      state.townConditions.safety * 18 +
      (person.needs.money > 40 ? 10 : -8) +
      (person.needs.health > 50 ? 10 : -12) +
      bondStrength * 0.5;
    person.needs.happiness = Math.max(
      5,
      Math.min(100, person.needs.happiness + (targetHappiness - person.needs.happiness) * 0.35)
    );
    person.needs.belonging = Math.max(
      10,
      Math.min(100, person.needs.belonging + (person.partnerId ? 2 : 0) + bondStrength * 0.1 - 1)
    );

    evaluateChoicesForPerson(person, state, rng, kit);
    updateConsideringText(person, state);

    // Mortality check: rare when young, rises significantly after 55
    let deathRisk = 0.002;
    if (person.age > 55) {
      deathRisk += (person.age - 55) * 0.012;
    }
    if (person.needs.health < 35) {
      deathRisk += (35 - person.needs.health) * 0.004;
    }
    deathRisk *= 1 - clinicProtection;

    if (person.age >= 88 || rng.next() < deathRisk) {
      person.alive = false;
      person.deathYear = state.year;
      person.deathReason = person.age >= 60 ? 'Old age' : 'Illness';

      const line = formatTemplate(rng.pick(kit.templates.death), {
        name: person.fullName,
        age: person.age,
        job: person.jobTitle.toLowerCase(),
      });
      addLifeLog(person, state.year, state.day, line);

      const legacyEntry: LegacyRecord = {
        id: person.id,
        name: person.fullName,
        age: person.age,
        jobTitle: person.jobTitle,
        wealthTier: person.wealthTier,
        summary: line,
        deathYear: state.year,
        generation: person.generation,
      };
      state.legacy.unshift(legacyEntry);
      if (state.legacy.length > 80) state.legacy.pop();

      state.archive.push(person);
      state.pendingDeathCard = legacyEntry;
      state.pendingCues.push('death');
      pushNews(state, `${person.fullName} passed at age ${person.age}.`, 'death');
    }
  }

  // Form occasional friendships / rivalries between town peers
  const alivePeople = state.people.filter((p) => p.alive && !p.leftTown);
  if (alivePeople.length >= 2) {
    for (let i = 0; i < Math.min(4, alivePeople.length); i++) {
      const a = rng.pick(alivePeople);
      const b = rng.pick(alivePeople);
      if (a.id === b.id || a.familyId === b.familyId || a.partnerId === b.id) continue;
      const isRival = a.traits.ambitious > 7 && b.traits.ambitious > 7 && rng.next() < 0.25;
      upsertBond(a, b.id, isRival ? 'rival' : 'friend', isRival ? 35 : 55);
      upsertBond(b, a.id, isRival ? 'rival' : 'friend', isRival ? 35 : 55);
    }
  }

  // Prune dead people from active array (they are safely stored in state.archive & state.legacy)
  state.people = state.people.filter((p) => p.alive && !p.leftTown);
}

function updateAdvisorTips(state: SimState): void {
  const schoolAgeKids = state.people.filter(
    (p) => p.alive && !p.leftTown && p.lifeStage === 'school_age'
  ).length;

  const pushTip = (advisor: AdvisorTip['advisor'], text: string) => {
    const recentSame = state.advisorTips.some(
      (t) => t.text === text && state.year - t.year < 5
    );
    if (recentSame) return;
    state.advisorTips.unshift({
      id: state.nextTipId++,
      advisor,
      text,
      year: state.year,
      seen: false,
    });
    if (state.advisorTips.length > 10) state.advisorTips.pop();
  };

  if (schoolAgeKids >= 2 && state.townConditions.schoolAvailability < 0.2) {
    pushTip('Scholar', 'Many children live too far from a school.');
  } else if (state.townConditions.clinicAvailability < 0.2 && state.year >= 3) {
    pushTip('Healer', 'Without a clinic, elders and the sick face grave risk.');
  } else if (state.townConditions.jobAvailability < 0.55) {
    pushTip('Elder', 'Zone Work areas or build a market so youths find livelihoods.');
  }
}

function updateGenerationCounter(state: SimState): void {
  const alive = state.people.filter((p) => p.alive && !p.leftTown);
  if (alive.length === 0) {
    state.allDead = true;
    return;
  }
  const minGen = Math.min(...alive.map((p) => p.generation));
  if (minGen > state.generation) {
    state.generation = minGen;
    pushNews(state, `Generation ${state.generation} now leads the town.`, 'milestone');
  }
}

function stepPeopleMovement(
  state: SimState,
  dtSeconds: number,
  rng: SeededRng
): void {
  const dayTime = state.dayTime; // 0..1 (0.25 morning, 0.5 afternoon, 0.75 evening, 0/1 night)
  const marketTile = findBuildingTile(state, ['market'], { x: 8, z: 10 });
  const schoolTile = findBuildingTile(state, ['school', 'temple'], marketTile);
  const workTile = findBuildingTile(state, ['workshop', 'market'], { x: 10, z: 12 });

  for (const p of state.people) {
    if (!p.alive || p.leftTown) continue;

    let desiredActivity: PersonActivity = 'home';
    let target: TileCoord = p.homeTile;

    if (dayTime >= 0.24 && dayTime < 0.56) {
      if (p.age < 7) {
        desiredActivity = 'home';
        target = p.homeTile;
      } else if (p.isStudying || p.lifeStage === 'school_age') {
        desiredActivity = 'school';
        target = schoolTile;
      } else if (p.lifeStage === 'elder') {
        desiredActivity = 'wandering';
        target = marketTile;
      } else {
        desiredActivity = 'work';
        target = workTile;
      }
    } else if (dayTime >= 0.56 && dayTime < 0.76) {
      desiredActivity = p.age < 4 ? 'home' : 'market';
      target = p.age < 4 ? p.homeTile : marketTile;
    } else {
      desiredActivity = 'home';
      target = p.homeTile;
    }

    if (p.activity !== desiredActivity) {
      p.activity = desiredActivity;
      const offsetAngle = ((p.id * 137) % 360) * (Math.PI / 180);
      p.targetPos = {
        x: target.x + Math.cos(offsetAngle) * 0.28,
        z: target.z + Math.sin(offsetAngle) * 0.28,
      };
    }

    const dx = p.targetPos.x - p.pos.x;
    const dz = p.targetPos.z - p.pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.08) {
      const currentTile = getTile(
        state.tiles,
        Math.round(p.pos.x),
        Math.round(p.pos.z)
      );
      const speedMult = currentTile && currentTile.road ? 1.45 : 1.0;
      const moveSpeed = 1.05 * speedMult * Math.max(1, state.speed * 0.55);
      const step = Math.min(dist, moveSpeed * dtSeconds);
      p.pos.x += (dx / dist) * step;
      p.pos.z += (dz / dist) * step;
      p.heading = Math.atan2(dx, dz);
      p.isMoving = true;
    } else {
      p.isMoving = false;
      // Subtle daytime bustle around market
      if (desiredActivity === 'market' && rng.next() < 0.008) {
        p.targetPos = {
          x: marketTile.x + rng.range(-0.65, 0.65),
          z: marketTile.z + rng.range(-0.65, 0.65),
        };
      }
    }
  }
}

export function stepSimulation(
  state: SimState,
  dtSeconds: number,
  kit: ContentKit
): void {
  if (state.speed === 0 || state.allDead) return;

  const rng = new SeededRng(state.rngState);
  const simYearsDelta = (dtSeconds * state.speed) / state.secondsPerYear;
  const prevYearFrac = state.yearFraction;
  state.yearFraction += simYearsDelta;

  // Day-night loops multiple times per year
  state.dayTime = (state.dayTime + simYearsDelta * DAY_CYCLES_PER_YEAR) % 1;
  state.day = Math.floor(state.yearFraction * 360) % 360;
  state.season = SEASONS[Math.floor((state.day / 360) * 4) % 4];

  // Move people along roads/paths
  stepPeopleMovement(state, dtSeconds, rng);

  // Check annual tick boundary
  if (state.yearFraction >= 1 || Math.floor(prevYearFrac) < Math.floor(state.yearFraction)) {
    const yearsElapsed = Math.floor(state.yearFraction);
    state.yearFraction -= yearsElapsed;

    for (let y = 0; y < yearsElapsed; y++) {
      state.year += 1;
      const calc = computeTownConditionsAndBudget(state, kit);
      state.townConditions = calc.conditions;
      state.budget = calc.budget;
      state.fund = Math.max(0, state.fund + state.budget.netPerYear);

      growZonesIfNeeded(state, rng, kit);
      tryBirths(state, rng, kit);
      tryDeathsAndNeeds(state, rng, kit);
      updateAdvisorTips(state);
      updateGenerationCounter(state);

      const aliveNow = state.people.filter((p) => p.alive && !p.leftTown).length;
      if (aliveNow >= 25 && !state.news.some((n) => n.text.includes('25 living souls'))) {
        const msg = 'The settlement grew to 25 living souls — a bustling village takes shape.';
        pushNews(state, msg, 'milestone');
        state.pendingMilestoneBanner = msg;
      } else if (aliveNow >= 35 && !state.news.some((n) => n.text.includes('35 living souls'))) {
        const msg = '35 citizens now call the town home — thriving across households.';
        pushNews(state, msg, 'milestone');
        state.pendingMilestoneBanner = msg;
      } else if (state.year % 2 === 0 && !state.news.some((n) => n.year === state.year)) {
        const avgHappy =
          aliveNow > 0
            ? Math.round(
                state.people.reduce((sum, p) => sum + p.needs.happiness, 0) / aliveNow
              )
            : 0;
        pushNews(
          state,
          `Year ${state.year} closed calmly: ${aliveNow} citizens, average mood ${avgHappy}/100.`,
          'milestone'
        );
      }

      if (state.allDead) break;
    }
  }

  state.rngState = rng.state;
}

export function runSimSelfTest(kit: ContentKit): {
  deterministic: boolean;
  survived100Years: boolean;
  birthsOccurred: boolean;
  deathsOccurred: boolean;
  finalAlive: number;
  finalLegacy: number;
} {
  const simA = createInitialSimState({
    seed: 424242,
    kit,
    country: kit.country,
    era: kit.era,
    startingPeople: 20,
  });
  const simB = createInitialSimState({
    seed: 424242,
    kit,
    country: kit.country,
    era: kit.era,
    startingPeople: 20,
  });

  // Simulate 100 years in 0.5-year increments
  const dtPerStep = simA.secondsPerYear * 0.5;
  for (let i = 0; i < 200; i++) {
    stepSimulation(simA, dtPerStep, kit);
    stepSimulation(simB, dtPerStep, kit);
  }

  const sigA = simA.people.map((p) => `${p.id}:${p.fullName}:${p.age}:${p.jobId}`).join('|');
  const sigB = simB.people.map((p) => `${p.id}:${p.fullName}:${p.age}:${p.jobId}`).join('|');

  return {
    deterministic: sigA === sigB && simA.year === simB.year,
    survived100Years: simA.year >= 100 && simA.people.length > 0,
    birthsOccurred: simA.nextPersonId > 21,
    deathsOccurred: simA.legacy.length > 0,
    finalAlive: simA.people.length,
    finalLegacy: simA.legacy.length,
  };
}
