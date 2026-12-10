import {test,expect,type Page} from './fixtures';
test.use({viewport:{width:402,height:874}});
test.beforeEach(async({page,graph})=>{graph.restoredSession=true;await page.clock.resume();});
const mail=async(page:Page)=>{await page.goto('/');await page.getByRole('button',{name:'Mail',exact:true}).click();await expect(page.locator('.mail-list')).toBeVisible();};
test('phone Mail has full-width list, conversation and message screens with preserved list position',async({page,graph},info)=>{
 const base=graph.mailMessages[0];graph.mailMessages=Array.from({length:20},(_,i)=>({...base,id:'phone-mail-'+i,conversationId:'phone-thread-'+Math.floor(i/2),subject:'Mail topic '+Math.floor(i/2),bodyPreview:'A sample message preview',receivedDateTime:new Date(Date.UTC(2026,10,5,14,i)).toISOString(),body:{contentType:'text',content:'Readable email '+i}}));
 await mail(page);expect((await page.locator('.mail-list').boundingBox())!.width).toBeGreaterThan(390);
 const list=page.locator('.mail-rows');await expect(list.locator('.mail-row')).toHaveCount(10);await list.evaluate(el=>el.scrollTop=200);const top=await list.evaluate(el=>el.scrollTop);
 await list.locator('.mail-row').nth(3).click();await expect(page.locator('.mail-list')).toBeHidden();await expect(page.locator('.mail-thread .mail-message')).toHaveCount(2);await expect(page.locator('.mail-body')).toHaveCount(0);
 await page.screenshot({path:info.outputPath('phone-mail-conversation.png')});const heading=page.locator('.mail-message-heading').first();await heading.click();await expect(page.locator('.mail-body')).toContainText('Readable email');await expect(page.getByRole('button',{name:'Back to email conversation',exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath('phone-mail-message.png')});await page.getByRole('button',{name:'Mail conversation details',exact:true}).click();await expect(page.getByRole('complementary',{name:'Mail conversation details',exact:true})).toBeVisible();await expect(page.locator('.mail-reader')).toBeHidden();
 await page.getByRole('button',{name:'Close mail details',exact:true}).click();await expect(page.locator('.mail-body').first()).toBeVisible();
 await page.getByRole('button',{name:'Back to email conversation',exact:true}).click();await expect(page.locator('.mail-message-content').first()).toBeHidden();
 await page.getByRole('button',{name:'Back to Mail',exact:true}).click();await expect(list).toBeVisible();expect(await list.evaluate(el=>el.scrollTop)).toBeCloseTo(top,0);
 await page.getByRole('button',{name:'New email',exact:true}).click();await page.getByLabel('Email message',{exact:true}).fill('New draft from the mailbox list');await page.getByRole('button',{name:'Back to Mail',exact:true}).click();await expect(list).toBeVisible();
 await page.screenshot({path:info.outputPath('phone-mail-list.png')});expect(graph.writes).toEqual([]);
});
test('phone email draft survives Back and sends only after explicit review confirmation as plain body text',async({page,graph},info)=>{
 await mail(page);await page.getByRole('button',{name:'New email',exact:true}).click();
 await page.getByRole('combobox',{name:'To',exact:true}).fill('alex@example.test');await page.getByLabel('Email subject',{exact:true}).fill('Phone draft');await page.getByLabel('Email message',{exact:true}).fill('**Literal phone text**');
 await expect(page.getByLabel('Message formatting',{exact:true})).toHaveCount(0);await page.getByRole('button',{name:'Back to Mail',exact:true}).click();await expect(page.locator('.mail-list')).toBeVisible();
 await page.getByText('Drafts on this device (1)',{exact:true}).click();await page.locator('.local-drafts .mail-row').click();await expect(page.getByLabel('Email message',{exact:true})).toHaveValue('**Literal phone text**');expect(graph.writes).toEqual([]);
 await page.screenshot({path:info.outputPath('phone-mail-draft.png')});await page.getByRole('button',{name:'Review',exact:true}).click();expect(graph.writes).toEqual([]);
 await page.getByRole('button',{name:'Send email',exact:true}).click();await expect.poll(()=>graph.calls.filter(c=>c.command==='mail_send_new').length).toBe(1);const sent=graph.calls.find(c=>c.command==='mail_send_new')!;expect(sent.args.draft.content).toBe('**Literal phone text**');expect(sent.args.draft.contentType).toBe('Text');await expect(page.locator('.mail-list')).toBeVisible();
});
test('hidden phone Mail readers never automatically mark mail read',async({page,graph})=>{
 await page.addInitScript(()=>localStorage.setItem('taut.mail.read-delay.v1','3'));await mail(page);await page.getByRole('button',{name:'Search and filters',exact:true}).click();await page.getByRole('group',{name:'Filter email read state'}).getByRole('button',{name:'Unread',exact:true}).click();await page.locator('.mail-row').first().click();await page.clock.runFor(4500);expect(graph.calls.filter(c=>c.command==='mail_set_read')).toHaveLength(0);
 await page.locator('.mail-message-heading').first().click();await expect(page.locator('.mail-body')).toBeVisible();await page.getByRole('button',{name:'Back to email conversation',exact:true}).click();await page.clock.runFor(4500);expect(graph.calls.filter(c=>c.command==='mail_set_read')).toHaveLength(0);
 await page.locator('.mail-message-heading').first().click();await page.locator('.mail-read-marker').scrollIntoViewIfNeeded();await page.clock.runFor(4500);await expect.poll(()=>graph.calls.filter(c=>c.command==='mail_set_read').length).toBe(1);await page.getByRole('button',{name:'Back to email conversation',exact:true}).click();await page.getByRole('button',{name:'Back to Mail',exact:true}).click();await expect(page.getByText('No unread conversations in loaded messages.',{exact:true})).toBeVisible();
});
test('phone Calendar agenda, event details and dates/sources preserve context without writes',async({page,graph},info)=>{
 const base=graph.calendarEvents[0];graph.calendarEvents=Array.from({length:14},(_,i)=>({...base,id:'phone-event-'+i,subject:'Phone planning '+i,start:{dateTime:new Date(Date.UTC(2026,0,1,9,i)).toISOString(),timeZone:'UTC'},end:{dateTime:new Date(Date.UTC(2026,0,1,10,i)).toISOString(),timeZone:'UTC'}}));
 await page.goto('/');await page.getByRole('button',{name:'Calendar',exact:true}).click();await expect(page.locator('.agenda')).toBeVisible();await expect(page.locator('.date-panel')).toBeHidden();expect((await page.locator('.agenda').boundingBox())!.width).toBeGreaterThan(390);
 const scroll=page.locator('.agenda-scroll');await expect(page.locator('.event')).toHaveCount(14);await scroll.evaluate(el=>el.scrollTop=200);const top=await scroll.evaluate(el=>el.scrollTop);
 await page.locator('.event').nth(3).click();await expect(page.locator('.event-details')).toBeVisible();await expect(page.locator('.agenda')).toBeHidden();expect((await page.locator('.event-details').boundingBox())!.width).toBeGreaterThan(390);
 await page.screenshot({path:info.outputPath('phone-calendar-event.png')});await page.getByRole('button',{name:'Back to calendar agenda',exact:true}).click();await expect(scroll).toBeVisible();expect(await scroll.evaluate(el=>el.scrollTop)).toBeCloseTo(top,0);
 await page.getByRole('button',{name:'Calendar dates and sources',exact:true}).click();await expect(page.locator('.date-panel')).toBeVisible();await expect(page.locator('.agenda')).toBeHidden();await page.getByRole('button',{name:'Back to calendar agenda',exact:true}).click();expect(await scroll.evaluate(el=>el.scrollTop)).toBeCloseTo(top,0);
 await page.screenshot({path:info.outputPath('phone-calendar-agenda.png')});expect(graph.writes).toEqual([]);
});
test('phone meeting editor and summary stay full-width and keep the local draft',async({page,graph})=>{
 await page.goto('/');await page.getByRole('button',{name:'Calendar',exact:true}).click();await page.getByRole('button',{name:'New meeting',exact:true}).click();await page.getByLabel('Subject',{exact:true}).fill('A phone meeting draft');
 await page.getByRole('button',{name:'Show meeting summary',exact:true}).click();await expect(page.getByRole('complementary',{name:'Meeting summary',exact:true})).toBeVisible();await expect(page.getByRole('region',{name:'New meeting',exact:true})).toBeHidden();
 await page.getByRole('button',{name:'Close meeting summary',exact:true}).click();await expect(page.getByLabel('Subject',{exact:true})).toHaveValue('A phone meeting draft');await page.getByRole('button',{name:'Close editor',exact:true}).click();await expect(page.locator('.agenda')).toBeVisible();
 await page.getByRole('button',{name:'New meeting',exact:true}).click();await expect(page.getByLabel('Subject',{exact:true})).toHaveValue('A phone meeting draft');expect(graph.writes).toEqual([]);
});
test('a late phone Mail body response cannot move the conversation after Back',async({page,graph})=>{
 const base=graph.mailMessages[0];graph.mailMessages=Array.from({length:18},(_,i)=>({...base,id:'late-mail-'+i,receivedDateTime:new Date(Date.UTC(2026,10,5,14,i)).toISOString()}));
 let release!:()=>void;graph.mailBodyGate=new Promise<void>(resolve=>release=resolve);
 await mail(page);await page.locator('.mail-row').first().click();await expect(page.locator('.mail-message')).toHaveCount(18);const thread=page.locator('.mail-thread');await thread.evaluate(el=>el.scrollTop=200);
 await page.locator('.mail-message-heading').nth(2).click();await expect(page.getByText('Loading message…',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Back to email conversation',exact:true}).click();release();
 await expect.poll(()=>graph.calls.filter(c=>c.command==='mail_page'&&c.args.query.collection==='attachments').length).toBeGreaterThan(0);expect(await thread.evaluate(el=>el.scrollTop)).toBeCloseTo(200,0);expect(graph.writes).toEqual([]);
});
for(const state of ['empty','error','consent'])test(`phone Mail ${state} state remains visible and recoverable`,async({page,graph})=>{
 if(state==='empty')graph.mailMessages=[];if(state==='error')graph.mailError='Phone mailbox unavailable';if(state==='consent')graph.mailPermitted=false;
 await mail(page);
 if(state==='empty')await expect(page.getByText('No messages in this folder.',{exact:true})).toBeVisible();
 if(state==='consent')await expect(page.getByRole('button',{name:'Reconnect for Mail',exact:true})).toBeVisible();
 if(state==='error'){await expect(page.getByText('Phone mailbox unavailable')).toBeVisible();graph.mailError='';await page.getByRole('button',{name:'Try again',exact:true}).click();await expect(page.locator('.mail-row').first()).toBeVisible();}
 expect(graph.writes).toEqual([]);
});

test('phone mail blocks Back during send and preserves an unconfirmed draft for explicit recovery',async({page,graph})=>{
 const original=graph.invoke.bind(graph);let release!:()=>void;const gate=new Promise<void>(resolve=>release=resolve);graph.invoke=async(command,args={})=>{if(command==='mail_send_new')await gate;return original(command,args);};graph.mailSendResult={status:'unknown',error:'Demo send result is unconfirmed'};
 await mail(page);await page.getByRole('button',{name:'New email',exact:true}).click();await page.getByRole('combobox',{name:'To',exact:true}).fill('alex@example.test');await page.getByLabel('Email subject',{exact:true}).fill('Unconfirmed phone draft');await page.getByLabel('Email message',{exact:true}).fill('Keep this draft');
 await page.getByRole('button',{name:'Review',exact:true}).click();await page.getByRole('button',{name:'Send email',exact:true}).click();await expect(page.getByRole('button',{name:'Back to Mail',exact:true})).toBeDisabled();release();
 await expect(page.getByRole('alert')).toContainText('Demo send result is unconfirmed');await page.getByRole('button',{name:'Back to Mail',exact:true}).click();await page.getByText('Drafts on this device (1)',{exact:true}).click();await page.locator('.local-drafts .mail-row').click();await expect(page.getByLabel('Email message',{exact:true})).toHaveValue('Keep this draft');await expect(page.getByRole('button',{name:'Review',exact:true})).toBeDisabled();expect(graph.calls.filter(c=>c.command==='mail_send_new')).toHaveLength(1);
});

test('phone Mail prioritizes rows and keeps search/filter controls on demand',async({page,graph},info)=>{
 await mail(page);
 const toggle=page.getByRole('button',{name:'Search and filters',exact:true});
 await expect(toggle).toHaveAttribute('aria-expanded','false');await expect(page.getByRole('textbox',{name:'Search mailbox',exact:true})).toBeHidden();
 const buttons=['New email','Inbox','Sent'];const boxes=await Promise.all(buttons.map(name=>page.getByRole('button',{name,exact:true}).boundingBox()));
 expect(Math.max(...boxes.map(b=>b!.y))-Math.min(...boxes.map(b=>b!.y))).toBeLessThan(3);
 const list=(await page.locator('.mail-list').boundingBox())!,rows=(await page.locator('.mail-rows').boundingBox())!;
 expect(rows.height/list.height).toBeGreaterThan(.60);
 await page.screenshot({path:info.outputPath('compact-phone-mail.png')});
 await toggle.click();await expect(page.getByRole('textbox',{name:'Search mailbox',exact:true})).toBeFocused();
 await page.getByRole('group',{name:'Filter email read state'}).getByRole('button',{name:'Unread',exact:true}).click();
 await page.getByRole('button',{name:'Done',exact:true}).click();await expect(toggle).toBeFocused();await expect(page.locator('.mail-list-heading')).toContainText('Unread');
 await toggle.click();await page.getByRole('textbox',{name:'Search mailbox',exact:true}).fill('Project');await page.getByRole('button',{name:'Search mail',exact:true}).click();
 await page.keyboard.press('Escape');await expect(toggle).toHaveAttribute('aria-expanded','false');await expect(page.locator('.mail-search-hint')).toContainText('Project');
 await toggle.click();await expect(page.getByRole('textbox',{name:'Search mailbox',exact:true})).toHaveValue('Project');await expect(page.getByRole('button',{name:'Unread',exact:true})).toHaveAttribute('aria-pressed','true');expect(graph.writes).toEqual([]);
});

test('phone People has a compact header and aligned directory inputs',async({page,graph},info)=>{
 await page.goto('/');await page.getByRole('button',{name:'People',exact:true}).click();
 const directory=page.getByRole('region',{name:'People directory'});
 expect((await directory.locator('header').first().boundingBox())!.height).toBeLessThan(85);
 const fields=[directory.locator('.search-field'),directory.getByRole('combobox',{name:'Sort people',exact:true}),directory.getByRole('combobox',{name:'Department',exact:true})];
 const boxes=await Promise.all(fields.map(f=>f.boundingBox()));for(const box of boxes){expect(Math.abs(box!.x-boxes[0]!.x)).toBeLessThan(2);expect(Math.abs(box!.width-boxes[0]!.width)).toBeLessThan(2);}
 await expect(directory.getByRole('button',{name:/Alex Example/}).first()).toBeVisible();
 await page.screenshot({path:info.outputPath('compact-phone-people.png')});
 await directory.getByLabel('Find a coworker',{exact:true}).fill('Alex');await directory.getByRole('button',{name:'Search',exact:true}).click();await directory.getByRole('button',{name:/Alex Example/}).first().click();expect(graph.writes).toEqual([]);
});
