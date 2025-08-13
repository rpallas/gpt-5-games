export type ResourceType = 'money' | 'food' | 'power';

export interface Resources {
  money: number;
  food: number;
  power: number;
}

export type BuildingKind =
  | 'house'
  | 'farm'
  | 'powerPlant'
  | 'factory'
  | 'park'
  | 'school';

export interface BuildingDefinition {
  kind: BuildingKind;
  name: string;
  cost: Resources;
  upkeep: Resources; // negative numbers represent consumption per tick
  provides: Partial<Resources>; // positive numbers represent production per tick
  housing?: number; // how many people it can house
}

export interface BuildingInstance {
  id: string;
  kind: BuildingKind;
  placedAtTick: number;
  position?: Position;
}

export interface CityStats {
  population: number;
  happiness: number; // 0..100
  capacity: number; // housing capacity
}

export interface EventDefinition {
  id: string;
  name: string;
  description: string;
  // Probability weight evaluated each tick. Higher means more likely.
  weight: (state: GameState) => number;
  // Apply effects when the event fires
  apply: (state: GameState) => GameState;
}

export interface GameConfig {
  tickMs: number;
}

export interface GameState {
  tick: number;
  resources: Resources;
  buildings: BuildingInstance[];
  stats: CityStats;
  messages: string[];
  map: MapGrid;
  difficulty: Difficulty;
}

export type PurchaseResult =
  | {
      ok: true;
      state: GameState;
    }
  | {
      ok: false;
      error: string;
      state: GameState;
    };

export interface BuildingCatalog {
  [kind: string]: BuildingDefinition;
}

export interface SerializedStateV1 extends GameState {
  version: 1;
}

export type SerializedState = SerializedStateV1;

export interface Position {
  x: number;
  y: number;
}

export interface MapGrid {
  width: number;
  height: number;
  // row-major building ids (or null for empty)
  tiles: (string | null)[];
}

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface DifficultySettings {
  startingResources: Resources;
  baseIncomePerTick: Resources;
  costMultiplier: number;
  upkeepMultiplier: number;
  providesMultiplier: number;
  eventChance: number;
  resourceFloors: Resources;
  growthBonus: number;
}


