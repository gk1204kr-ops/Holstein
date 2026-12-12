// Thin entrypoint existing in Git so Vercel pre-build validation succeeds,
// delegating to the self-contained CJS bundle emitted during `build`.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const bundled = require('../dist/vercel.cjs');

export default bundled.default || bundled;
