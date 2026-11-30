import { WORLDS, MODES } from './maps.js';
import { WEAPONS, loadoutFor, NEUTRAL_INPUT } from './weapons.js';
import { bodyAt, bodyHeight, eyeHeight, coverDistance, direction, move, rayTarget, clamp } from './physics.js';

const random = Math.random;
const kitOf = (ids) => ids.map(id => ({id,ammo:WEAPONS[id].mag,reserve:WEAPONS[id].reserve}));
const stats = () => ({shots:0,hits:0,eliminations:0,deaths:0,damage:0});
const emptyControls = p => ({...NEUTRAL_INPUT,yaw:p.yaw,pitch:p.pitch,seq:p.input?.seq || 0});
const waitTimes = {countdown:3000,intermission:2450};

export class Match {
  constructor(id, mode, members, options = {}, now = Date.now()) {
    const rules = MODES[mode];
    this.id = id;
    this.mode = mode;
    this.world = WORLDS[options.map] || WORLDS[rules.map];
    this.restriction = rules.restriction || options.restriction;
    this.goal = Math.ceil((options.rounds || rules.rounds || 1)/2);
    this.limit = options.limit ?? rules.limit;
    this.timers = {...waitTimes,...options.timers};
    this.practice = options.practice || 'static';
    this.phase = 'countdown';
    this.round = 1;
    this.deadline = now + this.timers.countdown;
    this.started = now;
    this.players = new Map();
    this.score = [0,0];
    this.draws = 0;
    this.winner = null;
    this.roundWinner = null;
    this.events = [];
    this.frames = [];
    this.nextHistory = 0;
    this.zone = null;
    this.loot = [];
    members.forEach((member,i) => this.addPlayer(member, i));
    if (mode === 'practice') this.addPracticeTargets(now);
    this.spawn(now);
  }

  addPlayer(member,i) {
    const team = this.mode === 'royale' || this.mode === 'practice' ? i : i % 2;
    const p = {
      ...bodyAt(this.world.spawns[0]),
      id:member.id, name:member.name, primary:member.primary, skin:member.skin, weaponSkin:member.weaponSkin,
      emote:member.emote, rating:member.rating ?? 800, team, index:i, hp:100, armor:50, dead:false,
      slot:0, kit:[], aim:false, readyAt:0, reloadUntil:0, input:NEUTRAL_INPUT, received:0, ack:0,
      lastShot:0, lag:85, life:0, stats:stats(), bot:member.bot, target:member.target, respawnAt:0,
    };
    this.players.set(p.id,p);
    return p;
  }

  addPracticeTargets(now) {
    if (['static','moving'].includes(this.practice)) {
      this.world.targets.forEach(([x,z],i) => {
        const p = this.addPlayer({id:'target'+i,name:'Alvo '+(i+1),target:true},i+1);
        Object.assign(p,bodyAt([x,z,0]),{anchor:{x,z},hp:30,nextAction:now});
      });
      return;
    }
    for(let i=0;i<2;i++){
      const p = this.addPlayer({id:'bot'+i,name:'Bot '+(i+1),primary:i?'pulse':'ronin',bot:true},i+1);
      p.nextAction = now;
    }
  }

  spawn(now) {
    this.frames.length = 0;
    const [width,depth] = this.world.size;
    if (this.mode === 'royale') {
      this.zone = {x:0,z:0,r:Math.min(width,depth)*0.59};
      const lootWeapons = ['pulse','mirage','ronin','ferror'];
      this.loot = this.world.supplies.map(([x,z],i) => ({
        id:i,x,z,kind:i%5===4?'armor':i%3===2?'ammo':lootWeapons[i%4],taken:false,
      }));
    }
    for (const p of this.players.values()) {
      if (p.target || p.left) continue;
      let spawn = this.world.spawns[(p.index + (this.round-1)%2 * (p.index%2===0?1:-1)) % this.world.spawns.length];
      if (this.mode === 'royale') {
        const angle = ((p.index+0.5)/this.players.size)*Math.PI*2;
        const x = Math.sin(angle)*width*0.333;
        const z = Math.cos(angle)*depth*0.333;
        const floor = this.world.solids.filter(b => x > b.minX-0.35 && x < b.maxX+0.35 && z > b.minZ-0.35 && z < b.maxZ+0.35)
          .reduce((top,b)=>Math.max(b.top,top),0);
        spawn = [x,z,Math.atan2(x,z),floor];
      }
      if (p.bot) spawn = p.index === 1 ? [-10,-19,Math.PI] : [13,-20,Math.PI];
      this.resetPlayer(p,spawn,now);
    }
  }

  resetPlayer(p,spawn,now) {
    Object.assign(p,bodyAt(spawn,spawn[3] || 0));
    const weapons = this.mode==='royale'? ['viper','viper'] : loadoutFor(p.primary,this.restriction);
    p.kit = kitOf(weapons);
    p.hp = 100;
    p.armor = this.mode==='royale' ? 0 : 50;
    p.dead = false;
    p.aim = false;
    p.life++;
    p.slot = 0;
    p.readyAt = now + 170;
    p.reloadUntil = 0;
    p.input = emptyControls(p);
  }

  accept(id,input,now) {
    const p = this.players.get(id);
    if (!p || p.dead || input.seq <= p.input.seq) return;
    const carry = now-p.received < 160;
    p.input = {...input,press:input.press || (carry && p.input.press),reload:input.reload || (carry && p.input.reload),
      use:input.use || (carry && p.input.use),slot:input.slot ?? (carry?p.input.slot:null)};
    p.received = now;
  }

  tick(dt,now) {
    if (this.phase==='ended') return;
    if (this.phase==='intermission' && now>=this.deadline) {
      this.round++;
      this.spawn(now);
      this.phase = 'countdown';
      this.deadline = now+this.timers.countdown;
      this.events.push({type:'reset'});
    }
    if (this.phase==='countdown') {
      if (now < this.deadline) return;
      this.phase = 'live';
      this.liveAt = this.deadline;
      this.deadline = now + this.limit * 1000;
      this.events.push({type:'start'});
    }
    if (this.phase!=='live') return;
    for (const p of this.players.values()) {
      if (p.target) {
        this.updateTarget(p,now);
        continue;
      }
      if (p.dead) {
        if (p.bot && now>=p.respawnAt) {
          const spawn = this.world.spawns[1];
          this.resetPlayer(p,spawn,now);
        }
        continue;
      }
      if (p.bot) this.botInput(p,now);
      const input = now-p.received > 260 ? emptyControls(p) : p.input;
      move(p,input,this.world,dt);
      p.aim = input.aim;
      p.ack = input.seq;
    }
    if (now >= this.nextHistory) {
      const players = new Map([...this.players.values()].map(p=>[p.id,{
        x:p.x,y:p.y,z:p.z,crouching:p.crouching,target:p.target,life:p.life,
      }]));
      this.frames.push({now,players});
      while(this.frames.length>1 && now-this.frames[0].now>240) this.frames.shift();
      this.nextHistory = now+22;
    }
    for (const p of this.players.values()) {
      if (p.dead || p.target) continue;
      const input = now-p.received > 260 ? emptyControls(p) : p.input;
      this.useWeapon(p,input,now);
      p.input = {...input,press:false,reload:false,use:false,slot:null};
    }
    if (this.mode==='royale') this.updateZone(now);
    else if (this.mode==='practice') {
      if ([...this.players.values()][0].dead || now >= this.deadline) this.finish(0,now);
    } else this.checkRound(now);
  }

  updateTarget(p,now) {
    if (p.dead && now>=p.respawnAt) {
      p.dead = false;
      p.life++;
      p.hp = 30;
    }
    if (this.practice==='moving') {
      const anchor = p.anchor;
      p.x = anchor.x + Math.sin(now/790+p.index*1.7)*2;
    }
  }

  botInput(p,now) {
    const target = [...this.players.values()][0];
    const dx=target.x-p.x, dz=target.z-p.z, dy=target.y+eyeHeight(target)-p.y-eyeHeight(p);
    const yaw = Math.atan2(-dx,-dz);
    const distance = Math.hypot(dx,dz);
    const dir = direction(yaw,Math.atan2(dy,distance));
    const sees = coverDistance(this.world,{x:p.x,y:p.y+eyeHeight(p),z:p.z},dir,distance+1)>distance-0.35;
    const level = this.practice==='veteran' ? 3 : this.practice==='standard' ? 2 : 1;
    if (now>=p.nextAction) {
      p.strafe = (random()-0.5)*1.7;
      p.error = (random()-0.5)*(0.085/level);
      p.nextAction = now+380+random()*750;
      if (sees && !p.seenAt) p.seenAt=now;
      if (!sees) p.seenAt=0;
    }
    p.input = {...NEUTRAL_INPUT,yaw:yaw+(p.error || 0),pitch:Math.atan2(dy,distance)+(p.error || 0),
      x:(!sees || distance<20)?(p.strafe || 0):0, z:distance>12?1:0,
      fire:!target.dead && sees && p.seenAt && now-p.seenAt>1100/level && distance<34 && Math.sin(now/320+p.index)>0.26,
      aim:sees, reload:p.kit[p.slot].ammo===0};
    p.received = now;
  }

  useWeapon(p,input,now) {
    if (input.slot !== null && input.slot!==p.slot) {
      p.slot = input.slot;
      p.reloadUntil = 0;
      p.readyAt = Math.max(p.readyAt,now+225);
      this.events.push({type:'swap',player:p.id});
    }
    const gun = p.kit[p.slot];
    const w = WEAPONS[gun.id];
    if (p.reloadUntil && now>=p.reloadUntil) {
      const quantity = Math.min(w.mag-gun.ammo,gun.reserve);
      gun.ammo += quantity;
      gun.reserve -= quantity;
      p.reloadUntil = 0;
    }
    if ((input.reload || (!gun.ammo && (input.fire || input.press))) && !p.reloadUntil && gun.ammo<w.mag && gun.reserve) {
      p.reloadUntil = now+w.reload;
      this.events.push({type:'reload',player:p.id,weapon:w.id});
    }
    if (input.use && this.mode==='royale') this.pickup(p);
    if (p.reloadUntil || now < p.readyAt || !gun.ammo || !(input.press || w.auto && input.fire)) return;
    if (p.sprinting) return;
    p.readyAt = now+60000/w.rpm;
    p.lastShot = now;
    gun.ammo--;
    p.stats.shots++;
    this.shoot(p,w,now);
  }

  shoot(p,w,now) {
    const origin = {x:p.x,y:p.y+eyeHeight(p),z:p.z};
    const spread = w.spread * (p.aim?0.33:1) * (p.walking?1.37:1) * (p.grounded?1:2.2);
    const rewind = now-clamp(p.lag,0,155);
    const frame = this.frames.findLast(entry=>entry.now<=rewind) || this.frames[0];
    const shots = [];
    const kills = [];
    let landed = false;
    let head = false;
    const pellets = w.pellets || 1;
    for (let i=0;i<pellets;i++) {
      const noise = this.mode==='practice' && !p.walking && p.aim ? 0 : spread;
      const dir = direction(p.yaw+(random()-0.5)*noise,p.pitch+(random()-0.5)*noise);
      let distance = coverDistance(this.world,origin,dir,w.range);
      let victim = null;
      let critical = false;
      for(const other of this.players.values()) {
        if (other.dead || other.id===p.id || (other.team===p.team && this.mode!=='royale')) continue;
        const historical = frame?.players.get(other.id);
        const position = historical?.life === other.life ? historical : other;
        const hit = rayTarget(origin,dir,position,distance);
        if (hit.distance < distance) {
          distance = hit.distance;
          victim = other;
          critical = hit.head;
        }
      }
      const to = {x:origin.x+dir.x*distance,y:origin.y+dir.y*distance,z:origin.z+dir.z*distance};
      shots.push(to);
      if (!victim) continue;
      landed = true;
      head ||= critical;
      const falloff = 1 - clamp((distance/w.range-0.46)*0.55,0,0.36);
      const raw = Math.round(w.damage*(critical?w.head:1)*falloff);
      const absorbed = Math.min(victim.armor,Math.ceil(raw*(critical?0.24:0.5)));
      victim.armor -= absorbed;
      const net = Math.min(victim.hp,raw-absorbed);
      victim.hp -= net;
      p.stats.damage += net+absorbed;
      if (!victim.target) this.events.push({type:'damage',player:victim.id,from:p.id,origin});
      if (victim.hp<=0) {
        this.eliminate(victim,p,now);
        kills.push({type:'elimination',player:victim.id,from:p.id,head:critical,weapon:w.name});
      }
    }
    if (landed) p.stats.hits++;
    this.events.push({type:'shot',player:p.id,weapon:w.id,origin,shots,hit:landed,head,kill:kills.length>0},...kills);
  }

  eliminate(victim,attacker,now) {
    if (victim.dead) return;
    victim.dead = true;
    victim.vx = 0;
    victim.vz = 0;
    victim.hp = 0;
    victim.reloadUntil = 0;
    victim.stats.deaths++;
    victim.respawnAt = now + (victim.target?850:3250);
    if (attacker) attacker.stats.eliminations++;
  }

  forfeit(id,now) {
    const p = this.players.get(id);
    if (!p || this.phase==='ended') return;
    if (this.mode==='royale') {
      this.eliminate(p,null,now);
      this.events.push({type:'elimination',player:id,from:null,weapon:'Desconexão'});
      this.updateZone(now);
      return;
    }
    this.eliminate(p,null,now);
    if (this.mode==='duo' && [...this.players.values()].some(other=>other.team===p.team && other.id!==id && !other.left)) {
      p.left = true;
      return;
    }
    this.finish(1-p.team,now,'forfeit');
  }

  pickup(p) {
    const item = this.loot.find(drop=>!drop.taken && Math.hypot(drop.x-p.x,drop.z-p.z)<2.3);
    if (!item) return;
    item.taken = true;
    if (item.kind==='armor') p.armor = Math.min(75,p.armor+45);
    else if (item.kind==='ammo') {
      const gun = p.kit[p.slot];
      gun.reserve = Math.min(WEAPONS[gun.id].reserve,gun.reserve+WEAPONS[gun.id].mag*2);
    } else {
      p.kit[0] = kitOf([item.kind])[0];
      p.slot = 0;
      p.reloadUntil = 0;
    }
    this.events.push({type:'pickup',player:p.id,kind:item.kind});
  }

  updateZone(now) {
    const [width,depth] = this.world.size;
    const elapsed = now-(this.liveAt ?? now);
    const initial = Math.min(width,depth)*0.59;
    const step = clamp((elapsed-14000)/(this.limit*1000-25000),0,1);
    this.zone.r = 2.2+(initial-2.2)*(1-step);
    this.zone.x = step*7;
    this.zone.z = step*-4;
    if (this.phase==='live' && now >= (this.zoneTick || 0)) {
      for (const p of this.players.values()) {
        if (p.dead || Math.hypot(p.x-this.zone.x,p.z-this.zone.z)<=this.zone.r) continue;
        p.hp = Math.max(0,p.hp-[6,9,17,32][Math.min(3,Math.floor(step*4))]);
        this.events.push({type:'damage',player:p.id,from:null});
        if (!p.hp) {
          this.eliminate(p,null,now);
          this.events.push({type:'elimination',player:p.id,from:null,weapon:'Zona'});
        }
      }
      this.zoneTick = now+1000;
    }
    const living = [...this.players.values()].filter(p=>!p.dead);
    if (living.length<=1 || (this.phase==='live' && now>=this.deadline)) {
      const ordered = living.sort((a,b)=>b.hp+b.armor-a.hp-a.armor);
      const tied = ordered.length>1 && ordered[0].hp+ordered[0].armor===ordered[1].hp+ordered[1].armor;
      this.finish(tied?null:ordered[0]?.team ?? null,now,living.length>1?'time':'normal');
    }
  }

  checkRound(now) {
    const survivors = [[],[]];
    for (const p of this.players.values()) if (!p.dead) survivors[p.team].push(p);
    if (survivors[0].length && survivors[1].length && now<this.deadline) return;
    let value = survivors.map(team=>team.length);
    if (value[0] && value[1] && value[0]===value[1]) value = survivors.map(team=>team.reduce((hp,p)=>hp+p.hp+p.armor,0));
    const winner = value[0]===value[1] ? null : value[0]>value[1] ? 0 : 1;
    this.roundWinner = winner;
    if (winner===null) this.draws++;
    else this.score[winner]++;
    this.events.push({type:'round',winner,score:[...this.score]});
    if (this.score.some(n=>n>=this.goal)) this.finish(winner,now);
    else if (this.draws>=3) this.finish(this.score[0]===this.score[1]?null:this.score[0]>this.score[1]?0:1,now,'time');
    else {
      this.phase = 'intermission';
      this.deadline = now+this.timers.intermission;
    }
  }

  finish(winner,now,reason='normal') {
    this.phase = 'ended';
    this.ended = now;
    this.deadline = now;
    this.winner = winner;
    this.reason = reason;
    this.events.push({type:'end',winner,reason});
  }

  takeEvents() { return this.events.splice(0); }

  snapshot(now) {
    return {
      id:this.id, mode:this.mode, map:this.world.id, round:this.round, score:this.score,
      goal:this.goal, time:now, deadline:this.deadline, phase:this.phase, winner:this.winner, reason:this.reason,
      roundWinner:this.roundWinner, zone:this.zone, loot:this.loot.filter(item=>!item.taken), restriction:this.restriction,
      players:[...this.players.values()].map(p=>({
        id:p.id,name:p.name,team:p.team,x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch,vx:p.vx,vy:p.vy,vz:p.vz,
        grounded:p.grounded,crouching:p.crouching,walking:p.walking,sprinting:p.sprinting,jumpHeld:p.jumpHeld,
        aim:p.aim,hp:p.hp,armor:p.armor,dead:p.dead,life:p.life,reloading:Math.max(0,p.reloadUntil-now),
        slot:p.slot,kit:p.kit,lastShot:p.lastShot,ack:p.ack,target:p.target,bot:p.bot,stats:p.stats,
        skin:p.skin,weaponSkin:p.weaponSkin,emote:p.emote,
      })),
    };
  }
}
