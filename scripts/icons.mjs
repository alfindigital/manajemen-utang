import {readFile} from 'node:fs/promises'
import {chromium} from '@playwright/test'

const svg=await readFile('public/icons/mark.svg','utf8')
const browser=await chromium.launch()
try{
  const page=await browser.newPage({deviceScaleFactor:1})
  await page.setContent('<!doctype html><style>body{margin:0}svg{display:block;width:100vw}</style>'+svg)
  for(const size of [180,192,512]){
    await page.setViewportSize({width:size,height:size})
    await page.screenshot({path:`public/icons/icon-${size}.png`})
  }
}finally{await browser.close()}
