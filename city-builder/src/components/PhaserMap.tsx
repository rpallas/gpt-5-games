import React from 'react';
import Phaser from 'phaser';
import type { BuildingInstance, BuildingKind, GameState, MapGrid, Position } from '../types';

interface PhaserMapProps {
  state: GameState;
  selectedKind: BuildingKind | null;
  onPlace: (pos: Position) => void;
}

const TILE_SIZE = 40;
const TILE_GAP = 4;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.5;

class GridScene extends Phaser.Scene {
  private map: MapGrid | null = null;
  private buildingById: Map<string, BuildingInstance> = new Map();
  private selectedKind: BuildingKind | null = null;
  private hoverIndex: number | null = null;
  private onPlace: ((pos: Position) => void) | null = null;
  private initialized = false;
  private pending: { state: GameState; selectedKind: BuildingKind | null } | null = null;
  private isPanning = false;
  private panStart: { x: number; y: number; scrollX: number; scrollY: number } | null = null;
  private panKey?: Phaser.Input.Keyboard.Key;

  public setExternalHandlers(onPlace: (pos: Position) => void): void {
    this.onPlace = onPlace;
  }

  public setDataFromState(state: GameState, selectedKind: BuildingKind | null): void {
    if (!this.initialized) {
      this.pending = { state, selectedKind };
      return;
    }
    this.map = state.map;
    this.selectedKind = selectedKind;
    this.buildingById = new Map(state.buildings.map((b) => [b.id, b] as const));
    this.redraw();
  }

  create(): void {
    this.initialized = true;
    this.panKey = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.map) return;
      if (this.isPanning && this.panStart) {
        const cam = this.cameras.main;
        const dx = this.panStart.x - pointer.x;
        const dy = this.panStart.y - pointer.y;
        cam.scrollX = this.panStart.scrollX + dx / cam.zoom;
        cam.scrollY = this.panStart.scrollY + dy / cam.zoom;
        return;
      }
      const idx = this.indexFromPointer(pointer);
      if (this.hoverIndex !== idx) {
        this.hoverIndex = idx;
        this.redraw();
      }
    });
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!this.map) return;
      const cam = this.cameras.main;
      const isPanGesture = pointer.middleButtonDown() || this.panKey?.isDown;
      if (isPanGesture) {
        this.isPanning = true;
        this.panStart = { x: pointer.x, y: pointer.y, scrollX: cam.scrollX, scrollY: cam.scrollY };
        return;
      }
      if (!this.onPlace) return;
      const idx = this.indexFromPointer(pointer);
      if (idx == null) return;
      const x = idx % this.map.width;
      const y = Math.floor(idx / this.map.width);
      this.onPlace({ x, y });
    });
    this.input.on('pointerup', () => {
      this.isPanning = false;
      this.panStart = null;
    });
    this.input.on('wheel', (_p: Phaser.Input.Pointer, _go: Phaser.GameObjects.GameObject[], _dx: number, dy: number) => {
      const cam = this.cameras.main;
      const zoom = Phaser.Math.Clamp(cam.zoom * (1 - dy * 0.0015), MIN_ZOOM, MAX_ZOOM);
      cam.setZoom(zoom);
    });
    if (this.pending) {
      const { state, selectedKind } = this.pending;
      this.pending = null;
      this.setDataFromState(state, selectedKind);
    } else {
      this.redraw();
    }
  }

  private indexFromPointer(pointer: Phaser.Input.Pointer): number | null {
    if (!this.map) return null;
    const worldX = pointer.worldX;
    const worldY = pointer.worldY;
    if (worldX < 0 || worldY < 0) return null;
    const col = Math.floor(worldX / (TILE_SIZE + TILE_GAP));
    const row = Math.floor(worldY / (TILE_SIZE + TILE_GAP));
    if (col < 0 || row < 0) return null;
    if (col >= this.map.width || row >= this.map.height) return null;
    return row * this.map.width + col;
  }

  private clearAll(): void {
    // Guard against being called before scene boot
    const children = this.children as Phaser.GameObjects.DisplayList | undefined;
    if (!children || typeof children.removeAll !== 'function') return;
    children.removeAll(true);
  }

  private redraw(): void {
    if (!this.map || !this.initialized) return;
    this.clearAll();
    this.ensureTextures();
    const gridWidthPx = this.map.width * (TILE_SIZE + TILE_GAP) - TILE_GAP;
    const gridHeightPx = this.map.height * (TILE_SIZE + TILE_GAP) - TILE_GAP;
    const cam = this.cameras.main;
    cam.setBounds(0, 0, gridWidthPx, gridHeightPx);
    if (!this.isPanning && cam.scrollX === 0 && cam.scrollY === 0) {
      cam.centerOn(gridWidthPx / 2, gridHeightPx / 2);
    }
    for (let row = 0; row < this.map.height; row++) {
      for (let col = 0; col < this.map.width; col++) {
        const idx = row * this.map.width + col;
        const left = col * (TILE_SIZE + TILE_GAP);
        const top = row * (TILE_SIZE + TILE_GAP);
        const tileId = this.map.tiles[idx];
        const isHover = this.hoverIndex === idx;
        const gfx = this.add.graphics();
        gfx.fillStyle(tileId ? 0x2e2e2e : 0x1e1e1e, 1);
        gfx.fillRect(left, top, TILE_SIZE, TILE_SIZE);
        gfx.lineStyle(isHover ? 2 : 1, isHover ? 0x646cff : (tileId ? 0x555555 : 0x444444));
        gfx.strokeRect(left + 0.5, top + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
        if (tileId) {
          const b = this.buildingById.get(tileId);
          if (b) this.addBuildingSprite(b.kind, left, top, 1, isHover);
        } else if (isHover && this.selectedKind) {
          this.addBuildingSprite(this.selectedKind, left, top, 0.35, false);
        }
      }
    }
  }

  private addBuildingSprite(kind: BuildingKind, left: number, top: number, alpha: number, animate: boolean): void {
    const baseKey = `${kind}-0`;
    const animKey = `${kind}-idle`;
    const sprite = this.add.sprite(left + TILE_SIZE / 2, top + TILE_SIZE / 2, baseKey);
    sprite.setAlpha(alpha);
    if (animate && this.anims.exists(animKey)) {
      sprite.play(animKey);
    }
  }

  private ensureTextures(): void {
    const kinds: BuildingKind[] = ['house', 'farm', 'powerPlant', 'factory', 'park', 'school'];
    for (const kind of kinds) {
      if (!this.textures.exists(`${kind}-0`) || !this.textures.exists(`${kind}-1`)) {
        this.createFramesForKind(kind);
      }
      const animKey = `${kind}-idle`;
      if (!this.anims.exists(animKey)) {
        this.anims.create({
          key: animKey,
          frames: [{ key: `${kind}-0` }, { key: `${kind}-1` }],
          frameRate: 2,
          repeat: -1,
          yoyo: true,
        });
      }
    }
  }

  private createFramesForKind(kind: BuildingKind): void {
    const g = this.add.graphics();
    // frame 0
    this.drawKindAt(g, kind, 0, 0, 1);
    g.generateTexture(`${kind}-0`, TILE_SIZE, TILE_SIZE);
    g.clear();
    // frame 1: subtle highlight overlay
    this.drawKindAt(g, kind, 0, 0, 1);
    g.fillStyle(0xffffff, 0.08);
    g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    g.generateTexture(`${kind}-1`, TILE_SIZE, TILE_SIZE);
    g.destroy();
  }

  private drawKindAt(gfx: Phaser.GameObjects.Graphics, kind: BuildingKind, left: number, top: number, alpha: number): void {
    gfx.save();
    gfx.setAlpha(alpha);
    const cx = left + TILE_SIZE / 2;
    const cy = top + TILE_SIZE / 2;
    switch (kind) {
      case 'house': {
        gfx.fillStyle(0xb5651d, 1);
        gfx.fillRect(left + 8, top + 16, 24, 18);
        gfx.fillStyle(0x8b0000, 1);
        gfx.beginPath();
        gfx.moveTo(left + 6, top + 18);
        gfx.lineTo(left + 20, top + 6);
        gfx.lineTo(left + 34, top + 18);
        gfx.closePath();
        gfx.fillPath();
        break;
      }
      case 'farm': {
        gfx.fillStyle(0x228b22, 1);
        gfx.fillRect(left + 4, top + 4, 32, 32);
        gfx.lineStyle(1, 0x006400);
        for (let y = top + 8; y < top + 36; y += 6) {
          gfx.strokeLineShape(new Phaser.Geom.Line(left + 6, y, left + 34, y));
        }
        break;
      }
      case 'powerPlant': {
        gfx.fillStyle(0x444444, 1);
        gfx.fillRect(left + 6, top + 8, 28, 24);
        gfx.fillStyle(0xffd700, 1);
        gfx.beginPath();
        gfx.moveTo(cx - 4, top + 10);
        gfx.lineTo(cx + 4, top + 10);
        gfx.lineTo(cx - 2, top + 24);
        gfx.lineTo(cx + 6, top + 24);
        gfx.lineTo(cx - 2, top + 34);
        gfx.lineTo(cx - 2, top + 22);
        gfx.closePath();
        gfx.fillPath();
        break;
      }
      case 'factory': {
        gfx.fillStyle(0x696969, 1);
        gfx.fillRect(left + 6, top + 16, 28, 18);
        gfx.fillStyle(0x808080, 1);
        gfx.fillRect(left + 10, top + 10, 4, 10);
        gfx.fillRect(left + 18, top + 8, 4, 12);
        gfx.fillRect(left + 26, top + 12, 4, 8);
        break;
      }
      case 'park': {
        gfx.fillStyle(0x006400, 1);
        gfx.fillCircle(cx, cy, 10);
        gfx.fillStyle(0x228b22, 1);
        gfx.fillCircle(cx - 8, cy - 4, 6);
        gfx.fillCircle(cx + 8, cy - 2, 6);
        break;
      }
      case 'school': {
        gfx.fillStyle(0x8b4513, 1);
        gfx.fillRect(left + 8, top + 14, 24, 20);
        gfx.fillStyle(0xff0000, 1);
        gfx.fillTriangle(left + 8, top + 18, left + 20, top + 6, left + 32, top + 18);
        gfx.lineStyle(2, 0x000000);
        gfx.strokeLineShape(new Phaser.Geom.Line(left + 30, top + 6, left + 30, top + 2));
        gfx.fillStyle(0x0000ff, 1);
        gfx.fillRect(left + 30, top + 2, 6, 4);
        break;
      }
      default: {
        const inset = 6;
        const x1 = left + inset;
        const y1 = top + inset;
        const x2 = left + TILE_SIZE - inset;
        const y2 = top + TILE_SIZE - inset;
        gfx.lineStyle(2, 0xffffff, alpha);
        gfx.strokeLineShape(new Phaser.Geom.Line(x1, y1, x2, y2));
        gfx.strokeLineShape(new Phaser.Geom.Line(x1, y2, x2, y1));
      }
    }
    gfx.restore();
  }
}

export function PhaserMap({ state, selectedKind, onPlace }: PhaserMapProps): React.JSX.Element {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const sceneRef = React.useRef<GridScene | null>(null);
  const gameRef = React.useRef<Phaser.Game | null>(null);

  React.useEffect(() => {
    if (!containerRef.current) return;
    if (gameRef.current) return; // already created

    const scene = new GridScene();
    sceneRef.current = scene;
    const width = Math.max(480, state.map.width * (TILE_SIZE + TILE_GAP));
    const height = state.map.height * (TILE_SIZE + TILE_GAP);
    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      width,
      height,
      parent: containerRef.current,
      backgroundColor: '#0f0f0f',
      scene: scene,
    };
    const game = new Phaser.Game(config);
    gameRef.current = game;
    const onDestroy = () => {
      game.destroy(true);
      gameRef.current = null;
      sceneRef.current = null;
    };
    return onDestroy;
  }, [state.map.width, state.map.height]);

  React.useEffect(() => {
    if (!sceneRef.current) return;
    sceneRef.current.setExternalHandlers(onPlace);
    sceneRef.current.setDataFromState(state, selectedKind);
  }, [state, selectedKind, onPlace]);

  return <div className="phaser-map-container" ref={containerRef} />;
}

export default PhaserMap;


