// Run with the party-play Vite config. All users, rooms and share targets are isolated.
import assert from 'node:assert/strict';
import { createHarness, pause } from './party-play-harness.mjs';
const base = process.env.QA_PARTY_URL || 'http://127.0.0.1:5186';
const h = await createHarness({base, out:(process.env.QA_PARTY_OUT || 'scripts/tmp') + '/event-games', lang:'de'});
let host;
try {
  host = await h.open('Lina', { route:'/qa/event', premium:true });
  const page = host.page;
  await host.wait('event-games',{timeout:45000});
  await host.shot('overview');
  await page.evaluate(() => {
    // GamesHub uses window.location during unmount, while the harness uses a MemoryRouter.
    history.replaceState({}, '', '/qa/event');
    window.controllerNativeShell = true;
    window.sent = [];
    Object.defineProperty(navigator,'share',{configurable:true,value:async payload => window.sent.push(payload)});
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text => {window.copied=text;}}});
  });
  await host.click('event-games',{timeout:45000});
  await host.wait('event-prepare');
  await host.shot('picker');
  assert(await page.$eval('[data-testid=event-prepare]', b=>b.disabled));
  await host.click('event-game-this-or-that');
  await host.click('event-game-bomb');
  assert(await page.$eval('[data-testid=event-local]', b=>b.disabled));
  await page.evaluate(()=>Object.defineProperty(navigator,'onLine',{configurable:true,value:false}));
  await host.click('event-prepare');
  await page.waitForFunction(()=>document.body.innerText.includes('Prüfe deine Verbindung'));
  assert.equal(await page.evaluate(()=>window.controllerQA.snapshot().room),null);
  await page.evaluate(()=>{delete navigator.onLine;});
  console.log('PASS offline start returns to selection without a phantom code');
  await host.click('event-prepare');
  await host.wait('event-message', {timeout:30000});
  const code = await page.evaluate(()=>window.controllerQA.snapshot().room.roomCode);
  assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
  await page.type('[data-testid=event-games-sheet] input','Pizza um 19 Uhr');
  assert.equal(await page.evaluate(()=>window.sent.length),0);
  await host.click('event-code');
  assert.equal(await page.evaluate(()=>window.copied),code);
  await host.click('event-share');
  const message = await page.evaluate(()=>window.sent[0].text);
  for (const word of ['Sommerfest','14. Juli 2027','Pizza um 19 Uhr','This or That','Tickende Bombe',
    'apps.apple.com/app/eventbliss/id6761774268','play.google.com/store/apps/details?id=app.eventbliss',base+'/games?room='+code]) assert(message.includes(word),word);
  assert(!message.includes('PRIVATE'));
  assert.equal(message,await page.$eval('[data-testid=event-message]', el=>el.textContent));
  console.log('PASS preview, code, plan, store links, no event credentials');
  for(const [width,height] of [[320,568],[390,844],[800,1280],[1280,800]]){
    await page.setViewport({width,height});
    await pause(250);
    const visible = await page.evaluate(()=> {
      const sheet=document.querySelector('[data-testid=event-games-sheet]');
      return sheet.scrollWidth <= sheet.clientWidth+1 && ['event-lobby','event-share'].every(id=>{
        const el=document.querySelector('[data-testid='+id+']'), b=el.getBoundingClientRect();
        return b.top>=0 && b.bottom<=innerHeight+1 && el.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
      });
    });
    assert(visible, 'layout '+width);
    await host.shot('invite-'+width);
  }
  await page.keyboard.press('Escape');
  await host.wait('event-games-sheet',{gone:true});
  await host.click('event-games');
  await host.wait('event-message');
  assert.equal(await page.evaluate(()=>window.controllerQA.snapshot().room.roomCode),code);
  console.log('PASS four layouts, reopen with same code');
  await host.click('event-lobby');
  await host.click('room-share',{timeout:30000});
  assert.equal(await page.evaluate(()=>window.sent[1].text),message);
  await host.click('room-back');
  await host.click('event-games');
  assert.equal(await page.$eval('[data-testid=event-message]', el=>el.textContent),message);
  await host.click('event-lobby');
  await host.wait('room-share');
  console.log('PASS event to lobby and back retains invitation and room');
  const guest = await h.open('Mia', {route:'/games?room='+code,identity:false});
  await guest.wait('room-share',{timeout:35000});
  await page.waitForFunction(()=>window.controllerQA.snapshot().players.length===2);
  assert.equal(await guest.page.evaluate(()=>window.controllerQA.snapshot().room.gameId),'this-or-that');
  assert.equal(await guest.page.evaluate(()=>document.body.innerText.includes('Pizza um 19 Uhr')),false);
  console.log('PASS guest link joins the same room, repeated host share');
  // The native join-by-code screen intentionally uses a placeholder game.
  const manual = await h.open('Tom',{route:'/games/bomb?room='+code,identity:false});
  await manual.wait('room-share',{timeout:40000});
  await page.waitForFunction(()=>window.controllerQA.snapshot().players.length===3);
  assert.equal(await manual.page.evaluate(()=>window.controllerQA.snapshot().room.gameId),'this-or-that');
  await manual.page.evaluate(()=>window.controllerQA.ready(true));
  console.log('PASS entering the code resolves the actual game');
  await guest.page.evaluate(()=>window.controllerQA.ready(true));
  await page.waitForFunction(()=>window.controllerQA.snapshot().players.every(p=>p.isReady));
  assert(await host.clickText('^Spiel starten'));
  await page.waitForFunction(()=>window.controllerQA.snapshot().room?.status==='playing');
  await guest.page.waitForFunction(()=>window.controllerQA.snapshot().room?.status==='playing');
  assert.equal(await guest.page.evaluate(()=>window.controllerQA.snapshot().room.sessionId),await page.evaluate(()=>window.controllerQA.snapshot().room.sessionId));
  await pause(1400);
  for (const device of [host,guest,manual]) {
    assert.equal(await device.page.evaluate(()=>window.controllerQA.snapshot().room?.gameId),'this-or-that');
    assert.equal(await device.page.evaluate(()=>window.controllerQA.snapshot().room?.sessionId),await page.evaluate(()=>window.controllerQA.snapshot().room.sessionId));
    assert.equal(await device.route(),'/games/this-or-that?room='+code);
  }
  console.log('PASS host, link guest and code guest start the same game');
  const local = await h.open('Alex',{route:'/qa/event'});
  await local.page.evaluate(()=>{window.controllerNativeShell=true;});
  await local.click('event-games');
  await local.click('event-game-bomb');
  await local.click('event-local');
  await local.page.waitForFunction(()=>window.controllerQA.route()==='/games/bomb');
  await local.wait('event-import');
  assert.equal(await local.page.evaluate(()=>window.controllerQA.snapshot().room),null);
  console.log('PASS shared device opens game setup without room');
  const viewer = await h.open('Invited',{route:'/qa/event',identity:false});
  await viewer.page.waitForSelector('h3');
  assert.equal(await viewer.exists('event-games'),false);
  assert.deepEqual(h.consoleErrors(),[]);
  console.log('PASS no organizer controls on guest overview');
} catch(error) {
  console.error(error.message,h.consoleErrors().slice(0,3));
  if (host) { console.error((await host.page.evaluate(()=>document.body.innerText)).slice(0,570)); await host.shot('failure'); }
  throw error;
} finally { await h.close(); }
