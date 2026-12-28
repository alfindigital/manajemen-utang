import { build } from 'esbuild'
import type { Page } from '@playwright/test'

// Loaded only in a fresh, blank test document. Nothing in src imports test tooling.
export async function inject(page:Page, entry:string,production=false) {
  const bundle=await build({
    stdin:{contents:entry, resolveDir:process.cwd(),loader:'ts'},
    bundle:true, write:false, platform:'browser', format:'iife', globalName:'fixture',minify:production,
  })
  await page.route('**/isolation',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Test</title>'}))
  await page.goto('/isolation')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
}
