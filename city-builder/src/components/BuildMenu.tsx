import React from 'react';
import type { BuildingDefinition, BuildingKind } from '../types';
import { buildingCatalog } from '../gameLogic';
import type { Difficulty } from '../types';

interface BuildMenuProps {
  onBuy: (kind: BuildingKind) => void;
  selectedKind: BuildingKind | null;
  onSelect: (kind: BuildingKind | null) => void;
  difficulty?: Difficulty;
}

export function BuildMenu({ onBuy, selectedKind, onSelect }: BuildMenuProps): React.JSX.Element {
  const entries: BuildingDefinition[] = Object.values(buildingCatalog);
  return (
    <div className="build-menu">
      <h3>Build</h3>
      <div className="build-grid">
        {entries.map((b) => (
          <button key={b.kind} className={`build-item ${selectedKind === b.kind ? 'selected' : ''}`} onClick={() => onSelect(selectedKind === b.kind ? null : b.kind)}>
            <div className="name">{b.name}</div>
            <div className="cost">Cost: ${b.cost.money} F:{b.cost.food} P:{b.cost.power}</div>
            {b.housing ? <div className="housing">Housing: {b.housing}</div> : null}
            {Object.keys(b.provides).length ? (
              <div className="provides">Provides: {b.provides.money ?? 0}💰 {b.provides.food ?? 0}🥕 {b.provides.power ?? 0}⚡</div>
            ) : null}
          </button>
        ))}
      </div>
      <div style={{ marginTop: '0.5rem' }}>
        {selectedKind ? (
          <button onClick={() => onBuy(selectedKind)}>Buy {selectedKind}</button>
        ) : (
          <span>Select a building, then click a map tile to place. Buying reserves one to place.</span>
        )}
      </div>
    </div>
  );
}

export default BuildMenu;


