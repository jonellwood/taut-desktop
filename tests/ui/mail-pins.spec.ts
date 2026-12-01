import {test,expect,signIn} from './fixtures';

test('email pins follow conversation identity, survive navigation and respect folder/search filters',async({page,graph},info)=>{
 const first={...graph.mailMessages[0]};
 graph.mailMessages.push({...first,id:'other',conversationId:'other-conversation',subject:first.subject,receivedDateTime:'2026-11-06T18:00:00Z'});
 await signIn(page);await page.getByRole('button',{name:'Mail',exact:true}).click();
 await expect(page.locator('.mail-row')).toHaveCount(2);
 const before=graph.calls.length;
 await page.getByRole('button',{name:`Pin email thread: ${first.subject}`,exact:true}).last().click();
 const pinned=page.getByRole('region',{name:'Pinned email threads'});
 // Named sections are exposed as regions; pinning performs no IPC or mailbox writes.
 await expect(pinned.locator('.mail-row')).toHaveCount(1);
 expect(graph.calls.slice(before).filter(c=>c.command==='mail_page')).toHaveLength(0);
 const keys=await page.evaluate(()=>Object.keys(localStorage).filter(key=>key.startsWith('taut.mail.pins.v1.')));
 expect(keys).toHaveLength(1);
 await page.getByRole('button',{name:'Chats',exact:true}).click();await page.getByRole('button',{name:'Mail',exact:true}).click();
 await expect(pinned.locator('.mail-row')).toHaveCount(1);
 // A newer message in the same conversation replaces the representative without losing its pin.
 graph.mailMessages.push({...first,id:'newer',receivedDateTime:'2026-11-07T18:00:00Z',bodyPreview:'New reply in pinned conversation'});
 await page.getByRole('button',{name:'Refresh mail',exact:true}).click();
 await expect(pinned).toContainText('New reply in pinned conversation');await expect(pinned.locator('.mail-row')).toHaveCount(1);
 await page.screenshot({path:info.outputPath('mail-pinned.png')});
 await page.getByRole('textbox',{name:'Search mailbox'}).fill('no match');await page.getByRole('button',{name:'Search mail',exact:true}).click();
 await expect(page.locator('.mail-row')).toHaveCount(0);
 await page.getByRole('button',{name:'Clear mailbox search'}).click();await expect(pinned.locator('.mail-row')).toHaveCount(1);
 await pinned.getByRole('button',{name:/Unpin email thread/}).click();await expect(pinned.locator('.mail-row')).toHaveCount(0);
 await expect(page.getByRole('region',{name:'Recent email threads'}).locator('.mail-row')).toHaveCount(2);
 expect(graph.writes).toEqual([]);
});

test('email pin storage failure is visible and does not claim a saved pin',async({page,graph})=>{
 await signIn(page);await page.getByRole('button',{name:'Mail',exact:true}).click();
 await expect(page.locator('.mail-row')).toHaveCount(1);
 await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key.startsWith('taut.mail.pins.v1.'))throw Error('full');original.call(this,key,value);};});
 await page.getByRole('button',{name:/^Pin email thread:/}).click();
 await expect(page.getByRole('alert')).toContainText('could not be saved');
 await expect(page.getByRole('button',{name:/^Unpin email thread:/})).toHaveCount(0);
 expect(graph.writes).toEqual([]);
});
