import {mailText,addressFull,type MailMessage} from './mail.ts';
export type MailChatLink={emailId:string;chatId:string;messageId:string;recipient:string;sentAt:string};
export const mailChatKey=(account:string)=>`taut-mail-chat:${account}`;
export function restoreMailChat(raw:string|null):MailChatLink[]{
 try{const rows=JSON.parse(raw??'[]');return Array.isArray(rows)?rows.filter(r=>r&&['emailId','chatId','messageId','recipient','sentAt'].every(k=>typeof r[k]==='string'&&r[k].length>0&&r[k].length<4096)&&!r.chatId.startsWith('pending:')&&Number.isFinite(Date.parse(r.sentAt))).slice(-200):[];}catch{return [];}
}
export type EmailSnapshot={subject:string;from:string;date:string;text:string};
const begin='[TAUT shared email]';
const end='[/TAUT shared email]';
const line=(value:string)=>value.replace(/[\r\n]/g,' ').slice(0,500);
export function emailSnapshot(message:MailMessage):EmailSnapshot{
 const text=mailText(message);return {subject:line(message.subject||'(No subject)'),from:line(addressFull(message.from)),date:line(message.receivedDateTime??message.sentDateTime??'Date unavailable'),text:text.slice(0,6000)+(text.length>6000?'\n[Email excerpt shortened]':'')};
}
export function emailChatText(message:MailMessage){
 const snapshot=emailSnapshot(message);
 return `${begin}\nSubject: ${snapshot.subject}\nFrom: ${snapshot.from}\nDate: ${snapshot.date}\n\n${snapshot.text.replaceAll(begin,'[shared email]').replaceAll(end,'[end shared email]')}\n${end}`;
}
export function parseEmailChat(text:string):{reply:string;email:EmailSnapshot}|null{
 if(text.length>65536)return null;
 text=text.replace(/\r\n?/g,'\n').replace(/\u00a0/g,' ');
 const at=text.lastIndexOf(begin+'\n');if(at<0||!text.trimEnd().endsWith(end))return null;
 const block=text.slice(at+begin.length+1,text.lastIndexOf(end)).replace(/^\s*\n/, '').replace(/\n$/, '');
 const match=/^Subject: ([^\n]{1,500})\n+From: ([^\n]{1,500})\n+Date: ([^\n]{1,500})\n+([\s\S]{0,6100})$/.exec(block);
 if(!match)return null;
 return {reply:text.slice(0,at).trim(),email:{subject:match[1],from:match[2],date:match[3],text:match[4]}};
}
