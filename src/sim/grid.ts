// Town tile grid creation, validation, building/road/zone placement, bulldoze, and zone growth.
import type { ContentKit } from '../content/kits';
import type { SeededRng } from './rng';
import type {
  BudgetSummary,
  BuildActionResult,
  BuildingType,
  DecorType,
  GridTile,
  SimState,
  TileCoord,
  TownConditions,
  WealthTier,
  ZoneType,
} from './types';

export const GRID_SIZE = 24;

export function tileIndex(x: number, z: number, gridSize = GRID_SIZE): number {
  return z * gridSize + x;
}

export function inBounds(x: number, z: number, gridSize = GRID_SIZE): boolean {
  return x >= 0 && z >= 0 && x < gridSize && z < gridSize;
}

export function getTile(tiles: GridTile[], x: number, z: number): GridTile | null {
  if (!inBounds(x, z)) return null;
  return tiles[tileIndex(x, z)] ?? null;
}

export function hasAdjacentRoad(tiles: GridTile[], x: number, z: number): boolean {
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (const [dx, dz] of dirs) {
    const t = getTile(tiles, x + dx, z + dz);
    if (t && t.road) return true;
  }
  return false;
}

export function isAdjacentToAnyRoad(tiles: GridTile[], coords: TileCoord[]): boolean {
  const coordSet = new Set(coords.map((c) => `${c.x},${c.z}`));
  for (const c of coords) {
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dz] of dirs) {
      const nx = c.x + dx;
      const nz = c.z + dz;
      const t = getTile(tiles, nx, nz);
      if (t && t.road && !coordSet.has(`${nx},${nz}`)) {
        return true;
      }
    }
  }
  return false;
}

export function houseTypeForWealth(tier: WealthTier): BuildingType {
  if (tier === 'rich') return 'house_large';
  if (tier === 'poor') return 'house_small';
  return 'house_medium';
}

export function createInitialGrid(rng: SeededRng): GridTile[] {
  const tiles: GridTile[] = [];
  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      let terrain: GridTile['terrain'] = 'land';
      let elevation = 0;
      // River winding along eastern edge (x = 18..19)
      const riverShift = Math.round(Math.sin(z * 0.35) * 0.8);
      const riverCenter = 18 + riverShift;
      if (x === riverCenter || x === riverCenter + 1) {
        terrain = 'river';
        elevation = -0.35;
      } else if (x > riverCenter + 1) {
        terrain = 'hill';
        elevation = 0.5 + (x - riverCenter - 1) * 0.45 + rng.range(0, 0.25);
      }

      tiles.push({
        x,
        z,
        terrain,
        road: false,
        zone: 'none',
        building: null,
        decor: 'none',
        familyId: null,
        wealthTier: null,
        localHappinessBonus: 0,
        elevation,
      });
    }
  }

  // Central crossroad
  for (let z = 6; z <= 17; z++) {
    const t = getTile(tiles, 9, z);
    if (t && t.terrain === 'land') t.road = true;
  }
  for (let x = 5; x <= 14; x++) {
    const t = getTile(tiles, x, 11);
    if (t && t.terrain === 'land') t.road = true;
  }

  // Starter civic & trade core: Well + Market + Workshop
  const placeStarter = (x: number, z: number, building: BuildingType, zone: ZoneType) => {
    const t = getTile(tiles, x, z);
    if (t && t.terrain === 'land' && !t.road) {
      t.building = building;
      t.zone = zone;
    }
  };
  placeStarter(10, 10, 'well', 'civic');
  placeStarter(8, 10, 'market', 'work');
  placeStarter(10, 12, 'workshop', 'work');
  placeStarter(11, 12, 'workshop', 'work');

  // Starter crop fields near river bank
  for (let z = 7; z <= 14; z++) {
    for (let x = 15; x <= 16; x++) {
      const t = getTile(tiles, x, z);
      if (t && t.terrain === 'land' && !t.road && !t.building && rng.next() < 0.72) {
        t.decor = 'crop';
      }
    }
  }

  // Scatter natural trees and starter lanterns
  for (let z = 2; z < GRID_SIZE - 2; z++) {
    for (let x = 2; x < 17; x++) {
      const t = getTile(tiles, x, z);
      if (!t || t.terrain !== 'land' || t.road || t.building || t.decor !== 'none') continue;
      if (x >= 7 && x <= 12 && z >= 8 && z <= 14) continue;
      if (rng.next() < 0.08) {
        t.decor = 'tree';
      }
    }
  }

  // Starter lanterns along central crossroads
  const lanternSpots: TileCoord[] = [
    { x: 8, z: 12 },
    { x: 10, z: 9 },
  ];
  for (const spot of lanternSpots) {
    const t = getTile(tiles, spot.x, spot.z);
    if (t && t.terrain === 'land' && !t.road && !t.building) {
      t.decor = 'lantern';
      t.localHappinessBonus = 4;
    }
  }

  // Pre-mark starter residential zone tiles along the main road
  const homeZoneTiles: TileCoord[] = [
    { x: 8, z: 8 },
    { x: 8, z: 9 },
    { x: 10, z: 8 },
    { x: 7, z: 10 },
    { x: 7, z: 12 },
    { x: 8, z: 13 },
    { x: 10, z: 13 },
    { x: 8, z: 14 },
    { x: 10, z: 14 },
    { x: 6, z: 10 },
    { x: 6, z: 12 },
    { x: 12, z: 10 },
  ];
  for (const c of homeZoneTiles) {
    const t = getTile(tiles, c.x, c.z);
    if (t && t.terrain === 'land' && !t.road && !t.building) {
      t.zone = 'homes';
    }
  }

  return tiles;
}

export function cloneTiles(tiles: GridTile[]): GridTile[] {
  return tiles.map((t) => ({ ...t }));
}

function saveUndo(state: SimState, label: string, nowMs: number): void {
  state.undoSnapshot = {
    tiles: cloneTiles(state.tiles),
    fund: state.fund,
    label,
    expiresAtMs: nowMs + 5000,
  };
}

export function computeTownConditionsAndBudget(
  state: SimState,
  kit: ContentKit
): { conditions: TownConditions; budget: BudgetSummary } {
  let schools = 0;
  let clinics = 0;
  let markets = 0;
  let workshops = 0;
  let wells = 0;
  let temples = 0;
  let houses = 0;
  let roads = 0;

  for (const t of state.tiles) {
    if (t.road) roads++;
    if (!t.building) continue;
    switch (t.building) {
      case 'school':
        schools++;
        break;
      case 'clinic':
        clinics++;
        break;
      case 'market':
        markets++;
        break;
      case 'workshop':
        workshops++;
        break;
      case 'well':
        wells++;
        break;
      case 'temple':
        temples++;
        break;
      case 'house_small':
      case 'house_medium':
      case 'house_large':
        houses++;
        break;
    }
  }

  const aliveCount = state.people.filter((p) => p.alive && !p.leftTown).length;
  const workers = state.people.filter(
    (p) => p.alive && !p.leftTown && !p.isStudying && p.age >= 15
  ).length;

  const schoolAvailability = Math.min(1, schools * 0.65);
  const clinicAvailability = Math.min(1, clinics * 0.7);
  const jobCapacity = markets * 6 + workshops * 5 + 6;
  const jobAvailability = Math.min(1, jobCapacity / Math.max(8, aliveCount));
  const costOfLiving = Math.min(
    1,
    Math.max(0.2, 0.35 + aliveCount * 0.008 - markets * 0.06)
  );
  const safety = Math.min(
    1,
    0.45 + wells * 0.12 + temples * 0.15 + clinics * 0.1 + Math.min(0.15, roads * 0.003)
  );

  // Annual town treasury budget: taxes from working citizens & market trade minus civic upkeep
  const workerTax = workers * 3;
  const tradeIncome = markets * 22 + workshops * 8 + houses * 2;
  const annualIncome = workerTax + tradeIncome;
  const annualUpkeep =
    schools * 16 +
    clinics * 20 +
    markets * 8 +
    temples * 14 +
    wells * 3 +
    Math.floor(roads * 0.25);

  void kit;
  return {
    conditions: {
      schoolAvailability,
      clinicAvailability,
      jobAvailability,
      costOfLiving,
      safety,
    },
    budget: {
      annualIncome,
      annualUpkeep,
      netPerYear: annualIncome - annualUpkeep,
    },
  };
}

export function canPlaceBuildingAt(
  state: SimState,
  x: number,
  z: number,
  building: BuildingType,
  kit: ContentKit
): { ok: boolean; reason?: string; cost: number } {
  const priceMap: Record<BuildingType, number> = {
    house_small: 0,
    house_medium: 0,
    house_large: 0,
    workshop: 0,
    school: kit.prices.school,
    clinic: kit.prices.clinic,
    market: kit.prices.market,
    well: kit.prices.well,
    temple: kit.prices.temple,
  };
  const cost = priceMap[building] ?? 50;
  const tile = getTile(state.tiles, x, z);
  if (!tile) return { ok: false, reason: 'Outside town limits', cost };
  if (tile.terrain !== 'land') return { ok: false, reason: 'Cannot build here', cost };
  if (tile.road || tile.building) return { ok: false, reason: 'Tile occupied', cost };
  if (!hasAdjacentRoad(state.tiles, x, z)) return { ok: false, reason: 'Needs a road', cost };
  if (state.fund < cost) return { ok: false, reason: 'Not enough coins', cost };
  return { ok: true, cost };
}

export function placeBuildingAction(
  state: SimState,
  x: number,
  z: number,
  building: BuildingType,
  kit: ContentKit,
  nowMs: number
): BuildActionResult {
  const check = canPlaceBuildingAt(state, x, z, building, kit);
  if (!check.ok) {
    state.pendingCues.push('blocked');
    return { ok: false, reason: check.reason, cost: check.cost };
  }
  const tile = getTile(state.tiles, x, z)!;
  saveUndo(state, `Built ${building}`, nowMs);
  state.fund -= check.cost;
  tile.building = building;
  tile.decor = 'none';
  if (building === 'school' || building === 'clinic' || building === 'temple' || building === 'well') {
    tile.zone = 'civic';
  } else if (building === 'market') {
    tile.zone = 'work';
  }

  let message: string | undefined;
  if (building === 'school' && !state.milestones.firstSchool) {
    state.milestones.firstSchool = true;
    message = 'The new school opened. More children may study.';
    state.pendingMilestoneBanner = message;
    state.pendingCues.push('milestone');
  } else if (building === 'clinic' && !state.milestones.firstClinic) {
    state.milestones.firstClinic = true;
    message = 'The new clinic opened. Health and longevity will improve.';
    state.pendingMilestoneBanner = message;
    state.pendingCues.push('milestone');
  } else if (building === 'market' && !state.milestones.firstMarket) {
    state.milestones.firstMarket = true;
    message = 'A new market opened, bringing trade and jobs.';
    state.pendingMilestoneBanner = message;
    state.pendingCues.push('milestone');
  } else if (building === 'temple' && !state.milestones.firstTemple) {
    state.milestones.firstTemple = true;
    message = 'A sacred temple rose above the town.';
    state.pendingMilestoneBanner = message;
    state.pendingCues.push('milestone');
  } else {
    state.pendingCues.push('build');
  }

  const updated = computeTownConditionsAndBudget(state, kit);
  state.townConditions = updated.conditions;
  state.budget = updated.budget;
  return { ok: true, cost: check.cost, message };
}

export function placeRoadLineAction(
  state: SimState,
  coords: TileCoord[],
  kit: ContentKit,
  nowMs: number
): BuildActionResult {
  const validTiles = coords.filter((c) => {
    const t = getTile(state.tiles, c.x, c.z);
    return t && t.terrain === 'land' && !t.road && !t.building;
  });

  if (validTiles.length === 0) {
    return { ok: false, reason: 'No open tiles', cost: 0 };
  }

  // Must connect to existing roads
  if (!isAdjacentToAnyRoad(state.tiles, validTiles)) {
    state.pendingCues.push('blocked');
    return { ok: false, reason: 'Roads must connect', cost: validTiles.length * kit.prices.road };
  }

  const cost = validTiles.length * kit.prices.road;
  if (state.fund < cost) {
    state.pendingCues.push('blocked');
    return { ok: false, reason: 'Not enough coins', cost };
  }

  saveUndo(state, 'Built road', nowMs);
  state.fund -= cost;
  for (const c of validTiles) {
    const t = getTile(state.tiles, c.x, c.z)!;
    t.road = true;
    t.zone = 'none';
    t.decor = 'none';
  }
  state.pendingCues.push('build');
  const updated = computeTownConditionsAndBudget(state, kit);
  state.townConditions = updated.conditions;
  state.budget = updated.budget;
  return { ok: true, cost };
}

export function paintZoneAction(
  state: SimState,
  coords: TileCoord[],
  zone: ZoneType,
  kit: ContentKit,
  nowMs: number
): BuildActionResult {
  const valid = coords.filter((c) => {
    const t = getTile(state.tiles, c.x, c.z);
    return t && t.terrain === 'land' && !t.road && !t.building && t.zone !== zone;
  });
  if (valid.length === 0) {
    return { ok: false, reason: 'No open tiles', cost: 0 };
  }
  const cost = valid.length * kit.prices.zone;
  if (state.fund < cost) {
    state.pendingCues.push('blocked');
    return { ok: false, reason: 'Not enough coins', cost };
  }
  saveUndo(state, `Zoned ${zone}`, nowMs);
  state.fund -= cost;
  for (const c of valid) {
    const t = getTile(state.tiles, c.x, c.z)!;
    t.zone = zone;
    if (t.decor === 'crop') t.decor = 'none';
  }
  state.pendingCues.push('build');
  return { ok: true, cost };
}

export function placeDecorAction(
  state: SimState,
  x: number,
  z: number,
  decor: DecorType,
  kit: ContentKit,
  nowMs: number
): BuildActionResult {
  const cost = decor === 'lantern' ? kit.prices.lantern : kit.prices.tree;
  const tile = getTile(state.tiles, x, z);
  if (!tile) return { ok: false, reason: 'Outside town', cost };
  if (tile.terrain !== 'land' || tile.road || tile.building) {
    state.pendingCues.push('blocked');
    return { ok: false, reason: 'Cannot place here', cost };
  }
  if (state.fund < cost) {
    state.pendingCues.push('blocked');
    return { ok: false, reason: 'Not enough coins', cost };
  }
  saveUndo(state, `Placed ${decor}`, nowMs);
  state.fund -= cost;
  tile.decor = decor;
  tile.localHappinessBonus = decor === 'lantern' ? 5 : 4;
  // Boost surrounding tiles slightly
  for (let dz = -2; dz <= 2; dz++) {
    for (let dx = -2; dx <= 2; dx++) {
      const nt = getTile(state.tiles, x + dx, z + dz);
      if (nt && nt.terrain === 'land') {
        nt.localHappinessBonus = Math.min(18, nt.localHappinessBonus + 2);
      }
    }
  }
  state.pendingCues.push('build');
  return { ok: true, cost };
}

export function bulldozeAction(
  state: SimState,
  coords: TileCoord[],
  kit: ContentKit,
  nowMs: number
): BuildActionResult {
  const removable = coords.filter((c) => {
    const t = getTile(state.tiles, c.x, c.z);
    return t && t.terrain === 'land' && (t.building || t.road || t.zone !== 'none' || t.decor !== 'none');
  });
  if (removable.length === 0) return { ok: false, reason: 'Nothing to clear', cost: 0 };
  const cost = removable.length * kit.prices.bulldoze;
  if (state.fund < cost) {
    state.pendingCues.push('blocked');
    return { ok: false, reason: 'Not enough coins', cost };
  }
  saveUndo(state, 'Bulldozed', nowMs);
  state.fund -= cost;
  for (const c of removable) {
    const t = getTile(state.tiles, c.x, c.z)!;
    t.building = null;
    t.road = false;
    t.zone = 'none';
    t.decor = 'none';
    t.familyId = null;
    t.wealthTier = null;
    t.localHappinessBonus = 0;
  }
  state.pendingCues.push('build');
  const updated = computeTownConditionsAndBudget(state, kit);
  state.townConditions = updated.conditions;
  state.budget = updated.budget;
  return { ok: true, cost };
}

export function undoLastBuildAction(state: SimState, kit: ContentKit): boolean {
  if (!state.undoSnapshot) return false;
  state.tiles = cloneTiles(state.undoSnapshot.tiles);
  state.fund = state.undoSnapshot.fund;
  state.undoSnapshot = null;
  const updated = computeTownConditionsAndBudget(state, kit);
  state.townConditions = updated.conditions;
  state.budget = updated.budget;
  state.pendingCues.push('build');
  return true;
}

export function growZonesIfNeeded(state: SimState, rng: SeededRng, kit: ContentKit): void {
  const alive = state.people.filter((p) => p.alive && !p.leftTown);
  const existingHomes = state.tiles.filter(
    (t) => t.building === 'house_small' || t.building === 'house_medium' || t.building === 'house_large'
  );
  const occupiedFamilyIds = new Set(existingHomes.map((h) => h.familyId).filter(Boolean));

  // Build home for any family lacking a house if an open homes-zoned tile near a road exists
  for (const p of alive) {
    if (occupiedFamilyIds.has(p.familyId)) continue;
    const candidates = state.tiles.filter(
      (t) =>
        t.terrain === 'land' &&
        t.zone === 'homes' &&
        !t.building &&
        !t.road &&
        hasAdjacentRoad(state.tiles, t.x, t.z)
    );
    if (candidates.length === 0) break;
    const chosen = rng.pick(candidates);
    chosen.building = houseTypeForWealth(p.wealthTier);
    chosen.decor = 'none';
    chosen.familyId = p.familyId;
    chosen.wealthTier = p.wealthTier;
    occupiedFamilyIds.add(p.familyId);
    for (const member of alive) {
      if (member.familyId === p.familyId) {
        member.homeTile = { x: chosen.x, z: chosen.z };
      }
    }
  }

  // Grow workplaces in work zones if population grows
  const workBuildings = state.tiles.filter(
    (t) => t.building === 'workshop' || t.building === 'market'
  ).length;
  if (alive.length > workBuildings * 6) {
    const workSpots = state.tiles.filter(
      (t) =>
        t.terrain === 'land' &&
        t.zone === 'work' &&
        !t.building &&
        !t.road &&
        hasAdjacentRoad(state.tiles, t.x, t.z)
    );
    if (workSpots.length > 0) {
      const spot = rng.pick(workSpots);
      spot.building = 'workshop';
      spot.decor = 'none';
      const updated = computeTownConditionsAndBudget(state, kit);
      state.townConditions = updated.conditions;
      state.budget = updated.budget;
    }
  }
}
