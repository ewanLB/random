const { test, expect, LUNCH, open, stored, rows, rowTexts } = require('./helpers');

test('a first visit starts with three options', async ({ page }) => {
  await open(page);
  expect((await rowTexts(page)).sort()).toEqual(['Option 1', 'Option 2', 'Option 3']);
});

test('adding an option saves it with an unused icon', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH } });
  await page.fill('#newItem', '  Curry  ');
  await page.press('#newItem', 'Enter');
  expect(await rowTexts(page)).toEqual(['Sushi', 'Steak', 'Ramen', 'Curry']);
  await expect(page.locator('#newItem')).toHaveValue('');
  const saved = await stored(page, 'wheelOptions');
  expect(new Set(saved.map(o => o.icon)).size).toBe(4);
  await page.reload();
  expect(await rowTexts(page)).toEqual(['Sushi', 'Steak', 'Ramen', 'Curry']);
});

test('a blank option is refused, and typing clears the message', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH } });
  await page.fill('#newItem', '   ');
  await page.press('#newItem', 'Enter');
  await expect(page.locator('#addError')).toBeVisible();
  await expect(page.locator('#newItem')).toBeFocused();
  await expect(rows(page)).toHaveCount(3);
  await page.locator('#newItem').pressSequentially('x');
  await expect(page.locator('#addError')).toBeHidden();
});

test('renaming an option is saved', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH } });
  await rows(page).nth(1).locator('input[type="text"]').fill('Burger');
  await page.reload();
  expect(await rowTexts(page)).toEqual(['Sushi', 'Burger', 'Ramen']);
});

test('switching an option off drops it to the end and re-splits the odds', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH } });
  await rows(page).first().locator('input[type="checkbox"]').click();
  expect(await rowTexts(page)).toEqual(['Steak', 'Ramen', 'Sushi']);
  await expect(rows(page).nth(0)).toContainText('50.0%');
  await expect(rows(page).nth(2)).toContainText('0.0%');
  expect((await stored(page, 'wheelOptions')).map(o => o.active)).toEqual([true, true, false]);
});

test('deleting an option is saved', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH } });
  await page.getByRole('button', { name: 'Remove "Steak"' }).click();
  await page.reload();
  expect(await rowTexts(page)).toEqual(['Sushi', 'Ramen']);
});

test('reset asks first', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH } });
  await page.click('#resetButton');
  await page.click('#confirmCancel');
  expect(await rowTexts(page)).toEqual(['Sushi', 'Steak', 'Ramen']);
  await page.click('#resetButton');
  await page.click('#confirmOk');
  expect((await rowTexts(page)).sort()).toEqual(['Option 1', 'Option 2', 'Option 3']);
});

test('options saved as plain strings by the first version still load', async ({ page }) => {
  await open(page, { storage: { wheelOptions: ['Tea', 'Coffee'] } });
  expect(await rowTexts(page)).toEqual(['Tea', 'Coffee']);
  expect((await stored(page, 'wheelOptions')).every(o => o.active && o.icon)).toBe(true);
});

test('icon picker: search, pick, and persist', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH } });
  await rows(page).first().locator('.icon-btn').click();
  await page.fill('#iconSearch', 'pizza');
  await page.press('#iconSearch', 'Enter');
  await expect(page.locator('#iconPicker')).toBeHidden();
  await expect(rows(page).first().locator('.icon-btn')).toHaveText('🍕');
  await page.reload();
  await expect(rows(page).first().locator('.icon-btn')).toHaveText('🍕');
});

test('the mute choice is remembered', async ({ page, isMobile }) => {
  test.fixme(isMobile, 'an option row sits on top of the mute button in Safari');
  await open(page, { storage: { wheelMuted: 'false' } });
  await expect(page.locator('#muteButton')).toHaveText('🔊');
  await page.click('#muteButton');
  await page.reload();
  await expect(page.locator('#muteButton')).toHaveText('🔇');
});
