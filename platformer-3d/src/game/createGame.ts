import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Ray } from '@babylonjs/core/Culling/ray'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { PhysicsImpostor } from '@babylonjs/core/Physics/physicsImpostor'
import '@babylonjs/core/Physics/physicsEngineComponent'
import { CannonJSPlugin } from '@babylonjs/core/Physics/Plugins/cannonJSPlugin'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import * as CANNON from 'cannon-es'

export interface GameCallbacks {
  onGameOver?: (timeSeconds: number) => void
  onLapComplete?: (timeSeconds: number) => void
  onCountdown?: (remainingSeconds: number) => void
  onRestart?: () => void
}

export interface GameHandle {
  dispose: () => void
}

export function createGame(engine: Engine, canvas: HTMLCanvasElement, callbacks: GameCallbacks): GameHandle {
  const scene = new Scene(engine)
  scene.clearColor = new Color3(0.02, 0.02, 0.05).toColor4(1)

  // Physics
  const physicsPlugin = new CannonJSPlugin(true, 10, CANNON)
  scene.enablePhysics(new Vector3(0, -9.81, 0), physicsPlugin)

  // Camera (stable third-person, independent of player rotation)
  const camera = new UniversalCamera('runnerCamera', new Vector3(0, 3.5, -10), scene)
  camera.inputs.removeByType('FreeCameraKeyboardMoveInput')
  camera.inputs.removeByType('FreeCameraMouseInput')
  camera.attachControl(canvas, true)

  // Lights
  const hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene)
  hemi.intensity = 0.9

  // Ground/track
  const trackMaterial = new StandardMaterial('trackMat', scene)
  trackMaterial.diffuseColor = new Color3(0.15, 0.15, 0.18)

  const track = MeshBuilder.CreateGround('track', { width: 6, height: 200, subdivisions: 2 }, scene)
  track.position.z = 100
  track.material = trackMaterial
  track.physicsImpostor = new PhysicsImpostor(track, PhysicsImpostor.BoxImpostor, { mass: 0, friction: 0.55, restitution: 0.22 }, scene)

  // Player
  const playerMaterial = new StandardMaterial('playerMat', scene)
  playerMaterial.diffuseColor = new Color3(0.2, 0.6, 1)
  const player = MeshBuilder.CreateSphere('player', { diameter: 1 }, scene)
  player.position = new Vector3(0, 1, 0)
  player.material = playerMaterial
  player.physicsImpostor = new PhysicsImpostor(player, PhysicsImpostor.SphereImpostor, { mass: 1, friction: 0.12, restitution: 0.8 }, scene)
  const PLAYER_RADIUS = 0.5

  // Initial look forward
  camera.setTarget(new Vector3(0, 1.5, 8))

  // Side rails to keep on track
  const railMat = new StandardMaterial('railMat', scene)
  railMat.diffuseColor = new Color3(0.4, 0.4, 0.45)
  const leftRail = MeshBuilder.CreateBox('leftRail', { width: 0.2, height: 1, depth: 200 }, scene)
  leftRail.position = new Vector3(-3.1, 0.5, 100)
  leftRail.material = railMat
  leftRail.physicsImpostor = new PhysicsImpostor(leftRail, PhysicsImpostor.BoxImpostor, { mass: 0, restitution: 0.9 }, scene)
  const rightRail = leftRail.clone('rightRail')
  rightRail.position.x = 3.1
  rightRail.physicsImpostor = new PhysicsImpostor(rightRail, PhysicsImpostor.BoxImpostor, { mass: 0, restitution: 0.9 }, scene)

  // Hazards: moving boxes across the track
  const hazards: { mesh: Mesh; speed: number; rangeX: [number, number]; baseX: number }[] = []
  const hazardMat = new StandardMaterial('hazard', scene)
  hazardMat.diffuseColor = new Color3(1, 0.2, 0.2)
  for (let i = 0; i < 12; i += 1) {
    const z = 30 + i * 15
    const mesh = MeshBuilder.CreateBox(`hazard_${i}`, { width: 0.9, height: 0.9, depth: 0.9 }, scene)
    mesh.position = new Vector3(-2.5 + (i % 2), 0.4, z)
    mesh.material = hazardMat
    mesh.physicsImpostor = new PhysicsImpostor(mesh, PhysicsImpostor.BoxImpostor, { mass: 0 }, scene)
    hazards.push({ mesh, speed: 0.75 + (i % 3) * 0.5, rangeX: [-2.6, 2.6], baseX: mesh.position.x })
  }

  // Finish line
  const finish = MeshBuilder.CreateBox('finish', { width: 6, height: 0.1, depth: 0.1 }, scene)
  finish.position = new Vector3(0, 0.05, 195)
  const finishMat = new StandardMaterial('finishMat', scene)
  finishMat.diffuseColor = new Color3(0.9, 0.9, 0.1)
  finish.material = finishMat

  // Input
  const keys: Record<string, boolean> = {}
  const onKeyDown = (ev: KeyboardEvent) => {
    keys[ev.key.toLowerCase()] = true
  }
  const onKeyUp = (ev: KeyboardEvent) => {
    keys[ev.key.toLowerCase()] = false
  }
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)

  let isGameOver = false
  let gamePhase: 'countdown' | 'running' | 'over' = 'countdown'
  let countdown = 2.0
  let startTime = 0

  // Game loop
  engine.runRenderLoop(() => {
    const dt = scene.getEngine().getDeltaTime() / 1000

    if (gamePhase === 'countdown') {
      countdown = Math.max(0, countdown - dt)
      callbacks.onCountdown?.(countdown)
      // keep player still
      if (player.physicsImpostor) {
        const vel = player.physicsImpostor.getLinearVelocity() ?? new Vector3(0, 0, 0)
        player.physicsImpostor.setLinearVelocity(new Vector3(0, vel.y, 0))
      }
      if (countdown <= 0) {
        gamePhase = 'running'
        startTime = performance.now()
      }
    }
    // Move forward automatically
    if (!isGameOver && gamePhase === 'running' && player.physicsImpostor) {
      const impostor = player.physicsImpostor

      const currentVel = impostor.getLinearVelocity() ?? new Vector3(0, 0, 0)
      const targetForwardSpeed = 6 // meters/second
      const sideSpeed = 4

      let targetVx = 0
      if (keys['a'] || keys['arrowleft']) targetVx = -sideSpeed
      if (keys['d'] || keys['arrowright']) targetVx = sideSpeed

      // Grounded check via short raycast from sphere center down
      const rayLength = PLAYER_RADIUS + 0.12
      const ray = new Ray(player.position, new Vector3(0, -1, 0), rayLength)
      const hit = scene.pickWithRay(ray, (m) => m === track || m === leftRail || m === rightRail)
      const grounded = !!(hit?.hit && (hit.distance ?? Number.POSITIVE_INFINITY) <= rayLength + 1e-3)

      // Apply jump by setting vertical velocity when grounded
      if ((keys['w'] || keys['arrowup']) && grounded) {
        const jumpSpeed = 7.5
        impostor.setLinearVelocity(new Vector3(currentVel.x, jumpSpeed, targetForwardSpeed))
        impostor.setAngularVelocity(new Vector3(0, 0, 0))
      } else {
        // Blend lateral velocity for runner feel while preserving bounciness
        const lateralBlend = Math.min(1, dt * 8)
        const newVx = currentVel.x + (targetVx - currentVel.x) * lateralBlend
        impostor.setLinearVelocity(new Vector3(newVx, currentVel.y, targetForwardSpeed))
      }
    }

    // Camera smoothing: follow behind with limited lateral coupling
    const lateralFollowFactor = 0.25
    const desiredCameraPosition = new Vector3(
      player.position.x * lateralFollowFactor,
      3.5,
      player.position.z - 10
    )
    const camLerp = Math.min(1, dt * 3)
    camera.position = Vector3.Lerp(camera.position, desiredCameraPosition, camLerp)
    const desiredTarget = new Vector3(player.position.x, 1.5, player.position.z + 8)
    const targetLerp = Math.min(1, dt * 4)
    const currentTarget = camera.getTarget()
    camera.setTarget(Vector3.Lerp(currentTarget, desiredTarget, targetLerp))

    // Hazards movement and collision check
    for (const h of hazards) {
      const { mesh, speed, rangeX } = h
      // Only move hazards after countdown
      if (gamePhase === 'running') {
        mesh.position.x += speed * dt
      }
      if (mesh.position.x > rangeX[1] || mesh.position.x < rangeX[0]) {
        ;(h as { speed: number }).speed *= -1
      }

      // Collision: precise mesh intersection to avoid false positives while airborne
      if (!isGameOver && gamePhase === 'running' && mesh.intersectsMesh(player, true)) {
        isGameOver = true
        gamePhase = 'over'
        const end = performance.now()
        callbacks.onGameOver?.((end - startTime) / 1000)
      }
    }

    // Finish line
    if (!isGameOver && gamePhase === 'running' && player.position.z > 195) {
      isGameOver = true
      gamePhase = 'over'
      const end = performance.now()
      callbacks.onLapComplete?.((end - startTime) / 1000)
    }

    scene.render()
  })

  const dispose = () => {
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    engine.stopRenderLoop()
    scene.dispose()
  }

  // Simple restart logic when pressing R after game over
  const resetGame = () => {
    // reset player
    player.position = new Vector3(0, 1, 0)
    player.physicsImpostor?.setLinearVelocity(new Vector3(0, 0, 0))
    player.physicsImpostor?.setAngularVelocity(new Vector3(0, 0, 0))
    // reset hazards
    for (const h of hazards) {
      h.mesh.position.x = h.baseX
    }
    isGameOver = false
    gamePhase = 'countdown'
    countdown = 2.0
    callbacks.onRestart?.()
  }

  const onKeyDownRestart = (ev: KeyboardEvent) => {
    if (ev.key.toLowerCase() === 'r' && gamePhase === 'over') {
      resetGame()
    }
  }
  window.addEventListener('keydown', onKeyDownRestart)

  return { dispose }
}


