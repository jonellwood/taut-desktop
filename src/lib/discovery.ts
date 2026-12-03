import type {Conversation} from './types.ts';
export function searchLoadedChats(chats:Conversation[],query:string,limit=100,filterOnly=false){
 const needle=query.trim().toLocaleLowerCase();if(!needle&&!filterOnly)return [];
 return chats.filter(c=>!c.hidden&&!c.id.startsWith('pending:')).flatMap(chat=>{
  const matches=chat.messages.filter(m=>!m.deleted&&!m.activity&&(m.text+' '+(m.attachments??[]).map(a=>a.name).join(' ')).toLocaleLowerCase().includes(needle));
  return matches.length?matches.map(message=>({chatId:chat.id,name:chat.name,messageId:message.id,preview:message.text,date:message.createdDateTime??''})):needle&&chat.name.toLocaleLowerCase().includes(needle)?[{chatId:chat.id,name:chat.name,messageId:'',preview:chat.preview,date:chat.previewAt??''}]:[];
 }).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,limit);
}

export function withinSearchDates(value:string|undefined,from:string,to:string){
 if(!from&&!to)return true;
 const date=new Date(value??'');if(!Number.isFinite(+date))return false;
 const day=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
 return (!from||day>=from)&&(!to||day<=to);
}
export function searchPerson(value:string,person:string){const normalize=(text:string)=>text.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();return !person.trim()||value.toLocaleLowerCase().includes(person.trim().toLocaleLowerCase())||!!normalize(person)&&normalize(value).includes(normalize(person));}

export type SearchParticipant={displayName?:string;email?:string;userPrincipalName?:string};
export function chatMatchesPerson(chat:Conversation,person:string,members:SearchParticipant[]=[]){
 if(!person.trim())return true;
 // Match identities separately: joining members could invent a name across two people.
 return [chat.name,...members.flatMap(member=>[member.displayName,member.email,member.userPrincipalName]),...chat.messages.filter(message=>message.sender==='them').map(message=>message.senderName)].some(value=>!!value&&searchPerson(value,person));
}

export type RecentSearch={query:string;view:string;person:string;from:string;to:string};
export function readRecentSearches(raw:string|null):RecentSearch[]{
 try{const rows:unknown=JSON.parse(raw??'[]');if(!Array.isArray(rows))return [];
 return rows.filter((row):row is RecentSearch=>!!row&&typeof row==='object'&&['query','view','person','from','to'].every(key=>typeof (row as Record<string,unknown>)[key]==='string')).filter(row=>canSearch(row.query,row.person,row.from,row.to)&&row.query.length<=500&&row.person.length<=254&&['all','chats','channels','mail','attachments','files','calendar'].includes(row.view)&&[row.from,row.to].every(day=>!day||/^\d{4}-\d{2}-\d{2}$/.test(day))&&(!row.from||!row.to||row.from<=row.to)).slice(0,10);
 }catch{return [];}
}
export function rememberSearch(rows:RecentSearch[],entry:RecentSearch){
 const key=(row:RecentSearch)=>JSON.stringify([row.query.toLocaleLowerCase(),row.view,row.person.toLocaleLowerCase(),row.from,row.to]);
 return [entry,...rows.filter(row=>key(row)!==key(entry))].slice(0,10);
}

export function searchPhrase(query:string){return query.trim()==='*'?'':query.trim();}
export function canSearch(query:string,person:string,from:string,to:string){return !!(searchPhrase(query)||person.trim()||from||to);}
