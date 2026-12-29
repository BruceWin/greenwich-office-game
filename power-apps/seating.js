// Register {x,z,angle,height,level}; angle points away from the backrest.
// Call pose after the normal character pose, before cloth/hip fitting.
const seating=(()=>{
  const seats=[];
  let active=null,progress=0,leaving=false,origin=null,heading=0,actor=null;
  const transform=new T.Matrix4(),shift=new T.Matrix4(),rotation=new T.Quaternion();
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),d=new T.Vector3();
  const badge=new T.Group();badge.name='Neck lanyard and staff pass';badge.matrixAutoUpdate=false;
  const strapMat=new T.MeshStandardMaterial({color:0x17656b,roughness:.88,side:T.DoubleSide});
  const cardMap=canvas(256,352,(ctx,w,h)=>{
    ctx.fillStyle='#f5f0df';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#14545a';ctx.fillRect(0,0,w,66);
    ctx.fillStyle='#ffffff';ctx.font='bold 23px sans-serif';ctx.fillText('GREENWICH',17,43);
    ctx.fillStyle='#d3cbb6';ctx.fillRect(20,87,90,106);
    ctx.fillStyle='#506c70';ctx.beginPath();ctx.arc(65,119,22,0,Math.PI*2);ctx.fill();
    ctx.beginPath();ctx.ellipse(65,180,36,35,0,Math.PI,Math.PI*2);ctx.fill();
    ctx.fillStyle='#183e43';ctx.font='bold 30px sans-serif';ctx.fillText('STAFF',20,240);
    ctx.font='19px sans-serif';ctx.fillText('OFFICE ACCESS',20,269);
    for(let i=0;i<37;i++)ctx.fillRect(20+i*5.8,292,i%3===0?3:1.5,32);
  });
  const card=new T.Mesh(new T.BoxGeometry(.14,.193,.008),new T.MeshStandardMaterial({color:0xd6d9d5,roughness:.46}));
  const face=new T.Mesh(new T.PlaneGeometry(.132,.184),new T.MeshStandardMaterial({map:cardMap,roughness:.73,side:T.DoubleSide}));
  face.position.z=.0045;card.add(face);badge.add(card);
  const clip=new T.Mesh(new T.BoxGeometry(.025,.035,.012),new T.MeshStandardMaterial({color:0xaeb8bc,metalness:.8,roughness:.28}));
  badge.add(clip);
  const straps=[-1,1].map(()=>{
    const mesh=new T.Mesh(new T.BoxGeometry(.016,1,.005),strapMat);badge.add(mesh);return mesh;
  });
  badge.traverse(part=>{part.layers.enable(3);if(part.isMesh)part.castShadow=true});
  function fitPass(){
    if(badge.parent!==player)player.add(badge);
    if(actor!==joints[0].geometry){
      actor=joints[0].geometry;
      // Sample the actual jacket/armour front instead of burying the pass
      // in Home's jumper or Field's jacket when the actor changes.
      const pos=actor.attributes.position;
      const front=(y,r)=>{
        let z=.13;
        for(let i=0;i<pos.count;i++)if(Math.abs(pos.getX(i))<.15&&Math.abs(pos.getY(i)-y)<r)z=Math.max(z,pos.getZ(i));
        return z+.022;
      };
      const top=1.83,bottom=1.475,z=Math.max(front(1.58,.18),front(top,.09));
      card.position.set(0,bottom-.096,z+.006);clip.position.set(0,bottom+.012,z+.005);
      for(let i=0;i<2;i++){
        a.set((i?1:-1)*.085,top,front(top,.09));b.set((i?1:-1)*.018,bottom+.025,z);
        const mesh=straps[i];mesh.position.copy(a).add(b).multiplyScalar(.5);
        mesh.scale.y=a.distanceTo(b);mesh.quaternion.setFromUnitVectors(c.set(0,1,0),b.sub(a).normalize());
      }
    }
    badge.matrix.copy(joints[0].matrix);badge.matrixWorldNeedsUpdate=true;
  }
  function nearby(){
    const approaching=arriving&&(arriving.exit!==null||arriving.time<.99);
    if(active||!joints[0]||jumps||player.position.y!==0||flight!==null||lift.riding||insideLift()||overview||inspection||pressing||turning||approaching)return null;
    let found=null,best=1.35**2;
    for(const seat of seats){
      if(seat.level!==level)continue;
      const dx=player.position.x-seat.x,dz=player.position.z-seat.z,distance=dx*dx+dz*dz;
      // The aisle reaches the back of a task chair before its front. Let
      // sitting cross the chair's walking collider from either side.
      if(distance<best){found=seat;best=distance}
    }
    return found;
  }
  function sit(seat){
    if(!seat||seat!==nearby())return false;
    active=seat;origin=player.position.clone();heading=facing;progress=0;leaving=false;
    vel.set(0,0);gait=runLean=0;arriving=bracing=attention=relayLook=null;strideStart=-Infinity;
    return true;
  }
  function stand(){
    if(!active)return false;
    leaving=true;return true;
  }
  function reset(){
    // Reset is also safe before the caller teleports to a new floor.
    if(active&&origin){player.position.copy(origin);facing=heading}
    active=null;origin=null;progress=0;leaving=false;
  }
  function step(dt){
    if(!active)return;
    progress=clamp(progress+(leaving?-1:1)*dt/.72,0,1);
    const t=smooth(progress),angle=heading+Math.atan2(Math.sin(active.angle-heading),Math.cos(active.angle-heading))*t;
    player.position.set(origin.x+(active.x-origin.x)*t,origin.y,origin.z+(active.z-origin.z)*t);
    facing=angle;vel.set(0,0);gait=runLean=0;
    if(leaving&&progress===0){
      reset();
      for(const foot of feet){foot.plant=null;foot.height=0;foot.lastContact=-1}
    }
  }
  function pose(){
    if(!joints[0])return;
    if(active){
      const t=smooth(progress),lower=smooth((progress-.2)/.8);
      const pelvis=joints[27].geometry;
      if(!pelvis.boundingBox)pelvis.computeBoundingBox();
      const drop=(active.height+.008-pelvis.boundingBox.min.y)*lower;
      // Lower the pelvis and chest as one rigid assembly. Both feet stay
      // planted as the knees fold forwards, like Bryce's seated-leg IK.
      transform.makeTranslation(0,drop,0);
      for(const mesh of joints)if(mesh){mesh.matrix.identity().premultiply(transform);mesh.matrixWorldNeedsUpdate=true}
      for(const foot of feet){
        const mesh=joints[foot.id],side=foot.id===6?0:1;
        mesh.matrix.makeRotationY((side?-.055:.055)*t);
        a.copy(foot.ankle);a.x+=(side?-.018:.018)*t;a.z+=.44*t;
        mesh.matrix.setPosition(b.copy(foot.ankle).applyMatrix4(mesh.matrix).negate().add(a));
        for(let i=0;i<5;i++)joints[17+5*side+i].matrix.copy(mesh.matrix);
        solveLeg(foot,mesh.matrix,true);
      }
      for(const arm of attentionArms){
        a.copy(arm.shoulder).applyMatrix4(transform);
        b.copy(arm.wrist).addScaledVector(c.set(0,drop,0),1);
        b.lerp(c.set(arm.wrist.x*.75,.80+drop*.1,.36),lower);
        c.copy(b).sub(a);const distance=c.length();c.normalize();
        d.set(Math.sign(arm.shoulder.x)*.6,-.2,-.65).addScaledVector(c,-d.dot(c)).normalize();
        const along=(arm.upper**2-arm.lower**2+distance**2)/(2*distance);
        d.multiplyScalar(Math.sqrt(Math.max(0,arm.upper**2-along**2))).addScaledVector(c,along).add(a);
        for(const [id,from,to,start,end] of [[arm.id,arm.shoulder,arm.elbow,a,d],[arm.id+1,arm.elbow,arm.wrist,d,b]]){
          rotation.setFromUnitVectors(c.copy(to).sub(from).normalize(),footPoint.copy(end).sub(start).normalize());
          joints[id].matrix.makeTranslation(start.x,start.y,start.z).multiply(shift.makeRotationFromQuaternion(rotation)).multiply(shift.makeTranslation(-from.x,-from.y,-from.z));
        }
        joints[arm.cap].matrix.copy(joints[arm.id].matrix);
        joints[arm.hand].matrix.copy(joints[arm.id+1].matrix);
        for(let i=0;i<15;i++)joints[(arm.hand===15?45:30)+i].matrix.copy(joints[arm.hand].matrix);
      }
    }
    fitPass();
  }
  return {seats,nearby,sit,stand,step,pose,reset,get active(){return active},get ready(){return !!active&&!leaving&&progress===1}};
})();
