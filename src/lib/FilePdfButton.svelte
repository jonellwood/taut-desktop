<script lang="ts">
 import {invoke} from '@tauri-apps/api/core';
 import {onDestroy} from 'svelte';
 import {FileSearch} from 'lucide-svelte';
 import PdfPreview from './PdfPreview.svelte';
 let {ownId,itemId,chatId,messageId,reference,name}:{ownId:string;itemId?:string;chatId?:string;messageId?:string;reference?:string;name:string}=$props();
 let busy=$state(false),saving=$state(false),error=$state('');
 let preview=$state<{name:string;base64:string;trigger:HTMLElement}|null>(null);
 let serial=0,alive=true;
 let identity=$derived(JSON.stringify([ownId,itemId,chatId,messageId,reference]));
 $effect(()=>{identity;serial++;preview=null;busy=false;error='';});
 onDestroy(()=>{alive=false;serial++;});
 function portal(node:HTMLElement){document.body.append(node);queueMicrotask(()=>{if(node.isConnected)node.querySelector<HTMLButtonElement>('[aria-label="Close PDF preview"]')?.focus();});return {destroy:()=>node.remove()};}
 function args(save=false){return {ownId,itemId:itemId??null,chatId:chatId??null,messageId:messageId??null,reference:reference??null,save};}
 async function open(trigger:HTMLElement){if(busy)return;trigger.focus();const request=++serial,key=identity;busy=true;error='';try{const data=await invoke<{name:string;base64:string}>('file_pdf',args());if(alive&&request===serial&&key===identity)preview={...data,trigger};}catch(e){if(alive&&request===serial)error=String(e);}finally{if(alive&&request===serial)busy=false;}}
 async function save(){saving=true;try{const data=await invoke<{saved:boolean}>('file_pdf',args(true));return data.saved?'PDF saved.':'Save cancelled.';}finally{saving=false;}}
</script>
<button type="button" class="pdf-file-button" aria-label={`Preview ${name}`} title={`Preview ${name}`} disabled={busy} onclick={event=>open(event.currentTarget)}><FileSearch size={15}/><span>{busy?'Loading…':'Preview'}</span></button>
{#if error}<p class="pdf-file-error" role="alert">{error}</p>{/if}
{#if preview}<div use:portal><PdfPreview name={preview.name} base64={preview.base64} returnFocus={preview.trigger} {saving} onSave={save} onClose={()=>preview=null}/></div>{/if}
<style>
.pdf-file-button{display:inline-flex;align-items:center;gap:5px;padding:6px;border:1px solid var(--border);border-radius:5px;color:var(--accent);font:inherit;font-size:11px;cursor:pointer}.pdf-file-button:hover{border-color:var(--accent)}.pdf-file-button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.pdf-file-button:disabled{opacity:.5;cursor:default}.pdf-file-error{font-size:12px;color:var(--error);max-width:280px;overflow-wrap:anywhere}
</style>
