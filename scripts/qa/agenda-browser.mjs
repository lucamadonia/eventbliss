// Run against scripts/qa/party-play-vite.config.ts. Uses synthetic accounts, data and notifications.
import assert from 'node:assert/strict';
import { createHarness, pause } from './party-play-harness.mjs';
const base = process.env.QA_PARTY_URL || 'http://127.0.0.1:5186';
const h = await createHarness({base, out:(process.env.QA_PARTY_OUT || 'scripts/tmp') + '/agenda', lang:'de'});
let host;
try {
  host = await h.open('Lina',{route:'/qa/agenda',premium:true});
  const page=host.page;
  await host.wait('schedule-game',{timeout:50000});
  assert.match(await page.$eval('[data-testid=schedule-game]',b=>b.innerText),/18:45–19:00/);
  const waitCount = n => page.waitForFunction(count=>window.agendaQA.notifications.pending.length===count,{},n);
  await host.click('agenda-toggle');
  await page.waitForFunction(()=>document.body.innerText.includes('Bitte erlaube'));
  await waitCount(0);
  await page.evaluate(()=>{window.agendaQA.notifications.allowed=true;});
  await host.click('agenda-toggle');
  await waitCount(4);
  await page.waitForFunction(()=>document.body.innerText.includes('4 von 4'));
  const remote = () => page.$eval('[data-testid=agenda-remote]', input => input.checked);
  assert.equal(await remote(), false);
  await host.click('agenda-remote');
  assert.equal(await remote(), true);
  await host.click('agenda-remote');
  assert.equal(await remote(), false);
  await waitCount(4);
  console.log('PASS remote opt-in is separate and leaves local reservations in place');
  await host.shot('plan');
  console.log('PASS denied, opt in, one morning alert and three activities');
  await host.click('schedule-game');
  await host.wait('gap-1125');
  await host.wait('gap-1215');
  await host.click('schedule-pick-this-or-that');
  assert.match(await page.$eval('[data-testid=schedule-save]',b=>b.innerText),/18:45–18:51/);
  for(const [width,height] of [[320,568],[390,844],[800,1280],[1280,800]]){
    await page.setViewport({width,height});
    await pause(300);
    assert(await page.evaluate(()=>{
      const sheet=document.querySelector('[data-testid=schedule-picker]');
      const btn=document.querySelector('[data-testid=schedule-save]'), b=btn.getBoundingClientRect();
      return sheet.scrollWidth<=sheet.clientWidth+1 && b.top>=0 && b.bottom<=innerHeight+1 &&
        btn.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
    }),'Layout '+width);
    await host.shot('pick-'+width);
  }
  console.log('PASS reachable save on four layouts');
  await page.setViewport({width:390,height:844});
  await page.evaluate(()=>{window.agendaQA.rows.push({...window.agendaQA.rows[0],id:'taken',title:'Foto',start_time:'18:45',end_time:'18:49'});});
  await host.click('schedule-save');
  await page.waitForFunction(()=>document.body.innerText.includes('inzwischen belegt'));
  assert.equal(await page.evaluate(()=>window.agendaQA.rows.length),4);
  await host.click('gap-1215');
  await host.click('schedule-pick-this-or-that');
  await host.click('schedule-save');
  await host.wait('schedule-picker',{gone:true});
  await host.wait('event-games');
  await waitCount(6);
  assert.deepEqual(await page.evaluate(()=>window.agendaQA.rows.slice(-1).map(a=>[a.start_time,a.end_time,a.category])),[['20:15','20:21','party']]);
  console.log('PASS detected new conflict, saved to second gap, reminders updated');
  await host.shot('saved');
  await host.click('event-games');
  await host.wait('event-prepare');
  assert.equal(await page.$eval('[data-testid=event-prepare]',b=>b.disabled),false);
  await host.click('event-prepare');
  await host.wait('event-message',{timeout:25000});
  const msg=await page.$eval('[data-testid=event-message]',b=>b.textContent);
  for(const s of ['20:15–20:21','This or That','Sommerfest']) assert(msg.includes(s),s);
  await host.shot('invite');
  await page.keyboard.press('Escape');
  await host.wait('event-games-sheet',{gone:true});
  await page.evaluate(()=>{
    const n=window.agendaQA.notifications;
    n.tapped({notification:n.pending.find(e=>e.body.includes('This or That'))});
  });
  await page.waitForFunction(()=>window.controllerQA.route()==='/e/test-event/dashboard?agenda=2027-07-14');
  await host.click('agenda-toggle');
  await waitCount(0);
  console.log('PASS invite date/time, tap to open schedule, disabling removes pending items');
  const guest=await h.open('Gast',{route:'/qa/agenda?guest'});
  await guest.page.waitForFunction(()=>document.body.innerText.includes('Karaoke'));
  assert.equal(await guest.exists('schedule-game'),false);
  const web=await h.open('Web',{route:'/qa/agenda?web',premium:true});
  await web.wait('schedule-game',{timeout:25000});
  await web.click('schedule-game');
  await web.click('schedule-pick-this-or-that');
  await web.click('schedule-save');
  await web.wait('event-games');
  await web.shot('web');
  assert.deepEqual(h.consoleErrors(),[]);
  console.log('PASS guest read-only and web schedule insertion');
} catch(error) {
  console.error(error.message,h.consoleErrors().slice(0,4));
  if (host) {console.error((await host.page.evaluate(()=>document.body.innerText)).slice(0,550)); await host.shot('failure');}
  throw error;
} finally { await h.close(); }
