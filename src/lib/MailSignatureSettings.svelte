<script lang="ts">
 import SignaturePreview from './SignaturePreview.svelte';
 import {cleanSignatureHtml} from './signature-html';
 import {untrack} from 'svelte';
 import {readSignature,signatureKey} from './mail-signature';
 let {account}:{account:string}=$props();
 let signature=$state(untrack(()=>readSignature(account))),notice=$state('');
 function paste(event:ClipboardEvent,response=false){const html=event.clipboardData?.getData('text/html');if(!html)return;const clean=cleanSignatureHtml(html);if(!clean)return;event.preventDefault();const template=document.createElement('template');template.innerHTML=clean;const text=(event.clipboardData?.getData('text/plain')||template.content.textContent||'Signature').slice(0,10000);if(response){signature.responseText=text;signature.responseHtml=clean;}else{signature.text=text;signature.html=clean;}}
 function save(){try{localStorage.setItem(signatureKey(account),JSON.stringify(signature));notice='Signature defaults saved. Existing drafts keep their signature.';}catch{notice='Signature could not be saved.';}}
</script>
<section class="signature-preferences" aria-label="Signature preferences">
 <h3>Signature</h3><p>Your sign-off, saved for this account on this device.</p>
 <label>Signature text<textarea aria-label="Saved signature" maxlength="10000" rows="5" bind:value={signature.text} onpaste={(e)=>paste(e)} oninput={()=>signature.html=undefined} placeholder="Your name, role and contact details"></textarea></label>
 <small>Paste from Outlook to preserve tables, fonts, links and hosted HTTPS images. Typing replaces pasted formatting. Embedded or local images need hosted versions.</small>
 <label class="response-option"><input type="checkbox" bind:checked={signature.useResponse}/> Use a different signature for replies and forwards</label>
 {#if signature.useResponse}<label>Reply and forward signature<textarea aria-label="Reply and forward signature" maxlength="10000" rows="4" bind:value={signature.responseText} onpaste={(e)=>paste(e,true)} oninput={()=>signature.responseHtml=undefined}></textarea></label>{#if signature.responseText}<SignaturePreview text={signature.responseText} html={signature.responseHtml}/>{/if}{/if}
 <div class="defaults">{#each [{key:'newMail',label:'New emails'},{key:'replies',label:'Replies'},{key:'forwards',label:'Forwards'}] as item}<div class="default-row"><strong>{item.label}</strong><div class="choices" role="group" aria-label={`${item.label} signature`}><button aria-pressed={signature[item.key as 'newMail'|'replies'|'forwards']} onclick={()=>signature[item.key as 'newMail'|'replies'|'forwards']=true}>Include</button><button aria-pressed={!signature[item.key as 'newMail'|'replies'|'forwards']} onclick={()=>signature[item.key as 'newMail'|'replies'|'forwards']=false}>Omit</button></div></div>{/each}</div>
 {#if signature.text}<div class="preview" aria-label="Saved signature preview"><SignaturePreview text={signature.text} html={signature.html}/></div>{/if}
 <button onclick={save}>Save signature defaults</button><p role="status">{notice}</p>
</section>
<style>
.signature-preferences{border-top:1px solid var(--border);margin-top:24px;padding-top:24px}.signature-preferences h3{margin:0 0 8px}.signature-preferences p,.signature-preferences small{color:var(--text-secondary)}label{display:grid;gap:10px}textarea{box-sizing:border-box;width:100%;padding:14px;border:1px solid var(--border);border-radius:10px;background:var(--surface-panel);color:var(--text-primary);font:inherit;resize:vertical}.response-option{display:flex;align-items:center;gap:10px;margin:20px 0}.defaults{margin:20px 0}.default-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 0;border-bottom:1px solid var(--border)}.choices{display:flex;gap:4px}button{font:inherit;color:var(--text-primary);background:transparent;border:1px solid var(--border);border-radius:8px;padding:8px 14px;cursor:pointer}button[aria-pressed="true"]{background:var(--accent);color:var(--text-on-accent);border-color:var(--accent)}.preview{padding:12px 16px;border-left:3px solid var(--accent);margin:16px 0}
</style>
