# Christmas 3D Memories Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and verify a cinematic, static Christmas memory web app that runs on GitHub Pages and supports a particle-built tree, gallery transition, lightbox, uploads, and personalization.

**Architecture:** Vite bootstraps a TypeScript application whose Three.js systems are split into scene, gallery, and UI modules. A small state machine coordinates intro, tree, gallery, and focus states; DOM UI remains separate from WebGL resources. The app uses generated SVG demo memories so the first build is self-contained.

**Tech Stack:** Vite, TypeScript, Three.js, OrbitControls, EffectComposer, RenderPass, UnrealBloomPass, native DOM APIs, Playwright via the available browser tooling.

**Spec:** `docs/superpowers/specs/2026-12-11-christmas-3d-memories-design.md`

## Global Constraints

- Use deep navy `#050a14` / `#0d1729`, champagne `#f3d59b`, warm white `#fff1d0`, and restrained ice/blush accents.
- Avoid neon rainbow lighting, excessive bloom, plastic cone geometry, dense particles, and decorative UI that competes with the scene.
- Cap `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))`.
- Resize uploaded images to a maximum of 1024px before creating WebGL textures.
- Reduce particle counts on small screens and dispose geometries, materials, textures, and composers.
- Keep the repository private until the user explicitly says `public & deploy`.
- Use official GitHub Pages actions in `.github/workflows/deploy.yml`.

## Review Focus

- A repository-subpath URL must load assets and routes correctly; test Vite `base` in production build and preview.
- A touch drag must not activate the tree or a card; test pointer movement threshold before click handling.
- A large or malformed image selection must not crash or create an oversized texture; test resize and rejected files.
- A missing optional audio file or autoplay rejection must leave the UI usable; test after a user gesture.
- Mobile viewport must retain usable controls and readable lightbox content; test at 390×844.

---

### Task 1: Scaffold and project contracts

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`
- Create: `src/vite-env.d.ts`, `src/config.ts`
- Create: `src/styles.css`
- Create: `public/photos/README.txt`
- Test: `npm run build`

**Interfaces:**
- Produces `GiftConfig`, `MemoryDefinition`, and a `memories` manifest consumed by scene/gallery/UI tasks.
- Produces Vite base behavior: `process.env.GITHUB_ACTIONS ? "/${repo}/" : "/"` using the repository name from `GITHUB_REPOSITORY` with a safe local fallback.

- [ ] **Step 1: Add the minimal Vite/TypeScript package contract** with scripts `dev`, `build`, and `preview`, and dependencies `three`, `@types/three`, `vite`, and `typescript`.
- [ ] **Step 2: Define `GiftConfig` and `MemoryDefinition` in `src/config.ts`** with Vietnamese title, recipient, greeting, optional `audioUrl`, and 8–10 SVG-backed default memories under `/photos/`.
- [ ] **Step 3: Add the HTML shell and design tokens** in `index.html`/`src/styles.css`, including a full-screen `#app`, app title metadata, serif/sans font stack with Vietnamese fallback, glass panel primitives, focus-visible states, and responsive breakpoints.
- [ ] **Step 4: Add personalization guidance** to `public/photos/README.txt` without creating binary assets.
- [ ] **Step 5: Run `npm install` then `npm run build`** and expect a successful Vite production build.

### Task 2: Scene foundation and atmospheric systems

**Files:**
- Create: `src/scene/types.ts`, `src/scene/SceneExperience.ts`
- Create: `src/scene/particles.ts`, `src/scene/snow.ts`, `src/scene/butterflies.ts`
- Create: `src/scene/tree.ts`, `src/scene/background.ts`
- Modify: `src/config.ts`
- Test: browser preview at desktop and mobile sizes

**Interfaces:**
- `SceneExperience(canvas: HTMLCanvasElement, isMobile: boolean)` exposes `update(delta: number, elapsed: number): void`, `resize(width: number, height: number): void`, `setMode(mode: 'tree' | 'gallery'): void`, `replayIntro(): void`, `pick(clientX: number, clientY: number): 'tree' | null`, and `dispose(): void`.
- Scene systems expose `update()` and `dispose()`; tree exposes `setVisibleProgress(progress: number)` and `setGalleryProgress(progress: number)`.

- [ ] **Step 1: Create the failing smoke test contract** by booting the app and asserting one WebGL canvas, no page error, and no console error after the intro starts.
- [ ] **Step 2: Implement the renderer, camera, fog, lights, stars, and reflective ground** with capped pixel ratio, resize handling, and a low-intensity bloom pipeline that excludes image materials.
- [ ] **Step 3: Implement the tree as soft particle sprites and thin spiral light strands** with a deterministic seed, variable size/opacity, and a slim star topper; animate progress from trunk to tip over approximately 4 seconds.
- [ ] **Step 4: Implement layered snow** with reduced count on mobile and `dispose()` cleanup.
- [ ] **Step 5: Implement 6–10 restrained butterflies** using four muted palettes, two wing meshes per butterfly, sinusoidal wing motion with phase offsets, and deterministic orbital flight.
- [ ] **Step 6: Run the smoke test in the real browser** at 1440×900 and 390×844; expect a rendered canvas, completing intro, and no runtime errors.

### Task 3: Gallery cards, texture preparation, and lightbox data

**Files:**
- Create: `src/gallery/types.ts`, `src/gallery/texture.ts`, `src/gallery/MemoryGallery.ts`
- Create: `src/gallery/lightbox.ts`
- Modify: `src/scene/SceneExperience.ts`
- Test: browser interaction flow

**Interfaces:**
- `prepareImage(source: string | Blob, maxSize?: number): Promise<THREE.Texture>` returns a texture whose longest image dimension is at most 1024 by default.
- `MemoryGallery` exposes `setMemories(memories: MemoryDefinition[]): Promise<void>`, `update(delta: number, elapsed: number): void`, `pick(clientX: number, clientY: number): string | null`, `focus(id: string): void`, `dispose(): void`.
- `LightboxController` exposes `open(index: number): void`, `next(): void`, `previous(): void`, and `close(): void`.

- [ ] **Step 1: Test uploaded/demo texture preparation** with a generated large image and assert the resulting texture image dimensions do not exceed 1024.
- [ ] **Step 2: Implement `prepareImage`** using an offscreen canvas, object URL cleanup for blobs, and `THREE.Texture` color-space setup; reject non-image files at the boundary.
- [ ] **Step 3: Implement readable 3D cards** as thin frame/backing meshes plus non-bloom image planes, with non-overlapping orbital positions and gentle fall-in motion.
- [ ] **Step 4: Implement lightbox data/controller** with title, caption, date, image, next/previous wraparound, keyboard Escape/arrow support, and focus return.
- [ ] **Step 5: Run the real browser flow**: activate tree, wait for cards, click a card, verify lightbox content, navigate next/previous, close, and expect no console/page errors.

### Task 4: DOM UI, state machine, upload, and audio

**Files:**
- Create: `src/ui/AppUI.ts`, `src/ui/lightbox-ui.ts`
- Modify: `src/main.ts`, `src/styles.css`, `src/config.ts`
- Test: browser desktop/mobile interaction flow

**Interfaces:**
- `AppUI` emits `onModeToggle`, `onReplay`, `onUpload(files)`, `onSoundToggle`, `onMemorySelect(id)`, and `onLightboxAction(action)` callbacks.
- `AppState` is `'intro' | 'tree' | 'gallery' | 'focus'`; transitions are centralized in `main.ts`.

- [ ] **Step 1: Add failing UI assertions** for visible recipient greeting, replay button, mode toggle, file input, and accessible lightbox controls.
- [ ] **Step 2: Implement the sparse glass UI** with copy from `GiftConfig`, intro progress/status, mode toggle, replay, sound toggle, upload trigger, and interaction hint.
- [ ] **Step 3: Wire pointer tap-vs-drag detection** in `main.ts` using a movement threshold before calling `SceneExperience.pick()`.
- [ ] **Step 4: Wire upload handling** to append only accepted image files, prepare textures at 1024px max, add cards without reload, and surface a quiet non-blocking error for rejected files.
- [ ] **Step 5: Wire opt-in audio** so playback is attempted only after a user gesture and rejected autoplay/missing files do not break the app.
- [ ] **Step 6: Run browser assertions at 1440×900 and 390×844**; expect usable controls, no overlap that blocks the canvas, and a readable lightbox.

### Task 5: Demo assets, deployment, and production verification

**Files:**
- Create: `public/photos/memory-01.svg` through `public/photos/memory-08.svg`
- Create: `.github/workflows/deploy.yml`
- Modify: `vite.config.ts`, `README.md`
- Test: `npm run build`, browser smoke and interaction checks

**Interfaces:**
- Demo SVGs are ordinary static assets matching the manifest paths and require no runtime generation.
- Workflow builds `dist/` on pushes to `main` using checkout, setup-node, configure-pages, upload-pages-artifact, and deploy-pages.

- [ ] **Step 1: Create eight editorial SVG memory posters** in the restrained palette with varied title/date/caption-safe compositions and no clipart.
- [ ] **Step 2: Add the GitHub Pages workflow** with Node setup, dependency install, production build, artifact upload, and Pages deployment permissions.
- [ ] **Step 3: Document local run, the two personalization locations, GitHub Pages base behavior, and private-to-public handoff** in `README.md`.
- [ ] **Step 4: Run `npm run build` and preview the production output**; expect no TypeScript/build warnings that indicate broken assets.
- [ ] **Step 5: Run the complete browser verification matrix**: desktop/mobile load, intro completion, tree-to-gallery, lightbox navigation, upload, replay, sound toggle, resize, and console/page error checks.
- [ ] **Step 6: Fix every verified issue and repeat the affected check** until the matrix passes.

### Task 6: Private repository handoff

**Files:**
- Modify: Git metadata only; do not add secrets

- [ ] **Step 1: Run `gh auth status`** and confirm the authenticated account.
- [ ] **Step 2: Initialize Git, review status and diff, create a clean commit** using the required attribution line.
- [ ] **Step 3: Create the private repository `christmas-3d-memories`** (or use the exact available name if GitHub reports a collision), add `origin`, and push `main`.
- [ ] **Step 4: Verify the remote repository visibility and pushed branch** with `gh repo view`.
- [ ] **Step 5: Stop at private handoff** with local run instructions and the two customization locations; do not change visibility or deploy.
