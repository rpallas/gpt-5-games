import React from 'react';
import type { GameState, Position } from '../types';

const EMOJI: Record<string, string> = {
  house: '🏠',
  farm: '🌾',
  powerPlant: '⚡',
  factory: '🏭',
  park: '🌳',
  school: '🏫',
};

interface MapGridProps {
  state: GameState;
  onPlace: (pos: Position) => void;
  selectedKind: string | null;
}

export function MapGrid({ state, onPlace, selectedKind }: MapGridProps): React.JSX.Element {
  const { width, height, tiles } = state.map;
  const buildingById = new Map(state.buildings.map((b) => [b.id, b] as const));
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);

  return (
    <div className="map" style={{
      display: 'grid',
      gridTemplateColumns: `repeat(${width}, 40px)`,
      gridTemplateRows: `repeat(${height}, 40px)`,
      gap: '4px',
    }}>
      {tiles.map((id, idx) => {
        const x = idx % width;
        const y = Math.floor(idx / width);
        const building = id ? buildingById.get(id) : undefined;
        const showGhost = !building && selectedKind && hoverIdx === idx;
        const emoji = building
          ? EMOJI[building.kind] ?? '❓'
          : showGhost
            ? (EMOJI[selectedKind] ?? '·')
            : '';
        return (
          <button
            key={idx}
            className={`tile ${building ? 'occupied' : 'empty'}`}
            onClick={() => onPlace({ x, y })}
            onMouseEnter={() => setHoverIdx(idx)}
            onMouseLeave={() => setHoverIdx((cur) => (cur === idx ? null : cur))}
            title={building ? building.kind : (selectedKind ? `Place ${selectedKind}` : 'Empty')}
            style={{ width: 40, height: 40, textAlign: 'center', position: 'relative', fontSize: 20 }}
          >
            <span style={{
              opacity: building ? 1 : (showGhost ? 0.35 : 0),
              display: 'inline-block',
              lineHeight: '40px',
              width: '100%',
              height: '100%'
            }}>
              {emoji}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default MapGrid;



