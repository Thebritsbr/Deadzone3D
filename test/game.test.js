import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { io } from 'socket.io-client';
import { createApp } from '../server.js';
import { createDatabase } from '../src/database.js';
import { Match } from '../shared/match.js';
import { WORLDS } from '../shared/maps.js';
import { STEP, bodyAt, move, direction, coverDistance, sanitizeInput } from '../shared/physics.js';
import { NEUTRAL_INPUT, weaponCosmetic } from '../shared/weapons.js';

const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function when(socket,name,filter=()=>true,ms=6800){
  return new Promise((resolve,reject)=>{
    const handle=(...values)=>{
      if(!filter(...values))return;
      clearTimeout(timer);socket.off(name,handle);resolve(values[0]);
    };
    const timer=setTimeout(()=>{socket.off(name,handle);reject(new Error('Evento não recebido: '+name));},ms);
    socket.on(name,handle);
  });
}
async function appWithClients(t,options={}){
  const app=await createApp({db:{filename:':memory:',url:''},reconnectTime:options.reconnectTime || 4000,
    royaleWait:130,matchOptions:{timers:{countdown:180,intermission:110},...options.matchOptions}});
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+app.server.address().port;
  const sockets=[];
  t.after(async()=>{for(const socket of sockets)socket.disconnect();await app.close();});
  async function post(path,data={},cookie){
    return fetch(url+'/api/'+path,{method:'POST',headers:{'content-type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(data)});
  }
  async function attach(cookie){
    const client=io(url,{autoConnect:false,transports:['websocket'],reconnection:false,extraHeaders:{cookie}});
    sockets.push(client);
    client.on('latency:probe',(_time,ack)=>ack());
    const seen=when(client,'connect');
    client.connect();await seen;
    let seq=0;
    return {client, command:async(name,data={})=>client.timeout(2500).emitWithAck(name,data),
      input:control=>client.emit('input',{...NEUTRAL_INPUT,...control,seq:++seq})};
  }
  async function user(nickname){
    const response=await post('session');
    let cookie=response.headers.get('set-cookie').split(';')[0];
    let profile=await response.json();
    if(nickname){
      const signup=await post('register',{nickname,password:'teste-local-4321'},cookie);
      assert.equal(signup.status,201);
      cookie=signup.headers.get('set-cookie').split(';')[0];
      profile=await signup.json();
    }
    return {...await attach(cookie),profile,cookie};
  }
  return {app,url,post,user,attach};
}

test('colisão, salto e agachamento usam o mesmo mapa do servidor',()=>{
  const world=WORLDS.arena;
  const p=bodyAt([0,38,Math.PI]);
  const input={...NEUTRAL_INPUT,z:1,yaw:Math.PI};
  for(let i=0;i<110;i++)move(p,input,world);
  assert.ok(p.z<40.69 && p.z>39.5,'parede limita a posição');
  const staircase=bodyAt([26.7,15,0]);
  for(let i=0;i<124;i++)move(staircase,{...NEUTRAL_INPUT,z:1},world);
  assert.ok(staircase.y>2.7,'escada chega à passarela');
  const q=bodyAt([0,32,0]);
  for(let i=0;i<21;i++)move(q,{...NEUTRAL_INPUT,jump:true},world);
  assert.ok(q.y>0.85 && q.y<1.18);
  for(let i=0;i<75;i++)move(q,NEUTRAL_INPUT,world);
  assert.equal(q.y,0);
  move(q,{...NEUTRAL_INPUT,crouch:true},world);
  assert.equal(q.crouching,true);
  assert.equal(sanitizeInput({x:3,z:NaN,pitch:150,fire:1}).x,1);
  assert.equal(sanitizeInput({fire:1}).fire,false);
  assert.ok(coverDistance(world,{x:0,y:1.58,z:32},direction(0,0),82)<32);
});

test('melhor de cinco termina em três rodadas e restaura munição e vida',()=>{
  const game=new Match('rounds','duel',[{id:'a',name:'A'},{id:'b',name:'B'}],{timers:{countdown:10,intermission:10}},0);
  let now=12;
  for(let i=1;i<=3;i++){
    game.tick(STEP,now);
    assert.equal(game.phase,'live');
    const a=game.players.get('a'),b=game.players.get('b');
    assert.equal(a.hp,100);
    assert.equal(a.kit[0].ammo,25);
    a.hp=47;a.kit[0].ammo=0;
    game.eliminate(b,a,now+1);
    game.tick(STEP,now+2);
    assert.deepEqual(game.score,[i,0]);
    if(game.phase==='intermission'){
      game.tick(STEP,game.deadline+1);
      now=game.deadline+1;
    }
  }
  assert.equal(game.phase,'ended');
  assert.equal(game.winner,0);
});

test('sala privada pelo código e eliminação real entre dois clientes',async t=>{
  const {url,user,post}=await appWithClients(t);
  const a=await user(), b=await user();
  const equipped=await post('settings',{action:'equip',value:'neon-furia'},a.cookie);
  assert.equal(equipped.status,200);
  const room=when(a.client,'lobby',v=>v.status==='room');
  assert.deepEqual(await a.command('private:create',{rounds:1,map:'arena',restriction:'sniper'}),{ok:true});
  const code=(await room).code;
  assert.match(code,/^[A-Z2-9]{5}$/);
  const joined=when(a.client,'lobby',v=>v.members?.length===2);
  assert.deepEqual(await b.command('private:join',{code}),{ok:true});
  await joined;
  await delay(280);
  const noHost=await b.command('private:start');
  assert.equal(noHost.ok,false);
  const entering=Promise.all([when(a.client,'match:enter'),when(b.client,'match:enter')]);
  assert.deepEqual(await a.command('private:start'),{ok:true});
  const [first,other]=await entering;
  assert.equal(first.state.id,other.state.id);
  assert.equal(first.state.goal,1);
  const owner=a.profile.id, opponent=b.profile.id;
  let last;
  const track=frame=>{last=frame;};
  a.client.on('match:frame',track);
  await when(a.client,'match:frame',s=>s.phase==='live');
  assert.equal(last.players.find(o=>o.id===owner).kit[0].id,'mirage');
  assert.equal(last.players.find(o=>o.id===owner).weaponSkin,'neon-furia');
  for(let n=0;n<55;n++){
    const x=last.players.find(o=>o.id===owner).x;
    if(x>=6.68)break;
    a.input({x:1});
    await delay(30);
  }
  a.input({});
  await delay(220);
  const shooter=last.players.find(o=>o.id===owner);
  const defender=last.players.find(o=>o.id===opponent);
  assert.ok(shooter.x>6.4 && shooter.x<7.8,'movimento sincronizado: '+shooter.x);
  const yaw=Math.atan2(shooter.x-defender.x,shooter.z-defender.z);
  const angle=Math.atan2(0.012,Math.hypot(defender.x-shooter.x,defender.z-shooter.z));
  const shoot=when(a.client,'match:frame',s=>s.players.find(o=>o.id===owner).stats.shots===1);
  const ending=when(b.client,'match:frame',s=>s.phase==='ended');
  const saved=when(a.client,'match:result');
  a.input({yaw,pitch:angle,aim:true,press:true});
  await shoot;
  const next=await ending;
  assert.equal(next.winner,0);
  assert.equal(next.players.find(o=>o.id===opponent).hp,0);
  assert.equal(next.players.find(o=>o.id===owner).stats.eliminations,1);
  assert.deepEqual(next.score,[1,0]);
  await saved;
  const result=await fetch(url+'/api/profile',{headers:{cookie:a.cookie}}).then(r=>r.json());
  assert.equal(result.history[0].outcome,'win');
  a.client.off('match:frame',track);
});

test('skins importadas estão disponíveis e o servidor entrega seus modelos',async t=>{
  const {url,user,post}=await appWithClients(t);
  const player=await user();
  async function glb(name){
    const response=await fetch(url+'/models/assets/'+name+'.glb');
    assert.equal(response.status,200);
    const bytes=Buffer.from(await response.arrayBuffer());
    assert.equal(bytes.toString('ascii',0,4),'glTF');
    assert.equal(bytes.readUInt32LE(4),2);
    return JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  }
  for(const [id,weapon] of Object.entries({'ambar-real':'viper','ferrugem-tatica':'ferror','neon-furia':'ronin'})){
    assert.ok(player.profile.inventory.includes(id));
    assert.equal(weaponCosmetic(weapon,id).id,id);
    assert.equal(weaponCosmetic('mirage',id).id,'graphite');
    const response=await post('settings',{action:'equip',value:id},player.cookie);
    assert.equal(response.status,200);
    assert.equal((await response.json()).weaponSkin,id);
    const model=await glb(id);
    assert.equal(model.images.length,3);
    assert.ok(model.meshes.length);
  }
  const operator=await glb('operator');
  assert.deepEqual(operator.animations.map(clip=>clip.name),['crouch','prone']);
  assert.ok(operator.skins.length);
});

test('pareamento público, reconexão e recompensa persistente na ranqueada',async t=>{
  const {user,attach,url,post}=await appWithClients(t);
  const a=await user('Operador_A'), b=await user('Operador_B');
  const entering=Promise.all([when(a.client,'match:enter'),when(b.client,'match:enter')]);
  assert.deepEqual(await a.command('queue:join',{mode:'ranked'}),{ok:true});
  assert.deepEqual(await b.command('queue:join',{mode:'ranked'}),{ok:true});
  const [first]=await entering;
  const rejoined=when(b.client,'match:frame',s=>s.phase==='live');
  a.client.disconnect();
  await rejoined;
  const again=await attach(a.cookie);
  const resumed=await when(again.client,'match:frame');
  assert.equal(resumed.id,first.state.id);
  const rewards=when(again.client,'match:result');
  await delay(320);
  assert.deepEqual(await b.command('leave'),{ok:true});
  const won=await rewards;
  assert.ok(won.xp>0 && won.points>0 && won.coins>0 && won.outcome==='win');
  const table=await fetch(url+'/api/ranking').then(r=>r.json());
  assert.equal(table.players[0].name,'Operador_A');
  const aInvite=await post('friends',{action:'add',nickname:'Operador_B'},a.cookie).then(r=>r.json());
  assert.equal(aInvite[0].status,'sent');
  const friend=await post('friends',{action:'add',nickname:'Operador_A'},b.cookie).then(r=>r.json());
  assert.equal(friend[0].status,'friend');
  const profile=await fetch(url+'/api/profile',{headers:{cookie:a.cookie}}).then(r=>r.json());
  assert.equal(profile.history[0].outcome,'win');
  await post('logout',{},a.cookie);
  const failedLogin=await post('login',{nickname:'Operador_A',password:'senhaerrada'});
  assert.equal(failedLogin.status,401);
  const login=await post('login',{nickname:'Operador_A',password:'teste-local-4321'}).then(r=>r.json());
  assert.equal(login.id,a.profile.id);
  assert.equal(login.xp,won.xp);
});

test('troca de arma e recarga atualizam o estoque de munição',()=>{
  const match=new Match('arms','practice',[{id:'a',name:'A',primary:'ronin'}],{timers:{countdown:0}},1000);
  const p=match.players.get('a');
  let now=1240,seq=1;
  match.accept('a',{...NEUTRAL_INPUT,seq:seq++,fire:true},now);
  match.tick(STEP,now);
  assert.equal(p.kit[0].ammo,24);
  match.accept('a',{...NEUTRAL_INPUT,seq:seq++,reload:true},now+22);
  match.tick(STEP,now+22);
  assert.ok(p.reloadUntil>now);
  now+=1800;
  match.tick(STEP,now);
  assert.equal(p.kit[0].ammo,25);assert.equal(p.kit[0].reserve,74);
  match.accept('a',{...NEUTRAL_INPUT,seq:seq++,slot:1},now+16);
  match.tick(STEP,now+16);
  assert.equal(p.kit[p.slot].id,'viper');
});

test('Battle Royale coleta arma, aplica zona e escolhe o sobrevivente',()=>{
  const match=new Match('br','royale',[{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'}],{timers:{countdown:0}},0);
  match.tick(STEP,1000);
  const a=match.players.get('a');
  const loot=match.loot.find(o=>o.kind==='pulse');
  a.x=loot.x;a.z=loot.z;
  match.accept('a',{...NEUTRAL_INPUT,use:true,seq:1},1020);
  match.tick(STEP,1020);
  assert.equal(a.kit[0].id,'pulse');assert.equal(loot.taken,true);
  a.x=7;a.z=-4;
  match.players.get('b').x=-60;match.players.get('c').x=60;
  for(let n=178000;n<190000 && match.phase!=='ended';n+=1100) match.tick(STEP,n);
  assert.equal(match.phase,'ended');
  assert.equal(match.winner,a.team);
});

test('SQLite conserva progresso e evita pagar a mesma partida duas vezes',async t=>{
  const temp=await mkdtemp(join(tmpdir(),'duelo-store-'));
  t.after(()=>rm(temp,{recursive:true,force:true}));
  const filename=join(temp,'game.sqlite');
  let db=await createDatabase({filename,url:''});
  const first=await db.guest(), second=await db.guest();
  const match=new Match('record','duel',[
    {id:first.id,name:first.nickname},{id:second.id,name:second.nickname},
  ]);
  match.score=[3,0];match.finish(0,Date.now());
  await db.record(match);
  await db.record(match);
  const before=await db.profile(first.id,true);
  assert.equal(before.games,1);assert.equal(before.xp,100);assert.equal(before.coins,35);
  await db.claim(first.id,'first-win');
  await assert.rejects(db.claim(first.id,'first-win'),/já resgatada/);
  await db.close();
  db=await createDatabase({filename,url:''});
  const after=await db.profile(first.id,true);
  assert.equal(after.coins,105);assert.equal(after.history.length,1);
  await db.close();
});
