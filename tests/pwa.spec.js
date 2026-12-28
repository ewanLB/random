const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { test, expect, LUNCH, open, rowTexts } = require('./helpers');

const root = path.join(__dirname, '..');

test('the release stamp is up to date', () => {
  execFileSync('node', ['scripts/stamp.js', '--check'], { cwd: root });
});

test('the manifest is linked and every icon is the size it says', async ({ page, request }) => {
  await open(page);
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await request.get(href)).json();
  expect(manifest.display).toBe('standalone');
  for (const icon of manifest.icons) {
    const png = fs.readFileSync(path.join(root, icon.src));
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.src).toBe(icon.sizes);
  }
});

test('the bar around the page follows the theme', async ({ page }) => {
  await open(page, { storage: { wheelTheme: 'casino' } });
  const bar = page.locator('meta[name="theme-color"]');
  await expect(bar).toHaveAttribute('content', '#1a0000');
  await page.selectOption('#themeSelect', 'cute');
  await expect(bar).toHaveAttribute('content', '#fff6ea');
});

test('the install button only shows when the browser offers to install', async ({ page }) => {
  await open(page);
  const button = page.locator('#installButton');
  await expect(button).toBeHidden();
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt');
    event.prompt = () => { window.prompted = true; };
    window.dispatchEvent(event);
  });
  await button.click();
  expect(await page.evaluate(() => window.prompted)).toBe(true);
  await expect(button).toBeHidden();
});

test.describe('service worker', () => {
  test.use({ serviceWorkers: 'allow' });
  test.skip(({ browserName }) => browserName !== 'chromium', 'Playwright only drives them in Chromium');

  const installed = page => page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
    }
  });

  test('opens and plays without a network', async ({ page, context }) => {
    await open(page, { storage: { wheelOptions: LUNCH } });
    await installed(page);
    await context.setOffline(true);
    await page.goto('?utm_source=chat');
    expect(await rowTexts(page)).toEqual(['Sushi', 'Steak', 'Ramen']);
    await expect(page.locator('#title')).toHaveCSS('text-align', 'center');
    await page.click('#menuCard');
    await expect(page.locator('.card')).toHaveCount(3);
    // Safari plays sound only if it can ask for it in pieces.
    const piece = await page.evaluate(async () => {
      const response = await fetch('clap.m4a', { headers: { Range: 'bytes=0-1' } });
      return [response.status, response.headers.get('Content-Range'), (await response.arrayBuffer()).byteLength];
    });
    expect(piece).toEqual([206, `bytes 0-1/${fs.statSync(path.join(root, 'clap.m4a')).size}`, 2]);
  });

  test('online, a new version of the page shows at once', async ({ page, context }) => {
    await open(page);
    await installed(page);
    await context.route(url => url.pathname === '/', async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body: (await response.text()).replace('<title>Random Wheel', '<title>Newer') });
    });
    await page.reload();
    await expect(page).toHaveTitle('Newer');
  });
});
