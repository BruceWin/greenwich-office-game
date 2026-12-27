// Extras on the carried copies only. Coordinates are in grip space: +Z down
// the bore, -X on the loading-gate side. Both cameras sample the same path.
const Reload=(()=>{
  const ease=T.MathUtils.smoothstep,point=new T.Vector3();
  const nickel=new T.MeshStandardMaterial({color:0x636770,metalness:.58,roughness:.36});
  const tin=new T.MeshStandardMaterial({color:0xabb1b6,metalness:.44,roughness:.31});
  const brass={color:new T.Color(0xe7b455),metalness:.5,roughness:.31};
  const copper={color:new T.Color(0xcb6c36),metalness:.4,roughness:.4};
  function cartridge(long,spent=false){
    const group=new T.Group(),length=long?.055:.031;
    put(group,cylinder,brass,0,0,0).scale.set(.012,length,.012);
    put(group,cylinder,brass,0,-length/2,0).scale.set(.014,.002,.014);
    if(!spent)put(group,new T.CylinderGeometry(long?.001:.004,.005,long?.021:.009,12),copper,
      0,length/2+(long?.01:.004),0);
    return caseGeometry(group).rotateX(PI/2);
  }
  const short=cartridge(false),long=cartridge(true),caseOnly=cartridge(false,true);
  // Only the incoming rifle box exposes a cartridge above the feed lips.
  // The museum R1 has a slide rail but no moving left-side cocking knob.
  function rifleParts(gun,w,magazine){
    const r1=w.id==='sa-r1',ak=w.id==='ak-47';
    magazine.geometry.computeBoundingBox();
    const box=magazine.geometry.boundingBox;
    box.getCenter(point);
    const round=put(magazine,long,steel,point.x-(ak?.030:.007),box.max.y-(ak?.002:.004),point.z-.004);
    round.name='feed';round.visible=false;
    round.rotation.y=PI/2;
    round.rotateX(r1?-.19:-.1);
    if(!r1)round.scale.z=.78;
    if(r1){
      const knob=put(gun,cylinder,nickel,.034,.093,.098);
      knob.name='charger';knob.scale.set(.021,.034,.021);knob.rotation.z=PI/2;
      put(knob,cylinder,nickel,0,-.47,0).scale.set(1.26,.24,1.26);
    }
  }
  // Start the reach for the belt before the box clears the well so the
  // hand continues through release instead of pausing to throw the box.
  function rifle(w,t,dry){
    const ak=w.id==='ak-47',r1=w.id==='sa-r1';
    const pull=ease(t,.224,.33),belt=ease(t,.298,.465)-ease(t,.465,.614);
    const out=pull-ease(t,.60,Arms.SEAT);
    const drop=(ak?.124:.10)*out+.375*belt;
    const shift=.161*(ease(t,.319,.465)-ease(t,.572,.67));
    const back=.32*belt-(ak||r1?.048:0)*out;
    const rock=(ak?.55:r1?.35:0)*(ease(t,.222,.33)-ease(t,.627,Arms.SEAT))+.16*belt;
    const rack=dry?(ease(t,.804,.875)-ease(t,.875,.92)):0;
    return {drop,shift,back,rock,rack};
  }
  const inverse=new T.Quaternion();
  function magazine(part,w,load,step,pose){
    const t=step?.phase??0,pistol=w.sidearm,release=pistol?.29:.33;
    const old=part.name==='outgoing';
    // Gravity uses real time even during a shorter tactical reload.
    const time=load?step.elapsed-release*load.beat:-1;
    part.visible=old?time>=0&&time<500:t<release||t>=(pistol?.41:.465);
    if(!part.visible)return;
    if(pistol){
      part.position.fromArray(part.userData.home);
      if(old){
        // Follow the grip rake until the feed lips clear the heel.
        const u=Math.min(1,time/74),slip=.108*u*u*(2-u);
        part.position.x-=.26*slip;part.position.y-=slip;
      }else if(t>=.41){
        part.position.x-=pose.back;part.position.y-=pose.drop;part.position.z-=pose.shift;
      }
    }else{
      const {drop,back,shift,rock}=old?rifle(w,release,false):pose;
      part.geometry.boundingBox.getCenter(point);
      part.rotation.z=rock;
      part.position.copy(point).sub(point.applyQuaternion(part.quaternion));
      part.position.x-=back;part.position.y-=drop;part.position.z-=shift;
      if(!old)part.children[0].visible=t>=.465&&t<Arms.SEAT;
    }
    if(old){
      // The weapon is canted in both views. Convert world down to cast
      // space rather than dropping along the tilted magazine well.
      const s=Math.max(0,time/1000-(pistol?.074:0));
      part.parent.getWorldQuaternion(inverse).invert();
      part.position.addScaledVector(point.set(0,-1,0).applyQuaternion(inverse),s*((pistol?1.46:.65)+4.9*s));
    }
  }
  function attach(gun,w){
    const garand=w.id==='m1-garand',enfield=w.mode==='bolt',colt=w.mode==='revolver';
    if(!colt&&!garand&&!enfield&&w.mode!=='lever')return;
    const carrier=new T.Group(),rounds=[];
    gun.add(carrier);carrier.visible=false;
    for(let i=0;i<(garand?8:enfield?5:1);i++){
      const x=garand?(i%2?.006:-.006):0,y=garand?.0065*i:enfield?.013*i:0;
      rounds.push(put(carrier,garand||enfield?long:short,steel,x,y,0));
    }
    let clip,spent,outgoing;
    if(garand||enfield){
      const metal=garand?nickel:tin;
      clip=new T.Group();carrier.add(clip);
      put(clip,cube,metal,0,.026,-.03).scale.set(garand?.029:.016,garand?.055:.068,.004);
      for(const sign of [-1,1])put(clip,cube,metal,sign*(garand?.014:.008),.026,garand?-.013:-.026)
        .scale.set(.002,garand?.055:.068,garand?.035:.008);
      // A stripped charger can still be airborne during the next draw.
      // An extracted en-bloc can hold live rounds; the last-shot one is bare.
      outgoing=new T.Group();gun.add(outgoing);outgoing.name='outgoing';outgoing.visible=false;
      const copy=(garand?carrier:clip).clone();copy.visible=true;
      copy.position.set(0,-.026,garand?.018:.028);outgoing.add(copy);
    }else if(colt){
      spent=put(gun,caseOnly,steel,0,0,0);spent.visible=false;
    }
    return {carrier,rounds,clip,spent,outgoing};
  }

  // Use the same approach and seating stroke for the palm and the load.
  function path(w,load,step,target){
    const {phase,elapsed}=step;
    if(w.mode==='lever'||w.mode==='revolver'){
      const colt=w.mode==='revolver',inward=ease(phase,colt?.23:.03,Arms.SEAT)-ease(phase,.75,1);
      target.set(-.082+(colt?.067:.064)*inward,(colt?.061:.045)-.034*(1-inward),
        (colt?.071:.157)-.082*(1-inward));
      if(!colt){
        // Fetch once during the opening beat. Successive rounds feed from
        // the curled hand, not fifteen impossible trips to the belt.
        const fetch=1-ease(elapsed,207,load.open+42);
        target.x-=.15*fetch;target.y-=.365*fetch;target.z-=.196*fetch;
      }
      return target;
    }
    const garand=w.id==='m1-garand',extract=garand&&elapsed<load.open;
    // Lift the part-used en-bloc clear before releasing it. The No. 4's
    // second charger starts at the same hip as the first one.
    const approach=extract?1-ease(elapsed,165,345):ease(phase,.23,.45)-ease(phase,.79,.95);
    const press=extract?approach:ease(phase,.45,Arms.SEAT)-ease(phase,.74,.83);
    const next=(step.index+1)*load.batch<load.count;
    const fetch=(garand&&load.from?ease(elapsed,345,load.open+135):1)-ease(phase,garand?.16:.07,garand?.36:.31)
      +(next?ease(phase,.855,1):0);
    target.set(-.116*(1-approach),.087+.066*(1-approach)-.081*press,(garand?.174:.132)-.05*(1-approach));
    target.x-=.072*fetch;target.y-=.592*fetch;target.z-=.24*fetch;
    if(garand)target.x-=.088*ease(phase,Arms.SEAT,.796);
    return target;
  }
  function castClip(outgoing,w,load,step,lastShot){
    const garand=w.id==='m1-garand',partial=garand&&load?.from;
    let age;
    if(garand){
      age=partial?step.elapsed-345:lastShot-46;
    }else if(load){
      // Index the last bridge stroke, even if the next load is a loose round.
      const stroke=Math.floor((step.elapsed-load.open)/load.beat-.8);
      if(stroke>=0&&load.count-stroke*load.batch>1)age=step.elapsed-load.open-(stroke+.8)*load.beat;
    }
    outgoing.visible=age>=0&&age<800;
    if(!outgoing.visible)return;
    if(garand){
      const stack=outgoing.children[0].children;
      for(let i=0;i<8;i++)stack[i].visible=i<partial;
    }
    const s=age/1000,spring=garand&&!partial;
    outgoing.position.set((partial?-.116:0)-(spring?1.05:2.08)*s,
      (partial?.179:spring?.075:.113)+s*((spring?2.23:1.28)-4.9*s),
      (partial?.106:spring?.156:.104)+.36*s);
    outgoing.rotation.set((spring?18:12)*s,9*s,-7*s);
  }
  function draw(feed,w,load,step,lastShot){
    const {carrier,rounds,clip,spent,outgoing}=feed;
    carrier.visible=false;
    if(spent)spent.visible=false;
    if(outgoing)castClip(outgoing,w,load,step,lastShot);
    if(!load)return;
    const {phase,elapsed,size}=step,garand=w.id==='m1-garand',extract=garand&&load.from&&elapsed<345;
    if(spent&&phase>0&&phase<.34){
      const t=phase/.34;
      spent.visible=true;spent.position.set(-.016-.042*t,.061+.024*t-.14*t*t,.07-.16*t);
      spent.rotation.set(t*3,-t,0);
    }
    const picked=spent?phase>.23:garand?phase>.16:w.mode==='bolt'?phase>.06:
      step.index===0?elapsed>=207:phase>.035;
    carrier.visible=extract?elapsed>165:picked&&phase<(w.mode==='bolt'?.8:Arms.SEAT);
    if(!carrier.visible)return;
    path(w,load,step,carrier.position);
    const count=garand?load.from+(extract?0:load.count):size;
    for(const [i,round] of rounds.entries())round.visible=i<count&&phase<Arms.SEAT;
    if(clip){
      // The en-bloc goes in with the stack. A charger stays above the bridge
      // as the cartridges slide off, then flicks out empty.
      clip.visible=garand||size>1;
      if(!garand)clip.position.y=phase>.45&&phase<.84?Math.max(0,.087-carrier.position.y):0;
    }
  }
  const gatePalm=new T.Quaternion().setFromEuler(new T.Euler(-1.26,.18,.18));
  const clipPalm=new T.Quaternion().setFromEuler(new T.Euler(-1.56,.22,.65));
  const palm=new T.Quaternion();
  function hand(w,load,step,reach,target,q,size){
    const top=w.mode==='bolt'||w.id==='m1-garand';
    path(w,load,step,point);
    // Pinch a loose No. 4 round like a single gate load. Change grip while
    // withdrawing the empty charger, before the next round comes into view.
    let pinch=top?0:1;
    if(w.mode==='bolt'){
      if(step.size===1)pinch=1;
      else if(load.count-(step.index+1)*load.batch===1)pinch=ease(step.phase,.8,1);
    }
    // Only the camera Winchester keeps its lever curl. Both full-size
    // gate hands open into the same thumb and index pinch.
    const scale=size==='first'?1:1/.68,lever=w.mode==='lever'&&size==='first';
    point.x-=(lever?.015:.047-.007*pinch)*scale;
    point.y+=(lever?-.035:.052-.075*pinch)*scale;
    point.z-=(lever?.078:.03+.009*pinch)*scale;
    if(!top&&size==='full'){point.x+=.004;point.y+=.004}
    target.lerp(point,reach);
    q.slerp(palm.slerpQuaternions(clipPalm,gatePalm,pinch),reach);
  }

  // Offsets of the seating transients in the existing handling recordings.
  const peaks={'colt-saa':.16,'winchester-1873':.13,'colt-m1911':.29,'browning-hi-power':.27,
    'm1-garand':.42,'lee-enfield-no4':.32,'sa-r1':.17,'ak-47':.26,m16a1:.2};
  const cursors=new Map();
  function sound(p,listener,now){
    const prev=cursors.get(p.id);
    if(!p.loading){
      if(prev){stopCue(`reload-${p.id}`);cursors.delete(p.id)}
      return;
    }
    const {from,open,beat,duration}=p.loading,id=p.weapon,local=p.id===listener.id;
    const {elapsed,index}=Arms.reloadPhase(p,now);
    // A newly visible owner or a reconnect starts here, never with a backlog.
    // Retain the high-water mark across jitter in the extrapolated frame clock.
    const cursor=prev?.end===p.reloadAt?prev:{end:p.reloadAt,time:elapsed};
    function at(ms,key,skip,release,gain=1){
      if(ms<=cursor.time||ms>elapsed||elapsed-ms>115)return;
      worldCue(`weapons/${id}/${key}`,gain*(local?.85:.54),local?null:p,listener,
        {group:`reload-${p.id}`,skip,release});
    }
    const start=open+index*beat;
    if(id==='colt-saa'){
      at(start+28,'action',0,.106,.74);
      at(duration-196,'action',.49,.1,.67);
    }else if(id==='winchester-1873'){
      if(!from)at(duration-586,'action',.08,.56);
    }else if(id==='lee-enfield-no4'){
      if(from)at(120,'action',.14,.14);
      at(duration-335,'action',.29,.15);
    }else if(id==='m1-garand'){
      if(from)at(124,'action',0,.12);
      at(open+.805*beat,'action',0,.16);
    }else{
      at(.28*beat,'handling',0,peaks[id]-.09,.7);
      if(!from)at(.795*beat,'action',({'colt-m1911':.14,'sa-r1':.55,m16a1:.25})[id]??0,.25,.8);
    }
    at(start+Arms.SEAT*beat-45,'handling',peaks[id]-.045,.115,id==='winchester-1873'?1.6:1);
    cursor.time=Math.max(cursor.time,elapsed);cursors.set(p.id,cursor);
  }
  return {attach,draw,hand,rifleParts,rifle,magazine,sound,reset:()=>cursors.clear()};
})();
