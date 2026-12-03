<script lang="ts">
 import {invoke} from '@tauri-apps/api/core';
 import {onMount} from 'svelte';
 import MailConfirm from './MailConfirm.svelte';
 import {ShieldAlert} from 'lucide-svelte';
 import {openUrl} from '@tauri-apps/plugin-opener';
 import {readSafeSenders,saveSafeSenders,senderAddress,readImageHosts,saveImageHosts} from './mail-safe-senders';
 import {inlineCid} from './mail-images';
 import {mailText,attachmentPreview,type MailAttachment,type MailMessage} from './mail';
 import {safeMessageLink} from './message-body';
 import {renderMailHtml,mailHtmlDocument} from './mail-html';
 import {completeMailText} from './mail-reading';
 let {ownId='',isSent=false,message,defaultPresentation="html",approvedImages={},attachments=[],onPresentation=()=>{}}:{ownId?:string;isSent?:boolean;message:MailMessage;defaultPresentation?:"html"|"plain";approvedImages?:Record<string,string>;attachments?:MailAttachment[];onPresentation?:(plain:boolean)=>void}=$props();
 // A read-state refresh replaces the message object, not the reader's choice.
 let presentation=$state<{id:string;plain:boolean}|null>(null);
 const plain=$derived(presentation?.id===message.id?presentation.plain:defaultPresentation==='plain');
 let revision=$state(0),linkTarget=$state(''),error=$state('');
 $effect(()=>{onPresentation(plain||!isHtml);});
 const isHtml=$derived(message.body?.contentType?.toLowerCase()==='html');
 let external=$state<{id:string;images:Record<string,string>}>({id:'',images:{}}),externalBusy=$state(false),externalError=$state(''),intranetImage=$state('');
 const externalApproved=$derived(external.id===message.id?external.images:{});
 let autoInline=$state<Record<string,string>>({}),hosts=$state<string[]>([]);
 const rendered=$derived(isHtml?renderMailHtml(message.body?.content??'',{...autoInline,...approvedImages,...externalApproved}):null);
 let autoLoaded:Record<string,boolean>={};const attempted=new Set<string>();
 let senders=$state<string[]>([]),senderError=$state(''),trustReview=$state(''),autoVersion=0;
 const messageId=$derived(message.id),source=$derived(message.body?.content??'');
 const sender=$derived(senderAddress(message.from?.emailAddress?.address??''));
 const hostSignature=$derived(hosts.join(','));
 const trusted=$derived(!!sender&&senders.includes(sender));
 let complete=$state<{id:string;text:string;visible:number}|null>(null);
 const full=$derived(complete?.id===message.id?complete:null);
 function readComplete(){complete={id:message.id,text:completeMailText(message.body,message.bodyPreview??''),visible:100000};}
 const plainText=$derived.by(()=>{if(!rendered)return mailText(message);const template=document.createElement('template');template.innerHTML=rendered.html;template.content.querySelectorAll('.blocked-image').forEach(node=>node.remove());return mailText({...message,body:{contentType:'html',content:template.innerHTML}});});
 function readSenders(){try{const prior=hosts;senders=ownId?readSafeSenders(ownId):[];hosts=ownId?readImageHosts(ownId):[];if(prior.join(',')!==hosts.join(','))attempted.clear();if(prior.some(host=>!hosts.includes(host))){autoVersion++;attempted.clear();external={id:external.id,images:{}};autoLoaded={};}senderError='';if(!senders.includes(sender)){autoVersion++;attempted.clear();autoInline={};const images={...external.images};for(const url of Object.keys(autoLoaded))delete images[url];autoLoaded={};external={id:external.id,images};}}catch{senders=[];senderError='Allowed image senders could not be loaded on this device.';}}
 function trustSender(allow:boolean){try{saveSafeSenders(ownId,allow?[...new Set([...senders,sender])]:senders.filter(value=>value!==sender));trustReview='';}catch{senderError='Allowed image senders could not be saved on this device.';}}
 onMount(()=>{readSenders();window.addEventListener('taut-image-senders-changed',readSenders);return ()=>window.removeEventListener('taut-image-senders-changed',readSenders);});
 $effect(()=>{
  const id=messageId,allowed=trusted&&!plain&&isHtml,urls=isHtml?renderMailHtml(source).externalImages.map(image=>image.url):[];
  const allowedHosts=hostSignature.split(',');
  const version=++autoVersion;
  if(!allowed)return;
  // Sequential bounded fetches; private access requires exact host AND sender approval.
  void (async()=>{for(const url of urls){if(version!==autoVersion)return;const key=JSON.stringify([id,url]);if(attempted.has(key))continue;attempted.add(key);try{const image=await invoke<string>('mail_external_image',{url,allowIntranet:allowedHosts.includes(new URL(url).hostname)});if(version!==autoVersion||message.id!==id)return;autoLoaded[url]=true;external={id,images:{...(external.id===id?external.images:{}),[url]:image}};}catch{/* Existing explicit controls remain available for refused images. */}}})();
  return ()=>{autoVersion++;};
 });

 let inlineVersion=0;
 $effect(()=>{const id=messageId,html=source,allowed=trusted&&!plain&&isHtml,inline=attachments.filter(file=>inlineCid(file,html)).slice(0,40);const version=++inlineVersion;if(!allowed)return;void(async()=>{for(const file of inline){if(version!==inlineVersion)return;const key=JSON.stringify([id,file.id]);if(attempted.has(key))continue;attempted.add(key);try{const data=await invoke<{contentType:string;base64:string}>('mail_attachment',{messageId:id,attachmentId:file.id});const preview=attachmentPreview(data);if(version!==inlineVersion)return;if(preview.image)autoInline={...autoInline,[inlineCid(file,html)]:preview.image};}catch{/* Manual preview remains available. */}}})();return ()=>{inlineVersion++;};});

 async function loadExternal(url:string,allowIntranet=false){if(externalBusy)return;const id=message.id;externalBusy=true;externalError='';intranetImage='';try{const image=await invoke<string>('mail_external_image',{url,allowIntranet});if(message.id===id)external={id,images:{...externalApproved,[url]:image}};}catch(e){if(message.id===id){const reason=(e instanceof Error?e.message:String(e)).replace(/^Error: /,'');if(reason==='INTRANET_IMAGE_APPROVAL_REQUIRED'){intranetImage=url;externalError='This image is hosted on a private intranet. Load it only if you recognize this source.';}else{const known=['Invalid image address','Only public HTTPS images on the standard port can be loaded','Image host could not be resolved','Images on local, link-local or special networks are blocked','Image client unavailable','External image could not be loaded','Image server refused the request or requires a redirect. Open the email in Outlook to view it.','External image exceeds 5 MiB','Image download failed','Unsupported image content; only PNG, JPEG, GIF and WebP are allowed'];externalError=known.includes(reason)?reason:'Image could not be loaded. Restart TAUT if it was running before the image loader was added.';}}}finally{externalBusy=false;}}
 function approveHost(url:string){try{saveImageHosts(ownId,[...new Set([...hosts,new URL(url).hostname])]);intranetImage='';}catch{senderError='Image host approval could not be saved.';}}
 function blockExternal(url:string){const images={...externalApproved};delete images[url];external={id:message.id,images};}

 const doc=$derived.by(()=>{revision;const theme=getComputedStyle(document.documentElement);return rendered?mailHtmlDocument(rendered.html,{text:theme.getPropertyValue('--text-primary').trim(),background:theme.getPropertyValue('--surface-raised').trim(),border:theme.getPropertyValue('--border-strong').trim(),accent:theme.getPropertyValue('--accent').trim()}):'';});
 onMount(()=>{const observer=new MutationObserver(()=>revision++);observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-contrast','data-accent','style','class']});return ()=>observer.disconnect();});
 async function openLink(){const url=safeMessageLink(linkTarget);if(!url)return;try{await openUrl(url);linkTarget='';}catch{error='The link could not be opened.';}}
</script>
{#if isHtml&&rendered?.hasContent}<div class="mail-format" role="group" aria-label="Email presentation"><button aria-pressed={!plain} onclick={()=>{complete=null;presentation={id:message.id,plain:false};}}>HTML</button><button aria-pressed={plain} onclick={()=>{complete=null;presentation={id:message.id,plain:true};}}>Plain text</button><small>Unapproved images blocked · numbered links below</small></div>{/if}
{#if ownId&&sender&&!isSent}<div class="sender-trust"><p class="note">{trusted?`Images allowed from ${sender} on this device.`:sender}</p><button onclick={e=>{if(trusted)trustSender(false);else{e.currentTarget.focus();senderError='';trustReview=sender;}}}>{trusted?'Stop allowing images from this sender':'Always allow images from this sender'}</button>{#if senderError&&!trustReview}<p role="alert">{senderError}</p>{/if}</div>{/if}
{#if !isSent&&trustReview&&trustReview===sender}
 <MailConfirm title="Always allow images from this sender?" confirmLabel="Allow sender images" onClose={()=>trustReview=''} onConfirm={()=>{if(trustReview===sender)trustSender(true);}}>
  <p class="trust-address">{trustReview}</p>
  <div class="trust-warning"><ShieldAlert size={23}/><div><strong>Images can reveal when you open an email.</strong><p>Loading hosted images contacts their source. This address does not verify the sender’s identity.</p></div></div>
  <p>Supported inline and public images will load automatically when you open HTML email from this exact address. Intranet images also need an approved host.</p>
  <p class="trust-scope">Saved for this account on this device. You can remove this sender in Settings → Mail.</p>
  {#if senderError}<p class="trust-error" role="alert">{senderError}</p>{/if}
 </MailConfirm>
{/if}
{#if full}<div class="mail-body">{full.text.slice(0,full.visible)}</div><div class="complete-reading" role="status"><strong>{full.visible<full.text.length?"More of this message is available below.":"End of complete message."}</strong><p class="note">Complete text view · formatting and images stay in HTML preview.</p>{#if full.visible<full.text.length}<button onclick={()=>{if(complete)complete={...complete,visible:complete.visible+100000};}}>Show more message</button>{/if}<button onclick={()=>complete=null}>Back to preview</button></div>
{:else if rendered&&!rendered.hasContent}<p class="empty-body">This email has no readable message body. Open in Outlook for meeting or other message details.</p>
{:else if rendered&&!plain}
 <iframe title="Formatted email" sandbox="" referrerpolicy="no-referrer" srcdoc={doc}></iframe>
 {#if rendered.images}<p class="note">{rendered.images} blocked {rendered.images===1?'image':'images'}. External images have separate approval controls below. Attached inline images can be previewed from Attachments.</p>{/if}
 {#if rendered.shortened}<div class="complete-reading"><strong>This HTML preview is shortened.</strong><p class="note">Read the complete text here without opening Outlook.</p><button onclick={readComplete}>Read complete message</button></div>{/if}

{:else}<div class="mail-body">{plainText||'This message has no readable text. Open it in Outlook for the original presentation.'}</div>{/if}
{#if !full&&(plain||!isHtml)&&((message.body?.content?.length??0)>100000||rendered?.shortened)}<div class="complete-reading"><strong>This text preview may be shortened.</strong><button onclick={readComplete}>Read complete message</button></div>{/if}
{#if rendered?.links.length}<details class="mail-disclosure"><summary>Email links ({rendered.links.length})</summary>{#each rendered.links as url,index}<button class="link" onclick={()=>{linkTarget=url;error='';}}><span>[{index+1}]</span> {url}</button>{/each}</details>{/if}
{#if rendered?.externalImages.length}<details class="mail-disclosure external-images"><summary>External images ({rendered.externalImages.length})</summary><p class="note">Loading an image contacts its source and may tell the sender this email was opened. “Load for this email” applies only while this email is open. Allowed sender settings apply to future HTML email too.</p>{#each rendered.externalImages as image(image.url)}<div class="external-image"><span><strong>{image.alt}</strong><small>{image.domain}</small></span>{#if externalApproved[image.url]}<button onclick={()=>blockExternal(image.url)}>Block again</button>{:else}<button disabled={externalBusy} onclick={()=>loadExternal(image.url)}>{externalBusy?'Loading…':'Load for this email'}</button>{/if}</div>{/each}{#if externalError}<p role="alert">{externalError}</p>{/if}{#if intranetImage}<div class="intranet-review"><strong>{new URL(intranetImage).hostname}</strong><p class="note">This request will access your private network for this image only. It sends no Microsoft credentials or cookies.</p>{#if trusted&&ownId}<button onclick={()=>approveHost(intranetImage)}>Always allow this host for allowed senders</button>{/if}<button disabled={externalBusy} onclick={()=>loadExternal(intranetImage,true)}>Load this intranet image</button><button onclick={()=>{intranetImage='';externalError='';}}>Cancel</button></div>{/if}</details>{/if}
{#if linkTarget}<div class="link-review" role="group" aria-label="Review email link"><strong>Open this destination in your browser?</strong><p>{linkTarget}</p><button onclick={openLink}>Open link</button><button onclick={()=>linkTarget=''}>Cancel</button>{#if error}<p role="alert">{error}</p>{/if}</div>{/if}
<style>
.complete-reading{border:1px solid var(--accent-border);border-left:4px solid var(--accent);background:var(--accent-soft);border-radius:8px;padding:14px;margin:12px 0}.complete-reading button{margin:4px 8px 0 0}

.trust-address{font-weight:700;padding:12px 14px;background:var(--accent-soft);border:1px solid var(--accent-border);border-radius:8px;overflow-wrap:anywhere}.trust-warning{display:flex;align-items:flex-start;gap:12px;padding:14px;border:1px solid var(--accent-border);border-left:4px solid var(--accent);border-radius:8px;background:var(--surface-raised)}.trust-warning :global(svg){flex-shrink:0;color:var(--accent);margin-top:2px}.trust-warning p{margin:8px 0 0}.trust-scope{color:var(--text-secondary);font-size:12px}.trust-error{color:var(--error);border-left:4px solid var(--error);padding:10px}

.mail-disclosure{border:1px solid var(--border);border-radius:8px;padding:12px}.external-image{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--border)}.external-image>span{flex:1;min-width:0;overflow-wrap:anywhere}.external-image small{display:block;margin-top:4px}.external-image button{flex:none}

.empty-body{font-size:13px;color:var(--text-secondary);line-height:1.7;margin:12px 0}.mail-format{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:12px 0}button{padding:7px 10px;border:1px solid var(--border);border-radius:6px;color:var(--accent)}button[aria-pressed=true]{background:var(--accent)!important;color:var(--text-on-accent)!important;border-color:var(--accent)!important;font-weight:750;box-shadow:0 0 0 1px var(--accent)}button:focus-visible{outline:2px solid var(--accent);outline-offset:3px}small,.note{font-size:11px;color:var(--text-secondary);line-height:1.6}iframe{display:block;width:100%;height:clamp(260px,48vh,650px);border:1px solid var(--border);border-radius:8px;background:var(--surface-raised)}.mail-body{font-size:14px;line-height:1.8;white-space:pre-wrap;overflow-wrap:anywhere;padding:12px 0 20px}details{margin:12px 0;font-size:12px}summary{cursor:pointer;color:var(--accent)}.link{display:block;text-align:left;width:100%;margin:6px 0;overflow-wrap:anywhere}.link-review{border:1px solid var(--accent-border);padding:14px;border-radius:8px;margin:12px 0;font-size:12px}.link-review p{overflow-wrap:anywhere}.link-review button{margin-right:8px}
</style>
