<script lang="ts">
 import {version} from '../../package.json';
 import {feedbackCategories,feedbackDraft,type FeedbackCategory} from './alpha-feedback';
 import type {MailDraft} from './mail-drafts';
 let {connected=false,onDraft}:{connected?:boolean;onDraft:(draft:MailDraft)=>void}=$props();
 let category=$state<FeedbackCategory>('Bug'),summary=$state(''),details=$state('');
 function prepare(){if(!connected||!summary.trim()||!details.trim())return;onDraft(feedbackDraft(version,category,summary,details));}
</script>
<section aria-label="Alpha feedback">
 <h3>Help shape TAUT</h3><p>Version {version}</p>
 <p>Report a bug, suggest an improvement, or tell us what felt confusing. Your feedback goes directly to Jon.</p>
 <form onsubmit={event=>{event.preventDefault();prepare();}}>
 <label>Feedback type<select bind:value={category}>{#each feedbackCategories as option}<option value={option}>{option}</option>{/each}</select></label>
 <label>Summary<input bind:value={summary} maxlength="160" required placeholder="What would you like us to know?"/></label>
 <label>Tell us more<textarea bind:value={details} maxlength="12000" required rows="5" placeholder="What were you trying to do, and what happened?"></textarea></label>
 <p>We’ll open an editable email to jon.ellwood@berkeleycountysc.gov. Review it, add screenshots if helpful, then choose Send. Nothing is sent here. Leave out passwords and private message content.</p>
 <button type="submit" disabled={!connected||!summary.trim()||!details.trim()}>Create feedback email</button>
 {#if !connected}<p>Connect to Microsoft 365 to prepare your feedback email.</p>{/if}
 </form>
</section>
<style>
section{max-width:680px}h3{font-size:20px;margin:0 0 12px}p{font-size:13px;line-height:1.8;color:var(--text-secondary)}form{display:grid;gap:16px}label{display:grid;gap:8px;font-size:14px;font-weight:600}input,select,textarea{box-sizing:border-box;width:100%;font:inherit;font-weight:400;color:var(--text-primary);background:var(--surface-base);border:1px solid var(--border-strong);border-radius:8px;padding:12px}textarea{resize:vertical}button{justify-self:start;font:inherit;font-size:13px;color:var(--accent);padding:12px 16px;border:1px solid var(--accent);border-radius:8px;cursor:pointer}button:disabled{opacity:.5;cursor:default}button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
</style>
