import {test,expect} from './fixtures';
import {releaseVersion as version} from './fixtures';
test.use({showRelease:true});
test('release showcase appears once after sign-in and can be reopened from Settings',async({page,graph},info)=>{
 await page.goto('/');
 await page.evaluate(()=>localStorage.setItem('taut-whats-new-seen','1.4.4-alpha.4'));
 graph.restoredSession=true;await page.reload();const dialog=page.getByRole('dialog',{name:'What’s new in TAUT',exact:true});
 await expect(dialog).toBeVisible();await expect(dialog).toContainText(version);await expect(dialog).toContainText('A closer look at PDFs.');await expect(dialog.getByRole('button',{name:'Close what’s new'})).toBeFocused();
 await page.screenshot({path:info.outputPath('whats-new.png')});
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);expect(await page.evaluate(()=>localStorage.getItem('taut-whats-new-seen'))).toBe(version);
 await page.reload();await expect(page.getByRole('button',{name:'Settings',exact:true})).toBeVisible();await expect(dialog).toHaveCount(0);
 await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('button',{name:'What’s new',exact:true}).click();await page.getByRole('button',{name:'See what’s new',exact:true}).click();await expect(dialog).toBeVisible();
 await dialog.getByRole('button',{name:'Let’s get back to it'}).click();await expect(page.getByRole('button',{name:'See what’s new',exact:true})).toBeFocused();expect(graph.writes).toHaveLength(0);
});
test('new installs see the showcase after connecting, not on the signed-out screen',async({page,graph})=>{
 await page.goto('/');await page.evaluate(()=>localStorage.removeItem('taut-whats-new-seen'));await page.reload();await expect(page.getByRole('dialog',{name:'What’s new in TAUT'})).toHaveCount(0);
 graph.restoredSession=true;await page.reload();await expect(page.getByRole('dialog',{name:'What’s new in TAUT'})).toBeVisible();await page.getByRole('button',{name:'Let’s get back to it'}).click();expect(graph.writes).toHaveLength(0);
});
