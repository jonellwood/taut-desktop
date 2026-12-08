<script lang="ts">
 import {onMount} from 'svelte';
 import OwnStatus from './OwnStatus.svelte';
 let {ownId,name,label,color,permitted,onRefresh,onClose}:{ownId:string;name:string;label:string;color:string;permitted:boolean;onRefresh:()=>Promise<void>;onClose:()=>void}=$props();
 let dialog:HTMLDialogElement;
 let busy=$state(false);
 onMount(()=>{dialog.showModal();return()=>dialog.close();});
 function close(){if(busy)return;dialog.close();onClose();}
</script>
<dialog onkeydown={event=>{event.stopPropagation();if(event.key==='Escape'){event.preventDefault();close();}}} bind:this={dialog} oncancel={event=>{event.preventDefault();close();}} aria-labelledby="profile-status-title">
 <header><div><p class="eyebrow">YOUR SPACE. YOUR PACE.</p><h2 id="profile-status-title">{name}</h2><p class="current"><i style:background={color}></i>{label}<span> · Reported by Microsoft 365</span></p></div><button class="close" aria-label="Close your status" disabled={busy} onclick={close}>×</button></header>
 <OwnStatus {ownId} {permitted} {onRefresh} onBusy={value=>busy=value}/>
</dialog>
<style>
 dialog{position:fixed;inset:auto auto 28px 24px;margin:0;width:min(420px,calc(100vw - 48px));max-height:calc(100dvh - 56px);overflow:auto;box-sizing:border-box;padding:24px;border:1px solid var(--border-strong);border-radius:18px;background:var(--surface-panel);color:var(--text-primary);box-shadow:0 16px 64px #0006}dialog::backdrop{background:#0005}header{display:flex;align-items:flex-start;gap:16px;justify-content:space-between}h2{font-size:22px;margin:8px 0;overflow-wrap:anywhere}.eyebrow{font-size:10px;letter-spacing:2px;color:var(--accent);margin:0}.current{font-size:13px;line-height:1.6}.current i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:8px}.current span{color:var(--text-secondary)}.close{background:transparent;border:0;color:var(--text-secondary);font-size:28px;cursor:pointer;padding:0 6px}
</style>
