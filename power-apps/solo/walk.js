const player=new T.Group(),joints=[];
const {sin,cos,PI,hypot,atan2}=Math;
const stick=new T.Vector2(),vel=new T.Vector2();
let yaw,pitch,facing,travel,gait,overview,closeUp,drag,elapsed,runLean=0;
let jumps=0,verticalSpeed=0,airTime=0,impact=0,boost=0,fpsStart=0,framesShown=0;
let jumpCue=null;
let leadSide=0,landingIn=0;
const limits={walk:[1.6,.3,2.5,'m/s'],run:[3.5,2.5,7,'m/s'],jump:[5.6,2,6,'m/s'],gravity:[16,10,30,'m/s²'],lean:[.085,0,.18,'rad']};
const config=Object.fromEntries(Object.entries(limits).map(([name,[value]])=>[name,value]));
const runBody=new T.Matrix4(),runLimb=new T.Matrix4(),runPivot=new T.Matrix4();
const stride=2.16;
const pad=$('pad'),surface=renderer.domElement;
let pressing=null,turning=null,turnTouch=0,turnQueued=0,turnBlend=0,sprintExit=false;
let arriving=null,wasMoving=false,headingRecovery=0;
let attention=null,bracing=null;
let relayEnabled=false,encounter=null,relayLook=null;
const neck=new T.Vector3().fromArray(attentionClip.neck),chest=new T.Vector3().fromArray(attentionClip.chest);
const lookTarget=new T.Vector3(),lookPivot=new T.Vector3(),lookForward=new T.Vector3(),lookDirection=new T.Vector3();
const lookRotation=new T.Quaternion(),lookIdentity=new T.Quaternion(),lookEuler=new T.Euler(0,0,0,'YXZ');
const lookMatrix=new T.Matrix4(),lookShift=new T.Matrix4();
const lookSample=[0,0,0,0];
const attentionArms=attentionClip.arms.map((points,side)=>{
  const [shoulder,elbow,wrist]=points.map(p=>new T.Vector3().fromArray(p));
  return {shoulder,elbow,wrist,upper:shoulder.distanceTo(elbow),lower:elbow.distanceTo(wrist),id:side?7:2,cap:28+side,hand:15+side};
});
const turnPrevious=[],mirrorParts=[0,1,7,8,9,10,11,2,3,4,5,6,12,13,14,16,15,22,23,24,25,26,17,18,19,20,21,27,29,28];
const strideParts=[6,11,17,18,19,20,21,22,23,24,25,26,27],lastStride=[],turnStride=[];
for(const id of strideParts){lastStride[id]=new T.Matrix4();turnStride[id]=new T.Matrix4()}
let strideStart=-Infinity;
const shoulder=new T.Vector3().fromArray(pressClip.pivots[0]);
const elbowRest=new T.Vector3().fromArray(pressClip.pivots[1]),wristRest=new T.Vector3().fromArray(pressClip.pivots[2]);
const switchPoint=new T.Vector3().fromArray(pressClip.target),contactWrist=new T.Vector3().fromArray(pressClip.wrist);
const armLength=shoulder.distanceTo(elbowRest),foreLength=elbowRest.distanceTo(wristRest);
const aim={angle:0,shift:new T.Vector3()};
const reachRotation=new T.Matrix4(),reachTurn=new T.Quaternion();
const sourceElbow=new T.Vector3(),sourceWrist=new T.Vector3(),reachElbow=new T.Vector3(),reachWrist=new T.Vector3(),axis=new T.Vector3(),pole=new T.Vector3();
const upperCorrection=new T.Matrix4(),foreCorrection=new T.Matrix4(),handCorrection=new T.Matrix4(),shiftMatrix=new T.Matrix4();
const clipMatrices=pressClip.ids.map(()=>new T.Matrix4());
const bodyShoulder=new T.Vector3();
const soles=actors.map(model=>[6,11].map(id=>{
  const positions=model[id].attributes.position;
  const sole=Array.from({length:positions.count},(_,i)=>new T.Vector3().fromBufferAttribute(positions,i)).sort((a,b)=>a.y-b.y);
  const ball=sole.filter(p=>p.y===0).reduce((a,b)=>a.z>b.z?a:b);
  const base=sole.filter(p=>p.y<.02),heel=base.reduce((a,b)=>a.z<b.z?a:b);
  return {sole:model===kestrel?sole.slice(0,14):base,ball,heel};
}));
const feet=arrivalClip.legs.map((points,side)=>{
  const [hip,knee,ankle]=points.map(p=>new T.Vector3().fromArray(p)),id=side?11:6;
  return {id,hip,knee,ankle,...soles[0][side],airborne:false,height:0,lastContact:-1,upper:hip.distanceTo(knee),lower:knee.distanceTo(ankle)};
});
const contactMatrix=new T.Matrix4(),contactPoint=new T.Vector3(),contactSample=new T.Vector3();
const footMatrix=new T.Matrix4(),rootMatrix=new T.Matrix4(),rootInverse=new T.Matrix4(),legMatrix=new T.Matrix4();
const footPoint=new T.Vector3(),hipPoint=new T.Vector3(),anklePoint=new T.Vector3(),kneePoint=new T.Vector3(),legAxis=new T.Vector3(),legPole=new T.Vector3();
const blendPosition=new T.Vector3(),blendScale=new T.Vector3(),blendRotation=new T.Quaternion(),endPosition=new T.Vector3(),endScale=new T.Vector3(),endRotation=new T.Quaternion();
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const braceMatrices=braceClip.frames[0].map(()=>new T.Matrix4());
const braceMatrix=new T.Matrix4(),braceLocal=new T.Matrix4(),braceShift=new T.Matrix4();
const braceBox=new T.Box3(),braceObstacle=new T.Box3(),braceTriangle=new T.Triangle();
const braceBounds=braceClip.bounds.map(b=>({name:b.name,box:new T.Box3(new T.Vector3().fromArray(b.min),new T.Vector3().fromArray(b.max))}));
for(const model of actors)for(const id of braceClip.ids)model[id].computeBoundingBox();
function sampleBrace(p,time){
  const at=clamp(time*96,0,380),index=Math.min(379,Math.floor(at)),mix=at-index;
  const correction=1-smooth(time/(25/24))+smooth((time-75/24)/(20/24));
  const lift=.18*(sin(PI*smooth(time/(32/24)))**2+sin(PI*smooth((time-69/24)/(26/24)))**2);
  for(let j=0;j<braceMatrices.length;j++){
    const m=braceMatrices[j].elements,a=braceClip.frames[index][j],b=braceClip.frames[index+1][j];
    for(let i=0;i<16;i++)m[i]=a[i]+(b[i]-a[i])*mix;
    if(j<2)continue;
    braceMatrices[j].premultiply(p.map);
    const start=p.start[braceClip.ids[j-2]].elements,first=p.first[j-2].elements;
    for(let i=0;i<16;i++)m[i]+=(start[i]-first[i])*correction;
    m[13]+=lift;
  }
}
function beginBrace(desk){
  pose();
  const angle=atan2(sin(desk.angle+PI-facing),cos(desk.angle+PI-facing));
  if(Math.abs(angle)>.16||!arriving||arriving.exit!==null||arriving.time<.99)return false;
  const world=playerMatrix().clone(),inverse=world.clone().invert();
  const station=new T.Matrix4().makeRotationY(desk.angle).setPosition(desk.origin);
  const local=player.position.clone().applyMatrix4(station.clone().invert());
  // A stick walk to exactly 87 cm can accumulate a few trillionths of a
  // metre of error. Keep the stance bounds inclusive before checking reach.
  const epsilon=1e-9;
  if(local.x<.42-epsilon||local.x>.76+epsilon||local.z<.87-epsilon||local.z>1.06+epsilon)return false;
  // The four fingertips fit between the runner, mug and drawer top. The
  // target stays in the desk's frame, independent of the player's yaw.
  const map=inverse.clone().multiply(station).multiply(new T.Matrix4().makeTranslation(.185+.232,0,-.025+.878)).multiply(new T.Matrix4().makeRotationY(PI));
  const p={desk,time:0,exit:null,start:joints.map(j=>j?.matrix.clone()),map,
    first:braceClip.ids.map((id,j)=>map.clone().multiply(new T.Matrix4().fromArray(braceClip.frames[0][j+2]))),
    retreat:[],body:new T.Matrix4(),pelvis:new T.Matrix4()};
  // A conservative swept-volume check uses the actual exported equipment
  // bounds. A failed fit is final for this wake, never a repeated attempt.
  braceLocal.copy(station).invert().multiply(world);
  for(let frame=0;frame<=380;frame+=4){
    sampleBrace(p,frame/96);
    braceMatrix.copy(p.start[0]).premultiply(braceMatrices[0]);
    for(const side of attentionArms){
      bodyShoulder.copy(side.shoulder).applyMatrix4(braceMatrix);
      sourceWrist.copy(side.wrist).applyMatrix4(side.hand===15?braceMatrices[2]:p.start[16]);
      const distance=bodyShoulder.distanceTo(sourceWrist);
      if(distance>side.upper+side.lower-.008||distance<Math.abs(side.upper-side.lower)+.025)return false;
    }
    for(let j=0;j<braceClip.ids.length;j++){
      const id=braceClip.ids[j];
      braceMatrix.copy(braceLocal).multiply(braceMatrices[j+2]);
      braceBox.copy(geometry[id].boundingBox).applyMatrix4(braceMatrix);
      for(const b of braceBounds){
        if(!braceBox.intersectsBox(b.box))continue;
        if(b.name==='Desktop'&&braceBox.min.y>=b.box.max.y-.0015)continue;
        braceObstacle.copy(b.box);
        if(b.name==='Desktop')braceObstacle.max.y-=.0015;
        const g=geometry[id],vertices=g.attributes.position,indices=g.index;
        for(let k=0;k<indices.count;k+=3){
          braceTriangle.a.fromBufferAttribute(vertices,indices.getX(k)).applyMatrix4(braceMatrix);
          braceTriangle.b.fromBufferAttribute(vertices,indices.getX(k+1)).applyMatrix4(braceMatrix);
          braceTriangle.c.fromBufferAttribute(vertices,indices.getX(k+2)).applyMatrix4(braceMatrix);
          if(braceObstacle.intersectsTriangle(braceTriangle))return false;
        }
      }
    }
  }
  bracing=p;return true;
}
function leaveBrace(){
  if(!bracing||bracing.exit!==null)return;
  pose();
  const p=bracing,world=playerMatrix();p.exit=0;
  p.retreat=braceClip.ids.map(id=>world.clone().multiply(joints[id].matrix));
  p.right=[16,...Array.from({length:15},(_,i)=>30+i)].map(id=>[id,world.clone().multiply(joints[id].matrix)]);
  p.exitRoot=player.position.clone();
  p.body.copy(joints[0].matrix);p.pelvis.copy(joints[27].matrix);
}
function bracePose(){
  const p=bracing,leaving=p.exit!==null;
  if(!leaving){
    sampleBrace(p,p.time);
    for(const id of [0,1,12])joints[id].matrix.copy(p.start[id]).premultiply(braceMatrices[0]);
    joints[27].matrix.copy(p.start[27]).premultiply(braceMatrices[1]);
  }else{
    const t=1-smooth(p.exit/.3);
    for(const [id,from] of [[0,p.body],[27,p.pelvis]]){
      const m=joints[id].matrix.elements;
      for(let i=0;i<16;i++)m[i]+=(from.elements[i]-m[i])*t;
    }
  }
  if(arriving)arrivalPose();
  if(!leaving)for(let j=0;j<braceClip.ids.length;j++)joints[braceClip.ids[j]].matrix.copy(braceMatrices[j+2]);
  else{
    rootInverse.copy(playerMatrix()).invert();
    const lift=smooth(p.exit/.09),out=smooth((p.exit-.045)/.14),release=smooth((p.exit-.19)/.15);
    for(let j=0;j<braceClip.ids.length;j++){
      const id=braceClip.ids[j],m=braceMatrices[j+2];
      m.copy(p.retreat[j]);
      // Lift clear of the top before withdrawing past its near edge.
      m.elements[13]+=.13*lift;
      m.elements[12]+=p.desk.nx*.52*out;m.elements[14]+=p.desk.nz*.52*out;
      m.premultiply(rootInverse);
      const a=m.elements,b=joints[id].matrix.elements;
      for(let i=0;i<16;i++)b[i]=a[i]+(b[i]-a[i])*release;
    }
    // Keep the free hand quiet during the weight transfer too. An early
    // patrol swing can otherwise catch the raised drawer top on a step in.
    const away=Math.max(0,(player.position.x-p.exitRoot.x)*p.desk.nx+(player.position.z-p.exitRoot.z)*p.desk.nz)+.2*out;
    const rightRelease=smooth((p.exit-.26)/.08);
    for(const [id,from] of p.right){
      braceMatrix.copy(from);
      braceMatrix.elements[12]+=p.desk.nx*away;braceMatrix.elements[14]+=p.desk.nz*away;
      braceMatrix.premultiply(rootInverse);
      const a=braceMatrix.elements,b=joints[id].matrix.elements;
      for(let i=0;i<16;i++)b[i]=a[i]+(b[i]-a[i])*rightRelease;
    }
  }
  for(const side of attentionArms){
    sourceWrist.copy(side.wrist).applyMatrix4(joints[side.hand].matrix);
    bodyShoulder.copy(side.shoulder).applyMatrix4(joints[0].matrix);
    axis.copy(sourceWrist).sub(bodyShoulder);const distance=axis.length();axis.normalize();
    pole.copy(side.elbow).sub(side.shoulder);pole.x+=side.hand===15?.12:-.12;pole.z-=.1;
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    const along=(side.upper**2-side.lower**2+distance**2)/(2*distance);
    reachElbow.copy(bodyShoulder).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,side.upper**2-along**2)));
    for(const [id,from,to,start,end] of [[side.id,side.shoulder,side.elbow,bodyShoulder,reachElbow],[side.id+1,side.elbow,side.wrist,reachElbow,sourceWrist]]){
      reachTurn.setFromUnitVectors(legAxis.copy(to).sub(from).normalize(),legPole.copy(end).sub(start).normalize());
      joints[id].matrix.makeTranslation(start.x,start.y,start.z).multiply(braceShift.makeRotationFromQuaternion(reachTurn)).multiply(braceShift.makeTranslation(-from.x,-from.y,-from.z));
    }
    joints[side.cap].matrix.copy(joints[side.id].matrix);
  }
}
function blendMatrix(out,a,b,t){
  a.decompose(blendPosition,blendRotation,blendScale);b.decompose(endPosition,endRotation,endScale);
  out.compose(blendPosition.lerp(endPosition,t),blendRotation.slerp(endRotation,t),blendScale.lerp(endScale,t));
}
function soleHeight(foot,matrix){
  let height=Infinity;
  for(const point of foot.sole)height=Math.min(height,footPoint.copy(point).applyMatrix4(matrix).y);
  return height;
}
// Balance the short attack, not the length of the trailing room sound.
// The wool and desk takes in particular have much denser contacts than marble.
const contactMix={
  'marble/walk':1.38,'marble/run':.78,
  'rug/walk':.29,'rug/run':.31,'rug/land':.42,
  'wood/walk':.56,'wood/run':.61,'wood/land':.76,
  'stairs/walk':.59,'stairs/run':1.14,
  'cabin/walk':.65,'cabin/run':.83,
  boost:.52,takeoff:.82
};
// Field's leather boots have a much sharper walking heel than sprint toe.
// Match the first 150 ms of each set between socks and mechanical feet.
const bootMix={
  'marble/walk':.61,'marble/run':1.2,
  'rug/walk':.47,'rug/run':.43,'rug/land':.41,
  'wood/walk':.68,'wood/run':.61,'wood/land':.58,
  'stairs/walk':1.58,'stairs/run':.81,
  'cabin/walk':.78,'cabin/run':1.2,
  boost:1.15,takeoff:.8,pivot:1.23
};
function movementCue(action,gain){
  const actor=`movement/${geometry===field?'field':isBryce?'bryce':'kestrel'}/`;
  // A landing on the stair or cabin floor uses the same actor's stone strike.
  if(!soundMap[actor+action]){
    if(action.startsWith('rug/'))gain*=.48;
    action=action==='pivot'?'marble/walk':'marble/'+action.split('/').pop();
  }
  const mix=geometry===field?bootMix:contactMix;
  cue(actor+action,gain*(mix[action]??1)*(geometry===bryce?.8:1));
}
function movementSurface({x,z}){
  const y=player.position.y;
  if(y>0){
    // Only the known wooden support tops, not every chair, plant or monitor.
    if(y===.779||y===.879||y===.8145||y===1.025||y===.565||y===.5&&z<0)return 'wood';
    return 'marble';
  }
  if(flight!==null)return 'stairs';
  if(lift.at===level&&Math.abs(x+9)<=1.8&&Math.abs(z-13.64)<=1.3)return 'cabin';
  // The four executive rugs are separate, with a marble gap between each pair.
  const bayOffset=Math.abs(Math.abs(x)-5.58);
  if(level===3&&Math.abs(z-3.43)<=2.2&&Math.abs(bayOffset-1.98)<=1.69)return 'rug';
  for(const desk of desks){
    const dx=x-desk.origin.x,dz=z-desk.origin.z,c=cos(desk.angle),s=sin(desk.angle);
    const u=c*dx-s*dz,v=s*dx+c*dz;
    if(u>=-1.0245&&u<=.0645&&v>=.259&&v<=1.315)return 'rug';
  }
  return 'marble';
}
// A reversal or a restart changes the destination. Keep the last displayed
// stride as the starting pose and let contact trigger sound, not a timer.
function strideFeet(age){
  const mix=smooth(age/.1),release=smooth((age-.1)/.05);
  if(mix<1)for(const id of strideParts){
    const m=joints[id].matrix.elements,old=turnStride[id].elements;
    for(let i=0;i<16;i++){
      // Centre the waist before the hand passes. Keep its height in step
      // with the boots so the legs stay within reach.
      const t=id===27&&i===12?smooth(age/.025):mix;
      m[i]=old[i]+(m[i]-old[i])*t;
    }
  }
  for(const [side,foot] of feet.entries()){
    const boot=joints[foot.id].matrix;
    const lift=Math.max(0,-soleHeight(foot,boot))*(1-release);
    boot.elements[13]+=lift;
    for(let i=0;i<5;i++)joints[17+side*5+i].matrix.elements[13]+=lift;
  }
  return release;
}
function contactHeight(foot,side,striding,from){
  contactMatrix.copy(playerMatrix()).multiply(from?from[foot.id]:joints[foot.id].matrix);
  let height=Infinity;
  for(const point of foot.sole){
    contactSample.copy(point).applyMatrix4(contactMatrix);
    if(contactSample.y<height){height=contactSample.y;contactPoint.copy(contactSample)}
  }
  // Kestrel can still be on its articulated toes when the heel clears
  // the lift threshold. Don't arm another strike on that planted foot.
  if(striding&&geometry===kestrel)for(let id=17+5*side;id<22+5*side;id++){
    const {index,attributes}=geometry[id];
    contactMatrix.copy(playerMatrix()).multiply(from?from[id]:joints[id].matrix);
    for(let i=0;i<index.count;i++){
      contactSample.fromBufferAttribute(attributes.position,index.array[i]).applyMatrix4(contactMatrix);
      if(contactSample.y<height){height=contactSample.y;contactPoint.copy(contactSample)}
    }
  }
  return height-player.position.y;
}
function footfalls(moving,dt){
  // Sample the rendered sole, including planted turns and desk closing steps.
  // A fading patrol pose at rest is not another step.
  const active=!jumps&&!overview&&(moving||turning||arriving&&arriving.exit===null&&arriving.time<arriving.step+.08);
  if(!active){for(const foot of feet)foot.airborne=false;return}
  pose();
  // draw() sees the clock after this tick. Test the very same landing here,
  // even when two or more simulation steps precede the next display.
  const age=elapsed+dt-strideStart;
  if(age<.15)strideFeet(age);
  for(const [side,foot] of feet.entries()){
    // A simulation step or actor switch can separate the previous sample
    // from the displayed foot. A planted start cannot land again.
    if(elapsed===strideStart&&contactHeight(foot,side,true,turnStride)<=.0035)foot.airborne=false;
    let height=contactHeight(foot,side,age<.15);
    // Remove the exact lift applied by stairPose, including Field's toe clearance.
    if(flight!==null)height-=foot.stairLift;
    if(height>.022)foot.airborne=true;
    else if(foot.airborne&&height<=.0035&&height<foot.height&&elapsed-foot.lastContact>.16){
      foot.airborne=false;foot.lastContact=elapsed;
      const material=movementSurface(contactPoint);
      const action=turning?'pivot':`${material}/${runLean>.5&&!arriving?'run':'walk'}`;
      const weight=turning?.7:clamp(vel.length()/limits.walk[0],.55,1.2);
      movementCue(action,weight);
    }else if(age<.15&&height<=.0035)foot.airborne=false;
    foot.height=height;
  }
}
function playerMatrix(){
  return rootMatrix.makeRotationY(facing).setPosition(player.position);
}
function beginArrival(){
  pose(true,false);
  const start=joints.map(j=>j?.matrix.clone()),world=playerMatrix().clone();
  const pins=feet.map(foot=>{
    const from=world.clone().multiply(joints[foot.id].matrix);
    const inverse=joints[foot.id].matrix.clone().invert();
    return {from,to:from.clone(),matrix:from.clone(),local:new T.Matrix4(),released:false,delay:0,duration:0,arc:0,
      toes:Array.from({length:5},(_,i)=>inverse.clone().multiply(joints[17+(foot.id===11?5:0)+i].matrix))};
  });
  const inverse=world.clone().invert(),ankles=feet.map((foot,i)=>foot.ankle.clone().applyMatrix4(pins[i].from).applyMatrix4(inverse));
  const grounded=soleHeight(feet[0],pins[0].from)<=soleHeight(feet[1],pins[1].from)?0:1;
  const support=Math.abs(ankles[0].z-ankles[1].z)>.08?(ankles[0].z>ankles[1].z?0:1):grounded,swing=1-support;
  const ankle=ankles[support],landing=pins[support];
  if(support!==grounded||soleHeight(feet[support],landing.from)>.0035){
    ankle.z=Math.min(ankle.z,.3);
    landing.to.copy(world).multiply(footMatrix.makeTranslation(ankle.x-feet[support].ankle.x,0,ankle.z-feet[support].ankle.z));
    landing.to.elements[13]-=soleHeight(feet[support],landing.to);
    landing.duration=.16;landing.arc=.018;
  }
  const close=pins[swing];
  close.to.copy(world).multiply(footMatrix.makeTranslation(0,0,ankle.z-feet[swing].ankle.z));
  close.to.elements[13]-=soleHeight(feet[swing],close.to);
  const distance=footPoint.copy(feet[swing].ankle).applyMatrix4(close.from).distanceTo(anklePoint.copy(feet[swing].ankle).applyMatrix4(close.to));
  close.delay=landing.duration;close.duration=clamp(distance/1.1,.38,.72);close.arc=.075;
  arriving={time:0,start,pins,support,swing,step:close.delay+close.duration,exit:null,shift:clamp(ankle.z,-.08,.08)};
}
function leaveArrival(){
  if(!arriving||arriving.exit!==null)return;
  pose(false,false);
  for(let id=0;id<joints.length;id++)if(joints[id])turnPrevious[id].copy(joints[id].matrix);
  turnBlend=1;
  headingRecovery=1.35;
  arriving.exit=0;
  for(let side=0;side<2;side++){
    const pin=arriving.pins[side];pin.from.copy(pin.matrix);
    pin.airborne=soleHeight(feet[side],pin.from)>.012;
    const inverse=joints[feet[side].id].matrix.clone().invert();
    pin.toes.forEach((m,i)=>m.copy(inverse).multiply(joints[17+5*side+i].matrix));
  }
  const first=arriving.pins.findIndex(pin=>pin.airborne),step=first<0?arriving.swing:first;
  arriving.pins.forEach((pin,side)=>{pin.delay=side===step?0:.24;pin.duration=.24});
}
function baseJoint(id,matrix){
  const part=id>=45?15:id>=30?16:id,m=matrix.elements;
  if(turning){
    const p=turning,at=p.time*236,index=Math.min(235,Math.floor(at)),mix=at-index,source=p.dir===1?mirrorParts[part]:part;
    const a=turnClip.frames[index][source],b=turnClip.frames[index+1][source];
    for(let i=0;i<16;i++)m[i]=(a[i]+(b[i]-a[i])*mix)*(p.dir===1&&((i%4===0)!==(Math.floor(i/4)===0))?-1:1);
  }else{
    const sample=(travel%1)*(patrol.length-1),frame=Math.floor(sample),mix=sample-frame,a=patrol[frame][part],b=patrol[frame+1][part];
    for(let i=0;i<16;i++)m[i]=(i%5===0?1:0)*(1-gait)+gait*(a[i]+(b[i]-a[i])*mix);
    // Field's rigid tread extends past the patrol's articulated forefoot.
    // Restore the swing at toe-off and the original stride on raised supports.
    if(geometry===field&&(id===6||id===11)&&m[9]<0){
      const side=id===6?0:1,ankle=feet[side].ankle,roll=Math.asin(-m[9]);
      const {x,y,z}=player.position;
      const levelWeight=smooth(Math.max(7.55-x,z-stairStart-.7)/.5)*(1-smooth(y/.35));
      const push=1-clamp(((travel+.5*side)%1-.62)/.08,0,1)**1.75;
      runPivot.makeRotationX(-roll*(.31+.13*roll)*levelWeight*push);
      runPivot.setPosition(anklePoint.copy(ankle).applyMatrix4(runPivot).negate().add(ankle));
      matrix.multiply(runPivot);
    }
  }
}
function solveLeg(foot,local,running){
  const thigh=foot.id-2,shin=thigh+1;
  hipPoint.copy(foot.hip).applyMatrix4(joints[27].matrix);
  anklePoint.copy(foot.ankle).applyMatrix4(local);
  legAxis.copy(anklePoint).sub(hipPoint);const length=legAxis.length();legAxis.normalize();
  if(running)legPole.set(foot.hip.x*.48,0,1);
  else legPole.copy(foot.knee).applyMatrix4(joints[thigh].matrix).sub(hipPoint);
  legPole.addScaledVector(legAxis,-legPole.dot(legAxis)).normalize();
  const along=(foot.upper**2-foot.lower**2+length**2)/(2*length);
  kneePoint.copy(hipPoint).addScaledVector(legAxis,along).addScaledVector(legPole,Math.sqrt(Math.max(0,foot.upper**2-along**2)));
  for(const [id,from,to,target,end] of [[thigh,foot.hip,foot.knee,hipPoint,kneePoint],[shin,foot.knee,foot.ankle,kneePoint,anklePoint]]){
    reachTurn.setFromUnitVectors(axis.copy(to).sub(from).normalize(),pole.copy(end).sub(target).normalize());
    joints[id].matrix.makeTranslation(target.x,target.y,target.z).multiply(legMatrix.makeRotationFromQuaternion(reachTurn)).multiply(legMatrix.makeTranslation(-from.x,-from.y,-from.z));
  }
}

// Phase, forefoot travel relative to the ankle at rest, lift, pitch and
// their phase derivatives. Match the ground velocity on both ends of swing.
const recovery=[
  [.35,.31-.35*stride,0,.48,-stride,0,3.3],
  [.49,-.655,.225,1.13,0,2.1,1.7],
  [.60,-.49,.375,1.15,1.85,0,-1.6],
  [.75,-.025,.29,.64,4,-1.4,-5.3],
  [.89,.375,.105,.045,1.15,-1.42,-1.7],
  [1,.31,0,0,-stride,-.48,0]
];
// Interpolating whole transforms rotates about the model origin. Anchor each
// blended segment back to its parent so the arm still hinges at the joint.
function anchorJoint(id,parent,pivot){
  const matrix=joints[id].matrix;
  const delta=axis.copy(pivot).applyMatrix4(joints[parent].matrix).sub(pole.copy(pivot).applyMatrix4(matrix));
  matrix.elements[12]+=delta.x;matrix.elements[13]+=delta.y;matrix.elements[14]+=delta.z;
}
function armDrive(side,back,bend,spread,weight){
  const arm=attentionArms[side],a=arm.shoulder,e=arm.elbow;
  for(const id of [arm.cap,arm.id]){
    const follow=id===arm.cap?.32:1;
    runLimb.copy(runBody).multiply(runPivot.makeTranslation(a.x,a.y,a.z)).multiply(runPivot.makeRotationX(back*follow)).multiply(runPivot.makeRotationZ((side?-1:1)*spread*follow)).multiply(runPivot.makeTranslation(-a.x,-a.y,-a.z));
    blendMatrix(joints[id].matrix,joints[id].matrix,runLimb,weight);
    anchorJoint(id,0,a);
  }
  runLimb.multiply(runPivot.makeTranslation(e.x,e.y,e.z)).multiply(runPivot.makeRotationX(-bend)).multiply(runPivot.makeTranslation(-e.x,-e.y,-e.z));
  for(const id of [arm.id+1,arm.hand])blendMatrix(joints[id].matrix,joints[id].matrix,runLimb,weight);
  anchorJoint(arm.id+1,arm.id,e);
  anchorJoint(arm.hand,arm.id+1,arm.wrist);
  for(let i=0;i<15;i++)joints[(side?30:45)+i].matrix.copy(joints[arm.hand].matrix);
}
function runPose(weight){
  const t=travel%1,drive=cos(2*PI*(t+.058)),hip=feet[0].hip.y;
  // Compress under load and rise into flight. The ribs counter the hips;
  // the helmet keeps a quieter line than the shoulders.
  const y=.973-.043*cos(4*PI*(t-.14)),x=.018*sin(2*PI*(t+.08));
  runBody.makeRotationY(-.095*drive).setPosition(x,y-hip,0);
  blendMatrix(joints[27].matrix,joints[27].matrix,runBody,weight);
  runBody.makeRotationY(.115*drive).multiply(runPivot.makeRotationX(config.lean)).setPosition(x,y,0).multiply(runPivot.makeTranslation(0,-hip,0));
  blendMatrix(joints[0].matrix,joints[0].matrix,runBody,weight);
  runLimb.copy(runBody).multiply(runPivot.makeTranslation(neck.x,neck.y,neck.z)).multiply(runPivot.makeRotationY(-.09*drive)).multiply(runPivot.makeRotationX(-config.lean*.55)).multiply(runPivot.makeTranslation(-neck.x,-neck.y,-neck.z));
  for(const id of [1,12])blendMatrix(joints[id].matrix,joints[id].matrix,runLimb,weight);
  for(let side=0;side<2;side++){
    const swing=side?-drive:drive;
    // Sweep the elbow out past the kit, then let it return on the forward drive.
    const room=geometry===kestrel ? .15 : geometry===field ? .1 : 0;
    armDrive(side,.20+.625*swing,.94-.19*swing,.065+room*smooth((swing+.64)/1.04),weight);

    const foot=feet[side],phase=(t+.5*side)%1;
    const push=clamp((phase-.16)/.19,0,1);
    let z=.31-stride*phase,h=0,roll=.48*smooth(push)+3.3*.19*push*push*(push-1);
    if(phase>.35){
      let i=1;while(phase>recovery[i][0])i++;
      const a=recovery[i-1],b=recovery[i],dt=b[0]-a[0],u=(phase-a[0])/dt;
      const sample=k=>a[k]+(b[k]-a[k])*smooth(u)+dt*u*(1-u)*((1-u)*a[k+3]-u*b[k+3]);
      z=sample(1);h=sample(2);roll=sample(3);
    }
    // The ball of the boot stays fixed in world space through toe-off.
    // Keep the articulated tips down as the heel rises, then tuck them.
    const pivot=foot.ball.z;
    for(const id of [foot.id,17+5*side]){
      const angle=id===foot.id?roll:roll*smooth((phase-.35)/.115);
      runLimb.makeRotationX(angle).setPosition(side?.035:-.035,h,z+pivot-foot.ankle.z).multiply(runPivot.makeTranslation(0,0,-pivot));
      if(isBryce&&id===foot.id)runLimb.elements[13]+=Math.max(0,-soleHeight(foot,runLimb));
      blendMatrix(joints[id].matrix,joints[id].matrix,runLimb,weight);
    }
    // Keep the loaded forefoot still while the stride lengthens. Ease in
    // after heel strike and return to the normal track during recovery.
    if(foot.plant){
      const pin=foot.plant,ball=footPoint.copy(foot.ball).applyMatrix4(joints[foot.id].matrix);
      const at=travel-pin.start;
      const hold=gait*smooth(at/.05)*(1-smooth((at-.35)/.18))*(1-smooth(pin.release/.13));
      for(const id of [foot.id,17+5*side]){
        const m=joints[id].matrix.elements;
        m[12]+=hold*(pin.x-ball.x);m[14]+=hold*(pin.z-ball.z);
      }
    }
    for(let i=1;i<5;i++)joints[17+5*side+i].matrix.copy(joints[17+5*side].matrix);
    solveLeg(foot,joints[foot.id].matrix,true);
  }
}
function jumpPose(){
  // Compress before launch, drive the arms after the legs, then open them
  // for balance. Extend for the surface actually beneath the falling feet.
  const hip=feet[0].hip.y;
  // A moving launch finishes its supporting stride. Return to the lead
  // foot's downstroke before touchdown rather than sliding a two-foot squat.
  const moving=smooth(gait),flight=jumps?smooth(airTime/.13)*smooth(landingIn/.19):0;
  const weight=moving*flight+(1-moving)*(jumps?smooth((airTime+.125)/.072):smooth(impact/.18));
  if(weight<.001)return;
  const load=jumps?1-smooth((airTime+.055)/.065):sin(PI*impact/.31);
  const tuck=jumps?smooth(airTime/.24)*(verticalSpeed<0?smooth(landingIn/.18):1):0;
  const thrust=jumps?smooth((airTime+.05)/.145)*(1-smooth((airTime-.105)/.35)):0;
  const kick=sin(PI*boost/.26),lean=.26*load+.13*tuck;
  const drop=.16*load+.043*tuck,back=-.11*load;
  runBody.makeTranslation(0,-drop,back);
  blendMatrix(joints[27].matrix,joints[27].matrix,runBody,weight);
  runBody.makeRotationX(lean).setPosition(0,hip-drop,back).multiply(runPivot.makeTranslation(0,-hip,0));
  blendMatrix(joints[0].matrix,joints[0].matrix,runBody,weight);
  runLimb.copy(runBody).multiply(runPivot.makeTranslation(0,neck.y,neck.z)).multiply(runPivot.makeRotationX(-.65*lean)).multiply(runPivot.makeTranslation(0,-neck.y,-neck.z));
  for(const id of [1,12])blendMatrix(joints[id].matrix,joints[id].matrix,runLimb,weight);
  for(let side=0;side<2;side++){
    const foot=feet[side],lead=side===leadSide?1:-1;
    armDrive(side,(jumps?.54:-.38)*load-1.24*thrust+(.36*tuck+.57*moving*thrust)*lead-.61*kick,.42*tuck+.32*thrust+.23*moving,.16*load+.63*tuck+.15*thrust,weight);
    const angle=(.29-.17*lead)*tuck;
    runLimb.makeRotationX(angle).setPosition(0,(.27+.054*lead+.065*kick)*tuck,foot.ankle.z+((.2+.1*moving)*lead-.06)*tuck).multiply(runPivot.makeTranslation(0,0,-foot.ankle.z));
    blendMatrix(joints[foot.id].matrix,joints[foot.id].matrix,runLimb,weight);
    for(let i=0;i<5;i++)blendMatrix(joints[17+5*side+i].matrix,joints[17+5*side+i].matrix,runLimb,weight);
    solveLeg(foot,joints[foot.id].matrix,true);
  }
}
function arrivalPose(){
  const p=arriving,world=playerMatrix();rootInverse.copy(world).invert();
  for(let side=0;side<2;side++){
    const foot=feet[side],pin=p.pins[side];
    if(p.exit===null){
      const phase=pin.duration?clamp((p.time-pin.delay)/pin.duration,0,1):0,t=smooth(phase);
      blendMatrix(pin.matrix,pin.from,pin.to,t);
      pin.matrix.elements[13]+=pin.arc*sin(PI*phase)**2;
      pin.mix=t;
    }else{
      // Step out in contact order. Waiting for a distant patrol phase can
      // overextend a planted leg when the player immediately walks back.
      const phase=clamp((p.exit-pin.delay)/pin.duration,0,1);
      pin.mix=smooth(phase);
      baseJoint(foot.id,footMatrix);
      legMatrix.copy(world).multiply(footMatrix);
      blendMatrix(pin.matrix,pin.from,legMatrix,pin.mix);
      pin.matrix.elements[13]+=.07*sin(PI*phase);
      // Hand toe clearance back to Home's ankle roll over the last step.
      // Otherwise releasing the desk pins drops the ankle by up to 4 cm.
      const unroll=geometry===bryce&&!turning&&flight===null&&pin.matrix.elements[9]<0;
      const lift=unroll ? 1-smooth((p.exit-pin.duration)/pin.duration) : 1;
      pin.matrix.elements[13]+=lift*Math.max(0,-soleHeight(foot,pin.matrix));
    }
    pin.local.copy(rootInverse).multiply(pin.matrix);
  }
  // Keep both legs within their actual reach, rather than stretching meshes
  // or moving the feet to make a straight-legged rest pose fit.
  let lower=0;
  for(let side=0;side<2;side++){
    const foot=feet[side],pin=p.pins[side];
    hipPoint.copy(foot.hip).applyMatrix4(joints[27].matrix);
    anklePoint.copy(foot.ankle).applyMatrix4(pin.local);
    const horizontal=(hipPoint.x-anklePoint.x)**2+(hipPoint.z-anklePoint.z)**2;
    lower=Math.max(lower,hipPoint.y-anklePoint.y-Math.sqrt(Math.max(.01,(foot.upper+foot.lower-.004)**2-horizontal)));
  }
  if(lower>0)for(const mesh of joints)if(mesh)mesh.matrix.elements[13]-=lower;
  for(let side=0;side<2;side++){
    const foot=feet[side],pin=p.pins[side];
    solveLeg(foot,pin.local,false);
    footMatrix.copy(joints[foot.id].matrix).invert();
    for(let i=0;i<5;i++){
      const toe=joints[17+side*5+i];
      legMatrix.copy(footMatrix).multiply(toe.matrix);
      if(p.exit===null)legMatrix.identity();
      blendMatrix(toe.matrix,pin.toes[i],legMatrix,pin.mix);
      toe.matrix.premultiply(pin.local);
    }
    joints[foot.id].matrix.copy(pin.local);
  }
}

function aimDesk(desk){
  const dx=desk.x-player.position.x,dz=desk.z-player.position.z;
  aim.angle=atan2(-desk.nx,-desk.nz)-facing;
  reachRotation.makeRotationY(aim.angle);
  aim.shift.set(dx*cos(facing)-dz*sin(facing),switchPoint.y,dx*sin(facing)+dz*cos(facing));
  reachWrist.copy(switchPoint).sub(contactWrist).applyMatrix4(reachRotation).negate().add(aim.shift);
  const length=reachWrist.distanceTo(bodyShoulder.copy(shoulder).applyMatrix4(joints[0].matrix));
  // Keep the existing reach gate. Turn the clip towards the switch from
  // the shoulder, limiting yaw so the index pad still lands face-on.
  axis.copy(aim.shift).sub(shoulder).applyMatrix4(reachRotation.transpose());
  aim.angle+=clamp(atan2(axis.x,axis.z)-atan2(switchPoint.x-shoulder.x,switchPoint.z-shoulder.z),-.32,.32);
  reachRotation.makeRotationY(aim.angle);
  reachElbow.copy(switchPoint).sub(shoulder).applyMatrix4(reachRotation).add(shoulder);
  aim.shift.sub(reachElbow);
  return length<armLength+foreLength-.025&&length>Math.abs(armLength-foreLength)+.05;
}

function nearbyDesk(forArrival=false){
  if(state!=='playing'||overview||jumps||player.position.y>0)return null;
  let nearest=null,reach=1.15;
  for(const desk of desks){
    const dx=desk.x-player.position.x,dz=desk.z-player.position.z,d=hypot(dx,dz);
    if(d<.01||d>reach)continue;
    // Reach the front power switch, never through the desk or divider.
    if(-(dx*desk.nx+dz*desk.nz)<d*.45)continue;
    if((sin(facing)*dx+cos(facing)*dz)<d*.75)continue;
    // A walking shoulder can briefly lie outside arm reach. Feet can still
    // settle here; the power-button prompt retains the strict reach test.
    if(!forArrival&&!aimDesk(desk))continue;
    nearest=desk;reach=d;
  }
  return nearest;
}
function useDesk(){
  if(pressing||turning)return;
  const desk=nearbyDesk();if(!desk)return;
  leaveBrace();
  if(attention)attention.cancelled=true;
  if(relayLook)relayLook.cancelled=true;
  aimDesk(desk);
  pressing={desk,time:0,weight:0,aborted:false,contact:false,angle:aim.angle,shift:aim.shift.clone()};
  _unlockSound();
}
function relayClick(desk){
  const dx=desk.screen.position.x-player.position.x,dz=desk.screen.position.z-player.position.z,d=hypot(dx,dz);
  cue('desk/relay',.65/(1+d*.09),d?(cos(yaw)*dx-sin(yaw)*dz)/d:0);
}
function queueEncounter(source){
  if(!relayEnabled||encounter)return;
  let target=null,best=Infinity;
  for(const desk of desks){
    if(desk===source||desk.awake)continue;
    const dx=desk.screen.position.x-player.position.x,dz=desk.screen.position.z-player.position.z,d=hypot(dx,dz);
    // Choose a front-facing display across a real aisle, not the linked
    // neighbour behind the same divider. All stations share walkable aisles.
    if(d<4.5||d>13||-(dx*desk.nx+dz*desk.nz)<d*.28)continue;
    const angle=Math.abs(atan2(sin(atan2(dx,dz)-facing),cos(atan2(dx,dz)-facing)));
    const score=d+angle*2;
    if(score<best){best=score;target=desk}
  }
  if(target)encounter={desk:target,time:0,stage:'waiting'};
}
function toggleRelay(enabled){
  relayEnabled=enabled;
  if(!enabled){encounter=null;if(relayLook)relayLook.cancelled=true}
}
function releaseTurn(){
  if(!turning)return;
  pose(false,false);
  for(let id=0;id<joints.length;id++)if(joints[id])turnPrevious[id].copy(joints[id].matrix);
  turning=null;turnBlend=1;
}
const terminal=$('terminal'),command=$('command'),log=$('terminal-log');
function debugCommand(line){
  const [verb,name,value,extra]=line.trim().toLowerCase().split(/\s+/);
  const describe=k=>`${k} = ${config[k]} ${limits[k][3]}  [${limits[k][1]} … ${limits[k][2]}]`;
  if(verb==='help')return 'Simulation paused · session settings only\nlist · get NAME · set NAME VALUE · reset [NAME]\nTry: set run 4.5   |   Esc or ` to close';
  if(verb==='list'&&!name)return Object.keys(config).map(describe).join('\n');
  if(verb==='reset'&&!name){for(const k of Object.keys(config))config[k]=limits[k][0];return 'Defaults restored.'}
  if(!Object.hasOwn(limits,name))return 'Unknown command or setting. Type help or list.';
  const [initial,min,max]=limits[name];
  if(verb==='set'&&!extra){
    if(!/^(?:\d+\.?\d*|\.\d+)$/.test(value)||Number(value)<min||Number(value)>max)return `Enter a number from ${min} to ${max}.`;
    config[name]=Number(value);
  }else if(verb==='reset'&&!value)config[name]=initial;
  else if(verb!=='get'||value)return 'Invalid command. Type help.';
  return describe(name);
}
function openTerminal(){
  _held.clear();_pressed.clear();_stepPressed.clear();
  drag=null;turnTouch=turnQueued=0;stick.set(0,0);pad.firstElementChild.style.transform='';
  const previous=state;
  show('terminal');
  terminal.onclose=()=>{show(previous);command.value=''};
  log.textContent=debugCommand('help')+'\n\n'+debugCommand('list');
  terminal.showModal();command.focus();
}
const steel=new T.MeshStandardMaterial({vertexColors:true,metalness:.42,roughness:.38,envMapIntensity:1.1});
const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.8});
const glass=new T.MeshPhysicalMaterial({color:dark('blue',.065).lerp(ink,.6),transparent:true,opacity:.78,depthWrite:false,roughness:.36,metalness:.06,clearcoat:.12,envMapIntensity:.22});
fitFinishes(actors,steel,fabric);
function characterMaterial(model,id){
  return id===12?glass:model!==kestrel&&id!==15&&id!==16&&id<30?fabric:steel;
}
function switchCharacter(){
  const index=(actors.indexOf(geometry)+1)%actors.length;
  geometry=actors[index];isBryce=geometry!==kestrel;
  for(const [id,mesh] of joints.entries())if(mesh){
    mesh.geometry=geometry[id];mesh.visible=mesh.geometry.index.count>0;
    mesh.material=characterMaterial(geometry,id);
  }
  feet.forEach((foot,i)=>Object.assign(foot,soles[index][i],{plant:null,height:Infinity}));
  floorMirror.still=false;
  $('zone').firstElementChild.textContent=['KESTREL  /  06','BRYCE  /  HOME','BRYCE  /  FIELD'][index];
  $('switch-character').textContent='Switch to '+['Bryce Home','Bryce Field','Kestrel'][index];
}
function build(){
  furnish();
  carrier.add(player);
  for(let id=0;id<geometry.length;id++){
    if(id===13||id===14)continue;
    const mesh=new T.Mesh(geometry[id],characterMaterial(geometry,id));
    mesh.matrixAutoUpdate=false;mesh.castShadow=id!==12;mesh.receiveShadow=id!==12;
    player.add(mesh);joints[id]=mesh;turnPrevious[id]=new T.Matrix4();
  }
  // The cabin passes through the local floor on descent. During travel the
  // cutaway shows just its interior, the passenger and their lighting.
  for(const obj of [car,carrier])obj.traverse(part=>part.layers.enable(3));
  for(const obj of scene.children)if(obj.isLight)obj.layers.enable(3);
  $('enter').onclick=()=>{_unlockSound();toggleRelay(false);startRound();surface.focus()};
  $('relay-enter').onclick=()=>{_unlockSound();toggleRelay(true);startRound();surface.focus()};
  $('relay-toggle').onclick=()=>toggleRelay(!relayEnabled);
  $('switch-character').onclick=()=>{switchCharacter();show('playing')};
  $('resume').onclick=()=>show('playing');$('restart').onclick=startRound;
  $('pause').onclick=()=>show('paused');
  $('plan').onclick=()=>{mode(!overview,false);show('playing')};
  $('view').onclick=()=>{mode(false,!closeUp);show('playing')};
  $('debug').onclick=openTerminal;
  $('terminal-close').onclick=()=>terminal.close();
  // Enter activates Run too, before a sandbox can block form submission.
  $('console-form').querySelector('button').onclick=e=>{
    e.preventDefault();const line=command.value.trim();if(!line)return;
    log.textContent=(log.textContent+'\n› '+line+'\n'+debugCommand(line)).slice(-4000);
    log.scrollTop=log.scrollHeight;command.value='';command.focus();
  };
  // A second finger on Jump while holding the stick gets no native click.
  const jump=()=>{if(state==='playing')_stepPressed.add('Space')};
  $('jump').onpointerdown=e=>{e.preventDefault();jump()};
  $('jump').onclick=e=>{if(e.detail===0)jump()};
  $('use-desk').onpointerdown=e=>{e.preventDefault();useControl()};
  $('use-desk').onclick=e=>{if(e.detail===0)useControl()};
  for(const [id,dir] of [['turn-left',1],['turn-right',-1]]){
    const button=$(id);
    button.onpointerdown=e=>{e.preventDefault();if(state!=='playing'||overview)return;turnTouch=turnQueued=dir;button.setPointerCapture(e.pointerId)};
    button.onlostpointercapture=()=>{if(turnTouch===dir)turnTouch=0};
  }
  $('audio').onclick=toggleSound;
  $('controls').onclick=()=>{_helpFrom='paused';show('help')};
  $('help-close').onclick=()=>show(_helpFrom);
  document.addEventListener('visibilitychange',()=>{if(document.hidden && state==='playing')show('paused')});
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);pad.onpointermove(e)};
  pad.onpointermove=e=>{if(state!=='playing'||!pad.hasPointerCapture(e.pointerId))return;
    const r=pad.getBoundingClientRect();stick.set((e.clientX-r.x-r.width/2)/36,(e.clientY-r.y-r.height/2)/36).clampLength(0,1);
    pad.firstElementChild.style.transform=`translate(${stick.x*32}px,${stick.y*32}px)`};
  pad.onlostpointercapture=()=>{stick.set(0,0);pad.firstElementChild.style.transform=''};
  let tap,pinch;
  const mid=(a,b=a)=>new T.Vector2((a.clientX+b.clientX)/innerWidth-1,1-(a.clientY+b.clientY)/innerHeight);
  const gap=(a,b)=>Math.max(1,hypot(a.clientX-b.clientX,a.clientY-b.clientY));
  function zoomDetail(from,to,scale){
    const d=inspection.detail??inspection,previous=d.zoom??1;
    const z=clamp(previous*scale,inspection.detail ? .35 : 1,6);
    d.pan??=new T.Vector2();
    d.pan.sub(from).multiplyScalar(z/previous).add(to);d.zoom=z;
    // Always leave the original fitted view reachable by zooming back out.
    if(!inspection.detail){
      d.pan.x=clamp(d.pan.x,1-z,z-1);
      d.pan.y=clamp(d.pan.y,1-z,z-1);
    }
  }
  surface.onpointerdown=e=>{if(state==='playing'&&!overview&&!insideLift()){
    if(inspection&&drag&&e.pointerType==='touch'){
      if(!pinch){tap=null;pinch=e;surface.setPointerCapture(e.pointerId)}
      return;
    }
    tap=e.isPrimary?e:null;drag=e;surface.setPointerCapture(e.pointerId);
  }};
  surface.onpointermove=e=>{
    if(pinch&&drag&&inspection){
      if(pinch.pointerId===e.pointerId)[drag,pinch]=[pinch,drag];
      if(drag.pointerId!==e.pointerId)return;
      zoomDetail(mid(drag,pinch),mid(e,pinch),gap(e,pinch)/gap(drag,pinch));drag=e;return;
    }
    if(drag?.pointerId!==e.pointerId)return;
    if(tap&&hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)>6)tap=null;
    if(inspection){
      inspection.angle=clamp(inspection.angle-(e.clientX-drag.clientX)*.006,-.55,.55);
      inspection.tilt=clamp(inspection.tilt+(e.clientY-drag.clientY)*.004,-.23,.28);
      drag=e;return;
    }
    yaw-=(e.clientX-drag.clientX)*.007;pitch=clamp(pitch+.004*(e.clientY-drag.clientY),.035,.9);drag=e};
  surface.onpointerup=e=>{
    if(tap&&e.button===0&&drag?.pointerId===e.pointerId&&state==='playing'&&hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)<=6)inspectCase(e);
  };
  surface.onlostpointercapture=e=>{
    if(!pinch||drag?.pointerId===e.pointerId)drag=pinch;
    else if(pinch.pointerId!==e.pointerId)return;
    pinch=null;
  };
  surface.onwheel=e=>{
    if(state!=='playing')return;
    if(!inspection)return mode(false,e.deltaY<0);
    e.preventDefault();
    const p=mid(e),delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
    zoomDetail(p,p,Math.exp(-clamp(delta,-250,250)*(e.ctrlKey?.009:.002)));
  };
  window.addEventListener('blur',()=>{stick.set(0,0);drag=pinch=null;turnTouch=turnQueued=0});
}
function mode(plan,near){
  leaveInspection();
  if(plan){leaveBrace();releaseTurn();arriving=null}
  overview=plan;closeUp=near;$('plan').textContent=plan?'Walk view':'Floor plan';$('view').textContent=near?'Full body':'Close up';
  $('plan').setAttribute('aria-pressed',plan);$('view').setAttribute('aria-pressed',near);
  ceiling.visible=!plan;sky.visible=!plan;marker.visible=plan;scene.fog=plan?null:haze;
}
function reset(){
  yaw=0;pitch=.325;facing=state==='title'?-.2:PI;travel=gait=elapsed=runLean=0;vel.set(0,0);
  jumps=verticalSpeed=airTime=impact=boost=0;
  jumpCue=null;
  pressing=turning=null;turnTouch=turnQueued=turnBlend=0;
  strideStart=-Infinity;
  for(const id of strideParts)lastStride[id].identity();
  sprintExit=false;
  attention=bracing=encounter=relayLook=null;
  arriving=null;wasMoving=false;headingRecovery=0;
  for(const foot of feet){foot.plant=null;foot.airborne=false;foot.height=0;foot.lastContact=-1}
  stick.set(0,0);pad.firstElementChild.style.transform='';
  player.position.set(0,0,21);mode(false,false);resetBuilding();
}
function update(dt){
  if(wasPressed('character'))switchCharacter();
  if(insideLift()){
    for(let n=0;n<4;n++)if(_stepPressed.has('Digit'+n)||_stepPressed.has('Numpad'+n)||n===0&&_stepPressed.has('KeyG'))chooseFloor(n);
  }
  updateDoors(dt);
  if(lift.riding){gait=damp(gait,0,15,dt);runLean=damp(runLean,0,10,dt);return}
  if(wasPressed('plan'))mode(!overview,false);
  if(wasPressed('zoom'))mode(false,!closeUp);
  const a=overview||insideLift()?0:yaw;
  const x=isHeld('right')-isHeld('left')+stick.x,z=isHeld('down')-isHeld('up')+stick.y;
  const moving=hypot(x,z)>.08;
  const sprint=moving&&(isHeld('fast')||stick.lengthSq()>.81);
  const p=player.position,bx=p.x,bz=p.z;
  if(wasPressed('jump')&&!overview&&jumps<2&&flight===null&&Math.abs(p.z-12)>.5&&!(Math.abs(p.x+9)<2.52&&p.z>12&&p.z<15.5)){
    releaseTurn();arriving=bracing=attention=relayLook=null;
    if(pressing)pressing.aborted=true;
    if(!jumps){
      leadSide=travel%1<.5?1:0;
      airTime=runLean>.75?-clamp((.35-travel%.5)*stride/vel.length(),0,.19):-.125;
    }
    else boost=.26;
    jumpCue=jumps?'boost':'takeoff';
    impact=0;jumps++;
    // A long jump can cross several lights. Aim below the lowest housing
    // from takeoff, rather than stopping sideways at its edge.
    const room=jumps===2&&sprint?Math.max(0,ledClearance-p.y):clearance(p.x,p.z)-p.y;
    verticalSpeed=Math.min(config.jump*(jumps===2?1.26:1),Math.sqrt(2*config.gravity*room));
  }
  const turn=turnQueued||turnTouch||(wasPressed('turnL')?1:wasPressed('turnR')?-1:isHeld('turnL')-isHeld('turnR'));
  turnQueued=0;
  if(inspection&&(moving||turn||jumps||wasPressed('character')))leaveInspection();
  if(moving||turn||overview)leaveBrace();
  turnBlend=Math.max(0,turnBlend-dt*10);
  headingRecovery=Math.max(0,headingRecovery-dt);
  if(!moving&&wasMoving&&!turning&&!pressing&&!overview&&gait>.12&&nearbyDesk(true))beginArrival();
  sprintExit=sprint&&!jumps&&!overview&&(!!turning||sprintExit&&turnBlend>0);
  if(moving){releaseTurn();leaveArrival()}
  if(turn&&!moving&&!overview&&!jumps){
    if(pressing)pressing.aborted=true;
    leaveArrival();
    if(!turning){
      const easeArms=runLean>.1&&!turnBlend&&!arriving&&!pressing&&!bracing;
      if(easeArms){
        strideStart=elapsed;
        for(const id of strideParts)turnStride[id].copy(lastStride[id]);
        pose(false,false);
        for(const arm of attentionArms)for(const id of [arm.id,arm.id+1,arm.hand])turnPrevious[id].copy(joints[id].matrix);
      }
      turning={base:facing,dir:turn,time:0,reverse:0,armStart:easeArms?elapsed:null};
    }else turning.reverse=turn===turning.dir?0:turn;
    vel.set(0,0);
  }
  // The second push carries a sprint through a shallow arc. Release the
  // direction or Shift to drop onto the furniture instead. Every step still
  // goes through the same solid walls, pillars and support surfaces.
  const longJump=jumps===2&&sprint;
  const carry=longJump?smooth((p.y-1.4)/.13):0;
  const speed=isHeld('fast')||longJump?config.run*(1+.8*carry):config.walk;
  const pace=speed/Math.max(1,hypot(x,z));
  vel.x=damp(vel.x,(cos(a)*x+sin(a)*z)*pace,15,dt);
  vel.y=damp(vel.y,(cos(a)*z-sin(a)*x)*pace,15,dt);
  if(!blocked(p.x+vel.x*dt,p.z))p.x+=vel.x*dt;
  if(!blocked(p.x,p.z+vel.y*dt))p.z+=vel.y*dt;
  traverseStairs();
  impact=Math.max(0,impact-dt);
  if(jumps||p.y>0){
    const below=supportHeight(p.x,p.y,p.z);
    if(!jumps&&below<p.y){jumps=1;airTime=0;impact=0;leadSide=travel%1<.5?1:0}
    if(jumps){
      airTime+=dt;
      if(airTime>=0){
        // A second push during compression replaces the first; a drop has neither.
        if(jumpCue){
          if(verticalSpeed>0)movementCue(jumpCue,.8);
          jumpCue=null;
        }
        boost=Math.max(0,boost-dt);
        const verticalDt=dt*(1-.75*carry);
        p.y+=(verticalSpeed-config.gravity*verticalDt/2)*verticalDt;verticalSpeed-=config.gravity*verticalDt;
        const cap=clearance(p.x,p.z);
        if(p.y>cap){p.y=cap;verticalSpeed=0}
        // Keep the boots tucked over passing screens. The real surface
        // still catches a descent even if the player steers into a pillar.
        const gap=carry?p.y:Math.max(0,p.y-below);
        landingIn=(verticalSpeed+Math.sqrt(verticalSpeed*verticalSpeed+2*config.gravity*gap))/config.gravity;
        if(p.y<=below&&verticalSpeed<=0){
          const weight=clamp(-verticalSpeed/limits.jump[0],.55,1.2);
          p.y=below;impact=.31;jumps=verticalSpeed=boost=0;
          if(gait>.1)travel=leadSide*.5;
          const material=movementSurface(p);
          movementCue(`${material}/land`,weight);
        }
      }
    }
  }
  const dx=p.x-bx,dz=p.z-bz,d=hypot(dx,dz);
  // Capture the last displayed contact, never the incoming heel. A jump or
  // cancelled sprint can interrupt recovery: fade rather than dropping it.
  const accelerating=sprint&&!jumps&&!overview&&d/dt>config.walk+.001;
  const nearStairs=p.x>7.55&&p.z<stairStart+config.run*.14;
  for(const [side,foot] of feet.entries()){
    if(turning||turnBlend||arriving||pressing||flight!==null||impact){foot.plant=null;continue}
    const phase=(travel+.5*side)%1;
    if(!foot.plant&&accelerating&&!nearStairs&&gait>.98&&runLean<.75&&foot.height<=.0035&&phase<.35){
      const ball=footPoint.copy(foot.ball).applyMatrix4(joints[foot.id].matrix);
      foot.plant={x:ball.x,z:ball.z,start:travel-phase,release:0};
    }
    if(foot.plant){
      const pin=foot.plant;
      pin.z-=d;
      if(!accelerating||nearStairs||pin.release)pin.release+=dt;
      if(travel-pin.start>.53||pin.release>=.13)foot.plant=null;
    }
  }
  runLean=damp(runLean,clamp((d/dt-config.walk)/Math.max(.1,config.run-config.walk),0,1),10,dt);
  // A backstep starts immediately. Finish clearing the planted stance before
  // rotating the stride toward a new walking heading; Z/X still turn now.
  if(d>.0001&&!arriving){const turn=atan2(dx,dz)-facing,rate=headingRecovery?4:9;facing+=clamp(atan2(sin(turn),cos(turn)),-rate*dt,rate*dt)}
  // Keep the patrol's 72 cm steps planted. Speed changes cadence, not reach.
  const cycle=1.44+(stride-1.44)*smooth(runLean);
  if(jumps&&airTime>.13&&landingIn<.19)travel=1+leadSide*.5-landingIn*d/dt/cycle;
  else if(impact!==.31)travel+=d/cycle;
  gait=damp(gait,clamp(d/dt/.85,0,1),15,dt);
  if(turning){
    const p=turning,before=facing;
    p.time=clamp(p.time+dt*(p.reverse?-1:1),0,1);
    const at=p.time*236,index=Math.min(235,Math.floor(at)),mix=at-index;
    facing=p.base-p.dir*(turnClip.headings[index]+(turnClip.headings[index+1]-turnClip.headings[index])*mix);
    yaw+=facing-before;
    if(p.time===0&&p.reverse)turning={base:facing,dir:p.reverse,time:0,reverse:0,armStart:p.armStart};
    else if(p.time===1)turning=null;
  }
  if(arriving){
    if(arriving.exit===null)arriving.time=Math.min(1,arriving.time+dt);
    else{
      arriving.exit+=dt;
      arriving.pins.forEach(pin=>{if(arriving.exit>=pin.delay+pin.duration)pin.released=true});
      if(arriving.pins.every(pin=>pin.released))arriving=null;
    }
  }
  if(wasPressed('interact')&&!inspectCase())useControl();
  if(pressing){
    const p=pressing;
    // Walking wins immediately. No root alignment, input lock or queued press.
    if(hypot(x,z)>.08||overview)p.aborted=true;
    if(!aimDesk(p.desk))p.aborted=true;
    p.angle=aim.angle;p.shift.copy(aim.shift);
    if(!p.aborted)p.time+=dt;
    const ending=p.aborted||p.time>71/24;
    p.weight=clamp(p.weight+dt*(ending?-4.5:6),0,1);
    if(!ending&&!p.contact&&p.time>=33/24){
      p.contact=true;p.desk.awake=!p.desk.awake;
      // Frame 99 follows contact at 85 in the read-only attention study.
      if(p.desk.awake)attention={desk:p.desk,time:-14/24,weight:1,cancelled:false};
      cue('desk/power');
      cue(p.desk.awake?'desk/wake':'desk/sleep',.73);
    }
    if(ending&&p.weight===0)pressing=null;
  }
  if(attention){
    const p=attention;
    if(moving||turn||turning||overview||!p.desk.awake)p.cancelled=true;
    if(!p.cancelled)p.time+=dt;
    if(!p.cancelled&&p.time>1.1&&!pressing&&!arriving){beginArrival();arriving.afterPress=true}
    if(!p.cancelled&&!p.braceTried&&p.time>2.45&&!pressing){
      p.braceTried=true;
      beginBrace(p.desk);
    }
    if(p.cancelled||(!bracing&&p.time>attentionClip.duration+.6))p.weight=Math.max(0,p.weight-dt*(p.cancelled?4.5:1.5));
    if(p.weight===0)attention=null;
  }
  if(bracing){
    if(bracing.exit===null){
      const before=bracing.time;
      bracing.time+=dt;
      // The shoulder takes the load before the fingers reach the desk.
      if(before<.35&&bracing.time>=.35){
        const actor=geometry===kestrel?'kestrel':geometry===field?'field':'bryce';
        cue(`gear/${actor}/shift`,geometry===kestrel?.8:geometry===field?.7:.1);
      }
      if(before<32/24&&bracing.time>=32/24)cue('desk/brace');
      if(before<68/24&&bracing.time>=68/24)cue('desk/release');
      if(bracing.time>=braceClip.duration){queueEncounter(bracing.desk);bracing=null}
    }
    else{bracing.exit+=dt;if(bracing.exit>=.34)bracing=null}
  }
  if(encounter){
    const p=encounter;p.time+=dt;
    let click=false;
    if(p.stage==='waiting'&&p.time>=.75){
      if(p.desk.awake)encounter=null;
      else{
        p.stage='lit';p.time=0;click=true;
        if(!moving&&!turn&&!turning&&!pressing&&!overview)relayLook={desk:p.desk,time:0,weight:1,cancelled:false};
      }
    }
    // The light is an invitation, never a reserved switch or a route lock.
    // Cut it before switch reach, from any approach, and leave manual power alone.
    if(p.stage==='lit'&&(hypot(player.position.x-p.desk.x,player.position.z-p.desk.z)<2.05||p.time>90||p.desk.awake)){
      click=true;encounter=null;
      if(relayLook)relayLook.cancelled=true;
      const dx=p.desk.screen.position.x-player.position.x,dz=p.desk.screen.position.z-player.position.z,distance=hypot(dx,dz);
      const angle=Math.abs(atan2(sin(atan2(dx,dz)-facing),cos(atan2(dx,dz)-facing)));
      if(p.time<=90&&!p.desk.awake&&!turn&&!turning&&!pressing&&!overview&&angle<.95&&distance<3.2&&-(dx*p.desk.nx+dz*p.desk.nz)>.25*distance){
        // Let an approaching player stop naturally. Walking past never queues
        // a later reaction, and neither a timer nor a manual switch starts it.
        relayLook={desk:p.desk,time:0,weight:0,cancelled:false,dark:true,pending:moving};
      }
    }
    if(click)relayClick(p.desk);
  }
  if(relayLook){
    const p=relayLook;p.time+=dt;
    if(p.dark){
      const dx=p.desk.screen.position.x-player.position.x,dz=p.desk.screen.position.z-player.position.z;
      const angle=Math.abs(atan2(sin(atan2(dx,dz)-facing),cos(atan2(dx,dz)-facing)));
      if(p.pending&&!moving){p.pending=false;p.time=0}
      if(turn||turning||pressing||overview||p.desk.awake||angle>.95||hypot(dx,dz)>3.2||moving&&(!p.pending||p.time>.32))p.cancelled=true;
      p.weight=clamp(p.weight+dt*(p.cancelled?-9:p.pending?0:8),0,1);
      if(!p.pending&&p.time>1.3)p.cancelled=true;
    }else{
      if(moving||turn||turning||pressing||overview)p.cancelled=true;
      if(p.cancelled||p.time>3.1)p.weight=Math.max(0,p.weight-dt*4.5);
    }
    if(p.weight===0&&(!p.pending||p.cancelled))relayLook=null;
  }
  for(const desk of desks)setDeskGlow(desk,damp(desk.glow,desk.awake||encounter?.stage==='lit'&&encounter.desk===desk?1:0,9,dt));
  footfalls(moving&&d>.0001,dt);
  wasMoving=moving;
  elapsed+=dt;
}
function bowArm(arm,spread){
  const p=bodyShoulder.copy(arm.shoulder).applyMatrix4(joints[arm.id].matrix);
  runLimb.makeTranslation(p.x,p.y,p.z).multiply(runPivot.makeRotationZ(spread)).multiply(runPivot.makeTranslation(-p.x,-p.y,-p.z));
  for(const id of [arm.id,arm.id+1,arm.hand])joints[id].matrix.premultiply(runLimb);
  for(let i=0;i<15;i++)joints[(arm.hand===15?45:30)+i].matrix.copy(joints[arm.hand].matrix);
}
function pose(withPress=true,withAttention=true){
  player.rotation.y=facing;
  // Full affine transforms preserve the fitted hands' local-axis rotation.
  // At rest every part returns to the unanimated Neutral mesh, not frame 1.
  for(let id=0;id<joints.length;id++){
    const mesh=joints[id];if(!mesh)continue;
    baseJoint(id,mesh.matrix);
    mesh.matrixWorldNeedsUpdate=true;
  }
  if(runLean>.001&&!turning&&!arriving&&!pressing)runPose(smooth(runLean)*gait);
  // Carry sprint arms into either turn, even across a reversal or actor swap.
  const t=turning?.armStart==null?1:smooth((elapsed-turning.armStart)/.18);
  if(t<1||(!turning&&!arriving&&!pressing&&!bracing)){
    const drive=cos(2*PI*(travel%1+.058));
    for(const arm of attentionArms){
      const left=arm.hand===15,swing=left?drive:-drive;
      let spread;
      if(turning){
        // Settle into the turn clip around the new shoulder, elbow and wrist.
        for(const id of [arm.id,arm.id+1,arm.hand])blendMatrix(joints[id].matrix,turnPrevious[id],joints[id].matrix,t);
        anchorJoint(arm.id,0,arm.shoulder);
        anchorJoint(arm.id+1,arm.id,arm.elbow);
        anchorJoint(arm.hand,arm.id+1,arm.wrist);
        // Clear the thigh plates or field kit while the hand passes the hip.
        const clearance=geometry===kestrel ? .14+.24*t : geometry===field ? .08+.18*t : .026+.09*t;
        spread=(left?1:-1)*clearance*(1-t);
      }else{
        // Bow the left fingers past the thigh, keeping both endpoints fixed.
        const room=geometry===kestrel ? .14 : geometry===field ? .06 : .055;
        const seam=geometry===bryce ? (left ? .094 : -.045)*smooth(runLean) : 0;
        spread=gait*smooth((swing+.85)/1.05)*(seam+(left ? room*(1-gait) : 0));
        if(sprintExit){
          // Keep the arc as the saved turn pose gives way to the new stride.
          const exit=turnBlend*smooth(swing/.5);
          if(geometry===kestrel)spread=left ? Math.max(spread,.16*exit) : -.16*exit;
          else if(geometry===field&&left)spread+=.01*exit;
        }
        if(Math.abs(spread)<1e-6)continue;
      }
      bowArm(arm,spread);
    }
  }
  if(arriving&&arriving.exit===null){
    const p=arriving,at=p.time*120,index=Math.min(119,Math.floor(at)),mix=at-index,blend=1-smooth(p.time),shift=p.shift*(1-blend);
    for(let id=0;id<joints.length;id++){
      if(!joints[id])continue;
      const part=id>=45?15:id>=30?16:id,source=p.support===0?mirrorParts[part]:part;
      const a=arrivalClip.frames[index][source],b=arrivalClip.frames[index+1][source],first=arrivalClip.frames[0][source],m=joints[id].matrix.elements,start=p.start[id].elements;
      for(let i=0;i<16;i++){
        const sign=p.support===0&&((i%4===0)!==(Math.floor(i/4)===0))?-1:1;
        m[i]=(a[i]+(b[i]-a[i])*mix)*sign+(start[i]-first[i]*sign)*blend;
      }
      m[14]+=shift;
    }
    // A standing press already brought the arm home. Follow the shoulder
    // without replaying the walk-in swing through the case.
    if(p.afterPress){
      bodyShoulder.copy(shoulder).applyMatrix4(joints[0].matrix).sub(shoulder);
      for(const id of [7,8,16,29])joints[id].matrix.makeTranslation(bodyShoulder.x,bodyShoulder.y,bodyShoulder.z);
      // Keep Home's free elbow out as the shoulder shifts over the hip.
      if(geometry===bryce){
        const arm=attentionArms[0],pivot=arm.shoulder;
        bodyShoulder.copy(pivot).applyMatrix4(joints[0].matrix);
        joints[arm.id].matrix.makeRotationZ(Math.max(0,pivot.x-bodyShoulder.x)/arm.upper);
        anchorJoint(arm.id,0,pivot);
        for(const id of [arm.id+1,arm.hand,arm.cap])joints[id].matrix.copy(joints[arm.id].matrix);
      }
    }
  }
  if(turnBlend>0)for(let id=0;id<joints.length;id++){
    if(!joints[id])continue;
    const m=joints[id].matrix.elements,old=turnPrevious[id].elements;
    for(let i=0;i<16;i++)m[i]+=(old[i]-m[i])*turnBlend;
  }
  if(arriving)arrivalPose();
  if(jumps||impact&&!turning&&!arriving&&!pressing)jumpPose();
  if(geometry===field)for(const foot of feet){
    const m=joints[foot.id].matrix;
    m.elements[13]+=Math.max(0,-soleHeight(foot,m)-(jumps?player.position.y:0));
  }
  if(flight!==null)stairPose();
  const gaze=withAttention&&(relayLook||attention);
  if(gaze){
    const p=gaze,distant=p===relayLook;
    if(distant){
      // Across the aisle: hearing precedes the helmet, then quiet shoulders
      // catch up. Retarget only this glance, not the film's turn or camera.
      if(p.dark){
        // Keep reading the dark glass for a beat as the ribs release first.
        lookSample[0]=smooth(p.time/.12)*(1-smooth((p.time-.78)/.52));
        lookSample[1]=-.022*(smooth((p.time-.12)/.38)-smooth((p.time-.7)/.5));
        lookSample[2]=smooth(p.time/.12)*(1-smooth(p.time/.65));
        lookSample[3]=0;
      }else{
        lookSample[0]=smooth((p.time-.25)/1);
        lookSample[1]=lookSample[3]=0;
        lookSample[2]=smooth((p.time-.8)/.9);
      }
    }else{
      const sample=clamp(p.time*96,0,276),index=Math.min(275,Math.floor(sample)),mix=sample-index;
      for(let i=0;i<4;i++)lookSample[i]=attentionClip.frames[index][i]+(attentionClip.frames[index+1][i]-attentionClip.frames[index][i])*mix;
    }
    rootInverse.copy(playerMatrix()).invert();
    lookTarget.copy(p.desk.screen.position).applyMatrix4(rootInverse);
    lookPivot.copy(chest).applyMatrix4(joints[0].matrix);
    const limit=distant?1.25:.9,angle=clamp(atan2(lookTarget.x-lookPivot.x,lookTarget.z-lookPivot.z),-limit,limit);
    // A few degrees of ribs follow the display, never the reference's world
    // heading. Hips, planted feet and the calibrated switch hand stay put.
    lookEuler.set(lookSample[1]*p.weight,angle*(distant?.1:.12)*(distant?lookSample[2]:clamp(lookSample[2]/attentionClip.frames[276][2],0,1))*p.weight,lookSample[3]*p.weight,'YXZ');
    lookRotation.setFromEuler(lookEuler);
    lookMatrix.makeTranslation(lookPivot.x,lookPivot.y,lookPivot.z).multiply(lookShift.makeRotationFromQuaternion(lookRotation)).multiply(lookShift.makeTranslation(-lookPivot.x,-lookPivot.y,-lookPivot.z));
    for(const id of [0,1,12])joints[id].matrix.premultiply(lookMatrix);
    // Follow with the shoulders, not the wrists: even a quiet torso turn can
    // sweep hanging fingertips into the desk on an angled arrival.
    for(const arm of attentionArms){
      sourceWrist.copy(arm.wrist).applyMatrix4(joints[arm.hand].matrix);
      sourceElbow.copy(arm.elbow).applyMatrix4(joints[arm.id+1].matrix);
      footPoint.copy(arm.shoulder).applyMatrix4(joints[arm.id].matrix);
      bodyShoulder.copy(footPoint).applyMatrix4(lookMatrix);
      axis.copy(sourceWrist).sub(bodyShoulder);const distance=axis.length();axis.normalize();
      pole.copy(sourceElbow).sub(footPoint);pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      const along=(arm.upper**2-arm.lower**2+distance**2)/(2*distance);
      reachElbow.copy(bodyShoulder).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,arm.upper**2-along**2)));
      reachTurn.setFromUnitVectors(legAxis.copy(sourceElbow).sub(footPoint).normalize(),legPole.copy(reachElbow).sub(bodyShoulder).normalize());
      upperCorrection.makeTranslation(bodyShoulder.x,bodyShoulder.y,bodyShoulder.z).multiply(shiftMatrix.makeRotationFromQuaternion(reachTurn)).multiply(shiftMatrix.makeTranslation(-footPoint.x,-footPoint.y,-footPoint.z));
      reachTurn.setFromUnitVectors(legAxis.copy(sourceWrist).sub(sourceElbow).normalize(),legPole.copy(sourceWrist).sub(reachElbow).normalize());
      foreCorrection.makeTranslation(reachElbow.x,reachElbow.y,reachElbow.z).multiply(shiftMatrix.makeRotationFromQuaternion(reachTurn)).multiply(shiftMatrix.makeTranslation(-sourceElbow.x,-sourceElbow.y,-sourceElbow.z));
      joints[arm.id].matrix.premultiply(upperCorrection);joints[arm.cap].matrix.premultiply(upperCorrection);
      joints[arm.id+1].matrix.premultiply(foreCorrection);
    }
  }
  if(bracing&&withAttention)bracePose();
  if(pressing&&withPress){
    const p=pressing,sample=Math.min(284,p.time*96),frame=Math.min(283,Math.floor(sample)),mix=sample-frame;
    for(let j=0;j<clipMatrices.length;j++){
      const id=pressClip.ids[j],head=id===1||id===12;
      // The old fixed-direction glance must not play on a sleep press.
      const headFrame=head?Math.min(frame,180):frame,headMix=head&&frame>=180?0:mix;
      const a=pressClip.frames[headFrame][j],b=pressClip.frames[headFrame+1][j],m=clipMatrices[j].elements;
      for(let i=0;i<16;i++)m[i]=a[i]+(b[i]-a[i])*headMix;
    }
    sourceElbow.copy(elbowRest).applyMatrix4(clipMatrices[1]);
    sourceWrist.copy(wristRest).applyMatrix4(clipMatrices[2]);
    bodyShoulder.copy(shoulder).applyMatrix4(joints[0].matrix);
    reachRotation.makeRotationY(p.angle);
    const ease=(a,b)=>{const t=clamp((p.time*24+1-a)/(b-a),0,1);return t*t*(3-2*t)};
    // Hold the case offset through withdrawal; the final blend brings it home.
    const reaching=ease(1,11);
    reachWrist.copy(sourceWrist).sub(shoulder).applyMatrix4(reachRotation).add(shoulder).addScaledVector(p.shift,reaching);
    axis.copy(reachWrist).sub(bodyShoulder);const distance=axis.length();axis.normalize();
    pole.copy(sourceElbow).sub(shoulder).applyMatrix4(reachRotation);
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    const along=(armLength**2-foreLength**2+distance**2)/(2*distance);
    reachElbow.copy(bodyShoulder).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,armLength**2-along**2)));
    reachTurn.setFromUnitVectors(axis.copy(sourceElbow).sub(shoulder).normalize(),pole.copy(reachElbow).sub(bodyShoulder).normalize());
    upperCorrection.makeTranslation(bodyShoulder.x,bodyShoulder.y,bodyShoulder.z).multiply(shiftMatrix.makeRotationFromQuaternion(reachTurn)).multiply(shiftMatrix.makeTranslation(-shoulder.x,-shoulder.y,-shoulder.z));
    reachTurn.setFromUnitVectors(axis.copy(sourceWrist).sub(sourceElbow).normalize(),pole.copy(reachWrist).sub(reachElbow).normalize());
    foreCorrection.makeTranslation(reachElbow.x,reachElbow.y,reachElbow.z).multiply(shiftMatrix.makeRotationFromQuaternion(reachTurn)).multiply(shiftMatrix.makeTranslation(-sourceElbow.x,-sourceElbow.y,-sourceElbow.z));
    handCorrection.makeTranslation(reachWrist.x,reachWrist.y,reachWrist.z).multiply(reachRotation).multiply(shiftMatrix.makeTranslation(-sourceWrist.x,-sourceWrist.y,-sourceWrist.z));
    for(let j=0;j<pressClip.ids.length;j++){
      const id=pressClip.ids[j],matrix=clipMatrices[j];
      if(id===7||id===29)matrix.premultiply(upperCorrection);
      else if(id===8)matrix.premultiply(foreCorrection);
      else if(id===16||id>=30)matrix.premultiply(handCorrection);
      else matrix.premultiply(joints[0].matrix);
      const m=joints[id].matrix.elements;
      const weight=(id===1||id===12)?p.weight*(1-ease(46,72)):p.weight;
      for(let i=0;i<16;i++)m[i]+=(matrix.elements[i]-m[i])*weight;
    }
  }
  // Matrix blends can squash the palm. Seat a rigid hand on the actual wrist.
  if(pressing&&withPress||arriving||bracing&&withAttention||geometry===bryce&&gait>0&&!turning)for(const arm of attentionArms){
    const palm=joints[arm.hand].matrix,left=arm.hand===15,first=left?45:30;
    palm.decompose(blendPosition,blendRotation,blendScale);
    sourceWrist.copy(arm.wrist).applyMatrix4(joints[arm.id+1].matrix);
    const forward=sourceWrist.z;
    palm.makeRotationFromQuaternion(blendRotation.normalize());
    palm.setPosition(sourceWrist.sub(axis.copy(arm.wrist).applyMatrix4(palm)));
    // Carry the hand around the closing knee, easing off before the reach.
    if(arriving&&withAttention&&!arriving.afterPress&&!bracing&&forward<.27){
      const exit=arriving.exit??0,close=smooth(arriving.time/.15)*(1-smooth((arriving.time-.55)/.35));
      const arc=turning ? close*turnBlend : (close+(1-close)*smooth(exit/.16))*(1-smooth((exit-.39)/.09));
      const spread=geometry===kestrel ? (left ? .068 : -.022*(1-(pressing?.weight??0))) : (left ? .045 : 0);
      const angle=spread*arc*smooth((.27-forward)/.063);
      if(angle){
        const p=bodyShoulder.copy(arm.shoulder).applyMatrix4(joints[arm.id].matrix);
        runLimb.makeRotationZ(angle);
        runLimb.setPosition(axis.copy(p).applyMatrix4(runLimb).negate().add(p));
        for(const id of [arm.id,arm.id+1,arm.cap,arm.hand])joints[id].matrix.premultiply(runLimb);
      }
    }
    // Keep the authored curl in palm space. On interruption follow the clip
    // to its nearest neutral end instead of blending world-space knuckles.
    const action=left?withAttention&&bracing:withPress&&pressing;
    if(!action){
      for(let j=first;j<first+15;j++)joints[j].matrix.copy(palm);
      continue;
    }
    const frames=left?braceClip.frames:pressClip.frames,last=frames.length-1,at=Math.min(last,action.time*96);
    const weight=left?(action.exit===null?1:1-smooth((action.exit-.19)/.15)):action.weight;
    const t=at*weight+(at>last/2?last:0)*(1-weight),k=Math.min(last-1,Math.floor(t));
    // Brace starts with torso and pelvis; press with head, arm, forearm, visor.
    for(let j=0;j<=15;j++){
      const part=(left?2:4)+j,a=frames[k][part],b=frames[k+1][part];
      const m=j?joints[first+j-1].matrix:handCorrection;
      for(let i=0;i<16;i++)m.elements[i]=a[i]+(b[i]-a[i])*(t-k);
      if(j)m.premultiply(handCorrection);
      else handCorrection.invert().premultiply(palm);
    }
  }
  if(gaze){
    const p=gaze,head=joints[1].matrix;
    lookPivot.copy(neck).applyMatrix4(head);
    lookDirection.copy(lookTarget).sub(lookPivot);
    const limit=p===relayLook?1.25:.9,angle=clamp(atan2(lookDirection.x,lookDirection.z),-limit,limit);
    const tilt=clamp(atan2(-lookDirection.y,hypot(lookDirection.x,lookDirection.z)),-.12,.29);
    lookDirection.set(sin(angle)*cos(tilt),-sin(tilt),cos(angle)*cos(tilt));
    lookForward.set(0,0,1).transformDirection(head);
    lookRotation.setFromUnitVectors(lookForward,lookDirection).slerp(lookIdentity,1-clamp(lookSample[0],0,1.06)*p.weight);
    lookMatrix.makeTranslation(lookPivot.x,lookPivot.y,lookPivot.z).multiply(lookShift.makeRotationFromQuaternion(lookRotation)).multiply(lookShift.makeTranslation(-lookPivot.x,-lookPivot.y,-lookPivot.z));
    joints[1].matrix.premultiply(lookMatrix);joints[12].matrix.premultiply(lookMatrix);
  }
}
// The leading boot can cross the lower riser before the carrier, and the
// trailing boot can still be on it after exit. Fit only the drawn legs.
function fitSill(){
  const {x,z}=player.position,going=(stairStart-landing)/12,rise=half/12;
  if(jumps||level===directory.length-1||x<8||x>=spine||Math.abs(z-stairStart)>1.25)return;
  const world=playerMatrix(),weight=smooth(2+(z-stairStart)/going);
  const aligned=clamp((vel.x*sin(facing)+vel.y*cos(facing))/Math.max(.01,vel.length()),0,1);
  // On a descending stop, close the forward stride before the trailing heel
  // runs out of tread, only if the resting heel will land past the bevel.
  const close=smooth((z-stairStart)/.06)*smooth((cos(facing)-.8)/.2)*
    smooth((.7-gait)/.48)*smooth(2*(1-vel.length()/Math.max(.001,gait)));
  for(const [side,foot] of feet.entries()){
    // Lift early in swing. A planted foot only needs lead as it turns or
    // settles, and at rest it must meet the tread itself.
    const phase=(travel+.5*side+.05*runLean)%1;
    const swing=smooth((phase-.45+.13*runLean)/.2)*smooth((1-phase)/.14);
    const lead=gait*(1-smooth((gait-.55)/.45)*aligned**2*(1-swing));
    const reach=.00001+(.29+.06*runLean)*lead;
    const next=.00001+(.26-.21*smooth(cos(facing))*(1-runLean))*lead;
    // A stride can span two risers. Give toes more lead than a descending heel,
    // then hand the second tread back to stairPose as the carrier reaches it.
    const support=({x,z})=>Math.abs(x-(spine-1.25))>1.133||z>=stairStart+reach?0:
      rise*(smooth(1+(stairStart-z)/reach)+weight*smooth(1+(stairStart-going-z)/next));
    const local=joints[foot.id].matrix,base=carrier.position.y;
    let shift=0;
    if(close){
      const stop=footPoint.copy(foot.heel).applyMatrix4(world).z+Math.max(0,vel.y)/15;
      shift=close*smooth((stairStart-stop-.01)/.014)*Math.max(0,footPoint.copy(foot.ankle).applyMatrix4(local).z-foot.ankle.z);
      local.elements[14]-=shift;
      for(let i=0;i<5;i++)joints[17+5*side+i].matrix.elements[14]-=shift;
    }
    contactMatrix.copy(world).multiply(local);
    footPoint.copy(foot.ball).applyMatrix4(contactMatrix);
    let extra=support(footPoint)-base-(flight===null?0:foot.stairLift);
    for(let i=-1;i<5;i++){
      const mesh=joints[i<0?foot.id:17+side*5+i],boot=mesh.geometry.attributes.position;
      if(!mesh.visible)continue;
      contactMatrix.copy(world).multiply(mesh.matrix);
      for(let j=0;j<boot.count;j++){
        footPoint.fromBufferAttribute(boot,j).applyMatrix4(contactMatrix);
        const height=support(footPoint);
        if(height>0)extra=Math.max(extra,height-base-footPoint.y);
      }
    }
    if(extra<=1e-6&&!shift)continue;
    extra=Math.max(0,extra);
    local.elements[13]+=extra;
    for(let i=0;i<5;i++)joints[17+5*side+i].matrix.elements[13]+=extra;
    solveLeg(foot,local,true);
  }
}
function draw(){
  if(state!=='playing')turnTouch=turnQueued=fpsStart=framesShown=0;
  else{
    const now=performance.now();
    if(!fpsStart)fpsStart=now;
    else framesShown++;
    if(now-fpsStart>=500){
      $('fps').textContent=Math.round(1000*framesShown/(now-fpsStart))+' FPS';
      fpsStart=now;framesShown=0;
    }
  }
  $('panel').hidden=state!=='playing';$('tip').hidden=elapsed>8||overview||innerWidth<640||lift.riding;
  $('turn-controls').hidden=overview||lift.riding;
  $('audio').textContent=_muted?'Sound off':'Sound on';
  $('relay-toggle').textContent=relayEnabled?'Relay encounter on':'Relay encounter off';
  $('relay-toggle').setAttribute('aria-pressed',relayEnabled);
  const {x,z}=player.position;
  pose();
  const age=elapsed-strideStart;
  if(age<.15){
    const release=strideFeet(age);
    // Preserve leg lengths as the feet come down, then yield the knee
    // direction to the clip once both endpoints have reached their targets.
    for(const foot of feet){
      const id=foot.id,boot=joints[id].matrix;
      footMatrix.copy(joints[id-2].matrix);contactMatrix.copy(joints[id-1].matrix);
      solveLeg(foot,boot,true);
      if(release>0)for(const part of [id-2,id-1]){
        const m=joints[part].matrix.elements,to=(part===id-2?footMatrix:contactMatrix).elements;
        for(let i=0;i<16;i++)m[i]+=(to[i]-m[i])*release;
      }
    }
  }
  // Capture the uncorrected stride; apply the current tread only once.
  for(const id of strideParts)lastStride[id].copy(joints[id].matrix);
  fitSill();
  // Home's rigid sock extends beyond the patrol's toe hinge. Unroll only
  // the rendered foot so desk pins, turns and footfall timing stay intact.
  if(geometry===bryce&&!turning&&(!turnBlend||arriving)&&flight===null){
    for(const [side,foot] of feet.entries()){
      const local=joints[foot.id].matrix,roll=-local.elements[9];
      if(roll<=0)continue;
      anklePoint.copy(foot.ankle).applyMatrix4(local);
      // Ease out of contact on the trailing foot once the other sole lands.
      // Fade the stride captured at the desk, not the closing step's arc.
      const other=feet[1-side],closing=arriving?.exit===null;
      const support=closing?arriving.start[other.id]:joints[other.id].matrix;
      const stride=!arriving ? 1 : closing ? 1-smooth(arriving.time/.033) : smooth((arriving.exit-.34)/.14);
      const loaded=(1-smooth(soleHeight(other,support)/.0035))*stride;
      const clearance=clamp(soleHeight(soles[0][side],local),0,.012)*loaded*(1-smooth(runLean/.4))*smooth(roll/.25);
      const band=.05*smooth(roll/.55)*(1-smooth(runLean))*loaded;
      let tilt=0;
      for(const point of foot.sole){
        if(point.z<foot.ankle.z+.13)continue;
        footPoint.copy(point).applyMatrix4(local);
        const depth=clearance-footPoint.y;
        if(depth<=-band)continue;
        const y=anklePoint.y-footPoint.y,z=footPoint.z-anklePoint.z;
        const lift=depth>=band ? depth : (band+depth)**2/(4*band);
        tilt=Math.max(tilt,atan2(y,z)-Math.asin((y-lift)/hypot(y,z)));
      }
      if(tilt){
        footMatrix.makeRotationX(-tilt);
        footMatrix.setPosition(footPoint.copy(anklePoint).applyMatrix4(footMatrix).negate().add(anklePoint));
        local.premultiply(footMatrix);
      }
    }
  }
  // Bow the walking swing around raised knees after the turn blend, outside
  // the saved pose. Leave the rail-side arm and full sprint alone.
  if(flight!==null&&z>landing&&runLean<.85){
    const offset=x-spine+(x<spine?1.25:-1.25),along=cos(facing);
    const walk=smooth(2*Math.abs(along)-1)*(1-smooth(runLean/.85));
    const arc=.135*walk*smooth(Math.min(z-landing,stairStart-z)/.36);
    for(const arm of attentionArms){
      const side=arm.hand===15?1:-1;
      const room=smooth((.32-Math.sign(side*along)*offset)/.3);
      if(arc*room)bowArm(arm,side*arc*room);
    }
  }
  nestHipPlates();fitField();
  marker.position.set(x,4.85,z);
  const intro=state==='title'||state==='help',small=innerWidth<=640;
  if(inspection&&state!=='playing')leaveInspection();
  if(!inspection&&camera.view?.enabled)camera.clearViewOffset();
  if(!inspection&&camera.zoom!==1){camera.zoom=1;camera.updateProjectionMatrix()}
  player.visible=!inspection;
  if(inspection)frameExhibit();
  else if(overview){
    camera.position.set(0,Math.max(55,34/camera.aspect),9.01);camera.lookAt(0,0,9);camera.updateMatrixWorld();
  }else if(insideLift()){
    frameCabin();
    ceiling.visible=false;
  }else{
    const a=intro?.28:yaw,angle=intro?.115:pitch;
    const radius=intro?(small?3.95:3.35):closeUp?1.93:4.65;
    const h=carrier.position.y+(intro?(small?.72:1.19):closeUp?1.64+player.position.y:1.14+.52*player.position.y);
    const offset=intro&&!small?-.17*camera.aspect*radius:0;
    const tx=x+offset*cos(a),tz=z-offset*sin(a);
    camera.position.set(tx+sin(a)*cos(angle)*radius,h+sin(angle)*radius,tz+cos(a)*cos(angle)*radius);
    camera.lookAt(tx,h,tz);
    ceiling.visible=camera.position.y<3.87;
  }
  drawBuilding();
  camera.layers.set(lift.riding?3:0);
  if(!lift.riding)camera.layers.enable(1);
  for(const wall of walls)wall.visible=!overview&&camera.position.dot(wall.userData.inward)>-wall.userData.extent+.18;
  for(const item of occluders){
    const dx=camera.position.x-x,dz=camera.position.z-z;
    const rx=item.position.x-x,rz=item.position.z-z;
    const t=(rx*dx+rz*dz)/(dx*dx+dz*dz);
    item.visible=!!inspection||overview||t<=0||t>1.17||hypot(rx-dx*t,rz-dz*t)>item.userData.width;
  }
  // A low-resolution planar pass reflects the actual room and moving suit,
  // with a restrained grazing sheen over the veined tile material.
  const reflection=floorMirror,mirror=reflection.camera;
  reflection.strength.value=overview?0:1;
  renderer.shadowMap.autoUpdate=overview||lift.riding;
  if(overview||lift.riding){reflection.still=false;return}
  // Reuse both maps while the camera, actor and displays are still.
  camera.updateMatrix();
  const still=!turning&&!turnBlend&&!arriving&&!pressing&&!attention&&!bracing&&!relayLook&&!jumps&&!impact&&gait<.001&&runLean<.001&&
    desks.every(d=>d.glow<.001||d.glow>.999);
  if(still&&reflection.still&&reflection.heading===facing&&reflection.view.equals(camera.matrix)&&mirror.projectionMatrix.equals(camera.projectionMatrix))return;
  reflection.still=still;reflection.heading=facing;
  if(still)(reflection.view??=new T.Matrix4()).copy(camera.matrix);
  mirror.copy(camera);mirror.position.y=-camera.position.y;mirror.up.set(0,-1,0);
  mirror.layers.disable(1);mirror.layers.enable(2);
  camera.getWorldDirection(reflection.direction);reflection.direction.y*=-1;
  mirror.lookAt(reflection.targetPoint.copy(mirror.position).add(reflection.direction));mirror.updateMatrixWorld();
  reflection.matrix.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
  const target=renderer.getRenderTarget(),roof=ceiling.visible;
  hallFloor.visible=reflection.mesh.visible=false;ceiling.visible=true;renderer.shadowMap.needsUpdate=true;
  renderer.setRenderTarget(reflection.target);renderer.clear();renderer.render(scene,mirror);
  renderer.setRenderTarget(target);hallFloor.visible=reflection.mesh.visible=true;ceiling.visible=roof;
}
