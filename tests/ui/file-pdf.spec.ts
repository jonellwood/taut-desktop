import {test,expect,signIn,message,me} from './fixtures';
import {pdf} from './pdf-fixture';
test('Files PDF preview loads only on demand and saves the original',async({page,graph},info)=>{
 graph.pdfBase64=pdf();await signIn(page);await page.clock.resume();await page.getByRole('button',{name:'Files',exact:true}).click();
 expect(graph.calls.filter(c=>c.command==='file_pdf')).toHaveLength(0);
 const button=page.getByRole('button',{name:'Preview Project notes.pdf',exact:true});await button.click();
 const dialog=page.getByRole('dialog',{name:'PDF attachment preview'});await expect(dialog).toContainText('Page 1 of 2');await expect(dialog.locator('canvas')).toBeVisible();
 await dialog.getByRole('button',{name:'Next PDF page'}).click();await expect(dialog).toContainText('Page 2 of 2');
 await dialog.getByRole('button',{name:'Save original'}).click();await expect(dialog.locator('.save-notice')).toContainText('PDF saved');
 expect(graph.calls.filter(c=>c.command==='file_pdf').at(-1)?.args).toMatchObject({ownId:me.id,itemId:graph.fileRows[1].id,chatId:null,save:true});
 await page.screenshot({path:info.outputPath('files-pdf.png')});await page.keyboard.press('Escape');await expect(button).toBeFocused();expect(graph.writes).toEqual([]);
});
test('chat PDF preview checks source identity, including shared media',async({page,graph})=>{
 const url='https://example.sharepoint.com/Documents/notes.pdf';const m=message('pdf-message','Here are the notes');m.attachments=[{id:'pdf-ref',contentType:'reference',name:'Notes.pdf',contentUrl:url}];graph.messages['chat-alex']=[m];graph.pdfBase64=pdf();await signIn(page);await page.clock.resume();await page.getByRole('button',{name:/Alex Example/}).first().click();
 const preview=page.getByRole('button',{name:'Preview Notes.pdf',exact:true}).first();await expect(preview).toBeVisible();expect(graph.calls.some(c=>c.command==='file_pdf')).toBe(false);await preview.click();
 const dialog=page.getByRole('dialog',{name:'PDF attachment preview'});await expect(dialog).toContainText('Page 1 of 2');expect(graph.calls.find(c=>c.command==='file_pdf')?.args).toMatchObject({ownId:me.id,chatId:'chat-alex',messageId:m.id,reference:JSON.stringify(['pdf-ref',url]),itemId:null,save:false});await page.keyboard.press('Escape');const media=page.getByRole('region',{name:'Shared media',exact:true});await media.getByRole('button',{name:'Files (1)',exact:true}).click();await media.getByRole('button',{name:'Preview Notes.pdf',exact:true}).click();await expect(dialog).toContainText('Page 1 of 2');expect(graph.writes).toEqual([]);
});
test('PDF access failure stays visible and retry works',async({page,graph})=>{
 graph.pdfError='PDF access unavailable';await signIn(page);await page.clock.resume();await page.getByRole('button',{name:'Files',exact:true}).click();await page.getByRole('button',{name:'Preview Project notes.pdf'}).click();await expect(page.getByRole('alert')).toContainText('PDF access unavailable');graph.pdfError='';graph.pdfBase64=pdf();await page.getByRole('button',{name:'Preview Project notes.pdf'}).click();await expect(page.getByRole('dialog',{name:'PDF attachment preview'})).toContainText('Page 1 of 2');expect(graph.writes).toEqual([]);
});
test('leaving Files while a PDF is loading discards the response',async({page,graph})=>{
 let release!:()=>void;graph.pdfGate=new Promise<void>(resolve=>release=resolve);graph.pdfBase64=pdf();await signIn(page);await page.getByRole('button',{name:'Files',exact:true}).click();await page.getByRole('button',{name:'Preview Project notes.pdf'}).click();await expect.poll(()=>graph.calls.filter(c=>c.command==='file_pdf').length).toBe(1);await page.getByRole('button',{name:'People',exact:true}).click();release();await expect(page.getByRole('dialog',{name:'PDF attachment preview'})).toHaveCount(0);expect(graph.writes).toEqual([]);
});
