import { useCallback, useMemo, useState } from 'react'
import './App.css'
import { GameCanvas } from './components/GameCanvas'
import type { GameCallbacks } from './game/createGame'

function App() {
  const [status, setStatus] = useState<'running' | 'won' | 'dead'>('running')
  const [time, setTime] = useState<number | null>(null)
  const [countdown, setCountdown] = useState<number>(2)

  const onGameOver = useCallback((t: number) => {
    setStatus('dead')
    setTime(t)
  }, [])

  const onLapComplete = useCallback((t: number) => {
    setStatus('won')
    setTime(t)
  }, [])

  const onCountdown = useCallback((t: number) => {
    setCountdown(t)
    if (t > 0) setStatus('running')
  }, [])

  const onRestart = useCallback(() => {
    setStatus('running')
    setTime(null)
    setCountdown(2)
  }, [])

  const callbacks = useMemo<GameCallbacks>(() => ({ onGameOver, onLapComplete, onCountdown, onRestart }), [onGameOver, onLapComplete, onCountdown, onRestart])

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative', overflow: 'hidden', background: '#02020a' }}>
      <GameCanvas callbacks={callbacks} />
      <div style={{ position: 'absolute', top: 12, left: 12, color: 'white', fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif' }}>
        <div>3D Platformer Runner</div>
        {status !== 'running' && (
          <div style={{ marginTop: 8 }}>
            {status === 'won' ? 'Finished!' : 'Game Over'}{time != null ? ` in ${time.toFixed(2)}s` : ''}
          </div>
        )}
        <div style={{ opacity: 0.8, marginTop: 8 }}>Controls: WASD / Arrow Keys. Jump: W / ArrowUp</div>
        <div style={{ opacity: 0.8, marginTop: 4 }}>Restart: R</div>
        {countdown > 0 && (
          <div style={{ marginTop: 8 }}>Starting in {Math.ceil(countdown)}</div>
        )}
      </div>
    </div>
  )
}

export default App
