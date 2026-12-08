<script lang="ts">
 import {invoke} from '@tauri-apps/api/core';
 let {ownId,permitted,onRefresh,onBusy=()=>{}}:{ownId:string;permitted:boolean;onRefresh:()=>Promise<void>;onBusy?:(busy:boolean)=>void}=$props();
 let status=$state('automatic'),minutes=$state(60),busy=$state(false),error=$state(''),uncertain=$state(false),notice=$state('');
 async function refresh(){busy=true;onBusy(true);try{await onRefresh();uncertain=false;error='';}catch{error='Could not refresh your status. Try again before another change.';}finally{busy=false;onBusy(false);}}
 async function save(){if(!permitted||busy||uncertain)return;busy=true;onBusy(true);error='';notice='';try{const r=await invoke<{status:string;error?:string}>('graph_set_presence',{ownId,status,minutes});uncertain=r.status!=='confirmed';if(uncertain)error=r.error??'Status change was not confirmed. Refresh before trying again.';else notice=status==='automatic'?'Returned to automatic status. Microsoft Teams may take a few minutes to update.':`Status preference saved for ${minutes} minutes. Microsoft Teams may take a few minutes to update.`;try{await onRefresh();}catch{error='Could not refresh the reported status. Your request was already submitted.';}}catch(e){uncertain=true;error=String(e);}finally{busy=false;onBusy(false);}}

</script>
<section aria-label="Your presence" class="own-status">
 <h3>Your presence</h3><p>Set a temporary preference, or return to automatic. Teams needs an active presence session to show you online; TAUT does not force Available at sign-in.</p>
 {#if !permitted}<p>Presence.ReadWrite consent and a fresh sign-in are needed.</p>{/if}
 <label>Status <select aria-label="Status" bind:value={status} disabled={!permitted||busy||uncertain}><option value="available">Available</option><option value="busy">Busy</option><option value="dnd">Do not disturb</option><option value="away">Away</option><option value="brb">Be right back</option><option value="offline">Appear offline</option><option value="automatic">Return to automatic</option></select></label>
 <label>Duration <select aria-label="Duration" bind:value={minutes} disabled={!permitted||busy||uncertain||status==='automatic'}>{#each [15,30,60,120,240] as value}<option value={value}>{value} minutes</option>{/each}</select></label>
 <button class="outline-button" disabled={!permitted||busy||uncertain} onclick={save}>{busy?'Saving…':'Apply status'}</button>
 {#if uncertain}<button class="outline-button" disabled={busy} onclick={refresh}>Refresh before another change</button>{/if}
 {#if error}<p role="alert">{error}</p>{/if}{#if notice}<p role="status">{notice}</p>{/if}
</section>
<style>.own-status{border-top:1px solid var(--border);padding:18px 0}.own-status h3{font-size:14px}.own-status p{font-size:12px;color:var(--text-secondary);line-height:1.6}.own-status label{display:flex;justify-content:space-between;align-items:center;margin:12px 0;font-size:12px}.own-status select{background:var(--surface-panel);color:var(--text-primary);border:1px solid var(--border-strong);padding:10px;border-radius:8px;min-height:42px;max-width:65%}.own-status button{font-size:11px;margin-right:8px}.own-status [role=alert]{color:var(--error)}</style>
