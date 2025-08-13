import Phaser from 'phaser'
import type { GameCallbacks } from '../components/GameView'

interface EnemyDef {
  sprite: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody
  kind: 'walker' | 'hopper' | 'flyer'
  patrolMinX: number
  patrolMaxX: number
  baseY: number
}

export class PlatformerScene extends Phaser.Scene {
  private callbacks?: GameCallbacks
  private player!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys
  private keyW!: Phaser.Input.Keyboard.Key
  private keyA!: Phaser.Input.Keyboard.Key
  private keyD!: Phaser.Input.Keyboard.Key
  private keySpace!: Phaser.Input.Keyboard.Key
  private keyR!: Phaser.Input.Keyboard.Key
  private groundLayer!: Phaser.Physics.Arcade.StaticGroup
  private gems!: Phaser.Physics.Arcade.Group
  private enemies: EnemyDef[] = []
  private cameraCreated = false
  private startTime = 0
  private levelCompleteX = 5000
  private isOver = false

  constructor(callbacks?: GameCallbacks) {
    super('Platformer')
    this.callbacks = callbacks
  }

  preload() {}

  create() {
    // Background gradient layers
    this.add.rectangle(0, 0, 10000, 4000, 0x74b9ff).setOrigin(0)
    this.add.rectangle(0, 0, 10000, 1800, 0xa29bfe).setOrigin(0).setAlpha(0.35)

    // Create parallax hills
    for (let i = 0; i < 30; i += 1) {
      const baseX = i * 350 + Phaser.Math.Between(-50, 50)
      const radius = Phaser.Math.Between(140, 240)
      const color = Phaser.Display.Color.HSVToRGB(Phaser.Math.FloatBetween(0.55, 0.75), 0.35, 0.95).color
      const hill = this.add.circle(baseX, 500 + Phaser.Math.Between(20, 120), radius, color)
      hill.setAlpha(0.35)
    }

    // Physics groups
    this.groundLayer = this.physics.add.staticGroup()
    this.gems = this.physics.add.group()

    // Ensure a 1x1 pixel texture exists for scalable platform sprites
    if (!this.textures.exists('pixel')) {
      const g0 = this.add.graphics()
      g0.fillStyle(0xffffff, 1)
      g0.fillRect(0, 0, 1, 1)
      g0.generateTexture('pixel', 1, 1)
      g0.destroy()
    }

    // Player
    this.player = this.physics.add.sprite(80, 0, '')
    this.player.setCircle(16)
    this.player.setTint(0xffffff)
    this.player.setBounce(0.05)
    this.player.setDragX(1000)
    this.player.setMaxVelocity(520, 1200)

    // Render player with a colorful shape using Graphics texture
    const g = this.add.graphics()
    g.fillStyle(0xffd166, 1)
    g.fillCircle(16, 16, 16)
    g.lineStyle(4, 0x26547c, 1)
    g.strokeCircle(16, 16, 16)
    g.generateTexture('playerTex', 32, 32)
    g.destroy()
    this.player.setTexture('playerTex')

    // Controls
    this.cursors = this.input.keyboard!.createCursorKeys()
    this.keyW = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.W)
    this.keyA = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A)
    this.keyD = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D)
    this.keySpace = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE)
    this.keyR = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.R)

    // Generate level platforms and enemies (after player exists)
    this.generateLevel()

    // Collisions
    this.physics.add.collider(this.player, this.groundLayer)

    // Add overlaps between player and enemies now that both exist
    for (const e of this.enemies) {
      this.physics.add.overlap(this.player, e.sprite, () => this.triggerGameOver())
    }

    // Overlaps for gems
    this.physics.add.overlap(this.player, this.gems, (_p, g2) => {
      const gem = g2 as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody
      gem.disableBody(true, true)
    })

    this.startTime = performance.now()

    // Expose a minimal testing API for e2e tests
    const w = window as Window & {
      PLATFORMER_TEST?: {
        getPlayerX: () => number
        setPlayerX: (x: number) => void
        getLevelEndX: () => number
        completeLevel: () => void
      }
    }
    w.PLATFORMER_TEST = {
      getPlayerX: () => (this.player ? this.player.x : 0),
      setPlayerX: (x: number) => {
        if (this.player) this.player.x = x
      },
      getLevelEndX: () => this.levelCompleteX,
      completeLevel: () => {
        this.triggerLevelComplete()
      },
    }

    // Camera
    this.cameras.main.setBounds(0, 0, this.levelCompleteX + 800, 1200)
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08, -250, 150)
    this.cameraCreated = true
  }

  private generateLevel() {
    // helper to create a platform using a scalable static image
    const platform = (x: number, y: number, w: number, color: number) => {
      const img = this.physics.add.staticImage(x + w / 2, y, 'pixel')
      img.setOrigin(0.5, 1)
      img.setDisplaySize(w, 24)
      img.setTint(color)
      img.refreshBody()
      this.groundLayer.add(img)
    }

    // Ground floor
    platform(0, 720, this.levelCompleteX, 0x2d3436)

    // Floating colorful platforms with patterns
    const palette = [0x00cec9, 0x81ecec, 0x55efc4, 0xfd79a8, 0xfeca57, 0xa29bfe]
    for (let i = 0; i < 26; i += 1) {
      const length = Phaser.Math.Between(140, 320)
      const gap = Phaser.Math.Between(80, 180)
      const height = Phaser.Math.Between(380, 640)
      const x = 300 + i * (length + gap)
      platform(x, height, length, palette[i % palette.length])

      // Gem above platform
      const gem = this.gems.create(x + length / 2, height - 60, '') as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody
      const g1 = this.add.graphics()
      g1.fillStyle(0xffffff, 1)
      g1.fillTriangle(16, 0, 32, 20, 0, 20)
      g1.fillStyle(0x74b9ff, 1)
      g1.fillTriangle(16, 32, 32, 20, 0, 20)
      const key = `gem_${i}`
      g1.generateTexture(key, 32, 32)
      g1.destroy()
      gem.setTexture(key)
      gem.body!.allowGravity = false
    }

    // Enemies variety
    const makeEnemyTexture = (key: string, color: number) => {
      const gg = this.add.graphics()
      gg.fillStyle(color, 1)
      gg.fillRoundedRect(0, 0, 40, 28, 8)
      gg.lineStyle(3, 0x2d3436)
      gg.strokeRoundedRect(0, 0, 40, 28, 8)
      gg.generateTexture(key, 40, 28)
      gg.destroy()
    }
    makeEnemyTexture('enemyRed', 0xff7675)
    makeEnemyTexture('enemyGreen', 0x55efc4)
    makeEnemyTexture('enemyPurple', 0xa29bfe)

    const addEnemy = (x: number, y: number, kind: EnemyDef['kind']) => {
      const tex = kind === 'walker' ? 'enemyRed' : kind === 'hopper' ? 'enemyGreen' : 'enemyPurple'
      const s = this.physics.add.sprite(x, y - 20, tex)
      s.setBounce(0.0)
      s.setCollideWorldBounds(false)
      ;(s.body as Phaser.Physics.Arcade.Body).setSize(36, 24)
      this.enemies.push({ sprite: s, kind, patrolMinX: x - 120, patrolMaxX: x + 120, baseY: y - 20 })
      this.physics.add.collider(s, this.groundLayer)
    }

    // Place enemies across the level
    for (let i = 0; i < 22; i += 1) {
      const x = 400 + i * 220
      const y = Phaser.Math.Between(420, 700)
      const kind: EnemyDef['kind'] = (['walker', 'hopper', 'flyer'] as const)[i % 3]
      addEnemy(x, y, kind)
    }
  }

  private triggerGameOver() {
    if (this.isOver) return
    this.isOver = true
    const end = performance.now()
    this.callbacks?.onGameOver?.((end - this.startTime) / 1000)
  }

  private triggerLevelComplete() {
    if (this.isOver) return
    this.isOver = true
    const end = performance.now()
    this.callbacks?.onLevelComplete?.((end - this.startTime) / 1000)
  }

  update(time: number, delta: number) {
    if (this.isOver) return
    const dt = delta / 1000

    // Movement
    const left = this.cursors.left?.isDown || this.keyA.isDown
    const right = this.cursors.right?.isDown || this.keyD.isDown
    const jumpPressed = this.cursors.up?.isDown || this.keyW.isDown || this.keySpace.isDown

    const body = this.player.body as Phaser.Physics.Arcade.Body
    const onGround = body.blocked.down

    const accel = 1800
    const maxSpeed = 380
    if (left) {
      body.setAccelerationX(-accel)
    } else if (right) {
      body.setAccelerationX(accel)
    } else {
      body.setAccelerationX(0)
      body.setDragX(1700)
    }
    if (Math.abs(body.velocity.x) > maxSpeed) {
      body.setVelocityX(Phaser.Math.Clamp(body.velocity.x, -maxSpeed, maxSpeed))
    }

    if (jumpPressed && onGround) {
      body.setVelocityY(-560)
    }

    if (this.keyR.isDown) {
      this.triggerGameOver()
    }

    // Enemies AI
    for (const e of this.enemies) {
      const eb = e.sprite.body as Phaser.Physics.Arcade.Body
      if (e.kind === 'walker') {
        // patrol left-right
        if (!eb.velocity.x) eb.setVelocityX(120)
        if (e.sprite.x < e.patrolMinX) eb.setVelocityX(120)
        if (e.sprite.x > e.patrolMaxX) eb.setVelocityX(-120)
      } else if (e.kind === 'hopper') {
        // periodic hops
        if (eb.blocked.down && Phaser.Math.Between(0, 60) === 0) {
          eb.setVelocityY(-420)
        }
        if (!eb.velocity.x) eb.setVelocityX(80)
        if (e.sprite.x < e.patrolMinX) eb.setVelocityX(100)
        if (e.sprite.x > e.patrolMaxX) eb.setVelocityX(-100)
      } else if (e.kind === 'flyer') {
        // hover sine wave
        const speed = 80
        eb.setAllowGravity(false)
        e.sprite.x += speed * dt * (Math.sin(time / 500 + e.baseY) > 0 ? 1 : -1)
        e.sprite.y = e.baseY + Math.sin(time / 400 + e.patrolMinX) * 18
      }

      // Player overlap double-check (some flyers use manual motion)
      if (Phaser.Geom.Intersects.RectangleToRectangle(this.player.getBounds(), e.sprite.getBounds())) {
        this.triggerGameOver()
      }
    }

    // Finish condition
    if (this.player.x >= this.levelCompleteX) {
      this.triggerLevelComplete()
    }

    // Keep player above void
    if (this.player.y > 1200) {
      this.triggerGameOver()
    }

    // Sky color shift for interest
    if (this.cameraCreated) {
      const cam = this.cameras.main
      const hue = Phaser.Math.Wrap(time / 20000, 0, 1)
      const color = Phaser.Display.Color.HSVToRGB(hue, 0.25, 1)
      cam.setBackgroundColor(color.color)
    }
  }
}
