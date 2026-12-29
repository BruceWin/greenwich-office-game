// Presentation only. Networking owns peer identity, ordering and expiry.
const visitors=(()=>{
  const peers=new Map(),names=['primary','secondary','accent'];
  const legs=arrivalClip.legs.map(points=>{
    const [hip,knee,ankle]=points.map(p=>new T.Vector3().fromArray(p));
    return {hip,knee,ankle};
  });
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),d=new T.Vector3();
  const axis=new T.Vector3(),pole=new T.Vector3(),knee=new T.Vector3();
  const rotation=new T.Quaternion(),shift=new T.Matrix4(),turn=new T.Matrix4();
  function hinge(mesh,from,to,start,end){
    rotation.setFromUnitVectors(axis.copy(to).sub(from).normalize(),pole.copy(end).sub(start).normalize());
    mesh.matrix.makeTranslation(start.x,start.y,start.z).multiply(turn.makeRotationFromQuaternion(rotation)).multiply(shift.makeTranslation(-from.x,-from.y,-from.z));
  }
  function bend(parts,upper,lower,from,middle,to,start,end,direction){
    const first=from.distanceTo(middle),second=middle.distanceTo(to);
    axis.copy(end).sub(start);const distance=Math.max(.0001,axis.length());axis.divideScalar(distance);
    pole.copy(direction).addScaledVector(axis,-direction.dot(axis)).normalize();
    const along=clamp((first*first-second*second+distance*distance)/(2*distance),-first,first);
    knee.copy(pole).multiplyScalar(Math.sqrt(Math.max(0,first*first-along*along))).addScaledVector(axis,along).add(start);
    hinge(parts[upper],from,middle,start,knee);hinge(parts[lower],middle,to,knee,end);
  }
  function pose(peer){
    const {rig}=peer,parts=rig.joints,sit=smooth(peer.sit),weight=peer.gait*(1-sit);
    const sample=peer.phase*(patrol.length-1),frame=Math.floor(sample),mix=sample-frame;
    const next=Math.min(frame+1,patrol.length-1);
    for(const [id,mesh] of parts.entries())if(mesh){
      const m=mesh.matrix.elements;
      const from=patrol[frame][id],to=patrol[next][id];
      for(let i=0;i<16;i++)m[i]=(i%5===0?1:0)*(1-weight)+(from[i]+(to[i]-from[i])*mix)*weight;
      mesh.matrixWorldNeedsUpdate=true;
    }
    if(sit>.0001){
      const seatHeight=peer.chair?.height??.553;
      const pelvis=parts[27].geometry;if(!pelvis.boundingBox)pelvis.computeBoundingBox();
      const drop=(seatHeight+.008-pelvis.boundingBox.min.y)*sit;
      for(const mesh of parts)if(mesh)mesh.matrix.elements[13]+=drop;
      for(const [side,leg] of legs.entries()){
        const id=side?11:6,foot=parts[id].matrix;
        foot.makeRotationY((side?-.055:.055)*sit);
        a.copy(leg.hip);a.y+=drop;
        b.copy(leg.ankle);b.x+=(side?-.018:.018)*sit;b.z+=.44*sit;
        foot.setPosition(c.copy(leg.ankle).applyMatrix4(foot).negate().add(b));
        for(let i=0;i<5;i++)parts[17+5*side+i].matrix.copy(foot);
        bend(parts,id-2,id-1,leg.hip,leg.knee,leg.ankle,a,b,d.set(0,0,1));
      }
      for(const arm of attentionArms){
        a.copy(arm.shoulder);a.y+=drop;
        b.copy(arm.wrist);b.y+=drop;
        b.lerp(c.set(arm.wrist.x*.75,.80+drop*.1,.36),sit);
        bend(parts,arm.id,arm.id+1,arm.shoulder,arm.elbow,arm.wrist,a,b,d.set(Math.sign(arm.shoulder.x)*.6,-.2,-.65));
        parts[arm.cap].matrix.copy(parts[arm.id].matrix);
        parts[arm.hand].matrix.copy(parts[arm.id+1].matrix);
      }
    }
    if(rig.rill)for(const [cap,arm] of [[28,2],[29,7]])parts[cap].matrix.copy(parts[arm].matrix);
    rig.fit();
    peer.pass.update();
  }
  const api={
    get active(){return peers.size>0},
    set(id,snapshot){
      if(!((typeof id==='string'&&id.length>0&&id.length<=128)||(typeof id==='number'&&Number.isFinite(id))))return false;
      if(!snapshot||!['x','y','z','facing'].every(key=>Number.isFinite(snapshot[key])&&Math.abs(snapshot[key])<10000)||!Number.isInteger(snapshot.level)||snapshot.level<0||snapshot.level>=directory.length)return false;
      const look=wardrobe.list.find(item=>item.id===snapshot.look)?.id??'kestrel';
      const colors=Object.fromEntries(names.filter(key=>typeof snapshot.colors?.[key]==='string'&&/^#[0-9a-f]{6}$/i.test(snapshot.colors[key])).map(key=>[key,snapshot.colors[key].toLowerCase()]));
      const appearance=JSON.stringify([look,...names.map(key=>colors[key]??null)]);
      let peer=peers.get(id);
      if(!peer){
        peer={position:new T.Vector3(snapshot.x,snapshot.y,snapshot.z),target:new T.Vector3(),level:snapshot.level,
          facing:snapshot.facing,phase:0,gait:0,sit:snapshot.seated===true?1:0};
        peers.set(id,peer);
      }
      if(peer.appearance!==appearance){
        const rig=wardrobe.createFigure(look,colors),pass=seating.createPass(rig.joints,rig.look);
        rig.root.name='Visitor · '+String(id);rig.root.add(pass.group);
        peer.pass?.dispose();peer.rig?.dispose();
        Object.assign(peer,{rig,pass,appearance,needsPose:true});
      }
      peer.target.set(snapshot.x,snapshot.y,snapshot.z);
      if(peer.chair!==snapshot.chair)peer.needsPose=true;
      peer.chair=snapshot.chair;
      // Once seated, move the rider with the chair rather than letting the
      // walking interpolation drag them behind it. Keep sit/stand transitions.
      if(peer.chair&&Math.hypot(snapshot.x-peer.chair.x,snapshot.z-peer.chair.z)<.01){
        peer.position.set(peer.chair.x,snapshot.y,peer.chair.z);
        peer.target.copy(peer.position);
      }
      if(peer.level!==snapshot.level||peer.position.distanceToSquared(peer.target)>36){
        peer.position.copy(peer.target);peer.facing=snapshot.facing;peer.phase=peer.gait=0;
        peer.sit=snapshot.seated===true?1:0;peer.needsPose=true;
      }
      peer.level=snapshot.level;peer.heading=snapshot.facing;peer.seated=snapshot.seated===true;
      return true;
    },
    remove(id){
      const peer=peers.get(id);if(!peer)return false;
      peer.pass.dispose();peer.rig.dispose();peers.delete(id);return true;
    },
    update(dt){
      if(!Number.isFinite(dt)||dt<0)return;
      dt=Math.min(dt,.1);const blend=1-Math.exp(-12*dt);
      for(const peer of peers.values()){
        const beforeX=peer.position.x,beforeZ=peer.position.z;
        const gait=peer.gait,sit=peer.sit;
        peer.position.lerp(peer.target,blend);
        const distance=Math.hypot(peer.position.x-beforeX,peer.position.z-beforeZ);
        if(dt>0){
          peer.phase=(peer.phase+distance/1.44)%1;
          peer.gait=damp(peer.gait,clamp(distance/dt/.85,0,1),12,dt);
          peer.sit=damp(peer.sit,peer.seated?1:0,9,dt);
          // Let the damped pose settle instead of refitting idle clothing forever.
          if(peer.gait<1e-8)peer.gait=0;
          if(Math.abs(peer.sit-Number(peer.seated))<1e-8)peer.sit=Number(peer.seated);
        }
        peer.facing+=Math.atan2(Math.sin(peer.heading-peer.facing),Math.cos(peer.heading-peer.facing))*blend;
        const area=hotel.active?hotel.world:suites[peer.level]?.area;
        if(area&&peer.rig.root.parent!==area)area.add(peer.rig.root);
        peer.rig.root.position.copy(peer.position);peer.rig.root.rotation.y=peer.facing;
        // The suite parent owns same/adjacent-floor visibility and vertical
        // offsets, including stair openings, facade views and shadow passes.
        peer.rig.root.visible=!lift.riding;
        if(peer.gait||gait||peer.sit!==sit)peer.needsPose=true;
        // Keep interpolating hidden visitors, but fit their clothes and pass
        // only once, just before the first frame that can show the new pose.
        if(peer.needsPose&&area?.visible&&peer.rig.root.visible){
          pose(peer);peer.needsPose=false;
        }
      }
    }
  };
  return api;
})();
