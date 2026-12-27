// Compare the furnished browser scene with the collision boxes used on the server.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,args:['--mute-audio','--enable-gpu','--ozone-platform=x11','--use-angle=gl-egl']});
 try {
  const page=await browser.newPage({viewport:{width:1080,height:680}});
  page.on('pageerror',e=>console.error(e.stack));
  await page.route('**/game.js',route=>{
   const source=fs.readFileSync('public/game.mjs','utf8');
   return route.fulfill({contentType:'text/javascript',body:source+'\nwindow.result=suites.map(s=>s.blockers);'});
  });
  await page.goto(process.env.URL||'http://127.0.0.1:8814/');
  await page.waitForFunction(()=>window.result,null,{timeout:10000});
  const result=await page.evaluate(()=>window.result);
  assert.equal(result.length,4);
  console.log('Collision boxes per floor:',result.map(a=>a.length));
  if(JSON.stringify(result)!==fs.readFileSync('shared/blockers.json','utf8')){
   fs.mkdirSync('.amp/in',{recursive:true});
   fs.writeFileSync('.amp/in/blockers.json',JSON.stringify(result));
   assert.fail('Office layout changed. Review .amp/in/blockers.json against shared/blockers.json before rebuilding.');
  }
 } finally {await browser.close()}
})();
