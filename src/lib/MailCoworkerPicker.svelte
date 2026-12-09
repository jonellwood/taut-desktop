<script lang="ts">
 import {invoke} from '@tauri-apps/api/core';
 import {onDestroy} from 'svelte';
 import {directoryRows,type Coworker} from './people';
 let {target,onAdd,onClose}:{target:'to'|'cc'|'bcc';onAdd:(target:'to'|'cc'|'bcc',email:string)=>void;onClose:()=>void}=$props();
 let destination=$state<'to'|'cc'|'bcc'>('to'),query=$state(''),rows=$state<Coworker[]>([]),busy=$state(false),notice=$state('');
 let serial=0;
 function open(node:HTMLDialogElement){destination=target;const previous=document.activeElement as HTMLElement|null;node.showModal();node.querySelector<HTMLInputElement>('input')?.focus();return{destroy(){node.close();if(previous?.isConnected)previous.focus({preventScroll:true});}};}
 function changed(){serial++;busy=false;rows=[];notice='';}
 async function search(){if(busy||query.trim().length<2)return;const n=++serial;busy=true;notice='';rows=[];
  try{const result=await invoke<{value:Coworker[]}>('graph_search_users',{query:query.trim()});if(n===serial){rows=directoryRows(result.value).filter(person=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(person.mail||person.userPrincipalName||''));if(!rows.length)notice='No matching coworkers. You can enter a full email address in the composer.';}}
  catch{if(n===serial)notice='Coworker search unavailable. You can enter a full email address in the composer.';}
  finally{if(n===serial)busy=false;}
 }
 onDestroy(()=>serial++);
</script>
<dialog use:open aria-label="Find a coworker" oncancel={e=>{e.preventDefault();onClose();}}>
 <header><h2>Find a coworker</h2><button type="button" onclick={onClose}>Close</button></header>
 <form onsubmit={e=>{e.preventDefault();void search();}}>
 <label>Add coworker to<select aria-label="Add coworker to" bind:value={destination}><option value="to">To</option><option value="cc">Cc</option><option value="bcc">Bcc</option></select></label>
 <label>Name or email<input aria-label="Find email recipient" bind:value={query} oninput={changed} maxlength="80"/></label>
 <button type="submit" disabled={busy||query.trim().length<2}>Search people</button>
 </form>
 <div class="results">
 {#if busy||notice}<p role="status">{busy?'Searching coworkers…':notice}</p>{/if}
 {#each rows as person(person.id)}<button type="button" class="person" aria-label={`${person.displayName} · ${person.mail||person.userPrincipalName}`} onclick={()=>{onAdd(destination,person.mail||person.userPrincipalName!);onClose();}}><strong>{person.displayName}</strong><span> · {person.mail||person.userPrincipalName}</span></button>{/each}
 </div>
</dialog>
<style>
dialog{position:fixed;inset:0;margin:auto;box-sizing:border-box;width:min(540px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;padding:24px;background:var(--surface-panel);color:var(--text-primary);border:1px solid var(--border-strong);border-radius:14px;box-shadow:0 20px 70px #0006}dialog::backdrop{background:#0008}header{display:flex;justify-content:space-between;align-items:center;gap:16px}h2{font-size:21px;margin:0}form{display:grid;gap:12px;margin-top:20px}label{display:grid;gap:6px;font-size:13px;color:var(--text-secondary)}input,select,button{font:inherit;color:var(--text-primary);background:var(--surface-base);border:1px solid var(--border-strong);border-radius:8px;padding:10px}button{cursor:pointer;color:var(--accent)}button:disabled{opacity:.5}.results{min-height:120px;max-height:300px;overflow:auto;margin-top:16px}.person{display:block;width:100%;text-align:left;margin:8px 0;overflow-wrap:anywhere}span{font-size:12px;color:var(--text-secondary)}input:focus-visible,select:focus-visible,button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
</style>
