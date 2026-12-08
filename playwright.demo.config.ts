import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'./tests/demo',outputDir:'test-results-demo',fullyParallel:true,workers:2,
 use:{baseURL:'http://127.0.0.1:1422'},
 projects:[{name:'chromium',use:{...devices['Desktop Chrome']}},{name:'webkit',use:{...devices['Desktop Safari']}}],
 webServer:{command:'npm run dev:demo',url:'http://127.0.0.1:1422',reuseExistingServer:false},
});
