import assert from 'node:assert/strict';
import { createHarness, pause } from './party-play-harness.mjs';
import { startGame } from './party-play-flows.mjs';
import { advanceHandover } from './party-play-games.mjs';

// The party-play Vite server supplies isolated players. Use Chromium's actual
// safe-area env() values and touch input inside the native game scroll view.
const out = (process.env.QA_PARTY_OUT || 'scripts/tmp') + '/duel';
const h = await createHarness({
  base: process.env.QA_PARTY_URL || 'http://127.0.0.1:5186',
  out,
  lang: 'de',
  phoneViewport: { width: 430, height: 932, hasTouch: true, isMobile: true },
});
try {
  for (const local of [false, true]) await checkSetup(local);
  assert.deepEqual(h.consoleErrors(), []);
} finally {
  await h.close();
}

async function checkSetup(local) {
  const host = await h.open('Host', { route: '/party', premium: true });
  const { page } = host;
  await host.wait('party-switch-joystick');
  await page.evaluate(() => {
    window.controllerNativeShell = true;
    document.documentElement.classList.add('capacitor-native');
    // Keep the text, card art and category of the reported handover reproducible.
    const deck = window.qaDuelDeck();
    const pair = deck.find((p) => p.optionA === 'Leidenschaft' && p.optionB === 'Stabilität');
    if (!pair) throw Error('Missing German duel fixture');
    deck.splice(0, deck.length, ...Array(15).fill(pair));
  });
  const session = await page.createCDPSession();
  await session.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 34 } });
  for (let n = 1; n <= 8; n++) {
    await page.type('input[type=text]', 'Spieler ' + n);
    await page.keyboard.press('Enter');
    await pause(180);
  }
  if (local) {
    await page.evaluate(() => window.controllerQA.navigate('/games/this-or-that?party=true'));
  } else {
    await host.click('party-switch-joystick');
    await host.wait('lobby-invite', { timeout: 25000 });
    await startGame(host, ['this-or-that']);
  }
  const range = '.duel-shell input[type=range]';
  await page.waitForSelector(range, { timeout: 30000 });
  assert.match(await page.$eval('.duel-shell', (n) => n.innerText), /SPIELER \(8\)/i);
  await page.evaluate(() => document.fonts.ready);
  await pause(600);
  const screens = [
    [430, 932, 59, 34],
    [320, 568, 20, 0],
    [390, 844, 47, 34],
    [844, 390, 0, 21, 47],
    [768, 1024, 24, 20],
    [390, 844, 0, 0],
    [430, 932, 59, 34, 0, true],
  ];
  for (const [width, height, top, bottom, side = 0, tv = false] of screens) {
    if (tv) {
      await h.tv(await page.evaluate(() => window.controllerQA.tvCode()));
      await page.waitForFunction(() => window.controllerQA.tvConnected(), { timeout: 20000 });
    }
    await page.setViewport({ width, height, hasTouch: true, isMobile: true });
    await session.send('Emulation.setSafeAreaInsetsOverride', {
      insets: { top, bottom, left: side, right: side },
    });
    await page.$eval('.native-scroll', (node) => {
      node.scrollTop = 0;
    });
    await pause(240);
    const scroll = () =>
      page.$eval('.native-scroll', (node) => node.scrollHeight - node.clientHeight - node.scrollTop);
    for (let i = 0; i < 10 && (await scroll()) > 1; i++) {
      const x = Math.round(width * 0.55);
      await page.touchscreen.touchStart(x, Math.round(height * 0.69));
      for (let n = 1; n <= 6; n++)
        await page.touchscreen.touchMove(x, Math.round(height * (0.69 - n * 0.075)));
      await page.touchscreen.touchEnd();
      await pause(280);
    }
    await pause(450);
    const name = (local ? 'local-' : 'online-') + width + '-' + top + (tv ? '-tv' : '');
    await page.screenshot({ path: out + '/' + name + '.png' });
    const bounds = await page.evaluate((range) => {
      const input = document.querySelector(range);
      const action = document.querySelector('.duel-setup-actions button');
      const box = input.getBoundingClientRect();
      const panel = input.closest('section').getBoundingClientRect();
      const start = action.getBoundingClientRect();
      const hit = (el) => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      };
      const buttons = [
        ...document.querySelectorAll(
          '.native-fullscreen > button, .game-connection-bar button, .duel-setup-actions button, .tv-connect-trigger > button'
        ),
      ];
      const header = document.querySelector('.game-connection-bar');
      return {
        covered: buttons.filter((n) => !hit(n)).map((b) => b.outerHTML.slice(0, 84)),
        y: box.y + box.height / 2,
        x1: box.left + 2,
        x2: box.right - 2,
        rangeHit: hit(input),
        rangeHeight: box.height,
        panelBottom: panel.bottom,
        startTop: start.top,
        startBottom: start.bottom,
        headerBottom: header?.getBoundingClientRect().bottom ?? 0,
        panelTop: panel.top,
        inset: document.querySelector('.native-scroll').getBoundingClientRect().top,
        overflow: Math.max(
          ...[header, document.querySelector('.duel-setup')]
            .filter(Boolean)
            .map((e) => e.scrollWidth - e.clientWidth)
        ),
      };
    }, range);
    console.log(name, 'gap', Math.round(bounds.startTop - bounds.panelBottom), 'inset', bounds.inset);
    assert(Math.abs(await scroll()) <= 1);
    assert.deepEqual(bounds.covered, []);
    assert(bounds.rangeHit && bounds.rangeHeight >= 44 && bounds.panelBottom + 8 <= bounds.startTop + 1);
    assert(bounds.headerBottom <= bounds.panelTop && bounds.startBottom <= height - bottom + 1);
    assert(bounds.inset >= top && bounds.overflow <= 1);
    if (local && tv) {
      await page.tap('.tv-connect-trigger > button');
      await host.wait('tv-connect-dialog');
      await pause(500);
      await page.tap('[data-testid="tv-connect-close"]');
      await page.waitForSelector('.tv-connect-trigger > button');
      await pause(400);
    }
    const value = () => page.$eval(range, (n) => Number(n.value));
    assert.equal(await value(), 15);
    for (const [x, v] of [
      [bounds.x1, 5],
      [bounds.x2, 30],
      [bounds.x1 + (bounds.x2 - bounds.x1) * 0.4, 15],
    ]) {
      await page.touchscreen.tap(x, bounds.y);
      await pause(120);
      assert.equal(await value(), v);
    }
  }
  await page.tap('.duel-setup-actions button');
  if (!local) {
    await host.wait('handover-confirm');
    await pause(650);
    await page.tap('[data-testid="handover-confirm"]');
  }
  await page.waitForSelector('.duel-header', { timeout: 15000 });
  assert.match(await page.$eval('.duel-meta', (e) => e.innerText), /1\/15/);
  await page.waitForSelector('[data-testid="phase-input-gate"]', { hidden: true, timeout: 15000 });
  await pause(700);
  await page.screenshot({ path: out + '/' + (local ? 'local' : 'online') + '-first.png' });
  const visible = await page.$eval('.duel-meta span', (e) => {
    const r = e.getBoundingClientRect();
    const target = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return e.contains(target) ? 'visible' : [target?.className, r.top, e.closest('.native-scroll').scrollTop];
  });
  assert.equal(visible, 'visible', 'Round count covered by header');
  await checkBallot(host, session, local, screens);
  console.log(
    'PASS',
    local ? 'shared' : 'phones',
    'eight players, touch scroll, 5/30/15 rounds, first round'
  );
}

async function checkBallot(host, session, local, screens) {
  const { page } = host;
  // Two full rounds and three votes. Use the actual privacy screen between
  // players in controller mode. Never inject the result or the active player.
  for (let vote = 0; vote <= 19; vote++) {
    if (vote && vote % 8 === 0) {
      // The final guest returns the phone to the host before results appear.
      await host.until(
        async () => {
          if (!local && (await advanceHandover(host))) return false;
          return !!(await page.$('[data-testid="duel-next"]:enabled'));
        },
        'Missing results after vote ' + vote,
        16000
      );
      await page.tap('[data-testid="duel-next"]');
      await pause(350);
    }
    const player = 'Spieler ' + ((vote % 8) + 1);
    await host.until(
      async () => {
        if (!local && (await advanceHandover(host))) return false;
        return page.evaluate(
          (name) =>
            document.querySelector('.duel-prompt bdi')?.textContent === name &&
            !!document.querySelector('[data-testid="duel-choice-A"]:enabled'),
          player
        );
      },
      'Missing ballot for ' + player,
      16000
    );
    if (vote < 19)
      await page.tap(vote % 2 ? '[data-testid="duel-choice-A"]' : '[data-testid="duel-choice-B"]');
  }
  assert.match(await page.$eval('.duel-meta', (e) => e.innerText), /3\/15/);
  assert.match(await page.$eval('.duel-tally', (e) => e.innerText), /3\/8/);
  assert.deepEqual(await page.$$eval('.duel-word', (els) => els.map((e) => e.innerText)), [
    'Leidenschaft',
    'Stabilität',
  ]);
  for (const [width, height, top, bottom, side = 0] of screens.slice(0, -1)) {
    await page.setViewport({ width, height, hasTouch: true, isMobile: true });
    await session.send('Emulation.setSafeAreaInsetsOverride', {
      insets: { top, bottom, left: side, right: side },
    });
    await pause(350);
    // Swipe from the gap between controls. A short ballot must not bounce
    // into the device status bar or reveal a second surface at the bottom.
    const x = Math.round(width * 0.53);
    await page.touchscreen.touchStart(x, Math.round(height * 0.77));
    for (let i = 1; i <= 6; i++) await page.touchscreen.touchMove(x, Math.round(height * (0.77 - i * 0.07)));
    await page.touchscreen.touchEnd();
    await pause(450);
    const id = (local ? 'shared' : 'phones') + '-round3-' + width + '-' + top;
    await page.screenshot({ path: out + '/' + id + '.png' });
    const issues = await page.evaluate(
      ({ top, bottom }) => {
        const failures = [];
        const frame = document.querySelector('.native-fullscreen');
        const stage = document.querySelector('.duel-play');
        if (!getComputedStyle(frame).backgroundImage.includes('radial-gradient'))
          failures.push('no backdrop');
        for (const el of document.querySelectorAll('.native-scroll,.online-game-surface,.duel-play')) {
          if (
            el.scrollHeight > el.clientHeight + 1 ||
            el.scrollWidth > el.clientWidth + 1 ||
            Math.abs(el.scrollTop) > 1
          )
            failures.push('overflow ' + el.className);
          if (getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)')
            failures.push('opaque layer ' + el.className);
        }
        if (Math.abs(stage.getBoundingClientRect().bottom - innerHeight) > 1) failures.push('bottom gap');
        let end = top;
        for (const selector of [
          '.party-game-controls',
          '.game-connection-bar',
          '.duel-header',
          '.duel-prompt',
          '.duel-ballot',
          '.duel-tally',
        ]) {
          const el = document.querySelector(selector);
          if (!el && (selector === '.party-game-controls' || selector === '.game-connection-bar')) continue;
          const rect = el.getBoundingClientRect();
          if (rect.top < end - 1 || rect.bottom > innerHeight - bottom + 1) failures.push(selector);
          end = rect.bottom;
        }
        for (const el of document.querySelectorAll('.duel-meta span,.duel-prompt bdi,.duel-option')) {
          const rect = el.getBoundingClientRect();
          if (!el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)))
            failures.push('covered ' + el.className);
        }
        return failures;
      },
      { top, bottom }
    );
    assert.deepEqual(issues, [], id + ' ' + issues.join(', '));
    console.log('PASS', id);
  }
}
