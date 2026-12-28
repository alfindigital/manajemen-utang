import {defineConfig} from '@playwright/test'

const origin='http://127.0.0.1:4183'
export default defineConfig({
  testDir:'./e2e',timeout:60000,expect:{timeout:12000},
  use:{baseURL:origin, locale:'id-ID', timezoneId:'Asia/Jakarta',
    viewport:{width:390,height:844}, trace:'off', screenshot:'off', video:'off'},
  projects:[{name:'chromium',use:{browserName:'chromium'}},{name:'webkit',use:{browserName:'webkit'}}],
  webServer:{command:'npm run preview -- --host 127.0.0.1 --port 4183 --strictPort', url:origin,timeout:120000,reuseExistingServer:false},
  workers:2, reporter:'list', forbidOnly:true,
})
