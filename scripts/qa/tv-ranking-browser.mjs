// Run with the party-play Vite config (port 5186). Uses isolated TV scenes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import puppeteer from 'puppeteer';

const base = process.env.QA_BASE_URL || 'http://127.0.0.1:5186';
const out = (process.env.QA_PARTY_OUT || 'scripts/tmp') + '/tv-rankings';
fs.mkdirSync(out, { recursive: true });
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
function night(n, tie = 1) {
  const names = ['Lena','Noah','Mia','Finn','Leonie','Alex','Jana','Robin','Paula','Theo'];
  const avatars = ['🦊','🚀','🍒','🦄','🐯','🌴','🐼','🎯','🍉','🐝'];
  const colors = ['#fa8566','#84affe','#ff75a5','#c596ff','#f9c84b','#4bd9c5'];
  const standings = Array.from({length:n}, (_,i) => ({
    id: 'p'+i, name: names[i] || 'Spieler '+(i+1), color: colors[i%6], avatar: avatars[i%10],
    points: i < tie ? 47 : 40-i*2, rank: i < tie ? 1 : i+1, prevRank: i===0 ? 2 : i===1 ? 1 : i+1,
    streak: i ? 0 : 2, gamesWon: i ? 1 : 2,
  }));
  const playlist = ['bomb','headup','category','taboo','this-or-that'].map((gameId,i) => ({
    gameId, name:['Tickende Bombe','Stirnraten','Zeit-Kategorie','Wortverbot','This or That'][i],done:i < 2,
  }));
  return {
    active:true, playlist, standings, index:1, finishedThrough:2, lastGameName:'Stirnraten',
    history: playlist.slice(0,2).map((g,i)=>({gameId:g.gameId,gameName:g.name,winnerId:i?'p0':'p1',
      scores: Object.fromEntries(standings.map((p,j)=>[p.id, j<2 ? (j===i ? 9 : 10) : 6-j]))})),
  };
}

const browser = await puppeteer.launch({headless:true, timeout:120000, protocolTimeout:120000});
const errors=[];
try {
  const page=await browser.newPage();
  page.on('pageerror', e=>errors.push(e.message));
  await page.setRequestInterception(true);
  page.on('request', r=>r.url().startsWith(base) || r.url().startsWith('data:') ? r.continue() : r.abort());
  await page.goto(base+'/scripts/qa/games-browser.html',{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>!!window.qa,{timeout:120000});
  await page.evaluate(()=>qa.setLanguage('de'));
  const check=async (scene,n,width,height,{join=false,tie=1,live=false,reduced=false,snap=true}={})=>{
    const key=[scene,n,width,tie,reduced?'still':'motion'].join('-');
    await page.setViewport({width,height});
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:reduced?'reduce':'no-preference'}]);
    const party=night(n,tie);
    await page.evaluate((...args)=>qa.mountTVStage(...args),scene,party,join,live);
    const ranks=['round','between','game','finale'].includes(scene);
    if(ranks){
      if(live){
        await page.waitForSelector('[data-testid="tv-finale-drumroll"]');
        assert.equal(await page.$('.tv-ceremony bdi'),null,'early name disclosure');
        await page.waitForSelector('.tv-step-name');
        if(!reduced)assert(await page.evaluate(()=>document.getAnimations().some(a=>a.animationName==='tv-spark-arc')));
      }
      await page.waitForSelector('.tv-table-rows',{timeout:10000});
    }
    await pause(scene==='between'?1550:scene==='map'?2200:ranks&&!live&&scene==='finale'?120:950);
    const result=await page.evaluate(()=>{
      const all=s=>[...document.querySelectorAll(s)];
      const rect=el=>el.getBoundingClientRect();
      const bounds=all('.tv-place-body, .tv-ceremony h1, .tv-step-name, .tv-metal, .tv-result-line, .tv-ranks-footer, [data-testid="tv-lobby-qr"], .tv-seat, .tv-join, .tv-route-strip, .tv-pair form, .tv-ready-info, .tv-map-next');
      const qr=document.querySelector('[data-testid="tv-latecomer-qr"]');
      const bad=bounds.filter(el=>{
        const r=rect(el), q=qr && rect(qr);
        return r.top < -1 || r.bottom>innerHeight+1 || r.left < -1 || r.right>innerWidth+1 ||
          (q && r.right>q.left && q.right>r.left && r.bottom>q.top && q.bottom>r.top) ||
          (getComputedStyle(el).overflowY !== 'visible' && el.scrollHeight>el.clientHeight+2) ||
          (el.matches('.tv-seat') && [...el.children].some(child=>rect(child).bottom>r.bottom+1 || rect(child).top<r.top-1));
      }).map(el=>[el.className,el.textContent.slice(0,30),el.scrollHeight,el.clientHeight]);
      return {bad, rows:all('.tv-place').map(el=>[el.querySelector('bdi').textContent,+el.dataset.rank,+el.dataset.points]),
        awardFooters:all('.tv-ranks-footer').length,
        joint:all('[data-testid="joint-champion"]').length,
        moving:document.getAnimations().filter(a=>a.animationName?.startsWith('tv-')).map(a=>a.animationName),
        qr:all('[data-testid="tv-lobby-qr"]').length,errors:window.qaErrors};
    });
    if(snap||result.bad.length)await page.screenshot({path:out+'/'+key+'.jpg',quality:90});
    if(ranks)assert.deepEqual(result.rows,party.standings.map(p=>[p.name,p.rank,p.points]),key);
    if(scene==='lobby')assert.equal(result.qr,Number(join),key);
    if(tie>3)assert.equal(result.joint,tie,key);
    if(scene==='finale' && tie===n)assert.equal(result.awardFooters,0,key);
    if(reduced)assert.deepEqual(result.moving,[],key);
    if(result.bad.length||result.errors.length)errors.push([key,result.bad,result.errors]);
    console.log(result.bad.length?'CHECK':'PASS',key,JSON.stringify(result.bad));
  };

  await check('pair',0,1280,720);
  await check('lobby',8,1280,720,{join:true});
  await check('lobby',20,1280,720,{join:true});
  await check('ready',8,1280,720);
  await check('ready',8,960,540,{join:true});
  await check('ready',20,1920,1080,{join:true,reduced:true});
  await check('map',8,1280,720);
  await check('map',8,1024,768,{join:true,reduced:true});
  await check('between',8,1280,720,{join:true});
  await pause(4200);
  assert(await page.$('.tv-route-strip'),'requested standings must stay readable');
  await check('round',20,1280,720,{join:true});
  await check('game',4,1280,720,{tie:2});
  await check('game',4,1280,720,{join:true,tie:4,reduced:true});
  await check('finale',8,1280,720,{live:true});
  for(const [n,w,h,tie] of [[2,960,540,1],[3,1024,768,1],[4,1280,720,4],[10,1280,720,10],[10,1920,1080,1],[12,1920,1080,2],[20,3840,2160,1],[20,1280,720,20]]) {
    await check('finale',n,w,h,{tie,reduced:true,snap:w===1280});
  }
  await page.evaluate(()=>qa.setLanguage('ar'));
  await check('between',12,1280,720,{join:true,reduced:true});
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
