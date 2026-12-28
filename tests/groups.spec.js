const { test, expect, LUNCH, makeOptions, open, stored, rowTexts } = require('./helpers');

const GROUPS = [
  { name: 'Lunch', options: LUNCH },
  { name: '週末活動', options: makeOptions(['爬山', '電影']) }
];
const groupRow = (page, name) => page.locator('#groupList li').filter({ hasText: name });

// Phones fold the list away; open it when it is folded.
async function showGroups(page) {
  if (!await page.locator('#groupList').isVisible()) await page.locator('#groupToggle').click();
}

async function saveAs(page, name) {
  await page.click('#saveButton');
  await page.fill('#groupNameInput', name);
  await page.press('#groupNameInput', 'Enter');
}

test('save the current options, then load them back', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH } });
  await expect(page.locator('#groupPanel')).toBeHidden();
  await saveAs(page, 'Lunch');
  await page.click('#saveConfirmOk');
  await page.getByRole('button', { name: 'Remove "Sushi"' }).click();
  await page.reload();
  await showGroups(page);
  await expect(groupRow(page, 'Lunch')).toContainText('3 options');
  await page.getByRole('button', { name: 'Load "Lunch"' }).click();
  expect(await rowTexts(page)).toEqual(['Sushi', 'Steak', 'Ramen']);
});

test('a group needs a name', async ({ page }) => {
  await open(page);
  await saveAs(page, '   ');
  await expect(page.locator('#groupNameError')).toBeVisible();
  await expect(page.locator('#groupNameModal')).toBeVisible();
  expect(await stored(page, 'wheelGroups')).toBeNull();
  await page.keyboard.press('Escape');
  await expect(page.locator('#groupNameModal')).toBeHidden();
});

test('saving over a group asks first, ignoring case', async ({ page }) => {
  await open(page, { storage: { wheelOptions: makeOptions(['Only one']), wheelGroups: GROUPS } });
  await saveAs(page, 'LUNCH');
  await expect(page.locator('#confirmModal')).toBeVisible();
  await page.click('#confirmCancel');
  expect((await stored(page, 'wheelGroups'))[0].options).toHaveLength(3);
  await saveAs(page, 'LUNCH');
  await page.click('#confirmOk');
  const groups = await stored(page, 'wheelGroups');
  expect(groups).toHaveLength(2);
  expect(groups[0].options.map(o => o.text)).toEqual(['Only one']);
});

test('deleting a group asks first', async ({ page }) => {
  await open(page, { storage: { wheelGroups: GROUPS } });
  await showGroups(page);
  await page.getByRole('button', { name: 'Delete group "Lunch"' }).click();
  await page.click('#confirmCancel');
  await expect(page.locator('#groupList li')).toHaveCount(2);
  await page.getByRole('button', { name: 'Delete group "Lunch"' }).click();
  await page.click('#confirmOk');
  expect((await stored(page, 'wheelGroups')).map(g => g.name)).toEqual(['週末活動']);
});

test('editing the list after loading a group leaves the saved group alone', async ({ page }) => {
  await open(page, { storage: { wheelGroups: GROUPS } });
  await showGroups(page);
  await page.getByRole('button', { name: 'Load "Lunch"' }).click();
  await page.getByRole('button', { name: 'Remove "Sushi"' }).click();
  expect((await stored(page, 'wheelGroups'))[0].options).toHaveLength(3);
});

