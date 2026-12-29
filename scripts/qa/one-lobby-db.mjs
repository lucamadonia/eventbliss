import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createDB } from './controller-db.mjs';

const db = await createDB();
const hex = () => randomBytes(32).toString('hex');
const player = () => 'player-' + hex();
const host = randomUUID(), stranger = randomUUID();
try {
  await db.seedUser(host);
  await db.seedUser(stranger);
  const local = {
    player_id: player(), name: 'Host', tv_code: 'WAVE23', local_started_at: Date.now() - 15000,
    players: ['Anna','Ben','Clara','Max'].map((name,i) => ({ id:'p'+i, name })),
    archived_players: [], playlist:['bomb','this-or-that'],
    history: [{ game_id:'bomb', scores:{p0:3,p1:1,p2:2,p3:0}, scored:true, played_at: Date.now() }],
  };
  const party = await db.upgrade(host,local);
  const {code,web_invite:invite} = party.party;
  assert.ok(invite);
  assert.equal((await db.upgrade(host,local)).party.web_invite,invite);
  assert.equal(party.party.tv_code,local.tv_code);
  const anna={player_id:player(),name:' anNA ',secret:hex(),invite};
  const join = payload => db.web('join',code,payload);
  const response = (id, allow, user=host) => db.request(user,'phone_response',code,{request_id:id,allow});
  const read = () => db.request(host,'read',code);
  await assert.rejects(db.request(host,'add_guest',code,{name:' aNNa ',avatar:'🎉',color:'#df8eff'}),/name_taken/);
  const benId = party.members.find(m=>m.name==='Ben').player_id;
  await assert.rejects(db.request(host,'profile',code,{player_id:benId,name:'Anna'}),/name_taken/);
  assert.equal((await read()).members.find(m=>m.player_id===benId).name,'Ben');
  await assert.rejects(join({...anna, invite:randomUUID()}),/unavailable/);
  const {phone_request:id} = await join(anna);
  assert.ok(id);
  assert.deepEqual(Object.keys(await join(anna)),['phone_request']);
  assert.equal((await join(anna)).phone_request,id);
  const pending=await read();
  assert.equal(pending.members.length,5);
  assert.equal(pending.phone_requests[0].id,id);
  await assert.rejects(response(id,true,stranger),/not_allowed/);
  await assert.rejects(join({...anna,player_id:player()}),/name_taken/);
  await assert.rejects(join({...anna,secret:hex()}),/not_allowed/);
  const after = await response(id,true);
  assert.deepEqual(after.phone_requests,[]);
  assert.equal(after.members.length,5);
  assert.equal(after.results[0].scores[anna.player_id],3);
  assert.equal(after.members.find(m=>m.name==='Anna').avatar,party.members.find(m=>m.name==='Anna').avatar);
  assert.equal(after.members.find(m=>m.name==='Anna').controlled_by,null);
  const guest=await join({...anna,request_id:id});
  assert.equal(guest.members.filter(m=>m.name==='Anna').length,1);
  assert.ok(!guest.phone_requests && !guest.party.web_invite);
  assert.deepEqual((await db.web('read',code,anna)).results,guest.results);
  await assert.rejects(join({...anna,player_id:player()}),/name_taken/);
  const ben={...anna,player_id:player(),name:'Ben',secret:hex()};
  const request = (await join(ben)).phone_request;
  await response(request,false);
  await assert.rejects(join({...ben,request_id:request}),/request_closed/);
  assert.equal((await read()).members.length,5);
  const clara={...ben,player_id:player(),name:'Clara',secret:hex()};
  const expiry=(await join(clara)).phone_request;
  await db.db.query("update public.party_phone_requests set expires_at=now() where id=$1",[expiry]);
  await response(expiry,true);
  await assert.rejects(join({...clara,request_id:expiry}),/request_closed/);
  const stale=(await join(ben)).phone_request;
  await db.db.query("update public.controller_party_members set name='Lea' where party_id=$1 and name='Ben'",[party.party.id]);
  assert.deepEqual((await read()).phone_requests,[]);
  await response(stale,true);
  await assert.rejects(join({...ben,request_id:stale}),/request_closed/);
  const extra={...ben,player_id:player(),name:'Mia',secret:hex()};
  assert.equal((await join(extra)).members.length,6);
  assert.equal((await join(extra)).members.length,6);
  assert.equal((await read()).party.web_invite,invite);
  console.log('PASS stable party, TV, QR, host consent, same name, competition, guest isolation, denial, expiry, points and reconnect');
} catch (error) {
  console.error(error.message, error.where ?? '', error.stack?.split('\n').slice(-2));
  process.exitCode = 1;
} finally { await db.db.close(); }
