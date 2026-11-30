export const WEAPONS = {
  ronin: {id:'ronin', name:'Ronin R-37', type:'Rifle de assalto', role:'Médio alcance', damage:33, head:1.7, rpm:510, range:80, mag:25, reserve:75, reload:1650, recoil:0.022, spread:0.014, ads:58, auto:true, color:0xadbec1, description:'Equilíbrio entre precisão, alcance e cadência.'},
  mirage: {id:'mirage', name:'Mirage M-8', type:'Rifle de precisão', role:'Longo alcance', damage:85, head:1.85, rpm:53, range:177, mag:5, reserve:20, reload:2100, recoil:0.079, spread:0.005, ads:24, scope:true, auto:false, color:0xbb9662, description:'Mira telescópica e alto dano a longa distância.'},
  pulse: {id:'pulse', name:'Pulse V-9', type:'Submetralhadora', role:'Curto alcance', damage:22, head:1.65, rpm:780, range:48, mag:32, reserve:96, reload:1370, recoil:0.016, spread:0.023, ads:62, auto:true, color:0x91a0bf, description:'Alta cadência para confrontos em movimento.'},
  viper: {id:'viper', name:'Viper K-12', type:'Pistola', role:'Arma secundária', damage:35, head:1.65, rpm:342, range:55, mag:12, reserve:48, reload:1070, recoil:0.034, spread:0.016, ads:62, auto:false, color:0xb1b5b8, description:'Saque rápido e tiros precisos em sequência.'},
  ferror: {id:'ferror', name:'Ferror S-6', type:'Escopeta', role:'Curto alcance', damage:15, head:1.35, rpm:76, range:26, mag:6, reserve:24, reload:1850, recoil:0.11, spread:0.08, pellets:8, ads:66, auto:false, color:0xb18468, description:'Dispersão ampla para espaços fechados.'},
};
export const PRIMARY = ['ronin', 'mirage', 'pulse', 'ferror'];
export const NEUTRAL_INPUT = Object.freeze({x:0,z:0,yaw:0,pitch:0,aim:false,fire:false,press:false,jump:false,sprint:false,crouch:false,reload:false,use:false,slot:null,seq:0});
export const COSMETICS = {
  graphite:{id:'graphite', name:'Grafite', type:'Arma', price:0, color:0x343c46, hex:'#414b58'},
  embers:{id:'embers', name:'Brasa', type:'Arma', price:110, color:0xa63237, hex:'#b94344'},
  oxide:{id:'oxide', name:'Óxido Azul', type:'Arma', price:150, color:0x287a86, hex:'#2c96a5'},
  gilded:{id:'gilded', name:'Aço Dourado', type:'Arma', price:0, unlock:'Passe nível 10', color:0xb9924d, hex:'#ba9252'},
  'ambar-real':{id:'ambar-real', name:'Âmbar Real', type:'Arma', weapon:'viper', price:0, color:0xc18b42, hex:'#d5a05a'},
  'ferrugem-tatica':{id:'ferrugem-tatica', name:'Ferrugem Tática', type:'Arma', weapon:'ferror', price:0, color:0x925032, hex:'#b4673b'},
  'neon-furia':{id:'neon-furia', name:'Neon Fúria', type:'Arma', weapon:'ronin', price:0, color:0x8e3f98, hex:'#cb59da'},
  ash:{id:'ash', name:'Cinza Tático', type:'Operador', price:0, color:0x525958, hex:'#5b6665'},
  night:{id:'night', name:'Noite Urbana', type:'Operador', price:160, color:0x303848, hex:'#414867'},
  crimson:{id:'crimson', name:'Insígnia Rubra', type:'Operador', price:0, unlock:'Patente Ouro', color:0x772e39, hex:'#913947'},
  salute:{id:'salute', name:'Continência', type:'Emote', price:0, unlock:'Passe nível 5', color:0xc6b1a4, hex:'#c6b1a4'},
};
export const FREE_COSMETICS = Object.values(COSMETICS).filter(o=>!o.price && !o.unlock).map(o=>o.id);
export function weaponCosmetic(weapon,skin){
  const item=Object.hasOwn(COSMETICS,skin)?COSMETICS[skin]:null;
  return item?.type==='Arma' && (!item.weapon || item.weapon===weapon)?item:COSMETICS.graphite;
}
export const RANKS = [
  ['Ferro',0,'#aeb4ba','◇'],['Bronze',850,'#d88d61','◆'],['Prata',1050,'#b3ccdd','◈'],
  ['Ouro',1250,'#f5c06f','✦'],['Platina',1450,'#8edac2','✧'],['Diamante',1650,'#70c9fa','❖'],
  ['Mestre',1850,'#b38aff','✪'],['Elite',2050,'#ef8eba','✶'],['Lenda das Armas',2300,'#ff6c60','✷'],
];
export const rankFor = rating => RANKS.findLast(rank => rating >= rank[1]) || RANKS[0];
export const loadoutFor = (primary, restriction) => restriction === 'sniper' ? ['mirage','mirage'] :
  restriction === 'pistol' ? ['viper','viper'] : [PRIMARY.includes(primary) ? primary : 'ronin','viper'];
