<script lang="ts">
 import {onMount} from 'svelte';
 import {X,ChevronLeft,ChevronRight,ZoomIn,ZoomOut,Download} from 'lucide-svelte';
 import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
 import type {PDFDocumentLoadingTask,PDFDocumentProxy,RenderTask} from 'pdfjs-dist';
 let {name,base64,onClose,onSave,returnFocus,saving=false}:{name:string;base64:string;onClose:()=>void;onSave:()=>Promise<string|undefined>;returnFocus?:HTMLElement;saving?:boolean}=$props();
 let canvas:HTMLCanvasElement,viewport:HTMLDivElement;
 let document=$state.raw<PDFDocumentProxy|null>(null),page=$state(1),pages=$state(0),zoom=$state(1),fit=$state(true),width=$state(0),busy=$state(true),error=$state(''),text=$state(''),saveError=$state(''),saveNotice=$state('');
 let loading:PDFDocumentLoadingTask|undefined;
 let renderedScale=1;
 function changeZoom(delta:number){zoom=Math.max(.5,Math.min(3,Math.round(((fit?renderedScale:zoom)+delta)*4)/4));fit=false;}
 onMount(()=>{
  let alive=true;
  const observer=new ResizeObserver(entries=>width=Math.floor(entries[0].contentRect.width));observer.observe(viewport);
  void (async()=>{try{
   if(base64.length>14000000)throw Error('PDF is too large to preview.');
   const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
   if(!new TextDecoder().decode(bytes.subarray(0,1024)).includes('%PDF-'))throw Error('This attachment does not contain a readable PDF.');
   const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');if(!alive)return;
   pdfjs.GlobalWorkerOptions.workerSrc=workerUrl;
   loading=pdfjs.getDocument({data:bytes,useWasm:false,disableFontFace:true,useSystemFonts:true,useWorkerFetch:false,enableXfa:false,isOffscreenCanvasSupported:false,isImageDecoderSupported:false});
   const pdf=await loading.promise;if(!alive)return;document=pdf;pages=pdf.numPages;
  }catch(e){if(alive){busy=false;error=(e as Error)?.name==='PasswordException'?'This PDF is password protected. Save the original to open it in your PDF app.':'This PDF could not be previewed. Save the original to open it in your PDF app.';}}})();
  return ()=>{alive=false;observer.disconnect();void loading?.destroy().catch(()=>{});};
 });
 $effect(()=>{
  const pdf=document,n=page,z=zoom,f=fit,w=width;
  if(!pdf||!canvas||!w)return;
  let cancelled=false,render:RenderTask|undefined;
  busy=true;error='';text='';
  void (async()=>{try{
   const sheet=await pdf.getPage(n);if(cancelled)return;
   const original=sheet.getViewport({scale:1});
   const scale=f?Math.min(2,Math.max(.1,(w-40)/original.width)):z;
   renderedScale=scale;
   const view=sheet.getViewport({scale});
   // Bound the canvas even for unusually large page dimensions and high-DPI displays.
   const ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(16000000/(view.width*view.height)));
   canvas.width=Math.max(1,Math.floor(view.width*ratio));canvas.height=Math.max(1,Math.floor(view.height*ratio));
   canvas.style.width=`${view.width}px`;canvas.style.height=`${view.height}px`;
   render=sheet.render({canvas,viewport:view,transform:[ratio,0,0,ratio,0,0]});await render.promise;
   if(cancelled)return;
   busy=false;
   const content=await sheet.getTextContent();if(!cancelled)text=content.items.map(item=>'str' in item?item.str+('hasEOL' in item&&item.hasEOL?'\n':' '):'').join('').slice(0,100000);
  }catch(e){if(!cancelled&&(e as Error)?.name!=='RenderingCancelledException'){busy=false;error='This page could not be rendered. Try another page or save the original.';}}})();
  return ()=>{cancelled=true;render?.cancel();};
 });
 function modal(node:HTMLElement){
  const previous=returnFocus??window.document.activeElement as HTMLElement|null;
  node.querySelector<HTMLButtonElement>('[aria-label="Close PDF preview"]')?.focus();
  const keys=(event:KeyboardEvent)=>{
   if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onClose();}
   if(event.key==='Tab'){
    const items=Array.from(node.querySelectorAll<HTMLElement>('button:not(:disabled),select,summary,[tabindex="0"]'));
    const index=items.indexOf(window.document.activeElement as HTMLElement);
    if(event.shiftKey&&index<=0){event.preventDefault();items.at(-1)?.focus();}
    else if(!event.shiftKey&&(index===items.length-1||index<0)){event.preventDefault();items[0]?.focus();}
   }
  };node.addEventListener('keydown',keys);return {destroy(){node.removeEventListener('keydown',keys);if(previous?.isConnected)previous.focus();}};
 }
 async function save(){saveError='';saveNotice='';try{saveNotice=await onSave()??'';}catch{saveError='The original could not be saved. Please try again.';}}
</script>
<div class="pdf-backdrop" role="presentation" onclick={e=>{if(e.target===e.currentTarget)onClose();}}>
 <div class="pdf-preview" role="dialog" aria-modal="true" aria-label="PDF attachment preview" tabindex="-1" use:modal>
  <header><div><span class="eyebrow">TAUT / PDF</span><h2>{name}</h2></div><div class="pdf-actions"><button disabled={saving} onclick={save}><Download size={17}/>Save original</button><button aria-label="Close PDF preview" onclick={onClose}><X size={21}/></button></div></header>
  <div class="toolbar" aria-label="PDF controls">
   <div><button aria-label="Previous PDF page" disabled={!document||page<=1} onclick={()=>page--}><ChevronLeft size={18}/></button><span role="status">Page {pages?page:0} of {pages}</span><button aria-label="Next PDF page" disabled={!document||page>=pages} onclick={()=>page++}><ChevronRight size={18}/></button></div>
   <div><button aria-label="Zoom out PDF" disabled={!document||(!fit&&zoom<=.5)} onclick={()=>changeZoom(-.25)}><ZoomOut size={18}/></button><select aria-label="PDF zoom" disabled={!document} value={fit?'fit':String(zoom)} onchange={e=>{fit=e.currentTarget.value==='fit';if(!fit)zoom=Number(e.currentTarget.value);}}><option value="fit">Fit width</option>{#each [.5,.75,1,1.25,1.5,1.75,2,2.25,2.5,2.75,3] as value}<option value={value}>{Math.round(value*100)}%</option>{/each}</select><button aria-label="Zoom in PDF" disabled={!document||(!fit&&zoom>=3)} onclick={()=>changeZoom(.25)}><ZoomIn size={18}/></button></div>
  </div>
  {#if saveNotice}<p class="save-notice" role="status">{saveNotice}</p>{/if}
  {#if saveError}<p class="error" role="alert">{saveError}</p>{/if}
  <div class="pages" bind:this={viewport} tabindex="0" role="document" aria-label="PDF page" aria-busy={busy}>
   {#if busy}<p class="notice" role="status">Loading PDF page…</p>{/if}
   {#if error}<p class="error" role="alert">{error}</p>{/if}
   <canvas bind:this={canvas} aria-hidden="true" class:concealed={!!error||busy}></canvas>
  </div>
  <footer><span>Read-only preview · original file unchanged</span>{#if text}<details><summary>Page text</summary><pre>{text}</pre></details>{/if}</footer>
 </div>
</div>
<style>
 .pdf-backdrop{position:fixed;inset:0;z-index:150;background:#0009;backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:24px}.pdf-preview{width:min(1100px,100%);height:min(900px,calc(100dvh - 48px));display:flex;flex-direction:column;min-height:0;background:var(--surface-panel);border:1px solid var(--border-strong);border-radius:18px;box-shadow:0 24px 80px #0006;color:var(--text-primary);overflow:hidden}header{display:flex;justify-content:space-between;align-items:center;gap:20px;padding:20px 24px;border-bottom:1px solid var(--border)}h2{font-size:19px;margin:6px 0 0;overflow-wrap:anywhere}header>div:first-child{min-width:0}.eyebrow{font-size:10px;letter-spacing:2px;color:var(--accent)}.pdf-actions,.toolbar,.toolbar>div{display:flex;align-items:center;gap:12px}.toolbar{justify-content:space-between;padding:10px 24px;border-bottom:1px solid var(--border);flex-wrap:wrap}button,select{border:1px solid var(--border-strong);border-radius:8px;padding:9px 12px;color:var(--accent);background:var(--surface-base);display:inline-flex;gap:8px;align-items:center;white-space:nowrap}button:disabled{opacity:.4}button:focus-visible,select:focus-visible,summary:focus-visible,.pages:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.toolbar span{font-size:12px;min-width:90px;text-align:center}.pages{flex:1;min-height:0;overflow:auto;padding:20px;background:var(--surface-base);position:relative}canvas{display:block;margin:0 auto;background:white;box-shadow:0 3px 16px #0004}.concealed{display:none}.save-notice{margin:10px 24px;color:var(--accent);font-size:12px}.notice{color:var(--text-secondary)}.error{color:var(--error);padding:12px 16px;border-left:4px solid var(--error);margin:12px;background:var(--surface-raised)}footer{border-top:1px solid var(--border);padding:12px 24px;font-size:11px;color:var(--text-secondary)}summary{cursor:pointer;color:var(--accent);margin-top:8px}pre{white-space:pre-wrap;max-height:120px;overflow:auto;font:inherit;color:var(--text-primary)}@media(max-width:700px){.pdf-backdrop{padding:10px}header{padding:14px;gap:8px}.pdf-actions{gap:6px}button{padding:8px}.toolbar{padding:8px 12px;gap:8px}.pdf-preview{height:calc(100dvh - 20px)}}
</style>
