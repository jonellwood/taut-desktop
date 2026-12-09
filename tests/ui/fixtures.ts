import {readFileSync} from 'node:fs';
export const releaseVersion:string=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url),'utf8')).version;
import { test as base, expect, type Page } from '@playwright/test';

export {me,alex,blair,casey,image,chat,message,MockGraph} from '../../src/demo/mock-graph';
export type {TestMember,TestChat,MockMessage} from '../../src/demo/mock-graph';
import {MockGraph,casey,alex,type Call} from '../../src/demo/mock-graph';

export const test = base.extend<{ graph: MockGraph; showRelease:boolean }>({
  showRelease:[false,{option:true}],
  graph: async ({ page, context,showRelease }, use) => {
    const graph = new MockGraph();
    const external: string[] = [];
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    // No native runtime, OAuth session, Microsoft endpoint, or real external opener.
    await context.route('**/*', route => {
      if (new URL(route.request().url()).origin === 'http://127.0.0.1:1421') return route.continue();
      external.push(route.request().url());
      return route.abort('blockedbyclient');
    });
    await page.exposeFunction('__mockInvoke', (command: string, args: Call['args']) => graph.invoke(command, args));
    await page.addInitScript(({version,showRelease}) => {
      if(window.top!==window)return;
      if(!showRelease)localStorage.setItem('taut-whats-new-seen',version);
      (window as any).__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener:(event:string)=>{delete (window as any).__mockEvents?.[event];}};
      Object.defineProperty(window, '__TAURI_INTERNALS__', {
        value: {
          transformCallback:(callback:Function)=>{const id=Math.floor(Math.random()*1e9);(window as any).__mockCallbacks??={};(window as any).__mockCallbacks[id]=callback;return id;},
          unregisterCallback:(id:number)=>{delete (window as any).__mockCallbacks?.[id];},
          invoke: (command: string, args: Record<string, any>) => {
            if(command==='plugin:event|listen'){(window as any).__mockEvents??={};(window as any).__mockEvents[args.event]=(window as any).__mockCallbacks[args.handler];return Promise.resolve(1);}
            if(command==='plugin:event|unlisten')return Promise.resolve();
            return (window as any).__mockInvoke(command,args);
          }
        },
      });
    },{version:releaseVersion,showRelease});
    const now = new Date('2026-01-01T00:00:00Z');
    await page.clock.install({ time: now });
    // Pause ahead of installation time so a slow browser cannot advance past it.
    await page.clock.pauseAt(new Date(now.getTime()+60_000));
    await use(graph);
    expect(graph.unexpected, 'All IPC must use explicit mocks').toEqual([]);
    expect(external, 'Browser must never contact an external service').toEqual([]);
    expect(errors, 'No unhandled browser errors').toEqual([]);
  },
});
export { expect };
export async function signIn(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  if((page.viewportSize()?.width??1440)<=700)await expect(page.getByRole('button',{name:'New conversation',exact:true})).toBeEnabled();
  else await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeEnabled();
  await row(page,alex.displayName).click();
  await expect(page.locator('.conversation-header')).toContainText(alex.displayName);
}
export async function choosePerson(page: Page, name: string) {
  await page.getByRole('button', { name: 'New conversation', exact: true }).click();
  await page.getByLabel('Find a coworker').fill(name);
  await page.clock.runFor(350);
  await page.getByRole('option', { name: new RegExp(name) }).click();
}
export async function openDraft(page: Page, name = casey.displayName) {
  await choosePerson(page, name);
  await page.getByRole('button', { name: 'Open draft', exact: true }).click();
  await expect(page.locator('.conversation-header')).toContainText(name);
}
export function row(page: Page, name: string) {
  return page.getByRole('button', { name: new RegExp(name) }).filter({ has: page.locator('.chat-copy') });
}
export type { Page } from '@playwright/test';
