# Shopping Twin avatar

The `/profile` route lazily loads `TwinAvatar.tsx`; shopping/map routes do not load Three.js. This is a real WebGL scene using Three.js, React Three Fiber 9 (React 19 compatible) and Drei 10. The default friendly human avatar is original procedural geometry in `AvatarModel.tsx`, created for this repository; it has no external model or image dependency. Its geometry is covered by the repository's project licensing; no third-party asset license is implied.

The stage includes lighting, a camera, gentle idle motion, pointer/touch OrbitControls, capped 1.5 device-pixel ratio and one-frame contact shadows. Animation stops offscreen, in hidden tabs and for reduced-motion preference. Controls and profile data remain usable when WebGL or the model fails. Cosmetic shirt color is browser-local and makes no inference about the shopper's appearance. A short learning gesture is triggered only when an already loaded profile receives a new persisted semantic update.

Optional local GLB support: add a reviewed, appropriately licensed asset under `public/models/`, record its author/source/license here, and set `VITE_TWIN_AVATAR_URL=/models/your-avatar.glb` at build time. Prepare it centered, approximately two scene units tall, facing +Z with feet at ground level. `LocalAvatar` loads it through Drei `useGLTF` and centers it. Do not reference an invented or unlicensed external model URL; the code only accepts the local `/models/` prefix. There is intentionally no default GLB download.

Compatibility reference: [R3F installation](https://r3f.docs.pmnd.rs/getting-started/installation), [Drei controls](https://drei.docs.pmnd.rs/controls/introduction). The large avatar module is a separate lazy chunk; its weight must not be added to the initial shopping bundle.
