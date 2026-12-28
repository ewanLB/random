// One test per bug that reached users.
const { test, expect, LUNCH, makeOptions, open, setMode, rows, rowTexts } = require('./helpers');

for (const count of [2, 3]) {
  test(`the first spin after opening the page is even across ${count} options`, async ({ page }) => {
    await open(page, { storage: { wheelOptions: LUNCH.slice(0, count) } });
    const spins = 12000;
    const wins = await page.evaluate(({ spins, count }) => {
      const wins = Array(count).fill(0);
      let now = 0;
      performance.now = () => now;
      window.requestAnimationFrame = frame => { now += 10000; frame(); };
      window.drawRouletteWheel = () => {};
      window.showModal = option => { wins[options.indexOf(option)]++; };
      for (let i = 0; i < spins; i++) {
        startAngle = 0;
        spin();
      }
      return wins;
    }, { spins, count });
    expect(wins.reduce((a, b) => a + b)).toBe(spins);
    // Five standard deviations: about one false alarm in a million runs, and still tight
    // enough to catch the old 53/47 split.
    const p = 1 / count;
    const slack = 5 * Math.sqrt(spins * p * (1 - p));
    for (const w of wins) expect(Math.abs(w - spins * p)).toBeLessThan(slack);
  });
}

test('unreadable saved data does not break the page, and is kept aside', async ({ page }) => {
  await open(page, { storage: { wheelOptions: '{oops', wheelGroups: '[{"name":"Lunch"' } });
  await expect(rows(page)).toHaveCount(3);
  await page.fill('#newItem', 'Curry');
  await page.press('#newItem', 'Enter');
  await expect(rows(page)).toHaveCount(4);
  expect(await page.evaluate(() => localStorage.getItem('wheelGroupsBackup'))).toBe('[{"name":"Lunch"');
});

test('one bad entry does not take the rest of the saved groups with it', async ({ page }) => {
  await open(page, { storage: { wheelGroups: [null, { name: 'Broken' }, { name: 'Lunch', options: LUNCH }] } });
  await expect(page.locator('#groupList li')).toHaveCount(1);
});

test('leaving a mode mid-draw cancels its result', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH }, clock: true });
  await page.click('#wheel');
  await page.clock.runFor(500);
  await setMode(page, 'slot');
  await page.clock.runFor(9000);
  await expect(page.locator('#modalOverlay')).toBeHidden();
  await page.click('#slotLever');
  await page.clock.runFor(500);
  await setMode(page, 'wheel');
  await page.clock.runFor(9000);
  await expect(page.locator('#modalOverlay')).toBeHidden();
  // Nothing is left thinking a spin is still running.
  await page.click('#wheel');
  await page.clock.runFor(9000);
  await expect(page.locator('#modalOverlay')).toBeVisible();
});

test('adding an option mid-shuffle deals the cards again, and they still get shuffled', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH, wheelMode: 'card' }, clock: true });
  await page.locator('.card').first().click();
  await page.clock.runFor(200);
  await page.fill('#newItem', 'Curry');
  await page.press('#newItem', 'Enter');
  await page.clock.runFor(4000);
  await expect(page.locator('.card')).toHaveCount(4);
  await page.locator('.card').first().click();
  await page.clock.runFor(300);
  await expect(page.locator('#modalOverlay')).toBeHidden();
  await page.clock.runFor(4000);
  await expect(page.locator('.card.flipped')).toHaveCount(4);
});

test('choosing no icon survives a reload and a share link', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH } });
  await rows(page).first().locator('.icon-btn').click();
  await page.click('#iconClearBtn');
  await page.reload();
  await expect(rows(page).first().locator('.icon-btn')).toHaveText('');
  const shared = await page.evaluate(() => decodeShare(encodeShare('', options)).options.map(o => o.icon));
  expect(shared).toEqual(['', '🥩', '🍜']);
});

test('joined emoji stay whole when typed and when shared', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH } });
  await rows(page).first().locator('.icon-btn').click();
  await page.fill('#iconCustom', '👨‍👩‍👧');
  await page.keyboard.press('Escape');
  await expect(rows(page).first().locator('.icon-btn')).toHaveText('👨‍👩‍👧');
  const shared = await page.evaluate(() => decodeShare(encodeShare('', options)).options[0].icon);
  expect(shared).toBe('👨‍👩‍👧');
  // Plain text keeps its old four-character limit.
  expect(await page.evaluate(() => ['🇹🇼', 'ABCDEF', '午餐晚餐宵夜'].map(clampIcon))).toEqual(['🇹🇼', 'ABCD', '午餐晚餐']);
});

test('the result card has the colour of its wedge when some options are off', async ({ page }) => {
  const list = makeOptions(['A', 'B', 'C', 'D']);
  list[3].active = false;
  await open(page, { storage: { wheelOptions: list, wheelTheme: 'glass' } });
  const [result, row] = await page.evaluate(() => {
    showModal(options[1]);
    return [modalContent.style.background, optionList.children[1].style.background];
  });
  expect(result).toBe(row);
});

test('the rim of the wheel is clickable, the corners are not', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH } });
  await page.locator('#wheel').scrollIntoViewIfNeeded();
  const box = await page.locator('#wheel').boundingBox();
  const at = (x, y) => page.locator('#wheel').click({ position: { x: box.width * x, y: box.height * y } });
  await at(0.05, 0.05);
  expect(await page.evaluate(() => wheelSpinning)).toBe(false);
  await at(0.5 - 0.43, 0.5);
  expect(await page.evaluate(() => wheelSpinning)).toBe(true);
});

test('the wheel is drawn at screen resolution', async ({ page, isMobile }) => {
  await open(page);
  const { drawn, shown } = await page.evaluate(() => ({ drawn: canvas.width, shown: canvas.clientWidth }));
  expect(drawn).toBe(isMobile ? shown * 2 : shown);
});

test('keyboard focus stays in the list after switching off or deleting an option', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard only');
  await open(page, { storage: { wheelOptions: LUNCH } });
  await rows(page).first().locator('input[type="checkbox"]').focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('checkbox', { name: 'Include "Sushi" in the draw' })).toBeFocused();
  await page.getByRole('button', { name: 'Remove "Sushi"' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Remove "Ramen"' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('#newItem')).toBeFocused();
});

test('with nothing to pick from, every mode says so', async ({ page }) => {
  await open(page, { storage: { wheelOptions: LUNCH.slice(0, 1), wheelMode: 'slot' } });
  await rows(page).first().locator('input[type="checkbox"]').click();
  await expect(page.locator('#emptyHint')).toContainText('switched off');
  await page.getByRole('button', { name: 'Remove "Sushi"' }).click();
  await expect(page.locator('#emptyHint')).toContainText('Add an option');
  await expect(page.locator('.reel-item')).toHaveCount(0);
  await page.fill('#newItem', 'Curry');
  await page.press('#newItem', 'Enter');
  await expect(page.locator('#emptyHint')).toBeHidden();
  await expect(page.locator('.reel-item').first()).toBeAttached();
  expect(await rowTexts(page)).toEqual(['Curry']);
});

test('reduced motion skips the fireworks and shortens the spin', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, { storage: { wheelOptions: LUNCH }, clock: true });
  await page.click('#wheel');
  await page.clock.runFor(1500);
  expect(await page.evaluate(() => wheelSpinning)).toBe(false);
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => {
    showModal(options[0]);
    return document.getElementById('fireworks');
  })).toBeNull();
});

for (const theme of ['cute', 'glass', 'casino', 'cyberpunk']) {
  test(`a spin paints the ${theme} wheel once, and it looks the same as drawing it afresh`, async ({ page }) => {
    await open(page, { storage: { wheelOptions: LUNCH, wheelTheme: theme }, clock: true });
    await page.click('#wheel');
    await page.clock.runFor(100);
    const result = await page.evaluate(() => {
      const pixels = () => ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const draw = CanvasRenderingContext2D.prototype.fillText;
      let labels = 0;
      CanvasRenderingContext2D.prototype.fillText = function (...args) { labels++; draw.apply(this, args); };
      let difference = 0;
      for (let i = 0; i < 5; i++) {
        startAngle += 0.7;
        drawSpinFrame();
      }
      const labelsDrawn = labels;
      const spun = pixels();
      drawRouletteWheel();
      const fresh = pixels();
      for (let i = 0; i < spun.length; i++) difference += Math.abs(spun[i] - fresh[i]);
      return { labelsDrawn, difference: difference / spun.length };
    });
    expect(result.labelsDrawn).toBe(0);
    // Turning a picture softens edges slightly; a missing or misplaced part is far more.
    expect(result.difference).toBeLessThan(2.5);
  });
}
