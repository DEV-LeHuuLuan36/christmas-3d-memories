import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests', workers: 1, timeout: 60000,
  use: { baseURL: process.env.TEST_URL || 'http://127.0.0.1:4181/christmas-3d-memories/', channel: process.env.BROWSER_CHANNEL || undefined },
  webServer: process.env.TEST_URL ? undefined : { command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4181 --strictPort', url: 'http://127.0.0.1:4181/christmas-3d-memories/' },
  projects: [{ name:'desktop', use:{viewport:{width:1440,height:900}} },{ name:'mobile',use:{viewport:{width:390,height:844}, hasTouch:true,isMobile:true,deviceScaleFactor:3}}]
});
