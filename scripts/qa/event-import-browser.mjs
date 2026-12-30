// Run against scripts/qa/party-play-vite.config.ts. Synthetic accounts and event data only.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
const base = process.env.QA_PARTY_URL || 'http://127.0.0.1:5186';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function mockGuests(page) {
  await page.evaluate(async () => {
    const { supabase } = await import('/scripts/qa/party-play-client.ts');
    const original = supabase.from;
    supabase.from = (table, ...args) => {
      if (!['events','participants'].includes(table)) return original(table, ...args);
      const query = {
        select() { return this; }, is() { return this; }, order() { return this; },
        eq(key, value) { this[key] = value; return this; },
        async then(resolve) {
          if (table === 'events') return resolve({ data: this.created_by === window.controllerIdentity.id
            ? [{id:'demo', name:'Sommerfest'}, {id:'empty', name:'Leer'}] : [] });
          const names = window.qaNames || ['Lisa','  Lisa ', 'Anton'];
          resolve({data: this.event_id === 'demo' ? names.map((name,i)=>({name,id:String(i)})) : []});
        },
      };
      return query;
    };
  });
}
async function pick(page, trigger = '[data-testid="event-import"]') {
  await page.waitForSelector(trigger, {timeout: 3000});
  await page.$eval(trigger, b=>b.scrollIntoView({block:'center',behavior:'instant'}));
  await page.waitForFunction(selector=>{
    const button=document.querySelector(selector);
    if(!button || button.disabled) return false;
    const r=button.getBoundingClientRect();
    return r.left>=0 && r.right<=innerWidth+1 && r.height>=43 && r.top>=0 && r.bottom<=innerHeight+1
      && button.contains(document.elementFromPoint(r.left+r.width/2, r.top+r.height/2));
  },{timeout:5000},trigger);
  await page.click(trigger);
  await page.waitForFunction(()=>[...document.querySelectorAll('[data-testid="event-picker"] button')].some(b=>b.textContent.includes('Sommerfest')), {timeout:3000});
  await page.evaluate(()=>[...document.querySelectorAll('[data-testid="event-picker"] button')].find(b=>b.textContent.includes('Sommerfest')).click());
  await page.waitForSelector('[data-testid="event-import-confirm"]:enabled', {timeout:3000});
  await pause(290);
  await page.click('[data-testid="event-import-confirm"]');
  await page.waitForSelector('[data-testid="event-picker"]', {hidden: true, timeout: 8000});
}

if(!process.argv.includes('--lobby-only')) {
const browser = await puppeteer.launch({headless:true, timeout:120000, protocolTimeout:120000});
const issues = [];
try {
  const page = await browser.newPage();
  await page.setViewport({width:390,height:844});
  await page.setRequestInterception(true);
  page.on('request', r => r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort());
  page.on('pageerror', err => issues.push(err.message));
  await page.goto(base+'/scripts/qa/games-browser.html',{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>!!window.qa,{timeout:120000});
  await page.evaluate(()=>{window.partyQAAuth({id:'owner'}); return qa.setLanguage('de');});
  await mockGuests(page);
  await page.evaluate(async () => {window.partyQAAuth(null);await qa.mountStandalone('this-or-that');});
  await page.waitForSelector('[data-testid="event-import"]');
  await page.$eval('[data-testid="event-import"]', b=>b.click());
  await page.waitForFunction(()=>document.querySelector('[data-testid="event-picker"]')?.innerText.includes('einloggen'),{timeout:3000});
  await page.evaluate(()=>window.partyQAAuth({id:'owner'}));
  await page.waitForFunction(()=>document.querySelector('[data-testid="event-picker"]')?.innerText.includes('Leer'),{timeout:3000});
  await page.evaluate(()=>[...document.querySelectorAll('[data-testid="event-picker"] button')].find(b=>b.textContent.includes('Leer')).click());
  await page.waitForFunction(()=>document.body.innerText.includes('noch keine Teilnehmer'),{timeout:3000});
  assert.equal(await page.evaluate(()=>qa.requestBack()),true);
  await page.waitForFunction(()=>document.querySelector('[data-testid="event-picker"]')?.innerText.includes('Sommerfest'),{timeout:3000});
  await page.keyboard.press('Escape');
  console.log('PASS signed out, account change and empty event');
  for(const id of await page.evaluate(()=>qa.games)){
    for(const party of [false,true]){
      try {
        await page.evaluate(async({id,party})=>{
          localStorage.clear();sessionStorage.clear();
          if(party) await qa.mountLocal(id, id==='ohrwurm'?{players:['Anna','Ben']}:{});else await qa.mountStandalone(id);
        },{id,party});
        if(id==='flaschendrehen'){
          await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>/Runde vorbereiten/i.test(b.innerText)),{timeout:3000});
          await page.evaluate(()=>[...document.querySelectorAll('button')].find(b=>/Runde vorbereiten/i.test(b.innerText)).click());
        }
        await page.waitForSelector('.player-setup [data-testid="event-import"]',{timeout:3500});
        await pick(page);
        await pause(290);
        const state = await page.evaluate(()=>({
          names:[...document.querySelectorAll('.player-setup input')].map(n=>n.value),
          party:JSON.parse(localStorage.getItem('eventbliss_party_session'))?.players.map(p=>p.name),
          triggers:document.querySelectorAll('.player-setup [data-testid="event-import"]').length,
          errors:window.qaErrors,
        }));
        assert.equal(state.triggers,1);
        assert.deepEqual(state.errors,[]);
        const expected = [...(party ? (id==='ohrwurm'?['Anna','Ben']:['Anna','Ben','Clara','David']) : []),'Lisa','Anton'];
        for(const name of expected) assert.equal(state.names.filter(n=>n===name).length,1, JSON.stringify(state));
        assert.deepEqual(state.party,party ? expected : undefined);
        console.log('PASS',id,party?'party':'solo');
      } catch(error) {
        const failure = [id,party,error.message.slice(0,200),await page.evaluate(()=>document.body.innerText.slice(0,115))];
        issues.push(failure); console.error(failure);
      }
    }
  }
  assert.deepEqual(issues,[]);
} finally { await browser.close(); }

}

async function checkLobby() {
  const {createHarness} = await import('./party-play-harness.mjs');
  const out = (process.env.QA_PARTY_OUT || 'scripts/tmp') + '/event-import';
  const h = await createHarness({base,out,lang:'de'});
  try {
    const host = await h.open('Host',{route:'/party',premium:true});
    const p = host.page;
    await host.wait('party-switch-joystick',{timeout:45000});
    await mockGuests(p);
    const names = () => p.evaluate(()=>JSON.parse(localStorage.getItem('eventbliss_party_session')).players.map(p=>p.name));
    await pick(p);
    assert.deepEqual(await names(),['Lisa','Anton']);
    console.log('PASS local lobby');
    await host.click('party-plan');
    for (const id of ['this-or-that','bomb']) await host.click('game-option-'+id);
    await host.click('party-plan-save');
    await host.wait('evening-start',{timeout:15000});
    await p.evaluate(()=>{window.qaNames=['Lisa','Ben','Mia'];});
    await pick(p,'[data-testid="party-evening"] [data-testid="event-import"]');
    assert.deepEqual(await names(),['Lisa','Anton','Ben','Mia']);
    console.log('PASS evening preview');
    await host.click('evening-joystick-mode');
    await host.wait('lobby-invite',{timeout:25000});
    await p.evaluate(()=>{window.qaNames=[' Ben ','Robin','Laura','robin'];});
    const button = await p.waitForSelector('[aria-labelledby="roster-title"] [data-testid="event-import"]:enabled');
    await button.evaluate(b=>b.scrollIntoView({block:'center',behavior:'instant'}));
    await pause(500);
    await host.shot('import-joystick');
    await pick(p,'[aria-labelledby="roster-title"] [data-testid="event-import"]');
    await pause(500);
    const participants = data => data.members.filter(m => !m.banned && (data.party.host_plays || !m.is_host));
    const seats = participants(await host.party());
    assert.deepEqual(seats.map(m=>m.name).sort(),['Lisa','Anton','Ben','Mia','Robin','Laura'].sort());
    assert(seats.filter(m=>['Robin','Laura'].includes(m.name)).every(m=>m.controlled_by));
    console.log('PASS controller host lobby');
    const { joinPhone } = await import('./party-play-flows.mjs');
    const remote = await joinPhone(h, {notes:[]}, host, (await host.party()).party.code, 'Tom');
    await remote.page.waitForSelector('#roster-title',{timeout:8000});
    assert.equal(await remote.page.$('[data-testid="event-import"]'),null);
    console.log('PASS a joined guest cannot import');
    await p.evaluate(()=>{window.qaNames=Array.from({length:10},(_,i)=>'Guest '+i);});
    await pick(p);
    await pause(600);
    assert.equal(participants(await host.party()).length,12);
    assert(await p.$eval('[data-testid="event-import"]', b=>b.disabled && b.getBoundingClientRect().height>0));
    assert.deepEqual(h.consoleErrors(),[]);
    console.log('PASS capacity');
  } finally { await h.close(); }
}
if(!process.argv.includes('--games-only')) await checkLobby();
