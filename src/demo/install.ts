import {createDemo,type Scenario} from './data';
import {version} from '../../package.json';
export function installDemo(){
 const saved=localStorage.getItem('taut-demo-scenario');
 const scenario:Scenario=saved==='empty'||saved==='error'?saved:'populated';
 const graph=createDemo(scenario);
 const invoke=graph.invoke.bind(graph);
 const internals=(window as unknown as {__TAURI_INTERNALS__?:{invoke:unknown}}).__TAURI_INTERNALS__;
 const demoInvoke=async(command:string,args:Record<string,any>={})=>{
  if(command==='people_page'&&scenario==='empty')return {value:[],next:null};
  if(command==='restore_session')return {restored:graph.restoredSession,saved:false,notice:graph.persistenceNotice};
  if(command==='sign_in'){graph.restoredSession=true;return null;}
  if(command==='plugin:opener|open_url')throw Error('Demo only: external links are disabled.');
  if(command==='files_open'||command==='files_download'||command==='mail_save_attachment'||command==='desk_save_copy')throw Error('Demo only: native file export and external opening are disabled.');
  return structuredClone(await invoke(command,args));
 };
 // Intercept every IPC request before mounting Svelte. Never fall back to native IPC.
 if(internals)internals.invoke=demoInvoke;
 else Object.defineProperty(window,'__TAURI_INTERNALS__',{value:{invoke:demoInvoke}});
 localStorage.setItem('taut-whats-new-seen',version);
 document.documentElement.classList.add('demo-build');
 document.title='TAUT Demo';
 const bar=document.createElement('aside');bar.className='demo-banner';bar.setAttribute('aria-label','Demo controls');
 const label=document.createElement('span');label.textContent='DEMO · Fictional data · No Microsoft connection';
 const select=document.createElement('select');select.setAttribute('aria-label','Demo scenario');
 for(const [value,text] of [['populated','Populated'],['empty','Empty'],['error','Errors']]){const option=document.createElement('option');option.value=value;option.textContent=text;select.append(option);}
 select.value=scenario;select.onchange=()=>{localStorage.setItem('taut-demo-scenario',select.value);location.reload();};
 const reset=document.createElement('button');reset.textContent='Reset';reset.setAttribute('aria-label','Reset demo data');reset.onclick=()=>location.reload();
 bar.append(label,select,reset);document.body.prepend(bar);
}
