// World activities share the office's playing clock, movement and floor selection.
// The host calls step only while playing and includes blocked in its collision test.
const challenges=(()=>{
  const list=[
    {id:'slalom',name:'Aisle slalom',description:'70 seconds. Weave through five numbered gates and bring the baton back. Mind the cones.'},
    {id:'relay',name:'Parcel relay',description:'150 seconds. Carry three express parcels between three floors. Choose the stairs or the lift.'},
    {id:'signals',name:'Signal sweep',description:'75 seconds. Catch eight roaming signals in reception. Work around the service trolleys.'}
  ];
  let run=null,hud=null,resultAge=0;
  const records=new Map();
  const $c=id=>document.getElementById('challenge-'+id);

  function init(){
    if(hud)return;
    hud=document.createElement('aside');hud.id='challenge';hud.hidden=true;
    hud.setAttribute('aria-label','World activity');
    hud.innerHTML='<header><span id="challenge-category">DELL / WORLD ACTIVITIES</span><time id="challenge-clock"></time></header>'+
      '<h2 id="challenge-title"></h2><div id="challenge-pips" aria-hidden="true"></div>'+
      '<p id="challenge-goal" role="status" aria-live="polite"></p>'+
      '<p id="challenge-route"><span id="challenge-arrow" aria-hidden="true">↑</span><span id="challenge-distance"></span></p>'+
      '<p id="challenge-hint"></p><button id="challenge-stop" type="button">End activity</button>';
    document.body.append(hud);
    $c('stop').onclick=()=>{
      if(run)finish(false,true);
      else stop();
      renderer.domElement.focus({preventScroll:true});
    };
  }

  function mesh(parent,geometry,material,x,y,z,sx=1,sy=1,sz=1){
    const object=new T.Mesh(geometry,material);
    object.position.set(x,y,z);object.scale.set(sx,sy,sz);parent.add(object);
    return object;
  }

  function label(text){
    const board=document.createElement('canvas');board.width=256;board.height=128;
    const ctx=board.getContext('2d');
    ctx.fillStyle='#152c30';ctx.fillRect(0,0,256,128);
    ctx.strokeStyle='#f3d397';ctx.lineWidth=8;ctx.strokeRect(4,4,248,120);
    ctx.fillStyle='#fff5dc';ctx.font='bold 54px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,128,65);
    const map=new T.CanvasTexture(board);map.colorSpace=T.SRGBColorSpace;
    return new T.MeshBasicMaterial({map,side:T.DoubleSide});
  }

  function beacon(text,colour){
    const group=new T.Group();
    const material=new T.MeshBasicMaterial({color:colour});
    const ring=mesh(group,new T.TorusGeometry(.76,.045,8,40),material,0,.045,0);
    ring.rotation.x=-Math.PI/2;
    const core=new T.Group();core.position.y=.85;group.add(core);
    if(run.id==='relay'&&text!=='FLOOR'){
      const box=new T.BoxGeometry();
      mesh(core,box,new T.MeshStandardMaterial({color:0xc18b51,roughness:.8}),0,0,0,.48,.38,.4);
      mesh(core,box,material,0,.195,0,.1,.015,.41);
      mesh(core,box,material,0,0,.205,.1,.39,.015);
      mesh(core,box,new T.MeshBasicMaterial({color:0xfff4de}),.12,.04,.211,.14,.1,.01);
    }else mesh(core,new T.OctahedronGeometry(.25),material,0,0,0);
    const card=mesh(group,new T.PlaneGeometry(1.05,.525),label(text),0,2.65,0);
    run.world.add(group);
    return {group,core,ring,card};
  }

  function obstacle(x,z,w,d,style='rail'){
    const group=new T.Group();group.position.set(x,0,z);run.world.add(group);
    const amber=new T.MeshStandardMaterial({color:0xeab766,roughness:.5});
    const dark=new T.MeshStandardMaterial({color:0x244247,roughness:.65});
    const white=new T.MeshBasicMaterial({color:0xfff2ce});
    const cube=new T.BoxGeometry();
    if(style==='cart'){
      mesh(group,cube,dark,0,.43,0,w,.68,d);
      mesh(group,cube,amber,0,.82,0,w+.06,.12,d+.06);
      mesh(group,cube,white,0,.55,d/2+.006,w*.65,.09,.015);
      for(const s of [-1,1])for(const t of [-1,1]){
        const wheel=mesh(group,new T.CylinderGeometry(.12,.12,.08,12),dark,s*(w/2-.12),.12,t*d*.32);
        wheel.rotation.z=Math.PI/2;
      }
      for(const s of [-1,1])mesh(group,cube,amber,w/2,.99,s*d*.36,.06,.38,.06);
      mesh(group,cube,amber,w/2,1.18,0,.06,.06,d*.78);
    }else{
      for(const s of [-1,1]){
        const cx=s*(w/2-.14);
        mesh(group,cube,dark,cx,.045,0,.38,.09,.42);
        mesh(group,new T.ConeGeometry(.15,.58,16),amber,cx,.37,0);
        mesh(group,new T.CylinderGeometry(.065,.09,.1,16),white,cx,.44,0);
      }
      mesh(group,cube,amber,0,.49,0,w,.15,.12);
      for(let i=0;i<5;i++)mesh(group,cube,dark,(i-2)*w/5,.49,.066,w/13,.15,.012);
    }
    run.obstacles.push({x,z,w:w/2,d:d/2,floor:run.floor});
  }

  function clearWorld(){
    if(!run)return;
    scene.remove(run.world);
    const geometries=new Set(),materials=new Set(),textures=new Set();
    run.world.traverse(object=>{
      if(object.geometry)geometries.add(object.geometry);
      if(object.material)materials.add(object.material);
    });
    for(const material of materials){if(material.map)textures.add(material.map);material.dispose()}
    for(const geometry of geometries)geometry.dispose();
    for(const texture of textures)texture.dispose();
  }

  function stop(){
    clearWorld();run=null;resultAge=0;
    if(hud)hud.hidden=true;
  }

  function start(id,desk){
    const info=list.find(item=>item.id===id);
    if(!info||state!=='playing'||!desk||!desks.includes(desk))return false;
    stop();init();
    run={id,info,floor:level,time:0,remaining:id==='relay'?150:id==='signals'?75:70,
      index:0,world:new T.Group(),obstacles:[],targets:[],hold:0};
    run.world.name='Dell world activity';scene.add(run.world);
    const floor=level;
    if(id==='slalom'){
      // These rails sit wholly inside the central aisle, never at a Dell.
      // The gaps alternate, with room for the full walking collision radius.
      for(const [i,z] of [7,2,-1.4,-6.4,-9].entries()){
        const x=i%2?-.96:.96;
        run.targets.push({x,z,floor,text:`Gate ${i+1} of 5 · walk through the gold ring`});
        if(i<4)obstacle(-Math.sign(x)*.85,z,1.35,.42);
      }
      run.targets.push({x:0,z:9.5,floor,text:'Return the baton · finish in the gold ring'});
    }else if(id==='relay'){
      const next=(floor+1)%directory.length,last=(floor+2)%directory.length;
      run.targets=[
        {x:0,z:9,floor,text:'Collect the express parcels in the office aisle'},
        {x:0,z:22,floor:next,text:`Deliver parcel 1 · floor ${directory[next].id}, reception`},
        {x:0,z:9,floor:next,text:'Collect parcel 2 · office aisle'},
        {x:0,z:22,floor:last,text:`Deliver parcel 2 · floor ${directory[last].id}, reception`},
        {x:0,z:9,floor:last,text:'Collect parcel 3 · office aisle'},
        {x:0,z:22,floor,text:`Deliver parcel 3 · floor ${directory[floor].id}, reception`}
      ];
      // A pair of service trolleys adds a readable detour, not a sealed route.
      obstacle(-2.7,24,1.3,.8,'cart');obstacle(2.7,24,1.3,.8,'cart');
    }else{
      // Stop short of the permanent display cases at z=26.75 on every floor.
      for(let i=0;i<8;i++)run.targets.push({x:0,z:21.6+i%3*1.8,floor,text:`Catch signal ${i+1} of 8 · walk into its ring`});
      obstacle(-2.5,22.5,1.3,.85,'cart');obstacle(2.5,22.5,1.3,.85,'cart');
      obstacle(0,24.3,1.4,.8,'cart');
    }
    run.target=beacon('1',0xf7d48c);
    run.waypoint=beacon('FLOOR',0x9dded5);
    run.pulse=mesh(run.world,new T.TorusGeometry(.76,.045,8,40),new T.MeshBasicMaterial({color:0xc8ffe4,transparent:true}),0,.06,0);
    run.pulse.rotation.x=-Math.PI/2;run.pulse.visible=false;run.pulseAge=1;
    hud.hidden=false;hud.classList.remove('challenge-result');
    $c('category').textContent='DELL / WORLD ACTIVITIES';$c('title').textContent=info.name;
    $c('clock').hidden=false;$c('route').hidden=false;$c('stop').textContent='End activity';
    $c('pips').replaceChildren(...run.targets.map(()=>document.createElement('span')));
    $c('hint').textContent=id==='relay'?'Step into each ring. Use E at the glass doors; the lift or stairs joins the floors.'
      :id==='signals'?'Signals drift faster as you collect. P pauses the activity. Any Dell lets you leave.'
      :'Follow the numbered rings, then return. P pauses the activity. Any Dell lets you leave.';
    nextTarget();step(0);return true;
  }

  function nextTarget(){
    const target=run.targets[run.index];
    $c('goal').textContent=target.text;
    for(const [i,pip] of Array.from($c('pips').children).entries()){
      pip.classList.toggle('done',i<run.index);pip.classList.toggle('current',i===run.index);
    }
    // Each texture belongs to this run, so replace and dispose the old label.
    const material=run.target.card.material;
    run.target.card.material=label(String(run.index+1));material.map.dispose();material.dispose();
    run.target.group.position.set(target.x,0,target.z);
    run.hold=0;
  }

  function finish(won,cancelled=false){
    const result=run,done=result.index,total=result.targets.length;
    const old=records.get(result.id),time=Math.round(result.time*10)/10;
    const best=won&&(old===undefined||time<old);
    if(best)records.set(result.id,time);
    clearWorld();run=null;resultAge=0;
    hud.classList.add('challenge-result');
    $c('category').textContent=cancelled?'ACTIVITY ENDED':won?'ACTIVITY COMPLETE':'TIME IS UP';
    $c('title').textContent=won?'Nicely done.':cancelled?'Back to the office.':'Another go?';
    $c('clock').hidden=true;$c('route').hidden=true;
    $c('goal').textContent=won?`${result.info.name} cleared in ${time.toFixed(1)} seconds.`
      :`${done} of ${total} checkpoints reached. ${cancelled?'No penalty.':'Your next attempt starts fresh.'}`;
    for(const [i,pip] of Array.from($c('pips').children).entries()){
      pip.classList.toggle('done',i<done);pip.classList.remove('current');
    }
    $c('hint').textContent=won?(best?'New best time. ':'')+'Start another activity from any Dell.':
      'The office is clear again. Start any activity from a Dell.';
    $c('stop').textContent='Continue exploring';
  }

  function step(dt){
    if(state!=='playing')return;
    if(!run){
      if(hud&&!hud.hidden){resultAge+=dt;if(resultAge>12)hud.hidden=true}
      return;
    }
    run.time+=dt;run.remaining=Math.max(0,run.remaining-dt);
    if(run.remaining===0){finish(false);return}
    const target=run.targets[run.index];
    if(run.id==='signals'){
      target.x=Math.sin(run.time*(.43+run.index*.055)+run.index*1.7)*4.9;
      run.target.group.position.x=target.x;
    }
    // The whole activity is in the occupied floor's coordinate system.
    for(const child of run.world.children)if(child!==run.target.group&&child!==run.waypoint.group&&child!==run.pulse)child.visible=level===run.floor;
    const same=target.floor===level&&flight===null&&!lift.riding;
    run.target.group.visible=same;
    run.target.core.position.y=.85+Math.sin(run.time*3)*.1;
    run.target.core.rotation.y=run.time*1.8;
    run.target.ring.scale.setScalar(1+Math.sin(run.time*3)*.04);
    run.target.card.position.y=innerWidth<=640?1.7:2.65;
    run.target.card.quaternion.copy(camera.quaternion);
    run.waypoint.group.visible=!same&&flight===null&&!lift.riding;
    run.waypoint.group.position.set(-9,0,16.7);
    run.waypoint.card.quaternion.copy(camera.quaternion);
    const point=same?target:{x:-9,z:16.7};
    const dx=point.x-player.position.x,dz=point.z-player.position.z,distance=Math.hypot(dx,dz);
    $c('arrow').style.transform=`rotate(${Math.atan2(dx,-dz)+yaw}rad)`;
    $c('distance').textContent=same?`Target ${run.index+1} / ${run.targets.length} · ${Math.ceil(distance)} m`
      :`Floor ${directory[target.floor].id} · ${lift.riding?'Lift in motion':flight!==null?'Continue on the stairs':'Lift or stairs in reception'}`;
    $c('clock').textContent=`${Math.floor(Math.ceil(run.remaining)/60)}:${String(Math.ceil(run.remaining)%60).padStart(2,'0')}`;
    $c('clock').classList.toggle('urgent',run.remaining<=15);
    run.pulseAge+=dt;
    run.pulse.visible=run.pulseAge<.5&&run.pulseFloor===level;
    if(run.pulse.visible){run.pulse.scale.setScalar(1+run.pulseAge*3);run.pulse.material.opacity=1-run.pulseAge*2}
    // A short dwell prevents an airborne pass from collecting through furniture.
    run.hold=same&&distance<.92&&player.position.y<.35?run.hold+dt:0;
    if(run.hold>=.12){
      run.pulse.position.set(target.x,.06,target.z);run.pulseFloor=level;run.pulseAge=0;
      run.index++;
      if(run.index===run.targets.length){finish(true);return}
      nextTarget();
    }
  }

  function blocked(x,z){
    if(!run||flight!==null||lift.riding||player.position.y>.95)return false;
    for(const obstacle of run.obstacles){
      if(obstacle.floor!==level)continue;
      const distance=(px,pz)=>Math.max(0,Math.abs(px-obstacle.x)-obstacle.w)**2+Math.max(0,Math.abs(pz-obstacle.z)-obstacle.d)**2;
      const d=distance(x,z);
      // Permit escape if a landing or floor change puts the carrier on an edge.
      if(d<.43**2&&d<distance(player.position.x,player.position.z))return true;
    }
    return false;
  }

  return {list,start,stop,step,blocked,get active(){return !!run},reset(){stop();records.clear()}};
})();
