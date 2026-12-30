// Run against scripts/qa/party-play-vite.config.ts. No external devices or credentials.
import assert from 'node:assert/strict';
import {createHarness, pause} from './party-play-harness.mjs';
const base = process.env.QA_PARTY_URL || 'http://127.0.0.1:5186';
const out = (process.env.QA_PARTY_OUT || 'scripts/tmp') + '/shared-' + (process.env.QA_LABEL || 'lobby');
const h = await createHarness({base,out,lang:'de'});
const capture = async (c,label) => {
  await c.page.evaluate(()=>{for(const el of document.querySelectorAll('.native-scroll'))el.scrollTop=0;});
  await pause(760);
  await c.page.screenshot({path:out+'/'+label+'.png'});
};
try {
  const host=await h.open('Host',{route:'/party',premium:true});
  await host.wait('party-switch-joystick',{timeout:45000});
  for (const name of ['Anna','Ben']) {
    await host.page.type('input[type=text]',name);
    await host.page.keyboard.press('Enter');
    await pause(340);
  }
  await host.page.type('input[type=text]',' aNNa ');
  await host.page.keyboard.press('Enter');
  await host.page.waitForSelector('#party-name-conflict');
  await host.page.keyboard.down('Control');
  await host.page.keyboard.press('KeyA');
  await host.page.keyboard.up('Control');
  await host.page.keyboard.press('Backspace');
  const local=await host.page.evaluate(()=>JSON.parse(localStorage.getItem('eventbliss_party_session')));
  assert.equal(local.players.length,2);
  await capture(host,'local');
  const plan=['this-or-that','bomb'];
  await host.click('party-plan');
  for (const id of plan) await host.click('game-option-'+id);
  await host.click('party-plan-save');
  await host.wait('evening-start',{timeout:15000});
  await host.click('evening-joystick-mode');
  await host.wait('lobby-invite',{timeout:25000});
  assert.deepEqual((await host.party()).party.playlist,plan);
  assert.equal(await host.route(),'/party');
  assert.equal(await host.page.evaluate(()=>controllerQA.tvConnected()),false);
  const url=await host.attr('lobby-invite','data-join-url');
  const link=new URL(url);
  assert.ok(link.hash.startsWith('#guest='));
  const code=(await host.party()).party.code;
  assert.equal(link.pathname,'/party/join/'+code);
  assert.equal((await host.party()).party.tv_code,local.tvCode);
  assert.equal(await host.page.$$eval('[data-testid=lobby-invite] svg[viewBox]:not(.lucide)',a=>a.length),1);
  for (const [width,height] of [[320,680],[390,844],[800,1280],[1280,800]]) {
    await host.page.setViewport({width,height,hasTouch:true,isMobile:true});
    await capture(host,'host-'+width);
    assert.deepEqual(await host.page.evaluate(()=>[...document.querySelectorAll('.eb-stage,.eb-devices-row > *,[data-testid=lobby-invite],.eb-party')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.className)),[]);
  }
  console.log('PASS phones without TV, single URL and all host sizes');
  await host.page.setViewport({width:800,height:1280,hasTouch:true,isMobile:true});
  const guest=await h.open('Browser',{route:link.pathname+link.hash,identity:false});
  await guest.wait('browser-name');
  await guest.type('browser-name','Anna');
  await guest.click('browser-join');
  await guest.wait('phone-wait',{timeout:15000});
  await host.wait('phone-allow',{timeout:18000});
  await capture(guest,'waiting');
  const request = (await host.party()).phone_requests[0].id;
  await guest.reload({route:link.pathname+link.hash});
  await guest.wait('phone-wait',{timeout:20000});
  assert.equal((await host.party()).phone_requests[0].id,request);
  await capture(host,'confirm');
  await host.click('phone-allow');
  await guest.wait('browser-ready',{timeout:20000});
  await guest.until(async c=>(await c.snapshot()).connection==='connected','browser not connected',22000);
  await guest.click('browser-ready');
  const members=async()=> (await host.party()).members.filter(m=>!m.is_host);
  assert.deepEqual((await members()).map(m=>m.name).sort(),['Anna','Ben']);
  const id=(await guest.snapshot()).myPlayerId;
  assert.equal((await members()).find(m=>m.name==='Anna').player_id,id);
  await guest.reload({route:'/party/controllers'});
  await guest.wait('browser-ready',{timeout:25000});
  assert.equal((await members()).length,2);
  console.log('PASS approved existing seat, reload kept two players');
  const tv=await h.tv(local.tvCode);
  await tv.wait('tv-lobby-qr',{timeout:30000});
  assert.equal(await tv.attr('tv-lobby-qr','data-join-url'),url);
  await host.wait('lobby-tv-status',{timeout:20000});
  await capture(tv,'tv');
  assert.equal(await tv.attr('tv-lobby','data-player-count'),'2');
  for (const [width,height] of [[1920,1080],[1280,720]]) {
    await tv.page.setViewport({width,height});
    await pause(500);
    assert.deepEqual(await tv.page.evaluate(()=>[...document.querySelectorAll('[data-testid^="tv-lobby-player-"] > div')].filter(e=>
      e.scrollWidth > e.clientWidth+2 || e.scrollHeight > e.clientHeight+2).map(e=>e.innerText)),[]);
    assert.equal(await tv.attr('tv-lobby-qr','data-join-url'),url);
  }
  await capture(host,'paired');
  await host.click('lobby-invite');
  await host.wait('lobby-qr-sheet');
  assert.equal(await host.attr('lobby-invite','data-join-url'),url);
  await host.page.keyboard.press('Escape');
  await tv.context.close();
  await host.until(c=>c.page.evaluate(()=>!controllerQA.tvConnected()),'TV presence stuck',45000);
  await host.until(async c=>!(await c.attr('lobby-invite','data-compact')),'invitation did not return',9000);
  assert.equal(await host.attr('lobby-invite','data-join-url'),url);
  const again=await h.tv(local.tvCode,{name:'Reconnected'});
  await again.page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'no-preference'}]);
  await again.wait('tv-lobby-qr',{timeout:25000});
  assert.equal(await again.attr('tv-lobby-qr','data-join-url'),url);
  await capture(again,'reconnected');
  assert.deepEqual((await host.party()).party.playlist,plan);
  assert.equal((await members()).length,2);
  assert.deepEqual(h.consoleErrors(),[]);
  console.log('PASS attach, drop and reconnect TV with same QR, session and seats');
} catch (e) {
  console.error(e.message,e.stack?.split('\n').slice(-2));
  await h.shotAll('failure').catch(()=>{});
  process.exitCode=1;
} finally { await h.close(); }
