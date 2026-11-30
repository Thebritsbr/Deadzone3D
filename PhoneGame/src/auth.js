import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const derive=promisify(scrypt);
const key='duelo_session';
const ttl=14*86400000;
const hashToken=token=>createHash('sha256').update(token).digest('hex');
export const credentialsValid=(nickname,password)=>typeof nickname==='string' && /^[a-z0-9][a-z0-9_.-]{2,19}$/i.test(nickname)
  && typeof password==='string' && password.length>=8 && password.length<=96;

export function sessionFrom(req) {
  const header=req.headers.cookie || '';
  const value=header.split(';').map(pair=>pair.trim()).find(pair=>pair.startsWith(key+'='))?.slice(key.length+1);
  return value && /^[a-f0-9]{64}$/.test(value) ? hashToken(value) : null;
}
async function hashPassword(password,salt=randomBytes(16).toString('hex')) {
  const bytes=await derive(password,salt,48);
  return salt+':'+bytes.toString('hex');
}
export async function authenticate(req,db) {
  const hash=sessionFrom(req);
  return hash ? db.bySession(hash,Date.now()) : null;
}
export async function enter(req,res,db,id,oldHash) {
  if(oldHash) await db.deleteSession(oldHash);
  const token=randomBytes(32).toString('hex');
  await db.addSession(hashToken(token),id,Date.now()+ttl);
  res.cookie(key,token,{httpOnly:true,sameSite:'lax',secure:req.secure,maxAge:ttl,path:'/'});
}
export function clear(req,res) {
  res.clearCookie(key,{httpOnly:true,sameSite:'lax',secure:req.secure,path:'/'});
}
export async function register(db,id,nickname,password) {
  await db.register(id,nickname,await hashPassword(password));
}
export async function verify(db,nickname,password) {
  const row=await db.getLogin(nickname.toLowerCase());
  const known=row?.password || ('00'.repeat(16)+':'+'00'.repeat(48));
  const result=await hashPassword(password,known.split(':')[0]);
  if(!timingSafeEqual(Buffer.from(result),Buffer.from(known)) || !row) return null;
  return row;
}
