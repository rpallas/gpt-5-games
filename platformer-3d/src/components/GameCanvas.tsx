import { useEffect, useRef } from 'react'
import { Engine } from '@babylonjs/core/Engines/engine'
import type { GameCallbacks, GameHandle } from '../game/createGame'
import { createGame } from '../game/createGame'

export interface GameCanvasProps {
  callbacks: GameCallbacks
}

export function GameCanvas({ callbacks }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const gameHandleRef = useRef<GameHandle | null>(null)
  const engineRef = useRef<Engine | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true })
    engineRef.current = engine

    const handle = createGame(engine, canvas, callbacks)
    gameHandleRef.current = handle

    const onResize = () => {
      engine.resize()
    }
    window.addEventListener('resize', onResize)

    return () => {
      window.removeEventListener('resize', onResize)
      gameHandleRef.current?.dispose()
      engineRef.current?.dispose()
      gameHandleRef.current = null
      engineRef.current = null
    }
  }, [callbacks])

  return (
    <canvas
      ref={canvasRef}
      id="game-canvas"
      style={{ width: '100%', height: '100%', display: 'block' }}
    />
  )
}

export default GameCanvas


