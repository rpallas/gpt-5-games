import React, { useEffect, useMemo, useRef, useState } from 'react';
import './App.css';
import { BuildMenu } from './components/BuildMenu';
import { HUD } from './components/HUD';
import { Log } from './components/Log';
import { GAME_CONFIG, buyBuilding, createInitialState, serialize, tick } from './gameLogic';
import type { BuildingKind, GameState } from './types';

function App(): React.JSX.Element {
  const [state, setState] = useState<GameState>(() => createInitialState());
  const [running, setRunning] = useState<boolean>(true);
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

  const handleBuild = (kind: BuildingKind) => {
    setState((s) => {
      const result = buyBuilding(s, kind);
      if (!result.ok) {
        return { ...s, messages: [...s.messages, `Cannot build: ${result.error}`] };
      }
      return result.state;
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
          <button onClick={() => setRunning((r) => !r)}>{running ? 'Pause' : 'Resume'}</button>
          <button onClick={() => setState(createInitialState())}>New Game</button>
        </div>
      </header>
      <HUD state={state} />
      <main className="layout">
        <section className="left">
          <BuildMenu onBuild={handleBuild} />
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
