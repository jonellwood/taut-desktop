import {test,expect,type Page} from '@playwright/test';
const issues=new WeakMap<Page,string[]>();
test.beforeEach(async({page,context})=>{
 const errors:string[]=[];issues.set(page,errors);page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*',route=>{if(new URL(route.request().url()).origin==='http://127.0.0.1:1422')return route.continue();errors.push('External network: '+route.request().url());return route.abort();});
 await page.addInitScript(()=>{Object.defineProperty(window,'__TAURI_INTERNALS__',{value:Object.defineProperty({},'invoke',{value:()=>{throw Error('Native IPC must never run in demo');}})});});
});
test.afterEach(async({page})=>{expect(issues.get(page)).toEqual([]);});
test('populated demo opens workspaces and sends only within the local sample chat',async({page})=>{
 await page.goto('/');await expect(page.getByLabel('Demo controls')).toContainText('No Microsoft connection');await expect(page.locator('.sidebar-foot')).toContainText('DEMO · LOCAL DATA');
 await page.getByRole('button',{name:/Alex Example/}).first().click();await expect(page.locator('.messages')).toContainText('small screen');
 const composer=page.locator('textarea').first();await composer.fill('Local demo reply');await composer.press('Enter');await expect(page.locator('.messages')).toContainText('Local demo reply');
 await page.getByRole('button',{name:'Mail',exact:true}).click();await expect(page.getByText('Mobile workspace review and next steps').first()).toBeVisible();
 await page.getByRole('button',{name:'Calendar',exact:true}).click();await expect(page.getByText('Mobile workspace review').first()).toBeVisible();
 await page.getByRole('button',{name:'People',exact:true}).click();await expect(page.getByText('Alex Example').first()).toBeVisible();
 await page.getByRole('button',{name:'Files',exact:true}).click();await expect(page.getByText('Mobile workspace review notes.txt').first()).toBeVisible();
 await page.reload();await page.getByRole('button',{name:/Alex Example/}).first().click();await expect(page.locator('.messages')).not.toContainText('Local demo reply');
});
test('empty and error scenarios are selectable without real sign-in',async({page})=>{
 await page.goto('/');await page.getByLabel('Demo scenario').selectOption('empty');await expect(page.getByLabel('Demo scenario')).toHaveValue('empty');
 await page.getByRole('button',{name:'Mail',exact:true}).click();await expect(page.getByText('Mobile workspace review and next steps')).toHaveCount(0);
 await page.getByLabel('Demo scenario').selectOption('error');await expect(page.getByLabel('Demo scenario')).toHaveValue('error');
 await page.getByRole('button',{name:'Mail',exact:true}).click();await expect(page.getByText('Demo: Mail is temporarily unavailable. Switch to Populated to recover.')).toBeVisible();
 await page.getByLabel('Demo scenario').selectOption('populated');await expect(page.getByLabel('Demo scenario')).toHaveValue('populated');await page.getByRole('button',{name:'Mail',exact:true}).click();await expect(page.getByText('Mobile workspace review and next steps').first()).toBeVisible();
});

test('phone demo labels remain visible and unknown commands fail without native fallback',async({page},info)=>{
 await page.setViewportSize({width:402,height:874});await page.goto('/');
 await expect(page.getByLabel('Demo scenario')).toBeVisible();
 const blocked=await page.evaluate(async()=>{
  const modulePath='/src/demo/core.ts';
  const ipc=await import(modulePath);
  const results=[];
  for(const command of ['unknown_command','plugin:opener|open_url','files_download']){
   try{await ipc.invoke(command,{url:'https://graph.microsoft.com',itemId:'x'});results.push('unexpected success');}
   catch(error){results.push(String(error));}
  }
  return results;
 });
 expect(blocked[0]).toContain('Blocked unexpected mock command');expect(blocked[1]).toContain('external links are disabled');expect(blocked[2]).toContain('native file export');
 await page.screenshot({path:info.outputPath('phone-demo-list.png')});
 await page.getByRole('button',{name:/Alex Example/}).first().click();await expect(page.getByLabel('Message',{exact:true})).toBeVisible();await expect(page.getByLabel('Message formatting',{exact:true})).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:info.outputPath('phone-demo.png')});
});
test('populated demo Mail and Calendar use full-width phone screens',async({page},info)=>{
 await page.setViewportSize({width:402,height:874});await page.goto('/');await page.getByRole('button',{name:'Mail',exact:true}).click();await page.locator('.mail-row').first().click();
 await expect(page.locator('.mail-list')).toBeHidden();await page.screenshot({path:info.outputPath('phone-demo-mail-thread.png')});await page.locator('.mail-message-heading').first().click();await expect(page.frameLocator('iframe[title="Formatted email"]').locator('body')).toContainText('Hello team');
 await page.screenshot({path:info.outputPath('phone-demo-mail-message.png')});await page.getByRole('button',{name:'Back to email conversation',exact:true}).click();await page.getByRole('button',{name:'Back to Mail',exact:true}).click();await expect(page.locator('.mail-list')).toBeVisible();
 await page.getByRole('button',{name:'Calendar',exact:true}).click();await expect(page.locator('.date-panel')).toBeHidden();await page.screenshot({path:info.outputPath('phone-demo-calendar-agenda.png')});await page.locator('.event').first().click();await expect(page.locator('.agenda')).toBeHidden();await expect(page.locator('.event-details')).toBeVisible();await page.screenshot({path:info.outputPath('phone-demo-calendar-event.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
