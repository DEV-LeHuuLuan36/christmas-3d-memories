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
