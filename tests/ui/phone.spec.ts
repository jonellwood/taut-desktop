import {test,expect,signIn,alex,chat,message} from './fixtures';
test.use({viewport:{width:402,height:874}});
test.beforeEach(async({page,graph})=>{void graph;await page.clock.resume();});
test('phone list, conversation, details and back preserve draft and list position',async({page,graph},info)=>{
 graph.chats=Array.from({length:20},(_,i)=>({...chat('phone-'+i,alex),chatType:'group',topic:`Coworker ${i}`}));
 for(const c of graph.chats)graph.messages[c.id]=[message(c.id+'-message','A message to read on a phone')];
 graph.restoredSession=true;await page.goto('/');const list=page.locator('aside.sidebar');
 await expect(list).toBeVisible();expect((await list.boundingBox())!.width).toBeGreaterThan(390);
 await expect(list.locator('.chat-row')).toHaveCount(20);const scroll=list.locator('.list-scroll');await scroll.evaluate(el=>el.scrollTop=450);const before=await scroll.evaluate(el=>el.scrollTop);
 const selected=list.getByRole('button',{name:/Coworker 8/}).first();await selected.click();
 await expect(list).toBeHidden();await expect(page.getByLabel('Message',{exact:true})).toBeVisible();
 await page.getByLabel('Message',{exact:true}).fill('Keep this unfinished reply');
 await expect(page.getByLabel('Message formatting',{exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Conversation details',exact:true}).click();await expect(page.getByRole('complementary',{name:'Conversation details',exact:true})).toBeVisible();
 await expect(page.getByLabel('Message',{exact:true})).toBeHidden();await page.getByRole('button',{name:'Close details',exact:true}).click();
 await expect(page.getByLabel('Message',{exact:true})).toHaveValue('Keep this unfinished reply');
 await page.getByRole('button',{name:'Back to conversations',exact:true}).click();await expect(list).toBeVisible();
 expect(await scroll.evaluate(el=>el.scrollTop)).toBeCloseTo(before,0);expect(before).toBeGreaterThan(0);
 await selected.click();await expect(page.getByLabel('Message',{exact:true})).toHaveValue('Keep this unfinished reply');
 await page.screenshot({path:info.outputPath('phone-conversation.png')});expect(graph.writes).toEqual([]);
});
test('phone Enter adds a line and explicit Send submits plain text; tabs and More remain available',async({page,graph})=>{
 await page.setViewportSize({width:1440,height:1000});await signIn(page);await page.getByRole('button',{name:/Alex Example/}).first().click();await page.getByLabel('Message formatting',{exact:true}).getByRole('button',{name:'Format',exact:true}).click();await page.setViewportSize({width:402,height:874});const input=page.getByLabel('Message',{exact:true});
 await input.fill('**Literal text**');await input.press('Enter');await input.press('x');await expect(input).toHaveValue('**Literal text**\nx');expect(graph.writes).toEqual([]);
 graph.allowWrites=true;await page.getByRole('button',{name:'Send message',exact:true}).click();
 const send=graph.calls.find(c=>c.command==='graph_send_message');expect(send?.args.text).toBe('**Literal text**\nx');expect(send?.args.formatted).not.toBe(true);
 await page.setViewportSize({width:402,height:500});await expect(input).toBeInViewport();await expect(page.getByRole('button',{name:'Send message',exact:true})).toBeInViewport();
 await expect(page.getByRole('button',{name:'Attach files',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Insert emoji',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Chats',exact:true}).click();await expect(page.getByRole('complementary',{name:'Conversations',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'More workspaces',exact:true}).click();const more=page.getByRole('dialog',{name:'More workspaces',exact:true});await expect(more).toBeVisible();await more.getByRole('button',{name:'Files',exact:true}).click();await expect(more).toHaveCount(0);await expect(page.getByRole('button',{name:'Chats',exact:true})).toBeVisible();
});
test('phone layout does not overwrite saved desktop panels when returning to wide view',async({page,graph})=>{
 await page.setViewportSize({width:1440,height:1000});await signIn(page);await page.getByRole('button',{name:/Alex Example/}).first().click();await page.getByRole('button',{name:'Toggle conversation sidebar',exact:true}).click();
 const saved=await page.evaluate(()=>localStorage.getItem('taut.layout.v1'));
 await page.setViewportSize({width:402,height:874});await expect(page.locator('.app')).toHaveClass(/\bphone\b/);await page.getByRole('button',{name:'Chats',exact:true}).click();await expect(page.getByRole('complementary',{name:'Conversations',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>localStorage.getItem('taut.layout.v1'))).toBe(saved);
 await page.setViewportSize({width:1440,height:1000});await expect(page.getByRole('button',{name:'Toggle conversation sidebar',exact:true})).toHaveAttribute('aria-pressed','false');
 expect(await page.evaluate(()=>localStorage.getItem('taut.layout.v1'))).toBe(saved);expect(graph.writes).toEqual([]);
});

test('phone displays received formatting but quoted replies stay plain and close to the conversation',async({page,graph})=>{
 graph.messages['chat-alex']=[message('rich','<p><strong>Bold received</strong> and <em>italic received</em></p><pre>received code</pre>')];graph.restoredSession=true;await page.goto('/');
 await page.getByRole('button',{name:/Alex Example/}).first().click();await expect(page.locator('.messages strong')).toHaveText('Bold received');await expect(page.locator('.messages em')).toHaveText('italic received');await expect(page.locator('.messages')).toContainText('received code');
 await page.getByRole('button',{name:'Reply with quote',exact:true}).click();const pane=page.getByRole('complementary',{name:'Quoted replies',exact:true});await expect(pane).toBeVisible();await expect(page.getByLabel('Message formatting',{exact:true})).toHaveCount(0);
 await page.getByLabel('Quoted reply',{exact:true}).fill('**Literal quoted reply**');graph.allowWrites=true;await pane.getByRole('button',{name:'Send quoted reply',exact:true}).click();
 await expect.poll(()=>graph.calls.filter(c=>c.command==='graph_reply_with_quote').length).toBe(1);expect(graph.calls.find(c=>c.command==='graph_reply_with_quote')?.args.formatted).not.toBe(true);
 await pane.getByRole('button',{name:'Close quoted replies',exact:true}).click();await expect(page.getByLabel('Message',{exact:true})).toBeVisible();
});
