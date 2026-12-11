# Christmas 3D Memories

## Product

A static Vite + TypeScript + Three.js Christmas memory gift for GitHub Pages. Keep the experience cinematic, minimal, warm, and legible on mobile.

## Architecture

- `src/config.ts` is the only personalization entry point.
- `src/scene/` owns Three.js scene systems and renderable lifecycle.
- `src/gallery/` owns memory models, textures, cards, and focus behavior.
- `src/ui/` owns DOM controls and accessibility.
- `src/main.ts` wires state and the animation loop.
- `public/photos/` contains demo assets and is the replacement location for real photos.

## Single-scene contract (tree and spiral galaxy)

- There is exactly one Christmas tree space. The tree, spiral reveal, four-second glow, snow and butterflies have their own uninterrupted lifecycle. Morph the same tree particles into four spiral galaxy arms over 1.2 seconds with cubic easing; do not replace the scene.
- A tree tap toggles `isPhotoRainActive` and reverses the particle morph. Polaroids orbit the world-space tree axis at golden-angle offsets while falling; switching off fades them out in 0.6 s. OrbitControls drags do not toggle anything.
- Pick visible photo meshes before the tree cone. An image-only lightbox pauses only the cards, not the winter scene. Uploads activate rain and launch the new batch above the tree immediately.
- Keep only music and editor in the bottom toolbar. Uploads belong inside the editor; the editor and scene derive their entries from the session album in `src/main.ts`. Only the hint changes with rain state; there is no return-to-tree action. The editor can remove demo photos without deleting uploads.

## Visual rules

- Use deep navy backgrounds, champagne gold, pearl white, and restrained ice/blush accents.
- Avoid neon colors, rainbow lighting, excessive bloom, plastic cone trees, and dense particles.
- Keep images readable: image materials must not receive bloom.
- Prefer motion that is slow, intentional, and smooth.

## Performance rules

- Cap renderer pixel ratio at 2.
- Reduce particle counts on small screens.
- Resize uploaded images before making WebGL textures.
- Dispose geometries, materials, textures, and composers when systems are removed.
- Test the real browser at desktop and mobile sizes before completion.

## Delivery rules

- The repository remains private until the user explicitly says `public & deploy`.
- Do not commit secrets or personal data.
- Keep GitHub Pages deployment in `.github/workflows/deploy.yml` using official actions.
- Run the production build and browser interaction checks before creating the private repository.
