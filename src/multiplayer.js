import { randomInt, randomUUID } from 'node:crypto';
import { Server } from 'socket.io';
import { Match } from '../shared/match.js';
import { MAP_ORDER, MODES } from '../shared/maps.js';
import { sanitizeInput, STEP, clamp } from '../shared/physics.js';
import { sessionFrom } from './auth.js';

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const queueModes=['duel','ranked','sniper','duo','royale'];
const codeFor=()=>Array.from({length:5},()=>alphabet[randomInt(alphabet.length)]).join('');

export function allowOrigin(req,origin) {
  if (!origin) return true;
  try {
    const url=new URL(origin);
    if (!['https:','http:'].includes(url.protocol)) return false;
    return process.env.PUBLIC_ORIGIN ? url.origin===process.env.PUBLIC_ORIGIN.replace(/\/$/,'') : url.host===req.headers.host;
  } catch {return false;}
}

export function attachMultiplayer(http,db,options={}) {
  const io=new Server(http,{maxHttpBufferSize:8192,perMessageDeflate:false,
    allowRequest:(req,cb)=>cb(null,allowOrigin(req,req.headers.origin)),
  });
  const connected=new Map();
  const members=new Map();
  const matches=new Map();
  const waiting=new Map();
  const queued=new Map(queueModes.map(id=>[id,[]]));
  const matchOptions=options.matchOptions || {};
  const reconnectTime=options.reconnectTime ?? 24000;
  const royaleWait=options.royaleWait ?? 14000;

  function playerIds(match){return [...match.players.keys()];}
  function emitTo(id,event,...args){connected.get(id)?.emit(event,...args);}
  function lobbyFor(id,data){emitTo(id,'lobby',data);}
  function broadcastPopulation(){io.emit('population',connected.size);}
  function removeQueue(id){
    for(const list of queued.values()){
      const index=list.findIndex(p=>p.id===id);
      if(index>=0) list.splice(index,1);
    }
  }
  function roomStatus(room){
    return {status:'room',code:room.code,owner:room.owner,options:room.options,
      members:[...room.members.values()].map(entry=>({id:entry.id,name:entry.name,connected:connected.has(entry.id)}))};
  }
  function tellRoom(room){
    for(const id of room.members.keys()) lobbyFor(id,roomStatus(room));
  }
  function leaveRoom(id){
    const presence=members.get(id);
    if(!presence?.code || presence.match) return;
    members.delete(id);
    const room=waiting.get(presence.code);
    if(!room) return;
    room.members.delete(id);
    if(!room.members.size) waiting.delete(room.code);
    else{
      if(id===room.owner) room.owner=room.members.keys().next().value;
      tellRoom(room);
    }
  }
  function currentMatch(id){
    const state=members.get(id);
    return state?.match ? matches.get(state.match) : null;
  }
  function leave(id,returnToLobby=true){
    const state=members.get(id);
    if(state?.match){
      const match=matches.get(state.match);
      if (match && match.phase!=='ended') {
        match.forfeit(id,Date.now());
        match.players.get(id).left=true;
      }
      members.delete(id);
    } else if(state?.code) leaveRoom(id);
    else members.delete(id);
    removeQueue(id);
    if(returnToLobby) lobbyFor(id,{status:'idle'});
  }
  function sendStart(match,id){
    emitTo(id,'match:enter',{player:id,state:match.snapshot(Date.now())});
    if(match.summary) emitTo(id,'match:result',match.summary[id] ?? null);
  }
  function begin(mode,list,settings={}){
    const now=Date.now();
    const m=new Match(randomUUID(),mode,list,{...settings,...matchOptions},now);
    matches.set(m.id,m);
    if(settings.code) waiting.delete(settings.code);
    for(const id of playerIds(m)){
      members.set(id,{match:m.id});
      sendStart(m,id);
    }
    return m;
  }
  function waitForMatch(now){
    for(const [mode,list] of queued){
      const spec=MODES[mode];
      if(list.length<spec.min) continue;
      if(mode==='royale' && list.length<spec.max && now-list[0].since<royaleWait) continue;
      if(mode==='ranked'){
        for(let i=0;i<list.length-1;i++){
          const a=list[i];
          const tolerance=150+Math.max(0,now-a.since-8000)/25;
          let closest=-1, distance=Infinity;
          for(let j=i+1;j<list.length;j++){
            const diff=Math.abs(a.rating-list[j].rating);
            if(diff<distance){closest=j;distance=diff;}
          }
          if(closest<0 || distance>tolerance) continue;
          const [b]=list.splice(closest,1);
          list.splice(i,1);
          begin(mode,[a,b]);
          break;
        }
      } else {
        begin(mode,list.splice(0,spec.max));
      }
    }
  }
  async function finish(match){
    if(match.saving) return;
    match.saving=true;
    try{
      match.summary=await db.record(match);
    } catch(error){
      match.saveAttempts=(match.saveAttempts||0)+1;
      console.error('Falha ao registrar partida',match.id,error.message);
      if(match.saveAttempts<3){
        match.saveRetryAt=Date.now()+match.saveAttempts*900;
        match.saving=false;
        return;
      }
      match.summary=Object.fromEntries(playerIds(match).map(id=>[id,{error:'O servidor não conseguiu salvar esta partida.'}]));
    }
    for(const id of playerIds(match)){
      if(currentMatch(id)===match) emitTo(id,'match:result',match.summary[id]);
    }
  }

  let lastTick=Date.now();
  let simulationTime=lastTick;
  let lastSnapshot=0,lastQueue=0,lastMaintenance=0;
  const ticker=setInterval(()=>{
    const now=Date.now();
    const elapsed=now-lastTick;
    lastTick=now;
    if(elapsed>180) simulationTime=now-100;
    if(now-lastQueue>=225){
      waitForMatch(now);
      lastQueue=now;
    }
    if(now-lastMaintenance>=250){
      for(const [id,state] of members){
        if(state.disconnected && now-state.disconnected>=reconnectTime) leave(id,false);
      }
      lastMaintenance=now;
    }
    const shouldSend=now-lastSnapshot>=46;
    const tickTimes=[];
    while(simulationTime+1000*STEP<=now){
      simulationTime+=1000*STEP;
      tickTimes.push(simulationTime);
    }
    for(const match of matches.values()){
      if(match.phase==='ended'){
        if(!match.summary && now>=(match.saveRetryAt || 0)) void finish(match);
        if(now-match.ended>60000 && match.summary){
          matches.delete(match.id);
          for(const id of playerIds(match)) if(currentMatch(id)===match) leave(id);
        }
      }
      for(const time of tickTimes) match.tick(STEP,time);
      const events=match.takeEvents();
      if(shouldSend || events.length){
        const frame=match.snapshot(now);
        const recipients=playerIds(match).filter(id=>currentMatch(id)===match);
        for(const id of recipients){
          const socket=connected.get(id);
          if(events.length) socket?.emit('match:frame',frame,events);
          else socket?.volatile.emit('match:frame',frame,[]);
        }
      }
    }
    if(shouldSend) lastSnapshot=now;
  },1000*STEP);
  ticker.unref();

  io.use(async(socket,next)=>{
    try{
      const hash=sessionFrom(socket.request);
      const user=hash && await db.bySession(hash,Date.now());
      if(!user) return next(new Error('Sessão expirada. Recarregue o lobby.'));
      socket.data.user=user.id;
      socket.data.hash=hash;
      next();
    } catch {next(new Error('Servidor indisponível.'));}
  });

  io.on('connection',socket=>{
    const id=socket.data.user;
    const previous=connected.get(id);
    connected.set(id,socket);
    if(previous){
      previous.emit('session:replaced');
      previous.disconnect(true);
    }
    broadcastPopulation();
    const state=members.get(id);
    if(state){
      delete state.disconnected;
      if(state.match && currentMatch(id)){
        const match=currentMatch(id);
        const player=match.players.get(id);
        const input=sanitizeInput({yaw:player.yaw,pitch:player.pitch});
        player.input=input;
        player.ack=0;
        sendStart(match,id);
      } else if(state.code && waiting.has(state.code)) tellRoom(waiting.get(state.code));
    }
    let packetTokens=70;
    let packetTime=Date.now();
    let actionTime=0;
    let pingTime=0;
    let actionPending=false;
    const respond=(ack,data)=>{if(typeof ack==='function') ack(data);};
    const action=(event,fn)=>socket.on(event,async(data,ack)=>{
      if(connected.get(id)!==socket) return;
      const now=Date.now();
      if(now-actionTime<250 || actionPending){respond(ack,{ok:false,error:'Aguarde um instante.'});return;}
      actionTime=now;
      actionPending=true;
      try{
        await fn(data && typeof data==='object'?data:{});
        respond(ack,{ok:true});
      } catch(error){respond(ack,{ok:false,error:error.message});}
      finally {actionPending=false;}
    });
    async function freeProfile(){
      if(members.has(id)){
        if(currentMatch(id)?.phase==='ended') leave(id);
        else throw new Error('Saia da fila ou partida atual primeiro.');
      }
      const profile=await db.profile(id);
      if(!profile || connected.get(id)!==socket) throw new Error('Sessão indisponível.');
      return profile;
    }

    action('queue:join',async data=>{
      const list=queued.get(data.mode);
      if(!list) throw new Error('Modo inválido.');
      const profile=await freeProfile();
      if(data.mode==='ranked' && profile.guest) throw new Error('Crie uma conta para jogar ranqueada.');
      list.push({...profile,since:Date.now()});
      members.set(id,{queue:data.mode});
      lobbyFor(id,{status:'queue',mode:data.mode});
    });
    action('private:create',async data=>{
      const profile=await freeProfile();
      let code;
      do code=codeFor(); while(waiting.has(code));
      const room={code,owner:id,members:new Map([[id,profile]]),options:{
        map:MAP_ORDER.includes(data.map)?data.map:'arena',
        rounds:[1,3,5,7].includes(data.rounds)?data.rounds:5,
        restriction:['sniper','pistol'].includes(data.restriction)?data.restriction:'all',
      }};
      waiting.set(code,room);
      members.set(id,{code});
      tellRoom(room);
    });
    action('private:join',async data=>{
      const profile=await freeProfile();
      if(typeof data.code!=='string' || data.code.length>10) throw new Error('Código inválido.');
      const room=waiting.get(data.code.trim().toUpperCase());
      if(!room) throw new Error('Sala indisponível. Confira o código.');
      if(room.members.size>=2) throw new Error('Sala cheia.');
      room.members.set(id,profile);
      members.set(id,{code:room.code});
      tellRoom(room);
    });
    action('private:start',async()=>{
      const room=waiting.get(members.get(id)?.code);
      if(!room || room.owner!==id) throw new Error('Apenas o anfitrião inicia a partida.');
      if(room.members.size!==2 || [...room.members.keys()].some(id=>!connected.has(id))) throw new Error('Aguarde o segundo jogador.');
      begin('private',[...room.members.values()],{...room.options,code:room.code});
    });
    action('leave',async()=>leave(id));
    socket.on('input',packet=>{
      const now=Date.now();
      packetTokens=Math.min(70,packetTokens+(now-packetTime)*0.078);
      packetTime=now;
      if(packetTokens<1 || connected.get(id)!==socket) return;
      packetTokens-=1;
      currentMatch(id)?.accept(id,sanitizeInput(packet),now);
    });
    socket.on('team:ping',()=>{
      const now=Date.now();
      const match=currentMatch(id), p=match?.players.get(id);
      if(match?.mode!=='duo' || match.phase!=='live' || p.dead || now-pingTime<3000) return;
      pingTime=now;
      const useful={type:'teamPing',player:id,point:{x:p.x-Math.sin(p.yaw)*4,z:p.z-Math.cos(p.yaw)*4,y:p.y+0.2}};
      for(const other of match.players.values()) if(other.team===p.team) emitTo(other.id,'match:signal',useful);
    });
    socket.on('client:ping',(_data,ack)=>respond(ack,Date.now()));
    const probe=setInterval(()=>{
      const now=Date.now();
      socket.timeout(1800).emit('latency:probe',now,error=>{
        const p=currentMatch(id)?.players.get(id);
        if(p && !error) p.lag=clamp(72+(Date.now()-now)/2,72,155);
      });
    },5000);
    probe.unref();
    socket.on('disconnect',()=>{
      clearInterval(probe);
      if(connected.get(id)!==socket) return;
      connected.delete(id);
      const current=members.get(id);
      if(current?.queue) leave(id,false);
      else if(current){
        current.disconnected=Date.now();
        const room=waiting.get(current.code);
        if(room) tellRoom(room);
      }
      broadcastPopulation();
    });
  });
  return {
    io,
    dropSession(hash){
      for(const socket of connected.values()) if(socket.data.hash===hash) socket.disconnect(true);
    },
    close(){clearInterval(ticker);return new Promise(resolve=>io.close(resolve));},
  };
}
