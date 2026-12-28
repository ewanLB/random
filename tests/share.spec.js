const { test, expect, LUNCH, open, stored, rowTexts } = require('./helpers');

// Made by the version live before this suite existed. Links like it are already sitting in
// people's chats, so this constant must keep working and must never be regenerated.
const OLD_LINK = '#s=eyJ2IjoxLCJuIjoi5Y2I6aSQIiwibyI6W1si5aO95Y-4Iiwi8J-NoyIsMV0sWyJTdGVhayAmIDxiPmNoaXBzPC9iPiIsIvCfpakiLDBdXX0';
const OLD_OPTIONS = [
  { text: '壽司', icon: '🍣', active: true },
  { text: 'Steak & <b>chips</b>', icon: '🥩', active: false }
];

test('a link made by an earlier version still loads', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH }, path: OLD_LINK });
  await expect(page.locator('#shareLoadInfo')).toContainText('午餐');
  // Shown as text: option names from a link are never treated as markup.
  await expect(page.locator('#shareLoadInfo')).toContainText('<b>chips</b>');
  await page.click('#shareLoadOk');
  expect(await stored(page, 'wheelOptions')).toEqual(OLD_OPTIONS.map(o => expect.objectContaining(o)));
  const groups = await stored(page, 'wheelGroups');
  expect(groups.map(g => g.name)).toEqual(['午餐']);
  expect(page.url()).not.toContain('#s=');
});

test('declining a link changes nothing', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH }, path: OLD_LINK });
  await page.click('#shareLoadCancel');
  expect(await rowTexts(page)).toEqual(['Sushi', 'Steak', 'Ramen']);
  expect(await stored(page, 'wheelGroups')).toBeNull();
});

test('a shared group never replaces one of yours with the same name', async ({ page }) => {
  await open(page, { storage: { wheelGroups: [{ name: '午餐', options: LUNCH }] }, path: OLD_LINK });
  await page.click('#shareLoadOk');
  const groups = await stored(page, 'wheelGroups');
  expect(groups.map(g => g.name)).toEqual(['午餐', '午餐 (2)']);
  expect(groups[0].options.map(o => o.text)).toEqual(['Sushi', 'Steak', 'Ramen']);
});

test('opening the same link again does not pile up copies', async ({ page }) => {
  await open(page, { path: OLD_LINK });
  await page.click('#shareLoadOk');
  await page.reload();
  // Pasting a link into the open tab only changes the hash; the page does not reload.
  await page.evaluate(hash => { location.hash = hash; }, OLD_LINK);
  await page.click('#shareLoadOk');
  expect(await stored(page, 'wheelGroups')).toHaveLength(1);
});

test('the link the share dialog makes opens with the same options', async ({ page, browser }) => {
  const mine = [...LUNCH.slice(0, 2), { ...LUNCH[2], text: '拉麵 🍜', active: false }];
  await open(page, { storage: { wheelOptions: mine } });
  await page.click('#shareButton');
  const link = await page.locator('#shareLinkInput').inputValue();
  expect(link).toContain('#s=');
  const other = await browser.newPage();
  await other.goto(link);
  await other.click('#shareLoadOk');
  expect(await stored(other, 'wheelOptions')).toEqual(mine.map(o => expect.objectContaining(o)));
  await other.close();
});

test('a damaged link is ignored', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH }, path: '#s=not-a-real-code' });
  await expect(page.locator('#shareLoadModal')).toBeHidden();
  expect(await rowTexts(page)).toEqual(['Sushi', 'Steak', 'Ramen']);
});

// On an iPhone the installed app has storage of its own and links open in Safari instead.
test('pasting a share link into the option field offers to load it', async ({ page, baseURL }) => {
  await open(page, { storage: { wheelOptions: LUNCH } });
  await page.fill('#newItem', baseURL + OLD_LINK);
  await page.click('#addForm button');
  await expect(page.locator('#shareLoadInfo')).toContainText('午餐');
  await page.click('#shareLoadOk');
  expect(await rowTexts(page)).toEqual(['壽司', 'Steak & <b>chips</b>']);
  await expect(page.locator('#newItem')).toHaveValue('');
});

test('a cut-off share link says so; other links are ordinary options', async ({ page, baseURL }) => {
  await open(page, { storage: { wheelOptions: LUNCH } });
  await page.fill('#newItem', baseURL + OLD_LINK.slice(0, 40));
  await page.click('#addForm button');
  await expect(page.locator('#addError')).toContainText('damaged or incomplete');
  await page.fill('#newItem', 'https://example.com/?s=pizza');
  await page.click('#addForm button');
  expect(await rowTexts(page)).toEqual(['Sushi', 'Steak', 'Ramen', 'https://example.com/?s=pizza']);
});
