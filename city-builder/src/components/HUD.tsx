import React from 'react';
import type { GameState } from '../types';

interface HUDProps {
  state: GameState;
}

export function HUD({ state }: HUDProps): React.JSX.Element {
  const { resources, stats, tick } = state;
  return (
    <div className="hud">
      <div>Tick: {tick}</div>
      <div>Population: {stats.population} / {stats.capacity}</div>
      <div>Happiness: {stats.happiness}</div>
      <div>Money: {resources.money}</div>
      <div>Food: {resources.food}</div>
      <div>Power: {resources.power}</div>
    </div>
  );
}

export default HUD;


