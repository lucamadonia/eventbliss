// Standalone games on a single phone. No party seed, signed-in actor, TV or network service.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import puppeteer from 'puppeteer';
import { installLocalGameNetwork } from './local-game-network.mjs';
import { selections } from './standalone-cases.mjs';

const origin = process.env.QA_BASE_URL || 'http://127.0.0.1:5184';
const out = (process.env.QA_PARTY_OUT || 'scripts/tmp') + '/standalone-' + (process.env.QA_LABEL || 'games');
await fs.mkdir(out, { recursive: true });
const browser = await puppeteer.launch({
  headless: true,
  timeout: 120000,
  protocolTimeout: 120000,
  args: [
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
});
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const issues = [],
  report = [];
const names = ['Lena', 'Noah', 'Mia', 'Tom', 'Leo', 'Zoe', 'Jonas', 'Nora'];
const options = new Set(process.argv.slice(2));
const resume = process.env.QA_RESUME === '1';
const savedTitles = new Set(['pixeljagd', 'closeenough', 'pantomime', 'ohrwurm', 'hitbuzzer']);

async function phone() {
  const page = await browser.newPage();
  page.on('pageerror', (e) => issues.push(e.message));
  await installLocalGameNetwork(page, origin, { silentMedia: true });
  await page.setViewport({ width: 390, height: 844 });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.evaluateOnNewDocument(() => {
    // Isolate live test matches from HMR.
    const Native = WebSocket;
    class Quiet extends EventTarget {
      readyState = 0;
      send() {}
      close() {}
    }
    window.WebSocket = new Proxy(Native, {
      construct(t, a) {
        return a[1] === 'vite-hmr' ? new Quiet() : Reflect.construct(t, a);
      },
    });
  });
  await page.goto(origin + '/scripts/qa/games-browser.html', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => !!window.qa, { timeout: 60000 });
  await page.evaluate(() => qa.setLanguage('en'));
  return page;
}

function controls(page) {
  const state = () =>
    page.evaluate(() => ({
      text: document.body.innerText
        .replace(/QA Back/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 1000),
      buttons: [...document.querySelectorAll('button:not(#qa-back)')]
        .filter((b) => b.getBoundingClientRect().height > 0)
        .map(
          (b) =>
            (b.disabled ? '!' : '') +
            (b.innerText.trim() || b.getAttribute('aria-label') || b.dataset.testid || '')
              .replace(/\s+/g, ' ')
              .slice(0, 58)
        ),
      inputs: [...document.querySelectorAll('input,textarea,select')].map((i) => [i.type, i.value, i.placeholder]),
      ids: [...document.querySelectorAll('[data-testid]')].map((el) => el.dataset.testid).slice(0, 25),
      party: !!localStorage.getItem('eventbliss_party_session'),
      errors: window.qaErrors.slice(),
    }));
  const press = async (re, optional = false) => {
    const clicked = await page.evaluate((pattern) => {
      const button = [...document.querySelectorAll('button:not(#qa-back)')].find(
        (b) =>
          !b.disabled &&
          b.getAttribute('aria-disabled') !== 'true' &&
          b.getBoundingClientRect().height &&
          [b.innerText.trim().replace(/\s+/g, ' '), b.getAttribute('aria-label'), b.dataset.testid].some(
            (s) => s && new RegExp(pattern, 'i').test(s)
          )
      );
      if (!button) return false;
      button.click();
      return true;
    }, re.source);
    if (!clicked && !optional) throw new Error('No action ' + re);
    await pause(65);
    return clicked;
  };
  const set = async (selector, index, input) => {
    const ok = await page.evaluate(
      ([selector, i, input]) => {
        const field = document.querySelectorAll(selector)[i];
        if (!field || field.disabled) return false;
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value').set.call(field, input ?? field.min);
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      },
      [selector, index, input]
    );
    assert(ok, 'Missing input ' + selector + ' #' + index);
    await pause(36);
  };
  const wait = async (pattern, ms = 6500) => {
    await page.waitForFunction(
      (re) => new RegExp(re, 'i').test(document.body.innerText.replace(/\s+/g, ' ')),
      { timeout: ms },
      pattern.source
    );
  };
  const act = async (re, ms = 6500) => {
    const until = Date.now() + ms;
    while (Date.now() < until) {
      if (await press(re, true)) return;
    }
    throw new Error('Action timed out ' + re);
  };
  return { state, press, act, set, wait, page };
}
async function setup(c, game, name, selection) {
  const { state, press, set, page } = c;
  await page.evaluate(async (game) => {
    window.qaErrors.length = 0;
    await qa.mountStandalone(game);
  }, game);
  await pause(365);
  if (await page.$('[data-testid="start-fresh-game"]')) {
    await press(/^start-fresh-game$/);
    await pause(400);
  }
  const initial = await state();
  assert(!initial.party && !initial.errors.length && initial.buttons.length, 'Standalone setup missing');
  if (game === 'flaschendrehen') {
    await press(selection[0]);
    await press(/^Prepare round/);
    await pause(390);
  }
  const input = 'input[type=text],input:not([type])';
  const need = selection.some((r) => /teams|Groups/.test(r.source)) || game === 'taboo' ? 4 : 2;
  for (let n = 0; n < 8; n++) {
    if ((await page.$$eval(input, (els) => els.length)) >= need) break;
    if (!(await press(/^Add Player/, true))) break;
  }
  const seatCount = await page.$$eval(input, (els) => els.length);
  for (let i = 0; i < seatCount; i++) await set(input, i, names[i]);
  for (const re of game === 'flaschendrehen' ? selection.slice(1) : selection) await press(re);
  if (game === 'this-or-that') {
    const current = (await state()).inputs.find((i) => i[0] === 'range')[1];
    assert.equal(current, name === 'chaos' ? '25' : '15');
  }
  if (game === 'wer-bin-ich') await set('select', 0, '5');
  const ranges = (await state()).inputs.filter((i) => i[0] === 'range');
  if (ranges.length) await set('input[type=range]', game === 'bomb' ? 0 : ranges.length - 1, null);
  const ready = await state();
  if (game === 'pixeljagd')
    assert(
      ready.buttons.some((label) => label.startsWith('!Free text')),
      'Text mode requires separate phones'
    );
  await press(/^(start( game| guessing)?!?$|curtain up|let.s go)/);
  if (game === 'this-or-that') await page.waitForSelector('.duel-prompt', { timeout: 5000 });
  else await pause(game === 'category' ? 3350 : 690);
  if (game === 'wo-ist-was' && (await press(/^start game/i, true))) await pause(650);
  await page.waitForFunction(
    () => ![...document.querySelectorAll('button')].some((b) => /^start game!?$/i.test(b.innerText.trim())),
    { timeout: 5000 }
  );
  const after = await state();
  assert(!after.party && !after.errors.length, 'Invalid standalone state');
  assert(
    after.text && after.text !== ready.text && !after.buttons.some((b) => /^start game!?$/i.test(b)),
    'Game remained in setup'
  );
  return after;
}

async function checkResume(c, game) {
  const { page, act, state } = c;
  const mount = async (id) => {
    await page.evaluate((id) => qa.mountStandalone(id), id);
    await pause(450);
  };
  const expectChoice = () =>
    page.waitForSelector('[data-testid="saved-game-choice"]', { visible: true, timeout: 4500 });
  await page.waitForFunction((game) => !!localStorage.getItem('eb.gamesnap.' + game), { timeout: 4500 }, game);
  await page.evaluate((id) => qa.mountLocal(id, { players: ['Mila', 'Paul', 'Alex', 'Kim'] }), game);
  await pause(450);
  assert(!(await page.$('[data-testid="saved-game-choice"]')));
  assert((await state()).party && !(await state()).text.includes('Lena'), 'Party loaded standalone roster');
  await mount(game);
  await expectChoice();
  await act(/^resume-saved-game/);
  await pause(800);
  await c.wait(/Lena|Noah/);
  assert(!(await state()).party);
  await mount(game);
  await expectChoice();
  await act(/^start-fresh-game/);
  await pause(700);
  assert(!(await page.evaluate((game) => !!localStorage.getItem('eb.gamesnap.' + game), game)));
  assert((await state()).inputs.length > 0, 'Fresh setup expected');
}
async function exercise(c, game, name, after, row) {
  const { press, act, set, page, state, wait } = c;
  const check = async (re) => assert.match((await state()).text, re);
  const end = async () => {
    await wait(/play again|rematch|new game|game over/i);
    row.finish = true;
  };
  const textBox = 'textarea,input[type=text],input:not([type])';
  switch (game) {
    case 'this-or-that':
      for (let n = 1; n <= 5; n++) {
        await wait(/Lena chooses/);
        const seconds = await page.evaluate(() => document.querySelector('.duel-prompt strong')?.innerText);
        assert.equal(seconds, { chaos: '3s', speed: '5s' }[name]);
        await act(/^duel-choice-A$/);
        await wait(/Noah chooses/);
        await act(n === 1 ? /^duel-choice-B$/ : /^duel-choice-A$/);
        if (name === 'debate') {
          await wait(/30s/);
          await check(n === 1 ? /50%.*50%/ : /100%.*0%/);
          await act(/^skip$/);
        }
        await page.waitForSelector('.duel-result-column', { timeout: 4500 });
        const winners = await page.$$eval('.duel-result-column', (cols) => cols.map((col) => col.dataset.winner));
        assert.deepEqual(winners, n === 1 ? ['false', 'false'] : ['true', 'false']);
        await act(/^duel-next/);
      }
      await end();
      await check(/Tie .*Lena, Noah.*Lena 4 pts.*Noah 4 pts/);
      break;
    case 'fake-or-fact':
      for (let i = 0; i < 5; i++) {
        for (const who of ['Lena', 'Noah']) {
          await wait(new RegExp('hand the device to ' + who));
          await act(/^ready/);
          await wait(/your turn/);
          await page.waitForFunction(
            () =>
              [...document.querySelectorAll('button:enabled')].some((b) =>
                /^(true$|1\s)/i.test(b.innerText.trim())
              ),
            { timeout: 4500 }
          );
          const answers = (await state()).buttons.filter((b) => /^(true$|false$|[123] )/i.test(b));
          assert.equal(answers.length, name === 'three' ? 3 : 2);
          await act(name === 'three' ? /^1 / : /^true$/);
        }
        await act(/^continue|^show results|^finish/);
      }
      return end();
    case 'emoji-raten':
      for (let i = 0; i < 2; i++) {
        await act(/^ready/);
        await wait(/picture puzzle/);
        await check(name === 'speed' ? /10s/ : /30s/);
        await act(/^skip puzzle/);
        await wait(/solution/);
        await check(/\+0/);
        await act(/^next|^result|^finish/);
      }
      return end();
    case 'wahrheit-pflicht':
      for (let n = 1; n <= 5; n++) {
        await act(/^spin/);
        await page.waitForFunction(
          () => [...document.querySelectorAll('button')].some((b) => /^(truth|dare)$/i.test(b.innerText.trim())),
          { timeout: 8000 }
        );
        const choices = (await state()).buttons.filter((b) => /^(truth|dare)$/i.test(b));
        assert.equal(choices.length, ['truth', 'dare'].includes(name) ? 1 : 2);
        const dare = name === 'dare' || (name !== 'truth' && n % 2 === 0);
        await act(dare ? /^dare$/ : /^truth$/);
        await act(/^done/);
        if (dare) await act(/^nailed it/);
        if (n < 5) await wait(new RegExp('Round ' + (n + 1) + '/5'));
      }
      return end();
    case 'story-builder':
      for (let i = 0; i < 2; i++) {
        if (i) await act(/^ready/);
        await page.waitForSelector('textarea', { timeout: 3500 });
        await set('textarea', 0, ['A bird in flight.', 'It sings at night.'][i]);
        await act(/^submit/);
      }
      await act(/^show all/);
      await wait(/A bird in flight.*It sings at night/);
      return end();
    case 'wer-bin-ich':
      for (let i = 0; i < 2; i++) {
        await act(/tap to reveal/);
        await act(/^next$|^let.s go|^start/);
      }
      await pause(760);
      for (let i = 0; i < 12; i++) {
        if (!(await press(/^solved|^next|^continue|^ready|^show results|^result/i, true))) break;
        await pause(420);
      }
      return end();
    case 'flaschendrehen':
      for (let i = 0; i < 5; i++) {
        await act(/^spin/);
        if (name === 'spin') await act(/^next round|^finish|^result/);
        else {
          await wait(/accept|decline/);
          const isQuestion = (await state()).buttons.includes('Accept');
          if (name !== 'mixed') assert.equal(isQuestion, name === 'questions');
          if (isQuestion) await act(/^accept/);
          else {
            await act(/^done/);
            await act(/^bottle-vote-yes$/);
          }
        }
      }
      return end();
    case 'bomb':
      if (name === 'hiddenSpeed') await check(/\? Random/);
      if (name === 'everyone') {
        await press(/^got it/, true);
        await wait(/Everyone in turn/);
        await act(/^done/);
        await wait(/Noah Round/);
        await act(/^don.t know/);
        await wait(/Noah1/);
      } else if (name === 'quiz') {
        assert.equal(after.buttons.filter((x) => /^[A-D] /.test(x)).length, 4);
        await act(/^A /);
        await pause(1350);
        assert.notEqual((await state()).buttons.join(), after.buttons.join());
      } else {
        await check(/starting with/);
        await act(/^solved/);
        await wait(/Noah Round/);
      }
      break;
    case 'headup':
      if (name === 'emoji') await check(/describe emojis/i);
      await act(/^play with buttons/);
      for (let i = 0; i < 2; i++) {
        await act(/^correct$/);
        await pause(500);
        await act(/^skip$/);
        await wait(/1 1 Skip/);
        await act(/^next|^continue|^final|^result|^show|^finish/, 21500);
        if (!i) await press(/^play with buttons/, true);
      }
      return end();
    case 'taboo':
      await act(/^let.s go/);
      await act(/^correct$/);
      await wait(/1 Correct/);
      await pause(460);
      await act(/^skip$/);
      await wait(/1 Correct . 1 Skip/);
      await pause(460);
      await act(/^taboo/);
      await wait(/0 Correct|Taboo.*penalty|TABOO!.*SKIP/);
      break;
    case 'category':
      await wait(/your turn/);
      await check(name === 'rapid' ? /[45]s/ : name === 'letter' ? /20s|19s/ : /30s|29s/);
      await act(/^said/);
      await wait(/Noah Your turn/);
      if (name === 'rapid') await wait(/next|round over|time.s up|round end/, 9000);
      else {
        const word = name === 'letter' ? after.text.match(/Only with .([A-Z])/i)?.[1] + 'example' : 'example';
        await set(textBox, 0, word);
        await act(/^submit word/);
        await wait(/Lena Your turn/);
        await set(textBox, 0, word);
        await act(/^submit word/);
        await pause(350);
        await check(/Lena Your turn/);
      }
      break;
    case 'hochstapler':
      for (let i = 0; i < 3; i++) {
        await act(/^show secret/);
        await page.waitForSelector('.dossier-acknowledge', { visible: true, timeout: 6500 });
        await page.click('.dossier-acknowledge');
      }
      await act(/^impostor-to-voting/);
      for (let i = 0; i < 3; i++) {
        await act(/^impostor-vote-/);
        await pause(800);
      }
      await act(/^impostor-proceed/);
      await pause(900);
      if (await page.$('[data-testid="impostor-bonus-submit"]')) {
        await set(textBox, 0, 'Apple');
        await act(/^impostor-bonus-submit/);
      }
      return end();
    case 'drueck-das-wort':
      await check(
        { category: /Tap .* only!/, stroop: /color = word/, forbidden: /EXCEPT/, rush: /faster and faster/ }[name]
      );
      await act(/^got it/);
      await act(/^tap the word/);
      await wait(/[2-9] \/ 12/);
      break;
    case 'wo-ist-was':
      if (name === 'street' || name === 'map') {
        if (name === 'street') {
          assert(!(await press(/^guess$/, true)), 'Cannot guess before panorama');
          await wait(/could not be loaded/, 24000);
          await act(/^try again|^retry/);
          await wait(/loading panorama/);
        } else {
          await wait(/map could not load/, 15500);
          await check(/Time 30/);
          await act(/^retry-guess-map/);
          await wait(/loading/);
        }
        row.offlineRecovery = true;
      } else if (name === 'differences') {
        await check(/find 3 differences/i);
        await act(/^3$/);
        await pause(350);
        await check(/find 3 differences/i);
      } else {
        if (name === 'memory') await check(/Memorize everything/);
        await wait(/Question 1\/3/, 14500);
        const choices = (await state()).buttons.filter((b) => b && b !== 'Back');
        assert.equal(choices.length, 4);
        await act(new RegExp('^' + choices[0].replace(/[.*+?^\x24{}()|[\]\\]/g, '\\$&') + '$'));
        await wait(/Question 2\/3/);
      }
      break;
    case 'split-quiz':
      for (let i = 0; i < 5; i++) {
        for (const bet of [/^2x/, /^3x/]) {
          await act(/^ready/);
          await act(bet);
          await act(/^confirm bet/);
          await act(/^A |^C /);
        }
        await act(/^next|^continue|^result|^show|^finish/);
      }
      return end();
    case 'geteilt-gequizzt':
      for (let i = 0; i < 3; i++) {
        if (name === 'trio') {
          await act(/^let.s go/);
          await wait(/read the question/i);
          await act(/^next/);
          await act(/^ready/);
          await wait(/read the answers/i);
          await act(/^next/);
          await act(/^ready/);
          await wait(/hint/);
          await act(/^A /);
        } else {
          for (let seat = 1; seat <= 3; seat++) {
            await wait(new RegExp('Answer ' + seat + ' of 3'));
            await act(/^A /);
          }
          await wait(/points?/i);
          if (name === 'all') await check(/[03] points/);
        }
        await act(/^next|^continue|^finish|^show|^result/);
      }
      return end();
    case 'schnellzeichner': {
      if (name === 'teams') await check(/Team 1.*Team 2/);
      await act(/^start drawing/);
      await wait(/done drawing/);
      await check(name === 'speed' ? /30s|29s/ : /60s|59s/);
      const canvas = await page.waitForSelector('canvas', { visible: true, timeout: 5000 });
      const { x, y, width, height } = await canvas.boundingBox();
      await page.mouse.move(x + width / 3, y + height / 3);
      await page.mouse.down();
      await page.mouse.move(x + width / 2, y + height / 2, { steps: 10 });
      await page.mouse.up();
      await act(/^done drawing/);
      await act(/^pass/);
      if (name === 'teams') {
        await pause(400);
        await act(/^pass/);
        await pause(400);
        await press(/^pass/, true);
      }
      await wait(/the word was/);
      break;
    }
    case 'pixeljagd':
      await act(/^Lena/);
      await act(/^reveal answer/);
      await check(/Bomb/);
      await act(/^correct$/);
      await wait(/Lena got it/);
      await act(/^next round/);
      await end();
      await check(/Lena [1-9]/);
      break;
    case 'closeenough':
      await check({ relaxed: /3 60 /, classic: /3 40 /, teams: /3 40 /, blitz: /3 20 / }[name]);
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 2; j++) {
          if (j) await act(/^i am ready/);
          await act(/^ce-key-1$/);
          if (!j) await act(/^ce-key-2$/);
          await act(/^ce-submit$/);
        }
        await wait(/next question|results|finish|final|standings/);
        await check(/12/);
        await act(/^next question|result|finish|final|standings/);
      }
      await end();
      if (name === 'teams') await check(/Team 1 45.*Team 2 18/);
      break;
    case 'pantomime':
      await act(/^let.s go/);
      await act(/^accept/);
      await act(/^got it/);
      await pause(600);
      await act(/^next /);
      await pause(400);
      await check(/2 left/);
      break;
    case 'brew':
      await check(/Lena.s turn/);
      await act(/^draw/);
      await act(
        name === 'tray' || name === 'counter'
          ? /^pour in|^brew-penalty-continue/
          : /^end turn|^brew-penalty-continue/
      );
      await wait(/Noah.s turn|your penalty/, 9500);
      if (await press(/^brew-penalty-continue/, true)) await wait(/Noah.s turn/, 9500);
      await check(/Noah.s turn/);
      break;
    case 'ohrwurm':
      await check(name === 'teams' ? /Team 1.*Team 2/ : /Lena.*Noah/);
      await act(/^start|^play song/);
      await act(/^place in timeline/);
      await wait(/earlier.*later/);
      await pause(400);
      await act(/^earlier$/);
      await act(/^no counter/);
      await wait(/next|continue|correct|wrong|year was|right|missed/);
      break;
    case 'hitbuzzer':
      await act(/^start now/);
      await act(/^pause/);
      await act(/^resume|^continue/);
      await act(/Lena|Team 1|buzz/);
      await pause(650);
      await check(name === 'both' ? /artist and title/ : name === 'artist' ? /artist aloud/ : /song title aloud/);
      await act(/^answer spoken/);
      await act(/^correct|^right/);
      await wait(/next song/);
      await check(/\+100/);
      break;
    default:
      throw new Error('No rule check for ' + game);
  }
}
try {
  const page = await phone();
  const registry = await page.evaluate(async () =>
    (await import('/src/lib/playable-games.ts')).playableGames.map((g) => g.id)
  );
  assert.deepEqual(Object.keys(selections).sort(), registry.sort(), 'Check missing game cases');
  const c = controls(page);
  for (const [game, variants] of Object.entries(selections)) {
    for (const [name, selection] of Object.entries(variants)) {
      const key = game + '/' + name;
      if (options.size && !options.has(game) && !options.has(key)) continue;
      if (resume && (!savedTitles.has(game) || name !== Object.keys(variants)[0])) continue;
      const row = { key };
      issues.length = 0;
      try {
        const after = await setup(c, game, name, selection);
        row.initial = after;
        if (resume) {
          await checkResume(c, game);
          row.resume = true;
        } else await exercise(c, game, name, after, row);
        row.last = await c.state();
        assert(!row.last.errors.length && !issues.length, JSON.stringify([...issues, ...row.last.errors]));
        assert(!row.last.party, 'Unexpected party');
        row.status = 'PASS';
      } catch (e) {
        row.status = 'FAIL';
        row.error = e.message.slice(0, 180);
        row.last = await c.state();
        await page.screenshot({ path: out + '/' + game + '-' + name + '.png' }).catch(() => {});
      }
      console.log(key, row.status, row.error ?? '');
      report.push(row);
      await fs.writeFile(out + '/report.json', JSON.stringify(report, null, 2));
    }
  }
  assert(report.length && report.every((r) => r.status !== 'FAIL'), 'Incomplete scenarios');
} finally {
  await browser.close();
}
