import type { BuildingCatalog, BuildingDefinition, BuildingInstance, BuildingKind, EventDefinition, GameConfig, GameState, PurchaseResult, Resources, SerializedState } from './types';

export const GAME_CONFIG: GameConfig = {
  tickMs: 1000,
};

export const initialResources: Resources = {
  money: 100,
  food: 20,
  power: 10,
};

export const buildingCatalog: BuildingCatalog = {
  house: {
    kind: 'house',
    name: 'House',
    cost: { money: 20, food: 0, power: 0 },
    upkeep: { money: -1, food: -1, power: -1 },
    provides: {},
    housing: 4,
  },
  farm: {
    kind: 'farm',
    name: 'Farm',
    cost: { money: 15, food: 0, power: 0 },
    upkeep: { money: -1, food: 0, power: -1 },
    provides: { food: 3 },
  },
  powerPlant: {
    kind: 'powerPlant',
    name: 'Power Plant',
    cost: { money: 30, food: 0, power: 0 },
    upkeep: { money: -2, food: 0, power: 0 },
    provides: { power: 5 },
  },
  factory: {
    kind: 'factory',
    name: 'Factory',
    cost: { money: 40, food: 0, power: 0 },
    upkeep: { money: -3, food: -1, power: -3 },
    provides: { money: 6 },
  },
  park: {
    kind: 'park',
    name: 'Park',
    cost: { money: 10, food: 0, power: 0 },
    upkeep: { money: -1, food: 0, power: 0 },
    provides: {},
  },
  school: {
    kind: 'school',
    name: 'School',
    cost: { money: 25, food: 0, power: 0 },
    upkeep: { money: -2, food: 0, power: -1 },
    provides: {},
  },
};

export function createInitialState(): GameState {
  return {
    tick: 0,
    resources: { ...initialResources },
    buildings: [],
    stats: {
      population: 5,
      happiness: 70,
      capacity: 0,
    },
    messages: ['Welcome, Mayor! Build your city.'],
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

function sumBuildingEffects(buildings: BuildingInstance[]): { provides: Resources; upkeep: Resources; capacity: number } {
  let provides: Resources = { money: 0, food: 0, power: 0 };
  let upkeep: Resources = { money: 0, food: 0, power: 0 };
  let capacity = 0;
  for (const b of buildings) {
    const def = buildingCatalog[b.kind];
    provides = addResources(provides, def.provides);
    upkeep = addResources(upkeep, def.upkeep);
    capacity += def.housing ?? 0;
  }
  return { provides, upkeep, capacity };
}

function computePopulationDelta(state: GameState): number {
  const hasFoodSurplus = state.resources.food > 0;
  const hasPower = state.resources.power > 0;
  const availableHousing = Math.max(0, state.stats.capacity - state.stats.population);
  let growth = 0;
  if (hasFoodSurplus && hasPower) {
    growth = Math.min(availableHousing, 1 + Math.floor(state.stats.happiness / 50));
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

  const resourceDelta: Resources = {
    money: provides.money + upkeep.money, // upkeep has negatives baked in
    food: provides.food + upkeep.food,
    power: provides.power + upkeep.power,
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
  if (Math.random() < 0.35) {
    const ev = chooseWeighted(events, (e) => e.weight(next));
    if (ev) {
      next = ev.apply(next);
    }
  }

  // Prevent negative resources from spiraling too low
  next.resources.money = Math.max(-50, next.resources.money);
  next.resources.food = Math.max(-10, next.resources.food);
  next.resources.power = Math.max(-10, next.resources.power);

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


