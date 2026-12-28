const { test: base, expect } = require('@playwright/test');

const ICONS = ['🍣', '🥩', '🍜', '🍕', '🍔', '🐱', '🐶', '🚗', '🌸', '🎁'];

const makeOptions = (names) => names.map((text, i) => ({ text, active: true, icon: ICONS[i % ICONS.length] }));

const LUNCH = makeOptions(['Sushi', 'Steak', 'Ramen']);

// Every test fails on an uncaught page error, not just the ones that look for it.
const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    // Webfonts are decoration; without them the suite runs offline and faster.
    await page.route(/fonts\.(googleapis|gstatic)\.com/, route => route.abort());
    await use(page);
    expect(errors, 'uncaught errors on the page').toEqual([]);
  }
});

// Seed localStorage once, so a reload inside a test sees what the app itself saved.
async function open(page, { storage = {}, path = '', clock = false } = {}) {
  if (clock) await page.clock.install();
  const seed = {};
  for (const [key, value] of Object.entries({ wheelMuted: 'true', ...storage })) {
    if (value !== null) seed[key] = typeof value === 'string' ? value : JSON.stringify(value);
  }
  await page.addInitScript(values => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const key in values) localStorage.setItem(key, values[key]);
  }, seed);
  await page.goto(path);
}

async function setMode(page, mode) {
  const button = page.locator({ wheel: '#menuWheel', card: '#menuCard', slot: '#menuSlot' }[mode]);
  if (!await button.isVisible()) await page.locator('#menuToggle').click();
  await button.click();
}

const stored = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
const rows = page => page.locator('#optionList li');
const rowTexts = page => page.locator('#optionList li input[type="text"]').evaluateAll(els => els.map(e => e.value));
const winner = page => page.locator('#modalContent');

module.exports = { test, expect, makeOptions, LUNCH, open, setMode, stored, rows, rowTexts, winner };
