<script lang="ts">
 import {onMount,onDestroy} from 'svelte';
 import {invoke} from '@tauri-apps/api/core';
 import {File,Download,Eye,Mail,X} from 'lucide-svelte';
 import PdfPreview from './PdfPreview.svelte';
 import {addressFull,mailDate,canPreviewAttachment,attachmentPreview,type MailMessage,type MailAttachment,type MailPage} from './mail';
 import {withinSearchDates,searchPerson} from './discovery';
 let {text,person,from,through,onMail}:{text:string;person:string;from:string;through:string;onMail:(message:MailMessage)=>void}=$props();
 type Row={message:MailMessage;file:MailAttachment};
 type Pending={message:MailMessage;next:string|null};
 let rows=$state<Row[]>([]),pending:Pending[]=[],next:string|null=null,started=false,alive=true;
 let busy=$state(false),more=$state(false),error=$state(''),checked=$state(0),working=$state(false),notice=$state('');
 let preview=$state<{name:string;image?:string;text?:string;pdf?:string;row:Row;focus:HTMLElement}|null>(null);
 async function load(){if(busy)return;busy=true;error='';try{
  if(!await invoke<boolean>('mail_permission'))throw Error('Reconnect with Mail.Read to search email attachments.');
  if(!alive)return;
  // A bounded metadata pass. Keep every continuation, including attachments on large messages.
  if(!pending.length&&(!started||next)){
   const page=await invoke<MailPage<MailMessage>>('mail_page',{query:{collection:'attachmentSearch',search:text,next}});
   if(!alive)return;started=true;next=page.next;checked+=page.value.length;
   pending=page.value.filter(m=>withinSearchDates(m.receivedDateTime??m.sentDateTime,from,through)&&searchPerson(addressFull(m.from),person)).map(message=>({message,next:null}));
  }
  for(let count=0;count<10&&pending.length;count++){
   const task=pending[0];
   const page=await invoke<MailPage<MailAttachment>>('mail_page',{query:{collection:'attachments',messageId:task.message.id,next:task.next}});
   if(!alive)return;
   const incoming=page.value.filter(file=>!file.isInline&&(!text||(file.name??'').toLocaleLowerCase().includes(text.toLocaleLowerCase()))).map(file=>({message:task.message,file}));
   rows=[...new Map([...rows,...incoming].map(row=>[JSON.stringify([row.message.id,row.file.id]),row])).values()];
   pending.shift();if(page.next)pending.push({message:task.message,next:page.next});
  }
 }catch(e){if(alive)error='Email attachment search failed. '+String(e);}finally{if(alive){busy=false;more=!!pending.length||!!next;}}}
 async function save(row:Row){if(working)return;working=true;notice='';try{const saved=await invoke<boolean>('mail_save_attachment',{messageId:row.message.id,attachmentId:row.file.id});if(alive)notice=saved?'Attachment saved.':'Save cancelled.';}catch(e){if(alive)notice=String(e);}finally{if(alive)working=false;}return notice;}
 async function view(row:Row,focus:HTMLElement){if(working)return;working=true;notice='';try{
  const data=await invoke<{contentType:string;base64:string}>('mail_attachment',{messageId:row.message.id,attachmentId:row.file.id});if(!alive)return;
  if(data.contentType.toLowerCase()==='application/pdf')preview={name:row.file.name??'Attachment.pdf',pdf:data.base64,row,focus};
  else{const content=attachmentPreview(data);if(content.image||content.text!==undefined)preview={name:row.file.name??'Attachment',...content,row,focus};else notice='Preview unavailable. Save the attachment or open its email.';}
 }catch(e){if(alive)notice=String(e);}finally{if(alive)working=false;}}
 function previewFocus(node:HTMLElement){const previous=preview?.focus;const close=node.querySelector<HTMLButtonElement>('button');close?.focus();const keys=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();preview=null;}if(e.key==='Tab'){e.preventDefault();e.stopPropagation();close?.focus();}};node.addEventListener('keydown',keys);return {destroy(){node.removeEventListener('keydown',keys);if(previous?.isConnected)previous.focus();}};}
 onMount(()=>void load());onDestroy(()=>{alive=false;});
</script>
<section aria-label="Email attachment results">
 <h3>Email attachments · {rows.length} files</h3>
 <p>Search by filename in your mailbox. Person and dates refer to the source email. Signature and inline images are excluded. Contents download only for Preview or Save.</p>
 {#each rows as row (JSON.stringify([row.message.id,row.file.id]))}
 <article><div class="identity"><File size={22}/><div><strong>{row.file.name??'Attachment'}</strong><small>{addressFull(row.message.from)} · {mailDate(row.message)}</small><span>{row.message.subject||'(No subject)'}</span></div></div>
 <div class="actions"><button onclick={()=>onMail(row.message)}><Mail size={16}/>Open email</button>{#if canPreviewAttachment(row.file)}<button disabled={working} onclick={e=>view(row,e.currentTarget)}><Eye size={16}/>Preview</button>{/if}<button disabled={working} onclick={()=>save(row)}><Download size={16}/>Save</button></div></article>
 {/each}
 {#if busy}<p role="status">Looking for email attachments…</p>{:else if !rows.length&&!error}<p>No matching attachments in {checked} checked emails.{more?' More emails remain to check.':''}</p>{/if}
 {#if error}<p role="alert">{error}</p><button onclick={load}>Retry attachment search</button>{:else if more}<button onclick={load} disabled={busy}>Search more email attachments</button>{/if}
 {#if notice}<p role="status">{notice}</p>{/if}
</section>
{#if preview?.pdf}<div class="pdf-layer" role="presentation" onkeydown={e=>e.stopPropagation()}><PdfPreview name={preview.name} base64={preview.pdf} returnFocus={preview.focus} onClose={()=>preview=null} saving={working} onSave={()=>save(preview!.row)}/></div>{:else if preview}
<div class="attachment-overlay" role="presentation" onclick={e=>{if(e.target===e.currentTarget)preview=null}}><div class="attachment-preview" role="dialog" aria-modal="true" aria-label="Search attachment preview" tabindex="-1" use:previewFocus><header><strong>{preview.name}</strong><button aria-label="Close attachment preview" onclick={()=>preview=null}><X size={20}/></button></header>{#if preview.image}<img src={preview.image} alt={preview.name}/>{:else}<pre>{preview.text}</pre>{/if}</div></div>
{/if}
<style>
 .pdf-layer{position:fixed;inset:0;z-index:1200}h3{font-size:14px;margin:22px 0 12px}p,small{color:var(--text-secondary);font-size:13px;line-height:1.5}article{border:1px solid var(--border);border-radius:12px;background:var(--surface-raised);padding:16px;margin:10px 0;display:flex;gap:16px;align-items:center;flex-wrap:wrap}.identity{display:flex;gap:12px;min-width:0;flex:1 1 250px}.identity>div{display:flex;flex-direction:column;gap:6px;min-width:0;overflow-wrap:anywhere}.identity :global(svg){flex-shrink:0;color:var(--accent)}.actions{display:flex;flex-wrap:wrap;gap:8px}button{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--border);border-radius:8px;padding:9px 12px;background:transparent;color:var(--accent);font:inherit;cursor:pointer}button:disabled{opacity:.5;cursor:default}[role=alert]{border-left:4px solid var(--error);padding:12px;background:var(--surface-raised);color:var(--error)}.attachment-overlay{position:fixed;inset:0;z-index:1200;background:#0009;display:grid;place-items:center;padding:24px}.attachment-preview{background:var(--surface-panel);border:1px solid var(--border);border-radius:16px;padding:20px;max-width:90vw;max-height:85vh;overflow:auto}.attachment-preview header{display:flex;justify-content:space-between;gap:20px;align-items:center;margin-bottom:16px}.attachment-preview img{max-width:100%;max-height:65vh;object-fit:contain}.attachment-preview pre{white-space:pre-wrap;overflow-wrap:anywhere}
</style>
