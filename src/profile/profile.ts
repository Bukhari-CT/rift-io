/** Versioned, browser-local guest preferences. No identity, network, or unlock state. */
export const OPERATORS={
 recon:{name:'RECON',brief:'Graphite field kit',color:'#414957'},
 phantom:{name:'PHANTOM',brief:'Dark stealth kit',color:'#625579'},
 sandstorm:{name:'SANDSTORM',brief:'Weathered sandstone kit',color:'#b48a5f'},
 ghostline:{name:'GHOSTLINE',brief:'Arctic white and charcoal',color:'#c3cdd0'},
 titan:{name:'TITAN',brief:'Industrial armor kit',color:'#986449'},
 rogue:{name:'ROGUE',brief:'Olive urban kit',color:'#78806b'},
} as const;
export type OperatorId=keyof typeof OPERATORS;
export const OPERATOR_IDS=Object.keys(OPERATORS) as OperatorId[];
export const TEAM_IDENTIFICATION={blue:{color:'#2979FF',symbol:'◆'},red:{color:'#FF354D',symbol:'▲'}} as const;
export const EQUIPMENT_CATALOG={
 'rift-ar-01':{name:'RIFT AR-01',slot:'primary',category:'General purpose',available:true},
 'viper-x9':{name:'Viper X9',slot:'primary',category:'Compact',available:false},
 'spectre-x':{name:'Spectre X',slot:'primary',category:'Precision',available:false},
 'phantom-p9':{name:'Phantom P9',slot:'secondary',category:'Compact secondary',available:true},
} as const;
export type EquipmentId=keyof typeof EQUIPMENT_CATALOG;
export type PrimaryId='rift-ar-01'|'viper-x9'|'spectre-x';
export type SecondaryId='phantom-p9';
export type ProfileSlot='primary'|'secondary';
export type Loadout={primary:PrimaryId;secondary:SecondaryId};
export type GuestProfile={version:1;username:string;operator:OperatorId;drawFirst:ProfileSlot}&Loadout;
export type ProfileStorage=Pick<Storage,'getItem'|'setItem'>;
export const PROFILE_STORAGE_KEY='rift052-guest-profile';
export const DEFAULT_PROFILE:Readonly<GuestProfile>=Object.freeze({
 version:1,username:'Guest',operator:'recon',drawFirst:'primary',primary:'rift-ar-01',secondary:'phantom-p9',
});
export type UsernameValidation={ok:true;value:string}|{ok:false;error:string};
export function validateUsername(name:unknown):UsernameValidation{
 if(typeof name!=='string')return {ok:false,error:'Enter a display name.'};
 const value=name.trim();
 if(value.length<3||value.length>16)return {ok:false,error:'Use 3–16 characters.'};
 if(!/^[A-Za-z0-9][A-Za-z0-9 _-]*$/.test(value))return {
  ok:false,error:'Start with a letter or number. Use only letters, numbers, spaces, hyphens or underscores.',
 };
 return {ok:true,value};
}
export function isOperatorId(id:unknown):id is OperatorId{
 return typeof id==='string'&&Object.hasOwn(OPERATORS,id);
}
export function isEquipmentId(id:unknown):id is EquipmentId{
 return typeof id==='string'&&Object.hasOwn(EQUIPMENT_CATALOG,id);
}
export function equipmentOptions(slot:ProfileSlot):EquipmentId[]{
 return (Object.keys(EQUIPMENT_CATALOG) as EquipmentId[]).filter(id=>EQUIPMENT_CATALOG[id].slot===slot&&EQUIPMENT_CATALOG[id].available);
}
export function normalizeProfile(raw:unknown):GuestProfile{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {...DEFAULT_PROFILE};
 const record=raw as Record<string,unknown>;
 if(record.version!==1)return {...DEFAULT_PROFILE};
 const name=validateUsername(record.username);
 const {operator,primary,secondary}=record;
 return {
  version:1,username:name.ok?name.value:DEFAULT_PROFILE.username,drawFirst:record.drawFirst==='secondary'?'secondary':'primary',
  operator:isOperatorId(operator)?operator:DEFAULT_PROFILE.operator,
  primary:isEquipmentId(primary)&&EQUIPMENT_CATALOG[primary].available&&EQUIPMENT_CATALOG[primary].slot==='primary'?primary as PrimaryId:DEFAULT_PROFILE.primary,
  secondary:isEquipmentId(secondary)&&EQUIPMENT_CATALOG[secondary].available&&EQUIPMENT_CATALOG[secondary].slot==='secondary'?secondary as SecondaryId:DEFAULT_PROFILE.secondary,
 };
}
const browserStorage=():ProfileStorage|undefined=>{try{return globalThis.localStorage;}catch{return undefined;}};
export function loadProfile(storage:ProfileStorage|undefined=browserStorage()):GuestProfile{
 try{return normalizeProfile(JSON.parse(storage?.getItem(PROFILE_STORAGE_KEY)??'null'));}
 catch{return {...DEFAULT_PROFILE};}
}
export type ProfileSave={ok:true;profile:GuestProfile}|{ok:false;profile:GuestProfile;error:string};
export function saveProfile(input:GuestProfile,storage:ProfileStorage|undefined=browserStorage()):ProfileSave{
 const name=validateUsername(input?.username),profile=normalizeProfile(input);
 if(!name.ok)return {ok:false,profile:loadProfile(storage),error:name.error};
 if(input.version!==1||!isOperatorId(input.operator)||input.primary!==profile.primary||input.secondary!==profile.secondary)
  return {ok:false,profile:loadProfile(storage),error:'That operator or loadout option is not available.'};
 try{
  if(!storage)throw new Error('Unavailable');
  storage.setItem(PROFILE_STORAGE_KEY,JSON.stringify(profile));return {ok:true,profile};
 }catch{return {ok:false,profile,error:'This browser did not save your profile. Your choices can still be used during this session.'};}
}
