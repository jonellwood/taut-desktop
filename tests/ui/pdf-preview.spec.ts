import {test,expect,signIn} from './fixtures';
import {readFileSync} from 'node:fs';
// Small real, two-page PDF. Exercise the bundled parser/worker rather than mocking rendering.
import {pdf} from './pdf-fixture';
async function open(page:any,graph:any){graph.mailFiles=[{id:'pdf-1',name:'Meeting notes.pdf',contentType:'application/pdf',size:1000}];await signIn(page);await page.getByRole('button',{name:'Mail',exact:true}).click();await page.locator('.mail-row').first().click();expect(graph.calls.filter((c:any)=>c.command==='mail_attachment')).toHaveLength(0);await page.locator('.mail-thread').getByRole('button',{name:'Preview',exact:true}).click();}
test('PDF preview renders real pages locally, navigates, zooms, saves original and restores focus',async({page,graph},info)=>{
 const policy=JSON.parse(readFileSync('src-tauri/tauri.conf.json','utf8')).app.security.csp;
 await page.route('http://127.0.0.1:1421/',async route=>{const response=await route.fetch();await route.fulfill({response,headers:{...response.headers(),'content-security-policy':policy}});});
 graph.mailFile={contentType:'application/pdf',base64:pdf()};const remote:string[]=[];page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:1421/'))remote.push(r.url());});
 await open(page,graph);await page.clock.resume();const dialog=page.getByRole('dialog',{name:'PDF attachment preview'});
 await expect(dialog.getByText('Page 1 of 2',{exact:true})).toBeVisible();await expect(dialog.locator('canvas')).toBeVisible();
 await dialog.getByText('Page text',{exact:true}).click();await expect(dialog.locator('pre')).toContainText('First page in TAUT');
 await expect(dialog.getByRole('button',{name:'Previous PDF page'})).toBeDisabled();
 await dialog.getByRole('button',{name:'Next PDF page'}).click();await expect(dialog.locator('pre')).toContainText('Second page in TAUT');await expect(dialog.getByRole('button',{name:'Next PDF page'})).toBeDisabled();
 await dialog.getByRole('combobox',{name:'PDF zoom'}).selectOption('1.5');await expect(dialog.locator('canvas')).toHaveCSS('width','600px');
 await dialog.getByRole('button',{name:'Zoom in PDF'}).click();await expect(dialog.locator('canvas')).toHaveCSS('width','700px');
 await dialog.getByRole('combobox',{name:'PDF zoom'}).selectOption('fit');await expect(dialog.locator('canvas')).toBeVisible();
 await page.screenshot({path:info.outputPath('pdf-preview.png')});
 await dialog.getByRole('button',{name:'Save original'}).click();await expect.poll(()=>graph.calls.filter(c=>c.command==='mail_save_attachment').length).toBe(1);
 expect(graph.calls.find(c=>c.command==='mail_save_attachment')?.args).toMatchObject({attachmentId:'pdf-1'});
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(page.locator('.mail-thread').getByRole('button',{name:'Preview',exact:true})).toBeFocused();
 expect(remote).toEqual([]);expect(graph.writes).toEqual([]);
});
test('invalid PDF offers save original and can be closed without breaking Mail',async({page,graph})=>{
 graph.mailFile={contentType:'application/pdf',base64:Buffer.from('not a PDF').toString('base64')};await open(page,graph);
 const dialog=page.getByRole('dialog',{name:'PDF attachment preview'});await expect(dialog.getByRole('alert')).toContainText('Save the original');await expect(dialog.getByRole('button',{name:'Next PDF page'})).toBeDisabled();
 await dialog.getByRole('button',{name:'Close PDF preview'}).click();await expect(dialog).toHaveCount(0);await expect(page.locator('.mail-body')).toBeVisible();expect(graph.writes).toEqual([]);
});
