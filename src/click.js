// CHROMAN · click.js
// Navega a una URL, hace click en un selector, captura snapshot post-click
// Devuelve JSON minimal. El HTML post-click se guarda en CHROMAN_CACHE.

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
const PROFILES_DIR = join(ROOT, 'CHROMAN_PROFILES');

const args = process.argv.slice(2);
if (args.length < 2) {
  console.error(JSON.stringify({ ok: false, error: 'Usage: click <url> <selector> [--profile=name] [--wait=ms]' }));
  process.exit(1);
}

const url = args[0];
const selector = args[1];
const profileArg = args.find(a => a.startsWith('--profile='));
const profile = profileArg ? profileArg.substring('--profile='.length) : null;
const waitArg = args.find(a => a.startsWith('--wait='));
const waitMs = waitArg ? parseInt(waitArg.substring('--wait='.length)) : 2000;

const urlHash = createHash('md5').update(url + selector).digest('hex').substring(0, 8);
const timestamp = new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19);
const baseName = `${timestamp}_click_${urlHash}`;

if (!existsSync(CACHE_DIR)) mkdirSync(CACHE_DIR, { recursive: true });
const htmlPath = join(CACHE_DIR, `${baseName}.html`);
const pngPath = join(CACHE_DIR, `${baseName}.png`);

(async () => {
  let browser, context, page;
  try {
    if (profile) {
      context = await chromium.launchPersistentContext(join(PROFILES_DIR, profile), {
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
    await page.waitForSelector(selector, { timeout: 15000 });
    await page.click(selector);
    await page.waitForTimeout(waitMs);

    const finalUrl = page.url();
    const title = await page.title();
    const html = await page.content();

    writeFileSync(htmlPath, html, 'utf8');
    await page.screenshot({ path: pngPath });

    console.log(JSON.stringify({
      ok: true,
      clicked: selector,
      finalUrl,
      title,
      htmlPath,
      pngPath,
      htmlBytes: Buffer.byteLength(html, 'utf8')
    }));
  } catch (err) {
    console.error(JSON.stringify({ ok: false, error: err.message, url, selector }));
    process.exit(1);
  } finally {
    if (context) await context.close();
    if (browser) await browser.close();
  }
})();
