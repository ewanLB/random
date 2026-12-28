const { test, expect, makeOptions, open } = require('./helpers');

const options = makeOptions(['Sushi', '很長很長很長很長的選項名稱', 'AVeryLongOptionNameWithNoSpacesInItAtAll', 'Pizza', 'Taco', 'Curry']);
const groups = ['Lunch', 'ThisIsAnAbsurdlyLongGroupNameWithNoSpacesAtAllToTestClamping', '週末活動'].map(name => ({ name, options }));

const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const theme of ['cute', 'glass', 'casino', 'cyberpunk']) {
  for (const mode of ['wheel', 'card', 'slot', 'gacha']) {
    test(`${theme} ${mode}: nothing hangs off the side`, async ({ page }, info) => {
      await open(page, { storage: { wheelOptions: options, wheelGroups: groups, wheelTheme: theme, wheelMode: mode } });
      await expect(page.locator('body')).toHaveAttribute('data-theme', theme);
      const widths = info.project.name === 'phone' ? [320, 375, 430] : [768, 1100, 1300, 1440];
      for (const width of widths) {
        await page.setViewportSize({ width, height: 740 });
        expect(await overflow(page), `${width}px wide`).toBeLessThanOrEqual(0);
        const tabs = await page.evaluate(() => {
          const edge = document.getElementById('menu').getBoundingClientRect().right;
          return document.getElementById('menuGacha').getBoundingClientRect().right - edge;
        });
        expect(tabs, `tabs at ${width}px wide`).toBeLessThanOrEqual(0);
      }
    });
  }
}

test('somebody new gets the cute theme, and keeps it', async ({ page }) => {
  await open(page, { storage: { wheelMuted: null } });
  await expect(page.locator('body')).toHaveAttribute('data-theme', 'cute');
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-theme', 'cute');
  await expect(page.locator('#themeSelect')).toHaveValue('cute');
});

// Until the cute theme existed, the theme was saved only when it was changed. Everyone who
// was happy with the default has no saved theme, and must not have the page restyled.
test('somebody who has been here before keeps the look they know', async ({ page }) => {
  await open(page, { storage: { wheelMuted: null, wheelOptions: options, wheelMode: 'wheel' } });
  await expect(page.locator('body')).toHaveAttribute('data-theme', 'glass');
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-theme', 'glass');
});

test('on a phone the wheel and its button fit the first screen, groups or not', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones only');
  await page.setViewportSize({ width: 375, height: 645 });
  await open(page, { storage: { wheelOptions: options, wheelGroups: groups } });
  await expect(page.locator('#groupList')).toBeHidden();
  await expect(page.locator('#startButton')).toBeInViewport({ ratio: 1 });
  await page.click('#menuGacha');
  await expect(page.locator('#gachaMachine')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#startButton')).toBeInViewport({ ratio: 1 });
  await page.click('#groupToggle');
  await expect(page.locator('#groupList')).toBeVisible();
  await page.reload();
  await expect(page.locator('#groupList')).toBeVisible();
});

test('the theme choice is remembered', async ({ page }) => {
  await open(page);
  await page.selectOption('#themeSelect', 'casino');
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-theme', 'casino');
  await expect(page.locator('#themeSelect')).toHaveValue('casino');
});

test('Tab stays inside an open dialog', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no Tab key on a phone');
  await open(page);
  await page.click('#saveButton');
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement.closest('#groupNameModal'))).toBe(true);
  }
});

for (const [width, height] of [[568, 320], [667, 331], [844, 340]]) {
  test(`on its side at ${width}x${height}, a phone shows the game and its button together`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phones only');
    await page.setViewportSize({ width, height });
    await open(page, { storage: { wheelOptions: options, wheelGroups: groups } });
    // Android and Linux fall back to wider fonts than a Mac does.
    await page.addStyleTag({ content: '#menu button { font-family: Verdana, "DejaVu Sans", sans-serif !important; }' });
    for (const [tab, game] of [['#menuWheel', '#wheelContainer'], ['#menuSlot', '#slotMachine'], ['#menuGacha', '#gachaMachine'], ['#menuCard', '.card >> nth=0']]) {
      await page.click(tab);
      await expect(page.locator(game)).toBeInViewport({ ratio: 1 });
      await expect(page.locator('#startButton')).toBeInViewport({ ratio: 1 });
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    }
  });
}

for (const [width, height] of [[320, 568], [375, 548], [667, 331]]) {
  test(`the icon picker fits a ${width}x${height} phone and leaves the keyboard down`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phones only');
    await page.setViewportSize({ width, height });
    await open(page, { storage: { wheelOptions: options } });
    for (const row of [0, 5]) {
      await page.locator('#optionList .icon-btn').nth(row).click();
      await expect(page.locator('#iconPicker')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('#iconSearch')).not.toBeFocused();
      await page.keyboard.press('Escape');
    }
  });
}

test('controls are big enough to touch, and focusing one does not zoom the page', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones only');
  await open(page, { storage: { wheelOptions: options } });
  const fields = page.locator('#themeSelect, #newItem, #optionList input[type="text"], #shareLinkInput, #iconSearch, #iconCustom, #groupNameInput');
  const sizes = await fields.evaluateAll(els => els.map(el => [el.id, parseFloat(getComputedStyle(el).fontSize)]));
  expect(sizes.filter(([, size]) => size < 16)).toEqual([]);
  const targets = page.locator('#themeSelect, #optionList input[type="text"], #optionList .icon-btn');
  const heights = await targets.evaluateAll(els => els.map(el => el.getBoundingClientRect().height));
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(36);
});
