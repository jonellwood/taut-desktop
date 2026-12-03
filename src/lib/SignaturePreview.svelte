<script lang="ts">
 import MessageBody from './MessageBody.svelte';
 import {formatDraft} from './compose-format';
 import {cleanSignatureHtml} from './signature-html';
 import {renderMailHtml,mailHtmlDocument} from './mail-html';
 let {text,html}:{text:string;html?:string}=$props();
 const preview=$derived(html?mailHtmlDocument(renderMailHtml(cleanSignatureHtml(html)).html,{text:'#18252d',background:'#ffffff',border:'#86949b',accent:'#005677'}):'');
</script>
{#if html}<iframe title="Formatted signature preview" sandbox="" referrerpolicy="no-referrer" srcdoc={preview}></iframe><small>Hosted images stay blocked in this preview. Recipients control image downloads.</small>{:else}<MessageBody body={{contentType:'html',content:formatDraft(text).html}}/>{/if}
<style>iframe{width:100%;height:260px;border:1px solid var(--border);border-radius:8px;background:white}small{display:block;color:var(--text-secondary);margin-top:8px}</style>
