import assert from 'node:assert/strict';
import { createHarness, pause } from './party-play-harness.mjs';

// Start the local party-play Vite server. Render the real app with isolated seats.
const out = (process.env.QA_PARTY_OUT || 'scripts/tmp') + '/party-art';
const h = await createHarness({ base: process.env.QA_PARTY_URL || 'http://127.0.0.1:5186', out, lang: 'de' });
const mobile = [[320, 650], [390, 844], [800, 1280], [1280, 800]];
async function capture(client, id, selector, file, sizes = mobile) {
  const { page } = client;
  await page.waitForSelector(selector, { timeout: 30000 });
  for (const [width, height] of sizes) {
    await page.setViewport({ width, height });
    await page.evaluate(() => { for (const el of document.querySelectorAll('.native-scroll')) el.scrollTop = 0; });
    await pause(450);
    const bad = await page.evaluate(async (selector, src) => {
      await document.fonts.ready;
      const image = new Image();
      image.src = '/images/party/' + src + '.webp';
      await image.decode();
      const art = document.querySelector(selector);
      const url = art instanceof HTMLImageElement ? art.currentSrc : getComputedStyle(art, '::before').backgroundImage;
      if (!url.includes(image.src)) return ['art missing', url];
      await Promise.all([...document.querySelectorAll('.home-picks img, .home-hero img')].map(img => img.decode()));
      return [...document.querySelectorAll('.home-hero, .home-actions button, .show-guest, .eb-stage, .eb-devices-row, [data-testid="tv-local-stage"]')]
        .filter(el => el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2 || el.getBoundingClientRect().right > innerWidth+1)
        .map(el => el.className);
    }, selector, file);
    await page.screenshot({path:out + '/' + id + '-' + width + '.png'});
    assert.deepEqual(bad, [], id + ' ' + width + ': ' + JSON.stringify(bad));
  }
  console.log('PASS',id,sizes.map(s => s.join('x')).join(' '));
}
try {
  const home = await h.open('Home', {route:'/', identity:false});
  await capture(home, 'home', '.home-hero img', 'game-night');
  const host = await h.open('Host', {route:'/party', premium:true});
  await host.wait('party-switch-joystick');
  for(const name of ['Alex','Ben']) {
    await host.page.type('input[type=text]',name);
    await host.page.keyboard.press('Enter');
    await pause(300);
  }
  await capture(host, 'lobby', '.eb-stage > header', 'party-lobby');
  const tv = await h.tv(await host.page.evaluate(() => JSON.parse(localStorage.getItem('eventbliss_party_session')).tvCode));
  await capture(tv, 'tv', '[data-testid="tv-local-stage"] img', 'shared-phone', [[1280,720],[1920,1080]]);
  assert(!(await tv.exists('tv-lobby-qr')) && !(await tv.exists('tv-toast')));
  await host.click('party-switch-joystick');
  await tv.wait('tv-lobby-qr',{timeout:30000});
  const link = new URL(await tv.attr('tv-lobby-qr','data-join-url'));
  await host.wait('lobby-invite');
  assert.equal(await host.attr('lobby-invite','data-join-url'), link.href);
  assert(!(await tv.exists('tv-local-stage')));
  const guest = await h.open('Guest', {route:link.pathname+link.hash,identity:false});
  await capture(guest, 'guest', '.show-guest-welcome', 'party-guest');
  await guest.page.setViewport({width:390,height:844});
  await guest.type('browser-name','Nora');
  await guest.click('browser-join');
  await guest.wait('browser-ready', {timeout:20000});
  assert(!(await guest.page.$('.show-guest-welcome')));
  assert.deepEqual(h.consoleErrors(),[]);
  console.log('PASS shared QR and guest join');
} finally { await h.close(); }
