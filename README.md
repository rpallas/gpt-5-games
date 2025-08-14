## GPT-5 Games Monorepo

This repository contains three small web games, each in its own Vite + React + TypeScript app directory.

- **city-builder**: A minimalist grid-based city builder using Phaser for rendering the map, plus a small React UI.
- **platformer-3d**: A 3D runner/platformer built with Babylon.js + cannon-es physics.
- **platformer-2d**: A 2D side-scrolling platformer built with Phaser. Includes Playwright tests.

### Prerequisites
- Node.js 18+ (recommended 20+)
- npm

If you encounter registry issues, set the npm registry in your shell session first:
```bash
export npm_config_registry=https://registry.npmjs.org/
```

## Common commands
Run these inside the specific game’s directory (e.g., `cd platformer-2d`).

- **Install deps**
```bash
npm install
```

- **Start dev server** (default Vite port is 5173; use `--port` to change)
```bash
npm run dev
# or choose a port
npm run dev -- --port 5174
```

- **Build for production**
```bash
npm run build
```

- **Preview production build**
```bash
npm run preview
# or with a specific port
npm run preview -- --port 5176 --strictPort
```

- **Lint**
```bash
npm run lint
# auto-fix
npm run lint:fix
```

---

## city-builder
Path: `city-builder/`

- **Tech**: React + Phaser
- **What**: Zoomable/pannable grid where you place buildings with simple animated tiles.
- **Controls**:
  - Click to place selected building
  - Mouse wheel to zoom
  - Hold Space or use middle mouse to pan

### Run
```bash
cd city-builder
npm install
npm run dev
```
- Open the URL shown by Vite (default: `http://localhost:5173`).

### Build / Preview
```bash
npm run build
npm run preview
```

### Tests
- None for this package.

---

## platformer-3d
Path: `platformer-3d/`

- **Tech**: React + Babylon.js + cannon-es
- **What**: Third-person runner on a track with moving hazards and a finish line.
- **Controls**:
  - Move: WASD / Arrow Keys
  - Jump: W / ArrowUp
  - Restart: R (after game over)

### Run
```bash
cd platformer-3d
npm install
npm run dev
```

### Build / Preview
```bash
npm run build
npm run preview
```

### Tests
- None for this package.

---

## platformer-2d
Path: `platformer-2d/`

- **Tech**: React + Phaser
- **What**: Side-scrolling platformer with colorful platforms, multiple enemy types, gems, camera follow, and player explosion on enemy collision.
- **Controls**:
  - Move: A/D or Left/Right
  - Jump: W / Up / Space
  - Restart: R

### Run
```bash
cd platformer-2d
npm install
npm run dev
```

### Build / Preview
```bash
npm run build
npm run preview
```

### Tests (Playwright)
This package includes Playwright end-to-end tests.

1) Install Playwright browsers (first time only):
```bash
cd platformer-2d
npx --yes playwright install --with-deps
```

2) Ensure the dev server is running (default `http://localhost:5173`):
```bash
npm run dev
```

3) In a separate terminal, run the tests:
```bash
npm run test -- --project=chromium
```

Optional UI mode:
```bash
npm run test:ui
```

Tests cover:
- Canvas presence and size
- No console errors on load
- Player movement to the right on ArrowRight
- Level completion when the end is reached

---

## Notes
- If multiple dev servers are running, specify different ports with `--port` to avoid conflicts.
- All projects use ESLint and strict TypeScript settings. Prefer `npm run lint:fix` after making changes.
