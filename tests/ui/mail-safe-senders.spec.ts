import {test,expect,signIn} from './fixtures';
async function open(page:any){await signIn(page);await page.getByRole('button',{name:'Mail',exact:true}).click();await page.locator('.mail-row').first().click();}
test('plain text retains named link references and destination review without loading images',async({page,graph})=>{
 graph.mailMessages[0].body={contentType:'html',content:'<p>Sign up</p><a href="https://example.test/signup">Christmas celebration</a><img src="https://assets.example.test/logo.png">'};
 await page.addInitScript(()=>localStorage.setItem('taut.mail.presentation.v1','plain'));
 await open(page);await page.getByRole('button',{name:'Plain text',exact:true}).click();
 await expect(page.locator('.mail-body')).toContainText('Christmas celebration [1]');
 await page.getByText('Email links (1)',{exact:true}).click();await page.getByRole('button',{name:'[1] https://example.test/signup'}).click();await expect(page.getByRole('group',{name:'Review email link'})).toContainText('https://example.test/signup');expect(graph.calls.filter(c=>c.command==='mail_external_image')).toHaveLength(0);expect(graph.writes).toEqual([]);
});
test('sender approval is explicit, exact-address, persistent, and revocable',async({page,graph},info)=>{
 graph.mailMessages[0].body={contentType:'html',content:'<p>Hello</p><img alt="Logo" src="https://assets.example.test/logo.png">'};
 await open(page);const frame=page.frameLocator('iframe[title="Formatted email"]');await expect(frame.locator('img')).toHaveCount(0);
 await page.getByText('External images (1)',{exact:true}).click();await page.getByRole('button',{name:'Always allow images from this sender',exact:true}).click();expect(graph.calls.filter(c=>c.command==='mail_external_image')).toHaveLength(0);
 await page.getByRole('button',{name:'Allow sender images',exact:true}).click();await expect(frame.locator('img')).toHaveCount(1);expect(graph.calls.filter(c=>c.command==='mail_external_image').every(c=>c.args.allowIntranet===false)).toBe(true);
 await page.getByRole('button',{name:'Chats',exact:true}).click();await page.getByRole('button',{name:'Mail',exact:true}).click();await page.locator('.mail-row').first().click();await expect(frame.locator('img')).toHaveCount(1);
 await page.getByText('External images (1)',{exact:true}).click();await page.screenshot({path:info.outputPath('allowed-sender.png')});await page.getByRole('button',{name:'Stop allowing images from this sender',exact:true}).click();await expect(frame.locator('img')).toHaveCount(0);
 expect(graph.writes).toEqual([]);
});
test('trusted sender never automatically authorizes intranet images',async({page,graph})=>{
 graph.mailExternalError='INTRANET_IMAGE_APPROVAL_REQUIRED';graph.mailMessages[0].body={contentType:'html',content:'<img alt="Logo" src="https://private.example.test/logo.png">'};
 await open(page);await page.getByText('External images (1)',{exact:true}).click();await page.getByRole('button',{name:'Always allow images from this sender',exact:true}).click();await page.getByRole('button',{name:'Allow sender images',exact:true}).click();
 await expect.poll(()=>graph.calls.filter(c=>c.command==='mail_external_image').length).toBe(1);await expect(page.frameLocator('iframe[title="Formatted email"]').locator('img')).toHaveCount(0);expect(graph.calls.filter(c=>c.command==='mail_external_image').every(c=>c.args.allowIntranet===false)).toBe(true);
});
test('settings manages exact sender addresses and removing trust revokes open images',async({page,graph})=>{
 graph.mailMessages[0].body={contentType:'html',content:'<img src="https://assets.example.test/logo.png">'};
 await open(page);await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('navigation',{name:'Preferences categories'}).getByRole('button',{name:'Mail',exact:true}).click();
 const settings=page.getByRole('region',{name:'Allowed image senders'});await settings.getByRole('textbox',{name:'Allow images from email address'}).fill(graph.mailMessages[0].from!.emailAddress!.address!);await settings.getByRole('button',{name:'Add sender',exact:true}).click();
 await expect(settings.getByRole('button',{name:/Remove image sender/})).toHaveCount(1);
 await expect(page.frameLocator('iframe[title="Formatted email"]').locator('img')).toHaveCount(1);
 await settings.getByRole('button',{name:/Remove image sender/}).click();await expect(page.frameLocator('iframe[title="Formatted email"]').locator('img')).toHaveCount(0);expect(graph.writes).toEqual([]);
});
test('inline-only signatures expose sender approval and load attached images on later visits',async({page,graph})=>{
 graph.mailMessages[0].body={contentType:'html',content:'<p>Inline signature</p><img src="cid:logo" alt="Signature logo">'};
 graph.mailFiles=[{id:'logo-file',name:'logo.png',contentType:'image/png',isInline:true,contentId:'logo',size:100}];
 graph.mailFile={contentType:'image/png',base64:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='};
 await open(page);await expect(page.getByRole('button',{name:'Always allow images from this sender',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Always allow images from this sender',exact:true}).click();await page.getByRole('button',{name:'Allow sender images',exact:true}).click();
 await expect(page.frameLocator('iframe[title="Formatted email"]').locator('img')).toHaveCount(1);
 await page.getByRole('button',{name:'Chats',exact:true}).click();await page.getByRole('button',{name:'Mail',exact:true}).click();await page.locator('.mail-row').first().click();await expect(page.frameLocator('iframe[title="Formatted email"]').locator('img')).toHaveCount(1);
 await page.getByRole('button',{name:'Stop allowing images from this sender',exact:true}).click();await expect(page.frameLocator('iframe[title="Formatted email"]').locator('img')).toHaveCount(0);
 expect(graph.writes).toEqual([]);
});
test('approved intranet hosts require sender trust and match exact hosts only',async({page,graph})=>{
 graph.mailMessages[0].body={contentType:'html',content:'<img src="https://private.example.test/logo.png">'};
 await open(page);await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('navigation',{name:'Preferences categories'}).getByRole('button',{name:'Mail',exact:true}).click();
 await page.getByRole('textbox',{name:'Intranet image hostname'}).fill('private.example.test');await page.getByRole('button',{name:'Approve image host',exact:true}).click();
 expect(graph.calls.filter(c=>c.command==='mail_external_image')).toHaveLength(0);
 await page.getByRole('textbox',{name:'Allow images from email address'}).fill(graph.mailMessages[0].from!.emailAddress!.address!);await page.getByRole('button',{name:'Add sender',exact:true}).click();
 await expect.poll(()=>graph.calls.filter(c=>c.command==='mail_external_image').length).toBe(1);expect(graph.calls.filter(c=>c.command==='mail_external_image')[0].args.allowIntranet).toBe(true);
 graph.mailExternalError='INTRANET_IMAGE_APPROVAL_REQUIRED';
 await page.getByRole('button',{name:'Remove image host private.example.test',exact:true}).click();await expect(page.frameLocator('iframe[title="Formatted email"]').locator('img')).toHaveCount(0);
 expect(graph.calls.filter(c=>c.command==='mail_external_image').at(-1)?.args.allowIntranet).toBe(false);
 expect(graph.writes).toEqual([]);
});

test('invalid image host feedback is beside its field, visible and focused',async({page,graph},info)=>{
 await signIn(page);await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('navigation',{name:'Preferences categories'}).getByRole('button',{name:'Mail',exact:true}).click();
 const field=page.getByRole('textbox',{name:'Intranet image hostname'});await field.fill('https://my.example.gov');await page.getByRole('button',{name:'Approve image host',exact:true}).click();
 await expect(field).toHaveAttribute('aria-invalid','true');await expect(field).toBeFocused();await expect(page.locator('#image-host-error')).toBeInViewport();await expect(page.locator('#image-host-error')).toContainText('Remove https://');
 await page.screenshot({path:info.outputPath('host-validation.png')});expect(graph.writes).toEqual([]);
});


test('wildcard senders are rejected and legacy wildcard entries are ignored',async({page,graph})=>{
 await page.addInitScript(()=>localStorage.setItem('taut.mail.image-senders.v1.11111111-1111-1111-1111-111111111111',JSON.stringify(['*@example.com','alex@example.com'])));
 await signIn(page);await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('navigation',{name:'Preferences categories'}).getByRole('button',{name:'Mail',exact:true}).click();
 const settings=page.getByRole('region',{name:'Allowed image senders'});
 await expect(settings.getByRole('button',{name:/Remove image sender/})).toHaveCount(1);
 const field=settings.getByRole('textbox',{name:'Allow images from email address'});
 for(const value of ['*@example.com','alex@*.example.com']){
  await field.fill(value);await settings.getByRole('button',{name:'Add sender',exact:true}).click();
  await expect(field).toHaveAttribute('aria-invalid','true');await expect(field).toBeFocused();
  await expect(settings.getByRole('alert')).toContainText('Wildcards are not supported');await expect(settings.getByRole('alert')).toBeInViewport();
  await expect(settings.getByRole('button',{name:/Remove image sender/})).toHaveCount(1);
 }
 await field.fill('blair@example.com');await settings.getByRole('button',{name:'Add sender',exact:true}).click();
 await expect(settings.getByRole('alert')).toHaveCount(0);await expect(settings.getByRole('button',{name:/Remove image sender/})).toHaveCount(2);
 expect(graph.writes).toEqual([]);
});

test('sender image confirmation is a modal; Cancel and Escape preserve blocking and focus',async({page,graph},info)=>{
 graph.mailMessages[0].body={contentType:'html',content:'<p>Hello</p><img alt="Logo" src="https://assets.example.test/logo.png">'};
 await open(page);
 const trigger=page.getByRole('button',{name:'Always allow images from this sender',exact:true});
 const dialog=page.getByRole('dialog',{name:'Always allow images from this sender?'});
 await trigger.click();await expect(dialog).toBeVisible();
 await expect(dialog).toContainText(graph.mailMessages[0].from!.emailAddress!.address!);
 await expect(dialog).toContainText('Images can reveal when you open an email.');
 await expect(dialog.getByRole('button',{name:'Cancel',exact:true})).toBeFocused();
 await page.screenshot({path:info.outputPath('sender-confirmation.png')});
 await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await expect(dialog).toHaveCount(0);await expect(trigger).toBeFocused();
 await trigger.click();await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(trigger).toBeFocused();
 expect(graph.calls.filter(c=>c.command==='mail_external_image')).toHaveLength(0);
 await expect(page.frameLocator('iframe[title="Formatted email"]').locator('img')).toHaveCount(0);
 expect(graph.writes).toEqual([]);
});

test('sent mail omits sender trust without automatically loading quoted images',async({page,graph})=>{
 graph.mailMessages[0].from={emailAddress:{name:'Test User',address:'me@example.test'}};
 graph.mailMessages[0].body={contentType:'html',content:'<p>My reply</p><img alt="Quoted logo" src="https://assets.example.test/quoted.png">'};
 await open(page);await page.getByRole('button',{name:'HTML',exact:true}).click();
 await expect(page.getByRole('button',{name:'Always allow images from this sender',exact:true})).toHaveCount(0);
 await page.getByText('External images (1)',{exact:true}).click();
 await expect(page.getByRole('button',{name:'Load for this email',exact:true})).toBeVisible();
 expect(graph.calls.filter(c=>c.command==='mail_external_image')).toHaveLength(0);expect(graph.writes).toEqual([]);
});
