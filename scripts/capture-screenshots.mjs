#!/usr/bin/env node
/**
 * Script unificado de capturas visuales para UI y QA (MultiPiezas v3).
 *
 * Requisitos (instalar una sola vez en tu PC, fuera de package.json):
 *   npm i --no-save playwright && npx playwright install chromium
 *
 * Uso (sitio público /):
 *   node scripts/capture-screenshots.mjs
 *
 * Opciones:
 *   --url https://multipiezas.web.app   URL objetivo (default: https://multipiezas.web.app)
 *   --commit 3f86053                    Hash corto para nombres de archivo (default: git rev-parse --short HEAD)
 *   --admin                             También captura 03-Admin/ usando .playwright/admin-state.json
 *   --login                             Abre Chromium visible para iniciar sesión en /admin y guarda admin-state.json
 */

import { execSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import readline from 'node:readline/promises';

const args = process.argv.slice(2);
function getFlagValue(flag, fallback) {
  const idx = args.indexOf(flag);
  if (idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith('--')) {
    return args[idx + 1];
  }
  return fallback;
}

const BASE_URL = getFlagValue('--url', 'https://multipiezas.web.app').replace(/\/$/, '');
const INCLUDE_ADMIN = args.includes('--admin');
const DO_LOGIN = args.includes('--login');

let COMMIT = getFlagValue('--commit', '');
if (!COMMIT) {
  try {
    COMMIT = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    COMMIT = 'local';
  }
}

const OUT_ROOT = resolve(process.cwd(), 'screenshots', COMMIT);
const DIR_DESKTOP = resolve(OUT_ROOT, '01-Desktop');
const DIR_MOBILE = resolve(OUT_ROOT, '02-Movil');
const DIR_ADMIN = resolve(OUT_ROOT, '03-Admin');
const AUTH_STATE_PATH = resolve(process.cwd(), '.playwright', 'admin-state.json');

mkdirSync(DIR_DESKTOP, { recursive: true });
mkdirSync(DIR_MOBILE, { recursive: true });
if (INCLUDE_ADMIN || DO_LOGIN) {
  mkdirSync(DIR_ADMIN, { recursive: true });
  mkdirSync(resolve(process.cwd(), '.playwright'), { recursive: true });
}

let playwright;
try {
  playwright = await import('playwright');
} catch {
  console.error('No se encontró "playwright". Instalalo una sola vez con:');
  console.error('  npm i --no-save playwright && npx playwright install chromium');
  process.exit(1);
}

const { chromium } = playwright;

async function waitForAssets(page, { onlyVisible = true } = {}) {
  await page.evaluate(async (visibleOnly) => {
    await document.fonts.ready;
    const vh = window.innerHeight || 900;
    const imgs = Array.from(document.querySelectorAll('img')).filter((img) => {
      if (!visibleOnly) return true;
      const rect = img.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.top < vh + 200 && rect.bottom > -200;
    });
    await Promise.all(
      imgs.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((resolveImg) => {
          img.addEventListener('load', resolveImg, { once: true });
          img.addEventListener('error', resolveImg, { once: true });
          setTimeout(resolveImg, 6000);
        });
      })
    );
  }, onlyVisible);
  await page.waitForTimeout(250);
}

async function scrollToLoadAllLazyImages(page) {
  await page.evaluate(async () => {
    const step = 600;
    const maxScroll = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
    for (let y = 0; y <= maxScroll; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await waitForAssets(page, { onlyVisible: false });
}

async function waitForCatalog(page) {
  await page.waitForSelector('section#catalogo article, section#catalogo [role="alert"], section#catalogo .border-dashed', {
    timeout: 15000,
  });
  await waitForAssets(page, { onlyVisible: true });
  const count = await page.locator('section#catalogo article').count();
  console.log(`  Productos cargados en DOM: ${count}`);
  return count;
}

async function resetCartAndReload(page) {
  await page.evaluate(() => {
    localStorage.removeItem('multipiezas-cart-v3');
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitForCatalog(page);
}

async function openThreeTierPriceSelect(page) {
  const buttons = page.locator('section#catalogo article button[aria-haspopup="listbox"]');
  const total = await buttons.count();
  if (total === 0) return false;

  for (let i = 0; i < total; i++) {
    const btn = buttons.nth(i);
    await btn.scrollIntoViewIfNeeded();
    await btn.click();
    await page.waitForTimeout(200);
    const options = page.locator('[role="listbox"] [role="option"]');
    const optCount = await options.count();
    if (optCount >= 3) {
      const altOption = options.filter({ hasText: 'Alternativo' }).first();
      if ((await altOption.count()) > 0) {
        await altOption.click();
        await page.waitForTimeout(150);
        await btn.click();
        await page.waitForTimeout(250);
      }
      return true;
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
  }

  // Fallback: abre el primer PriceSelect disponible.
  const first = buttons.first();
  await first.scrollIntoViewIfNeeded();
  await first.click();
  await page.waitForTimeout(250);
  return true;
}

async function runLogin(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded' });
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  await rl.question(
    '\nIniciá sesión con tu cuenta Google de administrador en la ventana de Chromium.\n' +
      'Cuando veas el inventario cargado en /admin, presioná ENTER acá para guardar la sesión... '
  );
  rl.close();
  await context.storageState({ path: AUTH_STATE_PATH, indexedDB: true });
  await context.close();
  console.log(`Sesión guardada en ${AUTH_STATE_PATH} (ignorada por Git).`);
}

async function captureDesktop(browser) {
  console.log('\n=== 01-Desktop (1440x900) ===');
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await waitForCatalog(page);

  // 1. Hero + fila 1 + hover en FAB de WhatsApp
  const fab = page.locator('button[aria-label^="Consultar por WhatsApp"]');
  await fab.hover();
  await page.waitForTimeout(300);
  await page.screenshot({ path: resolve(DIR_DESKTOP, `desktop_1440x900_${COMMIT}_hero-y-fila1.png`) });

  // Quitar hover moviendo mouse a esquina superior izquierda
  await page.mouse.move(10, 10);
  await page.waitForTimeout(150);

  // 2. Card #1 seleccionada + hover en Card #2 (incluye toast bajo header)
  const catalogHeading = page.locator('section#catalogo h2').first();
  await catalogHeading.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  const cards = page.locator('section#catalogo article');
  if ((await cards.count()) >= 2) {
    await cards.nth(0).locator('button').first().click();
    await page.waitForTimeout(200);
    await cards.nth(1).hover();
    await page.waitForTimeout(250);
  }
  await page.screenshot({
    path: resolve(DIR_DESKTOP, `desktop_1440x900_${COMMIT}_card-hover-vs-seleccionada.png`),
  });

  // Limpiar carrito y toast antes de capturar PriceSelect
  await resetCartAndReload(page);

  // 3. PriceSelect abierto (3 calidades + Alternativo seleccionado)
  const opened = await openThreeTierPriceSelect(page);
  if (opened) {
    await page.screenshot({
      path: resolve(DIR_DESKTOP, `desktop_1440x900_${COMMIT}_priceselect-abierto.png`),
    });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
  } else {
    console.warn('  [AVISO] No se encontró ningún PriceSelect desplegable en desktop.');
  }

  // Limpiar auto-selección/toast provocados por PriceSelect
  await resetCartAndReload(page);

  // 4. Filtros activos (chips + contador de resultados)
  const searchInput = page.locator('section#catalogo input[type="search"]');
  if ((await searchInput.count()) > 0) {
    await searchInput.scrollIntoViewIfNeeded();
    await searchInput.fill('a');
    await page.waitForTimeout(300);
    await waitForAssets(page, { onlyVisible: true });
    await page.screenshot({
      path: resolve(DIR_DESKTOP, `desktop_1440x900_${COMMIT}_filtros-activos.png`),
    });
    const clearAll = page.locator('section#catalogo button:has-text("Limpiar todo")');
    if ((await clearAll.count()) > 0) {
      await clearAll.click();
    } else {
      await searchInput.fill('');
    }
    await page.waitForTimeout(250);
  }

  // 5. Footer + hover en WhatsappFloat (sin selección ni toast)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(300);
  await fab.hover();
  await page.waitForTimeout(300);
  await page.screenshot({
    path: resolve(DIR_DESKTOP, `desktop_1440x900_${COMMIT}_fab-hover-footer.png`),
  });

  // 6. Catálogo fullPage limpio
  await page.mouse.move(10, 10);
  await scrollToLoadAllLazyImages(page);
  await page.screenshot({
    path: resolve(DIR_DESKTOP, `desktop_1440x900_${COMMIT}_catalogo-full.png`),
    fullPage: true,
  });

  await context.close();
}

async function captureMobile(browser) {
  console.log('\n=== 02-Movil (390x844) ===');
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await waitForCatalog(page);

  // 7. Hero + filtros + fila 1 + FAB
  await page.screenshot({
    path: resolve(DIR_MOBILE, `movil_390x844_${COMMIT}_hero-filtros-fila1.png`),
  });

  // 8. PriceSelect bottom-sheet
  const opened = await openThreeTierPriceSelect(page);
  if (opened) {
    await page.screenshot({
      path: resolve(DIR_MOBILE, `movil_390x844_${COMMIT}_priceselect-sheet.png`),
    });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  } else {
    console.warn('  [AVISO] No se encontró ningún PriceSelect desplegable en móvil.');
  }

  // Reiniciar carrito para garantizar exactamente 2 repuestos seleccionados en CartModal
  await resetCartAndReload(page);

  // 9. CartModal con 2 repuestos y cantidad 2x en el primero (nombre vacío, CTA verde activo; NO clic en wa.me)
  const cards = page.locator('section#catalogo article');
  if ((await cards.count()) >= 2) {
    await cards.nth(0).locator('button').first().click();
    await page.waitForTimeout(150);
    await cards.nth(1).locator('button').first().click();
    await page.waitForTimeout(200);
  }
  await page.locator('button[aria-label^="Consultar por WhatsApp"]').click();
  await page.waitForSelector('#cart-modal-title', { timeout: 5000 });
  const incBtn = page.locator('button[aria-label^="Aumentar cantidad"]').first();
  if ((await incBtn.count()) > 0) {
    await incBtn.click();
    await page.waitForTimeout(150);
  }
  await waitForAssets(page, { onlyVisible: true });
  await page.screenshot({
    path: resolve(DIR_MOBILE, `movil_390x844_${COMMIT}_cartmodal-con-items.png`),
  });

  // 10. CartModal con nombre + confirmación "¿Confirmar?" de Limpiar
  await page.fill('#clientName', 'Juan Pérez');
  const clearBtn = page.locator('button:has-text("Limpiar")').first();
  if ((await clearBtn.count()) > 0) {
    await clearBtn.click();
  }
  await page.waitForTimeout(200);
  await page.screenshot({
    path: resolve(DIR_MOBILE, `movil_390x844_${COMMIT}_cartmodal-listo.png`),
  });

  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);

  // 11. Footer + HowItWorks + WhatsappFloat (con badge)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await waitForAssets(page, { onlyVisible: true });
  await page.screenshot({
    path: resolve(DIR_MOBILE, `movil_390x844_${COMMIT}_footer-y-fab.png`),
  });

  await context.close();

  // 320x640
  console.log('\n=== 02-Movil (320x640) ===');
  const ctx320 = await browser.newContext({
    viewport: { width: 320, height: 640 },
    isMobile: true,
    hasTouch: true,
  });
  const page320 = await ctx320.newPage();
  await page320.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await waitForCatalog(page320);

  // 12. Footer en 320x640
  await page320.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page320.waitForTimeout(250);
  await page320.screenshot({
    path: resolve(DIR_MOBILE, `movil_320x640_${COMMIT}_footer.png`),
  });

  // 13. FullPage en 320x640 (scroll progresivo para cargar lazy images)
  await scrollToLoadAllLazyImages(page320);
  await page320.screenshot({
    path: resolve(DIR_MOBILE, `movil_320x640_${COMMIT}_full.png`),
    fullPage: true,
  });

  await ctx320.close();
}

async function captureAdmin(browser) {
  if (!existsSync(AUTH_STATE_PATH)) {
    console.warn(
      `\n[AVISO] No existe ${AUTH_STATE_PATH}. Ejecutá primero:\n` +
        '  node scripts/capture-screenshots.mjs --login'
    );
    return;
  }

  console.log('\n=== 03-Admin (1440x900) ===');
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    storageState: AUTH_STATE_PATH,
  });
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/admin`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('table tbody tr, button:has-text("Nuevo repuesto")', {
    timeout: 15000,
  });
  await waitForAssets(page, { onlyVisible: true });

  await page.screenshot({
    path: resolve(DIR_ADMIN, `admin_1440x900_${COMMIT}_listado-inventario.png`),
  });

  const editBtn = page.locator('table tbody tr button[aria-label^="Editar "]').first();
  if ((await editBtn.count()) > 0) {
    await editBtn.click();
    await page.waitForSelector('#mp-name', { timeout: 5000 });
    await page.waitForTimeout(250);
    await page.screenshot({
      path: resolve(DIR_ADMIN, `admin_1440x900_${COMMIT}_product-form-modal.png`),
    });
  } else {
    console.warn('  [AVISO] No se encontró botón Editar en la tabla de /admin.');
  }

  await context.close();
}

const browser = await chromium.launch({ headless: !DO_LOGIN });
try {
  if (DO_LOGIN) {
    await runLogin(browser);
  } else {
    await captureDesktop(browser);
    await captureMobile(browser);
    if (INCLUDE_ADMIN) {
      await captureAdmin(browser);
    }
    console.log(`\nListo. Capturas guardadas en: ${OUT_ROOT}`);
  }
} finally {
  await browser.close();
}
