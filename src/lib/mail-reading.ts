import {safeMessageLink,type ReceivedBody} from './message-body';

// Explicit full-text reading, separate from bounded snippets used elsewhere.
// Inert parsing and iterative traversal retain deeply nested text without
// inserting sender HTML, fetching resources, or exhausting the JS call stack.
export function completeMailText(body:ReceivedBody|undefined,fallback=''):string{
 const content=body?.content??fallback;
 if(!body||body.contentType?.toLowerCase()==='text')return content;
 const template=document.createElement('template');template.innerHTML=content;
 const blocked=new Set('script style iframe frame frameset object embed svg math form input button textarea select option video audio canvas link meta base template noscript head title'.split(' '));
 const blocks=new Set('p div li blockquote pre h1 h2 h3 h4 h5 h6 tr table'.split(' '));
 const parts:string[]=[];
 const stack:{node:Node;after?:string}[]=Array.from(template.content.childNodes).reverse().map(node=>({node}));
 while(stack.length){
  const {node,after}=stack.pop()!;
  if(after!==undefined){parts.push(after);continue;}
  if(node.nodeType===3){parts.push(node.textContent??'');continue;}
  if(node.nodeType!==1)continue;
  const el=node as Element,tag=el.localName.toLowerCase();
  if(blocked.has(tag)||tag==='img')continue;
  if(tag==='br'||tag==='hr'){parts.push('\n');continue;}
  let suffix=blocks.has(tag)?'\n':tag==='td'||tag==='th'?'\t':'';
  if(tag==='a'){const url=safeMessageLink(el.getAttribute('href')??'');if(url&&el.textContent?.trim()!==url)suffix=` (${url})`;}
  if(suffix)stack.push({node,after:suffix});
  const children=el.childNodes;for(let i=children.length-1;i>=0;i--)stack.push({node:children[i]});
 }
 return parts.join('').trim();
}
