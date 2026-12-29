// Plan once in the lobby and then drive the actual Next button. Do not repair
// the playlist between matches. Use the same four accounts to check scoring.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHarness, pause } from './party-play-harness.mjs';
import { createParty, joinPhone, ready, connectTv } from './party-play-flows.mjs';
import { hostSetup, playMatch, deviceMap } from './party-play-games.mjs';

const base = process.env.QA_PARTY_URL || 'http://127.0.0.1:5186';
const tvMode = process.argv.includes('--tv');
process.env.QA_SILENT_MEDIA ??= '1';
const label = process.env.QA_LABEL || (tvMode ? 'with-tv' : 'phones');
const out = (process.env.QA_PARTY_OUT || 'scripts/tmp') + '/playlist-' + label;
const h = await createHarness({ out, base });
const report = { tvMode, plan: [], rounds: [] };
function save() {
  fs.writeFileSync(out + '/report.json', JSON.stringify(report, null, 2));
}
try {
  const { host, code } = await createParty(h, { hostPlays: true });
  const tv = tvMode ? await connectTv(h, host) : null;
  const phones = [];
  for (const name of ['Mila', 'Paul', 'Alex'])
    phones.push(await joinPhone(h, { notes: [] }, host, code, name));
  const all = [host, ...phones];
  for (const phone of phones) await ready(phone);
  const registry = await host.page.evaluate(async () =>
    (await import('/src/lib/playable-games.ts')).playableGames.map((g) => g.id)
  );
  const requested = process.argv.slice(2).filter((s) => !s.startsWith('--'));
  const rotated = [
    'wo-ist-was',
    'drueck-das-wort',
    'bomb',
    'this-or-that',
    'wer-bin-ich',
    'emoji-raten',
    'fake-or-fact',
    'geteilt-gequizzt',
    'story-builder',
    'split-quiz',
    'schnellzeichner',
    'hochstapler',
    'flaschendrehen',
    'category',
    'wahrheit-pflicht',
    'pixeljagd',
    'closeenough',
    'brew',
    'hitbuzzer',
    'ohrwurm',
    'headup',
    'taboo',
    'pantomime',
  ];
  if (!requested.length) assert.deepEqual([...rotated].sort(), registry.sort());
  const plan = (report.plan = requested.length ? requested : rotated);
  const ids = (await host.party()).members.map((m) => m.player_id).sort();
  assert.equal(ids.length, 4);
  // setOnlineRoom also enables broadcasting when nobody watches.
  const verifyTV = async () => {
    assert.equal(h.clients.length, tvMode ? 5 : 4);
    if (tv) assert.equal(await tv.route(), '/tv/' + code);
    await host.until(
      async (p) => (await p.page.evaluate(() => controllerQA.tvConnected())) === tvMode,
      'TV presence disagrees with actual device count',
      18000
    );
  };
  await verifyTV();
  await host.click('lobby-pick');
  for (const [index, id] of plan.entries()) {
    if (!(await host.page.evaluate(() => document.getElementById('lobby-game-picker')?.open))) {
      await host.page.click('#lobby-game-picker summary');
    }
    await host.click('game-option-' + id);
    await host.until(
      async (p) => (await p.party()).party.playlist.length === index + 1,
      'Missing playlist entry ' + id,
      12000
    );
  }
  assert.deepEqual((await host.party()).party.playlist, plan);
  if (plan.length > 1 && plan[0] !== plan[1]) {
    await host.click('setlist-move-down-0');
    await host.until(async (p) => (await p.party()).party.playlist[0] === plan[1], 'Swap failed');
    await host.click('setlist-move-up-1');
    await host.until(async (p) => (await p.party()).party.playlist[0] === plan[0], 'Undo swap failed');
  }
  await host.shot('plan');
  console.log('PLANNED', plan.length, 'TV', tvMode);
  save();
  const results = [];
  for (const [index, id] of plan.entries()) {
    const data = await host.party();
    assert.deepEqual(data.party.playlist, plan);
    assert.deepEqual(data.results, results);
    assert.equal(data.party.playlist[data.results.length], id);
    await verifyTV();
    for (const phone of phones) await ready(phone);
    const tvBefore = tv ? (await tv.tvMessages()).length : 0;
    await host.click('lobby-start', { timeout: 20000 });
    await host.until(
      async (p) => (await p.party()).party.current_game_id === id,
      'Unexpected game ' + id,
      20000
    );
    const match = (await host.party()).party.current_match_id;
    assert(match && !results.some((r) => r.match_id === match), 'Duplicate match id');
    await Promise.all(
      all.map((p) => p.until(async (c) => (await c.route()).includes('/games/' + id), 'Not in ' + id, 30000))
    );
    console.log('START', index + 1, id);
    const setup = await hostSetup(host, id, 25000, {
      mode: { category: 'Rapid', 'wo-ist-was': 'Speed', pantomime: 'Blitz' }[id],
    });
    assert(setup, 'Missing setup for ' + id);
    const budgetMs = ['ohrwurm', 'taboo', 'pantomime'].includes(id) ? 660000 : 360000;
    const played = await playMatch(h, host, id, await deviceMap(host, phones), { budgetMs, before: index });
    assert(played.finished, id + ' did not finish: ' + JSON.stringify(played).slice(0, 420));
    await Promise.all(
      all.map((p) =>
        p.until(
          async (c) =>
            (await c.route()).startsWith('/party') && (await c.party())?.results?.length === index + 1,
          'Missing lobby or result ' + id,
          25000
        )
      )
    );
    const after = await host.party();
    const result = after.results[index];
    assert.equal(result.game_id, id);
    assert.equal(result.match_id, match);
    assert.deepEqual(Object.keys(result.scores).sort(), ids);
    assert(Object.values(result.scores).every(Number.isFinite));
    results.push(result);
    for (const p of all) {
      const peer = await p.party();
      assert.deepEqual(peer.party.playlist, plan);
      assert.deepEqual(peer.results, results);
    }
    const scenes = tv
      ? [
          ...new Set(
            (await tv.tvMessages())
              .slice(tvBefore)
              .map((m) => m.game)
              .filter(Boolean)
          ),
        ]
      : [];
    if (tv) {
      const idsOnTV = await host.page.evaluate(async (names) => {
        const { resolvePartyGameId } = await import('/src/games/party/extractResult.ts');
        return names.map((name) => resolvePartyGameId(undefined, name));
      }, scenes);
      assert(idsOnTV.includes(id), id + ' missing from TV: ' + scenes.join(','));
    }
    assert.deepEqual(h.consoleErrors(), []);
    if (index < plan.length - 1) assert(!(await host.exists('finale-rematch')), 'Premature finale');
    report.rounds.push({
      id,
      index,
      scored: result.scored,
      scores: Object.values(result.scores),
      scenes,
      next: after.party.playlist[index + 1] ?? null,
      tvText: tv ? (await tv.text()).replace(/\s+/g, ' ').slice(0, 120) : null,
    });
    save();
    console.log('PASS', index + 1, id);
  }
  await host.wait('finale-rematch', { timeout: 20000 });
  await verifyTV();
  if (tv) {
    await tv.wait('tv-finale-board', { timeout: 24000 });
    const scoreboard = await tv.page.$$eval('[data-testid="tv-finale-board"] > div > div', (rows) =>
      Object.fromEntries(rows.map((row) => {
        const points = row.lastElementChild;
        return [points.previousElementSibling.textContent, Number(points.textContent)];
      })),
    );
    for (const phone of all) {
      const expected = await phone.page.evaluate(async () => {
        const { getActivePartySession } = await import('/src/hooks/usePartySession.ts');
        return Object.fromEntries(getActivePartySession().players.map((p) => [p.name, p.totalScore]));
      });
      assert.deepEqual(scoreboard, expected, 'TV standings disagree with ' + phone.name);
    }
    const leaders = Object.keys(scoreboard).filter((name) => scoreboard[name] === Math.max(...Object.values(scoreboard)));
    if (leaders.length > 3) {
      for (const screen of [tv, ...all]) {
        const shown = await screen.page.$$eval('[data-testid="joint-champion"] > span:last-child', (nodes) =>
          nodes.map((node) => node.textContent),
        );
        assert.deepEqual(shown.sort(), leaders.sort(), 'Joint winners missing on ' + screen.name);
      }
    }
    report.tvStandings = scoreboard;
  }
  await pause(900);
  await h.shotAll('finale');
  report.finished = true;
  console.log('FINALE', results.length);
} catch (e) {
  report.error = e.message;
  console.error(e.stack);
  await h.shotAll('failure').catch(() => {});
  process.exitCode = 1;
} finally {
  save();
  await h.close();
}
