import {test,expect,signIn,row,alex,blair,message} from './fixtures';
test('short first page exposes older history and polls preserve loaded pages and edits',async({page,graph})=>{
 const next='https://graph.microsoft.com/v1.0/chats/chat-alex/messages?$skiptoken=older';
 const newest={...message('new','Newest only'),createdDateTime:'2026-01-01T12:00:00Z'};
 const older={...message('old','Older conversation'),createdDateTime:'2025-10-22T12:00:00Z'};
 graph.messages['chat-alex']=[newest];graph.messageNext['chat-alex']=next;graph.historyPages[JSON.stringify(['chat-alex',next])]={value:[older,newest]};
 await signIn(page);await page.getByRole('textbox',{name:'Message',exact:true}).fill('Preserve my draft');await expect(page.getByRole('button',{name:'Load older messages',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Load older messages',exact:true}).click();await expect(page.getByRole('region',{name:'Chat messages'})).toContainText('Older conversation');await expect(page.locator('[data-message-id="new"]')).toHaveCount(1);await expect(page.getByRole('button',{name:'Load older messages',exact:true})).toHaveCount(0);
 graph.messages['chat-alex']=[{...newest,body:{content:'Newest edited',contentType:'text'}}];await page.getByRole('button',{name:'Refresh messages',exact:true}).click();await expect(page.getByRole('region',{name:'Chat messages'})).toContainText('Newest edited');await expect(page.getByRole('region',{name:'Chat messages'})).toContainText('Older conversation');await expect(page.getByRole('textbox',{name:'Message',exact:true})).toHaveValue('Preserve my draft');
 await row(page,blair.displayName).click();await expect(page.getByRole('region',{name:'Chat messages'})).not.toContainText('Older conversation');await row(page,alex.displayName).click();await expect(page.getByRole('region',{name:'Chat messages'})).toContainText('Older conversation');expect(graph.writes).toEqual([]);
});
test('failed older page preserves timeline and can be explicitly retried',async({page,graph})=>{
 const next='https://graph.microsoft.com/v1.0/chats/chat-alex/messages?$skiptoken=retry';graph.messages['chat-alex']=[message('new','Current history')];graph.messageNext['chat-alex']=next;await signIn(page);await page.getByRole('button',{name:'Load older messages',exact:true}).click();await expect(page.getByRole('region',{name:'Chat messages'}).getByRole('alert')).toContainText('Older messages could not be loaded');await expect(page.getByRole('region',{name:'Chat messages'})).toContainText('Current history');graph.historyPages[JSON.stringify(['chat-alex',next])]={value:[message('old','Recovered history')]};await page.getByRole('button',{name:'Load older messages',exact:true}).click();await expect(page.getByRole('region',{name:'Chat messages'})).toContainText('Recovered history');expect(graph.writes).toEqual([]);
});

const timeline=()=>Array.from({length:40},(_,i)=>({...message(`scroll-${i}`,`Message ${i} `+'Readable history. '.repeat(12)),createdDateTime:new Date(Date.UTC(2026,0,1,12,i)).toISOString()}));

test('refresh preserves the reader position when new messages append',async({page,graph})=>{
 graph.messages['chat-alex']=timeline();await signIn(page);
 const viewport=page.getByRole('region',{name:'Chat messages'});
 await viewport.evaluate(el=>el.scrollTop=500);
 await expect(page.getByRole('button',{name:/Snap to Now/})).toBeVisible();
 const before=await viewport.evaluate(el=>el.scrollTop);
 graph.messages['chat-alex'].push({...message('appended','New arrival '.repeat(30)),createdDateTime:'2026-01-02T12:00:00Z'});
 await page.getByRole('button',{name:'Refresh messages',exact:true}).click();
 await expect(page.locator('[data-message-id="appended"]')).toHaveCount(1);
 await expect.poll(()=>viewport.evaluate(el=>el.scrollTop)).toBeCloseTo(before,0);
 expect(graph.writes).toEqual([]);
});

test('scrolling during a pending refresh wins and Snap to Now follows the returned messages',async({page,graph})=>{
 graph.messages['chat-alex']=timeline();await signIn(page);
 const viewport=page.getByRole('region',{name:'Chat messages'});
 let release!:()=>void;graph.messagesGate=new Promise<void>(resolve=>release=resolve);
 const calls=graph.calls.filter(c=>c.command==='graph_messages').length;
 await page.getByRole('button',{name:'Refresh messages',exact:true}).click();
 await expect.poll(()=>graph.calls.filter(c=>c.command==='graph_messages').length).toBeGreaterThan(calls);
 await viewport.evaluate(el=>el.scrollTop=650);
 await expect(page.getByRole('button',{name:/Snap to Now/})).toBeVisible();
 graph.messages['chat-alex'].push({...message('delayed','Delayed arrival '.repeat(20)),createdDateTime:'2026-01-02T12:00:00Z'});
 release();await expect(page.locator('[data-message-id="delayed"]')).toHaveCount(1);
 await expect.poll(()=>viewport.evaluate(el=>el.scrollTop)).toBeCloseTo(650,0);
 await page.getByRole('button',{name:/Snap to Now/}).click();
 await expect.poll(()=>viewport.evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop)).toBeLessThan(2);
 graph.messages['chat-alex'].push({...message('after-snap','After snap '.repeat(40)),createdDateTime:'2026-01-03T12:00:00Z'});
 await page.getByRole('button',{name:'Refresh messages',exact:true}).click();
 await expect(page.locator('[data-message-id="after-snap"]')).toHaveCount(1);
 await expect.poll(()=>viewport.evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop)).toBeLessThan(2);
 expect(graph.writes).toEqual([]);
});

test('older pages keep the visible message anchored and late growth follows only at Now',async({page,graph})=>{
 graph.messages['chat-alex']=timeline();graph.messageNext['chat-alex']='older-scroll';
 graph.historyPages[JSON.stringify(['chat-alex','older-scroll'])]={value:Array.from({length:12},(_,i)=>({...message(`older-${i}`,'Older history '.repeat(20)),createdDateTime:new Date(Date.UTC(2025,11,1,12,i)).toISOString()}))};
 await signIn(page);
 const viewport=page.getByRole('region',{name:'Chat messages'});
 await viewport.evaluate(el=>el.scrollTop=500);
 await expect(page.getByRole('button',{name:/Snap to Now/})).toBeVisible();
 const anchor=page.locator('[data-message-id="scroll-3"]');
 const before=(await anchor.boundingBox())!.y;
 // Shared Media requests history without Playwright scrolling the timeline to its top button.
 await page.getByRole('region',{name:'Shared media',exact:true}).getByRole('button',{name:'Look further back',exact:true}).click();
 await expect(page.locator('[data-message-id="older-0"]')).toHaveCount(1);
 await expect.poll(async()=>Math.abs((await anchor.boundingBox())!.y-before)).toBeLessThan(2);
 const top=await viewport.evaluate(el=>el.scrollTop);
 await page.locator('[data-message-id="scroll-39"]').evaluate(el=>el.style.minHeight='600px');
 await page.waitForTimeout(100);
 expect(await viewport.evaluate(el=>el.scrollTop)).toBeCloseTo(top,0);
 await page.getByRole('button',{name:/Snap to Now/}).click();
 await page.locator('[data-message-id="scroll-39"]').evaluate(el=>el.style.minHeight='1000px');
 await expect.poll(()=>viewport.evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop)).toBeLessThan(2);
 expect(graph.writes).toEqual([]);
});

test('Snap to Now during an older read remains at the latest message when it completes',async({page,graph})=>{
 graph.messages['chat-alex']=timeline();graph.messageNext['chat-alex']='older-pending';
 graph.historyPages[JSON.stringify(['chat-alex','older-pending'])]={value:[{...message('pending-old','Old page '.repeat(30)),createdDateTime:'2025-01-01T12:00:00Z'}]};
 await signIn(page);const viewport=page.getByRole('region',{name:'Chat messages'});
 await viewport.evaluate(el=>el.scrollTop=500);
 await expect(page.getByRole('button',{name:/Snap to Now/})).toBeVisible();
 let release!:()=>void;graph.messagesGate=new Promise<void>(resolve=>release=resolve);
 await page.getByRole('region',{name:'Shared media',exact:true}).getByRole('button',{name:'Look further back',exact:true}).click();
 await page.getByRole('button',{name:/Snap to Now/}).click();release();
 await expect(page.locator('[data-message-id="pending-old"]')).toHaveCount(1);
 await expect.poll(()=>viewport.evaluate(el=>el.scrollHeight-el.clientHeight-el.scrollTop)).toBeLessThan(2);
 expect(graph.writes).toEqual([]);
});
