const { test, expect, LUNCH, makeOptions, open, setMode, winner } = require('./helpers');

// Longer than the slowest wheel spin.
const SPIN_MS = 9000;

// What the pointer at 12 o'clock is actually over, worked out from the drawn angle.
const underPointer = page => page.evaluate(() => {
  const active = options.filter(o => o.active);
  const turn = Math.PI * 2;
  const offset = (((Math.PI * 1.5 - startAngle) % turn) + turn) % turn;
  return active[Math.floor(offset / (turn / active.length)) % active.length].text;
});

test.describe('wheel', () => {
  test('a click spins it and announces the option under the pointer', async ({ page }) => {
    await open(page, { storage: { wheelOptions: LUNCH }, clock: true });
    await page.click('#wheel');
    await page.clock.runFor(1000);
    await expect(page.locator('#modalOverlay')).toBeHidden();
    await page.clock.runFor(SPIN_MS);
    await expect(page.locator('#modalOverlay')).toBeVisible();
    await expect(winner(page)).toContainText(await underPointer(page));
    await winner(page).click();
    await expect(page.locator('#modalOverlay')).toBeHidden();
  });

  test('works from the keyboard', async ({ page }) => {
    await open(page, { storage: { wheelOptions: LUNCH }, clock: true });
    await page.focus('#wheel');
    await page.keyboard.press('Enter');
    await page.clock.runFor(SPIN_MS);
    await expect(page.locator('#modalOverlay')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#modalOverlay')).toBeHidden();
    await expect(page.locator('#wheel')).toBeFocused();
  });

  test('never lands on an option that is switched off', async ({ page }) => {
    const [a, b, c] = LUNCH;
    await open(page, { storage: { wheelOptions: [a, { ...b, active: false }, { ...c, active: false }] }, clock: true });
    await page.click('#wheel');
    await page.clock.runFor(SPIN_MS);
    await expect(winner(page)).toContainText('Sushi');
  });
});

test.describe('card draw', () => {
  test('flips, shuffles, then reveals the card you pick', async ({ page }) => {
    await open(page, { storage: { wheelOptions: LUNCH, wheelMode: 'card' }, clock: true });
    const cards = page.locator('.card');
    await expect(cards).toHaveCount(3);
    await cards.first().click();
    await page.clock.runFor(4000);
    await expect(page.locator('.card.flipped')).toHaveCount(3);
    await expect(page.locator('#modalOverlay')).toBeHidden();
    await cards.nth(1).click();
    await expect(winner(page)).toContainText(/Sushi|Steak|Ramen/);
    await winner(page).click();
    await expect(page.locator('.card.flipped')).toHaveCount(0);
  });

  test('works from the keyboard', async ({ page }) => {
    await open(page, { storage: { wheelOptions: LUNCH, wheelMode: 'card' }, clock: true });
    await page.locator('.card').first().focus();
    await page.keyboard.press('Enter');
    await page.clock.runFor(4000);
    await page.locator('.card').first().focus();
    await page.keyboard.press('Space');
    await expect(page.locator('#modalOverlay')).toBeVisible();
  });
});

test.describe('slot machine', () => {
  // The symbol each reel is parked on, read from its transform.
  const reels = page => page.locator('.reel-strip').evaluateAll(strips => strips.map(strip => {
    const index = Math.round(-parseFloat(strip.style.transform.match(/\* (-?[\d.]+)/)[1]));
    return strip.children[index].textContent;
  }));

  test('all three reels stop on the winner', async ({ page }) => {
    await open(page, { storage: { wheelOptions: LUNCH, wheelMode: 'slot' }, clock: true });
    await page.click('#slotLever');
    await page.clock.runFor(1000);
    await expect(page.locator('#slotLever')).toHaveAttribute('aria-disabled', 'true');
    await page.clock.runFor(5000);
    await expect(page.locator('#modalOverlay')).toBeVisible();
    const text = await winner(page).textContent();
    const won = LUNCH.find(o => text.includes(o.text));
    expect(await reels(page)).toEqual([won.icon, won.icon, won.icon]);
    await expect(page.locator('#slotLever')).toHaveAttribute('aria-disabled', 'false');
  });

  test('works from the keyboard, and a second pull mid-spin is ignored', async ({ page }) => {
    await open(page, { storage: { wheelOptions: LUNCH, wheelMode: 'slot' }, clock: true });
    await page.focus('#slotLever');
    await page.keyboard.press('Enter');
    await page.clock.runFor(1500);
    await page.keyboard.press('Enter');
    await page.clock.runFor(5000);
    await page.keyboard.press('Escape');
    await page.clock.runFor(6000);
    await expect(page.locator('#modalOverlay')).toBeHidden();
  });
});

test('the start button plays whichever mode is showing', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH }, clock: true });
  const start = page.locator('#startButton');

  await start.click();
  await expect(start).toHaveAttribute('aria-disabled', 'true');
  await page.clock.runFor(SPIN_MS);
  await expect(winner(page)).toContainText(await underPointer(page));
  await winner(page).click();

  await setMode(page, 'card');
  await expect(start).toHaveText('Shuffle');
  await start.click();
  await page.clock.runFor(4000);
  await expect(start).toHaveText('Pick one for me');
  await start.click();
  await expect(page.locator('#modalOverlay')).toBeVisible();
  await winner(page).click();
  await expect(start).toHaveText('Shuffle');

  await setMode(page, 'slot');
  await start.click();
  await page.clock.runFor(6000);
  await expect(page.locator('#modalOverlay')).toBeVisible();
  await expect(start).toHaveAttribute('aria-disabled', 'false');
});

test('cards show their options until they are turned over', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH, wheelMode: 'card' }, clock: true });
  const card = page.locator('.card').first();
  await expect(card.locator('.front')).toBeVisible();
  await expect(card.locator('.back')).toBeHidden();
  await card.click();
  await page.clock.runFor(4000);
  await expect(page.locator('.card').first().locator('.front')).toBeHidden();
  await expect(page.locator('.card').first().locator('.back')).toBeVisible();
});

test('the chosen mode is remembered', async ({ page }) => {
  await open(page, { storage: { wheelOptions: makeOptions(['A', 'B']) } });
  await setMode(page, 'slot');
  await expect(page.locator('#menuSlot')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#menuWheel')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#title')).toHaveText('Lucky Slot');
  await page.reload();
  await expect(page.locator('#slotContainer')).toBeVisible();
  await expect(page.locator('#wheelContainer')).toBeHidden();
  await setMode(page, 'card');
  await expect(page.locator('.card')).toHaveCount(2);
  await setMode(page, 'wheel');
  await expect(page.locator('#wheel')).toBeVisible();
});
