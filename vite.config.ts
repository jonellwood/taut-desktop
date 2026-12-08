import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import {fileURLToPath} from 'node:url';
export default defineConfig(({mode})=>({
 plugins:[svelte()],clearScreen:false,
 resolve:{alias:mode==='demo'?[{find:/^@tauri-apps\/api\/core$/,replacement:fileURLToPath(new URL('./src/demo/core.ts',import.meta.url))}]:[]},
 server:{host:'127.0.0.1',port:1420,strictPort:true},envPrefix:['VITE_'],
}));
