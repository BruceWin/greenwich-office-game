// Movement stays floor-relative. Adjoining furnished suites appear through
// the open stairwell and facade without changing their collision surfaces.
const bronze=new T.Color(0x483729),brass=new T.Color(0xc29a65),stone=new T.Color(0xe0d6bd),walnut=new T.Color(0x7d5037);
const directory=[
  {id:'G',name:'Operations',rows:[0,1,2,3],accent:new T.Color(0x17474b)},
  {id:'1',name:'Design studio',rows:[0,2],accent:new T.Color(0x904832)},
  {id:'2',name:'Engineering',rows:[0,1,3],accent:new T.Color(0x254464)},
  {id:'3',name:'Executive suite',rows:[2,3],accent:new T.Color(0x43523b)}
];
const storey=4.4,half=storey/2,stairStart=19.2,landing=14.7,spine=10.5;
const carrier=new T.Group(),stairs=new T.Group(),entry=new T.Group(),liftFront=new T.Group(),car=new T.Group();
const gate={open:0,hold:0,leaves:[]},lift={open:0,hold:0,leaves:[],at:0,to:null,riding:false};
let level=0,flight=null,hallFloor;
// Etched laminate writes depth. A baked wash gives it a diffuse glow
// without sampling the floor or the room behind the pane.
const etched=new T.MeshBasicMaterial({side:T.DoubleSide,map:canvas(256,256,(ctx,w,h)=>{
  const wash=ctx.createLinearGradient(0,0,0,h);
  for(const [y,tint] of [[0,'#bfd4d3'],[.04,'#d8e5df'],[.34,'#c0d5d2'],[.92,'#90aeaf'],[1,'#749498']])wash.addColorStop(y,tint);
  ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
  const panel=ctx.getImageData(0,0,w,h);
  for(let i=0;i<panel.data.length;i+=4){
    const grain=4*Math.sin(i*i);
    for(let c=0;c<3;c++)panel.data[i+c]+=grain;
  }
  ctx.putImageData(panel,0,0);
})});
const trim=new T.MeshStandardMaterial({roughness:.29,metalness:.54}),lamp=new T.MeshBasicMaterial({color:0xffe5b1});

function projectBay(x,z,index,plant){
  const colour=directory[index].accent;
  if(index!==3)box(x,.006,z,7.5,.012,4.4,colour.clone().lerp(stone,.29));
  for(const side of [-1,1]){
    const cx=x+side*1.98;
    // Keep the objects instanced. The camera only needs their tabletop bounds.
    const benches=suites[index].benches??=[];
    if(index===3){
      fitClubBay(cx,z,x<0,side);
      if(x>0)benches.push({x:cx,z,height:.65,span:new T.Vector3(.85,.18,.85),pitch:1.16,side:1});
      for(const dir of [-1,1]){
        block(cx,z+dir*1.43,2.78,.91,.50);block(cx,z+dir*1.78,2.78,.21,1.02);
      }
      block(cx,z,1.08,1.08,.565);
    }else{
      box(cx,.97,z,2.9,.11,1.56,walnut);block(cx,z,2.9,1.56,1.025);
      for(const s of [-1,1])box(cx+s*1.13,.47,z,.08,.94,1.42,bronze);
      if(index===1){
        const animate=studioModel(cx,z,side);
        block(cx,z,2.15,.98,1.7);
        // Always face the cut side of the architectural models.
        benches.push({x:cx,z,height:1.38,span:new T.Vector3(2.35,.66,1.25),pitch:.45,side:-Math.sign(z),animate});
      }else if(index===2){
        const animate=fitRoboticsBench(cx,z,side);
        if(side<0)benches.push({x:cx-.18,z,height:1.43,span:new T.Vector3(1.3,.82,.74),pitch:.34,animate});
        else{
          benches.push({x:cx+.072,z,height:1.56,span:new T.Vector3(.285,.42,.21),pitch:.22});
          benches.push({x:cx-.948,z:z-.08,height:1.14,span:new T.Vector3(.32,.19,.37),pitch:.98});
        }
      }
    }
  }
  plant(x+Math.sign(x)*4.32,z,1.4);
}
function furnishLanding(index,plant){
  const info=directory[index];
  suites[index].sign=floorSign(index);
  entry.add(suites[index].sign);
  for(const s of [-1,1]){
    if(!directory[index-s]){
      const x=spine+1.25*s;
      box(x,.56,19.19,2.48,1.12,.08,bronze);box(x,1.13,19.19,2.48,.055,.12,brass);
    }
    if(index===0){
      const name=s<0?'KESTREL':'BRYCE',model=s<0?kestrel:bryce;
      const display=cutaway(s*3.3,16,.93);display.add(hallPlinth(name));
      const figure=new T.Group();figure.name=name;figure.position.y=.82;display.add(figure);
      fitExhibit(figure,model);
      block(s*3.3,16,1.4,1.05,3.18);
    }else{
      const x=s*4.35;
      fitLandingSeat(x,info.accent);
      block(x,15.8,3.55,.95,.56);
      plant(x+s*2.33,15.8,1.42);
    }
  }
  fitCollection(index);
}
function fitEntrance(){
  const champagne=brass.clone().lerp(stone,.38),seal=bronze.clone().multiplyScalar(.19);
  const edge=new T.Color(0x396e62),silver=new T.Color(0xc7d2c9);
  // One optical surface per pane. The cut edges carry the deeper green
  // of a 12 mm laminate, without stacking two alpha passes over the office.
  const clear=new T.MeshStandardMaterial({color:0xb5d0cb,transparent:true,opacity:.22,depthWrite:false,roughness:.09,metalness:.18,side:T.DoubleSide,forceSinglePass:true});
  const lozenge=plane.clone().rotateZ(PI/4);
  const frost=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.84});
  function pane(parent,x,y,z,w,h,n){
    const stair=x>=8;
    instance(parent,plane,etched,x,stair?y:y-h/4,z,w,stair?h:h/2,1,white);
    if(!stair)instance(parent,plane,clear,x,y+h/4,z,w,h/2,1,white);
    for(const side of [-1,1])box(x+side*(w/2-.004),y,z,.008,h,.012,edge,parent,trim);
    // Two eye lines of ceramic frit. Each run stops short of the fittings.
    for(const line of [1.18,1.84])for(let i=-n;i<=n;i++){
      const size=i%2?.014:.023;
      for(const side of [-1,1])instance(parent,lozenge,frost,x+i*.105,line,z+side*.006,size,size*1.45,1,silver);
    }
  }

  // Recessed bronze finger cups. The turned lip and its dark bed stay
  // within the head shoe's depth, even when sliding behind a reader.
  const lip=new T.Shape();
  lip.absarc(0,.132,.028,0,PI);lip.absarc(0,-.132,.028,PI,2*PI);lip.closePath();
  const hollow=new T.Path();
  hollow.absarc(0,.132,.019,0,PI);hollow.absarc(0,-.132,.019,PI,2*PI);hollow.closePath();
  lip.holes.push(hollow);
  const cup=new T.ExtrudeGeometry(lip,{depth:.007,bevelThickness:.002,bevelSize:.002,bevelSegments:2,curveSegments:5});
  const bed=new T.ShapeGeometry(new T.Shape(lip.getPoints(5)));

  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const end=3.545+i*2.09,start=i?end-2.09:1.56;
      const x=s*(start+end)/2,w=end-start;
      pane(entry,x,2,12,w-.04,3.86,i?9:8);
      box(s*end,2,12,.055,4,.032,seal,entry,trim);
      box(s*end,2,12,.038,4,.070,bronze,entry,trim);
      for(const y of [.043,3.957])box(x,y,12,w,.086,.062,bronze,entry,trim);
    }
    // Split jamb: 54 mm clear channel around the existing z=12.062 track.
    box(s*1.5,1.52,11.9635,.16,3.04,.137,bronze,entry,trim);
    box(s*1.5,1.52,12.0955,.16,3.04,.019,bronze,entry,trim);
    for(const dir of [-1,1])box(s*1.429,1.52,12+dir*.106,.012,3.04,.004,champagne,entry,trim);

    const door=new T.Group();entry.add(door);gate.leaves.push(door);
    pane(door,0,1.5,0,1.418,2.86,6);
    // Soft meeting noses touch on the centre line. The rear edge runs
    // behind the post, leaving a sliver of polished glass at each stile.
    box(-s*.721,1.52,0,.008,3.016,.022,seal,door,trim);
    box(-s*.713,1.52,0,.008,3.016,.026,champagne,door,trim);
    box(s*.715,1.52,0,.012,3.016,.024,seal,door,trim);
    for(const [y,h,dir] of [[.048,.072,1],[2.978,.1,-1]]){
      box(0,y,0,1.434,h,.036,bronze,door,trim);
      box(0,y+dir*(h/2+.004),0,1.418,.008,.021,seal,door,trim);
      box(0,y+dir*(h/2-.012),0,1.424,.005,.038,champagne,door,trim);
    }
    for(const dir of [-1,1]){
      const yaw=dir>0?0:PI;
      instance(door,bed,trim,-s*.55,1.215,dir*.0065,1,1,1,seal,yaw);
      instance(door,cup,trim,-s*.55,1.215,dir*.0085,1,1,1,champagne,yaw);
    }
  }
  // Continuous head track and a flush floor guide under both pockets.
  box(0,3.036,12.062,5.84,.016,.045,seal,entry,trim);
  box(0,.003,12.062,5.84,.006,.047,bronze,entry,trim);
  box(0,.006,12.062,5.84,.002,.012,seal,entry,trim);
}
function buildHall(){
  scene.add(carrier,stairs,entry,liftFront,car);
  // Four 1.8 m strips end at the stair sill, independent of the tile pitch.
  const slab=new T.PlaneGeometry(28,18,14,10),indices=[];
  for(let r=0;r<10;r++)for(let c=0;c<14;c++){
    if(c>=11&&r<4)continue;
    const a=r*15+c;indices.push(a,a+15,a+1,a+15,a+16,a+1);
  }
  slab.setIndex(indices);
  box(13.5,-.055,15.6,1,.11,7.2,stone);
  hallFloor=put(scene,slab,honedMarble(28,18),0,0,21);
  hallFloor.rotation.x=-PI/2;hallFloor.receiveShadow=true;
  const seal=new T.Color(0x171513),satin=new T.Color(0x906e4e);
  curtain(walls[2],0,28);
  fitQuay(curtain);
  function curtain(wall,c,w){
    exteriorPanes(wall,c,w,0,4);
    // Local +z faces the room. Recess the gasket behind a narrow satin cap.
    for(let i=0;i<=w/2;i++){
      const x=c-w/2+i*2;
      box(x,2,0,.074,4,.056,seal,wall,trim);
      box(x,2,.077,.056,4,.106,bronze,wall,trim);
      box(x,2,.134,.046,4,.008,satin,wall,trim);
    }
    for(const y of [3.46,3.95]){
      box(c,y,0,w,.078,.06,seal,wall,trim);
      box(c,y,.061,w,.06,.076,bronze,wall,trim);
    }
    // Continuous sill with a recessed linear slot against the marble.
    box(c,.064,.044,w,.128,.15,bronze,wall,trim);
    box(c,.128,.073,w,.012,.104,satin,wall,trim);
    box(c,.004,.174,w,.008,.11,seal,wall,trim);
    for(const z of [.148,.221])box(c,.009,z,w,.012,.016,satin,wall,trim);
  }
  for(const s of [-1,1]){
    for(const x of [1.93,2.02,5.65])box(x*s,.002,21,.024,.004,17.95,brass,scene,trim);
  }

  // A turned brass lip, shadow gap and opal cove. Bake the radial falloff
  // into the section so the marble sees the same glow as the room.
  const pearl=stone.clone().lerp(white,.62),honey=lamp.color,segments=48;
  const profile=[[0,.064,stone.clone().multiplyScalar(.61)],[.73,.077,stone],[.78,.074,bronze],
    [.8,.066,honey],[.88,.066,pearl],[.9,.025,brass],[.92,.016,bronze],
    [.955,.016,bronze],[.97,.004,honey],[1,.011,bronze],[1,.09,bronze]];
  const bowl=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),segments);
  const rgb=[];
  for(let i=0;i<=segments;i++)for(const [,,c] of profile)rgb.push(c.r,c.g,c.b);
  bowl.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  const opal=new T.MeshBasicMaterial({vertexColors:true});

  // Bronze shows through the panel joints. The first bay stops at the
  // glass stair screen; the other two span the full width beyond the sill.
  for(const z of [12.04,29.96])box(0,4.055,z,3.96,.11,.08,bronze,ceiling,trim);
  for(const [a,b,r] of [[12,stairStart,1.56],[stairStart,24.6,1.84],[24.6,30,1.56]]){
    const z=(a+b)/2,d=b-a,short=a<stairStart;
    box(short?-3:0,4.125,z,short?22:28,.03,d,bronze,ceiling,trim);
    box(0,4.1,z,3.94,.026,d-.045,plaster,ceiling);
    instance(ceiling,bowl,opal,0,4,z,r,1,r,white);
    for(const s of [-1,1]){
      box(s*2,4.055,z,.04,.11,d-.045,brass,ceiling,trim);
      box(s*5,4.055,z,5.92,.11,d-.045,plaster,ceiling);
      if(short&&s>0)continue;
      box(s*11,4.067,z,5.92,.086,d-.045,plaster,ceiling);
      for(const x of [8.72,9.28]){
        const depth=short?16.5:z;
        instance(ceiling,cylinder,trim,s*x,4.014,depth,.22,.02,.22,bronze);
        instance(ceiling,cylinder,lamp,s*x,4.002,depth,.14,.004,.14,white);
      }
    }
  }
  fitEntrance();
  gate.updateReaders=fitReaders(entry);
  box(0,3.52,12,4.56,.96,.211,bronze,entry,trim);
  // Cabin and paired sliding doors. The face cuts away from inside.
  for(const s of [-1,1]){
    box(-9+s*2.03,2,13.5,.12,4,3,walnut);
    box(-9+s*1.88,1.6,13.56,.075,3.2,2.8,brass,car,trim);
    box(-9+s*1.79,1.05,13.62,.08,.075,2.4,bronze,car,trim);
    box(-9+s*1.58,1.55,12.31,.05,3.08,.08,white,car,lamp);
  }
  box(-9,1.6,12.22,3.8,3.2,.1,bronze,car);box(-9,1.6,12.28,3,2.96,.05,walnut,car);
  box(-9,.015,13.61,3.8,.03,2.78,bronze,car);box(-9,3.2,13.61,3.8,.08,2.78,white,car,lamp);
  fitCabin(car);
  fitLiftPortal();
  block(-12.42,12.29,2.96,.47,4);
  instance(scene,plane,etched,8,2,15.6,7.2,4,1,white,PI/2);
  for(const z of [12,14.4,16.8,19.2])box(8,2,z,.065,4,.075,bronze,scene,trim);
  fitGrandStair();
  for(const [n,info] of directory.entries()){
    const button=document.createElement('button');button.textContent=info.id;
    button.setAttribute('aria-label',`${info.id} · ${info.name}`);
    button.onclick=()=>chooseFloor(n);$('destinations').append(button);
  }
}

function selectLevel(n){
  level=n;
  for(const [i,suite] of suites.entries()){
    suite.area.visible=suite.sign.visible=i===n;
    suite.area.position.y=0;
  }
  ({blockers,desks}=suites[n]);
  stairs.position.y=-storey*n;
  sky.position.y=-level*storey;
  stopCue('access');
  gate.direction=gate.hold=gate.open=0;
  encounter=relayLook=null;
  for(const [i,b] of Array.from($('destinations').children).entries())b.disabled=i===n;
}
function resetBuilding(){
  flight=null;carrier.position.y=0;
  stopCue('liftDoors');stopCue('travel');
  Object.assign(lift,{at:0,to:null,riding:false,open:0,hold:0,direction:0,moving:false});
  for(const suite of suites)for(const desk of suite.desks){desk.awake=false;setDeskGlow(desk,0)}
  selectLevel(0);updateDoors(0);
}
function hallBlocked(x,z){
  if(Math.abs(x)>=14||z< -12||z>30)return false;
  if(Math.abs(z-12)<.48)return Math.abs(x)>1.02||gate.open<.96||jumps>0;
  if(z<12)return false;
  const dx=Math.abs(x+9);
  if(dx<2.52&&z<15.5){
    if(z<12.78||dx>1.3||jumps)return true;
    if(z>14.5&&(dx>.72||lift.open<.96||lift.at!==level))return true;
  }
  if(x>7.55&&x<13.5&&z<stairStart){
    if(x<8.5||x>12.5||z<12.65||jumps)return true;
    if(z>landing-.43&&Math.abs(x-spine)<.51)return true;
    if(flight===null&&(x<spine?level===3:level===0))return true;
  }
  return false;
}
function stairHeight(x,z,stepped){
  if(hotel.active)return hotel.height(z,stepped);
  const depth=clamp((stairStart-z)/.375,0,12);
  const steps=x<spine?depth:24-depth;
  return (flight-level)*storey+(stepped?Math.ceil(steps-1e-6):steps)*half/12;
}
function traverseStairs(){
  const {x,z}=player.position;
  if(hotel.active){
    carrier.position.y=hotel.height(z);
    flight=carrier.position.y>0&&carrier.position.y<6?0:null;
    return;
  }
  if(x>=8.5&&x<=12.5&&z>=12.65&&z<stairStart){
    if(flight===null)flight=x<spine?level:level-1;
    const nearest=x<spine?flight:flight+1;
    if(nearest!==level)selectLevel(nearest);
    carrier.position.y=stairHeight(x,z,false);
  }else if(flight!==null){
    flight=null;carrier.position.y=0;
  }
}
function stairPose(){
  // The camera follows a smooth incline; each boot rests on its own tread.
  for(const [side,foot] of feet.entries()){
    const local=joints[foot.id].matrix;
    footPoint.copy(foot.ball).applyMatrix4(local).applyMatrix4(playerMatrix());
    let lift=stairHeight(player.position.x,footPoint.z,true)-carrier.position.y;
    if(geometry===field){
      // The boot's toe or heel can reach a higher tread before the ball.
      const boot=field[foot.id].attributes.position,m=contactMatrix.copy(playerMatrix()).multiply(local);
      for(let i=0;i<boot.count;i++){
        footPoint.fromBufferAttribute(boot,i).applyMatrix4(m);
        lift=Math.max(lift,stairHeight(player.position.x,footPoint.z,true)-carrier.position.y-footPoint.y);
      }
    }
    foot.stairLift=lift;
    local.elements[13]+=lift;
    for(let i=0;i<5;i++)joints[17+side*5+i].matrix.elements[13]+=lift;
    solveLeg(foot,local,true);
  }
}
let stairCamera;
function resetStairCamera(){
  if(stairCamera&&camera.fov!==stairCamera.fov){
    camera.fov=stairCamera.fov;camera.updateProjectionMatrix();
  }
}
function clipStairCamera(x,y,z){
  resetStairCamera();
  const baseFov=camera.fov;
  const nearStairs=x>=7.55&&x<=13.5&&z>=12&&z<=stairStart+4.65;
  const nearVault=level===0&&Math.abs(x)>8.8&&z>10.1;
  if(!nearStairs&&!nearVault&&(x<3.3||z<7.3||z>24))return;
  if(!stairCamera){
    const material=new T.MeshBasicMaterial({side:T.DoubleSide});
    stairCamera={fov:baseFov,ray:new T.Raycaster(),direction:new T.Vector3(),
      screen:new T.Box3(new T.Vector3(7.98,-storey,12),new T.Vector3(8.02,2*storey,stairStart)),
      floors:[hallFloor,officeFloor].map(floor=>{
      const mesh=floor.clone();mesh.material=material;return mesh;
    })};
  }
  const {ray,direction,floors}=stairCamera;
  ray.ray.origin.set(x,y,z);
  direction.copy(camera.position).sub(ray.ray.origin);
  const distance=direction.length();
  ray.ray.direction.copy(direction).normalize();ray.near=.06;ray.far=distance;
  let stop=distance;
  if(ray.ray.intersectBox(stairCamera.screen,direction))stop=Math.min(stop,direction.distanceTo(ray.ray.origin)-.18);
  if(nearVault)for(const leaf of vaultLeaves){
    if(ray.ray.intersectBox(leaf.bounds,direction))stop=Math.min(stop,direction.distanceTo(ray.ray.origin)-.18);
  }
  if(nearStairs){
    stairs.updateWorldMatrix(true,true);
    const first=ray.intersectObject(stairs,true)[0];
    if(first)stop=Math.min(stop,first.distance-.18);
    // Test the physical slabs even when the neighboring room is culled.
    for(let n=0;n<directory.length;n++)for(const top of [0,4])for(const floor of floors){
      floor.position.y=(n-level)*storey+top;floor.updateMatrixWorld(true);
      const hit=ray.intersectObject(floor)[0];
      if(hit)stop=Math.min(stop,hit.distance-.18);
    }
  }
  if(stop<distance)camera.position.copy(ray.ray.at(Math.max(.12,stop),direction));
  // A shortened orbit still needs room for the whole standing character.
  // Keep deliberate close-ups unchanged and restore the normal lens outside.
  const fov=!closeUp&&stop<distance?clamp(2*Math.atan(1.4/Math.max(.12,stop))*180/PI,baseFov,80):baseFov;
  if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
}
function insideLift(){
  const {x,z}=player.position;
  return !hotel.active&&Math.abs(x+9)<1.35&&z>12.5&&z<=14.5;
}
function hallAction(){
  if(overview||jumps||flight!==null||lift.riding)return '';
  const {x,z}=player.position;
  if(Math.abs(x)<2.17&&Math.abs(z-12)<2.15&&gate.hold===0)return 'Scan pass';
  if(Math.abs(x+9)<2.22&&z>=15.48&&z<17.45&&lift.to===null&&(!lift.hold||lift.at!==level))return 'Call lift';
  return '';
}
// Localise short sounds at the jambs. A broad door shouldn't snap from
// one ear to the other as the character steps across its centre line.
function hallCue(key,x,z,gain=1,options){
  if(insideLift()&&x===-9)return cue(key,gain,0,options);
  const dx=x-player.position.x,dz=z-player.position.z,d=hypot(dx,dz);
  const angle=overview?0:yaw;
  const pan=.72*(cos(angle)*dx-sin(angle)*dz)/hypot(d,1.3);
  const levelGain=1/(1+.23*Math.max(0,d-1.5));
  cue(key,gain*levelGain,pan,options);
}
function useControl(){
  if(state!=='playing')return;
  if(hotel.active)return hotel.useDell();
  const action=hallAction();
  if(!action)return useDesk();
  if(action==='Scan pass')gate.hold=3;
  else if(lift.at===level)lift.hold=5;
  else{lift.to=level;lift.hold=0}
  if(action==='Scan pass')hallCue('access/accept',player.position.x<0?-1.5:1.5,12);
  else hallCue('lift/call',-7.31,15.15);
}
function chooseFloor(n){
  if(state!=='playing'||overview||!insideLift()||lift.to!==null||n===level)return;
  lift.to=n;lift.hold=0;lift.riding=true;
  vel.set(0,0);releaseTurn();turnQueued=turnTouch=0;
  cue('lift/select');
}
function updateDoors(dt){
  const {x,z}=player.position;
  if(gate.hold>0&&Math.abs(x)<1.9&&Math.abs(z-12)<1.45)gate.hold=3;
  if(lift.to===null&&lift.hold>0&&lift.at===level&&Math.abs(x+9)<1.85&&z<16.35&&z>12)lift.hold=5;
  for(const door of [gate,lift]){
    const access=door===gate;
    door.hold=Math.max(0,door.hold-dt);
    const target=door.hold>0&&(access||lift.at===level);
    const before=door.open;
    door.open=clamp(before+dt*(target?1:-1)/.62,0,1);
    if(before!==door.open){
      const direction=Math.sign(door.open-before);
      if(direction!==door.direction){
        // A reversal skips the travel already covered, retaining the seal and tail.
        const group=access?'access':'liftDoors',skip=.62*(target?before:1-before);
        if(access||lift.at===level)hallCue((access?'access/':'lift/')+(target?'open':'close'),access?0:-9,access?12:15,.8,{group,skip});
      }
      door.direction=door.open===0||door.open===1?0:direction;
    }
    for(const [i,leaf] of door.leaves.entries()){
      const dx=(access?.725:.55)*(1+2*smooth(door.open));
      leaf.position.set((access?0:-9)+(i?dx:-dx),0,access?12.062:15);
    }
  }
  gate.updateReaders(dt,gate.hold);
  if(lift.to!==null&&lift.open===0){
    const before=lift.at,delta=lift.to-before,gain=lift.riding?1:.5;
    lift.at+=Math.sign(delta)*Math.min(Math.abs(delta),dt*.78);
    // From the landing, hear the car approach through the shaft, not the
    // motor starting several floors below. Inside, keep the full journey.
    const nearby=lift.riding||(Math.abs(lift.at-level)<.85&&hypot(x+9,z-15)<7);
    if(lift.at!==before&&!lift.moving){
      lift.moving=true;
      if(nearby)hallCue('lift/start',-9,15,gain);
    }
    if(lift.at===lift.to){
      stopCue('travel');lift.moving=false;
      if(nearby)hallCue('lift/stop',-9,15,gain);
      if(lift.riding)selectLevel(lift.to);
      lift.to=null;lift.riding=false;lift.hold=5;
      if(lift.at===level)hallCue('lift/arrival',-9,15,.78);
    }else if(!nearby){
      if(cuePlaying('travel'))stopCue('travel');
    }else if(lift.moving&&!_muted&&!cuePlaying('travel')){
      // Only the bed can join an ongoing journey after mute, pause or decode.
      hallCue('lift/travel',-9,15,gain*.55,{group:'travel',loop:true});
    }
  }
  car.position.y=(lift.at-level)*storey;
  if(flight===null){
    const onSill=Math.abs(x+9)<1.35&&z>12.5&&z<15;
    carrier.position.y=onSill?car.position.y+.032*clamp((15-z)/.2,0,1):0;
  }
}
function drawBuilding(){
  showCabinLevel(lift.at,lift.to);
  const {x,z}=player.position,hall=z>12;
  const action=hallAction(),inCar=insideLift();
  const call=lift.to!==null&&!lift.riding&&Math.abs(x+9)<3&&z>15&&z<18;
  setHidden($('location'),!overview&&!call);
  if(overview)setText($('location'),`${directory[level].id}  /  ${directory[level].name}`);
  else if(call)setText($('location'),`Lift  ${directory[Math.round(lift.at)].id}  →  ${directory[lift.to].id}`);
  const buttons=$('destinations');
  setHidden(buttons,!inCar||lift.riding||overview);
  if(!buttons.hidden)buttons.classList.toggle('obscured',x>-8.95);
  const desk=nearbyDesk();
  setHidden($('use-desk'),(!action&&!desk)||!!turning);
  if(action||desk)setText($('use-label'),action||(pressing?'Using Dell':desk.awake?'Use computer':'Wake Dell'));
  // All three shared runs remain visible through the open well. The ground
  // slab and roof are separate batches. The plan shows only local flights.
  for(const [i,part] of stairs.children.entries())part.visible=!overview||part.isGroup===true&&(i===level||i===level-1);
  entry.visible=overview||hall===(camera.position.z>12)||Math.abs(z-12)<.55;
  liftFront.visible=overview||!inCar&&!lift.riding;
  car.visible=lift.riding||Math.abs(car.position.y)<.01;
}
