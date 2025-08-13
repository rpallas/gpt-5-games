import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { GameView } from './components/GameView'

function App() {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [status, setStatus] = useState<'running' | 'won' | 'dead'>('running')
  const [time, setTime] = useState<number | null>(null)

  const callbacks = useMemo(
    () => ({
      onGameOver: (t: number) => {
        setStatus('dead')
        setTime(t)
      },
      onLevelComplete: (t: number) => {
        setStatus('won')
        setTime(t)
      },
      onRestart: () => {
        setStatus('running')
        setTime(null)
      },
    }),
    [],
  )

  useEffect(() => {
    // no-op just to reference containerRef so React keeps it stable
    void containerRef.current
  }, [])

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative' }}>
      <GameView callbacks={callbacks} />
      <div style={{ position: 'absolute', top: 12, left: 12, color: 'white', fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif', textShadow: '0 2px 6px rgba(0,0,0,0.6)' }}>
        <div>2D Side-Scrolling Platformer</div>
        {status !== 'running' && (
          <div style={{ marginTop: 8 }}>
            {status === 'won' ? 'Level Complete!' : 'Game Over'}{time != null ? ` in ${time.toFixed(2)}s` : ''}
          </div>
        )}
        <div style={{ opacity: 0.9, marginTop: 8 }}>Controls: Arrow Keys/WASD to move, Space to jump. R to restart.</div>
      </div>
    </div>
  )
}

export default App
