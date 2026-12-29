// Run against party-play-vite. By default verify the transition contract for every
// registered game. --play drives the actual game UI instead of supplying results.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHarness, pause } from './party-play-harness.mjs';
import { driveGame } from './party-play-flows.mjs';
import { hostSetup, playMatch } from './party-play-games.mjs';

const tvMode = process.argv.includes('--tv');
const play = process.argv.includes('--play');
if (play) process.env.QA_SILENT_MEDIA ??= '1';
const requested = process.argv.slice(2).filter((s) => !s.startsWith('--'));
const base = process.env.QA_PARTY_URL || 'http://127.0.0.1:5186';
const label = process.env.QA_LABEL || (tvMode ? 'local-tv' : 'local');
const out = (process.env.QA_PARTY_OUT || 'scripts/tmp') + '/playlist-' + label;
const h = await createHarness({ out, base });
const report = { tvMode, play, rounds: [] };
const save = () => fs.writeFileSync(out + '/report.json', JSON.stringify(report, null, 2));
try {
  const host = await h.open('Host', { premium: true, route: '/party' });
  const { page } = host;
  const session = () => page.evaluate(() => JSON.parse(localStorage.getItem('eventbliss_party_session')));
  await page.waitForSelector('input[type=text]', { timeout: 30000 });
  const names = ['Anna', 'Ben', 'Clara', 'David'];
  for (const name of names) {
    await page.type('input[type=text]', name);
    await page.keyboard.press('Enter');
    await host.until(async () => (await session()).players.some((p) => p.name === name), 'Missing ' + name);
  }
  let tv;
  const registry = await page.evaluate(async () =>
    (await import('/src/lib/playable-games.ts')).playableGames.map((g) => g.id)
  );
  const plan = (report.plan = requested.length ? requested : registry);
  await host.click('party-plan');
  for (const id of plan) await host.click('game-option-' + id);
  await host.click('party-plan-save');
  await host.wait('evening-start', { timeout: 15000 });
  assert.deepEqual((await session()).playlist, plan);
  // Pairing is optional. Opening instructions must not manufacture a TV.
  await host.click('evening-connect-tv');
  await host.wait('tv-connect-dialog');
  assert.equal(await page.evaluate(() => controllerQA.tvConnected()), false);
  await host.click('tv-connect-close');
  await host.wait('tv-connect-dialog', { gone: true });
  if (tvMode) {
    tv = await h.tv((await session()).tvCode);
    await tv.wait('tv-local-stage', { timeout: 30000 });
    assert.equal(await tv.exists('tv-lobby-qr'),false);
    await page.waitForSelector('[data-testid="evening-tv"][data-connected="true"]');
  }
  await host.shot('plan');
  console.log('PLANNED', plan.length, 'TV', tvMode, 'PLAY', play);
  await host.click('evening-start');
  for (const [index, id] of plan.entries()) {
    await host.until(
      async (c) => (await c.route()) === '/games/' + id + '?party=true',
      'Not in ' + id,
      30000
    );
    await page.waitForFunction(
      () => document.body.innerText.trim().length > 45 && document.querySelectorAll('button').length >= 3,
      { timeout: 30000 }
    );
    const data = await session();
    assert.deepEqual(
      data.players.map((p) => p.name),
      names
    );
    assert.deepEqual(data.playlist, plan);
    assert.equal(data.playlistIndex, index);
    assert.equal(data.currentGameId, id);
    assert.equal(data.gameHistory.length, index);
    assert(!(await host.party()) && !(await host.snapshot()).room, 'Unexpected online party or room');
    console.log('START', index + 1, id);
    if (play) {
      await hostSetup(host, id, 30000, { mode: ({category:'Rapid', 'wo-ist-was':'Speed', pantomime:'Blitz'})[id] });
      const options = {
        game: id,
        budgetMs: ['taboo','ohrwurm','pantomime'].includes(id) ? 540000 : 180000,
        isDone: async () => ((await session()).gameHistory.length > index ? 'finished' : null),
      };
      const result = ['hochstapler','wer-bin-ich'].includes(id)
        ? await playMatch(h, host, id, new Map(), options)
        : await driveGame([host], host, options);
      assert(result.finished, 'Game did not finish ' + id + ' ' + JSON.stringify(result));
    } else {
      await pause(450);
      assert(
        await page.evaluate(async (gameId) => {
          const { reportGameResult } = await import('/src/hooks/usePartySession.ts');
          return reportGameResult({
            gameId,
            gameName: gameId,
            scored: true,
            scoresByName: { Anna: 4, Ben: 2, Clara: 2, David: 1 },
          });
        }, id)
      );
    }
    const last = index === plan.length - 1;
    const cta = last ? 'party-finish' : 'party-continue';
    await host.wait(cta, { timeout: 15000 });
    const after = await session();
    assert.deepEqual(
      after.gameHistory.map((e) => e.gameId),
      plan.slice(0, index + 1)
    );
    for (const player of after.players) {
      assert.equal(
        player.totalScore,
        after.gameHistory.reduce((sum, e) => sum + (e.points[player.id] ?? 0), 0)
      );
    }
    assert.deepEqual(h.consoleErrors(), []);
    if (!last)
      assert.equal(
        await page.$eval('[data-testid="party-continue"]', (b) => b.dataset.nextGame),
        plan[index + 1]
      );
    const pauseHere = process.argv.includes('--pause') && index === 0 && !last;
    if (pauseHere) {
      await host.click('party-pause');
      await host.wait('party-resume');
      assert.equal((await session()).playlistIndex, index + 1);
      await host.click('party-resume');
    } else await host.click(cta);
    if (tv && !last && !pauseHere) {
      await host.wait('party-next-start', { timeout: 12000 });
      assert.equal(
        await page.$eval('[data-testid="party-next-start"]', (b) => b.dataset.nextGame),
        plan[index + 1]
      );
      await host.click('party-next-start');
    }
    report.rounds.push({ id, index, scores: after.players.map((p) => p.totalScore) });
    save();
    console.log('PASS', index + 1, id);
  }
  await host.until(async (c) => (await c.route()).startsWith('/party'), 'No finale', 15000);
  await pause(2200);
  assert.equal((await session()).playlistActive, false);
  assert.equal((await session()).playlistIndex, plan.length);
  assert.deepEqual(h.consoleErrors(), []);
  await h.shotAll('finale');
  report.finished = true;
  console.log('FINALE', plan.length);
} catch (e) {
  console.error(h.consoleErrors().slice(0, 3));
  report.error = e.message;
  console.error(e.stack);
  await h.shotAll('failure').catch(() => {});
  process.exitCode = 1;
} finally {
  save();
  await h.close();
}
