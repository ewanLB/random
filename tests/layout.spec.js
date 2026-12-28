const { test, expect, makeOptions, open } = require('./helpers');

const options = makeOptions(['Sushi', '很長很長很長很長的選項名稱', 'AVeryLongOptionNameWithNoSpacesInItAtAll', 'Pizza', 'Taco', 'Curry']);
const groups = ['Lunch', 'ThisIsAnAbsurdlyLongGroupNameWithNoSpacesAtAllToTestClamping', '週末活動'].map(name => ({ name, options }));

const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const theme of ['glass', 'casino', 'cyberpunk']) {
  for (const mode of ['wheel', 'card', 'slot']) {
    test(`${theme} ${mode}: nothing hangs off the side`, async ({ page }, info) => {
      await open(page, { storage: { wheelOptions: options, wheelGroups: groups, wheelTheme: theme, wheelMode: mode } });
      await expect(page.locator('body')).toHaveAttribute('data-theme', theme);
      const widths = info.project.name === 'phone' ? [320, 375, 430] : [768, 1100, 1300, 1440];
      for (const width of widths) {
        await page.setViewportSize({ width, height: 740 });
        expect(await overflow(page), `${width}px wide`).toBeLessThanOrEqual(0);
      }
    });
  }
}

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
