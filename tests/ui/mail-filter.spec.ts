import {test,expect,signIn} from './fixtures';

test('read filters group loaded threads, retain the open thread after read changes, and keep paging available',async({page,graph},info)=>{
 const first={...graph.mailMessages[0],isRead:false};
 const read={...first,id:'read',conversationId:'read-thread',subject:'Already read',isRead:true};
 graph.mailMessages=[first,read];
 graph.mailPages.first={value:[first,read,{...first,id:'same-thread-read',isRead:true}],next:'older'};
 graph.mailPages.older={value:[{...read,id:'older',conversationId:'older-thread',subject:'Older read conversation'}],next:null};
 await signIn(page);await page.getByRole('button',{name:'Mail',exact:true}).click();await expect(page.locator('.mail-row')).toHaveCount(2);
 const filters=page.getByRole('group',{name:'Filter email read state'});
 const before=graph.calls.filter(c=>c.command==='mail_page').length;
 await filters.getByRole('button',{name:'Read',exact:true}).click();await expect(page.locator('.mail-row')).toHaveCount(1);await expect(page.locator('.mail-row')).toContainText('Already read');
 await filters.getByRole('button',{name:'Unread',exact:true}).click();await expect(page.locator('.mail-row')).toHaveCount(1);expect(graph.calls.filter(c=>c.command==='mail_page')).toHaveLength(before);
 await page.locator('.mail-row').click();await expect(page.getByRole('button',{name:'Mark read',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Mark read',exact:true}).click();await expect(page.locator('.mail-row')).toHaveCount(1);await expect(page.locator('.mail-row').getByLabel('Unread email')).toHaveCount(0);
 await page.screenshot({path:info.outputPath('mail-unread-filter.png')});
 await filters.getByRole('button',{name:'Read',exact:true}).click();await expect(page.locator('.mail-row')).toHaveCount(2);
 await page.locator('.mail-row').filter({hasText:'Already read'}).click();await expect(page.getByRole('button',{name:'Mark unread',exact:true})).toBeVisible();await page.getByRole('button',{name:'Mark unread',exact:true}).click();await expect(page.locator('.mail-row')).toHaveCount(2);
 await page.locator('.mail-row').filter({has:page.getByText(first.subject!,{exact:true})}).click();await expect(page.locator('.mail-row')).toHaveCount(1);
 await filters.getByRole('button',{name:'Unread',exact:true}).click();await expect(page.locator('.mail-row')).toHaveCount(1);await expect(page.locator('.mail-row')).toContainText('Already read');
 await page.getByRole('button',{name:'Load more mail',exact:true}).click();await expect(page.locator('.mail-row')).toHaveCount(1);
 await filters.getByRole('button',{name:'Read',exact:true}).click();await expect(page.locator('.mail-row')).toHaveCount(2);
});

test('empty filters explain loaded scope without hiding pagination or drafts',async({page,graph})=>{
 graph.mailMessages[0].isRead=true;graph.mailPages.first={value:graph.mailMessages,next:'older'};
 await signIn(page);await page.getByRole('button',{name:'Mail',exact:true}).click();
 await page.getByRole('group',{name:'Filter email read state'}).getByRole('button',{name:'Unread',exact:true}).click();
 await expect(page.getByText('No unread conversations in loaded messages.',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Load more mail',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'New email',exact:true}).click();await expect(page.getByRole('heading',{name:'New email',exact:true})).toBeVisible();expect(graph.writes).toEqual([]);
});

 test('automatic read marking keeps the open unread thread visible until filters change',async({page,graph})=>{
 await page.addInitScript(()=>{localStorage.setItem('taut.mail.read-delay.v1','3');Object.defineProperty(document,'hasFocus',{value:()=>true});});
 await signIn(page);await page.getByRole('button',{name:'Mail',exact:true}).click();
 const filters=page.getByRole('group',{name:'Filter email read state'});await filters.getByRole('button',{name:'Unread',exact:true}).click();
 await page.locator('.mail-row').click();await page.locator('.mail-read-marker').scrollIntoViewIfNeeded();await page.clock.runFor(3600);
 await expect(page.getByRole('button',{name:'Mark unread',exact:true})).toBeVisible();await expect(page.locator('.mail-row')).toHaveCount(1);
 await filters.getByRole('button',{name:'All',exact:true}).click();await filters.getByRole('button',{name:'Unread',exact:true}).click();await expect(page.locator('.mail-row')).toHaveCount(0);
 });
