// Pure TypeScript data types for people, town grid, conditions, bonds, legacy, and simulation state.

export type LifeStage =
  | 'infant'
  | 'child'
  | 'school_age'
  | 'young_adult'
  | 'adult'
  | 'elder';

export type WealthTier = 'poor' | 'modest' | 'comfortable' | 'rich';

export type Sex = 'female' | 'male';

export interface Traits {
  ambitious: number;
  cautious: number;
  kind: number;
  lazy: number;
  curious: number;
}

export interface Needs {
  money: number;
  happiness: number;
  health: number;
  belonging: number;
}

export type BondType = 'partner' | 'parent' | 'child' | 'friend' | 'rival';

export interface Bond {
  personId: number;
  type: BondType;
  strength: number;
}

export interface LifeEventEntry {
  year: number;
  day: number;
  text: string;
}

export interface TileCoord {
  x: number;
  z: number;
}

export interface WorldPos {
  x: number;
  z: number;
}

export type PersonActivity = 'home' | 'work' | 'school' | 'market' | 'wandering';

export interface ChoiceFlags {
  educationDone: boolean;
  careerDone: boolean;
  partnerDone: boolean;
  stayOrLeaveDone: boolean;
  childrenChoice: 'pending' | 'now' | 'later' | 'never';
  careDone: boolean;
}

export interface Person {
  id: number;
  firstName: string;
  familyName: string;
  fullName: string;
  sex: Sex;
  age: number;
  birthYear: number;
  generation: number;
  lifeStage: LifeStage;
  traits: Traits;
  needs: Needs;
  familyId: number;
  wealthTier: WealthTier;
  birthplace: string;
  jobId: string;
  jobTitle: string;
  isStudying: boolean;
  partnerId: number | null;
  parentIds: number[];
  childIds: number[];
  alive: boolean;
  leftTown: boolean;
  deathYear: number | null;
  deathReason: string | null;
  homeTile: TileCoord;
  workTile: TileCoord;
  activity: PersonActivity;
  pos: WorldPos;
  targetPos: WorldPos;
  heading: number;
  isMoving: boolean;
  clothingColorIndex: number;
  skinToneIndex: number;
  hairColorIndex: number;
  bonds: Bond[];
  lifeLog: LifeEventEntry[];
  consideringText: string;
  choices: ChoiceFlags;
  nextChildCooldownYears: number;
}

export type TerrainType = 'land' | 'river' | 'hill';
export type ZoneType = 'none' | 'homes' | 'work' | 'civic';
export type BuildingType =
  | 'house_small'
  | 'house_medium'
  | 'house_large'
  | 'workshop'
  | 'school'
  | 'clinic'
  | 'market'
  | 'well'
  | 'temple';

export type DecorType = 'none' | 'tree' | 'lantern' | 'crop';

export interface GridTile {
  x: number;
  z: number;
  terrain: TerrainType;
  road: boolean;
  zone: ZoneType;
  building: BuildingType | null;
  decor: DecorType;
  familyId: number | null;
  wealthTier: WealthTier | null;
  localHappinessBonus: number;
  elevation: number;
}

export interface TownConditions {
  schoolAvailability: number; // 0..1
  clinicAvailability: number; // 0..1
  jobAvailability: number; // 0..1
  costOfLiving: number; // 0..1
  safety: number; // 0..1
}

export interface BudgetSummary {
  annualIncome: number;
  annualUpkeep: number;
  netPerYear: number;
}

export interface NewsItem {
  id: number;
  year: number;
  day: number;
  text: string;
  kind: 'birth' | 'death' | 'milestone' | 'warning' | 'choice';
}

export interface AdvisorTip {
  id: number;
  advisor: 'Elder' | 'Scholar' | 'Healer';
  text: string;
  year: number;
  seen: boolean;
}

export interface LegacyRecord {
  id: number;
  name: string;
  age: number;
  jobTitle: string;
  wealthTier: WealthTier;
  summary: string;
  deathYear: number;
  generation: number;
}

export type SimSoundCue =
  | 'birth'
  | 'death'
  | 'milestone'
  | 'build'
  | 'blocked';

export interface UndoSnapshot {
  tiles: GridTile[];
  fund: number;
  label: string;
  expiresAtMs: number;
}

export type WeatherMode = 'clear' | 'rain';
export type SeasonName = 'Spring' | 'Summer' | 'Autumn' | 'Winter';
export type SimSpeed = 0 | 1 | 2 | 4;

export interface SimState {
  seed: number;
  rngState: number;
  kitId: string;
  country: string;
  era: string;
  gridSize: number;
  tiles: GridTile[];
  people: Person[];
  archive: Person[];
  legacy: LegacyRecord[];
  news: NewsItem[];
  advisorTips: AdvisorTip[];
  townConditions: TownConditions;
  fund: number;
  budget: BudgetSummary;
  year: number;
  day: number; // 0..360
  yearFraction: number; // 0..1 progress within current year
  dayTime: number; // 0..1 day-night cycle
  season: SeasonName;
  speed: SimSpeed;
  secondsPerYear: number;
  generation: number;
  weather: WeatherMode;
  nextPersonId: number;
  nextFamilyId: number;
  nextNewsId: number;
  nextTipId: number;
  allDead: boolean;
  milestones: {
    firstSchool: boolean;
    firstClinic: boolean;
    firstMarket: boolean;
    firstTemple: boolean;
  };
  pendingCues: SimSoundCue[];
  pendingBirthBanner: { familyName: string; wealthTier: WealthTier; childName: string } | null;
  pendingDeathCard: LegacyRecord | null;
  pendingMilestoneBanner: string | null;
  undoSnapshot: UndoSnapshot | null;
}

export interface BuildActionResult {
  ok: boolean;
  reason?: string;
  cost: number;
  message?: string;
}
