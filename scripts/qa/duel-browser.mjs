// End-to-end ballot checks with a fixed, in-memory deck. No external traffic.
import { createHarness, pause, assert } from './party-play-harness.mjs';
import { createParty, connectTv, joinPhone, ready } from './party-play-flows.mjs';
import { hostSetup } from './party-play-games.mjs';
import fs from 'node:fs';

const base = process.env.QA_PARTY_URL ?? 'http://127.0.0.1:5186';
const out = (process.env.QA_PARTY_OUT ?? 'scripts/tmp/party-play') + '/duel';
const h = await createHarness({ base, out, lang: 'de', phoneViewport: { width: 390, height: 844 } });
const ctx = { h, notes: [] };
const results = [];
try {
  const { host, code } = await createParty(h);
  const tv = await connectTv(h, host);
  await tv.wait('tv-lobby-qr');
  const join = new URL(await tv.attr('tv-lobby-qr', 'data-join-url'));
  assert(join.pathname === '/party/join/' + code, 'QR payload must join the current controller party');
  const web = process.env.QA_BROWSER_GUEST === '1';
  if (web) assert(join.hash.startsWith('#guest='), 'missing guest invitation');
  const lena = web ? await h.open('Lena', { identity: false, route: join.pathname + join.hash })
    : await joinPhone(h, ctx, host, code, 'Lena', { route: join.pathname });
  if (web) {
    await lena.wait('browser-name');
    await lena.type('browser-name', 'Lena');
    await lena.shot('join');
    await lena.click('browser-join');
    await lena.wait('browser-ready');
    await lena.until(async p => (await p.snapshot()).connection === 'connected', 'no browser connection');
    const before = (await lena.snapshot()).myPlayerId;
    await lena.reload();
    await lena.wait('browser-ready');
    await lena.until(async p => (await p.snapshot()).connection === 'connected', 'browser reload failed');
    assert((await lena.snapshot()).myPlayerId === before, 'browser seat changed on reload');
    await lena.click('browser-ready');
    await lena.until(async p => await p.attr('browser-ready', 'aria-pressed') === 'true', 'ready missing');
    await lena.shot('ready');
  }
  const tom = await joinPhone(h, ctx, host, code, 'Tom');
  if (!web) await ready(lena);
  await ready(tom);
  const long = process.env.QA_DUEL_LONG === '1';
  const option = await host.page.evaluate(async useLong => {
    const deck = window.qaDuelDeck();
    const pair = useLong
      ? deck.reduce((best, p) => p.optionA.length + p.optionB.length > best.optionA.length + best.optionB.length ? p : best)
      : deck.find(p => p.optionA === 'Hund');
    if (!pair) throw Error('Missing fixture');
    window.__qaDeck = deck.slice();
    deck.splice(0, deck.length, ...Array(5).fill(pair));
    window.scrollTo(0, 0);
    return pair.optionA;
  }, long);
  await host.shot('lobby');
  if (web) {
    await host.wait('party-picks');
    await host.click('mood-action');
    await host.page.evaluate(() => document.querySelector('[data-testid="party-picks"]').scrollIntoView({ block: 'center' }));
    await pause(450);
    await host.shot('suggestion');
    const action = await host.attr('party-suggestion', 'data-game');
    await host.click('mood-think');
    const think = await host.attr('party-suggestion', 'data-game');
    await host.click('mood-chill');
    const chill = await host.attr('party-suggestion', 'data-game');
    console.log('Mood picks', { action, think, chill });
    assert(new Set([action, think, chill]).size === 3 && chill === 'this-or-that', 'mood picks');
    await host.click('suggestion-add');
  } else {
    await host.click('lobby-pick');
    await host.wait('game-option-this-or-that');
    assert(await host.page.evaluate(() => document.getElementById('lobby-game-picker').open), 'Picker should open');
    await host.shot('picker');
    await host.click('game-option-this-or-that');
  }
  await host.click('lobby-start');
  if (web) {
    await tv.wait('tv-scene-countdown');
    await tv.page.waitForFunction(() => {
      const timer = document.querySelector('[data-testid="tv-scene-countdown"] [role=timer]');
      return timer && Number(timer.dataset.value) > 0 && [...timer.querySelectorAll('span')].some(
        digit => digit.innerText.trim() === timer.dataset.value && Number(getComputedStyle(digit).opacity) > .7);
    });
    await pause(130);
    await tv.shot('countdown');
  }
  await host.until(async p => (await p.route()).startsWith('/games/this-or-that'), 'launch failed');
  await hostSetup(host, 'this-or-that');
  await lena.wait('duel-choice-A'); await tv.wait('tv-tot-side-A');
  await pause(1700);
  console.log('Launched', await lena.text());
  assert((await lena.text()).includes(option), 'Expected fixed pair');
  const layout = async (width, height, id) => {
    await lena.page.setViewport({ width, height });
    await pause(350);
    const info = await lena.page.evaluate(() => {
      const tiles = [...document.querySelectorAll('.duel-option')];
      const rect = el => el.getBoundingClientRect();
      return { overflow: document.documentElement.scrollWidth > innerWidth + 1,
        fits: tiles.length === 2 && tiles.every(t => rect(t).top >= 0 && rect(t).bottom <= innerHeight + 1),
        textFits: tiles.every(t => {
          const label = rect(t.querySelector('.duel-word'));
          return t.scrollWidth <= t.clientWidth + 1 && t.scrollHeight <= t.clientHeight + 1
            && label.top >= rect(t).top && label.bottom <= rect(t).bottom && label.right <= rect(t).right && label.left >= rect(t).left;
        }),
        actionTargets: tiles.map(t => [Math.round(rect(t).width), Math.round(rect(t).height)]) };
    });
    results.push({ width, height, id, ...info });
    await lena.shot(id);
  };
  if (web) {
    await lena.wait('game-help');
    assert(!await lena.page.$('[role=dialog]'), 'rules block a first-time guest');
    await lena.click('game-roster');
    await lena.wait('game-report');
    await lena.shot('menu');
    await lena.click('game-roster');
    await lena.click('game-help');
    await lena.page.waitForSelector('[role=dialog]');
    await lena.page.keyboard.press('Escape');
    await lena.page.waitForSelector('[role=dialog]', { hidden:true });
  }
  await layout(320, 568, 'compact');
  await layout(768, 1024, 'tablet');
  await layout(390, 844, 'ballot');
  await tv.shot('ballot');
  await lena.click('duel-choice-A');
  await lena.until(async p => await p.attr('duel-choice-A', 'aria-pressed') === 'true', 'missing host confirmation');
  assert(await lena.page.$eval('[data-testid="duel-choice-B"]', b => b.disabled), 'second vote possible');
  await lena.shot('confirmed');
  await tom.click('duel-choice-B'); await host.click('duel-choice-A');
  await host.wait('duel-next');
  await pause(1800);
  await h.shotAll('reveal');
  assert((await host.text()).includes('67') && (await lena.text()).includes('33'), 'split not consistent');
  for (let round = 2; round <= 5; round++) {
    await host.click('duel-next');
    await host.wait('duel-choice-A');
    await host.wait('phase-input-gate', { gone: true });
    for (const c of [lena, tom, host]) await c.click('duel-choice-B');
    await host.wait('duel-next');
  }
  await host.click('duel-next');
  await host.until(async p => (await p.party()).results.length === 1, 'result not saved', 20000);
  const scores = Object.values((await host.party()).results[0].scores).sort();
  assert(scores.join(',') === '4,5,5', 'expected 4,5,5 got ' + scores);
  if (web) {
    await host.wait('finale-rematch', { timeout: 20000 });
    await pause(450);
    await host.shot('finish');
    await host.page.evaluate(async () => {
      const deck = window.qaDuelDeck();
      deck.splice(0, deck.length, ...window.__qaDeck);
    });
    await host.click('finale-rematch');
    await lena.wait('duel-choice-A', { timeout: 20000 });
    for (let round = 1; round <= 5; round++) {
      await host.wait('duel-choice-A');
      await host.wait('phase-input-gate', { gone: true });
      await lena.wait('duel-choice-A');
      if (round === 1) await lena.shot('rematch');
      assert(!(await lena.text()).includes(option), 'repeated pair');
      for (const c of [lena, tom, host]) await c.click('duel-choice-B');
      await host.wait('duel-next');
      await host.click('duel-next');
    }
    await host.until(async p => (await p.party()).results.length === 2, 'missing rematch result', 20000);
    await lena.wait('browser-ready');
    await pause(900);
    await lena.shot('standings');
    const ranks = await lena.page.$$eval('.show-standings li span', xs => xs.map(x => x.innerText));
    assert(ranks.join() === '1,1,3', 'tied leaderboard ' + ranks);
    await tv.shot('finale');
    assert(await lena.page.evaluate(() => !Object.keys(localStorage).some(k => k.startsWith('eventbliss_account_browser:'))), 'guest room identity persisted outside tab');
    const evening = (await host.party()).results;
    assert(evening[0].match_id !== evening[1].match_id && Object.values(evening[1].scores).sort().join() === '5,5,5', 'rematch score isolation');
    console.log('Rematch scores', evening.map(r => Object.values(r.scores)));
    await lena.click('browser-leave');
    await lena.wait('browser-party', { gone: true });
    assert(await lena.page.evaluate(() => !sessionStorage.getItem('eventbliss.party.web-seat')
      && !Object.keys(sessionStorage).some(k => k.startsWith('eventbliss_account_browser:'))), 'guest seat retained after leaving');
  }
  assert(!h.consoleErrors().length, h.consoleErrors().join(','));
  console.log('Stored scores', scores, results);
  assert(results.every(x => x.fits && x.textFits && !x.overflow), 'layout regression');
} catch (error) {
  await h.shotAll('failure').catch(() => {});
  for (const phone of h.clients) console.log(phone.name, (await phone.text()).slice(0, 230), phone.errors);
  throw error;
} finally {
  fs.writeFileSync(out + '/layouts.json', JSON.stringify(results, null, 2));
  await h.close();
}
