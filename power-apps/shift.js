// Opening Shift owns its objective and clock; the original solo owns the world.
const shiftRun={active:true,remaining:480,floors:new Set(),message:'',until:0};
const clockText=seconds=>`${Math.floor(Math.ceil(seconds)/60)}:${String(Math.ceil(seconds)%60).padStart(2,'0')}`;

function initShift(){
  const start=active=>{
    shiftRun.active=active;toggleRelay(false);_unlockSound();startRound();surface.focus({preventScroll:true});
  };
  $('enter').onclick=()=>start(true);
  $('relay-enter').onclick=()=>start(false);
  $('shift-again').onclick=()=>start(true);
  $('shift-explore').onclick=()=>start(false);
  $('enter').disabled=$('relay-enter').disabled=false;
  $('shift-loading').hidden=true;
  $('shift-floors').replaceChildren(...directory.map(info=>{
    const badge=document.createElement('span');badge.textContent=info.id;
    badge.setAttribute('aria-label',info.name+' pending');return badge;
  }));
  // Never capture the pointer or navigate the Power Apps host's history.
  addEventListener('blur',()=>{if(state==='playing')show('paused')});
  surface.addEventListener('pointercancel',()=>{
    drag=null;stick.set(0,0);_held.clear();
  });
  surface.addEventListener('webglcontextlost',event=>{
    event.preventDefault();show('paused');
    $('paused').querySelector('h1').textContent='Graphics paused';
  });
  surface.addEventListener('webglcontextrestored',()=>{
    $('paused').querySelector('h1').textContent='PAUSED';
  });
}

function resetShift(){
  shiftRun.remaining=480;shiftRun.floors.clear();shiftRun.message='';shiftRun.until=0;score=0;
  $('restart').textContent=shiftRun.active?'Restart shift':'Return to entrance';
  $('debug').hidden=shiftRun.active;
  $('relay-toggle').hidden=shiftRun.active;
  $('tip').textContent='Shift run · Space jump ×2 · V switch · Z/X turn · F plan · C close-up · P pause';
}

function stepShift(dt){
  if(!shiftRun.active)return;
  shiftRun.remaining=Math.max(0,shiftRun.remaining-dt);
  if(shiftRun.remaining===0){
    endRound(false,{title:'SHIFT COMPLETE',detail:`${shiftRun.floors.size} of 4 floors restored. Take another shift, or explore at your own pace.`});
    return;
  }
  if(!shiftRun.floors.has(level)&&desks.some(desk=>desk.awake)){
    shiftRun.floors.add(level);score+=1000;
    shiftRun.message=`${directory[level].name} online. ${shiftRun.floors.size} of 4 floors restored.`;
    shiftRun.until=performance.now()+5000;
  }
  if(shiftRun.floors.size===4&&level===0&&!lift.riding&&flight===null&&
      Math.hypot(player.position.x,player.position.z-21)<2.2){
    score+=Math.ceil(shiftRun.remaining)*10;
    endRound(true,{title:'OFFICE ONLINE',detail:`All four floors restored with ${clockText(shiftRun.remaining)} to spare. ${formatScore(score)} points.`});
  }
}

function drawShift(){
  const visible=shiftRun.active&&state==='playing';
  $('shift').hidden=!visible;
  if(!visible)return;
  $('shift-clock').textContent=clockText(shiftRun.remaining);
  $('shift-clock').classList.toggle('urgent',shiftRun.remaining<60);
  for(const [i,badge] of [...$('shift-floors').children].entries()){
    const done=shiftRun.floors.has(i);
    badge.classList.toggle('done',done);badge.classList.toggle('current',i===level);
    badge.setAttribute('aria-label',`${directory[i].name} ${done?'online':'pending'}`);
  }
  const complete=shiftRun.floors.size===4;
  const next=directory.findIndex((_,i)=>!shiftRun.floors.has(i));
  let destination;
  if(!complete&&!shiftRun.floors.has(level)){
    destination=desks.filter(d=>!d.awake).reduce((best,d)=>{
      const distance=Math.hypot(d.x-player.position.x,d.z-player.position.z);
      return !best||distance<best.distance?{x:d.x,z:d.z,number:d.number,distance}:best;
    },null);
    $('shift-goal').textContent=`${directory[level].name}: wake a Dell`;
  }else{
    destination={x:complete&&level===0?0:-9,z:complete&&level===0?21:16};
    $('shift-goal').textContent=complete?'Return to reception on G':`Next: ${directory[next].id} · ${directory[next].name}`;
  }
  const dx=destination.x-player.position.x,dz=destination.z-player.position.z;
  const angle=Math.atan2(dx,-dz)+yaw;
  const arrow=$('shift-route');
  arrow.style.setProperty('--bearing',`${angle}rad`);
  arrow.textContent=destination.number
    ?`Desk ${destination.number} · ${Math.ceil(destination.distance)} m`
    :complete&&level===0?'Reception · '+Math.ceil(Math.hypot(dx,dz))+' m':'Lift to your left in the hall · stairs to your right';
  const message=performance.now()<shiftRun.until?shiftRun.message
    :hallAction()==='Scan pass'?'E · Scan pass'
    :!shiftRun.floors.has(level)&&nearbyDesk()?'E · Wake Dell':'';
  $('shift-message').textContent=message;
  $('shift-message').hidden=!message;
}
