# Christmas 3D Memories

## Product

A static Vite + TypeScript + Three.js Christmas memory gift for GitHub Pages. Keep the experience cinematic, minimal, warm, and legible on mobile.

## Architecture

- `src/config.ts` sets personalization defaults. The editable recipient uses `?to=` before local storage and falls back to the configured name.
- `src/scene/` owns Three.js scene systems and renderable lifecycle.
- `src/gallery/` owns memory models, textures, cards, and focus behavior.
- `src/ui/` owns DOM controls and accessibility.
- `src/main.ts` wires state and the animation loop.
- `public/photos/` contains demo assets and is the replacement location for real photos.

## Single-scene contract: permanent tree, independent photos

- The champagne cone, guiding spiral, star, butterflies and snow run their original uninterrupted winter animation. Never pass photo state into the particle shader, flatten the canopy, or replace the tree. The reveal/glow cycle is independent of album interactions.
- Keep `isPhotosVisible` (initially false) independent of `photoEffectMode` (`orbit` by default, or `fall`). A tree tap only toggles visibility; hide over 0.5 s. Dragging OrbitControls is not a tap. The effect button switches mode and shows photos even from hidden.
- Orbit: golden-angle slots, 15–85% canopy height, outside the canopy with clearance, 0.28 rad/s and gentle vertical bob. Fall: shuffled vertical slots across the viewport plus a reserve, lateral sway and 0.36–0.58 units/s. Recycle above the highest remaining card with 1.4–2.0 clearance on the opposite side. Integrate independent fallY in seconds (step ≤ 0.05 s) even with reduced motion; pause only for image zoom. Blend into fall for 0.35 s and orbit for 0.5 s.
- Fall lanes are camera-relative: reproject lateral sway and nonnegative depth (0–3.2) into XZ every frame, including during the mode blend and after recycling. Draw rain behind the transparent tree. Orbit remains independent.
- Seed 20 butterflies across inner canopy and outer rings. Sample each angle, height, signed speed, bob, wing phase and scale independently; initialize their poses before the first frame. Use stratified pastel HSL hues, signed 0.07–0.15 rad/s orbits, 0.35–0.65 bob and 3–4.8 wing rates.
- Pick photos before the tree cone. The image-only lightbox pauses the photo simulation alone. Music, album editor and photo mode (in that order) are the only bottom controls. Uploads show photos in the selected mode. The scene and editor share the session album in `src/main.ts`; removing demos never removes uploads.

## Visual rules

- Use deep navy backgrounds, champagne gold, pearl white, and restrained ice/blush accents.
- Avoid neon colors, rainbow lighting, excessive bloom, plastic cone trees, and dense particles.
- Keep images readable: image materials must not receive bloom.
- Prefer motion that is slow, intentional, and smooth.

## Performance rules

- Fit the tree responsively; allow zoom down to 32% of each viewport’s default distance; preserve orbit direction on resize. Reserve safe areas and size the root with `100dvh`.
- Cap renderer pixel ratio at 2.
- Reduce particle counts on small screens.
- Resize uploaded images before making WebGL textures.
- Dispose geometries, materials, textures, and composers when systems are removed.
- Test the real browser at desktop and mobile sizes before completion.

## Delivery rules

- Public Pages deployment is authorized. Build with the repository subpath.
- Limit albums to 20 including demos. Local selection must not upload. Explicit sharing is the only upload trigger; retain returned IDs in session, shorten with a bounded timeout and always offer a copyable link. Never persist shared photo IDs across visits to the bare URL.
- Do not commit secrets or personal data.
- Keep GitHub Pages deployment in `.github/workflows/deploy.yml` using official actions.
- Run the production build and browser interaction checks before creating the private repository.
