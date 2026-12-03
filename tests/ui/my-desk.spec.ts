import {readFileSync} from 'node:fs';
import {test,expect,signIn} from './fixtures';

test('My Desk keeps notes through reload, edits, pins and deletes locally',async({page,graph})=>{
 await signIn(page);
 await page.getByRole('button',{name:'My Desk',exact:true}).click();
 const desk=page.getByRole('region',{name:'My Desk',exact:true});
 await desk.getByLabel('Leave yourself a note').fill('Remember the design review\nBring the sketches.');
 await desk.getByRole('button',{name:'Save note',exact:true}).click();
 await expect(desk.locator('.item')).toHaveCount(1);
 await desk.getByRole('button',{name:'Pin',exact:true}).click();
 await desk.getByRole('button',{name:/Pinned/}).click();
 await expect(desk.locator('.item')).toHaveCount(1);
 await desk.getByLabel('Edit note').fill('Updated design review');
 await desk.getByRole('button',{name:'Save changes',exact:true}).click();
 await expect(desk.locator('.item')).toContainText('Updated design review');
 await page.reload();
 await page.getByRole('button',{name:'My Desk',exact:true}).click();
 await expect(desk.locator('.item')).toContainText('Updated design review');
 await desk.locator('.item').click();
 await desk.getByText('Remove from My Desk',{exact:true}).click();
 await desk.getByRole('button',{name:'Delete permanently',exact:true}).click();
 await expect(desk.locator('.item')).toHaveCount(0);
 expect(graph.writes).toEqual([]);
});

test('My Desk copies file bytes into local storage',async({page,graph})=>{
 await signIn(page);
 await page.getByRole('button',{name:'My Desk',exact:true}).click();
 const desk=page.getByRole('region',{name:'My Desk',exact:true});
 await desk.locator('input[type=file]').setInputFiles({name:'local-notes.txt',mimeType:'text/plain',buffer:Buffer.from('Keep these bytes')});
 await expect(desk.locator('.item')).toContainText('local-notes.txt');
 await desk.getByLabel('Search My Desk').fill('no match');
 await expect(desk.locator('.item')).toHaveCount(0);
 await desk.getByLabel('Search My Desk').fill('');
 await desk.locator('.item').click();
 const download=page.waitForEvent('download');
 await desk.getByRole('button',{name:'Save a copy',exact:true}).click();
 const saved=await download;expect(saved.suggestedFilename()).toBe('local-notes.txt');
 expect(readFileSync((await saved.path())!,'utf8')).toBe('Keep these bytes');
 await page.reload();
 await page.getByRole('button',{name:'My Desk',exact:true}).click();
 await expect(desk.locator('.item')).toContainText('local-notes.txt');
 expect(graph.writes).toEqual([]);
});
