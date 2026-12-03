// Preserve email table layout without retaining active or hidden document content.
export function cleanSignatureHtml(source:string):string {
 const root=document.createElement('template');root.innerHTML=source.slice(0,50000);
 const allowed=new Set('table tbody thead tfoot tr td th div p span br strong b em i u a img hr'.split(' '));
 const walk=(node:Node,depth=0):string=>{
  if(depth>30)return '';if(node.nodeType===3)return (node.textContent??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  if(!(node instanceof Element))return '';const tag=node.tagName.toLowerCase();
  if(['script','style','iframe','object','svg','form','template','head'].includes(tag))return '';
  const children=()=>Array.from(node.childNodes).map(n=>walk(n,depth+1)).join('');if(!allowed.has(tag))return children();
  const out=root.content.ownerDocument.createElement(tag);
  for(const key of ['width','height','colspan','rowspan','cellpadding','cellspacing','border']){const v=node.getAttribute(key);if(v&&/^\d{1,4}$/.test(v))out.setAttribute(key,v);}
  const align=node.getAttribute('valign');if(align&&['top','middle','bottom'].includes(align))out.setAttribute('valign',align);
  if(tag==='a'||tag==='img'){const key=tag==='a'?'href':'src';try{const url=new URL(node.getAttribute(key)??'');if(url.username||url.password||!(url.protocol==='https:'||(tag==='a'&&url.protocol==='mailto:')))return tag==='img'?'':children();out.setAttribute(key,url.href);}catch{return tag==='img'?'':children();}}
  if(tag==='img')out.setAttribute('alt',(node.getAttribute('alt')??'').slice(0,200));
  const style=(node as HTMLElement).style;for(const key of ['color','background-color','font-family','font-size','font-weight','font-style','line-height','text-align','text-decoration','vertical-align','border-collapse','border-spacing','padding','padding-top','padding-right','padding-bottom','padding-left','margin','margin-top','margin-bottom','width','height','max-width']){const v=style?.getPropertyValue(key);if(v&&v.length<200&&!/url|expression|var\(|[<>]/i.test(v))out.style.setProperty(key,v);}
  out.innerHTML=children();return out.outerHTML;
 };return Array.from(root.content.childNodes).map(n=>walk(n)).join('');
}
