import { useEffect, useRef } from 'react'
import Phaser from 'phaser'
import { PlatformerScene } from '../game/PlatformerScene'

export interface GameCallbacks {
  onGameOver?: (timeSeconds: number) => void
  onLevelComplete?: (timeSeconds: number) => void
  onRestart?: () => void
}

interface Props {
  callbacks?: GameCallbacks
}

export function GameView({ callbacks }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const gameRef = useRef<Phaser.Game | null>(null)

  useEffect(() => {
    if (!containerRef.current || gameRef.current) return

    const scene = new PlatformerScene(callbacks)
    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      width: window.innerWidth,
      height: window.innerHeight,
      parent: containerRef.current,
      backgroundColor: '#74b9ff',
      pixelArt: true,
      physics: {
        default: 'arcade',
        arcade: {
          gravity: { x: 0, y: 1400 },
          debug: false,
        },
      },
      scene: [scene],
    }

    const game = new Phaser.Game(config)
    gameRef.current = game

    const onResize = () => {
      game.scale.resize(window.innerWidth, window.innerHeight)
    }
    window.addEventListener('resize', onResize)

    return () => {
      window.removeEventListener('resize', onResize)
      game.destroy(true)
      gameRef.current = null
    }
  }, [callbacks])

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
}
