// Optional real-browser smoke. Start the game separately, install Playwright
// without changing the app's dependency manifest, then run this script.
// All gameplay input below is via real pointer/keyboard/button events; debug
// fields are only read to assert positions, camera and dialogue state.
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const url=process.env.SEC_QUEST_URL || 'http://127.0.0.1:5173/';
const screenshots=process.env.SEC_QUEST_SCREENSHOTS;
if(screenshots)fs.mkdirSync(screenshots,{recursive:true});
const snap=async(p,name)=>{if(screenshots)await p.screenshot({path:path.join(screenshots,name)})};
async function main(){let b;try{b=await chromium.launch({
 executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,
 args:process.env.CHROMIUM_NO_SANDBOX?['--no-sandbox','--mute-audio']:['--mute-audio']
});
for(const width of process.env.EDGE_ONLY?[360,390]:[360,390,1280]){
 const mobile=width<720,height=mobile?(width===360?720:844):900;
 const p=await b.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.goto(url);
 await p.getByRole('button',{name:'Играть →'}).click();await p.waitForFunction(()=>__game.current===__game.scenes.get('levelSelect'));await p.waitForTimeout(300);
 const tap=async q=>mobile?p.touchscreen.tap(q.x,q.y):p.mouse.click(q.x,q.y);
 const play=await p.evaluate(()=>{const b=__game.canvas.getBoundingClientRect();return{x:b.left+836*b.width/960,y:b.top+536*b.height/640}});
 await tap(play);await p.waitForFunction(()=>window.__quest?.active);
 const ready=async()=>{
  if(mobile){await p.locator('.sq-dialog-actions button').first().waitFor();return}
  await p.waitForFunction(()=>__quest.active&&__game.current.dialog.sig.includes(__quest.view().text));
  if(await p.evaluate(()=>__game.current.dialog.shown<__quest.view().text.length))await p.keyboard.press('Enter');
  await p.waitForFunction(()=>{const d=__game.current.dialog,v=__quest.view();return d.sig.includes(v.text)&&d.shown>=v.text.length&&(!v.choices||d.rects.length===v.choices.length)});
 };
 const advance=async()=>{await ready();const prev=await p.evaluate(()=>__quest.view().text);if(mobile)await p.getByRole('button',{name:'Продолжить',exact:true}).click();else await p.keyboard.press('Enter');await p.waitForFunction(prev=>!__quest.active||__quest.view().text!==prev,prev)};
 const choose=async i=>{await ready();const prev=await p.evaluate(()=>__quest.view().text);if(mobile)await p.locator('.sq-dialog-actions button').nth(i).click();else{let q=await p.evaluate(i=>{let r=__game.current.dialog.rects[i],b=__game.canvas.getBoundingClientRect();return{x:b.left+(r.x+r.w/2)*b.width/960,y:b.top+(r.y+r.h/2)*b.height/640}},i);await tap(q)}await p.waitForFunction(prev=>__quest.view()?.text!==prev,prev)};
 await advance();await choose(2);for(let i=0;i<4;i++)await advance();
 await p.waitForFunction(()=>__quest.step==='findHelper'&&!__quest.active);await p.waitForTimeout(350);
 const state=()=>p.evaluate(()=>{const l=__game.current,h=l.hero;return{tile:[h.tx,h.ty],from:[h.fx,h.fy],moving:h.moving,path:h.path.map(p=>[p.x,p.y]),cam:[l.cam.x,l.cam.y],pending:l.pendingTalk,quest:__quest.view()?.speaker??null,destination:l.destination,status:l.movementStatus?.textContent,rejected:l.rejected,task:l.task?.actor.id??null}});
 const point=async(x,y)=>p.evaluate(([x,y])=>{const l=__game.current,b=__game.canvas.getBoundingClientRect();return{x:b.x+2*(x*32+16-l.cam.x)*b.width/__game.canvas.width,y:b.y+2*(y*32+16-l.cam.y)*b.height/__game.canvas.height}},[x,y]);
 const visible=async(x,y)=>{const a=await point(x,y);return p.evaluate(a=>document.elementFromPoint(a.x,a.y)===__game.canvas,a)};
 const settled=()=>p.waitForFunction(()=>!__game.current.hero.moving&&__game.current.hero.path.length===0);
 const arrive=async(x,y)=>{try{await p.waitForFunction(([x,y])=>__game.current.hero.tx===x&&__game.current.hero.ty===y&&!__game.current.hero.moving&&__game.current.hero.path.length===0,[x,y],{timeout:10000})}catch(e){console.log('arrival failed',width,x,y,await state(),await p.evaluate(()=>({contact:__game.input.contact,taps:__game.input.taps})));throw e}assert.deepEqual((await state()).tile,[x,y]);assert.equal((await state()).destination,null)};
 const client=mobile?await p.context().newCDPSession(p):null;
 const touch=async(type,pts=[])=>client.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map((q,i)=>({...q,id:i,radiusX:2,radiusY:2}))});
 if(process.env.EDGE_ONLY){
 // Walk to the actual left boundary in five visible short taps.
 for(const x of [11,8,5,2,0]) { assert(await visible(x,9));await tap(await point(x,9));await arrive(x,9); }
 assert.equal((await state()).cam[0],0);
 console.log(width,'walked to map edge; camera clamp=0, exact tile', (await state()).tile);
 await tap(await point(1,10));await arrive(1,10);
 // A finger held on a selected tile while mobile browser bars change height
 // must either select the original world tile or be explicitly cancelled.
 const edge=await point(2,11);
 await touch('touchStart',[edge]);await p.setViewportSize({width,height:height-70});await p.waitForTimeout(120);await touch('touchEnd',[]);await p.waitForTimeout(200);
 const st=await state();
 if(st.destination||st.moving||st.path.length){await arrive(2,11);console.log(width,'height changed during touch, original world point reached')}
 else {assert.deepEqual(st.tile,[1,10]);await tap(await point(2,11));await arrive(2,11);console.log(width,'height changed during touch, clean cancellation then one tap reaches original point')}
 await p.close();continue;
 }
 if(mobile){
   let q=await point(16,9);assert(await visible(16,9));
   await touch('touchStart',[q]);await p.waitForTimeout(230);assert.deepEqual((await state()).tile,[14,9]);assert.equal((await state()).moving,false);
   await touch('touchEnd',[]);await arrive(16,9);console.log(width,'ordinary no-move touchStart+End arrives 16,9; no movement while finger down');
   q=await point(14,9);await touch('touchStart',[q]);await touch('touchMove',[{x:q.x+40,y:q.y+20}]);await touch('touchEnd',[]);await p.waitForTimeout(300);assert.deepEqual((await state()).tile,[16,9]);
   await touch('touchStart',[q]);await touch('touchCancel',[]);await p.waitForTimeout(300);assert.deepEqual((await state()).tile,[16,9]);
   const q2={x:q.x+50,y:q.y+20};
   await touch('touchStart',[q]);await touch('touchStart',[q,q2]);await touch('touchMove',[{x:q.x-15,y:q.y},{x:q2.x+15,y:q2.y}]);await touch('touchEnd',[]);await p.waitForTimeout(300);assert.deepEqual((await state()).tile,[16,9]);
   await client.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});await p.waitForTimeout(200);
   console.log(width,'drag/cancel/two-finger pinch do not move');
   // Camera follows while a second target is held: the world coordinate at down is retained.
   await tap(await point(14,13));await p.waitForFunction(()=>__game.current.hero.moving&&__game.current.hero.path.length>0);
   const second=await point(13,10);assert(await visible(13,10));
   const cameraBefore=(await state()).cam;
   await touch('touchStart',[second]);await p.waitForTimeout(360);
   const cameraDuring=(await state()).cam;assert.notDeepEqual(cameraBefore,cameraDuring);
   await touch('touchEnd',[]);await arrive(13,10);
   console.log(width,'retarget held across moving camera:',cameraBefore,'→',cameraDuring,'arrives EXACT 13,10');
   // Invalid tap while moving: keep last point. Capture target and feedback together.
   await tap(await point(14,12));
   await p.waitForFunction(()=>__game.current.hero.moving&&__game.current.hero.path.length>0);
   const blocked=await p.evaluate(()=>{const l=__game.current,b=__game.canvas.getBoundingClientRect();for(let y=0;y<20;y++)for(let x=0;x<30;x++){if(!l.tileBlocked(x,y))continue;const q={x:b.x+2*(x*32+16-l.cam.x)*b.width/__game.canvas.width,y:b.y+2*(y*32+16-l.cam.y)*b.height/__game.canvas.height};if(q.x>10&&q.y>80&&q.x<innerWidth-5&&q.y<innerHeight-30&&document.elementFromPoint(q.x,q.y)===__game.canvas)return{...q,tx:x,ty:y}}});
   assert(blocked);await tap(blocked);await p.waitForTimeout(60);const bad=await state();
   assert.deepEqual(bad.destination?.point,{x:14,y:12});assert.match(bad.status,/Туда нельзя пройти/);assert(bad.rejected);await snap(p,width+'-invalid-route.png');await arrive(14,12);
   console.log(width,'invalid tap',blocked.tx,blocked.ty,'preserved exact route 14,12');
   // Stop cancels future steps, not current crossing. Use physical touch on HUD.
   await tap(await point(13,9));await p.waitForFunction(()=>__game.current.hero.moving&&__game.current.hero.path.length>0);
   const stop=await p.getByRole('button',{name:'Остановить движение'}).boundingBox();await tap({x:stop.x+stop.width/2,y:stop.y+stop.height/2});await settled();const stopped=await state();assert.equal(stopped.destination,null);assert.notDeepEqual(stopped.tile,[13,9]);assert.equal(stopped.path.length,0);assert.match(stopped.status,/Остановка/);
   console.log(width,'Stop ends at safe tile',stopped.tile);
   // Height-only viewport resize simulates collapsing browser chrome; first
   // use another ordinary single touch on a known reachable visible tile.
   await p.setViewportSize({width,height:height-66});await p.waitForTimeout(300);
   await tap(await point(14,10));await arrive(14,10);
   await p.setViewportSize({width,height});await p.waitForTimeout(300);await tap(await point(14,12));await arrive(14,12);
   console.log(width,'ordinary taps after browser-bar height resize reach 14,10 and 14,12');
   // Check pixel-level head hit and blank space next to head.
   const head=await p.evaluate(()=>{const l=__game.current,r=l.renderedActors.find(z=>z.actor.id==='police'),b=__game.canvas.getBoundingClientRect();let best;for(let y=r.y+2;y<r.actor.ty*32;y+=.5){for(let x=r.x+2;x<r.x+42;x+=.5){if(l.hitTouchNpc({x,y})?.id==='police'){let q={x:b.x+2*(x-l.cam.x)*b.width/__game.canvas.width,y:b.y+2*(y-l.cam.y)*b.height/__game.canvas.height};if(document.elementFromPoint(q.x,q.y)===__game.canvas)return q}}}return best});
   assert(head);await tap(head);await p.waitForFunction(()=>__quest.view()?.speaker==='police');console.log(width,'actual opaque police head tap opens dialogue');
   await snap(p,width+'-head-dialog.png');
 }else{
   // Desktop original immediate pointerdown and keyboard controls.
   const dest=await point(16,9);await p.mouse.move(dest.x,dest.y);await p.mouse.down();await p.waitForFunction(()=>__game.current.hero.moving||__game.current.hero.path.length);await p.mouse.up();await arrive(16,9);
   await p.keyboard.down('ArrowLeft');await p.waitForFunction(()=>__game.current.hero.moving&&__game.current.hero.dir==='left');await p.keyboard.up('ArrowLeft');await settled();
   const police=await point(15,13);await tap(police);await p.waitForFunction(()=>__quest.view()?.speaker==='police');console.log(width,'desktop pointerdown + keyboard + NPC tap unchanged');
 }
 // Full scripted scene and unsafe choice/recovery, and script-time touches.
 await advance();await choose(0);await choose(0);await advance();await advance();
 if(mobile){
   await p.waitForFunction(()=>__game.current.task?.actor.id==='stranger');
   const busy=await state();assert.match(busy.status,/Подожди/);
   await tap({x:width/2,y:125});await p.waitForTimeout(100);
   const locked=await state();assert.deepEqual(locked.tile,busy.tile);assert.equal(locked.destination,null);
   console.log(width,'script taps ignored with visible wait feedback');
 }
 await p.waitForFunction(()=>__quest.view()?.speaker==='stranger'&&__quest.view()?.choices?.length===3,null,{timeout:15000});
 const normal=await state();await choose(0);assert.equal(await p.evaluate(()=>__quest.view().consequence),true);if(mobile)await p.getByRole('button',{name:'К правилу безопасности'}).click();else await advance();
 await advance();const retry=await state();assert.deepEqual(retry.tile,normal.tile);await choose(1);assert.equal(await p.evaluate(()=>__quest.step),'waitParents');
 assert.deepEqual(errors,[]);console.log(width,'consequence recovery and correct answer verified, no page errors');
 await p.close();
}
}finally{if(b)await b.close()}}
main().catch(e=>{console.error(e);process.exit(1)});
