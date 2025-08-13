import React, { useEffect, useMemo, useRef, useState } from 'react';
import './App.css';
import { BuildMenu } from './components/BuildMenu';
import { HUD } from './components/HUD';
import { Log } from './components/Log';
import { PhaserMap } from './components/PhaserMap';
import { GAME_CONFIG, buyBuilding, createInitialState, placeBuilding, serialize, tick } from './gameLogic';
import type { BuildingKind, Difficulty, GameState } from './types';

function App(): React.JSX.Element {
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [state, setState] = useState<GameState>(() => createInitialState(difficulty));
  const [running, setRunning] = useState<boolean>(true);
  const [selectedKind, setSelectedKind] = useState<BuildingKind | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!running) {
      if (timer.current) window.clearInterval(timer.current);
      timer.current = null;
      return;
    }
    timer.current = window.setInterval(() => {
      setState((s) => tick(s));
    }, GAME_CONFIG.tickMs);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [running]);

  useEffect(() => {
    // autosave
    try {
      const data = JSON.stringify(serialize(state));
      localStorage.setItem('city-builder-save', data);
    } catch {
      // ignore storage errors
    }
  }, [state]);

  const handleBuy = (kind: BuildingKind) => {
    setState((s) => {
      const result = buyBuilding(s, kind);
      if (!result.ok) {
        return { ...s, messages: [...s.messages, `Cannot buy: ${result.error}`] };
      }
      return result.state;
    });
  };

  const handlePlace = (x: number, y: number) => {
    if (!selectedKind) return;
    setState((s) => {
      // Place the most recent unplaced building of that kind
      const candidate = [...s.buildings].reverse().find((b) => b.kind === selectedKind && !b.position);
      if (!candidate) return { ...s, messages: [...s.messages, `No ${selectedKind} to place. Buy first.`] };
      return placeBuilding(s, candidate.id, { x, y });
    });
  };

  const buildingCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of state.buildings) {
      map.set(b.kind, (map.get(b.kind) ?? 0) + 1);
    }
    return Array.from(map.entries());
  }, [state.buildings]);

  return (
    <div className="app">
      <header>
        <h1>City Builder</h1>
        <div className="controls">
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
            <option value="easy">Easy</option>
            <option value="normal">Normal</option>
            <option value="hard">Hard</option>
          </select>
          <button onClick={() => setRunning((r) => !r)}>{running ? 'Pause' : 'Resume'}</button>
          <button onClick={() => setState(createInitialState(difficulty))}>New Game</button>
        </div>
      </header>
      <HUD state={state} />
      <main className="layout">
        <section className="left">
          <BuildMenu onBuy={handleBuy} selectedKind={selectedKind} onSelect={setSelectedKind} />
          <div className="built">
            <h3>City</h3>
            <ul>
              {buildingCounts.map(([kind, count]) => (
                <li key={kind}>{kind}: {count}</li>
              ))}
            </ul>
          </div>
        </section>
        <section className="right">
          <div style={{ marginBottom: '1rem' }}>
            <h3>Map</h3>
            {/* Swap MapGrid with PhaserMap for Phaser rendering */}
            <PhaserMap state={state} onPlace={(pos) => handlePlace(pos.x, pos.y)} selectedKind={selectedKind} />
          </div>
          <Log messages={state.messages} />
        </section>
      </main>
      <footer>
        <small>Autosaves locally. v0.1</small>
      </footer>
    </div>
  );
}

export default App;
