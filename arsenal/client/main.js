// Preserve the existing paving UVs and the baked contact shadows under the benches.
function quaySurface(){
  const apron=new T.Shape();
  apron.moveTo(-24,-30).lineTo(-24,30).lineTo(24,30).lineTo(24,-30).closePath();
  const footprint=new T.Path();
  footprint.moveTo(-14,-21).lineTo(14,-21).lineTo(14,21).lineTo(-14,21).closePath();
  apron.holes.push(footprint);
  const geometry=new T.ShapeGeometry(apron),uv=geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/48+.5,uv.getY(i)/60+.5);
  return geometry.scale(1/48,1/60,1);
}

// Longitude wraps by a full turn. Use the short difference for mip selection
// and converge to one sky colour before the panorama runs out overhead.
const panoramaSampling=`
  vec4 samplePanorama(sampler2D image,vec2 uv,vec2 footprint){
    vec2 dx=dFdx(footprint),dy=dFdy(footprint);
    dx.x-=round(dx.x);dy.x-=round(dy.x);
    vec4 colour=textureGrad(image,uv,dx,dy);
    if(uv.y>.84){
      vec3 blue=textureLod(image,vec2(.125,1.),0.).rgb;
      blue*=1.-.22*smoothstep(1.,1.98,uv.y);
      colour.rgb=mix(colour.rgb,blue,smoothstep(.84,1.,uv.y));
    }
    return colour;
  }
`;

// Each bay carries two rows of ceramic dots. The dark backing keeps the
// pale frit visible against lights and sky as well as the river.
const facadeGlass=new T.MeshBasicMaterial({color:0x99c0c4,transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
facadeGlass.onBeforeCompile=shader=>{
  // Reflect the same river and skyline seen from inside, without another camera.
  shader.uniforms.skyline={value:sky.getObjectByName('Thames · Greenwich Peninsula').material.map};
  const rays='varying vec3 paneSight; flat varying vec3 paneAxis;\n';
  // Each batch is a wall of coplanar panes with local +Z into the room.
  shader.vertexShader=rays+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    paneSight=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz-cameraPosition;
    paneAxis=normalize(modelMatrix[2].xyz);`);
  shader.fragmentShader=rays+'uniform sampler2D skyline;\n'+panoramaSampling+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 sight=normalize(paneSight);
    float edge = pow(1.0-abs(dot(paneAxis,sight)),3.0);
    diffuseColor.a += .24*edge;
    outgoingLight += vec3(.16,.19,.21)*edge;
    if(!gl_FrontFacing){
      vec3 ray = reflect(sight,paneAxis);
      vec2 uv = vec2(atan(-ray.x,ray.z)/6.2831853,1.-532./1024.+.955*asin(clamp(ray.y,-1.,1.)));
      vec3 reflection = samplePanorama(skyline,uv,uv).rgb*vec3(.49,.72,.78);
      outgoingLight = mix(outgoingLight,reflection,.85);
      diffuseColor.a += .24+.13*edge;
    }
    #include <opaque_fragment>`);
};
const frit=new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,map:canvas(256,64,c=>{
  for(const x of [64,192]){
    c.beginPath();c.arc(x,32,x===64?22:14,0,2*PI);
    c.fillStyle='#ebf1e7de';c.fill();c.strokeStyle='#314a49a6';c.lineWidth=3;c.stroke();
  }
})});
frit.map.wrapS=T.RepeatWrapping;frit.map.repeat.x=8;
function exteriorPanes(wall,centre,width,bottom,top){
  instance(wall,plane,facadeGlass,centre,(top+bottom)/2,0,width,top-bottom,1,white);
  box(centre,(4.13+top)/2,0,width,4.13-top,.10,bronze,wall,trim);
  for(let x=centre-width/2+1;x<centre+width/2;x+=2){
    for(const y of [.94,1.77])instance(wall,plane,frit,x,y,.008,1.88,.059,1,white);
  }
}

// The frozen Blender export batches the props into the shared workstation.
// Omit the spectacles (including pins) and the mug, tea, handle and paper roll.
const workstation=kestrel[13],faces=workstation.index.array;
if(faces.length!==14422*3)throw Error('Recheck workstation prop ranges after re-export');
faces.copyWithin(11832*3,12503*3);
faces.copyWithin(2968*3,5480*3);
workstation.setDrawRange(0,faces.length-3*((12503-11832)+(5480-2968)));

// Ivory Fumo: sixteen independent cuts shared by all four floors. Keep the
// generator separate from furniture placement and the pale lift inlay.
let fumo;
function honedMarble(width,depth){
  const finish=hallMarble(width,depth);
  if(!fumo)fumo=canvas(1536,1536,(ctx,w,h)=>{
    const field=new Float32Array(65536);
    let seed=1847;
    for(let i=0;i<field.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      field[i]=seed/4294967296-.5;
    }
    function noise(x,y){
      const ix=Math.floor(x),iy=Math.floor(y),p=(ix+256*iy)&65535;
      let u=x-ix,v=y-iy;u*=u*(3-2*u);v*=v*(3-2*v);
      return (1-v)*((1-u)*field[p]+u*field[(p+1)&65535])+v*((1-u)*field[(p+256)&65535]+u*field[(p+257)&65535]);
    }
    const image=ctx.createImageData(w,h),rgb=image.data,tile=w/4;
    const base=[177,171,161],graphite=[177,168,153],grout=[134,128,118];
    const cuts=Array.from({length:16},(_,k)=>{
      const angle=k*Math.PI/2+field[k+40]*.9;
      return {cos:Math.cos(angle),sin:Math.sin(angle),strength:k%5===0?.3:1};
    });
    for(let y=0,p=0;y<h;y++)for(let x=0;x<w;x++,p+=4){
      const i=x%tile,j=y%tile,k=Math.floor(x/tile)+4*Math.floor(y/tile);
      const cut=cuts[k],a=i/tile-.5,b=j/tile-.5;
      const rx=a*cut.cos-b*cut.sin,ry=a*cut.sin+b*cut.cos,u=rx+13*k,v=ry+7*k;
      const cloud=noise(u*2.3,v*2.3),silk=noise(u*6.7,v*6.7),grain=noise(u*53,v*53);
      const bend=.82*(.38*cloud+.12*silk+.04*noise(u*17,v*17));
      const t=.82*(ry-(.36+.55*field[k])*rx)+bend+field[k+20];
      const branch=t+.09*silk+.06+.035*noise(v*11,u*11);
      const d=Math.abs(t-Math.round(t)),e=Math.abs(branch-Math.round(branch));
      const fade=.57+.65*noise(v*4,u*4);
      // Keep the Fumo cuts, with a narrow dark core and softer mineral edges.
      const vein=cut.strength*fade*(.21/(1+450*d*d)+.79/(1+22000*d*d)+.33/(1+110000*e*e));
      const depth=vein/(1+.65*vein);
      const value=field[k+60]*11+cloud*20+silk*9+grain*3;
      for(let c=0;c<3;c++){
        const tone=base[c]+value-graphite[c]*depth-7/(1+65*d*d);
        rgb[p+c]=i===0||j===0?grout[c]:i===1||j===1?tone*.94:tone;
      }
      rgb[p+3]=255;
    }
    ctx.putImageData(image,0,0);
  });
  finish.map.source=fumo.source;
  finish.color.copy(white);finish.roughness=.46;finish.envMapIntensity=.45;
  // Keep the low sun from clipping across the doorway.
  finish.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 glint=reflectedLight.directSpecular;
      outgoingLight+=glint/(1.+glint*6.)-glint;
      #include <opaque_fragment>`);
  };
  return finish;
}

// Compute constant lighting per face while only distant lights are active.
// Keep the moving sun shadow per pixel.
paint.onBeforeCompile=shader=>{
  if(shader.numDirLights!==2||shader.numDirLightShadows!==1||shader.numHemiLights!==1||
     shader.numSpotLights||shader.numPointLights||shader.numRectAreaLights)return;
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
    #include <lights_pars_begin>
    flat out vec4 vPaint;`).replace('#include <normal_vertex>',`#include <normal_vertex>
    vec3 fill = directionalLights[1].color * saturate(dot(vNormal,directionalLights[1].direction));
    vPaint = vec4(getHemisphereLightIrradiance(hemisphereLights[0],vNormal) + fill,
                  saturate(dot(vNormal,directionalLights[0].direction)));`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',`#include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
    flat in vec4 vPaint;`).replace('#include <lights_fragment_begin>',`
    vec3 irradiance = vPaint.rgb;
    if(vPaint.a > 0.) irradiance += directionalLights[0].color * (vPaint.a * getShadowMask());`)
    .replace('#include <lights_fragment_end>', 'reflectedLight.indirectDiffuse = irradiance * BRDF_Lambert(material.diffuseColor);');
};

// Install before furnish() compiles the first suite. Three r180 unpacks
// sixteen RGBA depths per pixel. Its soft box weights are [1-f,1,1,f]
// per axis. Pair adjacent comparisons at their weighted centre instead.
T.ShaderChunk.shadowmap_pars_fragment=T.ShaderChunk.shadowmap_pars_fragment.replace(
  'uniform sampler2D directionalShadowMap','uniform highp sampler2DShadow directionalShadowMap')+`
  float getShadow(highp sampler2DShadow map, vec2 size, float strength, float bias, float radius, vec4 coord){
    vec3 p=coord.xyz/coord.w;
    p.z+=bias;
    if(strength==0. || any(lessThan(p.xy,vec2(0.))) || any(greaterThan(p,vec3(1.))))return 1.;
    vec2 f=fract(p.xy*size+.5), centre=p.xy-f/size;
    vec2 a=2.-f, b=1.+f;
    vec2 lo=centre+(1./a-1.)/size, hi=centre+(1.+f/b)/size;
    float light=a.y*(a.x*texture(map,vec3(lo,p.z))+b.x*texture(map,vec3(hi.x,lo.y,p.z)))
               +b.y*(a.x*texture(map,vec3(lo.x,hi.y,p.z))+b.x*texture(map,vec3(hi,p.z)));
    return mix(1.,light/9.,strength);
  }`;

furnish();
// Seven by six full slabs in the gallery. Offices and stairs keep their pitch.
hallFloor.material.map.repeat.multiplyScalar(.5);
resetBuilding();
marker.visible=false;

// The render origin changes at the half landing, in full view of both
// halls. Share their architecture, but show each floor's own furnishings
// and directory. Both sides of a stair share the same slab finishes.
const stairView=new T.Frustum(),viewProjection=new T.Matrix4();
const shell=new T.Group();
const entrance=entry.children.filter(child=>!suites.some(s=>s.sign===child));
const hallBatches=scene.children.filter(child=>child.isInstancedMesh);
for(const part of [...walls,ceiling,liftFront,...entrance,...hallBatches])shell.add(part.clone());
shell.add(hallFloor.clone(),officeFloor.clone());
const openings=[-.4,storey].map(y=>new T.Box3(new T.Vector3(8,y,12),new T.Vector3(13,y,stairStart)));
// Like the other window frames, the envelope must not shadow the interior.
for(const part of [cornices,upperBays,quayDoors])part.traverse(m=>m.castShadow=false);
const elevations=suites.map((suite,index)=>{
  const hall=index?shell.clone():shell;
  const bays=index===0?quayDoors:index===1?upperBays:upperBays.clone();
  hall.visible=false;scene.add(hall,bays);
  // Reuse the shadow silhouettes on distant floors. Leave the local
  // suite and its close-up details alone, including during stair transitions.
  const distant=[];
  suite.area.traverse(mesh=>{
    if(mesh.isInstancedMesh&&(mesh.layers.isEnabled(1)||mesh.layers.isEnabled(2)))distant.push(mesh);
  });
  return {index,hall,bays,suite,distant};
});
const signHeight=suites[0].sign.position.y;
let stairNeighbour=null;

renderer.shadowMap.autoUpdate=false;
initActors();
initCombatView();
initUI({
  create:(name,minutes)=>start({type:'create',name,minutes,waiting:true}),
  join:(name,code)=>start({type:'join',name,code}),
  rematch:ready=>{
    if(!match?.ended)return;
    if(ready)_unlockSound();
    send({type:'rematch',code:match.code,ready});
  },
  leave:()=>leave(true),
});
$('loading').remove();

const surface=renderer.domElement, keys=new Set();
const fps=$('pvp-fps');
let frameCount=0,sampleStart=0;
const input={type:'input',seq:0,forward:0,right:0,up:0,run:false,jump:false,yaw:0,pitch:0,fire:false};
let socket,session,retry,match,me,receivedAt,interaction,earlyShot;
let events=[],attempts=0;
const sessionKey='sentinel-pvp-session';

function send(message){
  if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(message));
}
function start(request){
  if(socket||session)return;
  _unlockSound();
  connectRoom(request);
}
function leave(explicit=false){
  if(explicit)send({type:'leave'});
  clearTimeout(retry);
  socket?.close();
  socket=session=match=me=interaction=null;
  events=[];attempts=0;
  try{sessionStorage.removeItem(sessionKey)}catch{}
  state='title';
  release();stopCue();resetActors();resetCombatView();resetBuilding();
  drawUI(null,null,'');
}
function updateRematch(vote){
  // A whole disconnect and resume can happen between two animation frames.
  // Let the scoreboard see each change so it remembers a cancelled vote.
  match.rematch=vote;
  drawUI(match,me,'');
}
function connectionFailed(message){
  if(!match?.ended){leave();uiError(message);return}
  // A failed resume must not throw away the final scores or retry a taken seat.
  socket?.close();socket=session=null;
  try{sessionStorage.removeItem(sessionKey)}catch{}
  updateRematch({problem:message});
}
function connectRoom(request){
  if(!match?.ended)me=null;
  earlyShot=null;
  const ws=socket=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/ws`);
  const timeout=setTimeout(()=>ws.close(),8000);
  ws.onopen=()=>ws.send(JSON.stringify({...request,castSize:actors.length,rematch:true,quickShots:true,reuseItems:2}));
  ws.onmessage=({data})=>{
    if(ws!==socket)return;
    clearTimeout(timeout);
    const msg=JSON.parse(data);
    if(msg.type==='error'){
      connectionFailed(msg.message);return;
    }
    if(msg.type==='welcome'){
      if(match?.ended&&msg.code!==match.code){
        me=match=interaction=null;events=[];
        resetActors();resetCombatView();resetBuilding();
        if(document.hasFocus())capture();
      }
      session={code:msg.code,token:msg.token,id:msg.id};
      try{sessionStorage.setItem(sessionKey,JSON.stringify(session))}catch{}
      if(attempts)uiError('');
      attempts=0;
    }else if(msg.type==='aiInvite'){
      copyAI(msg);
    }else if(msg.type==='rematch'&&match?.ended){
      updateRematch(msg);
    }else if(msg.type==='shot'){
      // A confirmation precedes its snapshot on this same ordered socket.
      if(!document.hidden&&!earlyShot&&me?.weapon===msg.shot.weapon){
        earlyShot=msg;
        events.push(msg.shot);
      }
    }else if(msg.type==='state'){
      if(msg.waiting&&msg.ended){connectionFailed('Lobby closed');return}
      // Every welcome, including a resume or rematch, starts with a full state.
      if(msg.sameItems){
        msg.bodies=match.bodies;msg.weapons=match.weapons;
        msg.ammo=match.ammo;msg.health=match.health;
        msg.drops=match.drops;
        delete msg.sameItems;
      }else{
        // A server rollback can restore the old model numbers under an open tab.
        for(const b of msg.bodies)b.model=World.STANDS.find(s=>s.id===b.id).model;
      }
      const p=msg.players.find(p=>p.id===session.id);
      const resetTrigger=!me||me.body!==p.body||me.weapon!==p.weapon||(!me.reloadAt&&p.reloadAt);
      if(!me||me.body!==p.body){
        // Flight and jumping share Space. Require a fresh press when its role changes.
        keys.delete('Space');
        input.yaw=p.yaw;input.pitch=p.pitch;
      }
      const entering=!msg.waiting&&!msg.ended&&(!match||match.waiting);
      me=p;match=msg;receivedAt=performance.now();
      if(!document.hidden)for(const e of msg.events){
        if(e.type!=='fire'||e.id!==earlyShot?.shot.id)events.push(e);
      }
      earlyShot=null;
      state=msg.ended?'over':msg.waiting?'waiting':'playing';
      if(entering&&document.hasFocus()&&!document.pointerLockElement)capture();
      // A held mouse button must not transfer to another weapon or life.
      if(resetTrigger||(!p.mag&&input.fire)){
        input.fire=false;interaction=null;updateControls();
      }
      if(msg.ended){release();stopCue()}
    }
  };
  ws.onclose=({code})=>{
    clearTimeout(timeout);
    if(ws!==socket)return;
    stopCue('travel');
    socket=null;
    if(session&&code!==4001&&attempts<8){
      clearControls();
      if(match?.ended)updateRematch({problem:'Reconnecting…'});
      else uiError(`${document.title} · Reconnecting…`);
      retry=setTimeout(()=>connectRoom({type:'resume',...session}),Math.min(3000,400*2**attempts++));
    }else{
      connectionFailed(code===4001?'Playing in another tab':'Could not connect');
    }
  };
}

function capture(){
  // Touch-only browsers have no Escape key to release the room code and Leave.
  if(matchMedia('(pointer: coarse)').matches&&!matchMedia('(any-pointer: fine)').matches)return;
  surface.focus({preventScroll:true});
  surface.requestPointerLock?.()?.catch(()=>{});
}
function submitInput(){
  if(state!=='playing'||!me||socket?.readyState!==WebSocket.OPEN)return;
  input.seq++;
  send({...input,body:me.body,weapon:me.weapon});
}
function updateControls(){
  const down=(a,b)=>keys.has(a)||keys.has(b);
  input.forward=down('KeyW','ArrowUp')-down('KeyS','ArrowDown');
  input.right=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft');
  input.run=down('ShiftLeft','ShiftRight');
  input.jump=keys.has('Space');
  input.up=input.jump-(keys.has('KeyC')||down('ControlLeft','ControlRight'));
  submitInput();
}
function clearControls(){
  keys.clear();input.fire=false;updateControls();
}
function release(){
  clearControls();
  if(document.pointerLockElement===surface)document.exitPointerLock();
}
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement!==surface)clearControls();
  else if(!socket||match?.ended)release();
});
addEventListener('blur',clearControls);
document.addEventListener('visibilitychange',()=>{
  sampleStart=0;
  if(!document.hidden)return;
  // Drop cues queued since the last frame. The visible frame restores live loops.
  events=[];
  stopCue();
});
addEventListener('keydown',e=>{
  if(state!=='playing'||e.metaKey||e.altKey)return;
  if(e.code==='Tab'&&document.pointerLockElement===surface&&!e.ctrlKey){
    e.preventDefault();keys.add(e.code);return;
  }
  if(e.repeat)return;
  if(e.code==='Backquote'&&!e.ctrlKey){
    e.preventDefault();fps.hidden=!fps.hidden;sampleStart=0;fps.textContent='… FPS';return;
  }
  // Ctrl and C both descend. Leave Ctrl+C to the browser for the room code.
  if(!document.pointerLockElement&&e.ctrlKey&&!getSelection().isCollapsed)return;
  if(e.code==='KeyI'&&!e.ctrlKey&&!e.shiftKey){copyInvite();return}
  if(e.code==='KeyM'){toggleSound();uiError(_muted?'Sound off':'Sound on')}
  // A restored session can receive keyboard input before the first click.
  if(!_muted&&_audio?.state!=='running')_unlockSound();
  if(e.code==='KeyE'&&interaction){send(interaction);return}
  if(/^(Digit|Numpad)[0-3]$/.test(e.code)&&me&&World.inCabin(me)){
    e.preventDefault();send({type:'floor',body:me.body,floor:Number(e.code.at(-1))});return;
  }
  if(e.code==='KeyR'&&me?.weapon){
    e.preventDefault();
    if(!me.reloadAt)send({type:'reload',body:me.body,weapon:me.weapon});
    return;
  }
  if(!/^(Key[WASDC]|Arrow(Up|Down|Right|Left)|Space|(Control|Shift)(Left|Right))$/.test(e.code))return;
  e.preventDefault();keys.add(e.code);updateControls();
});
addEventListener('keyup',e=>{if(keys.delete(e.code)&&e.code!=='Tab')updateControls()});
surface.addEventListener('mousedown',e=>{
  if(state!=='playing')return;
  if(document.pointerLockElement!==surface){capture();return}
  if(e.button===0&&!input.fire&&me?.weapon&&me.mag&&!me.reloadAt){
    // After a stall the server requires a release. Send both sides of a new
    // press together, never a release from the held-button heartbeat.
    submitInput();
    input.fire=true;submitInput();
  }
});
addEventListener('mouseup',e=>{
  if(e.button===0&&input.fire){input.fire=false;submitInput()}
});
addEventListener('mousemove',e=>{
  if(document.pointerLockElement!==surface||state!=='playing')return;
  input.yaw=(input.yaw-e.movementX*.0023)%(2*PI);
  input.pitch=clamp(input.pitch-e.movementY*.0023,-PI/2+.001,PI/2-.001);
});
// Network input is independent of GPU frame rate. Edges go out immediately.
setInterval(()=>{
  // Waiting rooms stream snapshots too. A stalled guest can miss the start.
  if(!me||match.ended)return;
  if(performance.now()-receivedAt>6000)socket?.close();
  else if(!match.waiting&&!document.hidden)submitInput();
},1000/30);

const panelRay=new T.Raycaster(),centre=new T.Vector2();
function drawLift(snapshot,p){
  const c=snapshot.lift;
  if(!c)return;
  const inside=World.inCabin(p),gap=World.doorGap(c,level);
  lift.riding=inside&&c.to!==null;
  car.visible=lift.riding||c.at===level&&c.to===null;
  for(const [i,leaf] of lift.leaves.entries())leaf.position.x=-9+(i?1:-1)*(.55+gap);
  showCabinLevel(c.at,c.to??c.queue[0]??null);
  for(const e of snapshot.events){
    if(e.type!=='lift')continue;
    const doors=e.cue==='open'||e.cue==='close';
    const source={x:e.cue==='call'?-7.31:-9,y:e.level*storey,z:15,level:e.level};
    worldCue('lift/'+e.cue,.8,inside?null:source,p,doors?{group:'liftDoors'}:undefined);
  }
  const hear=socket&&c.to!==null&&(inside||Math.abs(c.at-level)<.85&&hypot(p.x+9,p.z-15)<7);
  if(hear&&!cuePlaying('travel'))cue('lift/travel',inside?.55:.23,0,{group:'travel',loop:true});
  if(!hear&&cuePlaying('travel'))stopCue('travel');
}

function actionPrompt(snapshot,p){
  interaction=null;
  if(p.body){
    const c=snapshot.lift;
    if(c&&World.atCallButton(p)&&c.to!==level&&!c.queue.includes(level)&&!(c.at===level&&c.hold>0)){
      interaction={type:'call',body:p.body};return 'Call';
    }
    if(c&&World.inCabin(p)){
      panelRay.setFromCamera(centre,camera);
      const hit=panelRay.intersectObject(cabinPanel)[0];
      if(hit){
        const floor=3-Math.floor(((1-hit.uv.y)*950-314)/150);
        if(directory[floor]&&c.to!==floor&&!c.queue.includes(floor)&&!(c.at===floor&&c.hold>0)){
          interaction={type:'floor',body:p.body,floor};
          return directory[floor].name;
        }
      }
    }
    const rack=nearPickup(snapshot,p);
    if(!rack)return '';
    interaction={type:'pickup',id:rack.id};
    return rack.name;
  }
  for(const b of snapshot.bodies){
    if(!World.canBind(p,b))continue;
    interaction={type:'bind',id:b.id};
    return 'Bind';
  }
  return '';
}

// The sun used to render from the floor pass, before adjoining rooms
// became visible. Keep its desk silhouettes and single-storey caster set
// even when the main camera sees into several floors from the quay.
const shadowView=new T.Camera(),drawShadows=renderer.shadowMap.render;
shadowView.layers.enable(2);
const sunDepth=new T.DepthTexture(sun.shadow.mapSize.x,sun.shadow.mapSize.y);
sunDepth.compareFunction=T.LessEqualCompare;
sunDepth.minFilter=sunDepth.magFilter=T.LinearFilter;
const sunTarget=new T.WebGLRenderTarget(sunDepth.image.width,sunDepth.image.height,{depthTexture:sunDepth,format:T.RedFormat});
const sunSample={texture:sunDepth};
sun.shadow.camera.updateProjectionMatrix();
renderer.shadowMap.render=function(lights,world,view){
  if(view!==camera||!this.needsUpdate)return drawShadows.call(this,lights,world,view);
  for(const {hall,suite} of elevations)if(hall.visible)hall.visible=suite.area.visible=suite.sign.visible=false;
  // WebGLLights reads shadow.map.texture after the shadow pass. Give it
  // the compare texture rather than the unused colour attachment.
  sun.shadow.map=sunTarget;
  // Only depth is read. Don't write packed colour for each caster.
  const colour=renderer.state.buffers.color;
  colour.setMask(false);colour.setLocked(true);
  try{drawShadows.call(this,lights,world,shadowView)}finally{
    colour.setLocked(false);colour.setMask(true);
    sun.shadow.map=sunSample;
    for(const {index,bays,hall,suite} of elevations)if(index!==level&&bays.visible)hall.visible=suite.area.visible=suite.sign.visible=true;
  }
};

function renderOffice(){
  const {x,z}=camera.position,outside=Math.abs(x)>=14||z<=-12||z>=30;
  cornices.position.y=-level*storey;
  for(const {index,hall,bays} of elevations){
    hall.position.y=bays.position.y=(index-level)*storey;
    bays.visible=index===level;
  }
  if(!match)car.visible=level===0;
  // The chess capture has no return stroke. Reverse it before the next loop.
  // Skip the printer and espresso machine, which need a solo interaction.
  const cycle=elapsed%8;
  for(const bench of suites[level].benches)if(!bench.sound)bench.animate?.(level===3?4-Math.abs(4-cycle):cycle);
  const crossing=stairNeighbour!==null;
  // Fade the local shadow map before the render origin changes on the landing.
  sun.shadow.intensity=crossing?smooth((Arms.EYE-Math.abs(player.position.y))/.8):1;
  renderer.shadowMap.needsUpdate=sun.shadow.intensity>0;
  scene.updateMatrixWorld();
  // An open stairwell reveals the furnished floor before the first step.
  // Cull the room and shell together, independent of the walking surface.
  stairView.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(const {index,hall,bays,suite,distant} of elevations){
    const side=index-level;
    if(!side)continue;
    if(!outside&&(!me?.body||lift.riding||Math.abs(side)!==1||!stairView.intersectsBox(openings[side>0?1:0])))continue;
    hall.visible=bays.visible=true;
    if(outside)for(const mesh of distant)mesh.layers.set(mesh.layers.isEnabled(1)?2:1);
    suite.area.visible=suite.sign.visible=true;
    suite.area.position.y=hall.position.y;suite.sign.position.y=signHeight+hall.position.y;
    suite.area.updateMatrixWorld();suite.sign.updateMatrixWorld();
  }
  scene.matrixWorldAutoUpdate=false;
  try{renderer.render(scene,camera)}finally{
    scene.matrixWorldAutoUpdate=true;
    for(const {hall,bays,suite,distant} of elevations)if(hall.visible){
      if(outside)for(const mesh of distant)mesh.layers.set(mesh.layers.isEnabled(1)?2:1);
      hall.visible=bays.visible=suite.area.visible=suite.sign.visible=false;
      suite.area.position.y=0;suite.sign.position.y=signHeight;
    }
  }
}

let lastFrame=performance.now(),clearTitle=false;
addEventListener('resize',()=>{clearTitle=false});
surface.addEventListener('webglcontextrestored',()=>{clearTitle=false});
function frame(){
  const now=performance.now(),frameGap=(now-lastFrame)/1000,dt=Math.min(.1,frameGap);
  lastFrame=now;
  // Finish the fade before parking an unfocused title. Rooms keep drawing.
  if(clearTitle&&!match&&!socket&&!session&&!document.hasFocus())return;
  clearTitle=false;
  elapsed+=dt;
  if(match&&me){
    const snapshot={...match,events,now:match.now+now-receivedAt};
    events=[];
    if(match.waiting){
      drawLobby(elapsed);drawUI(snapshot,me,'');
    }else if(!match.ended){
      const predicted=predictActor(snapshot,me,input,dt);
      if(earlyShot)Object.assign(predicted,earlyShot.feedback);
      if(level!==predicted.level)selectLevel(predicted.level);
      // Keep both ends of the flight populated when the render origin switches.
      stairNeighbour=predicted.body&&onStairFlight(predicted)
        ?level+Math.sign(predicted.y-level*storey):null;
      drawLift(snapshot,predicted);
      const gait=drawActors(snapshot,predicted,dt,(now-receivedAt)/1000,frameGap);
      const prompt=actionPrompt(snapshot,predicted);
      drawCombat(snapshot,predicted,dt,gait,interaction?.type==='pickup'?interaction.id:null);
      drawUI(snapshot,predicted,prompt);
      roomTone();
    }else drawUI(snapshot,me,'');
  }else if(!match){
    stairNeighbour=null;
    clearTitle=drawLobby(elapsed);drawUI(null,null,'');
  }
  renderOffice();
  if(!fps.hidden){
    if(!sampleStart){sampleStart=now;frameCount=0}
    else frameCount++;
    if(now-sampleStart>=500){
      fps.textContent=`${Math.round(1000*frameCount/(now-sampleStart))} FPS`;
      sampleStart=now;frameCount=0;
    }
  }
}
// Chrome can defer the first draw even after compile().
// Submit the entrance view and replace it with the lobby before first paint.
camera.position.set(0,1.71,25);
camera.lookAt(0,1.71,16);
warmActors(()=>warmCombat(renderOffice));
// The quay reveals the engineering arms. Draw them with the studio's
// animated model lift, then hide the lift until the studio is active.
selectLevel(1);
camera.position.z=30;
renderOffice();
for(const bench of suites[1].benches)if(!bench.sound)bench.animate?.(-1);
selectLevel(0);
frame();
renderer.setAnimationLoop(frame);
let previousSession;
try{previousSession=JSON.parse(sessionStorage.getItem(sessionKey))}catch{}
if(previousSession?.token){
  session=previousSession;
  connectRoom({type:'resume',...session});
}
