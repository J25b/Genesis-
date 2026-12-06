// Type definitions for country and era content kits used by both simulation and renderer.

export type RoadStyle = 'dirt' | 'stone' | 'paved';
export type VegetationStyle = 'palm' | 'broadleaf' | 'cypress';
export type HorizonLandmark = 'pyramid' | 'pagoda' | 'hills';

export interface JobDefinition {
  id: string;
  title: string;
  category: 'farm' | 'trade' | 'craft' | 'study' | 'serve';
  incomePerYear: number;
}

export interface BuildingLook {
  wallColor: string;
  roofColor: string;
  accentColor: string;
  roofStyle: 'flat' | 'gabled' | 'stepped' | 'awning';
  heightScale: number;
}

export interface KitPalette {
  ground: string;
  groundAlt: string;
  riverBank: string;
  water: string;
  road: string;
  hill: string;
  foliage: string;
  foliageDark: string;
  trunk: string;
  skyTintDay: string;
  skyTintDusk: string;
  skyTintNight: string;
}

export interface LifeStoryTemplates {
  birth: string[];
  studyChoice: string[];
  workChoice: string[];
  career: string[];
  partner: string[];
  single: string[];
  stay: string[];
  leave: string[];
  child: string[];
  care: string[];
  death: string[];
}

export interface ContentKit {
  id: string;
  name: string;
  country: string;
  era: string;
  isPlaceholder: boolean;
  palette: KitPalette;
  roadType: RoadStyle;
  vegetation: VegetationStyle;
  landmark: HorizonLandmark;
  clothingColors: string[];
  skinTones: string[];
  hairColors: string[];
  maleFirstNames: string[];
  femaleFirstNames: string[];
  familyNames: string[];
  jobs: JobDefinition[];
  buildings: {
    houseSmall: BuildingLook;
    houseMedium: BuildingLook;
    houseLarge: BuildingLook;
    workshop: BuildingLook;
    school: BuildingLook;
    clinic: BuildingLook;
    market: BuildingLook;
    well: BuildingLook;
    temple: BuildingLook;
  };
  startingFund: number;
  prices: {
    road: number;
    zone: number;
    school: number;
    clinic: number;
    market: number;
    well: number;
    temple: number;
    tree: number;
    lantern: number;
    bulldoze: number;
  };
  instruments: {
    name: string;
    melodyWave: OscillatorType;
    bassWave: OscillatorType;
    scaleHz: number[];
  };
  templates: LifeStoryTemplates;
}
