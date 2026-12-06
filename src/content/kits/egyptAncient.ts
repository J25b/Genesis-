// Ancient Egypt content kit with Nile palette, mud-brick architecture, jobs, names, and story tone.
import type { ContentKit } from './types';

export const EGYPT_ANCIENT_KIT: ContentKit = {
  id: 'egypt-ancient',
  name: 'Egypt · Ancient Times',
  country: 'Egypt',
  era: 'ancient',
  isPlaceholder: false,
  palette: {
    ground: '#c9a66b',
    groundAlt: '#b89458',
    riverBank: '#5e7d47',
    water: '#1e4a6b',
    road: '#9c7b49',
    hill: '#8c6e42',
    foliage: '#4f7a38',
    foliageDark: '#355425',
    trunk: '#6e4c2e',
    skyTintDay: '#6c8bb5',
    skyTintDusk: '#753139',
    skyTintNight: '#11162e',
  },
  roadType: 'dirt',
  vegetation: 'palm',
  landmark: 'pyramid',
  clothingColors: ['#f3e5c0', '#e5d4a6', '#d9a441', '#b3202a', '#2b4f78', '#c78946'],
  skinTones: ['#c68b59', '#b57845', '#9e6234', '#d49a6a', '#8c532b'],
  hairColors: ['#141219', '#221c26', '#2e2420'],
  maleFirstNames: [
    'Khenti', 'Amenhotep', 'Nakht', 'Djedi', 'Khnum', 'Teti', 'Hori',
    'Sennefer', 'Userhat', 'Bakenkhons', 'Mentu', 'Paser', 'Ramose', 'Intef',
  ],
  femaleFirstNames: [
    'Amina', 'Neferu', 'Meret', 'Iset', 'Baket', 'Henut', 'Sitamun',
    'Tiye', 'Nofret', 'Meket', 'Taweret', 'Kiya', 'Nebet', 'Mutnodjmet',
  ],
  familyNames: [
    'of Thebes', 'Nileborn', 'Khepri', 'Shenti', 'Ankh', 'Menes',
    'Hapi', 'Sakkara', 'Amon', 'Ptahhotep', 'Sobek', 'Maat',
  ],
  jobs: [
    { id: 'farmer', title: 'Farmer', category: 'farm', incomePerYear: 14 },
    { id: 'weaver', title: 'Linen Weaver', category: 'craft', incomePerYear: 18 },
    { id: 'scribe', title: 'Scribe', category: 'study', incomePerYear: 26 },
    { id: 'boatman', title: 'Nile Boatman', category: 'trade', incomePerYear: 20 },
    { id: 'builder', title: 'Stone Builder', category: 'craft', incomePerYear: 22 },
    { id: 'priest', title: 'Temple Priest', category: 'serve', incomePerYear: 24 },
  ],
  buildings: {
    houseSmall: {
      wallColor: '#c49b66',
      roofColor: '#9e7745',
      accentColor: '#694726',
      roofStyle: 'flat',
      heightScale: 0.78,
    },
    houseMedium: {
      wallColor: '#d1aa73',
      roofColor: '#ab834e',
      accentColor: '#d9a441',
      roofStyle: 'flat',
      heightScale: 1.0,
    },
    houseLarge: {
      wallColor: '#e3c796',
      roofColor: '#bfa065',
      accentColor: '#b3202a',
      roofStyle: 'stepped',
      heightScale: 1.32,
    },
    workshop: {
      wallColor: '#b88d58',
      roofColor: '#8c6538',
      accentColor: '#d9a441',
      roofStyle: 'awning',
      heightScale: 0.95,
    },
    school: {
      wallColor: '#dfd0b0',
      roofColor: '#c7a463',
      accentColor: '#2b4f78',
      roofStyle: 'stepped',
      heightScale: 1.25,
    },
    clinic: {
      wallColor: '#e6dcc5',
      roofColor: '#9e4738',
      accentColor: '#b3202a',
      roofStyle: 'flat',
      heightScale: 1.15,
    },
    market: {
      wallColor: '#c9a36f',
      roofColor: '#b3202a',
      accentColor: '#f3e5c0',
      roofStyle: 'awning',
      heightScale: 0.9,
    },
    well: {
      wallColor: '#9e927c',
      roofColor: '#786d5a',
      accentColor: '#1e4a6b',
      roofStyle: 'flat',
      heightScale: 0.65,
    },
    temple: {
      wallColor: '#e0cfa9',
      roofColor: '#d9a441',
      accentColor: '#b3202a',
      roofStyle: 'stepped',
      heightScale: 1.65,
    },
  },
  startingFund: 420,
  prices: {
    road: 5,
    zone: 10,
    school: 90,
    clinic: 110,
    market: 80,
    well: 45,
    temple: 150,
    tree: 10,
    lantern: 15,
    bulldoze: 5,
  },
  instruments: {
    name: 'Harp, Reed Flute & Frame Drum',
    melodyWave: 'triangle',
    bassWave: 'sine',
    // Hijaz / Double Harmonic minor-tinged Nile pentatonic scale
    scaleHz: [220, 233.08, 277.18, 293.66, 329.63, 349.23, 415.3, 440],
  },
  templates: {
    birth: [
      '{name} was born by the river into the {wealth} house of {family}.',
      'Under desert stars, {name} entered the {wealth} household of {family}.',
    ],
    studyChoice: [
      '{name} chose to study scrolls at the temple: {reason}.',
      '{name} entered the House of Life to learn letters: {reason}.',
    ],
    workChoice: [
      '{name} began working early to aid the household: {reason}.',
      '{name} took up youthful labour along the banks: {reason}.',
    ],
    career: [
      '{name} became a {job}: {reason}.',
      '{name} took up the craft of {job}: {reason}.',
    ],
    partner: [
      '{name} joined households with {partner}: {reason}.',
      '{name} and {partner} bound their lives beneath the Nile moon: {reason}.',
    ],
    single: [
      '{name} chose to walk an independent path: {reason}.',
    ],
    stay: [
      '{name} chose to remain in the river town: {reason}.',
    ],
    leave: [
      '{name} sailed upriver seeking a distant shore: {reason}.',
    ],
    child: [
      '{name} welcomed a new child into the family: {reason}.',
    ],
    care: [
      '{name} tended an ageing parent with devotion: {reason}.',
    ],
    death: [
      '{name} crossed to the western horizon at age {age}, remembered as a {job}.',
      'After {age} years by the Nile, {name} found rest beyond the reeds.',
    ],
  },
};
