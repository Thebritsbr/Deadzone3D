import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { COSMETICS, FREE_COSMETICS, PRIMARY, rankFor } from '../shared/weapons.js';

const schema = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, nickname TEXT NOT NULL, login TEXT UNIQUE, password TEXT,
  created_at BIGINT NOT NULL, xp INTEGER NOT NULL DEFAULT 0, coins INTEGER NOT NULL DEFAULT 0,
  primary_weapon TEXT NOT NULL DEFAULT 'ronin', weapon_skin TEXT NOT NULL DEFAULT 'graphite',
  operator_skin TEXT NOT NULL DEFAULT 'ash', emote TEXT, wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0, games INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
CREATE TABLE IF NOT EXISTS seasons (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, season TEXT NOT NULL,
  rating INTEGER NOT NULL DEFAULT 800, xp INTEGER NOT NULL DEFAULT 0,
  ranked_games INTEGER NOT NULL DEFAULT 0, ranked_wins INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(user_id,season)
);
CREATE TABLE IF NOT EXISTS results (
  game_id TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, mode TEXT NOT NULL,
  outcome TEXT NOT NULL, played_at BIGINT NOT NULL, score TEXT NOT NULL,
  kills INTEGER NOT NULL, deaths INTEGER NOT NULL, shots INTEGER NOT NULL, hits INTEGER NOT NULL,
  xp INTEGER NOT NULL, coins INTEGER NOT NULL, points INTEGER NOT NULL, PRIMARY KEY(game_id,user_id)
);
CREATE INDEX IF NOT EXISTS results_recent ON results(user_id,played_at);
CREATE TABLE IF NOT EXISTS items (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, item TEXT NOT NULL, PRIMARY KEY(user_id,item)
);
CREATE TABLE IF NOT EXISTS claims (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, code TEXT NOT NULL, PRIMARY KEY(user_id,code)
);
CREATE TABLE IF NOT EXISTS friends (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, friend_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY(user_id,friend_id)
);
`;

const postgresSQL = query => {
  let i = 0;
  return query.replaceAll('?',()=>'$'+(++i));
};
async function open(url, filename) {
  if (url) {
    const pool = new pg.Pool({connectionString:url,connectionTimeoutMillis:8000,max:8});
    pool.on('error',error=>console.error('Conexão do banco:',error.message));
    const driver = client => ({
      get:async (sql,args=[]) => (await client.query(postgresSQL(sql),args)).rows[0],
      all:async (sql,args=[]) => (await client.query(postgresSQL(sql),args)).rows,
      run:async (sql,args=[]) => (await client.query(postgresSQL(sql),args)).rowCount,
    });
    await pool.query(schema);
    return {
      ...driver(pool),
      transaction:async action=>{
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const result = await action(driver(client));
          await client.query('COMMIT');
          return result;
        } catch(error) {
          await client.query('ROLLBACK');
          throw error;
        } finally {client.release();}
      },
      close:()=>pool.end(),
    };
  }
  if (filename!==':memory:') mkdirSync(dirname(resolve(filename)),{recursive:true});
  const sqlite = new DatabaseSync(filename);
  sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 4000;');
  sqlite.exec(schema);
  const operations = {
    get:(sql,args=[])=>sqlite.prepare(sql).get(...args),
    all:(sql,args=[])=>sqlite.prepare(sql).all(...args),
    run:(sql,args=[])=>sqlite.prepare(sql).run(...args).changes,
  };
  let tail = Promise.resolve();
  const enqueue = action => {
    const next = tail.then(action);
    tail = next.catch(()=>{});
    return next;
  };
  return {
    get:(sql,args)=>enqueue(()=>operations.get(sql,args)),
    all:(sql,args)=>enqueue(()=>operations.all(sql,args)),
    run:(sql,args)=>enqueue(()=>operations.run(sql,args)),
    transaction:action=>enqueue(async ()=>{
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const result = await action(operations);
        sqlite.exec('COMMIT');
        return result;
      } catch(error) {sqlite.exec('ROLLBACK');throw error;}
    }),
    close:()=>enqueue(()=>sqlite.close()),
  };
}

const friendlyLevel = xp => 1+Math.floor(xp/250);
const day = 86400000;
function periods(now) {
  const today = Math.floor(now/day)*day;
  return {today,monday:today-(((new Date(today).getUTCDay()+6)%7)*day)};
}
const cleanNumber = n => Number(n) || 0;

export async function createDatabase(options={}) {
  const season = options.season || process.env.SEASON_ID || '01';
  const seasonName = options.seasonName || process.env.SEASON_NAME || 'Abertura';
  const db = await open(options.url ?? process.env.DATABASE_URL,options.filename || process.env.SQLITE_PATH || './data/game.sqlite');

  async function milestones(id,driver=db) {
    const {today,monday} = periods(Date.now());
    const metric = await driver.get(`SELECT COUNT(*) AS games,
      SUM(CASE WHEN outcome='win' THEN 1 ELSE 0 END) AS wins,
      SUM(CASE WHEN played_at>=? THEN 1 ELSE 0 END) AS daily,
      SUM(CASE WHEN played_at>=? THEN kills ELSE 0 END) AS weekly
      FROM results WHERE user_id=? AND mode<>'private'`,[today,monday,id]);
    const claimed = new Set((await driver.all('SELECT code FROM claims WHERE user_id=?',[id])).map(row=>row.code));
    return [
      {code:'daily-'+today,category:'Diária',name:'Pronto para o duelo',description:'Complete duas partidas públicas.',value:cleanNumber(metric.daily),goal:2,reward:45},
      {code:'weekly-'+monday,category:'Semanal',name:'Mira afiada',description:'Some dez eliminações em partidas públicas.',value:cleanNumber(metric.weekly),goal:10,reward:120},
      {code:'first-win',category:'Conquista',name:'Primeira vitória',description:'Vença uma partida pública.',value:cleanNumber(metric.wins),goal:1,reward:70},
      {code:'ten-games',category:'Conquista',name:'Veterano da arena',description:'Complete dez partidas públicas.',value:cleanNumber(metric.games),goal:10,reward:140},
    ].map(m=>({...m,claimed:claimed.has(m.code)}));
  }

  return {
    season, seasonName, close:db.close,
    getUser:id=>db.get('SELECT * FROM users WHERE id=?',[id]),
    getLogin:login=>db.get('SELECT * FROM users WHERE login=?',[login]),
    bySession:(hash,now)=>db.get('SELECT u.* FROM sessions s JOIN users u ON s.user_id=u.id WHERE s.token_hash=? AND s.expires>?',[hash,now]),
    addSession:(hash,id,expires)=>db.run('INSERT INTO sessions(token_hash,user_id,expires) VALUES (?,?,?)',[hash,id,expires]),
    deleteSession:hash=>db.run('DELETE FROM sessions WHERE token_hash=?',[hash]),
    cleanSessions:now=>db.run('DELETE FROM sessions WHERE expires<=?',[now]),
    async guest(){
      const id=randomUUID(), nickname='Operador-'+id.slice(0,4).toUpperCase();
      await db.run('INSERT INTO users (id,nickname,created_at) VALUES (?,?,?)',[id,nickname,Date.now()]);
      return {id,nickname};
    },
    async register(id,nickname,password){
      const updated = await db.run('UPDATE users SET nickname=?,login=?,password=? WHERE id=? AND login IS NULL',[nickname,nickname.toLowerCase(),password,id]);
      if (!updated) throw new Error('Conta já cadastrada.');
    },
    async profile(id,includeDetails=false){
      const row=await db.get(`SELECT u.*,s.rating,s.xp AS season_xp,s.ranked_games,s.ranked_wins
        FROM users u LEFT JOIN seasons s ON s.user_id=u.id AND s.season=? WHERE u.id=?`,[season,id]);
      if (!row) return null;
      const rating=row.rating ?? 800;
      const response={
        id:row.id,name:row.nickname,guest:!row.login,level:friendlyLevel(row.xp),xp:row.xp,coins:row.coins,
        wins:row.wins,losses:row.losses,games:row.games,rating,rank:rankFor(rating),primary:row.primary_weapon,
        skin:row.operator_skin,weaponSkin:row.weapon_skin,emote:row.emote,
        season,seasonName,passLevel:friendlyLevel(row.season_xp || 0),seasonXP:row.season_xp || 0,
        rankedGames:row.ranked_games || 0,rankedWins:row.ranked_wins || 0,
      };
      if(includeDetails) {
        response.inventory=[...FREE_COSMETICS,...(await db.all('SELECT item FROM items WHERE user_id=?',[id])).map(row=>row.item)];
        response.history=await db.all('SELECT mode,outcome,played_at,score,kills,deaths,shots,hits,xp,coins,points FROM results WHERE user_id=? ORDER BY played_at DESC LIMIT 16',[id]);
        response.milestones=await milestones(id);
      }
      return response;
    },
    leaderboard(){
      return db.all(`SELECT u.nickname AS name,s.rating,s.ranked_wins AS wins,s.ranked_games AS games
        FROM seasons s JOIN users u ON u.id=s.user_id WHERE s.season=? AND s.ranked_games>0 AND u.login IS NOT NULL
        ORDER BY s.rating DESC, s.ranked_wins DESC, u.nickname ASC LIMIT 100`,[season]);
    },
    setPrimary(id,primary){
      if (!PRIMARY.includes(primary)) throw new Error('Escolha uma arma primária.');
      return db.run('UPDATE users SET primary_weapon=? WHERE id=?',[primary,id]);
    },
    async equip(id,key){
      if(!Object.hasOwn(COSMETICS,key)) throw new Error('Item indisponível.');
      const item=COSMETICS[key];
      if(item.price || item.unlock) {
        const owned=await db.get('SELECT item FROM items WHERE user_id=? AND item=?',[id,key]);
        if(!owned) throw new Error('Desbloqueie esse item primeiro.');
      }
      const column={Arma:'weapon_skin',Operador:'operator_skin',Emote:'emote'}[item.type];
      await db.run('UPDATE users SET '+column+'=? WHERE id=?',[key,id]);
    },
    async purchase(id,key){
      const item=COSMETICS[key];
      if(!item?.price) throw new Error('Item indisponível para compra.');
      await db.transaction(async d=>{
        const acquired=await d.run('INSERT INTO items(user_id,item) VALUES (?,?) ON CONFLICT DO NOTHING',[id,key]);
        if(!acquired) throw new Error('Você já tem esse item.');
        const paid=await d.run('UPDATE users SET coins=coins-? WHERE id=? AND coins>=?',[item.price,id,item.price]);
        if(!paid) throw new Error('Moedas insuficientes.');
      });
    },
    async claim(id,code){
      await db.transaction(async d=>{
        const m=(await milestones(id,d)).find(entry=>entry.code===code);
        if(!m || m.value<m.goal) throw new Error('Meta ainda não concluída.');
        const claimed=await d.run('INSERT INTO claims(user_id,code) VALUES (?,?) ON CONFLICT DO NOTHING',[id,code]);
        if(!claimed) throw new Error('Recompensa já resgatada.');
        await d.run('UPDATE users SET coins=coins+? WHERE id=?',[m.reward,id]);
      });
    },
    async friends(id){
      const rows=await db.all(`SELECT u.nickname AS name, f.user_id AS sender, f.friend_id AS receiver
        FROM friends f JOIN users u ON u.id=CASE WHEN f.user_id=? THEN f.friend_id ELSE f.user_id END
        WHERE f.user_id=? OR f.friend_id=? ORDER BY u.nickname`,[id,id,id]);
      const contacts=new Map();
      for(const row of rows) contacts.set(row.name,contacts.has(row.name)?'friend':row.sender===id?'sent':'received');
      return [...contacts].map(([name,status])=>({name,status}));
    },
    async friend(id,nickname,action){
      const user=await db.get('SELECT id,login FROM users WHERE id=?',[id]);
      if(!user?.login) throw new Error('Crie uma conta para adicionar amigos.');
      const other=await db.get('SELECT id FROM users WHERE login=?',[nickname.toLowerCase()]);
      if(!other || other.id===id) throw new Error('Jogador não encontrado.');
      if(action==='remove') {
        await db.run('DELETE FROM friends WHERE (user_id=? AND friend_id=?) OR (user_id=? AND friend_id=?)',[id,other.id,other.id,id]);
      } else {
        await db.run('INSERT INTO friends(user_id,friend_id) VALUES (?,?) ON CONFLICT DO NOTHING',[id,other.id]);
      }
    },
    async record(match){
      const rewards={};
      const combatants=[...match.players.values()];
      await db.transaction(async d=>{
        for(const p of [...combatants].sort((a,b)=>a.id.localeCompare(b.id))){
          const outcome=match.winner===null?'draw':match.winner===p.team?'win':'loss';
          const ranked=match.mode==='ranked';
          const opponent=combatants.find(other=>other.team!==p.team);
          const expected=1/(1+Math.pow(10,((opponent?.rating || 800)-p.rating)/400));
          const points=ranked?Math.max(-p.rating,Math.round(36*((outcome==='win'?1:outcome==='draw'?0.5:0)-expected))):0;
          const standard=match.mode!=='private';
          const xf=match.reason==='forfeit'?0.5:1;
          const xp=standard&&!p.left?Math.round((outcome==='win'?100:outcome==='draw'?59:51)*xf+Math.min(45,p.stats.eliminations*12)):0;
          const coins=standard&&!p.left?Math.round((outcome==='win'?35:outcome==='draw'?19:15)*xf):0;
          rewards[p.id]={outcome,xp,coins,points};
          const result=await d.run(`INSERT INTO results(game_id,user_id,mode,outcome,played_at,score,kills,deaths,shots,hits,xp,coins,points)
            VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING`,[
            match.id,p.id,match.mode,outcome,match.ended,match.score.join('–'),p.stats.eliminations,p.stats.deaths,p.stats.shots,p.stats.hits,xp,coins,points,
          ]);
          if(!result || !standard) continue;
          await d.run('UPDATE users SET xp=xp+?,coins=coins+?,wins=wins+?,losses=losses+?,games=games+1 WHERE id=?',
            [xp,coins,Number(outcome==='win'),Number(outcome==='loss'),p.id]);
          await d.run(`INSERT INTO seasons(user_id,season,rating,xp,ranked_games,ranked_wins) VALUES(?,?,?,?,?,?)
            ON CONFLICT(user_id,season) DO UPDATE SET
              rating=seasons.rating+?,xp=seasons.xp+?,ranked_games=seasons.ranked_games+?,ranked_wins=seasons.ranked_wins+?`,
            [p.id,season,800+points,xp,Number(ranked),Number(ranked&&outcome==='win'),points,xp,Number(ranked),Number(ranked&&outcome==='win')]);
          const standing=await d.get('SELECT rating,xp FROM seasons WHERE user_id=? AND season=?',[p.id,season]);
          const earned=[];
          if(standing.rating>=1250) earned.push('crimson');
          if(friendlyLevel(standing.xp)>=5) earned.push('salute');
          if(friendlyLevel(standing.xp)>=10) earned.push('gilded');
          for(const item of earned) await d.run('INSERT INTO items(user_id,item) VALUES (?,?) ON CONFLICT DO NOTHING',[p.id,item]);
        }
      });
      return rewards;
    },
  };
}
