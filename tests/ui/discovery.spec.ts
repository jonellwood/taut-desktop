import {test,expect,signIn,message,alex,me} from './fixtures';
test('unified search finds chat and mail without writes and preserves the chat draft',async({page,graph})=>{
 await signIn(page);await page.getByRole('textbox',{name:'Message',exact:true}).fill('Keep this draft');
 await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('Alex');await dialog.getByRole('button',{name:'Search',exact:true}).click();
 await expect(dialog.getByRole('heading',{name:/Chats/})).toBeVisible();
 await expect(dialog.locator('.result').filter({hasText:'CHAT ·'}).first()).toBeVisible();
 await dialog.getByRole('button',{name:'Close unified search'}).click();
 await expect(page.getByRole('textbox',{name:'Message',exact:true})).toHaveValue('Keep this draft');
 await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('project');await dialog.getByRole('button',{name:'Search',exact:true}).click();
 await dialog.locator('.result').filter({hasText:'MAIL ·'}).first().click();
 await expect(page.locator('.mail-body')).toContainText('Let me know what you think.');expect(graph.writes).toEqual([]);
});
test('mail permission failure leaves local chat search usable and Escape closes search',async({page,graph})=>{
 await signIn(page);graph.mailPermitted=false;await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('Alex');await dialog.getByRole('button',{name:'Search',exact:true}).click();
 await expect(dialog.getByRole('alert').first()).toContainText('Mail.Read');await expect(dialog.locator('.result').first()).toBeVisible();
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);expect(graph.writes).toEqual([]);
});

test('person and date filters narrow mail and Calendar opens the original event without writes',async({page,graph})=>{
 graph.mailMessages[0].receivedDateTime='2026-11-12T15:00:00Z';
 graph.mailMessages[0].from={emailAddress:{name:'Alex Example',address:'alex@example.test'}};
 await signIn(page);await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('project');
 await dialog.getByLabel('Person or sender').fill('Alex');await dialog.getByLabel('Search from date').fill('2026-11-01');await dialog.getByLabel('Search through date').fill('2026-11-30');
 await dialog.getByRole('button',{name:'Search',exact:true}).click();await expect(dialog.locator('.result').filter({hasText:'MAIL ·'})).toHaveCount(1);
 await dialog.getByLabel('Search result type').selectOption('calendar');await expect(dialog.getByRole('button',{name:/CALENDAR ·/})).toContainText('Project planning');
 await dialog.getByRole('button',{name:/CALENDAR ·/}).click();await expect(dialog).toHaveCount(0);await expect(page.getByRole('heading',{name:'Project planning',exact:true})).toBeVisible();expect(graph.writes).toEqual([]);
});
test('long results stay below controls and within a short viewport; Calendar range errors preserve other results',async({page,graph},info)=>{
 await page.setViewportSize({width:1000,height:650});graph.fileRows=Array.from({length:35},(_,i)=>({...graph.fileRows[0],id:'file-'+i,name:'Project '+i+'.pdf'}));
 await signIn(page);await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('project');await dialog.getByLabel('Search from date').fill('2026-01-01');await dialog.getByLabel('Search through date').fill('2026-12-31');await dialog.getByRole('button',{name:'Search',exact:true}).click();
 await expect(dialog).toContainText('Choose a Calendar range of up to 31 days');await expect(dialog.locator('.result').filter({hasText:'MAIL ·'})).toBeVisible();
 const bounds=await dialog.boundingBox();expect(bounds!.y).toBeGreaterThanOrEqual(0);expect(bounds!.y+bounds!.height).toBeLessThanOrEqual(650);
 const list=dialog.locator('.results'),form=dialog.locator('form');const before=await form.boundingBox();await list.evaluate(el=>el.scrollTop=el.scrollHeight);expect(await form.boundingBox()).toEqual(before);expect((await list.boundingBox())!.y).toBeGreaterThanOrEqual(before!.y+before!.height);
 await page.screenshot({path:info.outputPath('search-bounds.png')});await dialog.getByRole('button',{name:'Close unified search'}).click();expect(graph.writes).toEqual([]);
});

test('filtered search checks later pages and name separators; controls have matching heights',async({page,graph})=>{
 const first={...graph.mailMessages[0],id:'first',from:{emailAddress:{name:'Taylor James',address:'taylor@example.test'}},receivedDateTime:'2026-11-20T15:00:00Z'};
 graph.mailPages.first={value:[first],next:'next-match'};
 graph.mailPages['next-match']={value:[{...first,id:'later',conversationId:'later',subject:'Employee update',from:{emailAddress:{name:'Jerri Christmas',address:'jerri@example.test'}}}],next:null};
 await signIn(page);await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('Employee');
 await dialog.getByLabel('Person or sender').fill('Jerri.Christmas');await dialog.getByLabel('Search from date').fill('2026-11-17');await dialog.getByLabel('Search through date').fill('2026-12-02');
 await dialog.getByRole('button',{name:'Search',exact:true}).click();await expect(dialog.locator('.result').filter({hasText:'MAIL ·'})).toContainText('Employee update');
 const heights=await dialog.locator('.filters input,.filters select').evaluateAll(elements=>elements.map(el=>el.getBoundingClientRect().height));
 expect(new Set(heights).size).toBe(1);expect(heights[0]).toBe(40);expect(graph.writes).toEqual([]);
});

test('filtered scans stop at five pages and preserve a continuation when none match',async({page,graph})=>{
 const message={...graph.mailMessages[0],from:{emailAddress:{name:'Taylor',address:'taylor@example.test'}}};
 graph.mailPages.first={value:[{...message,id:'scan-0'}],next:'scan-1'};
 for(let i=1;i<=5;i++)graph.mailPages['scan-'+i]={value:[{...message,id:'scan-'+i}],next:i===5?null:'scan-'+(i+1)};
 await signIn(page);await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('Employee');await dialog.getByLabel('Person or sender').fill('Jerri');await dialog.getByRole('button',{name:'Search',exact:true}).click();
 await expect(dialog).toContainText('No matches in 5 checked messages. More mailbox results are available below.');
 await dialog.getByRole('button',{name:'Load more mail results'}).click();await expect(dialog).toContainText('No matches in 6 checked messages.');await expect(dialog.getByRole('button',{name:'Load more mail results'})).toHaveCount(0);expect(graph.writes).toEqual([]);
});

test('shared Calendar search finds hidden calendars, survives a denied source and opens view-only details',async({page,graph})=>{
 graph.calendarSources=[{id:'shared',name:'IT shared',isSharedWithMe:true}];
 graph.calendarGroups=[{id:'group:denied',name:'Unavailable team',kind:'group'}];graph.calendarSourceErrors['group:denied']='Calendar events unavailable (HTTP 403)';
 graph.calendarSourceRows.shared=[{...graph.calendarEvents[0],id:'event-1',subject:'Employee Appreciation event- Assembly room',organizer:{emailAddress:{name:'Jerri Christmas',address:'jerri.christmas@example.test'}}}];
 await signIn(page);await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('Employee');await dialog.getByLabel('Person or sender').fill('Jerri.Christmas');await dialog.getByLabel('Search from date').fill('2026-11-01');await dialog.getByLabel('Search through date').fill('2026-11-30');await dialog.getByRole('button',{name:'Search',exact:true}).click();
 const result=dialog.getByRole('button',{name:/CALENDAR · IT shared/});await expect(result).toContainText('Employee Appreciation');await expect(dialog.getByText('Calendars not searched · 1')).toBeVisible();await expect(dialog.getByRole('button',{name:'Retry Unavailable team'})).toBeHidden();await dialog.getByText('Calendars not searched · 1').click();await expect(dialog.getByRole('button',{name:'Retry Unavailable team'})).toBeVisible();await expect(dialog).toContainText('Microsoft denied access to these Team group calendars.');
 const primaryReads=graph.calls.filter(call=>call.command==='calendar_event').length;
 await result.click();await expect(page.locator('.event-details')).toContainText('Employee Appreciation');await expect(page.locator('.event-details')).toContainText('IT shared');await expect(page.locator('.event-details')).toContainText('View only in TAUT');await expect(page.getByRole('button',{name:'Edit meeting',exact:true})).toHaveCount(0);
 expect(graph.calls.filter(call=>call.command==='calendar_event')).toHaveLength(primaryReads);expect(graph.writes).toEqual([]);
});

test('calendar results keep source identities and never fall back to the primary event on shared access failure',async({page,graph})=>{
 graph.calendarSources=[{id:'shared',name:'IT shared',isSharedWithMe:true}];
 graph.calendarSourceRows.shared=[{...graph.calendarEvents[0],subject:'Project shared'}];
 await signIn(page);await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('Project');await dialog.getByLabel('Search from date').fill('2026-11-01');await dialog.getByLabel('Search through date').fill('2026-11-30');await dialog.getByRole('button',{name:'Search',exact:true}).click();
 await expect(dialog.getByRole('button',{name:/CALENDAR ·/})).toHaveCount(2);
 graph.calendarSourceErrors.shared='Shared access lost (HTTP 403)';const reads=graph.calls.filter(call=>call.command==='calendar_event').length;
 await dialog.getByRole('button',{name:/CALENDAR · IT shared/}).click();await expect(page.locator('.agenda')).toContainText('Shared access lost (HTTP 403)');await expect(page.locator('.event-details')).toHaveCount(0);expect(graph.calls.filter(call=>call.command==='calendar_event')).toHaveLength(reads);expect(graph.writes).toEqual([]);
});

test('channel search opens a verified original thread and preserves chat drafts without writes',async({page,graph})=>{
 graph.channelSearchPages[0]={value:[{target:{teamId:'team-dev',channelId:'general',rootId:'post-1',messageId:'reply-1'},subject:'Project reply',summary:'<c0>project</c0> <script>bad()</script> update',date:'2026-11-03T12:01:00Z',sender:'Alex Example',address:'alex@example.test'}],next:null,checked:1,unavailable:0,limited:false};
 await signIn(page);await page.getByRole('textbox',{name:'Message',exact:true}).fill('Keep my draft');
 await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('project');await dialog.getByRole('button',{name:'Search',exact:true}).click();
 const result=dialog.locator('.result').filter({hasText:'CHANNEL ·'});await expect(result).toContainText('IT Development / General');await expect(result).toContainText('project update');await expect(result).not.toContainText('bad()');
 await result.click();await expect(page.getByRole('heading',{name:'General',exact:true})).toBeVisible();await expect(page.getByRole('complementary',{name:'Channel thread'})).toContainText('Ready for the next step.');await page.getByRole('button',{name:'Chats',exact:true}).click();await expect(page.getByRole('textbox',{name:'Message',exact:true})).toHaveValue('Keep my draft');expect(graph.writes).toEqual([]);
});

test('channel search paging, filters and access failures remain independent',async({page,graph})=>{
 const row={target:{teamId:'team-dev',channelId:'general',rootId:'post-1',messageId:'post-1'},subject:'Project',summary:'Project update',date:'2026-11-03T12:00:00Z',sender:'Alex Example',address:'alex@example.test'};
 for(let i=0;i<5;i++)graph.channelSearchPages[i*25]={value:[],next:(i+1)*25,checked:25,unavailable:0,limited:false};
 graph.channelSearchPages[125]={value:[row],next:null,checked:1,unavailable:0,limited:false};
 await signIn(page);await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('project');await dialog.getByLabel('Person or sender').fill('Alex.Example');await dialog.getByRole('button',{name:'Search',exact:true}).click();
 await expect(dialog).toContainText('No channel matches in 125 checked Teams search hits.');await dialog.getByRole('button',{name:'Load more channel results'}).click();await expect(dialog.locator('.result').filter({hasText:'CHANNEL ·'})).toHaveCount(1);
 graph.channelOpenError='Channel result unavailable (HTTP 403). Access may have changed.';await dialog.locator('.result').filter({hasText:'CHANNEL ·'}).click();await expect(dialog).toContainText('Channel result unavailable (HTTP 403)');await expect(dialog.locator('.result').filter({hasText:'MAIL ·'}).first()).toBeVisible();expect(graph.writes).toEqual([]);
});

test('late channel searches cannot replace a new search and provider failure preserves Mail',async({page,graph})=>{
 let release!:()=>void;graph.channelSearchGateText='old';graph.channelSearchGate=new Promise<void>(resolve=>release=resolve);
 graph.channelSearchPages['old:0']={value:[{target:{teamId:'team-dev',channelId:'general',rootId:'post-1',messageId:'post-1'},subject:'Old channel result',summary:'old',date:'2026-11-03T12:00:00Z',sender:'Alex',address:''}],next:null,checked:1,unavailable:0,limited:false};
 await signIn(page);await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});const query=dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true});
 await query.fill('old');await dialog.getByRole('button',{name:'Search',exact:true}).click();await expect.poll(()=>graph.calls.some(call=>call.command==='channel_search_page'&&call.args.text==='old')).toBe(true);
 graph.channelSearchError='Channel search unavailable (HTTP 403).';await query.fill('project');await dialog.getByRole('button',{name:'Search',exact:true}).click();await expect(dialog).toContainText('Channel search unavailable (HTTP 403)');release();await expect(dialog.locator('.result').filter({hasText:'MAIL ·'}).first()).toBeVisible();await expect(dialog).not.toContainText('Old channel result');expect(graph.writes).toEqual([]);
});


test('chat Search automatically checks history, paginates and opens a verified historical match preserving drafts',async({page,graph})=>{
 graph.messageNext['chat-alex']='history-1';
 const old=message('old-budget','Historical budget needle');old.from={user:{id:alex.id,displayName:'Alex Example'}};
 graph.historyPages[JSON.stringify(['chat-alex','history-1'])]={value:[old]};graph.parentMessages['old-budget']=old;
 await signIn(page);await page.getByRole('textbox',{name:'Message',exact:true}).fill('Keep older search draft');
 await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('needle');await dialog.getByRole('button',{name:'Search',exact:true}).click();

 const result=dialog.locator('.result').filter({hasText:'Historical budget needle'});await expect(result).toBeVisible();await expect(dialog).toContainText('Reached the end of available history');
 await result.click();await expect(dialog).toHaveCount(0);await expect(page.locator('[data-message-id="old-budget"]')).toContainText('Historical budget needle');await expect(page.getByRole('textbox',{name:'Message',exact:true})).toHaveValue('Keep older search draft');
 expect(graph.calls.some(call=>call.command==='graph_chat_message'&&call.args.messageId==='old-budget')).toBe(true);expect(graph.writes).toEqual([]);
});

test('older chat search stops after five pages and offers explicit continuation',async({page,graph})=>{
 graph.messageNext['chat-alex']='p1';for(let i=1;i<8;i++)graph.historyPages[JSON.stringify(['chat-alex','p'+i])]={value:[message('m'+i,'No matching text')],'@odata.nextLink':i<7?'p'+(i+1):undefined};
 await signIn(page);await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 const before=graph.calls.filter(call=>call.command==='graph_messages').length;
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('needle');await dialog.getByRole('button',{name:'Search',exact:true}).click();

 await expect(dialog.getByRole('button',{name:'Continue searching'})).toBeVisible();await expect(dialog).toContainText('5 history pages');
 expect(graph.calls.filter(call=>call.command==='graph_messages').length-before).toBe(5);
 await dialog.getByRole('button',{name:'Continue searching'}).click();await expect(dialog).toContainText('Reached the end of available history');expect(graph.writes).toEqual([]);
});

test('older chat search retains matches on failure and rejects revoked message access',async({page,graph})=>{
 graph.messageNext['chat-alex']='broken';
 await signIn(page);await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('Hello');await dialog.getByRole('button',{name:'Search',exact:true}).click();
 await expect(dialog).toContainText('Your matches are kept');await expect(dialog.getByRole('button',{name:'Retry unavailable chat history'})).toBeVisible();graph.historyPages[JSON.stringify(['chat-alex','broken'])]={value:[]};await dialog.getByRole('button',{name:'Retry unavailable chat history'}).click();await expect(dialog).toContainText('Reached the end of available history');const result=dialog.locator('.result').filter({hasText:'Hello from Alex'});await expect(result).toBeVisible();graph.parentError='HTTP 403';await result.click();await expect(dialog).toBeVisible();await expect(dialog).toContainText('This message could not be opened');expect(graph.writes).toEqual([]);
});


test('stopped older search cannot inject late matches into a new query',async({page,graph})=>{
 await signIn(page);await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});const query=dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true});
 let release!:()=>void;graph.messagesGate=new Promise<void>(resolve=>release=resolve);graph.messages['chat-alex']=[message('late','Late needle')];
 await query.fill('needle');await dialog.getByRole('button',{name:'Search',exact:true}).click();
 await expect(dialog.getByRole('button',{name:'Stop chat history search'})).toBeVisible();await dialog.getByRole('button',{name:'Stop chat history search'}).click();
 await query.fill('Hello');await dialog.getByRole('button',{name:'Search',exact:true}).click();release();
 await expect(dialog.locator('.result').filter({hasText:'Hello from Alex'})).toBeVisible();await expect(dialog).not.toContainText('Late needle');await expect(dialog).toContainText('Reached the end of available history');expect(graph.writes).toEqual([]);
});

test('older chat matches include both sides of a person’s conversation and respect dates and omit deleted and activity messages',async({page,graph})=>{
 const old=message('dated','needle older');old.createdDateTime='2026-11-12T15:00:00Z';old.from={user:{id:alex.id,displayName:'Alex Example'}};
 graph.messageNext['chat-alex']='filtered';graph.historyPages[JSON.stringify(['chat-alex','filtered'])]={value:[old,{...old,id:'deleted',deletedDateTime:'2026-11-13T15:00:00Z'},{...old,id:'activity',messageType:'systemEventMessage'},{...old,id:'wrong-day',createdDateTime:'2026-11-10T15:00:00Z'},{...old,id:'sent',body:{content:'needle sent by me',contentType:'html'},from:{user:{id:me.id,displayName:'Test User'}}}]};
 await signIn(page);await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('needle');await dialog.getByLabel('Person or sender').fill('Alex.Example');await dialog.getByLabel('Search from date').fill('2026-11-12');await dialog.getByLabel('Search through date').fill('2026-11-12');await dialog.getByRole('button',{name:'Search',exact:true}).click();
 await expect(dialog).toContainText('Reached the end of available history');await expect(dialog.locator('.result').filter({hasText:'CHAT ·'})).toHaveCount(2);await expect(dialog).toContainText('needle sent by me');expect(graph.calls.filter(call=>call.command==='graph_messages'&&call.args?.chatId==='chat-blair')).toHaveLength(0);expect(graph.writes).toEqual([]);
});

test('recent search restores filters on explicit rerun, persists and can be removed',async({page,graph})=>{
 await signIn(page);const open=page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true});await open.click();const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('Hello');await dialog.getByLabel('Search result type').selectOption('chats');await dialog.getByLabel('Person or sender').fill('Alex');await dialog.getByLabel('Search from date').fill('2026-01-01');await dialog.getByRole('button',{name:'Search',exact:true}).click();await expect(dialog.locator('.result').filter({hasText:'Hello from Alex'})).toBeVisible();
 await dialog.getByRole('button',{name:'Clear search',exact:true}).click();await expect(dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true})).toBeFocused();await expect(dialog.locator('.result')).toHaveCount(0);await expect(dialog.getByLabel('Person or sender')).toHaveValue('');
 await dialog.getByRole('button',{name:'Close unified search'}).click();await open.click();await expect(dialog.getByRole('heading',{name:'Recent searches',exact:true})).toBeVisible();const before=graph.calls.filter(call=>call.command==='mail_page').length;await expect(dialog.locator('.search-coverage')).not.toHaveAttribute('open');
 expect(graph.calls.filter(call=>call.command==='mail_page').length).toBe(before);
 await dialog.locator('.recent-run').filter({hasText:'Hello'}).click();await expect(dialog.getByLabel('Person or sender')).toHaveValue('Alex');await expect(dialog.getByLabel('Search from date')).toHaveValue('2026-01-01');await expect(dialog.getByLabel('Search result type')).toHaveValue('chats');await expect(dialog.locator('.result').filter({hasText:'Hello from Alex'})).toBeVisible();
 await dialog.getByRole('button',{name:'Clear search',exact:true}).click();await expect(dialog.locator('.recent-item')).toHaveCount(1);await dialog.getByRole('button',{name:/Remove recent search:/}).click();await expect(dialog.locator('.recent-item')).toHaveCount(0);expect(graph.writes).toEqual([]);
});

test('mail filter-only search and lone wildcard retain mailbox scope and recent filters',async({page,graph})=>{
 await signIn(page);await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});const query=dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true});const search=dialog.getByRole('button',{name:'Search',exact:true});
 await expect(search).toBeDisabled();await query.fill('*');await expect(search).toBeDisabled();await dialog.getByLabel('Search result type').selectOption('mail');await dialog.getByLabel('Person or sender').fill('Alex');await expect(search).toBeEnabled();await search.click();await expect(dialog.getByRole('heading',{name:/Mail ·/})).toBeVisible();expect(graph.calls.filter(c=>c.command==='mail_page'&&c.args.query.collection==='messages').at(-1)?.args.query.search).toBe('');
 await dialog.getByRole('button',{name:'Clear search',exact:true}).click();await expect(dialog.locator('.recent-run')).toContainText('All matching items');await dialog.locator('.recent-run').click();await expect(query).toHaveValue('');await expect(dialog.getByLabel('Person or sender')).toHaveValue('Alex');await expect(dialog.getByRole('heading',{name:/Mail ·/})).toBeVisible();expect(graph.writes).toEqual([]);
});

test('email attachment discovery finds filenames, hides inline images and opens source without eager downloads',async({page,graph})=>{
 graph.mailFilesByMessage[graph.mailMessages[0].id]=[{id:'budget',name:'Budget.pdf',contentType:'application/pdf',size:1200},{id:'signature',name:'Budget logo.png',contentType:'image/png',isInline:true}];
 await signIn(page);await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 await dialog.getByLabel('Search result type').selectOption('attachments');
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('Budget');await dialog.getByRole('button',{name:'Search',exact:true}).click();
 const results=dialog.getByRole('region',{name:'Email attachment results'});
 await expect(results.getByText('Budget.pdf',{exact:true})).toBeVisible();await expect(results.getByText('Budget logo.png')).toHaveCount(0);
 expect(graph.calls.filter(c=>c.command==='mail_attachment'||c.command==='mail_save_attachment')).toEqual([]);
 await results.getByRole('button',{name:'Open email',exact:true}).click();await expect(dialog).toHaveCount(0);await expect(page.locator('.mail-body')).toContainText('Let me know what you think.');expect(graph.writes).toEqual([]);
});

test('attachment search applies source filters and preview/save remain explicit',async({page,graph})=>{
 graph.mailMessages[0].receivedDateTime='2026-11-12T15:00:00Z';graph.mailMessages[0].from={emailAddress:{name:'Alex Example',address:'alex@example.test'}};
 graph.mailFilesByMessage[graph.mailMessages[0].id]=[{id:'notes',name:'Project notes.txt',contentType:'text/plain'}];
 await signIn(page);await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 await dialog.getByLabel('Search result type').selectOption('attachments');await dialog.getByLabel('Person or sender').fill('Alex');await dialog.getByLabel('Search from date').fill('2026-11-01');await dialog.getByLabel('Search through date').fill('2026-11-30');await dialog.getByRole('button',{name:'Search',exact:true}).click();
 const results=dialog.getByRole('region',{name:'Email attachment results'});await expect(results.getByText('Project notes.txt',{exact:true})).toBeVisible();
 await results.getByRole('button',{name:'Preview',exact:true}).first().click();const preview=page.getByRole('dialog',{name:'Search attachment preview'});await expect(preview).toBeVisible();await page.keyboard.press('Escape');await expect(preview).toHaveCount(0);await expect(dialog).toBeVisible();
 await results.getByRole('button',{name:'Save',exact:true}).first().click();await expect(results.getByRole('status')).toContainText('Attachment saved.');
 await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('absent-file');await dialog.getByRole('button',{name:'Search',exact:true}).click();await expect(results.getByText('Project notes.txt',{exact:true})).toHaveCount(0);await expect(results).toContainText('No matching attachments');expect(graph.writes).toEqual([]);
});

test('attachment discovery bounds metadata work and continues without downloading contents',async({page,graph})=>{
 const original=graph.mailMessages[0];graph.mailMessages=Array.from({length:12},(_,i)=>({...original,id:`attachment-mail-${i}`}));
 for(let i=0;i<12;i++)graph.mailFilesByMessage[`attachment-mail-${i}`]=[{id:`file-${i}`,name:`Budget ${i}.pdf`,contentType:'application/pdf'}];
 await signIn(page);await page.getByRole('button',{name:'Search chats, mail, files and calendar',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Search chats, mail, files and calendar'});
 await dialog.getByLabel('Search result type').selectOption('attachments');await dialog.getByRole('textbox',{name:'Search chats, mail, files and calendar',exact:true}).fill('Budget');await dialog.getByRole('button',{name:'Search',exact:true}).click();
 const results=dialog.getByRole('region',{name:'Email attachment results'});await expect(results.locator('article')).toHaveCount(10);await results.getByRole('button',{name:'Search more email attachments'}).click();await expect(results.locator('article')).toHaveCount(12);await expect(results.getByRole('button',{name:'Search more email attachments'})).toHaveCount(0);expect(graph.calls.filter(c=>c.command==='mail_attachment')).toEqual([]);expect(graph.writes).toEqual([]);
});
