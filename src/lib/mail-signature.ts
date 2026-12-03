export type MailSignature={text:string;html?:string;responseText?:string;responseHtml?:string;useResponse?:boolean;newMail:boolean;replies:boolean;forwards:boolean};
export const signatureKey=(account:string)=>`taut.mail.signature.v1.${account.toLowerCase()}`;
export function readSignature(account:string):MailSignature{
 const empty={text:'',newMail:true,replies:false,forwards:false};
 try{const value=JSON.parse(localStorage.getItem(signatureKey(account))??'null');return value&&typeof value.text==='string'&&value.text.length<=10000?{...empty,text:value.text,html:typeof value.html==='string'&&value.html.length<=50000?value.html:undefined,responseText:typeof value.responseText==='string'?value.responseText.slice(0,10000):'',responseHtml:typeof value.responseHtml==='string'&&value.responseHtml.length<=50000?value.responseHtml:undefined,useResponse:!!value.useResponse,newMail:!!value.newMail,replies:!!value.replies,forwards:!!value.forwards}:empty;}catch{return empty;}
}
export function signatureSnapshot(account:string,action?:string,force=false){const s=readSignature(account);if(!force&&!(action==='forward'?s.forwards:action?s.replies:s.newMail))return {signature:'',signatureHtml:undefined};const response=!!action&&s.useResponse;return {signature:response?s.responseText??'':s.text,signatureHtml:response?s.responseHtml:s.html};}
export function signatureFor(account:string,action?:string){return signatureSnapshot(account,action).signature;}
