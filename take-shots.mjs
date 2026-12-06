// Take the game's 4 staged screenshots with headless Chrome (Playwright).
// Serves game/ on :8080, visits ?shot=<name>&seed=1 for each entry in shots.json,
// waits for window.__shotReady, saves a 1280x720 JPEG into screenshots/.
// Playwright lives in the shared playwright-shot install on this machine; the
// browser binary is the ms-playwright chromium-1255 in the home cache.
// Run from this directory: `node take-shots.mjs` (the script starts its own
// server on :8080).
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';

const require = createRequire('/home/hatch/workspace/make-fun/playwright-shot/package.json');
const { chromium } = require('playwright-core');

const shots = JSON.parse(readFileSync('shots.json', 'utf8'));
const chromePath = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';

const server = spawn(process.execPath, ['serve.ts', '--port', '8080'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));
try {
  const browser = await chromium.launch({
    executablePath: existsSync(chromePath) ? chromePath : undefined,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('PAGE ERROR:', String(e)));
  page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE ERROR:', m.text()); });
  for (const shot of shots) {
    await page.goto('http://localhost:8080/' + shot.query, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 120000 });
    await page.screenshot({ path: 'screenshots/' + shot.name, type: 'jpeg', quality: 82 });
    console.log('shot ok', shot.name);
  }
  await browser.close();
} finally {
  server.kill();
}
