// Build-time replacement for Tauri's core API in demo mode only.
// Do not patch Tauri globals: native invoke is intentionally read-only.
type Handler=(command:string,args:Record<string,any>)=>Promise<unknown>;
let handler:Handler=async()=>{throw Error('Demo data is not initialized. Native fallback is disabled.');};
export function setDemoHandler(next:Handler){handler=next;}
export async function invoke<T>(command:string,args:Record<string,any>={}):Promise<T>{return await handler(command,args) as T;}
export function isTauri(){return false;}
