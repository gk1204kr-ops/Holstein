// Tracked entrypoint for Vercel Services; delegates to the pre-bundled CJS output
// in `bundle/` (outside `dist/`, avoiding @vercel/backends prebuilt dist/app.js override).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const bundled = require('../bundle/vercel.cjs');

export default bundled.default || bundled;
