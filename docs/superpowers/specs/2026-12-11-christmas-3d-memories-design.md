# Christmas 3D Memories — Design

## Intent

Build a static, gift-ready Christmas memory experience for GitHub Pages. The first impression is a calm cinematic winter scene with a delicate particle-built tree; interaction transforms the scene into a readable memory gallery. The app must run immediately with tasteful generated demo memories and remain easy to personalize by replacing files in `public/photos/` and editing `src/config.ts`.

## Goals

- Deliver a complete Vite + TypeScript + Three.js experience with a polished desktop and mobile layout.
- Use a restrained cinematic palette: deep winter navy, champagne gold, pearl white, and muted blush/ice accents.
- Provide intro spiral growth, restrained snow, 6–10 butterflies, tree-to-gallery transition, readable 3D memory cards, lightbox navigation, local image upload, optional music, replay, and mode controls.
- Keep the scene performant: capped pixel ratio, bounded particle counts, resized image textures, responsive reduction on mobile, and cleanup of temporary resources.
- Verify the real app in a browser at desktop and mobile sizes, including console/WebGL and core interaction flows.
- Configure GitHub Actions for Pages and create a private GitHub repository only after local verification.

## Non-goals

- No backend, authentication, database, analytics, or server-side image storage.
- No public deployment or visibility change during this build. The handoff occurs while the repository is private.
- No dependency-heavy 3D framework or generic template UI.
- No automatic uploading of user-selected images to any external service.

## Anti-goals

- Neon rainbow lighting, excessive bloom, noisy particle density, plastic cone geometry, or decorative UI that competes with the scene.
- A gallery that hides images behind overlapping cards or sacrifices readability for spectacle.
- A demo that only works on a powerful desktop GPU.

## Constraints

- New project at `D:\Source_Code`; no existing application files are present.
- Target stack: Vite, TypeScript, Three.js, OrbitControls, EffectComposer/RenderPass/UnrealBloomPass at low intensity.
- Static hosting must work under a repository subpath; Vite base must be derived from the GitHub Pages environment.
- Vietnamese text needs a refined serif/sans pairing and proper diacritic rendering.
- Browser testing should cover 1440×900 and 390×844, with no console/page errors.
- External library APIs must be checked against current documentation before implementation.

## Approaches

1. **All-at-once implementation:** reaches feature parity quickly but makes visual and mobile regressions hard to isolate.
2. **Layered phases — selected:** build the scene and visual language first, then interaction/gallery, then personalization/performance/deploy. This keeps each meaningful layer testable and supports the requested uninterrupted end-to-end build.
3. **Gallery-first lightweight 3D:** safer for low-end devices but weakens the requested living-tree transformation and cinematic first impression.

The layered approach is selected because the experience is defined equally by visual quality and interaction quality; sequencing lets both be verified without accepting a rough demo as the final product.

## Product flow

1. On load, the scene shows a dark winter clearing, stars, restrained snow, and a tree assembling from a spiral of soft particles.
2. The tree settles into a calm idle state. The compact glass UI shows the recipient message, mode status, replay control, sound toggle, upload control, and a hint to touch the tree.
3. Clicking/tapping the tree transitions particles outward and releases memory cards into a spacious orbit. Camera controls remain available without confusing drags for taps.
4. Selecting a card opens a focused lightbox with the full image, caption, date, previous/next, and close controls.
5. The mode toggle returns to the tree; replay restarts only the intro animation. Uploaded images are added to the current gallery in memory.

## Architecture

- `src/main.ts`: application bootstrap, renderer loop, event wiring, lifecycle.
- `src/config.ts`: gift copy, recipient, audio option, and default memory manifest.
- `src/scene/`: scene, camera, lighting, background, tree particle system, stars, snow, butterflies.
- `src/gallery/`: memory data, image texture preparation, 3D cards, focus transition.
- `src/ui/`: DOM shell, controls, status, lightbox, file input, responsive state.
- `src/styles.css`: typography, glass panels, responsive layout, accessibility states.
- `public/photos/`: generated demo SVGs and replacement location for real photos.
- `.github/workflows/deploy.yml`: build and deploy through official GitHub Pages actions.

The tree and gallery share a small state machine (`intro`, `tree`, `gallery`, `focus`) so UI and animation transitions cannot drift apart. Renderable systems expose update/dispose methods; uploaded textures are resized through an offscreen canvas before entering WebGL.

## Visual direction

The scene uses `#050a14` / `#0d1729` atmospheric navy, champagne `#f3d59b` and warm white `#fff1d0`, with muted ice and blush only on butterfly wings. The tree is made from soft point sprites with variable scale and opacity plus fine spiral light strands; it is not a cone or a collection of hard spheres. Bloom is deliberately subtle and excluded from image materials. UI is sparse, translucent, and anchored to the safe edges of the viewport.

## Builder decisions left open

- Exact particle counts, camera limits, card arrangement, and animation durations will be tuned from actual browser performance rather than guessed.
- SVG demo memories will use abstract editorial compositions so the experience runs without binary assets.
- Audio will remain opt-in and start only after a user gesture; missing audio is not a runtime failure.
