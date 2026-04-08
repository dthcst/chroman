// CHROMAN · snapshot.js
// Toma un snapshot (HTML + PNG) de una URL y lo guarda en CHROMAN_CACHE/
// Devuelve JSON minimal por stdout (solo lo imprescindible para el contexto de Claude)

import { chromium as _chromium } from 'playwright-extra';
import stealth from 'puppeteer-extra-plugin-stealth';
_chromium.use(stealth());
const chromium = _chromium;
import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { createHash } from 'crypto';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const CACHE_DIR = join(ROOT, 'CHROMAN_CACHE');
const LOG_DIR = join(ROOT, 'CHROMAN_LOGS');
const PROFILES_DIR = join(ROOT, 'CHROMAN_PROFILES');

// Args: snapshot <url> [--profile=name] [--wait=2000]
const args = process.argv.slice(2);
if (args.length === 0) {
  console.error(JSON.stringify({ ok: false, error: 'Usage: snapshot <url> [--profile=name] [--wait=ms]' }));
  process.exit(1);
}

const url = args[0];
const profileArg = args.find(a => a.startsWith('--profile='));
const profile = profileArg ? profileArg.substring('--profile='.length) : null;
const waitArg = args.find(a => a.startsWith('--wait='));
const waitMs = waitArg ? parseInt(waitArg.substring('--wait='.length)) : 2000;

// Generar hash URL para el nombre de archivo
const urlHash = createHash('md5').update(url).digest('hex').substring(0, 8);
const timestamp = new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19);
const baseName = `${timestamp}_${urlHash}`;

// Asegurar directorios
[CACHE_DIR, LOG_DIR, PROFILES_DIR].forEach(d => {
  if (!existsSync(d)) mkdirSync(d, { recursive: true });
});

const htmlPath = join(CACHE_DIR, `${baseName}.html`);
const pngPath = join(CACHE_DIR, `${baseName}.png`);
const metaPath = join(CACHE_DIR, `${baseName}.meta.json`);

(async () => {
  let browser, context, page;
  try {
    if (profile) {
      // Contexto persistente (cookies, localStorage)
      const profileDir = join(PROFILES_DIR, profile);
      if (!existsSync(profileDir)) mkdirSync(profileDir, { recursive: true });
      context = await chromium.launchPersistentContext(profileDir, {
        headless: true,
        viewport: { width: 1440, height: 900 }
      });
      page = await context.newPage();
    } else {
      browser = await chromium.launch({ headless: true });
      context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      page = await context.newPage();
    }

    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(waitMs);

    const finalUrl = page.url();
    const title = await page.title();
    const html = await page.content();
    const htmlBytes = Buffer.byteLength(html, 'utf8');

    writeFileSync(htmlPath, html, 'utf8');
    await page.screenshot({ path: pngPath, fullPage: false });

    const meta = {
      url,
      finalUrl,
      title,
      timestamp: new Date().toISOString(),
      profile: profile || null,
      htmlBytes,
      htmlPath,
      pngPath
    };
    writeFileSync(metaPath, JSON.stringify(meta, null, 2));

    // Output minimal para Claude
    console.log(JSON.stringify({
      ok: true,
      title,
      finalUrl,
      htmlPath,
      pngPath,
      htmlBytes
    }));
  } catch (err) {
    console.error(JSON.stringify({ ok: false, error: err.message, url }));
    process.exit(1);
  } finally {
    if (context) await context.close();
    if (browser) await browser.close();
  }
})();
