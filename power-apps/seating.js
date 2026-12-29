// Flat ink contours from the same Gardiner signs as the stone plinths.
import passSigns from '../solo/pass-signs.json';

// Register {x,z,angle,height,level}; angle points away from the backrest.
// Call pose after the normal character pose, before cloth/hip fitting.
const seating=(()=>{
  const seats=[];
  let active=null,progress=0,leaving=false,origin=null,heading=0;
  const transform=new T.Matrix4(),shift=new T.Matrix4(),rotation=new T.Quaternion();
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),d=new T.Vector3();
  const badge=new T.Group();badge.name='Neck lanyard and staff pass';badge.matrixAutoUpdate=false;
  const strapMat=new T.MeshStandardMaterial({color:0x17656b,roughness:.88,side:T.DoubleSide});
  const cardMap=canvas(512,712,(ctx,w,h)=>{
    ctx.fillStyle='#f6f3e9';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#103f46';ctx.fillRect(0,0,w,104);ctx.fillRect(0,h-16,w,16);
    ctx.fillStyle='#c8a464';ctx.fillRect(0,104,w,6);
    ctx.fillStyle='#fffdf4';ctx.font='bold 42px sans-serif';ctx.letterSpacing='5px';ctx.fillText('GREENWICH',32,76);
    ctx.fillStyle='#143d43';ctx.font='bold 40px sans-serif';ctx.letterSpacing='2px';ctx.fillText('STAFF',302,188);
    ctx.font='21px sans-serif';ctx.fillText('ACCESS',304,221);
    ctx.fillRect(306,248,172,2);ctx.fillRect(32,470,448,2);ctx.fillRect(32,596,448,2);
    ctx.save();ctx.translate(391,318);ctx.scale(.38,.38);ctx.fill(new Path2D(passSigns.year),'evenodd');ctx.restore();
    ctx.strokeStyle='#a49371';ctx.lineWidth=2;ctx.strokeRect(31,141,242,302);
    ctx.fillStyle='#182e30';
    for(let i=0;i<56;i++)ctx.fillRect(32+i*8,625,[3,1,5,2,2,4,1,3,6,2,1][i%11],44);
  });
  // Photograph the unposed head and shoulders only when the wearer changes.
  // Reuse the wardrobe materials so the visor and custom paint match in print.
  function printPass(id,parts=joints,texture=cardMap){
    const studio=new T.Scene(),lens=new T.OrthographicCamera(-.256,.256,.32,-.32,.1,4);
    studio.background=new T.Color(0xc5d6d7);studio.environment=scene.environment;
    const key=new T.DirectionalLight(0xfff5de,3.1);key.position.set(-2,3,4);
    studio.add(key,new T.HemisphereLight(0xf0faff,0xffe6cc,2));
    lens.position.set(.23,2.014,2);lens.lookAt(0,1.994,.1);
    for(const part of [0,1,2,7,12,28,29]){
      const mesh=parts[part];
      if(mesh.visible)studio.add(new T.Mesh(mesh.geometry,mesh.material));
    }
    const target=new T.WebGLRenderTarget(240,300,{colorSpace:T.SRGBColorSpace,samples:4});
    const pixels=new Uint8Array(240*300*4),previous=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(target);renderer.render(studio,lens);
      renderer.readRenderTargetPixels(target,0,0,240,300,pixels);
    }finally{renderer.setRenderTarget(previous);target.dispose()}
    const ctx=texture.image.getContext('2d'),photo=ctx.createImageData(240,300);
    for(let y=0;y<300;y++)photo.data.set(pixels.subarray(y*960,(y+1)*960),(299-y)*960);
    ctx.putImageData(photo,32,142);
    ctx.fillStyle='#f6f3e9';ctx.fillRect(300,370,180,74);ctx.fillRect(32,474,448,120);
    ctx.fillStyle='#103f46';ctx.font='bold 24px monospace';ctx.letterSpacing='1px';
    ctx.fillText('GW / '+String(wardrobe.list.findIndex(item=>item.id===id)+1).padStart(3,'0'),305,434);
    ctx.save();ctx.translate(256,534);ctx.scale(.39,.39);
    ctx.fill(new Path2D(passSigns[id.split('-')[0]]),'evenodd');ctx.restore();
    texture.needsUpdate=true;
  }
  const card=new T.Mesh(new T.BoxGeometry(.14,.193,.008),new T.MeshStandardMaterial({color:0xd6d9d5,roughness:.46}));
  const face=new T.Mesh(new T.PlaneGeometry(.132,.184),new T.MeshStandardMaterial({map:cardMap,roughness:.73,side:T.DoubleSide}));
  face.position.z=.0045;card.add(face);badge.add(card);
  const clip=new T.Mesh(new T.BoxGeometry(.025,.035,.012),new T.MeshStandardMaterial({color:0xaeb8bc,metalness:.8,roughness:.28}));
  badge.add(clip);
  badge.add(new T.Mesh(new T.BufferGeometry(),strapMat));
  badge.traverse(part=>{part.layers.enable(3);if(part.isMesh)part.castShadow=true});
  const passFits=new WeakMap();
  function fitPass(parts=joints,group=badge,id=wardrobe.current){
    if(group===badge&&group.parent!==player)player.add(group);
    const actor=parts[0].geometry,previous=passFits.get(group);
    if(previous?.actor!==actor){
      const [card,clip,strap]=group.children;
      // Sample where the fabric actually touches the chest, not the maximum
      // depth of an unrelated plate higher up the torso.
      const shell=new T.Mesh(actor,strapMat),ray=new T.Raycaster(),hits=[];
      const front=(x,y)=>{
        ray.set(a.set(x,y,1),b.set(0,0,-1));hits.length=0;shell.raycast(ray,hits);
        return (hits.length?1-Math.min(...hits.map(hit=>hit.distance)):.13)+.008;
      };
      const top=1.83,bottom=1.475;
      const z=Math.max(...[-.07,0,.07].flatMap(x=>[1.285,1.38,bottom].map(y=>front(x,y))));
      card.position.set(0,bottom-.096,z+.006);clip.position.set(0,bottom+.012,z+.005);
      // A fabric loop bridges small armour details instead of tracing them.
      // Authored collar profiles also avoid mistaking hair/caps for shoulders.
      const collars={kestrel:[.15,.235,-.155,1.892,1.86],bryce:[.13,.16,-.064,1.885,1.86],
        field:[.13,.18,-.068,1.885,1.86],splice:[.16,.23,-.185,1.91],
        vell:[.17,.185,-.095,1.90],rill:[.195,.25,-.13,1.91]};
      const [width,frontZ,backZ,height,nape=height-.04]=collars[id.split('-')[0]]??collars.kestrel;
      const path=[];
      for(let i=0;i<=16;i++){
        const t=i/16,x=-.01-.09*t,y=bottom+.025+(top-bottom-.025)*t;
        path.push(new T.Vector3(x,y,i?front(x,y):z+.005));
      }
      for(let i=0;i<=24;i++){
        const angle=-Math.PI/4-i*Math.PI*1.5/24,y=nape+(height-nape)*smooth((Math.abs(Math.sin(angle))-.7)/.3);
        path.push(new T.Vector3(Math.sin(angle)*width,y,(frontZ+backZ)/2+Math.cos(angle)*(frontZ-backZ)/2));
      }
      for(let i=16;i>=0;i--){
        const t=i/16,x=.01+.09*t,y=bottom+.025+(top-bottom-.025)*t;
        path.push(new T.Vector3(x,y,i?front(x,y):z+.005));
      }
      const curve=new T.CatmullRomCurve3(path),positions=[],indices=[],steps=112;
      for(let i=0;i<=steps;i++){
        const point=curve.getPoint(i/steps),tangent=curve.getTangent(i/steps);
        const outward=a.set(point.x,0,point.z-.04).normalize();
        const across=b.crossVectors(tangent,outward).normalize();
        for(const [width,thickness] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
          c.copy(point).addScaledVector(across,width*.009).addScaledVector(outward,thickness*.0015);positions.push(c.x,c.y,c.z);
        }
        if(i<steps)for(let side=0;side<4;side++){
          const v=4*i+side,next=4*i+(side+1)%4;
          indices.push(v,next,v+4,next,next+4,v+4);
        }
      }
      const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geometry.setIndex(indices);geometry.computeVertexNormals();strap.geometry=geometry;
      previous?.geometry.dispose();passFits.set(group,{actor,geometry});
    }
    group.matrix.copy(parts[0].matrix);group.matrixWorldNeedsUpdate=true;
  }
  function createPass(parts,id){
    const group=badge.clone(true);
    const texture=canvas(512,712,ctx=>ctx.drawImage(cardMap.image,0,0));
    const face=group.children[0].children[0];
    face.material=face.material.clone();face.material.map=texture;
    printPass(id,parts,texture);fitPass(parts,group,id);
    // Visitors do not belong to the passenger-only lift cutaway layer.
    group.traverse(part=>part.layers.set(0));
    return {group,update:()=>fitPass(parts,group,id),dispose(){
      group.removeFromParent();passFits.get(group)?.geometry.dispose();face.material.dispose();texture.dispose();
    }};
  }
  const rolling=new T.Vector2();
  function seatBlocked(seat,x,z,standing=false){
    // Chairs stay on the office carpet, clear of the hall's stairs and lift.
    if(Math.abs(x)>13.3||z< -11.3||z>10.9)return true;
    for(const b of suites[seat.level].blockers){
      if(!standing&&b.seat===seat)continue;
      // Authored task chairs tuck slightly inside the desk's walking margin.
      // Permit that original clearance, never deeper penetration of furniture.
      const margin=standing||b.seat ? .46**2:
        Math.min(.46**2,distanceSq(b,seat.homeX,seat.homeZ));
      if(distanceSq(b,x,z)<margin-1e-9)return true;
    }
    return false;
  }
  function moveChair(seat,x,z){
    const dx=x-seat.x,dz=z-seat.z;
    if(!dx&&!dz)return;
    const item=seat.render,matrix=item[0];
    matrix.elements[12]+=dx;matrix.elements[14]+=dz;
    item.mesh.setMatrixAt(item.index,matrix);item.mesh.instanceMatrix.needsUpdate=true;
    item.mesh.computeBoundingSphere();
    if(item.mesh.boundingBox)item.mesh.computeBoundingBox();
    for(const b of seat.colliders){b.x+=dx;b.z+=dz}
    seat.x=x;seat.z=z;
    if(seat===active&&origin){origin.x+=dx;origin.z+=dz}
  }
  function dismount(wide=false,nextX=active?.x,nextZ=active?.z){
    if(!active)return null;
    const clear=(x,z)=>!seatBlocked(active,x,z,true)&&(active.colliders??[]).every(b=>
      distanceSq(b,x-nextX+active.x,z-nextZ+active.z)>=.46**2-1e-9);
    if(clear(origin.x,origin.z))return origin.clone();
    // Prefer the back, then either side, before the space under a desktop.
    for(const radius of [.9,1.15,1.45])for(const turn of [PI,PI/2,-PI/2,PI*.75,-PI*.75,PI/4,-PI/4,0]){
      const angle=active.angle+turn,x=active.x+sin(angle)*radius,z=active.z+cos(angle)*radius;
      if(clear(x,z))return new T.Vector3(x,origin.y,z);
    }
    if(!wide)return null;
    // A simultaneous shared-office claim must release even in a tight corner.
    let best=null,distance=Infinity;
    for(let x=-13;x<=13;x+=.5)for(let z=-11;z<=10.5;z+=.5){
      const d=(x-active.x)**2+(z-active.z)**2;
      if(d<distance&&clear(x,z)){best=new T.Vector3(x,origin.y,z);distance=d}
    }
    return best;
  }
  function sync(id,x,z,occupied=false,canYield=false){
    const seat=seats[id];
    if(!Number.isInteger(id)||!seat?.render||!Number.isFinite(x)||!Number.isFinite(z)||typeof occupied!=='boolean'||typeof canYield!=='boolean'||seatBlocked(seat,x,z))return false;
    if(seat===active&&(!canYield||!yieldChair(x,z)))return false;
    moveChair(seat,x,z);seat.occupied=occupied;return true;
  }
  function nearby(){
    if(hotel.active)return null;
    const approaching=arriving&&(arriving.exit!==null||arriving.time<.99);
    if(active||!joints[0]||jumps||player.position.y!==0||flight!==null||lift.riding||insideLift()||overview||inspection||pressing||turning||approaching)return null;
    let found=null,best=1.35**2;
    for(const seat of seats){
      if(seat.level!==level||seat.occupied)continue;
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
    rolling.set(0,0);
    vel.set(0,0);gait=runLean=0;arriving=bracing=attention=relayLook=null;strideStart=-Infinity;
    return true;
  }
  function stand(){
    if(!active)return false;
    if(leaving)return true;
    const point=dismount();
    if(!point)return false;
    origin=point;leaving=true;rolling.set(0,0);return true;
  }
  function yieldChair(x,z){
    if(!active)return false;
    const point=dismount(true,x,z);
    if(!point)return false;
    origin=point;reset();return true;
  }
  function reset(){
    // Reset is also safe before the caller teleports to a new floor.
    if(active&&origin){player.position.copy(origin);facing=heading}
    active=null;origin=null;progress=0;leaving=false;
    rolling.set(0,0);vel.set(0,0);
    for(const foot of feet){foot.plant=null;foot.height=0;foot.lastContact=-1}
  }
  function step(dt){
    if(!active)return;
    progress=clamp(progress+(leaving?-1:1)*dt/.72,0,1);
    if(active.render&&!leaving&&progress===1){
      let x=isHeld('right')-isHeld('left')+stick.x,z=isHeld('down')-isHeld('up')+stick.y;
      const length=hypot(x,z),scale=length>.08?1.5/Math.max(1,length):0;
      const heading=overview?0:yaw;
      rolling.x=damp(rolling.x,(cos(heading)*x+sin(heading)*z)*scale,12,dt);
      rolling.y=damp(rolling.y,(cos(heading)*z-sin(heading)*x)*scale,12,dt);
      // Sweep short increments so a slow frame cannot skip narrow obstacles.
      const steps=Math.max(1,Math.ceil(rolling.length()*dt/.04));
      for(let i=0;i<steps;i++){
        x=active.x+rolling.x*dt/steps;z=active.z+rolling.y*dt/steps;
        if(!seatBlocked(active,x,active.z))moveChair(active,x,active.z);else rolling.x=0;
        if(!seatBlocked(active,active.x,z))moveChair(active,active.x,z);else rolling.y=0;
      }
    }
    const t=smooth(progress),angle=heading+Math.atan2(Math.sin(active.angle-heading),Math.cos(active.angle-heading))*t;
    player.position.set(origin.x+(active.x-origin.x)*t,origin.y,origin.z+(active.z-origin.z)*t);
    facing=angle;vel.set(0,0);gait=runLean=0;
    if(leaving&&progress===0)reset();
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
  return {seats,nearby,sit,stand,step,pose,reset,printPass,createPass,sync,get active(){return active},get ready(){return !!active&&!leaving&&progress===1}};
})();
