<script lang="ts">
 import {CalendarDays,Files,FileSearch,Pin,Bell,X} from 'lucide-svelte';
 import {version} from '../../package.json';
 let {onClose}:{onClose:()=>void}=$props();
 const highlights=[
  {icon:CalendarDays,title:'Your calendars, together.',text:'Bring shared and Team calendars into My view, or Focus on one without losing your place. Switch between Cards and Agenda, and pick dates from the month navigator.'},
  {icon:Files,title:'OneDrive, right here.',text:'Find files with unified search, browse with file-type icons, upload documents, create folders, and share selected items through chat or email.'},
  {icon:FileSearch,title:'A closer look at PDFs.',text:'Read PDFs inside Mail, chat and Files. Turn pages, zoom in, and save the original without leaving your workspace.'},
  {icon:Pin,title:'Mail that stays within reach.',text:'Pin email conversations, filter read and unread, and keep links visible in plain text. Choose whose images load automatically in Mail settings.'},
  {icon:Bell,title:'A little help keeping time.',text:'Meeting reminders have their own TAUT cards, with Snooze, Dismiss and Open meeting. Choose their position and size, then preview them in Settings.'}
 ];
 function open(node:HTMLDialogElement){const previous=document.activeElement as HTMLElement|null;node.showModal();node.querySelector<HTMLButtonElement>('[data-close]')?.focus();return{destroy(){node.close();if(previous?.isConnected)previous.focus({preventScroll:true});}};}
</script>
<dialog use:open aria-label="What’s new in TAUT" oncancel={e=>{e.preventDefault();onClose();}}>
 <header><div><span class="eyebrow">TAUT / WHAT’S NEW · {version}</span><h1>A little more room to work.</h1><p>Your feedback is shaping TAUT. Here’s what’s new in this alpha.</p></div><button data-close aria-label="Close what’s new" onclick={onClose}><X size={20}/></button></header>
 <div class="highlights">{#each highlights as item}<article><span class="icon"><item.icon size={23}/></span><div><h2>{item.title}</h2><p>{item.text}</p></div></article>{/each}
 <p class="connection-note">Shared calendars and chat PDF previews may need a fresh sign-in after your administrator approves the updated permissions. Some Team calendars may remain unavailable.</p></div>
 <footer><span>Find this again in Settings → What’s new.</span><button class="primary" onclick={onClose}>Let’s get back to it</button></footer>
</dialog>
<style>
 dialog{box-sizing:border-box;width:min(760px,calc(100vw - 32px));max-height:calc(100dvh - 32px);margin:auto;padding:0;overflow:hidden;background:var(--surface-panel);color:var(--text-primary);border:1px solid var(--border-strong);border-radius:18px;box-shadow:0 24px 90px #0006}dialog[open]{display:flex;flex-direction:column}dialog::backdrop{background:#0009;backdrop-filter:blur(5px)}header{padding:28px 30px 22px;display:flex;gap:16px;justify-content:space-between;border-bottom:1px solid var(--border);flex-shrink:0}.eyebrow{font-size:10px;letter-spacing:2px;font-weight:700;color:var(--accent)}h1{font-size:28px;line-height:1.2;margin:14px 0 10px}p{font-size:13px;line-height:1.65;color:var(--text-secondary);margin:0}button{font:inherit;cursor:pointer;color:var(--accent);border:1px solid var(--border-strong);background:transparent;border-radius:8px;padding:10px 14px;flex-shrink:0}header button{height:42px;padding:10px;display:grid;place-items:center}.highlights{padding:24px 30px;overflow:auto;min-height:0}article{display:flex;gap:16px;margin-bottom:22px}.icon{display:grid;place-items:center;box-sizing:border-box;width:43px;padding:0;background:var(--accent-soft);color:var(--accent);border-radius:10px;height:43px;flex-shrink:0}h2{font-size:17px;margin:1px 0 5px}.connection-note{padding:14px;border:1px solid var(--border);border-radius:8px;font-size:12px}footer{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:18px 30px;border-top:1px solid var(--border);flex-shrink:0}footer span{font-size:11px;color:var(--text-secondary)}.primary{background:var(--accent);color:var(--text-on-accent);border-color:var(--accent)}button:focus-visible{outline:2px solid var(--accent);outline-offset:3px}@media(max-width:600px){header,.highlights{padding:20px}h1{font-size:23px}footer{padding:16px 20px;flex-wrap:wrap}article{gap:12px}}
</style>
