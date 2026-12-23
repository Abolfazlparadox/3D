# CHRONO-X — Quantum Temporal Core

An interactive, cinematic 3D scrollytelling experience built with **Three.js**, **GSAP ScrollTrigger**, **Lenis**, custom **GLSL shaders**, and a procedural **Web Audio API** sound synthesizer.

![CHRONO-X Preview](./docs/preview.png)

## Features

- **Scroll-Driven 3D Timeline (240 Frames / 4 Acts)**
  - **01 · The Genesis Capsule** — Macro hero view of the sealed titanium-tungsten exo-shell.
  - **02 · Exploded Matrix** — 3D deconstruction with floating projected callout pins.
  - **03 · Singularity Overdrive** — Orbiting camera angle with custom GLSL plasma displacement and particle vortex acceleration.
  - **04 · Temporal Lock Synchronized** — Reassembly lock with interactive **Engage Warp Sequence** trigger.
- **Interactive Video Scrubber & HUD**
  - Smooth timeline scrubbing with play/pause auto-play, frame stepping (`←`/`→`), and quick chapter jumps.
  - Real-time telemetry readout (FPS, Core Turbine RPM, Magnetic Flux, Containment status).
- **4 Live Render Modes**
  - `Titanium` (PBR metallic), `Wireframe`, `X-Ray` (translucent shell), and `Overdrive` (`1`–`4` hotkeys).
- **Interactive 3D Orbit & Parallax**
  - Drag on the canvas to orbit inspect the core; double-click to reset the camera.
- **Procedural Web Audio Engine**
  - Dynamic scrub ticks, ambient cybernetic drone, chapter transition chords, and warp ignition FX with zero external audio assets (`M` to toggle mute).

## Controls

| Input | Action |
| --- | --- |
| `Scroll` | Scrub forward/backward through timeline frames |
| `Drag` | Orbit inspect the 3D core |
| `Double Click` | Reset orbit camera |
| `Space` | Toggle auto-play |
| `←` / `→` | Step previous / next frame |
| `1` – `4` | Switch render modes (Titanium, Wireframe, X-Ray, Overdrive) |
| `M` | Toggle procedural audio |
| `F` | Toggle fullscreen |

## Project Structure

```text
3D/
├── docs/
│   └── preview.png           # First-page preview screenshot
├── public/
│   └── favicon.svg           # Branded Chrono-X favicon
├── src/
│   ├── audio/
│   │   └── soundEngine.js    # Procedural Web Audio synthesizer
│   ├── scene/
│   │   ├── ChronoScene.js    # Three.js scene, lighting, geometry & animation
│   │   └── shaders.js        # Custom GLSL plasma & laser beam shaders
│   ├── styles/
│   │   └── main.css          # HUD, narrative cards, scrubber & responsive CSS
│   ├── ui/
│   │   └── VideoScroller.js  # Lenis + GSAP ScrollTrigger & scrubber controller
│   └── main.js               # App bootstrap and UI event wiring
├── index.html
├── package.json
├── package-lock.json
└── vite.config.js
```

## Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Tech Stack

- [Three.js](https://threejs.org/) — WebGL 3D rendering and custom GLSL shaders
- [GSAP ScrollTrigger](https://gsap.com/scroll/) — Timeline progress synchronization
- [Lenis](https://lenis.darkroom.engineering/) — Smooth inertial scrolling
- [Vite](https://vite.dev/) — Fast bundling and dev server
- Web Audio API — Procedural sound effects and ambient drone

## License

MIT
