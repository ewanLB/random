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

test.describe('capsule machine', () => {
  const start = page => page.locator('#startButton');
  const phase = page => page.locator('#gachaMachine');

  // Turn the knob round its centre, as a finger would.
  async function drag(page, degrees) {
    const box = await page.locator('#gachaKnob').boundingBox();
    const at = angle => [
      box.x + box.width / 2 + Math.cos(angle * Math.PI / 180) * box.width * 0.35,
      box.y + box.height / 2 + Math.sin(angle * Math.PI / 180) * box.width * 0.35
    ];
    await page.mouse.move(...at(-90));
    await page.mouse.down();
    for (let turned = 0; Math.abs(turned) <= Math.abs(degrees); turned += Math.sign(degrees) * 15) {
      await page.mouse.move(...at(turned - 90));
    }
    await page.mouse.up();
  }

  test('turn, drop, open: the capsule holds the option it announces', async ({ page }) => {
    await open(page, { storage: { wheelOptions: LUNCH, wheelMode: 'gacha' }, clock: true });
    await expect(page.locator('.gacha-ball')).toHaveCount(11);
    await page.click('#gachaKnob');
    await expect(start(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('#gachaCapsule')).toBeHidden();
    await page.clock.runFor(3000);
    // It waits to be opened.
    await expect(page.locator('#gachaCapsule')).toBeVisible();
    await expect(page.locator('#modalOverlay')).toBeHidden();
    await page.locator('#gachaCapsule').click();
    await page.clock.runFor(1000);
    const text = await winner(page).textContent();
    const won = LUNCH.find(o => text.includes(o.text));
    await expect(page.locator('#gachaPrize')).toHaveText(won.icon);
    await winner(page).click();
    await expect(phase(page)).toHaveAttribute('data-phase', 'idle');
    await expect(page.locator('#gachaCapsule')).toBeHidden();
  });

  test('the knob can be turned by hand; half a turn springs back', async ({ page }) => {
    await open(page, { storage: { wheelOptions: LUNCH, wheelMode: 'gacha' }, clock: true });
    await drag(page, 120);
    await page.clock.runFor(3000);
    await expect(phase(page)).toHaveAttribute('data-phase', 'idle');
    await drag(page, -300);
    await page.clock.runFor(3000);
    await expect(phase(page)).toHaveAttribute('data-phase', 'idle');
    await drag(page, 300);
    await page.clock.runFor(3000);
    await expect(phase(page)).toHaveAttribute('data-phase', 'dropped');
  });

  test('Enter twice plays it, and focus comes back to the knob', async ({ page }) => {
    await open(page, { storage: { wheelOptions: LUNCH, wheelMode: 'gacha' }, clock: true });
    await page.focus('#gachaKnob');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.clock.runFor(3000);
    await expect(page.locator('#gachaCapsule')).toBeFocused();
    await page.keyboard.press('Enter');
    await page.clock.runFor(1000);
    await expect(page.locator('#modalOverlay')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#gachaKnob')).toBeFocused();
  });

  test('leaving, or changing the options, puts the capsule back', async ({ page }) => {
    await open(page, { storage: { wheelOptions: LUNCH, wheelMode: 'gacha' }, clock: true });
    await start(page).click();
    await page.clock.runFor(300);
    await setMode(page, 'slot');
    await page.clock.runFor(5000);
    await setMode(page, 'gacha');
    await expect(phase(page)).toHaveAttribute('data-phase', 'idle');

    await start(page).click();
    await page.clock.runFor(3000);
    await start(page).click();
    await page.locator('#optionList input[type="checkbox"]').first().click();
    await page.clock.runFor(3000);
    await expect(page.locator('#modalOverlay')).toBeHidden();
    await expect(phase(page)).toHaveAttribute('data-phase', 'idle');
  });

  test('only draws options that are switched on, and is empty when none are', async ({ page }) => {
    const [a, b, c] = LUNCH;
    await open(page, { storage: { wheelOptions: [{ ...a, active: false }, b, { ...c, active: false }], wheelMode: 'gacha' }, clock: true });
    await start(page).click();
    await page.clock.runFor(3000);
    await start(page).click();
    await page.clock.runFor(1000);
    await expect(winner(page)).toContainText('Steak');
    await winner(page).click();
    await page.locator('#optionList input[type="checkbox"]:checked').click();
    await expect(page.locator('.gacha-ball')).toHaveCount(0);
    await expect(start(page)).toHaveAttribute('aria-disabled', 'true');
    await page.click('#gachaKnob', { force: true });
    await expect(phase(page)).toHaveAttribute('data-phase', 'idle');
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
  await winner(page).click();

  await setMode(page, 'gacha');
  await expect(start).toHaveText('Turn the knob');
  await start.click();
  await page.clock.runFor(3000);
  await expect(start).toHaveText('Open it');
  await start.click();
  await page.clock.runFor(1000);
  await expect(page.locator('#modalOverlay')).toBeVisible();
  await winner(page).click();
  await expect(start).toHaveText('Turn the knob');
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
