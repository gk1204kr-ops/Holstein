import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

const WORKSPACE_PACKAGES = [
  'constants',
  'design-tokens',
  'shared-types',
  'shared-validation',
  'shared-utils',
  'api-client',
];

function collectFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.name === 'dist' || entry.name === 'node_modules' || entry.name === '.turbo') {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath, out);
    } else if (entry.isFile()) {
      out.push(fullPath);
    }
  }
  return out;
}

function computeBuildKey() {
  const hash = crypto.createHash('sha256');
  hash.update(process.env.VERCEL_DEPLOYMENT_ID || 'local');
  hash.update('|');
  hash.update(repoRoot);
  for (const pkg of WORKSPACE_PACKAGES) {
    const pkgDir = path.join(repoRoot, 'packages', pkg);
    for (const file of collectFiles(pkgDir)) {
      hash.update(path.relative(repoRoot, file).replace(/\\/g, '/'));
      hash.update(fs.readFileSync(file));
    }
  }
  return hash.digest('hex').slice(0, 20);
}

function allDistReady() {
  return WORKSPACE_PACKAGES.every((pkg) => {
    const distDir = path.join(repoRoot, 'packages', pkg, 'dist');
    return (
      fs.existsSync(path.join(distDir, 'index.js')) &&
      fs.existsSync(path.join(distDir, 'index.d.ts'))
    );
  });
}

function sleepMs(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

const buildKey = computeBuildKey();
const tmpDir = os.tmpdir();
const lockDir = path.join(tmpDir, `holstein-pkgs-lock-${buildKey}`);
const doneFile = path.join(tmpDir, `holstein-pkgs-done-${buildKey}.ok`);
const errFile = path.join(tmpDir, `holstein-pkgs-err-${buildKey}.log`);

const MAX_WAIT_MS = 5 * 60 * 1000;
const startedAt = Date.now();
let loggedWaiting = false;

while (true) {
  if (fs.existsSync(doneFile) && allDistReady() && !fs.existsSync(lockDir)) {
    console.log(`[build-packages-once] Shared workspace packages ready (${buildKey}); skipping rebuild.`);
    process.exit(0);
  }

  if (process.env.VERCEL === '1' && fs.existsSync(errFile) && !fs.existsSync(lockDir)) {
    const msg = fs.readFileSync(errFile, 'utf8');
    console.error(`[build-packages-once] Shared packages build already failed:\n${msg}`);
    process.exit(1);
  }

  try {
    fs.mkdirSync(lockDir);
  } catch (err) {
    if (err && err.code === 'EEXIST') {
      if (!loggedWaiting) {
        console.log(`[build-packages-once] Waiting for sibling service to finish building workspace packages (${buildKey})...`);
        loggedWaiting = true;
      }
      try {
        const lockAge = Date.now() - fs.statSync(lockDir).mtimeMs;
        if (lockAge > MAX_WAIT_MS) {
          fs.rmSync(lockDir, { recursive: true, force: true });
          continue;
        }
      } catch {
        // Lock was released while checking age
      }
      if (Date.now() - startedAt > MAX_WAIT_MS) {
        console.error('[build-packages-once] Timed out waiting for workspace packages lock.');
        process.exit(1);
      }
      sleepMs(250);
      continue;
    }
    throw err;
  }

  // Lock acquired
  try {
    if (fs.existsSync(doneFile) && allDistReady()) {
      console.log(`[build-packages-once] Shared workspace packages ready (${buildKey}); skipping rebuild.`);
      break;
    }

    fs.rmSync(doneFile, { force: true });
    fs.rmSync(errFile, { force: true });

    console.log(`[build-packages-once] Building shared workspace packages (${buildKey})...`);
    const result = spawnSync('pnpm', ['--filter', './packages/*', 'build'], {
      cwd: repoRoot,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });

    if (result.status !== 0) {
      const code = result.status ?? 1;
      fs.writeFileSync(errFile, `pnpm --filter "./packages/*" build exited with code ${code}`);
      process.exitCode = code;
      break;
    }

    if (!allDistReady()) {
      const msg = 'Packages build exited 0, but one or more packages/*/dist outputs are missing.';
      fs.writeFileSync(errFile, msg);
      console.error(`[build-packages-once] ${msg}`);
      process.exitCode = 1;
      break;
    }

    fs.writeFileSync(doneFile, new Date().toISOString());
    console.log(`[build-packages-once] Workspace packages build completed (${buildKey}).`);
    break;
  } finally {
    fs.rmSync(lockDir, { recursive: true, force: true });
  }
}
