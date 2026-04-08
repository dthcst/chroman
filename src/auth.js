// CHROMAN · auth.js
// Abre una ventana Chrome VISIBLE con perfil persistente.
// El CEO loguea manualmente la plataforma (Shopify, Meta, Google, Odoo, etc).
// Al cerrar la ventana, las cookies y localStorage quedan guardados en CHROMAN_PROFILES/<nombre>

import { chromium as _chromium } from 'playwright-extra';
import stealth from 'puppeteer-extra-plugin-stealth';
_chromium.use(stealth());
const chromium = _chromium;
import { mkdirSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const PROFILES_DIR = join(ROOT, 'CHROMAN_PROFILES');

const args = process.argv.slice(2);
if (args.length < 1) {
  console.error(JSON.stringify({ ok: false, error: 'Usage: auth <profile-name> [start-url]' }));
  process.exit(1);
}

const profile = args[0];
const startUrl = args[1] || 'about:blank';

if (!existsSync(PROFILES_DIR)) mkdirSync(PROFILES_DIR, { recursive: true });
const profileDir = join(PROFILES_DIR, profile);
if (!existsSync(profileDir)) mkdirSync(profileDir, { recursive: true });

(async () => {
  try {
    console.error(`[CHROMAN] Opening visible Chrome for profile "${profile}". Login and CLOSE THE WINDOW when done.`);
    const context = await chromium.launchPersistentContext(profileDir, {
      headless: false,
      viewport: { width: 1440, height: 900 },
      args: ['--disable-blink-features=AutomationControlled']
    });

    const page = context.pages()[0] || await context.newPage();
    if (startUrl !== 'about:blank') {
      await page.goto(startUrl, { waitUntil: 'domcontentloaded' }).catch(() => {});
    }

    // Esperar a que el CEO cierre el contexto manualmente
    await new Promise(resolve => context.on('close', resolve));

    console.log(JSON.stringify({
      ok: true,
      profile,
      profilePath: profileDir,
      message: `Profile "${profile}" saved. Use --profile=${profile} in snapshot/click/fill commands.`
    }));
  } catch (err) {
    console.error(JSON.stringify({ ok: false, error: err.message }));
    process.exit(1);
  }
})();
