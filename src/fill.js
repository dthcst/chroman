// CHROMAN · fill.js
// Navega a URL, rellena un input/textarea, opcionalmente hace submit o click en otro selector
// Uso: fill <url> <selector> <value> [--submit=selector] [--profile=name]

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
if (args.length < 3) {
  console.error(JSON.stringify({ ok: false, error: 'Usage: fill <url> <selector> <value> [--submit=selector] [--profile=name]' }));
  process.exit(1);
}

const url = args[0];
const selector = args[1];
const value = args[2];
const submitArg = args.find(a => a.startsWith('--submit='));
const submitSelector = submitArg ? submitArg.substring('--submit='.length) : null;
const profileArg = args.find(a => a.startsWith('--profile='));
const profile = profileArg ? profileArg.substring('--profile='.length) : null;

const urlHash = createHash('md5').update(url + selector).digest('hex').substring(0, 8);
const timestamp = new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19);
const baseName = `${timestamp}_fill_${urlHash}`;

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

    // Triple click + type para que frameworks reactivos (React/Vue) registren el cambio
    await page.click(selector, { clickCount: 3 });
    await page.keyboard.press('Delete');
    await page.type(selector, value, { delay: 20 });

    if (submitSelector) {
      await page.click(submitSelector);
      await page.waitForTimeout(2000);
    }

    const html = await page.content();
    writeFileSync(htmlPath, html, 'utf8');
    await page.screenshot({ path: pngPath });

    console.log(JSON.stringify({
      ok: true,
      filled: selector,
      value: value.length > 50 ? value.substring(0, 50) + '...' : value,
      submitted: !!submitSelector,
      finalUrl: page.url(),
      htmlPath,
      pngPath
    }));
  } catch (err) {
    console.error(JSON.stringify({ ok: false, error: err.message, url, selector }));
    process.exit(1);
  } finally {
    if (context) await context.close();
    if (browser) await browser.close();
  }
})();
