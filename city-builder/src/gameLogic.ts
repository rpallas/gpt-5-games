import type { BuildingCatalog, BuildingDefinition, BuildingInstance, BuildingKind, Difficulty, DifficultySettings, EventDefinition, GameConfig, GameState, MapGrid, Position, PurchaseResult, Resources, SerializedState } from './types';

export const GAME_CONFIG: GameConfig = {
  tickMs: 1000,
};

const DIFFICULTY_PRESETS: Record<Difficulty, DifficultySettings> = {
  easy: {
    startingResources: { money: 300, food: 60, power: 40 },
    baseIncomePerTick: { money: 3, food: 0, power: 0 },
    costMultiplier: 0.8,
    upkeepMultiplier: 0.8,
    providesMultiplier: 1.1,
    eventChance: 0.25,
    resourceFloors: { money: -25, food: -5, power: -5 },
    growthBonus: 1,
  },
  normal: {
    startingResources: { money: 250, food: 40, power: 25 },
    baseIncomePerTick: { money: 2, food: 0, power: 0 },
    costMultiplier: 1,
    upkeepMultiplier: 1,
    providesMultiplier: 1,
    eventChance: 0.35,
    resourceFloors: { money: -50, food: -10, power: -10 },
    growthBonus: 0,
  },
  hard: {
    startingResources: { money: 200, food: 30, power: 20 },
    baseIncomePerTick: { money: 1, food: 0, power: 0 },
    costMultiplier: 1.2,
    upkeepMultiplier: 1.2,
    providesMultiplier: 0.9,
    eventChance: 0.45,
    resourceFloors: { money: -80, food: -15, power: -15 },
    growthBonus: -1,
  },
};

export const buildingCatalog: BuildingCatalog = {
  house: {
    kind: 'house',
    name: 'House',
    cost: { money: 15, food: 0, power: 0 },
    upkeep: { money: -1, food: 0, power: 0 },
    provides: {},
    housing: 4,
  },
  farm: {
    kind: 'farm',
    name: 'Farm',
    cost: { money: 12, food: 0, power: 0 },
    upkeep: { money: -1, food: 0, power: 0 },
    provides: { food: 4 },
  },
  powerPlant: {
    kind: 'powerPlant',
    name: 'Power Plant',
    cost: { money: 20, food: 0, power: 0 },
    upkeep: { money: -1, food: 0, power: 0 },
    provides: { power: 6 },
  },
  factory: {
    kind: 'factory',
    name: 'Factory',
    cost: { money: 25, food: 0, power: 0 },
    upkeep: { money: -1, food: 0, power: -1 },
    provides: { money: 6 },
  },
  park: {
    kind: 'park',
    name: 'Park',
    cost: { money: 8, food: 0, power: 0 },
    upkeep: { money: -1, food: 0, power: 0 },
    provides: {},
  },
  school: {
    kind: 'school',
    name: 'School',
    cost: { money: 20, food: 0, power: 0 },
    upkeep: { money: -1, food: 0, power: -1 },
    provides: {},
  },
};

function createEmptyMap(width: number, height: number): MapGrid {
  return { width, height, tiles: new Array(width * height).fill(null) };
}

export function createInitialState(difficulty: Difficulty = 'normal'): GameState {
  const d = DIFFICULTY_PRESETS[difficulty];
  return {
    tick: 0,
    resources: { ...d.startingResources },
    buildings: [],
    stats: {
      population: 5,
      happiness: 70,
      capacity: 0,
    },
    messages: ['Welcome, Mayor! Build your city.'],
    map: createEmptyMap(10, 8),
    difficulty,
  };
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function canAfford(resources: Resources, cost: Resources): boolean {
  return resources.money >= cost.money && resources.food >= cost.food && resources.power >= cost.power;
}

export function addResources(target: Resources, delta: Partial<Resources>): Resources {
  return {
    money: target.money + (delta.money ?? 0),
    food: target.food + (delta.food ?? 0),
    power: target.power + (delta.power ?? 0),
  };
}

export function buyBuilding(state: GameState, kind: BuildingKind): PurchaseResult {
  const def: BuildingDefinition | undefined = buildingCatalog[kind];
  if (!def) {
    return { ok: false, error: 'Unknown building', state };
  }
  if (!canAfford(state.resources, def.cost)) {
    return { ok: false, error: 'Not enough resources', state };
  }
  const nextResources = addResources(state.resources, {
    money: -def.cost.money,
    food: -def.cost.food,
    power: -def.cost.power,
  });
  const newBuilding: BuildingInstance = {
    id: `${kind}-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`,
    kind,
    placedAtTick: state.tick,
  };
  const capacityIncrease = def.housing ?? 0;
  const nextState: GameState = {
    ...state,
    resources: nextResources,
    buildings: [...state.buildings, newBuilding],
    stats: {
      ...state.stats,
      capacity: state.stats.capacity + capacityIncrease,
    },
    messages: [...state.messages, `Built ${def.name}`],
  };
  return { ok: true, state: nextState };
}

function indexForPosition(map: MapGrid, pos: Position): number {
  return pos.y * map.width + pos.x;
}

export function canPlaceAt(map: MapGrid, pos: Position): boolean {
  if (pos.x < 0 || pos.y < 0 || pos.x >= map.width || pos.y >= map.height) return false;
  const idx = indexForPosition(map, pos);
  return map.tiles[idx] === null;
}

export function placeBuilding(state: GameState, buildingId: string, pos: Position): GameState {
  if (!canPlaceAt(state.map, pos)) {
    return { ...state, messages: [...state.messages, 'Cannot place there.'] };
  }
  const idx = indexForPosition(state.map, pos);
  const bIndex = state.buildings.findIndex((b) => b.id === buildingId);
  if (bIndex === -1) return state;
  const placed: BuildingInstance = { ...state.buildings[bIndex], position: pos };
  const newBuildings = state.buildings.slice();
  newBuildings[bIndex] = placed;
  const newTiles = state.map.tiles.slice();
  newTiles[idx] = buildingId;
  return {
    ...state,
    buildings: newBuildings,
    map: { ...state.map, tiles: newTiles },
    messages: [...state.messages, `Placed ${placed.kind} at (${pos.x},${pos.y})`],
  };
}

function sumBuildingEffects(buildings: BuildingInstance[]): { provides: Resources; upkeep: Resources; capacity: number } {
  let provides: Resources = { money: 0, food: 0, power: 0 };
  let upkeep: Resources = { money: 0, food: 0, power: 0 };
  let capacity = 0;
  for (const b of buildings) {
    if (!b.position) continue;
    const def = buildingCatalog[b.kind];
    provides = addResources(provides, def.provides);
    upkeep = addResources(upkeep, def.upkeep);
    capacity += def.housing ?? 0;
  }
  return { provides, upkeep, capacity };
}

function computePopulationDelta(state: GameState): number {
  const hasFoodSurplus = state.resources.food >= 0;
  const hasPower = state.resources.power >= 0;
  const availableHousing = Math.max(0, state.stats.capacity - state.stats.population);
  let growth = 0;
  if (hasFoodSurplus && hasPower) {
    const diffBonus = DIFFICULTY_PRESETS[state.difficulty].growthBonus;
    growth = Math.min(availableHousing, 1 + Math.floor(state.stats.happiness / 50) + diffBonus);
  } else if (!hasFoodSurplus) {
    growth = -1; // starvation
  }
  return growth;
}

const events: EventDefinition[] = [
  {
    id: 'festival',
    name: 'Town Festival',
    description: 'Citizens celebrate! Happiness rises, but it costs money.',
    weight: (s) => (s.stats.happiness < 90 ? 2 : 0.5),
    apply: (s) => ({
      ...s,
      resources: addResources(s.resources, { money: -5 }),
      stats: { ...s.stats, happiness: clamp(s.stats.happiness + 10, 0, 100) },
      messages: [...s.messages, 'Event: Town Festival! +10 happiness, -5 money'],
    }),
  },
  {
    id: 'powerOutage',
    name: 'Power Outage',
    description: 'A brief outage reduces power temporarily.',
    weight: (s) => (s.resources.power < 5 ? 3 : 1),
    apply: (s) => ({
      ...s,
      resources: addResources(s.resources, { power: -3 }),
      messages: [...s.messages, 'Event: Power Outage! -3 power'],
    }),
  },
  {
    id: 'grant',
    name: 'Government Grant',
    description: 'You receive a grant for development.',
    weight: () => 0.5,
    apply: (s) => ({
      ...s,
      resources: addResources(s.resources, { money: 10 }),
      messages: [...s.messages, 'Event: Government Grant! +10 money'],
    }),
  },
];

function chooseWeighted<T>(items: T[], weight: (t: T) => number): T | undefined {
  const weights = items.map(weight);
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return undefined;
  const r = Math.random() * total;
  let acc = 0;
  for (let i = 0; i < items.length; i++) {
    acc += weights[i];
    if (r <= acc) return items[i];
  }
  return items[items.length - 1];
}

export function tick(state: GameState): GameState {
  const { provides, upkeep, capacity } = sumBuildingEffects(state.buildings);

  const baseIncome: Resources = DIFFICULTY_PRESETS[state.difficulty].baseIncomePerTick;
  const resourceDelta: Resources = {
    money: provides.money + upkeep.money + baseIncome.money,
    food: provides.food + upkeep.food + baseIncome.food,
    power: provides.power + upkeep.power + baseIncome.power,
  };

  let next: GameState = {
    ...state,
    tick: state.tick + 1,
    resources: addResources(state.resources, resourceDelta),
    stats: { ...state.stats, capacity },
  };

  // Population dynamics
  const deltaPop = computePopulationDelta(next);
  next = {
    ...next,
    stats: {
      ...next.stats,
      population: clamp(next.stats.population + deltaPop, 0, next.stats.capacity),
      happiness: clamp(next.stats.happiness + (deltaPop > 0 ? 1 : deltaPop < 0 ? -2 : 0), 0, 100),
    },
  };

  // Random event with small chance each tick
  if (Math.random() < DIFFICULTY_PRESETS[state.difficulty].eventChance) {
    const ev = chooseWeighted(events, (e) => e.weight(next));
    if (ev) {
      next = ev.apply(next);
    }
  }

  // Prevent negative resources from spiraling too low
  const floors = DIFFICULTY_PRESETS[state.difficulty].resourceFloors;
  next.resources.money = Math.max(floors.money, next.resources.money);
  next.resources.food = Math.max(floors.food, next.resources.food);
  next.resources.power = Math.max(floors.power, next.resources.power);

  return next;
}

export function serialize(state: GameState): SerializedState {
  return { ...state, version: 1 };
}

export function deserialize(data: unknown): GameState | null {
  try {
    const s = data as SerializedState;
    if ((s as SerializedState).version !== 1) return null;
    return { ...s };
  } catch {
    return null;
  }
}


