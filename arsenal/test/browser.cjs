// Two independent Chrome contexts. Only input events drive the game.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {setTimeout:sleep}=require('node:timers/promises');
const errors=[];
const origin=process.env.URL||'http://127.0.0.1:8872';
const out='.amp/in/artifacts/';
async function shot(page,name){
  await page.screenshot({path:out+name+'.jpg',quality:88,mask:[page.locator('#pvp-room:visible,#pvp-code:visible:not(:placeholder-shown)')],maskColor:'#172427'});
}
async function fire(page){
  // mouse.click(x,y) also moves the locked pointer, turning the player's aim.
  await page.mouse.down();await page.mouse.up();
}
async function wait(fn,description,timeout=5000){
  const until=Date.now()+timeout;
  do{if(fn())return;await sleep(20)}while(Date.now()<until);
  throw Error('Timeout: '+description);
}
async function peer(browser,name,url=origin){
  const page=await browser.newPage({viewport:{width:1120,height:690}});
  page.setDefaultTimeout(12000);
  const c={page,name,events:[],connections:0};
  await page.addInitScript(()=>{
    const Native=window.WebSocket;
    window.WebSocket=class extends Native {
      constructor(...args){
        super(...args);
        window.dropConnection=()=>this.close();
        let stalled=false;
        this.addEventListener('message',e=>{if(stalled)e.stopImmediatePropagation()});
        window.stallConnection=()=>{stalled=true};
      }
    };
  });
  page.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
  page.on('console',m=>{if(['error','warning'].includes(m.type())){console.log(m.type(),m.text().slice(0,250));if(m.type()==='error')errors.push(m.text().slice(0,200))}});
  page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
    const msg=JSON.parse(payload);
    if(msg.type==='welcome'){c.id=msg.id;c.connections++}
    if(msg.type==='state'){
      c.state=msg;c.me=msg.players.find(p=>p.id===c.id);c.events.push(...msg.events);
    }
  }));
  await page.goto(url);
  await page.locator('#pvp-name').fill(name);
  assert.equal(await page.title(),'Greenwich Office');
  assert.equal(await page.getByRole('heading',{name:/Greenwich Office/i}).count(),1);
  assert.equal(await page.locator('#pvp-form > svg').count(),0);
  return c;
}
async function fly(c,key,stop){
  await c.page.keyboard.down(key);
  try{await wait(()=>stop(c.me),c.name+' '+key)}finally{await c.page.keyboard.up(key)}
  await sleep(180);
}
async function bind(c){
  const page=c.page;
  await page.locator('#pvp-action').waitFor({state:'visible'});
  assert.equal(await page.locator('#pvp-action').textContent(),'EBind');
  await page.keyboard.press('KeyE');
  await wait(()=>c.me.body,c.name+' bind');
  await sleep(300);
  console.log('Bound',c.name,c.me.body,c.me.hp,c.me.yaw);
  const body=c.me.body;
  await page.keyboard.press('KeyV');
  await sleep(120);assert.equal(c.me.body,body);
}
async function look(shooter,yaw,pitch){
  const {page}=shooter;
  await page.bringToFront();
  if(!await page.evaluate(()=>!!document.pointerLockElement))await page.mouse.click(560,345);
  await page.waitForFunction(()=>document.pointerLockElement);
  const p=shooter.me;
  // Synthetic mouse movement through the actual pointer-lock handler, no game API.
  await page.evaluate(([movementX,movementY])=>window.dispatchEvent(new MouseEvent('mousemove',{movementX,movementY})),[Math.round((p.yaw-yaw)/.0023),Math.round((p.pitch-pitch)/.0023)]);
  await sleep(350);
  console.log('aim',yaw,pitch,'actual',shooter.me.yaw,shooter.me.pitch);
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,args:['--mute-audio','--enable-gpu','--ozone-platform=x11','--use-angle=gl-egl']});
  let a,b;
  try{
    a=await peer(browser,'Jade');const page=a.page;
    await sleep(500);await shot(page,'lobby');
    assert.equal(await page.locator('#pvp-bots,#pvp-difficulty,#pvp-seat').count(),0);
    await page.locator('#pvp-time').fill('1');await page.locator('#pvp-create').click();
    await wait(()=>a.me,'create');
    assert.match(a.state.code,/^[A-HJ-NP-Z2-9]{6}$/);
    assert.equal(a.state.waiting,true);
    await page.locator('#pvp-start').waitFor();
    assert.equal(await page.locator('#pvp-clock').isVisible(),false);
    assert.ok(await page.locator('#pvp-invite').isVisible());
    assert.ok(await page.locator('#pvp-assistant').isVisible());
    assert.equal(a.state.players.length,1);
    await shot(page,'waiting');
    await page.locator('#pvp-start').click();
    await wait(()=>!a.state.waiting,'start');
    await page.waitForFunction(()=>document.pointerLockElement);
    await page.locator('#pvp-clock').waitFor();
    const sharing=page.locator('#pvp-room:visible,#pvp-count:visible,#pvp-invite:visible');
    assert.equal(await sharing.count(),0);
    assert.doesNotMatch(await page.locator('#pvp-play').innerText(),/Invite|Room/i);
    await shot(page,'solo');
    await page.evaluate(()=>{navigator.clipboard.writeText=async value=>{window.link=value}});
    await page.keyboard.press('KeyI');
    await page.getByText('Invite copied',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>window.link),`${new URL(origin).origin}/#room=${a.state.code}`);
    assert.ok(await page.evaluate(()=>!!document.pointerLockElement),'Sharing keeps the mouse in play');
    await page.evaluate(()=>{
      window.link=null;
      document.exitPointerLock();
      // Capture the browser's copy event without replacing the tester's clipboard.
      document.addEventListener('copy',e=>{window.code=getSelection().toString();e.preventDefault()},{once:true});
    });
    await page.locator('#pvp-room').click();
    assert.equal(await sharing.count(),3);
    assert.equal(await page.locator('#pvp-invite kbd').innerText(),'I');
    await page.keyboard.press('Control+c');
    const copied=await page.evaluate(()=>window.code);
    assert.equal(copied,a.state.code);
    await page.getByRole('button',{name:'Copy invite'}).click();
    const link=await page.evaluate(()=>window.link);
    assert.equal(link,`${new URL(origin).origin}/#room=${copied}`);
    const roster=page.getByRole('list',{name:'Live scores'});
    await roster.waitFor();
    assert.doesNotMatch(await page.locator('#pvp-play').innerText(),/Ghost|WASD|Click to play/i);
    assert.deepEqual(await roster.getByRole('listitem').allTextContents(),['Jade0']);
    await shot(page,'invite');
    b=await peer(browser,'Amber',link.toLowerCase());
    await b.page.setViewportSize({width:1366,height:768});
    assert.equal(await b.page.locator('#pvp-code').inputValue(),copied);
    assert.equal(await b.page.locator('#pvp-create').isVisible(),false);
    assert.equal(b.connections,0);
    await shot(b.page,'lobby-laptop');
    const field=b.page.locator('#pvp-code');
    await b.page.locator('#pvp-back').click();
    assert.equal(await field.inputValue(),'');
    await b.page.goto(link);
    await b.page.locator('#pvp-back').waitFor();
    assert.equal(await field.inputValue(),copied);
    await b.page.goBack();
    await b.page.locator('#pvp-create').waitFor();
    assert.equal(await field.inputValue(),'');
    // Exercise the paste handler without touching the desktop clipboard.
    for(const [value,expected] of [['https://example.org/#room='+copied,''],[link.toLowerCase(),copied]]){
      await field.evaluate((input,value)=>{
        const clipboardData=new DataTransfer();
        clipboardData.setData('text/plain',value);
        input.dispatchEvent(new ClipboardEvent('paste',{clipboardData,cancelable:true,bubbles:true}));
      },value);
      assert.equal(await field.inputValue(),expected);
    }
    assert.equal(b.connections,0);
    await b.page.locator('#pvp-name').press('Enter');
    await wait(()=>a.state.players.length===2&&b.me,'join');
    assert.equal(a.state.code,b.state.code);
    await b.page.locator('#pvp-clock').waitFor();
    assert.equal(await b.page.locator('#pvp-room').isVisible(),false);
    assert.equal(new URL(b.page.url()).hash,'');
    await roster.getByText('Amber',{exact:true}).waitFor();
    assert.equal(await page.locator('#pvp-count').innerText(),'2');
    await shot(page,'joined');
    console.log('Joined',a.me.id,b.me.id);
    await sleep(350);await shot(b.page,'ghost');
    const rift=b.page.locator('#pvp-rift');
    assert.equal(await rift.isVisible(),false,'joining as a ghost is not a death');
    assert.equal(await b.page.locator('#pvp-hint').textContent(),'Bind to a statue');
    await fly(b,'KeyD',p=>p.x>=2.8);
    await fly(b,'KeyW',p=>p.z<=17.5);
    await bind(b);
    await page.bringToFront();
    // Sharing a room releases the mouse. Click back in before following bearings.
    await page.mouse.click(560,345);
    await page.waitForFunction(()=>document.pointerLockElement);
    await fly(a,'KeyA',p=>p.x<=-2.8);
    await fly(a,'KeyW',p=>p.z<=17.5);
    assert.equal(await page.locator('#pvp-health').isVisible(),false);
    await shot(page,'bind');await bind(a);
    assert.equal(a.me.body,'b0');assert.equal(b.me.body,'b1');
    const hint=page.locator('#pvp-hint');
    const needle=()=>hint.evaluate(el=>new DOMMatrix(getComputedStyle(el,'::after').transform).toJSON());
    // From Kestrel the Colt is slightly right of centre, the Winchester is left.
    const colt=await needle();
    assert(colt.a>.95&&colt.b>0);
    assert.equal(await hint.innerText(),'Weapon · 10 m');
    await shot(page,'bound');
    assert(Math.abs(Math.cos(a.me.yaw)+1)<.01,'binding faces gallery');
    await page.keyboard.down('Shift');
    await fly(a,'KeyD',p=>p.x<=-4.35);
    await fly(a,'KeyW',p=>p.z>=25.1);
    await page.keyboard.up('Shift');
    await page.locator('#pvp-action').waitFor({state:'visible'});
    assert.equal(await hint.innerText(),'');
    await shot(page,'take');
    await page.keyboard.press('KeyE');
    await wait(()=>a.me.weapon,'pickup');
    assert.equal(a.me.mag,6);assert.equal(a.me.reserve,0);
    console.log(a.me.weapon,'initial mag',a.me.mag);
    const dx=b.me.x-a.me.x,dz=b.me.z-a.me.z;
    const identity=page.locator('#pvp-identity');
    assert.equal(await identity.isVisible(),false);
    await look(a,Math.atan2(-dx,-dz),Math.atan2(-.67,Math.hypot(dx,dz)));
    await identity.waitFor({timeout:2000});
    assert.equal(await identity.textContent(),b.name);
    await shot(page,'armed');
    for(const c of [a,b])await c.page.evaluate(()=>{
      window.pulses=[];
      function sample(){
        for(const id of ['pvp-hit','pvp-damage']){
          const node=document.getElementById(id);
          if(+getComputedStyle(node).opacity>.25)window.pulses.push(node.classList.contains('pvp-lethal')?'lethal':id);
        }
        requestAnimationFrame(sample);
      }
      sample();
    });
    // Stall before the game sees the press, longer than the server's 250 ms
    // input timeout. A new click must still fire, a held trigger must not repeat.
    await page.evaluate(()=>window.addEventListener('mousedown',()=>{
      const until=performance.now()+350;
      while(performance.now()<until){}
    },{capture:true,once:true}));
    await page.mouse.down();
    // The Colt is ahead and to Bryce's right. Only the victim sees that arc.
    const arc=b.page.locator('#pvp-damage svg');
    await arc.waitFor({state:'visible'});
    const bearing=await arc.evaluate(el=>parseFloat(getComputedStyle(el).rotate));
    assert(bearing>35&&bearing<55);
    assert.equal(await page.locator('#pvp-damage svg').isVisible(),false);
    await sleep(750);await page.mouse.up();
    assert.equal(a.me.mag,5,'holding a revolver fires once');
    assert.equal(b.me.hp,58);
    assert(await page.evaluate(()=>window.pulses.includes('pvp-hit')));
    assert(await b.page.evaluate(()=>window.pulses.includes('pvp-damage')));
    await fire(page);await sleep(900);await fire(page);
    await wait(()=>!b.me.body&&a.me.score===1,'kill via mouse');
    await page.waitForFunction(()=>window.pulses.includes('lethal'));
    await rift.waitFor({state:'visible',timeout:1000});
    assert.equal(await page.locator('#pvp-rift').isVisible(),false,'only the victim leaves a statue');
    await shot(page,'kill');
    assert.equal(a.me.score,1);assert.equal(b.me.hp,0);
    assert.equal(await roster.isVisible(),false);
    await page.keyboard.down('Tab');
    await roster.waitFor();
    assert.equal(await sharing.count(),0);
    assert.deepEqual(await roster.getByRole('listitem').allTextContents(),['Jade1','Amber0']);
    await shot(page,'live');
    await page.keyboard.up('Tab');
    await roster.waitFor({state:'hidden'});
    assert(await page.evaluate(()=>!!document.pointerLockElement));
    console.log('Kill and ghost',a.me.score,b.me.body,a.events.map(e=>e.type));
    await b.page.getByText('Killed by '+a.name,{exact:true}).waitFor({state:'visible'});
    assert.equal(await arc.isVisible(),false);
    await shot(b.page,'death');
    await b.page.keyboard.down('Space');
    await wait(()=>b.me.y>=4.1,'fly to the next floor');
    await bind(b);
    assert.equal(b.me.level,1);
    assert.equal(b.me.jumps,0,'ascending through possession must not trigger a jump');
    await b.page.keyboard.up('Space');
    console.log('Rebound',b.me.body);
    assert.equal(await b.page.locator('#pvp-notice').isVisible(),false,'new life clears the death notice');
    await shot(b.page,'upstairs');
    await look(a,Math.PI,0);
    assert.equal(await identity.isVisible(),false,'look away clears the player name');
    for(let i=0;i<3;i++){await fire(page);await sleep(850)}
    assert.equal(a.me.mag,0);
    await fire(page);await sleep(220);
    assert.equal(a.events.filter(e=>e.type==='fire').length,6);
    assert.deepEqual(a.events,b.events,'both clients received the same shots and impacts');
    // Facing the river at the Colt rack, the gallery supply is behind and right.
    assert.match(await hint.innerText(),/^Ammo · [56] m$/);
    const first=await needle();
    assert(first.a<0&&first.b>0);
    await shot(page,'empty');
    await look(a,0,0);
    const turned=await needle();
    assert(turned.a>0&&turned.b<0);
    await shot(page,'supply');
    await look(a,Math.PI,0);
    await page.keyboard.down('Shift');
    await fly(a,'KeyD',p=>p.x<=-7.65);
    await fly(a,'KeyS',p=>p.z<=21.85);
    await wait(()=>a.me.reserve===15,'walk over cache');
    await page.getByText('R  ·  Reload',{exact:true}).waitFor();
    assert.equal(await hint.evaluate(el=>getComputedStyle(el,'::after').content),'none');
    await shot(page,'resupplied');
    await fly(a,'KeyW',p=>p.z>=25.1);
    await fly(a,'KeyA',p=>p.x>=4.25);
    await page.keyboard.up('Shift');
    await page.locator('#pvp-action').waitFor({state:'visible'});
    assert.equal(await page.locator('#pvp-action').textContent(),'EWinchester Model 1873');
    await shot(page,'swap');
    await page.keyboard.press('KeyE');
    await wait(()=>a.me.weapon==='winchester-1873','swap to rifle');
    await wait(()=>b.state.players.find(p=>p.id===a.id).weapon==='winchester-1873','remote sees replacement');
    await page.keyboard.press('Digit1');await page.keyboard.press('KeyQ');
    await sleep(180);
    assert.equal(a.me.weapon,'winchester-1873');
    assert.equal(await page.locator('#pvp-gun small').textContent(),'Winchester Model 1873');
    assert.deepEqual([a.me.mag,a.me.reserve],[0,15]);
    await page.keyboard.press('KeyR');
    await wait(()=>a.me.reloadAt,'reload started');
    await page.mouse.down();await sleep(450);await shot(page,'reload');
    await wait(()=>a.me.mag>0&&a.me.mag<15,'individual Winchester rounds');
    assert.equal(a.me.mag+a.me.reserve,15);
    await wait(()=>!a.me.reloadAt,'reload completed',6500);
    await sleep(250);await page.mouse.up();
    assert.deepEqual([a.me.mag,a.me.reserve],[15,0]);
    await fire(page);
    await wait(()=>a.me.mag===14,'new trigger after reload');
    await page.keyboard.down('Shift');
    await fly(a,'KeyD',p=>p.x<=-4.25);
    await page.keyboard.up('Shift');
    await page.locator('#pvp-action').waitFor({state:'visible'});
    await page.keyboard.press('KeyE');
    await wait(()=>a.me.weapon==='colt-saa','swap back to revolver');
    assert.deepEqual([a.me.mag,a.me.reserve],[6,8]);
    await wait(()=>b.state.players.find(p=>p.id===a.id).weapon==='colt-saa','remote sees swap');
    assert.deepEqual(a.events,b.events);
    console.log('Empty → cache → swap → reload → shoot → swap back: 6 loaded + 8 reserve');
    await fire(page);
    await wait(()=>a.me.mag===5,'one spent chamber');
    await page.keyboard.press('KeyR');
    await wait(()=>a.me.reloadAt,'Colt top-up started');
    await wait(()=>!a.me.reloadAt,'one chamber, not a full cylinder',2200);
    assert.deepEqual([a.me.mag,a.me.reserve],[6,7]);
    if(!process.env.SHORT){
      const before=a.id,code=a.state.code;
      await page.evaluate(()=>window.dropConnection());
      await page.getByText('Greenwich Office · Reconnecting…').waitFor({state:'visible'});
      await shot(page,'reconnect');
      await wait(()=>a.connections===2&&a.me.online,'socket recovery');
      await page.locator('#pvp-notice').waitFor({state:'hidden'});
      assert.deepEqual([a.id,a.state.code,a.me.weapon,a.me.mag,a.me.reserve],[before,code,'colt-saa',6,7]);
      await page.reload();await page.locator('#pvp-play').waitFor({state:'visible'});
      await sleep(400);assert.equal(a.me.score,1);assert.equal(a.me.body,'b0');
      assert.equal(a.me.weapon,'colt-saa');
      assert.deepEqual([a.me.mag,a.me.reserve],[6,7]);
      console.log('Reload recovered',a.me.weapon,a.me.score);
      await wait(()=>a.state.ended&&b.state.ended,'expiry',65000);
      const scores=p=>p.locator('#pvp-end tbody td').allTextContents();
      const expected=['1','Jade','1','0','3 / 8','38%','2','Amber','0','1','0 / 0','–'];
      for(const p of [page,b.page]){
        await p.locator('#pvp-end').waitFor({state:'visible'});
        assert.match(await p.locator('#pvp-end').innerText(),/Greenwich Office/i);
        assert.deepEqual(await scores(p),expected);
      }
      await shot(b.page,'scores-laptop');
      await shot(page,'scores');
      const history=page.locator('#pvp-history');
      await history.locator('summary').click();
      assert.match(await history.locator('output').textContent(),/Jade eliminated Amber$/);
      await history.getByRole('button',{name:'Previous point'}).click();
      assert.deepEqual(await history.locator('b').allTextContents(),['0','0']);
      await history.getByRole('button',{name:'Next point'}).click();
      assert.deepEqual(await history.locator('b').allTextContents(),['1','0']);
      await shot(page,'progression');
      await history.locator('summary').click();
      await page.getByRole('button',{name:'Rematch'}).click();
      await b.page.getByRole('button',{name:'Accept'}).waitFor();
      const previous=b.connections;
      await b.page.evaluate(()=>window.dropConnection());
      await b.page.locator('#pvp-rematch').waitFor({state:'hidden'});
      await shot(b.page,'interrupted');
      await wait(()=>b.connections>previous,'return to scoreboard');
      for(const p of [page,b.page]){
        await p.getByRole('button',{name:'Rematch'}).waitFor();
        await p.getByText(/vote again/i).waitFor();
        assert.deepEqual(await scores(p),expected);
      }
      await b.page.getByRole('button',{name:'Rematch'}).click();
      await page.getByRole('button',{name:'Accept'}).click();
      await wait(()=>!a.state.ended&&!b.state.ended,'fresh votes start rematch');
      assert.notEqual(a.state.code,code);assert.equal(a.state.code,b.state.code);
      assert(a.state.players.every(p=>p.online&&!p.score&&!p.body));
      console.log('Both scores survived a results disconnect; only two fresh votes started the next round');

      // Both top-floor rifles are in reach. Stand nearer the AK, then
      // turn to the R1 without moving and check what the other player sees.
      await fly(a,'Space',p=>p.y>=13);
      await fly(a,'KeyA',p=>p.x<=-2.8);
      await fly(a,'KeyW',p=>p.z<=17.3);
      await bind(a);
      await fly(a,'KeyD',p=>p.x<=-4.73);
      await page.keyboard.down('Shift');
      await fly(a,'KeyW',p=>p.z>=25.15);
      await page.keyboard.up('Shift');
      assert(a.me.x>-5.15,'AK is closer');
      const action=page.locator('#pvp-action');
      await look(a,-2.4,-.25);
      assert.equal(await action.textContent(),'EAK-47');
      await look(a,2.2,-.21);
      assert.equal(await action.textContent(),'ESouth African R1');
      await page.keyboard.press('KeyE');
      await wait(()=>b.state.players.find(p=>p.id===a.id).weapon==='sa-r1','remote sees the selected R1');
      await action.waitFor({state:'hidden'});
      await look(a,-2.4,-.25);
      assert.equal(await action.textContent(),'EAK-47');
    }
    await b.page.evaluate(()=>document.exitPointerLock());
    await b.page.locator('#pvp-leave').click();
    await b.page.getByRole('button',{name:'Leave match?'}).click();
    await field.waitFor();
    assert.equal(await field.inputValue(),'','A pasted invite is not reused after Leave');
    await b.page.locator('#pvp-name').press('Enter');
    await b.page.locator('#pvp-start').waitFor();
    const waitingRoom=b.state.code,connections=b.connections;
    // The server starts but this socket never delivers the transition to the page.
    await b.page.evaluate(()=>window.stallConnection());
    await b.page.locator('#pvp-start').click();
    await b.page.locator('#pvp-clock').waitFor();
    assert.equal(b.connections,connections+1);
    assert.equal(b.state.code,waitingRoom);
    assert.notEqual(b.state.code,a.state.code);
    await b.page.goto(`${origin}/#room=${a.state.code}`);
    await b.page.evaluate(()=>document.exitPointerLock());
    await b.page.locator('#pvp-leave').click();
    await b.page.getByRole('button',{name:'Leave match?'}).click();
    await b.page.locator('#pvp-back').waitFor();
    assert.equal(await field.inputValue(),a.state.code,'A new invitation waits until the player leaves');
    assert.deepEqual(errors,[]);
  }catch(e){
    console.error(e,a?.me,b?.me);
    if(a)await shot(a.page,'failure');process.exitCode=1;
  }finally{await browser.close()}
})();
