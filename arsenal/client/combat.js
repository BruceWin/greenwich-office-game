// The spare arm follows the body except during the magazine exchange or
// the Colt handoff. Sample the same clock for the owner and visitors.
function pistolSupport(p,w,now){
  if(!p.loading)return 0;
  const ease=T.MathUtils.smoothstep,{elapsed,phase}=Arms.reloadPhase(p,now);
  if(w.mode==='revolver')return ease(elapsed,0,180)*ease(p.reloadAt-now,0,170);
  return ease(phase,.04,.41)*(1-ease(phase,p.loading.from?.72:.855,1));
}

const {initCombatView,warmCombat,resetCombatView,remoteWeapon,nearPickup,drawCombat,gripPose}=(()=>{
  const racks=new Map(),ammo=[],health=[],trails=new Map(),guns=new Map();
  const view=new T.Group(),held=new T.Group();
  const up=new T.Vector3(0,1,0),direction=new T.Vector3(),point=new T.Vector3();
  let equipped,body;

  // Complete the frozen floor signs' Roman alphabet for the exhibit names.
  // Each inner contour is a solid island in the cut, including both bowls of B.
  const caps={...floorCaps,
    A:[[[0,0],[0,5],[10,7],[48,101],[56,101],[94,7],[104,5],[104,0],[64,0],[64,5],[75,7],[65,33],[29,33],[19,7],[30,5],[30,0]],[[32,41],[62,41],[47,80]]],
    B:[[[0,0],[0,5],[11,7],[11,93],[0,95],[0,100],[43,100],[77,100,77,76],[77,58,57,53],[83,49,83,28],[83,0,43,0]],[[28,8],[43,8],[65,8,65,28],[65,48,42,48],[28,48]],[[28,56],[40,56],[59,56,59,75],[59,92,40,92],[28,92]]],
    K:[[[0,0],[0,5],[11,7],[11,93],[0,95],[0,100],[39,100],[39,95],[28,93],[28,52],[70,93],[60,95],[60,100],[94,100],[94,95],[83,93],[45,56],[90,7],[102,5],[102,0],[74,0],[33,45],[28,41],[28,7],[39,5],[39,0]]],
    M:[[[0,0],[0,5],[11,7],[11,93],[0,95],[0,100],[30,100],[62,26],[93,100],[121,100],[121,95],[110,93],[110,7],[121,5],[121,0],[82,0],[82,5],[93,7],[93,76],[60,0],[54,0],[20,78],[20,7],[31,5],[31,0]]],
    P:[[[0,0],[0,5],[11,7],[11,93],[0,95],[0,100],[44,100],[79,100,79,72],[79,42,42,42],[28,42],[28,7],[41,5],[41,0]],[[28,50],[40,50],[60,50,60,72],[60,92,40,92],[28,92]]],
    W:[[[0,100],[37,100],[37,95],[28,93],[51,26],[69,78],[63,93],[54,95],[54,100],[91,100],[91,95],[80,93],[103,26],[125,93],[115,95],[115,100],[145,100],[145,95],[135,93],[102,-1],[95,-1],[73,65],[50,-1],[43,-1],[10,93],[0,95]]],
    Y:[[[0,100],[41,100],[41,95],[30,93],[55,52],[80,93],[70,95],[70,100],[101,100],[101,95],[91,93],[60,43],[60,7],[72,5],[72,0],[31,0],[31,5],[43,7],[43,43],[11,93],[0,95]]],
    1:[[[2,0],[2,5],[20,8],[20,82],[1,78],[1,84],[32,101],[37,101],[37,8],[54,5],[54,0]]],
    3:[[[1,6],[1,21],[6,21],[14,6,29,6],[48,6,48,27],[48,48,20,48],[20,55],[44,57,44,77],[44,105,7,83],[4,88],[13,102,33,102],[62,102,62,79],[62,62,41,54],[66,50,66,28],[66,-2,28,-2],[12,-2,1,6]]],
    4:[[[0,26],[0,34],[47,101],[56,101],[56,36],[72,36],[72,26],[56,26],[56,7],[67,5],[67,0],[29,0],[29,5],[40,7],[40,26]],[[11,36],[40,36],[40,78]]],
    6:[[[60,102],[60,96],[24,87,20,53],[31,62,43,62],[69,62,69,32],[69,-2,35,-2],[2,-2,2,42],[2,92,60,102]],[[19,43],[18,6,36,6],[52,6,52,31],[52,66,19,43]]],
    7:[[[2,75],[5,100],[70,100],[70,94],[32,0],[17,0],[58,85],[15,85],[7,75]]],
    8:[[[20,49],[1,61,4,77],[5,102,36,102],[65,102,65,79],[65,64,47,54],[70,42,70,26],[70,-2,35,-2],[1,-2,1,23],[1,40,20,49]],[[27,45],[16,37,16,23],[16,6,35,6],[54,6,54,22],[54,33,27,45]],[[40,58],[52,66,52,78],[52,94,35,94],[19,94,19,79],[19,68,40,58]]],
    '-':[[[0,33],[0,45],[42,45],[42,33]]],'.':[[[0,0],[0,16],[16,16],[16,0]]],
  };
  caps[9]=caps[6].map(loop=>loop.map(row=>row.map((n,i)=>(i%2?100:71)-n)));

  function inscription(name,width){
    const cuts=[];
    let cursor=0;
    for(const ch of name.toUpperCase()){
      if(ch===' '){cursor+=44;continue}
      const loops=caps[ch].map(([start,...segments])=>{
        const path=new T.Path();path.moveTo(...start);
        for(const s of segments){
          if(s.length===2)path.lineTo(...s);
          else if(s.length===4)path.quadraticCurveTo(...s);
          else path.bezierCurveTo(...s);
        }
        return path.getPoints(6);
      });
      cuts.push({loops,x:cursor});cursor+=Math.max(...loops[0].map(p=>p.x))+13;
    }
    const span=cursor-13,scale=Math.min(.00076,(width-.09)/span),w=width/2;
    const face=new T.Shape([[-w,.078],[w,.078],[w,-.078],[-w,-.078]].map(p=>new T.Vector2(...p)));
    const shapes=[face];
    for(const {loops,x} of cuts)for(const [i,loop] of loops.entries()){
      for(const p of loop)p.set((p.x+x-span/2)*scale,(p.y-50)*scale);
      if(T.ShapeUtils.isClockWise(loop)!==!!i)loop.reverse();
      if(i)shapes.push(new T.Shape(loop));else face.holes.push(new T.Path(loop));
    }
    const plate=new T.Group();
    put(plate,cube,{color:bronze,metalness:.34,roughness:.52},0,0,-.006).scale.set(width+.014,.17,.012);
    const cut=new T.ExtrudeGeometry(shapes,{depth:.004,bevelEnabled:false});
    put(plate,cut,{color:brass.clone().lerp(stone,.46),metalness:.46,roughness:.32},0,0,0);
    return new T.Mesh(caseGeometry(plate),steel);
  }

  // Grip centre measured from the butt and below the bore, in model metres.
  // The casts point along +X. Only this adapter knows about their bind pose.
  const grips={
    'colt-saa':[.041,.073],'colt-m1911':[.044,.068],'browning-hi-power':[.036,.067],
    'lee-enfield-no4':[.285,.051],'m1-garand':[.291,.049],'winchester-1873':[.285,.05],
    'sa-r1':[.327,.083],'ak-47':[.276,.073],'m16a1':[.295,.086],
  };
  // The original casts are anonymous, ordered parts. Keep their bindings here
  // only. New art can tag meshes or parent groups without depending on order.
  const original={
    'colt-saa':[57,{hammer:[[9,9]],cylinder:[[12,14]]}],
    'colt-m1911':[157,{slide:[[0,2],[6,8],[36,82],[93,139],[155,156]],magazine:[[14,14]]}],
    'browning-hi-power':[165,{slide:[[0,2],[6,8],[10,23],[40,88],[99,147],[163,164]],magazine:[[27,27]]}],
    'lee-enfield-no4':[47,{bolt:[[9,10],[23,24]],magazine:[[25,28]]}],
    'winchester-1873':[36,{lever:[[21,22]]}],
    'm1-garand':[52,{bolt:[[33,34]]}],
    'sa-r1':[90,{bolt:[[29,29]],magazine:[[18,23]]}],
    'ak-47':[113,{bolt:[[47,49],[54,54]],magazine:[[26,32]]}],
    'm16a1':[107,{bolt:[[38,38]],magazine:[[10,15]]}],
  };
  function movingCast(cast,w,bore,heel){
    const [count,bindings]=original[w.id],parts=new Map(),tags=new Map();
    cast.traverse(obj=>{
      const tag=obj.userData.action??(Object.hasOwn(bindings,obj.name)||obj.name==='hammer'?obj.name:tags.get(obj.parent));
      if(tag)tags.set(obj,tag);
    });
    const frozen=!tags.size&&cast.children.length===count;
    if(frozen){
      for(const [tag,ranges] of Object.entries(bindings))for(const [start,end] of ranges){
        for(let i=start;i<=end;i++)tags.set(cast.children[i],tag);
      }
    }
    cast.traverse(obj=>{
      if(!obj.isMesh)return;
      const tag=tags.get(obj)??'frame';
      if(!parts.has(tag))parts.set(tag,new T.Group());
      const copy=obj.clone(false);copy.matrixAutoUpdate=false;copy.matrix.copy(obj.matrixWorld);
      // Only the silver ring behind the dark bore stays fixed on the new
      // pistols. Extend it into the slide, never the moving barrel bushing.
      if(w.sidearm&&w.mode==='semi'){
        if(tag==='frame'&&obj.geometry.type==='CylinderGeometry'){
          const {min,max}=new T.Box3().setFromObject(obj);
          if(min.x>bore.x-.002&&max.y-min.y>.012&&Math.abs((min.y+max.y)/2-bore.y)<.0001){
            const scale=.046/(max.x-min.x);
            copy.matrix.premultiply(new T.Matrix4().makeScale(scale,1,1).setPosition(max.x*(1-scale),0,0));
          }
        }
      }
      parts.get(tag).add(copy);
    });
    const model=new T.Group();
    const pivots={hammer:[heel+.079,bore.y-.025,bore.z],cylinder:[heel+.119,bore.y-.015,bore.z],
      lever:[heel+.401,bore.y-.043,bore.z],bolt:[heel+.31,bore.y+.004,bore.z],...cast.userData.pivots};
    // Exterior details on the carried casts only. The Winchester's breech
    // slides out under the fixed cover, and the M16 has a left-side paddle.
    const worn={color:new T.Color(0x898a86),metalness:.72,roughness:.34};
    if(w.mode==='lever'){
      const breech=new T.Group();parts.set('breech',breech);
      const block=put(breech,cylinder,worn,heel+.39,bore.y+.006,bore.z);
      block.scale.set(.016,.073,.016);block.rotation.z=PI/2;
      put(breech,cube,worn,heel+.388,bore.y+.014,bore.z).scale.set(.066,.003,.009);
    }else if(w.id==='m16a1'){
      const paddle=new T.Group();parts.set('catch',paddle);
      put(paddle,cube,worn,heel+.361,bore.y-.007,bore.z-.022).scale.set(.015,.013,.004);
      for(let j=-1;j<=1;j++)put(paddle,cube,worn,heel+.361,bore.y-.007+.003*j,bore.z-.024).scale.set(.013,.001,.002);
    }
    if(w.mode==='auto'){
      // A worn leading edge travels with the bolt, not with the port rim.
      const [x,y,z]=pivots.bolt,ak=w.id==='ak-47';
      put(parts.get('bolt'),cube,worn,x+(ak?0:w.id==='sa-r1'?.032:.009),y,z+(ak?.029:.023))
        .scale.set(.004,.009,.002);
    }
    for(const [tag,group] of parts){
      if(w.sidearm&&tag==='magazine'){
        // Both exhibition pistols supply just the floorplate. Fit a narrow
        // box inside the raked grip unless the artist supplied one already.
        const box=new T.Box3().setFromObject(group),c=box.getCenter(point);
        if(box.max.y-box.min.y<.015){
          const body=put(group,cube,{color:new T.Color(0x51575a),metalness:.7,roughness:.38},c.x+.01,c.y+.038,c.z);
          body.scale.set(.024,.078,.014);body.rotation.z=-Math.atan(.26);
        }
      }
      const geometry=caseGeometry(group),pivot=pivots[tag]??[0,0,0];
      geometry.translate(-pivot[0],-pivot[1],-pivot[2]);
      const part=put(model,geometry,steel,...pivot);
      part.name=tag;part.userData.home=pivot;part.castShadow=part.receiveShadow=true;
    }
    return model;
  }

  function fitRack(stand,w){
    const cast=stand.userData.weapon,position=cast.position.clone();
    cast.removeFromParent();cast.position.set(0,0,0);
    const geometry=caseGeometry(cast),display=new T.Mesh(geometry,steel);
    display.name=cast.name;display.position.copy(position);
    display.castShadow=display.receiveShadow=true;
    stand.userData.weapon=display;stand.add(display);
    const plate=inscription(cast.name,w.sidearm?.91:1.66);
    plate.position.set(0,.92,.332);stand.add(plate);
    const back=plate.clone();back.rotation.y=PI;back.position.z*=-1;stand.add(back);
    // The brass lip glows gold for a first pickup and teal for recovery.
    const inlay=put(stand,cube,new T.MeshBasicMaterial(),0,1.145,0);
    inlay.visible=false;

    geometry.computeBoundingBox();
    const {min,max}=geometry.boundingBox,tip=new T.Box3(),vertices=geometry.attributes.position;
    for(let i=0;i<vertices.count;i++)if(vertices.getX(i)>max.x-.0001)tip.expandByPoint(point.fromBufferAttribute(vertices,i));
    const [handle,drop]=grips[w.id],bore=tip.getCenter(new T.Vector3());
    const meta=cast.userData;
    if(meta.muzzle)bore.fromArray(meta.muzzle);
    const gun=new T.Group(),model=movingCast(cast,w,bore,min.x);
    model.rotation.y=-PI/2;
    model.position.fromArray(meta.grip??[min.x+handle,bore.y-drop,bore.z]).applyQuaternion(model.quaternion).negate();
    model.updateMatrixWorld(true);gun.add(model);gun.name=w.name;gun.userData.id=w.id;
    gun.userData.muzzle=bore.applyMatrix4(model.matrix).toArray();
    gun.userData.support=meta.support?point.fromArray(meta.support).applyMatrix4(model.matrix).toArray():
      [.036,w.sidearm?-.036:.025,w.sidearm?.04:.28];
    const hinge=model.getObjectByName(w.mode);
    if(hinge)gun.userData.hinge=point.copy(hinge.position).applyMatrix4(model.matrix).toArray();
    const magazine=model.getObjectByName('magazine');
    if(magazine){
      // Grip a rifle box at its centre; cup a pistol floorplate from below.
      const box=new T.Box3().setFromObject(magazine),centre=box.getCenter(point);
      if(w.sidearm){centre.y=box.min.y-.014;centre.z+=.018}
      gun.userData.magazine=centre.toArray();
      if(w.mode!=='bolt'){
        const old=magazine.clone();old.name='outgoing';old.visible=false;model.add(old);
        if(w.mode==='auto')Reload.rifleParts(gun,w,magazine);
      }
    }
    racks.set(w.id,{w,display,gun,inlay});
  }

  // One turned mesh per silhouette, shared by all carried copies. Use the
  // existing weapon shader so the window reflections move with the tumble.
  function spentCase(width,height,neck=1,rim=1){
    const r=width/2,h=height/2,lip=r*neck;
    const base=0xb89052,bright=0xf2d99a,body=0xdcb56a,groove=0x654425,soot=0x35271e;
    const rings=[
      [0,.3-h,base],[r*.36,.3-h,groove],[r*.45,-h,body],
      [r*rim-.4,-h,bright],[r*rim,.4-h,bright],[r*rim,1.4-h,base],
      [r*.86,1.9-h,groove],[r,2.8-h,body],
      ...(neck<1?[[r*.94,h*.56,body],[lip,h*.72,bright]]:[]),
      [lip,h-.4,body],[lip-.15,h,bright],[lip-.75,h,bright],
      [lip-.75,h-1,soot],[0,h-2,soot]
    ];
    const g=new T.LatheGeometry(rings.map(([x,y])=>new T.Vector2(x/1000,y/1000)),12);
    const count=g.attributes.position.count,tint=new T.Color(),rgb=new Float32Array(count*3);
    const finish=new T.BufferAttribute(new Uint8Array(count*2),2,true);
    for(let i=0;i<count;i++){
      const ink=rings[i%rings.length][2];
      tint.setHex(ink).toArray(rgb,i*3);
      if(ink===soot)finish.setXY(i,.1,.72);
      else finish.setXY(i,.68,ink===bright?.25:.36);
    }
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    g.setAttribute('finish',finish);
    return g;
  }
  // The SAA retains its cases until the cylinder is unloaded.
  const brassCases={
    'winchester-1873':spentCase(12,33,1,1.12),'colt-m1911':spentCase(12,23),
    'm1-garand':spentCase(12,63,.71),'browning-hi-power':spentCase(10,19),
    'lee-enfield-no4':spentCase(12,56,.74,1.15),'sa-r1':spentCase(12,51,.71),
    'ak-47':spentCase(11,39,.76),'m16a1':spentCase(9.5,45,.67)
  };

  function remoteWeapon(id,owner){
    const {gun:template,w}=racks.get(id),gun=template.clone();
    const flash=new T.Group();flash.position.fromArray(gun.userData.muzzle);
    put(flash,spark,hot,0,0,.051).scale.set(.033,.033,.072);
    for(let i=0;i<5;i++){
      const a=i*2*PI/5,ray=put(flash,spark,gold,.018*cos(a),.018*sin(a),.039);
      ray.scale.set(.011,.011,.066);ray.rotation.set(-.47*sin(a),.47*cos(a),0);
    }
    gun.add(flash);flash.visible=false;
    const shell=brassCases[id]?put(gun,brassCases[id],steel,0,0,0):null;
    if(shell)shell.visible=false;
    if(owner)guns.set(owner,{gun,flash,shell,w,feed:Reload.attach(gun,w),fired:-Infinity});
    return gun;
  }

  const ease=T.MathUtils.smoothstep,leverSwing=1.04;
  const boltTurn=cycle=>-1.03*ease(cycle,0,.32);
  const boltPull=cycle=>.095*ease(cycle,.32,1);
  // Reach before extraction, hold the moving part, then release after seating.
  // Sample the authoritative deadline so a late snapshot joins mid-action.
  function actionPose(p,w,now){
    const {lift,push,roll,cycle}=Arms.handling(p,w,now);
    const load=p.loading,step=load&&Arms.reloadPhase(p,now),t=step?.phase??0;
    const remaining=p.reloadAt-now,elapsed=step?.elapsed??0;
    const turn=ease(elapsed,0,310)*ease(remaining,0,275);
    let reach=ease(t,.08,.41)-ease(t,.74,.95);
    const box=w.mode==='auto'||(w.sidearm&&w.mode==='semi');
    const out=box?ease(t,.14,.41)-ease(t,.51,Arms.SEAT):0;
    const seat=ease(t,.62,Arms.SEAT)-ease(t,Arms.SEAT,.84);
    // Reach down and back to the belt, then line the fresh pistol box up
    // with the raked grip. Keep the hand outside the falling box's path.
    const belt=ease(t,.14,.41)-ease(t,.41,.58);
    const drop=.122*out+.34*belt;
    const shift=.106*(ease(t,.17,.41)-ease(t,.47,.64));
    // Empty is a property of the snapshot, not a latch left on the previous
    // gun. Use recoil only to ease into the hold after the last shot.
    const age=p.recoil?now-p.recoilAt:Infinity;
    const dry=(load?.from??p.mag)===0,empty=dry?ease(age,70,280):0;
    const check=empty*(1-ease(elapsed,0,310));
    const phase=age/w.interval;
    let travel=cycle,grasp=0,cock=0;
    if(w.mode==='bolt'){
      // Reach the knob before lifting, pause at the rear, lock before release.
      grasp=ease(phase,.07,.215)-(dry?0:ease(phase,.818,.97));
      travel=clamp((phase-.215)/.285,0,1)-(dry?0:clamp((phase-.565)/.253,0,1));
    }else if(w.mode==='lever'&&dry&&phase>=.54)travel=1;
    else if(w.mode==='revolver'&&!dry){
      grasp=ease(phase,.04,.2)-ease(phase,.66,.89);
      cock=ease(phase,.2,.66);
    }
    if(load&&!box){
      if(w.mode==='lever'){
        reach=ease(elapsed,15,207)*(1-ease(step.finish,0,165));
        travel*=1-ease(elapsed,0,245);
        if(dry)travel+=ease(step.finish,165,365)-ease(step.finish,370,565);
      }else if(w.mode==='bolt'){
        const alreadyOpen=dry&&age-elapsed>=w.interval*.5;
        reach=ease(elapsed,alreadyOpen?45:315,load.open+42)*(1-ease(step.finish,0,155));
        grasp=Math.max(grasp,ease(elapsed,0,92))*(1-ease(step.finish,385,485));
        travel=Math.max(travel,clamp((elapsed-92)/223,0,1))*(1-clamp((step.finish-165)/220,0,1));
      }else if(w.id==='m1-garand'){
        reach=ease(elapsed,0,dry?260:175)-ease(t,.72,.95);
        if(!dry)grasp=ease(elapsed,0,80)-ease(elapsed,165,312);
      }else if(w.mode==='revolver'){
        // Return from the gate before the final sweep to full cock.
        reach=ease(elapsed,90,load.open)*(1-ease(step.finish,0,115));
        grasp=ease(elapsed,0,85)-ease(elapsed,154,245)+ease(step.finish,65,130)-ease(step.finish,235,310);
        cock=(dry?0:1)*(1-ease(elapsed,85,155))+.44*ease(elapsed,85,155)+.56*ease(step.finish,130,235);
      }
    }
    const rifle=w.mode==='auto';
    if(rifle){
      // The AK closes on empty. Keep hold of the box until release.
      reach=ease(t,.05,.216)-ease(t,.764,dry&&w.id!=='ak-47'?.99:.955);
      if(w.id==='ak-47')reach+=empty*(1-ease(t,.05,.216));
    }
    const path=rifle?Reload.rifle(w,t,dry):{drop,back:.26*drop+.13*belt,shift};
    return {t,turn,reach,path,seat,check,lift,push,roll,cycle:travel,step,dry,box,grasp,cock};
  }
  const across=new T.Vector3(1,0,0),forward=new T.Vector3(0,0,1),release=new T.Euler(),tilt=new T.Quaternion();
  const thumbPress=new T.Quaternion().setFromEuler(new T.Euler(0,.78,.45,'ZYX'));
  // End, bow and bias of the support hand's path around the knuckles (mm, degrees).
  const loadArc={
    'colt-m1911':{
      first:[[-3.8,-45.7,-84.1, -14.1,-12.7,13.3],[38.3,-41.9,45.9, -14.9,-2.3,1.3],[-2.2,-11.8,-27.2, 2.2,-3.9,-.1]],
      full:[[16.8,-99.7,-119.3, -20.6,-21.6,13.5],[61.9,-46.4,41.5, -14.7,2.5,3.1],[15.3,-9.1,-36.7, 2.4,-7.7,-4.2]],
    },
    'browning-hi-power':{
      first:[[-2.8,-62.5,-66.4, -7.6,-4.9,-2.9],[50.6,-44.8,48, -15.2,1.2,3.7],[6.5,-9.2,-31.5, 2.5,-6,1.4]],
      full:[[-.6,-101.5,-109.3, 15.3,-9.7,-11.7],[34.4,-64.9,47, -15.1,-3.6,10.4],[7.4,-19,-30.2, 1.1,-10.4,2.1]],
    },
  };
  function gripPose(gun,i,p,w,now,target,rotation,size,hand){
    const {cycle,reach,path:{drop,back,rock,shift},step,box,t,dry,grasp,cock}=actionPose(p,w,now);
    const {hinge,magazine}=gun.userData,poses=weaponHands[w.id][size],fit=poses[i];
    target.copy(fit.at);rotation.copy(fit.rotation);
    if(box){
      if(i&&dry&&w.id==='ak-47'&&t>.724){
        // Keep the left hand planted while the right takes the AK handle.
        const r=ease(t,.724,.804)-ease(t,.879,.99);
        target.lerp(point.set(size==='first'?-.067:-.086,.076,.136-.06*ease(t,.804,.875)),r);target.x-=.17*r*(1-r);
        rotation.slerp(tilt.setFromEuler(release.set(-1.3,.15,.22)),r);
      }
      if(i||(!reach&&!w.sidearm))return;
      if(w.sidearm){
        // The larger fingers release the floorplate before it enters the grip.
        const full=size==='full',r=full?Math.min(reach,T.MathUtils.smoothstep(drop,0,.041)):reach;
        const [end,bow,bias]=loadArc[w.id][size],arc=4*r*(1-r),skew=arc*(2*r-1);
        const offset=j=>end[j]*r+bow[j]*arc+bias[j]*skew;
        target.addScaledVector(point.set(offset(0),offset(1),offset(2)),.001);
        release.setFromQuaternion(rotation);
        release.x+=offset(3)*PI/180;release.y+=offset(4)*PI/180;release.z+=offset(5)*PI/180;
        rotation.setFromEuler(release);
        const clearance=full?Math.min(drop,.041):0;
        target.y-=drop-clearance;target.z-=back-.26*clearance;
        if(dry&&t>Arms.SEAT){
          // Bring the support thumb up the outside of the grip to the stop.
          const hp=w.id==='browning-hi-power',r=ease(t,Arms.SEAT,.805);
          if(full)point.set(hp?.045:.041,hp?.009:.02,.014);
          else point.set(.039,hp?.013:.024,.027);
          point.y-=.008*ease(t,.798,.833);
          target.lerp(point,r);target.x+=.14*r*(1-r);
          rotation.slerp(tilt.multiplyQuaternions(thumbPress,fit.rotation),r);
        }
      }else{
        // Rotate the palm and its offset around the same centre as the box.
        const hold=poses[2],arc=reach*(1-reach);
        tilt.setFromAxisAngle(across,-rock);
        point.copy(hold.at).applyQuaternion(tilt);
        point.x+=magazine[0];point.y+=magazine[1];point.z+=magazine[2];
        target.lerp(point,reach);
        target.x+=.20*arc;target.y-=drop+.17*arc;target.z-=back;
        rotation.slerp(tilt.multiply(hold.rotation),reach);
        if(dry&&w.id!=='ak-47'&&t>Arms.SEAT){
          // Pull the R1 slide; tap the M16 bolt catch without cycling twice.
          const r1=w.id==='sa-r1';
          const r=ease(t,Arms.SEAT,.804)-ease(t,r1?.88:.821,.99);
          // Hook the leading edge and let go. The handle springs forward
          // on its own while the wrist arcs clear of the receiver.
          const first=size==='first';
          if(r1)point.set(first?.082:.108,first?.070:.061,(first?.114:.108)-.096*ease(t,.804,.875));
          else point.set(first?.077:.096,first?.056:.06,first?.111:.097);
          target.lerp(point,r);target.x+=.203*r*(1-r);
          // Return over the box instead of dropping the cuff below the lens.
          if(first&&t>.84){
            if(r1)point.set(-.055,.18,.46);
            else point.set(0,.25,.30);
            target.addScaledVector(point,r*(1-r)*ease(r,.11,r1?.65:.55)*ease(t,.84,.88));
          }
          rotation.slerp(hold.rotation,r);
        }
      }
      target.x+=shift;
      return;
    }
    if(w.mode==='bolt'){
      if(i)target.z+=.006;
      else target.y+=.002;
    }
    // The support hand stays on the stock. Only the right follows the feed.
    if(!i)return;
    // Keep the firing hand on the Colt until the left has taken its weight.
    const feed=w.mode==='revolver'?T.MathUtils.smoothstep(reach,.31,1):reach;
    if(hand.morphTargetInfluences)hand.morphTargetInfluences[0]=feed;
    if(w.mode==='revolver'){
      const thumb=grasp*(1-feed);
      hand.morphTargetInfluences[1]=thumb;
      target.y+=(.024-.018*cock)*thumb;target.z+=(.028-.021*cock)*thumb;
    }else if(w.mode==='lever'){
      let angle=-.67*cycle,yaw=0;
      if(size==='first'){
        const slip=Math.min(1,8*reach)*(1-T.MathUtils.smoothstep(reach,.32,1));
        const tuck=(.05*T.MathUtils.smoothstep(cycle,0,.12)-.018)*(1-slip);
        target.x-=.065*tuck;target.y-=.021*slip;target.z-=.003*slip;
        yaw=tuck+.1*slip;
        angle=-leverSwing*cycle-.26*slip;
      }else target.x-=.026*cycle;
      target.x-=.014*reach+.12*reach*(1-reach);
      point.fromArray(hinge);
      target.sub(point).applyAxisAngle(across,-leverSwing*cycle).add(point);
      rotation.setFromEuler(release.set(angle,yaw,0)).multiply(fit.rotation);
    }else if(w.mode==='bolt'&&grasp){
      // The No. 4 knob is 5 mm ahead, 44 below and 40 right of its axle.
      hand.morphTargetInfluences[0]=Math.max(feed,grasp);
      point.set(-.040,-.044,.005).applyAxisAngle(forward,boltTurn(cycle));
      point.x+=hinge[0];point.y+=hinge[1];point.z+=hinge[2]-boltPull(cycle);
      // Keep the pinch between the thumb and index fixed in the moving hand.
      tilt.setFromAxisAngle(across,-1.19-.37*cycle);
      if(size==='first')direction.set(.0076,-.0214,.0277);
      else direction.set(.017,-.03,.043);
      point.sub(direction.applyQuaternion(tilt));
      target.lerp(point,grasp);target.x-=.11*grasp*(1-grasp);
      rotation.slerp(tilt,grasp);
    }
    if(feed)Reload.hand(w,p.loading,step,feed,target,rotation,size);
    if(w.id==='m1-garand'&&grasp){
      hand.morphTargetInfluences[0]=Math.max(feed,grasp);
      point.set(size==='first'?-.065:-.081,size==='first'?.036:.033,.17-.06*ease(step.elapsed,80,165));
      target.lerp(point,grasp);target.x-=.13*grasp*(1-grasp);
      rotation.slerp(tilt.setFromAxisAngle(across,-1.44),grasp);
    }
  }
  function nearPickup(snapshot,p){
    // The R1 and AK share an aisle. Prefer the case under the player's
    // gaze, with enough peripheral reach to take a rifle while running by.
    let selected=null,best=.25;
    for(const rack of snapshot.weapons){
      if(rack.readyAt||!World.canTake(p,rack,snapshot.now))continue;
      const dx=p.x-rack.x,dz=p.z-rack.z;
      const alignment=(dx*sin(p.yaw)+dz*cos(p.yaw))/hypot(dx,dz);
      if(alignment>best){best=alignment;selected=racks.get(rack.id).w}
    }
    let nearest=Infinity,fallback=null;
    for(const drop of snapshot.drops??[]){
      if(!World.canTakeDrop(p,drop,snapshot.lift))continue;
      const dx=p.x-drop.x,dz=p.z-drop.z,d=hypot(dx,dz);
      const alignment=d?(dx*sin(p.yaw)+dz*cos(p.yaw))/d:1;
      if(alignment>best){best=alignment;selected=drop}
      if(d<nearest){nearest=d;fallback=drop}
    }
    selected??=fallback;
    return selected?.weapon?{id:selected.id,name:racks.get(selected.weapon).w.name}:selected;
  }

  function fieldKit(medical){
    // Build in millimetres. Batch the fittings into the same steel and finish
    // attributes as the suits; the luminous inlays stay legible in shadow.
    const frame=new T.Group(),lights=new T.Group(),bundle=new T.Group(),group=new T.Group();
    const paint=(hex,metalness=.34,roughness=.48)=>({color:new T.Color(hex),metalness,roughness});
    const rubber=paint(0x101822,.08,.72),gunmetal=paint(0x354353,.68,.35),raw=paint(0xbcc6cb,.82,.27);
    const enamel=paint(medical?0xd4dfda:0xea7419),trim=paint(medical?0x008e79:0x875026);
    const glow=new T.MeshBasicMaterial({color:medical?0x40ffbb:0xffb52e});
    function bar(mat,x,y,z,w,h,d,tilt=0){
      const piece=put(mat===glow?lights:frame,cube,mat,x,y,z);
      piece.scale.set(w,h,d);piece.rotation.z=tilt;
    }
    function shell(mat,x,y,w,h,d,cut,b){
      const path=new T.Shape(),u=w/2-b,v=h/2-b;
      path.moveTo(-u+cut,-v);path.lineTo(u-cut,-v);path.lineTo(u,-v+cut);path.lineTo(u,v-cut);
      path.lineTo(u-cut,v);path.lineTo(-u+cut,v);path.lineTo(-u,v-cut);path.lineTo(-u,-v+cut);
      const g=new T.ExtrudeGeometry(path,{depth:d-2*b,bevelSize:b,bevelThickness:b,bevelSegments:1});
      if(mat!==rubber){
        // Scour the proud bevels down to bright metal without bleaching the
        // fasteners, cartridges or rubber backing. Match Kestrel's finish.
        const {position:p,normal:n}=g.attributes,tint=new T.Color();
        const rgb=new T.BufferAttribute(new Float32Array(p.count*3),3);
        const finish=new T.BufferAttribute(new Uint8Array(p.count*2),2,true);
        for(let i=0;i<p.count;i++){
          const nz=Math.abs(n.getZ(i)),u=p.getX(i)+x,v=p.getY(i)+y;
          const wear=nz>.1&&nz<.95?clamp(.63+.47*sin(u*.083+v*.037)+.34*sin(p.getZ(i)*.23-v*.151),0,1):0;
          tint.copy(mat.color).lerp(raw.color,wear).toArray(rgb.array,i*3);
          finish.setXY(i,T.MathUtils.lerp(mat.metalness,raw.metalness,wear),T.MathUtils.lerp(mat.roughness,raw.roughness,wear));
        }
        g.setAttribute('color',rgb);g.setAttribute('finish',finish);
        mat={color:white,vertexColors:true};
      }
      put(frame,g,mat,x,y,b-d/2);
    }
    // Flake the paint back from impact points in broken strips. Local noise
    // keeps both patterns fixed without advancing the game's random stream.
    let seed=medical?71:23;
    const noise=()=>((seed=seed*16807%2147483647)/2147483647);
    function scar(x,y,z,yaw,width,length,slant){
      const strip=[],flakes=[];
      for(let i=0;i<9;i++){
        const v=i/9,r=(1-v)*width,left=-r*(.1+.38*noise()),right=r*(.16+.35*noise());
        strip.push(new T.Vector2(left,-length*v));
        strip.unshift(new T.Vector2(right,-length*(v+noise()*.06)));
        const s=(noise()>.5?1:-1)*(.28+noise()*.32)*width,t=-length*v;
        flakes.push(s,t,.85,s+noise()*width*.23,t-length*noise()*.18,.85,s+width*.11,t,.85);
      }
      const chip=new T.ShapeGeometry(new T.Shape(strip));
      const grit=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(flakes,3));
      grit.computeVertexNormals();
      for(const [g,mat,offset,scale] of [[chip,rubber,.45,1],[chip,raw,1,.78],[grit,raw,0,1]]){
        const cut=put(frame,g,mat,x,y,z,yaw);
        cut.translateZ(offset);cut.rotateZ(slant);cut.scale.x=scale;
      }
    }
    const w=medical?592:436,h=medical?392:282,d=medical?268:214,y=h/2;
    shell(rubber,0,y,w,h,d,36,9);
    shell(enamel,0,y,w-16,h-18,d+14,31,8);
    shell(gunmetal,0,y,medical?342:306,h-34,d+30,24,7);
    shell(paint(0x101822),0,y,medical?308:276,h-64,d+36,18,4);
    // A shallow cartridge inlay with a rim, tapered shoulder and curved tip.
    // Mirror the same profile onto both long faces and both ends.
    let mark;
    if(!medical){
      const outline=new T.Shape();
      outline.moveTo(-11,-56);outline.lineTo(11,-56);outline.lineTo(10,-3);
      outline.lineTo(6,6);outline.lineTo(6,16);outline.lineTo(-6,16);
      outline.lineTo(-6,6);outline.lineTo(-10,-3);outline.closePath();
      const tip=new T.Shape();
      tip.moveTo(-5,19);tip.quadraticCurveTo(-5,42,0,56);
      tip.quadraticCurveTo(5,42,5,19);tip.closePath();
      mark=new T.ShapeGeometry([outline,tip],5);
      bar(gunmetal,0,h-2,0,292,10,134);
      bar(rubber,0,h+2,0,218,4,12);
    }
    for(const sign of [-1,1]){
      const x=sign*(w/2-32);
      shell(medical?gunmetal:enamel,x,y,74,h+8,d+32,18,6);
      for(const a of [-1,1]){
        const z=a*(d/2+19);
        for(const end of [-1,1]){
          const bolt=put(frame,cylinder,raw,x,y+end*(y-39),z);
          bolt.rotation.x=PI/2;bolt.scale.set(20,10,20);
        }
        for(let n=0;n<3;n++)bar(rubber,x,y-30+n*30,z,42,12,9,-.32);
      }
      const yaw=sign>0?0:PI,front=sign*(d/2+16);
      scar(-x-sign*21,h-22,front,yaw,18,medical?118:86,.07);
      scar(-x-sign*14,h-57,front,yaw,31,medical?94:51,.48);
      scar(x+sign*21,medical?132:83,front,yaw,17,60,-.05);
      scar(x+sign*12,15,front,yaw,25,51,2.73);
      scar(sign*(medical?65:108),h-37,sign*(d/2+18),yaw,medical?36:25,medical?94:64,medical?.84:.23);
      scar(-sign*(medical?144:130),y-44,sign*(d/2+18),yaw,14,medical?88:55,medical?.94:.28);
      scar(sign*(w/2+5),h-35,sign*(d/2-34),sign*PI/2,49,medical?111:76,.42);
      scar(sign*(w/2+5),y-45,-sign*(d/2-24),sign*PI/2,26,74,-.14);
      // Repeat the mark on the ends so it never turns edge-on.
      const reach=w/2+7;
      if(medical){
        bar(glow,0,y,sign*(d/2+20),248,80,6);
        bar(glow,0,y,sign*(d/2+20),80,248,6);
        bar(glow,sign*reach,y,0,6,58,172);
        bar(glow,sign*reach,y,0,6,172,58);
        bar(trim,sign*201,y,0,49,h-28,d+18);
        bar(glow,sign*201,y,0,15,148,d+20);
        bar(gunmetal,sign*105,h+28,0,38,90,65);
      }else{
        put(lights,mark,glow,sign*reach,y+5,0,sign*PI/2);
        bar(glow,sign*reach,y-58,0,4,7,23);
        for(const x of [-41,0,41]){
          put(lights,mark,glow,x,y+5,sign*(d/2+20),yaw);
          bar(glow,x,y-58,sign*(d/2+20),23,7,2);
        }
      }
    }
    if(medical){
      shell(gunmetal,0,h+73,248,42,68,10,5);
      bar(rubber,0,h+72,0,148,48,74);
    }
    bundle.add(new T.Mesh(caseGeometry(frame),steel),new T.Mesh(caseGeometry(lights),glow));
    bundle.scale.setScalar(.001);
    group.add(bundle);put(group,new T.RingGeometry(.335,.375,48).rotateX(-PI/2),glow,0,.023,0);
    group.visible=false;scene.add(group);return group;
  }

  function drawKits(pool,items,now){
    let count=0;
    if(items)for(const cache of items){
      if(cache.readyAt||(cache.level!==level&&cache.level!==stairNeighbour))continue;
      if(count===pool.length){const item=pool[0].clone();scene.add(item);pool.push(item)}
      const item=pool[count++],bundle=item.children[0];
      item.visible=true;item.position.set(cache.x,cache.y-level*storey,cache.z);
      bundle.rotation.y=now*.0014;bundle.position.y=.47+.055*sin(now*.004);
    }
    for(;count<pool.length;count++)pool[count].visible=false;
  }

  const drops=new T.Group(),picked=steel.clone();
  picked.onBeforeCompile=steel.onBeforeCompile;
  picked.emissive.setHex(0x573b17);
  let pack;
  function drawDrops(items,selection){
    let count=0;
    if(items)for(const item of items){
      if(item.level!==level&&item.level!==stairNeighbour)continue;
      const rack=racks.get(item.weapon);
      if(!rack&&!(item.rounds>0))continue;
      let pair=drops.children[count++];
      if(!pair){
        pair=new T.Group();drops.add(pair);
        const gun=put(pair,pack,steel,0,0,0),box=put(pair,pack,steel,0,-pack.boundingBox.min.y,0,.32);
        gun.rotation.x=-PI/2;
        gun.receiveShadow=box.receiveShadow=true;
      }
      // Keep the fall angle stable when the server removes an earlier drop.
      pair.position.set(item.x,item.y-level*storey,item.z);
      pair.rotation.y=item.id.charCodeAt(item.id.length-1)*2.4;
      const [gun,box]=pair.children;
      gun.material=box.material=item.id===selection?picked:steel;
      gun.visible=!!rack;box.visible=item.rounds>0;
      if(rack){
        gun.geometry=rack.display.geometry;
        const {min}=gun.geometry.boundingBox;
        gun.position.y=-min.z;
        box.position.set(.08,box.position.y,.145-min.y);
      }else box.position.set(0,box.position.y,0);
    }
    while(drops.children.length>count)drops.children.at(-1).removeFromParent();
  }

  function warmCombat(render){
    // Include both first-use programs in the entrance draw, without firing.
    const line=new T.Mesh(streak,trace),burst=new T.Mesh(finishes.stone.geometry,chips);
    scene.add(line,burst);
    render();
    scene.remove(line,burst);
  }

  function initCombatView(){
    for(const w of Arms.WEAPONS){
      const stand=suites[w.level].area.children.find(s=>s.userData.weapon?.name===w.name);
      fitRack(stand,w);
    }
    ammo.push(fieldKit(false));health.push(fieldKit(true));
    // Lay a slim, battered field kit face up. Bake the cartridge marks in
    // with the chipped enamel, without the floating cache's luminous ring.
    pack=caseGeometry(ammo[0].children[0]).scale(.53,.53,.34).rotateX(-PI/2).center();
    scene.add(drops);
    view.scale.setScalar(.3);view.add(held);scene.add(view);view.visible=false;
  }

  // The statues' 31 cm hands dwarf a service pistol at eye level. Fit both
  // halves of the first-person wrist to a 21 cm hand, leaving the rig alone.
  const wrists=[],inverse=new T.Quaternion(),handScale=.68;
  let drawnAt=0;
  function equip(id,model,owner){
    held.clear();
    const gun=remoteWeapon(id,owner);
    held.add(gun);
    // The ejection path passes close to the lens. Match the smaller view
    // hands without shrinking brass seen from across the room.
    guns.get(owner).shell?.scale.setScalar(handScale);
    // The wrist and palm stay in the same grip space as the other players.
    for(const i of [0,1]){
      const hand=new T.Mesh(handGeometry(model,15+i,id,'first'),characterMaterial(actors[model],15+i)),part=i?8:3;
      const arm=new T.Mesh(actors[model][part],characterMaterial(actors[model],part));
      // Keep the sleeve long enough to exit the frame on a full extension.
      hand.scale.setScalar(handScale);arm.scale.set(handScale,1,handScale);
      const palm=i?new T.Vector3(-.22,.90,.36):new T.Vector3(.21,.86,.33);
      const [,elbow,wrist]=attentionClip.arms[i].map(p=>new T.Vector3().fromArray(p));
      wrists[i]={hand,arm,palm,wrist,axis:elbow.sub(wrist).multiply(arm.scale).normalize()};
      held.add(hand,arm);
    }
    held.traverse(m=>{m.layers.set(1);m.castShadow=false});
  }

  function pose(snapshot,p,gait){
    view.visible=!!(p.body&&p.weapon);
    if(!view.visible){equipped=null;return}
    if(equipped!==p.weapon||body!==p.body){
      body=p.body;equipped=p.weapon;drawnAt=snapshot.now;
      equip(equipped,snapshot.bodies.find(b=>b.id===body).model,p.id);
    }
    const {now}=snapshot,{gun,w}=guns.get(p.id),{lift,push,roll,cycle,turn,seat,check,t,dry}=actionPose(p,w,now);
    const right=Math.min(1,camera.aspect),topFeed=w.id==='m1-garand'||w.mode==='bolt';
    camera.rotation.x=Arms.sightPitch(p,w,now);camera.updateMatrixWorld();
    // The server may accept a shot in the very same packet as the pickup,
    // before the extrapolated frame clock first sees the new weapon.
    if(p.reloadAt||p.recoilAt>=drawnAt||snapshot.events.some(e=>e.type==='fire'&&e.owner===p.id&&e.weapon===w.id))drawnAt=-Infinity;
    const draw=1-T.MathUtils.smoothstep(now-drawnAt,0,w.sidearm?225:310);
    // Hands and footfalls follow one stride, even when moving backwards.
    const stride=gait.phase*2*PI,pace=gait.pace;
    const sway=.014*pace*sin(stride),bob=.008*pace*sin(2*stride),side=w.sidearm;
    view.position.copy(camera.position);view.quaternion.copy(camera.quaternion);
    // Bring the action across the chest instead of lowering it below the view.
    held.position.set(((side?.134:.164)-.033*turn+.044*draw)*right+sway,
      (side?-.17:-.2)+(side?.044:topFeed?.032:.061)*turn-.008*seat-.15*draw+bob,
      -(side?.45:.418)-.074*turn+push+.045*draw);
    held.rotation.set((side?-.095:-.042)-lift+(side?.15:.175)*turn-.035*seat+.32*draw+bob,
      PI+((side?.225:.14)+(side?.63:.49)*turn+.12*cycle)*right+sway,
      .025+roll+(topFeed?-.55:.34)*turn+.22*draw-.035*seat-sway,'YXZ');
    if(w.mode==='auto'){
      // A steady shoulder cant exposes the right-side action without rocking
      // the whole rifle on every shot. Unwind before the magazine exchange.
      const carry=(1-turn)*(1-check),m16=w.id==='m16a1';
      held.position.x-=(m16?.122:.08)*carry*right;
      if(m16)held.position.y-=.048*carry;
      held.rotation.y-=(m16?.25:.15)*carry*right;
      held.rotation.z-=(m16?.45:.26)*carry;
    }else if(w.mode==='lever'){
      // Give the knuckles room below the loop through the bottom of its arc.
      held.position.z-=.136*cycle*(1-turn);held.position.y+=.063*cycle;
    }else if(w.mode==='bolt'){
      const room=cycle*(1-turn)*(1-check);
      held.position.z-=.106*room;held.position.x-=.05*room*right;
    }
    if(w.mode==='auto'&&t){
      const ak=w.id==='ak-47';
      const present=ease(t,.03,.22)-ease(t,.74,.9);
      const ready=ease(t,.715,.805)-ease(t,.88,1);
      held.position.y+=.049*present-.027*ready;
      // Keep the butt away from the eye while the hand works the action.
      held.position.z+=(dry?-.06:.056)*ready;
      if(w.id==='sa-r1'){
        // Keep the long butt at the edge and the well near centre frame.
        // Dip under the eye during the turn from the empty-port check.
        held.position.x+=(.055*present+.096*check*turn)*right;
        held.position.y-=.24*check*turn;
        held.rotation.y+=.16*present*right;
      }
      held.rotation.z+=(dry?-.84:.16)*ready;
      held.rotation.y+=(dry?(ak?-1.22:.68):.22)*ready*right;
    }
    if(turn&&(w.mode==='lever'||w.mode==='revolver')){
      // Bring the right gate towards the camera, clear of the loading wrist.
      held.position.x-=.21*turn*right;
      held.rotation.y-=(side?1.75:1.53)*turn*right;
      held.rotation.z+=(side?.46:.25)*turn;
    }
    if(topFeed&&p.loading){
      // Follow the bolt home, then settle back on the shoulder.
      const left=p.reloadAt-now;
      const ready=w.mode==='bolt'?ease(left,50,225)-ease(left,225,345):ease(t,.74,.81)-ease(t,.81,.94);
      held.position.z+=.042*ready;held.rotation.x+=.093*ready;
    }
    // Roll the ejection port into view, or turn the closed AK and Colt
    // across the chest to show the magazine hand or fallen hammer.
    if(check&&(w.mode==='auto'||topFeed||w.mode==='revolver')){
      const acrossChest=w.id==='ak-47'||side;
      held.position.x-=(acrossChest?.046:.102)*check*right;
      held.rotation.x+=.085*check;
      held.rotation.y+=(acrossChest?.29:-.52)*check*right;
      held.rotation.z+=(acrossChest?.28:-.58)*check;
    }
    inverse.copy(held.quaternion).invert();
    for(const [i,{hand,arm,palm,wrist,axis}] of wrists.entries()){
      const support=!i&&side?pistolSupport(p,w,now):1;
      hand.visible=arm.visible=support>0;
      if(!support)continue;
      gripPose(gun,i,p,w,now,hand.position,hand.quaternion,'first',hand);
      if(support<1){
        // Enter from below the frame, independent of recoil and the Colt's roll.
        point.set(-.29,-.52,-.28).sub(held.position).applyQuaternion(inverse);
        hand.position.lerp(point,1-support);
        hand.quaternion.slerp(tilt.setFromAxisAngle(across,-.2),1-support);
      }
      hand.position.addScaledVector(point.copy(palm).applyQuaternion(hand.quaternion),-handScale);
      // Keep elbows down while wrists rotate with the receiver.
      arm.position.copy(wrist).applyQuaternion(hand.quaternion).multiplyScalar(handScale).add(hand.position);
      if(w.mode==='auto'){
        if(i)direction.set(.28,-.47,.08);
        else direction.set(-.53,-.77,-.29);
      }else if(w.mode==='lever'){
        if(i)direction.set(.38+.16*turn,-.35,.08-.17*turn);
        else direction.set(-.48,-.69,-.24);
      }else if(!i&&weaponHands[w.id]===woodHands){
        direction.set(-.32,-.67,-.09);
      }else direction.set(i?.38:-.32,-.54,-.09);
      direction.sub(held.position).applyQuaternion(inverse).sub(arm.position);
      if(i&&topFeed){
        // Follow the stock as it rolls so the loading elbow stays outside it.
        direction.lerp(point.set(-.2,-.38,-.56).sub(arm.position),turn+check);
      }
      if(i&&p.loading&&(w.mode==='bolt'||(dry&&w.id==='ak-47'))){
        // Let the sleeve follow the turning wrist as the bolt goes home.
        const left=p.reloadAt-now;
        const follow=w.mode==='bolt'?.8*(ease(left,0,185)-ease(left,360,490)):.5*(ease(t,.89,.94)-ease(t,.94,1));
        if(follow)direction.normalize().lerp(point.copy(axis).divide(arm.scale).normalize().applyQuaternion(hand.quaternion),follow);
      }
      if(side){
        direction.normalize().lerp(point.copy(axis).applyQuaternion(hand.quaternion),i?.45:.48+.08*turn);
        if(w.mode==='revolver'&&i)direction.x-=.19*turn;
      }
      arm.quaternion.setFromUnitVectors(axis,direction.normalize());
      arm.position.sub(point.copy(wrist).multiply(arm.scale).applyQuaternion(arm.quaternion));
    }
    // Frame the rifle and both hands together below and right of the reticle.
    // Leave room for the M16 carry handle and open up the view for reloads.
    if(!side){
      const ready=1-turn-(w.mode==='lever'?0:check);
      const tuck=w.id==='m16a1'?.175:w.mode==='lever'?.23:.21;
      held.position.z+=tuck*ready;
      held.position.x+=.033*ready*right;
      held.rotation.x-=.011*ready;
    }
  }

  function cycleGun(state,p,now,listener){
    const {gun,flash,shell,w}=state,age=Math.max(0,now-state.fired);
    const {cycle,t,path,step,dry,box,cock}=actionPose(p,w,now);
    const {rack}=path;
    if(w.id==='sa-r1')gun.getObjectByName('charger').position.z=.098-.096*rack;
    if(state.feed)Reload.draw(state.feed,w,p.loading,step,state.lastRound?age:Infinity);
    flash.visible=age<49;
    if(flash.visible)flash.scale.setScalar((1-age/49)*(w.sidearm?.9:1.3));
    // The report and the working parts have separate voices. Start the
    // manual recordings late enough that their first click meets the hand.
    if(now>=state.actionAt){
      worldCue(`weapons/${w.id}/action`,state.volume,p.id===listener.id?null:p,listener,
        {group:`action-${p.id}`,skip:w.id==='colt-m1911'?.14:0});
      state.actionAt=undefined;
    }
    const bolt=w.mode==='bolt',lever=w.mode==='lever';
    // Leave a readable rear pose even at 30 Hz. The shorter automatic
    // actions still return to battery before the next possible report.
    const garand=w.id==='m1-garand',r1=w.id==='sa-r1';
    const period=garand?164:w.id==='colt-m1911'?148:Math.min(126,w.interval*.94);
    const pull=ease(age,0,Math.min(32,period*.26));
    const stroke=pull-ease(age,period*.47,period);
    const hold=dry?1:garand&&step?ease(step.elapsed,80,165):0;
    const lock=hold*(1-ease(t,r1?.875:.812,r1?.92:.872));
    const slide=Math.max(stroke,lock*pull);
    for(const part of gun.children[0].children){
      const [x]=part.userData.home;
      switch(part.name){
        case 'hammer':
          // The artists supplied the struck pose. Cock towards the butt (+Z
          // rotation in cast space), pulled by the slide or manual action.
          if(w.mode==='semi')part.rotation.z=.55*pull+.9*ease(slide,0,.64);
          else if(lever)part.rotation.z=.55*ease(age/w.interval,.18,.43);
          else part.rotation.z=.55*cock;
          break;
        case 'cylinder':{
          const index=step?step.index+ease(t,.74,1):cock;
          part.rotation.x=PI/3*index;
          break;
        }
        case 'lever':part.rotation.z=leverSwing*cycle;break;
        case 'breech':part.position.x=x-.044*ease(cycle,.08,.95);break;
        case 'catch':part.position.z=part.userData.home[2]-.005*lock*pull;break;
        case 'slide':part.position.x=x-(w.id==='colt-m1911'?.041:.035)*slide;break;
        case 'bolt':
          if(bolt){
            part.rotation.x=boltTurn(cycle);
            part.position.x=x-boltPull(cycle);
          }else if(w.id==='m16a1'){
            // The 24 mm face travels through an 80 mm port. Let it rebound
            // onto the catch just inside the rear lip, not behind the stock.
            part.position.x=x-Math.max(.03*stroke,.026*slide);
          }else if(w.id==='ak-47'){
            part.position.x=x-.06*Math.max(stroke,rack);
          }else part.position.x=x-.06*slide;
          break;
        case 'outgoing':case 'magazine':
          if(box)Reload.magazine(part,w,p.loading,step,path); // The No. 4 box stays in the stock.
          break;
      }
    }
    if(shell){
      const t=(age-(bolt||lever?.47*w.interval:19))/1000;
      shell.visible=t>=0&&t<.26;
      if(shell.visible){
        shell.position.set(-.024-1.7*t,gun.userData.muzzle[1]+1.28*t-4.9*t*t,(w.sidearm?.045:.128)-.51*t);
        shell.rotation.set(1.2+29*t,0,22*t);
      }
    }
  }

  // Expand across the projected path, never along it. A near muzzle and a
  // distant crossing shot both get a hairline.
  const streak=new T.PlaneGeometry(2,1).translate(0,.5,0);
  const trace=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec2 strip;
      void main(){
        vec3 axis=modelViewMatrix[1].xyz;
        vec3 p=modelViewMatrix[3].xyz+axis*position.y;
        vec2 side=cross(p,axis).xy;
        p.xy+=side/max(length(side),1e-6)*position.x*(-p.z)*.004;
        gl_Position=projectionMatrix*vec4(p,1.);
        // Interpolate the fade in screen space even when looking down the shot.
        strip=position.xy*gl_Position.w;
      }`,
    fragmentShader:`
      varying vec2 strip;
      void main(){
        vec2 s=strip*gl_FragCoord.w;
        float light=smoothstep(0.,.55,s.y)*(1.-smoothstep(.86,1.,s.y));
        // A faint smoke edge keeps the ivory thread legible against the sky.
        float core=1.-smoothstep(.16,.62,abs(s.x));
        float edge=.42*(1.-smoothstep(.68,1.,abs(s.x)));
        vec3 ink=mix(vec3(.012),vec3(1.,.94,.76),smoothstep(.05,.52,core));
        gl_FragColor=vec4(ink,light*max(core,edge));
        #include <colorspace_fragment>
      }`
  });
  const spark=new T.OctahedronGeometry(1),tip=new T.IcosahedronGeometry(1,1),gold=new T.MeshBasicMaterial({color:0xffb137});
  const hot=new T.MeshBasicMaterial({color:0xfff6c8}),hit=new T.MeshBasicMaterial({color:0x62fff2});
  // Bake each six-facet burst once, like the fingers on a glove. Each
  // pooled trail draws one mesh.
  const chips=new T.MeshBasicMaterial({vertexColors:true});
  const finishes={
    armour:{ink:gold,width:.046,length:.37,speed:6,fall:4.9},
    glass:{ink:new T.MeshBasicMaterial({color:0xd9edff}),width:.058,length:.29,speed:8,fall:7},
    stone:{ink:new T.MeshBasicMaterial({color:0xeee4d4}),width:.19,length:.21,speed:3.4,fall:1.6},
    wood:{ink:new T.MeshBasicMaterial({color:0xe4ad76}),width:.09,length:.31,speed:4.9,fall:9},
    metal:{ink:gold,width:.042,length:.39,speed:6,fall:4.9}
  };
  const {armour}=finishes;
  for(const finish of Object.values(finishes)){
    const burst=new T.Group();
    for(let i=0;i<6;i++){
      const ray=put(burst,spark,finish.ink,cos(i*2.4),sin(i*2.4),i%2?.6:-.6);
      const reach=finish===armour?1:.85+.35*sin(i*4.1);
      ray.quaternion.setFromUnitVectors(up,direction.copy(ray.position).normalize());
      ray.position.multiplyScalar(reach);
      ray.scale.set(finish.width,finish.length*reach,finish.width);
    }
    finish.geometry=caseGeometry(burst);
    const colours=finish.geometry.attributes.color;
    for(let i=0;i<colours.count;i++){
      const shade=.8+.2*cos(Math.floor(i/3)*2.4);
      colours.setXYZ(i,colours.getX(i)*shade,colours.getY(i)*shade,colours.getZ(i)*shade);
    }
  }
  const pool=[];
  function newTrail(start,id){
    let trail=pool.pop();
    if(!trail){
      const root=new T.Group(),line=put(root,streak,trace,0,0,0),head=put(root,tip,hot,0,0,0);
      const spray=put(root,armour.geometry,gold,0,0,0);
      scene.add(root);trail={root,line,head,spray,goal:new T.Vector3()};
    }
    trail.spray.visible=false;
    trail.root.visible=true;trail.line.position.copy(start);trail.head.position.copy(start);
    trail.head.material=hot;trail.goal.copy(start);trail.age=0;trail.end=false;trail.speed=58;
    trails.set(id,trail);return trail;
  }
  function recycle(id,trail){trail.launch=null;trail.root.visible=false;pool.push(trail);trails.delete(id)}

  function effect(e,p,snapshot){
    const mine=e.owner===p.id,source=e.x===undefined?snapshot.players.find(a=>a.id===e.owner):e;
    if(!source)return;
    if(e.type==='fire'){
      const state=guns.get(e.owner),w=racks.get(e.weapon).w;
      worldCue(`weapons/${e.weapon}/report`,(mine?.8:.65)*(w.mode==='auto'?.72:1),mine?null:e,p);
      point.copy(e);
      if(state?.w===w){
        const {gun,flash}=state;
        state.fired=snapshot.now;flash.rotation.z=Number(e.id)*2.4;
        // The owner's early confirmation can precede the room ammo snapshot.
        // Only a shot can spring a clip, never equipping an empty rifle.
        if(w.id==='m1-garand')state.lastRound=(mine?p:snapshot.players.find(a=>a.id===e.owner))?.mag===0;
        state.actionAt=snapshot.now+({revolver:87,lever:25,bolt:125}[w.mode]??0);
        state.volume=(mine?.62:.46)*(w.mode==='auto'?.26:w.mode==='semi'?.56:1);
        gun.localToWorld(point.fromArray(gun.userData.muzzle));point.y+=(lift.riding?snapshot.lift.at:level)*storey;
      }else point.y-=.24;
      const trail=newTrail(point,e.id);
      trail.speed=hypot(e.vx,e.vy,e.vz);
      if(mine&&state?.w===w){
        // The early confirmation has no flight sample yet. Show the flash,
        // not a stationary tracer suspended at the shooter's old position.
        trail.launch=state.gun;
        trail.root.visible=false;
      }
    }else if(e.type==='hit'||e.type==='impact'){
      const trail=trails.get(e.id)??newTrail(e,e.id);
      trail.goal.copy(e);trail.root.visible=true;trail.end=true;trail.age=0;
      const bodyHit=e.type==='hit'&&!e.statue;
      const strength=Math.sqrt(racks.get(e.weapon).w.damage/40);
      trail.power=(bodyHit?.28:.2)*strength;
      const material=e.type==='hit'?'armour':World.impactMaterial(e);
      const finish=finishes[material];
      trail.finish=finish;
      trail.spray.geometry=finish.geometry;
      trail.spray.material=bodyHit?hit:finish===armour?gold:chips;
      trail.spray.rotation.y=finish===armour?0:Number(e.id)*2.4;
      trail.head.material=bodyHit?hit:hot;
      const key=material==='glass'?'glass/tap':`impact/${material}`;
      if(mine||bodyHit&&e.target===p.id){
        // Keep immediate outgoing and incoming feedback on the original dry path.
        const dx=e.x-p.x,dz=e.z-p.z,dist=hypot(dx,dz,e.y-p.y);
        const pan=dist?(dx*cos(p.yaw)-dz*sin(p.yaw))/dist:0;
        cue(key,strength*(mine?.23+.28/(1+.014*dist*dist):.78),pan);
      }else worldCue(key,strength*.48,e,p);
    }else if(e.type==='health'||(e.type==='ammo'&&(!e.weapon||source.loading))){
      if(mine)cue(e.type==='health'?'access/accept':'lift/select',.38);
    }else if(e.type==='pickup'||e.type==='ammo'){
      worldCue(`weapons/${e.weapon}/handling`,mine?.8:.44,mine?null:source,p,{group:`handling-${e.owner}`});
    }
  }

  function drawCombat(snapshot,p,dt,gait,selection){
    for(const rack of snapshot.weapons){
      const {display,inlay,w}=racks.get(rack.id);
      display.visible=!rack.readyAt;
      const selected=rack.id===selection;
      inlay.visible=!!p.body&&rack.level===level&&p.weapon!==rack.id&&
        (selected||!!rack.readyAt||(!p.weapon&&!selection));
      if(!inlay.visible)continue;
      const fill=rack.readyAt?clamp(1-(rack.readyAt-snapshot.now)/8000,.015,.99):1;
      inlay.scale.set((w.sidearm?.93:1.78)*fill,selected?.035:.021,.683);
      inlay.material.color.setHex(rack.readyAt?0x59f7ee:selected?0xffe9ad:0xffd57b);
    }
    drawKits(ammo,snapshot.ammo,snapshot.now);
    drawKits(health,snapshot.health,snapshot.now);
    drawDrops(snapshot.drops,selection);
    pose(snapshot,p,gait);
    // A hidden visitor can swap away and back without rebuilding its rig.
    // Keep its last attached copy until the actor replaces it or loses the body.
    for(const id of guns.keys()){
      if(!snapshot.players.some(a=>a.id===id&&a.body&&a.weapon))guns.delete(id);
    }
    for(const e of snapshot.events)effect(e,p,snapshot);
    for(const a of snapshot.players){
      Reload.sound(a,p,snapshot.now);
      const state=guns.get(a.id);
      if(state&&state.w.id===a.weapon)cycleGun(state,a,snapshot.now,p);
    }
    // Interpolate only towards server samples, never through unseen cover.
    // Even shots born and stopped in one packet get a muzzle-to-impact trace.
    for(const s of snapshot.shots){
      const trail=trails.get(s.id)??newTrail(s,s.id);
      trail.goal.copy(s);trail.root.visible=true;trail.speed=hypot(s.vx,s.vy,s.vz);trail.age=0;
    }
    for(const [id,t] of trails){
      const {line,head,goal,root,spray}=t;
      root.position.y=-(lift.riding?snapshot.lift.at:level)*storey;
      t.age+=dt;
      if(t.age>(spray.visible?.16:.25)){recycle(id,t);continue}
      if(!root.visible)continue;
      // Sample the moving muzzle once, on the first visible segment. After
      // launch the tracer travels independently, even if the player turns.
      if(t.launch&&t.launch===guns.get(p.id)?.gun){
        t.launch.localToWorld(head.position.fromArray(t.launch.userData.muzzle));
        head.position.y-=root.position.y;
        line.position.copy(head.position);
      }
      const travel=direction.subVectors(goal,head.position).length();
      // Ease the tail towards the previous sample before advancing the tip.
      // This keeps the first frame on the muzzle and the next clear of it.
      if(travel)line.position.lerp(head.position,1-Math.exp(-36*dt));
      head.position.lerp(goal,travel?Math.min(1,dt*t.speed/travel):1);
      if(t.end&&!spray.visible&&head.position.distanceToSquared(goal)<.001){
        spray.visible=true;t.age=0;spray.position.copy(goal);
      }
      if(spray.visible){
        spray.scale.setScalar(t.power*(.25+t.age*t.finish.speed));
        spray.position.y=goal.y-t.finish.fall*t.age*t.age;
      }
      head.visible=spray.visible;
      if(head.visible)head.scale.setScalar(t.power*.55*(1-t.age/.16));
      // Expose roughly 32 ms of travel, or one frame at low refresh. Drain
      // the tail when the last confirmed point stops advancing.
      const length=direction.subVectors(head.position,line.position).length();
      const exposure=t.speed*Math.max(.032,dt);
      line.scale.y=travel?Math.min(length,exposure):Math.max(0,length-dt*t.speed);
      line.visible=line.scale.y>.001;
      if(line.visible){
        direction.normalize();line.quaternion.setFromUnitVectors(up,direction);
        line.position.copy(head.position).addScaledVector(direction,-line.scale.y);
      }else line.position.copy(head.position);
      t.launch=null;
    }
  }
  function resetCombatView(){
    Reload.reset();
    equipped=null;view.visible=false;guns.clear();held.clear();wrists.length=0;
    drops.clear();
    for(const item of ammo)item.visible=false;
    for(const item of health)item.visible=false;
    for(const {display,inlay} of racks.values()){display.visible=true;inlay.visible=false}
    for(const [id,t] of trails)recycle(id,t);
  }
  return {initCombatView,warmCombat,resetCombatView,remoteWeapon,nearPickup,drawCombat,gripPose};
})();
