// Palm in gun space (mm), wrist rotation (XYZ radians), then three bends
// per digit in degrees. The smaller view hands wrap the same full-size casts.
// Rows are support and firing hands, then an optional magazine-relative pose.
function palmFit(x,y,z,rx,ry,rz,angles){
  return {at:new T.Vector3(x,y,z).multiplyScalar(.001),
    rotation:new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),angles};
}
// Pistol wrist measurements and their reload offsets are in degrees.
function pistolFit(x,y,z,rx,ry,rz,angles){
  const rad=PI/180;
  return palmFit(x,y,z,rx*rad,ry*rad,rz*rad,angles);
}
const woodHands={
  first:[palmFit(8,24,334,.035,.16,-1.64,[-5,11,4, -28,30,40, -6,50,24, 6,44,7, 11,36,-10]),
    palmFit(-9,22,-25,-1.121,-.462,.487,[8,-10,-16, 43,36,11, 5,-39,-8, -41,-1,-1, -78,26,33])],
  full:[palmFit(11,19,354,.18,.15,-1.58,[-6,10,4, -21,34,50, 4,60,10, 20,48,-9, 22,36,-11]),
    palmFit(-11,39,-61,-1.02,-.374,.811,[22,-10,2, 57,42,18, 41,-74,-1, -23,-50,68, -79,41,11])],
};
const weaponHands={
  'colt-saa':{
    first:[pistolFit(47.3,-21,27.6,-44.8,46.3,-34.7,[-5.8,-2.8,15, -18,37,20.7, 12.5,20.5,12.2, 9.2,19.4,11, 41,-23.1,-10.5]),
      pistolFit(13.3,20.3,-14.9,-78.4,-16.1,-15.3,[-14.8,28.7,-12, 20.9,27.2,-5.7, -14.8,-21.9,-30.2, -14.5,-17.2,-12.6, -17.3,22,-18.3])],
    full:[pistolFit(48.1,-26.2,47,-46.5,40.7,-37.7,[-25,12.1,36.2, -14.4,31.1,23.4, 6.9,26.8,29.5, 11.9,21.6,16.1, 39.9,-10.8,-1.5]),
      pistolFit(23.7,23.1,-8,-71.9,-18.7,-19.9,[-14.3,33.4,-8.7, 25.7,9.7,-22.1, -5.2,-49.8,-29, -21.1,-33.3,-24.8, -10,31.2,-22.7])],
  },
  'colt-m1911':{
    first:[pistolFit(44.6,-30.5,21.1,-46.5,43.5,-36.8,[-5.4,-5,17.1, -9.7,32.2,19.8, 8.1,16.1,16.8, 10.2,13.6,1.4, 36.7,-24.5,-7.6]),
      pistolFit(1.8,11.8,-13.2,-75.9,-18.3,-10.3,[-14.9,16.3,-14.7, 10.7,15.7,-35.9, -24,-21,-38.5, -22.1,-14.1,-8.3, -22.3,28.1,-19.4])],
    full:[pistolFit(46.3,-28,39.5,-46,41.6,-39.3,[-21.8,14.5,23.1, -10.3,20.5,32.3, 7,18.8,16.6, 11.5,15,5.3, 40.8,-12.9,-5.4]),
      pistolFit(6.2,26.1,-11.7,-82.9,-18.5,-10.3,[-16.8,25.5,-9.4, 26.3,6.8,-13.6, -22.8,-41.9,-32.9, -27.3,-30.1,-19.7, -22.8,-8.2,-23.1])],
  },
  'browning-hi-power':{
    first:[pistolFit(44.6,-22.4,24.4,-48.1,39.2,-35.1,[-15.9,13.4,8.3, -5.8,20.2,15.9, 10.9,16.7,10.9, 15.4,8.6,-3, 33.8,-17.1,-13.1]),
      pistolFit(1.8,13,-14.8,-75.1,-21.2,-11.7,[-15.6,16.4,-16.2, 13.2,20.5,-43.3, -20.1,-20.8,-31.2, -17.7,-13.4,-10.4, -14.6,19.7,-9.5])],
    full:[pistolFit(54.7,-32.4,36.6,-43.9,40.6,-42.3,[-14.7,6.2,14.6, -16.7,24.7,32.5, 5.8,18.3,20.9, 8,14.2,8.4, 40.8,-21.4,-3.7]),
      pistolFit(8.5,26.9,-12.5,-83.3,-19.1,-11.9,[-17.4,27.3,-12.7, 24.7,8.7,-11.5, -22.6,-37.6,-39.1, -36.9,-27.8,-8, -29.4,-15.8,-1.9])],
  },
  'winchester-1873':{
    first:[palmFit(17.6,20.7,353.8,.368,-.167,-2.104,[-19,21,21, -32,23,36, -11,42,20, -11,48,9, -21,45,-9]),
      palmFit(-7.3,14,11,-.52,-.453,.443,[23,9,-13, 20,-5,11, 21,-30,-45, -9,-38,-23, -29,-18,-10])],
    full:[palmFit(16,24,365,.453,-.1745,-1.725,[-35,44,25, -9,23,67, -9,65,18, -10,64,3, -24,58,0]),
      palmFit(-13,34,-29,-.733,-.157,.803,[24,10,-5, 46,42,17, 35,-61,-39, -5,-69,5, -38,23,-29])],
  },
  'm1-garand':woodHands,
  'lee-enfield-no4':woodHands,
  'sa-r1':{
    first:[palmFit(9,68,357,.2,-.245,-2.346,[-23,23,61, -40,29,15, -6,38,-1, -3,27,-15, -12,14,-23]),
      palmFit(5,5,-20,-1.362,-.4,.291,[-10,6,15, 41,22,-10, 3,-42,-25, -37,-34,-19, -23,-21,-13]),
      palmFit(-3,-28,21,-.573,-.315,-2.533)],
    full:[palmFit(17,73,351,.394,-.101,-2.115,[-35,26,72, -25,33,33, 11,58,-4, 23,42,-11, 16,31,-22]),
      palmFit(6,16,-26,-1.467,-.272,.377,[-5,4,11, 45,15,11, -19,-49,-29, -44,-38,-18, -34,-29,-15]),
      palmFit(39,-3,-4,-.998,.291,-1.272)],
  },
  'ak-47':{
    first:[palmFit(10,47,286,.19,-.367,-2.346,[-26,23,66, -23,12,16, -2,23,-6, -2,15,-21, -18,11,-23]),
      palmFit(4,6,-25,-1.39,-.383,.27,[-9,5,16, 39,23,-7, -11,-44,-24, -25,-39,-18, -24,-20,-9]),
      palmFit(3,39,-13,-.575,-.368,-2.518)],
    full:[palmFit(11,52,280,.415,-.25,-2.124,[-26,21,70, 6,18,26, 12,50,-1, 16,39,-8, 17,16,-17]),
      palmFit(5,16,-43,-1.479,-.305,.613,[-5,4,8, 49,31,-2, -8,-58,-31, -47,-45,-19, -33,-28,-13]),
      palmFit(45,-12,12,-.893,.367,-1.258)],
  },
  m16a1:{
    first:[palmFit(18,60,330,.103,-.183,-2.313,[-31,25,57, -53,27,29, -1,24,8, -7,26,-25, -15,8,-19]),
      palmFit(12,1,-23,-1.441,-.3,.193,[-6,12,15, 53,11,-14, 17,-38,-26, -16,-40,-20, -17,-17,-9]),
      palmFit(1,-23,30,-.651,-.268,-2.576)],
    full:[palmFit(17,64,327,.381,-.105,-2.16,[-28,18,56, -30,35,36, 17,53,-14, 24,38,-20, 21,21,-21]),
      palmFit(11,20,-26,-1.469,-.487,.5,[-4,2,7, 37,31,-1, -4,-66,-39, -51,-36,-24, -35,-26,-13]),
      palmFit(30,-27,31,-.373,.186,-1.735)],
  },
};

const {initActors,warmActors,resetActors,predictActor,drawActors,handGeometry,aimedName}=(()=>{
  const stands=new Map(),visitors=new Map(),hands=new Map();
  const tick=1/60,pending=[],correction=new T.Vector3();
  const lobbyFov=camera.fov,lobbyNear=camera.near;
  let local,packet,remainder=0,jump=false,self;

  // The server holds each input until the next one. Replay only the ticks
  // newer than its acknowledgement, never a second time as the clock advances.
  function predictActor(snapshot,me,input,dt){
    const restart=!local||local.id!==me.id||local.body!==me.body||me.seq<packet.seq||snapshot.ended;
    if(restart){
      local={...me};pending.length=0;remainder=0;jump=false;
      correction.set(0,0,0);packet=me;
      if(snapshot.ended)return local;
    }else if(packet!==me){
      packet=me;
      correction.add(local);
      local={...me};
      while(pending.length&&pending[0].seq<=me.seq)pending.shift();
      for(const control of pending)World.move(local,control,tick,snapshot.lift);
      correction.sub(local);
      if(correction.lengthSq()>(me.body?.35:1.5)**2)correction.set(0,0,0);
    }
    jump||=input.jump;
    remainder+=Math.min(dt,.1);
    while(remainder>=tick){
      const control={...input,jump:jump||input.jump};
      World.move(local,control,tick,snapshot.lift);
      pending.push(control);
      if(pending.length>30)pending.shift();
      jump=false;remainder-=tick;
    }
    // Render the fractional tick without changing the next fixed tick's start.
    const predicted={...local,yaw:input.yaw,pitch:input.pitch};
    if(remainder>0)World.move(predicted,{...input,jump:jump||input.jump},remainder,snapshot.lift);
    correction.multiplyScalar(Math.exp(-18*dt));
    predicted.x+=correction.x;predicted.y+=correction.y;predicted.z+=correction.z;
    return predicted;
  }

  function initActors(){
    // A bevel catches the eye even when the player is level with the stone.
    const bevel=new T.CylinderGeometry(.427,.47,.064,96,1,true);
    const track=new T.MeshBasicMaterial({color:0x295058,side:T.DoubleSide});
    // ground() bakes a 768 mm square where the figure's soles meet the plinth.
    // Split it at the centre line so each foot carries its own contact patch.
    const soles=[1,-1].map(side=>new T.PlaneGeometry(.384,.768).rotateX(-PI/2).translate(side*.192,0,0));
    // The vertex shader moves the footprint through the stride, outside its rest bounds.
    for(const g of soles)g.boundingSphere=new T.Sphere(new T.Vector3(),1.2);
    World.STANDS.forEach(({id,level,model},i)=>{
      // Merge the fingers and bake the worn edges before play, not on the
      // first bind or pickup. The six casts share just two pairs of hands.
      for(const part of [15,16])handGeometry(model,part);
      const [plinth,figure]=suites[level].stands[i%2].children;
      const stone=plinth.children[0].material;
      const dial=new T.Mesh(bevel,track),arc=new T.Mesh(bevel.clone(),track.clone());
      dial.position.y=figure.position.y+.036;dial.scale.x=1.34;
      arc.scale.set(1.35,1,1.01);arc.material.transparent=true;
      plinth.add(dial,arc);dial.visible=arc.visible=false;
      const contacts=soles.map(geometry=>{
        const patch=new T.Mesh(geometry,new T.ShaderMaterial({
          transparent:true,depthWrite:false,
          uniforms:{sole:{value:stone.map},foot:{value:new T.Matrix4()}},
          vertexShader:`
            uniform mat4 foot;
            varying vec2 st; varying float gap;
            void main(){
              st=.5+position.xz*vec2(1.,-1.)/.768;
              vec4 p=modelMatrix*foot*vec4(position,1.);
              gap=p.y;
              p.y=.001;
              gl_Position=projectionMatrix*viewMatrix*p;
            }`,
          fragmentShader:`
            uniform sampler2D sole;
            varying vec2 st; varying float gap;
            void main(){
              // The penumbra spreads as the heel rolls off the floor.
              vec2 d=vec2(.53,.23)*clamp(gap,0.,.08)/.768;
              vec2 e=vec2(-d.y,d.x);
              float light=.25*(texture2D(sole,st+d).r+texture2D(sole,st-d).r+
                               texture2D(sole,st+e).r+texture2D(sole,st-e).r);
              float weight=(1.-light)*(1.-smoothstep(.003,.078,gap));
              gl_FragColor=vec4(0.,0.,0.,.56*weight);
            }`
        }));
        patch.name='Sole contact';patch.layers.set(1);
        return patch;
      });
      stands.set(id,{model,figure,stone,shadow:stone.map,dial,arc,wave:0,contacts});
    });
    scene.add(rush);
  }
  // Include one of each hidden effect in the pre-lobby draw. compile() alone
  // leaves Chrome waiting for the shader results on the first room snapshot.
  function warmActors(render){
    const {dial,arc,contacts,figure,model}=stands.values().next().value;
    const visitor=new T.Mesh(figure.children[0].geometry,spirit);
    // The support grip has one morph target; the Colt thumb has two.
    // A remote player needs both shadow variants as well as the colour pass.
    const grip=new T.Mesh(handGeometry(model,15,'colt-saa','full'),steel);
    const hand=new T.Mesh(handGeometry(model,16,'colt-saa','first'),steel);
    grip.frustumCulled=hand.frustumCulled=false;
    visitor.castShadow=grip.castShadow=hand.castShadow=true;
    // The narrower lobby camera can miss the visor.
    const visor=figure.getObjectByProperty('material',glass);
    visor.frustumCulled=false;
    scene.add(visitor,contacts[0],hand,grip);
    dial.visible=arc.visible=rush.visible=true;
    render();
    dial.visible=arc.visible=rush.visible=false;
    scene.remove(visitor,contacts[0],hand,grip);
    visor.frustumCulled=true;
  }
  // White leaves the stone unchanged and keeps the mapped shader active
  // when another player takes a body in view of this camera.
  const bareStone=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);
  bareStone.needsUpdate=true;
  function display(stand,available){
    if(stand.figure.visible===available)return;
    stand.figure.visible=available;
    // Original ground() bakes the shadow of the feet into the stone itself.
    stand.stone.map=available?stand.shadow:bareStone;
  }
  function drawStand(body,me,now,dt){
    const stand=stands.get(body.id),{dial,arc,figure}=stand;
    const available=!body.owner&&!body.readyAt;
    const d=hypot(me.x-body.x,me.y-body.y-1,me.z-body.z);
    // Let the server clear readyAt. Even a late packet cannot light the
    // last segment or start the rising wave before the statue is playable.
    if(available&&dial.visible){
      stand.wave=1;
      if(body.level===level&&d<10)cue('access/accept',.52*(1-d/10));
    }else stand.wave=available?Math.max(0,stand.wave-dt/.84):0;
    dial.visible=!!body.readyAt;
    display(stand,available);
    const guide=available&&!me.body&&body.level===level;
    arc.visible=dial.visible||guide||stand.wave>0;
    if(!arc.visible)return;
    const fill=available?1:clamp(1-(body.readyAt-now)/8000,0,.99);
    arc.geometry.setDrawRange(0,6*Math.floor(fill*96));
    arc.material.color.setHex(available?0xffd57b:0x59f7ee);
    arc.material.opacity=stand.wave?Math.min(1,stand.wave*4):dial.visible?1:
      World.canBind(me,body)?1:.56+.16*sin(now*.003);
    const height=figure.parent.userData.exhibit.span.y-figure.position.y;
    arc.position.y=dial.position.y+(stand.wave?height*(1-stand.wave):0);
  }
  function resetActors(){
    for(const stand of stands.values()){
      display(stand,true);stand.dial.visible=stand.arc.visible=false;stand.wave=0;
    }
    rush.visible=false;flow.speed.value=flow.pulse.value=0;
    for(const visitor of visitors.values())visitor.root.removeFromParent();
    visitors.clear();self=local=packet=null;pending.length=0;
    camera.fov=lobbyFov;camera.near=lobbyNear;camera.updateProjectionMatrix();
  }

  // Reuse the original merged Home exhibit for the apparition. Fade from
  // spectral shoulders to mist, keeping only the local silhouette through walls.
  const spirit=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying float rim, height;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(p.xyz)));
        height=position.y;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying float rim, height;
      void main(){
        float edge=rim*rim;
        gl_FragColor=vec4(mix(vec3(.035,.40,.47),vec3(.58,1.,.94),edge),
                          smoothstep(.52,1.98,height)*(.13+.6*edge));
        #include <colorspace_fragment>
      }`
  });
  const ownSpirit=spirit.clone();ownSpirit.depthTest=false;
  // Flight and the outward pulse on death stay separate from the binding rift.
  const flow={speed:{value:0},time:{value:0},pulse:{value:0}};
  const rush=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:flow,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 screen;
      void main(){screen=position.xy;gl_Position=vec4(screen,0.,1.);}`,
    fragmentShader:`
      varying vec2 screen;
      uniform float speed, time, pulse;
      void main(){
        float r=length(screen);
        if(r<.42)discard;
        float ray=atan(screen.y,screen.x)*28.648;
        float seed=fract(sin(floor(ray)*31.7)*431.9);
        float glint=smoothstep(.80,1.,fract(ray))*smoothstep(.5,1.,seed);
        float tail=fract(r*.78-time*(1.+seed)+seed*9.);
        float edge=smoothstep(.42,1.24,r);
        float flight=speed*edge*(.095+glint*smoothstep(.54,1.,tail)*.82);
        float front=.44+.94*(1.-pulse);
        float wave=1.-smoothstep(0.,.22,abs(r-front));
        float burst=pulse*(.43*edge+smoothstep(.42,.62,r)*wave*(.38+glint));
        gl_FragColor=vec4(.12,.92,.89,min(.78,flight+burst));
        #include <colorspace_fragment>
      }`
  }));
  rush.layers.set(1);rush.frustumCulled=false;rush.visible=false;rush.renderOrder=50;
  function drawRush(me,dt){
    const previous=visitors.get(me.id);
    if(me.body?previous:self){
      flow.pulse.value=me.body?0:1;
      cue(me.body?'desk/brace':'glass/scatter',.68);
    }else flow.pulse.value=Math.max(0,flow.pulse.value-dt/.52);
    const speed=previous&&dt?Math.min(1,previous.pos.distanceTo(me)/(10*dt)):0;
    flow.speed.value=me.body?0:damp(flow.speed.value,speed,14,dt);
    flow.time.value=elapsed;
    rush.visible=flow.speed.value>.01||!!flow.pulse.value;
  }
  function ghost(mine){
    const root=new T.Group(),shape=suites[0].stands[1].children[1].clone();
    shape.visible=true;shape.scale.setScalar(.72);shape.position.y=-1.08;
    for(const part of shape.children){
      part.material=mine?ownSpirit:spirit;
      part.castShadow=part.receiveShadow=false;
      if(mine)part.renderOrder=10;
    }
    root.add(shape);return root;
  }

  // Step.blend, left thumb to little finger, three links per digit.
  // Rest pivot (mm) and flex axis, in the same space as the packed meshes.
  const clasp=[
    [246.6,957.3,303.5,.452,-.310,-.836], [194.2,938.8,331.2,.335,-.214,-.918], [155.6,885.3,347.7,.528,.047,-.848],
    [228.4,850.2,350.5,.452,-.310,-.836], [212.1,806.6,359.5,.491,-.169,-.854], [178.2,777,353.7,.532,-.259,-.806],
    [264.7,832,312.5,.452,-.310,-.836], [240.2,774.7,319.9,.426,-.370,-.826], [198.8,743.3,308.6,.432,-.317,-.845],
    [286.7,827.2,276.3,.452,-.310,-.836], [262,777.7,280.2,.340,-.485,-.806], [222,752.4,267,.302,-.343,-.890],
    [298.6,827.2,233.3,.452,-.310,-.836], [279,793.1,234.1,.269,-.545,-.794], [252.7,779.4,224,.184,-.342,-.922],
  ];
  // The right wrist is turned in the bind pose, not a mirror of the left.
  const trigger=[
    [-258.1,995.2,328.6,-.464,-.417,-.781], [-208.4,977.4,361.2,-.337,-.349,-.875], [-175.5,924.5,388.6,-.505,-.063,-.861],
    [-251.5,897.6,395.2,-.464,-.417,-.781], [-238.2,855.1,411.7,-.498,-.278,-.822], [-206.2,822.5,411.7,-.543,-.357,-.760],
    [-288.7,876.1,359.9,-.464,-.417,-.781], [-268.1,819.2,377.3,-.441,-.475,-.761], [-228.7,783.5,372.4,-.444,-.426,-.788],
    [-310.4,866.7,324.4,-.464,-.417,-.781], [-289,816.9,337,-.361,-.591,-.722], [-250.6,787,329.2,-.315,-.467,-.826],
    [-321.4,859.8,281.7,-.464,-.417,-.781], [-304.1,825,288.6,-.292,-.652,-.699], [-278.7,807.9,281.6,-.196,-.478,-.856],
  ];
  // Bake each pose once, retaining the same single draw and worn finishes.
  function handGeometry(model,id,weapon,size){
    const parts=actors[model],mat=characterMaterial(parts,id),first=id===15?45:30;
    if(!hands.has(parts[id])){
      const hand=new T.Group();
      hand.add(new T.Mesh(parts[id],mat));
      for(let i=first;i<first+15;i++)hand.add(new T.Mesh(parts[i],mat));
      const batch=caseGeometry(hand);
      if(parts===kestrel){
        // Step's packed xyz, weighted for contact on the exposed steel corners.
        // The support knuckles roll into view on reload. On the trigger hand
        // it's the inside bevel of the thumb that catches the light.
        const edges=id===15?[
          [2280,8533,2928,.87],[2295,8542,2915,.78],[2215,8686,2957,.56],
          [1953,8646,3027,.64],[1670,8109,3153,.61],[1539,7645,3173,.89],[1551,7873,3187,.66],
          [2231,7565,3200,.96],[2544,7381,2844,.85],[2736,7326,2498,.86]
        ]:[
          [-2316,9067,3167,.91],[-2303,9083,3162,.86],[-2289,9094,3150,.79],[-2285,9100,3129,.64],
          [-1829,8789,3462,.82],[-1810,8796,3458,.78],[-1794,8798,3446,.62],
          [-1614,8272,3670,.77],[-1573,8269,3669,.68],[-1741,7375,3813,.69]
        ];
        // Match every split normal at a corner without depending on vertex order.
        const key=(x,y,z)=>(x*16384+y)*16384+z;
        const rub=new Map(edges.map(([x,y,z,p])=>[key(x,y,z),p]));
        const {position,color,finish}=batch.attributes,{lerp,smootherstep}=T.MathUtils;
        for(let i=parts[id].attributes.position.count;i<position.count;i++){
          const p=rub.get(key(Math.round(position.getX(i)*9000),Math.round(position.getY(i)*9000),Math.round(position.getZ(i)*9000)));
          if(!p)continue;
          const loss=.12*smootherstep(p,.78,1.05);
          finish.setXY(i,lerp(finish.getX(i),.84,loss),lerp(finish.getY(i),.27,smootherstep(p,.36,.95)));
          if(loss)color.setXYZ(i,lerp(color.getX(i),.34,loss),lerp(color.getY(i),.36,loss),lerp(color.getZ(i),.37,loss));
        }
      }
      hands.set(parts[id],{relaxed:batch,poses:new Map()});
    }
    // Casts can share a palm mesh; only identical finger fits share a bake.
    const {relaxed,poses}=hands.get(parts[id]),rig=weaponHands[weapon];
    if(!rig)return relaxed;
    const fit=rig[size][id-15];
    if(!poses.has(fit)){
      // Only the positions and normals change. Keep one index and finish per palm.
      const closed=new T.BufferGeometry().setIndex(relaxed.index);
      for(const [name,attr] of Object.entries(relaxed.attributes)){
        closed.setAttribute(name,name==='position'||name==='normal'?attr.clone():attr);
      }
      const {position,normal}=closed.attributes;
      const chain=new T.Matrix4(),bend=new T.Matrix4(),v=new T.Vector3(),pivot=new T.Vector3();
      const joints=id===15?clasp:trigger;
      // Sweep the right fingers back along the sloping wrist of the stock.
      const sweep=rig===woodHands&&id===16&&new T.Matrix4().makeRotationX(T.MathUtils.degToRad(34));
      let start=parts[id].attributes.position.count;
      for(const [i,[x,y,z,a,b,c]] of joints.entries()){
        if(i%3===0)chain.identity();
        pivot.set(x,y,z).multiplyScalar(.001);
        if(weapon==='winchester-1873'&&id===16&&size==='first'&&i===0)v.set(-.776,-.316,-.545);
        else v.set(a,b,c);
        bend.makeRotationAxis(v.normalize(),T.MathUtils.degToRad(fit.angles[i]));
        if(sweep&&i%3===0)bend.premultiply(sweep);
        // Lower the long index finger clear of the slide at its first joint.
        if(i===3&&id===16&&size==='full'&&(weapon==='colt-m1911'||weapon==='browning-hi-power')){
          bend.premultiply(new T.Matrix4().makeRotationAxis(v.set(.844,.511,-.167).normalize(),T.MathUtils.degToRad(22)));
        }
        bend.setPosition(v.copy(pivot).applyMatrix4(bend).negate().add(pivot));
        chain.multiply(bend);
        const end=start+parts[first+i].attributes.position.count;
        for(let j=start;j<end;j++){
          v.fromBufferAttribute(position,j).applyMatrix4(chain);
          position.setXYZ(j,v.x,v.y,v.z);
          v.fromBufferAttribute(normal,j).transformDirection(chain);
          normal.setXYZ(j,v.x,v.y,v.z);
        }
        start=end;
      }
      // Open the pistol's free hand between reloads, and the loading hand
      // when it leaves the grip to handle loose rounds or clips.
      const relax=id===15?size==='full'&&Arms.WEAPONS.some(w=>w.id===weapon&&w.sidearm):
        rig===woodHands||weapon==='colt-saa'||(weapon==='winchester-1873'&&size==='full');
      if(relax){
        closed.morphAttributes.position=[relaxed.attributes.position];
        closed.morphAttributes.normal=[relaxed.attributes.normal];
      }
      if(id===16&&weapon==='colt-saa'){
        // Sweep only the thumb over the spur. The other four fingers keep
        // their grip even at full cock; target zero is still the gate pinch.
        const pos=position.clone(),norm=normal.clone(),firstView=size==='first';
        const turn=new T.Quaternion().setFromEuler(new T.Euler(firstView?-.4:-.15,firstView?-.29:-.26,0));
        turn.premultiply(fit.rotation.clone().invert()).multiply(fit.rotation);
        pivot.fromArray(trigger[0]).multiplyScalar(.001);
        let j=parts[id].attributes.position.count;
        for(let k=first;k<first+3;k++){
          const end=j+parts[k].attributes.position.count;
          for(;j<end;j++){
            v.fromBufferAttribute(position,j).sub(pivot).applyQuaternion(turn).add(pivot);
            pos.setXYZ(j,v.x,v.y,v.z);
            v.fromBufferAttribute(normal,j).applyQuaternion(turn);
            norm.setXYZ(j,v.x,v.y,v.z);
          }
        }
        closed.morphAttributes.position.push(pos);closed.morphAttributes.normal.push(norm);
      }
      poses.set(fit,closed);
    }
    return poses.get(fit);
  }
  function rig({model,contacts}){
    const parts=actors[model],root=new T.Group(),bones=[];
    const palms=[];
    for(let id=0;id<30;id++){
      if(id===13||id===14||!parts[id].index.count)continue;
      const mesh=new T.Mesh(id===15||id===16?handGeometry(model,id):parts[id],characterMaterial(parts,id));
      if(id===15||id===16)palms.push(mesh);
      mesh.castShadow=mesh.receiveShadow=id!==12;
      mesh.matrixAutoUpdate=false;
      root.add(mesh);bones[id]=mesh.matrix;
    }
    const patches=contacts.map((template,i)=>{
      const patch=template.clone();
      patch.material.uniforms.foot.value=bones[i?11:6];
      root.add(patch);
      return patch;
    });
    return {root,bones,palms,patches};
  }

  const arms=attentionClip.arms.map((points,i)=>{
    const [a,b,c]=points.map(p=>new T.Vector3().fromArray(p));
    return {a,b,c,upper:a.distanceTo(b),lower:b.distanceTo(c),
      palm:i?new T.Vector3(-.22,.90,.36):new T.Vector3(.21,.86,.33)};
  });
  const axis=new T.Vector3(),elbow=new T.Vector3(),wrist=new T.Vector3(),shoulder=new T.Vector3();
  const from=new T.Vector3(),to=new T.Vector3(),q=new T.Quaternion();
  const freeArm=[2,3,15].map(id=>({id,rotation:new T.Quaternion()}));
  function hinge(m,a,b,start,end){
    q.setFromUnitVectors(from.subVectors(b,a).normalize(),to.subVectors(end,start).normalize());
    m.makeRotationFromQuaternion(q).setPosition(from.copy(start).sub(to.copy(a).applyQuaternion(q)));
  }
  function raiseWeapon({bones,palms,gun,armament:w},p,now){
    const {lift,push,roll,dip}=Arms.handling(p,w,now);
    const aim=Arms.sightPitch(p,w,now)-.14*dip;
    // Pistols hinge at the wrist. A rifle turns with the shoulder, drawing
    // the stock back as it fires. Clear the face when aiming up the stairs.
    const tilt=aim+lift,reach=(w.sidearm?.56:.32)-push;
    const swing=w.sidearm?aim:tilt;
    gun.rotation.set(-tilt,0,roll+.5*dip);
    gun.position.set(w.sidearm?-.055:-.12,1.72+reach*sin(swing)-.08*dip,
      .135+reach*cos(swing)+.15*sin(swing)**2);
    gun.updateMatrix();
    for(let i=0;i<2;i++){
      const {a,b,c,upper,lower,palm}=arms[i],id=i?7:2,hand=bones[15+i];
      const support=!i&&w.sidearm?pistolSupport(p,w,now):1;
      if(!i&&w.sidearm)palms[i].morphTargetInfluences[0]=1-support;
      if(support<1){
        // The patrol and jump clips already have a relaxed arm swing.
        if(!support)continue;
        for(const joint of freeArm)joint.rotation.setFromRotationMatrix(bones[joint.id]).normalize();
      }
      // Seat the palm at the handle or fore-end first. Bend the elbow
      // out and down on the circle shared by the upper arm and forearm.
      gripPose(gun,i,p,w,now,wrist,q,'full',palms[i]);
      hand.makeRotationFromQuaternion(q).setPosition(wrist.sub(from.copy(palm).applyMatrix4(hand)));
      hand.premultiply(gun.matrix);
      wrist.copy(c).applyMatrix4(hand);shoulder.copy(a).applyMatrix4(bones[0]);
      axis.subVectors(wrist,shoulder);
      const d=axis.length(),reach=(upper*upper-lower*lower+d*d)/(2*d);
      axis.normalize();
      if(w.sidearm&&i)elbow.set(.15,-1,-.25+.6*Math.min(0,sin(aim)));
      else elbow.set(i?-.65:.65,-1,-.25);
      if(w.mode==='auto')elbow.lerp(from.copy(b).applyMatrix4(hand).sub(wrist).normalize(),.75);
      elbow.addScaledVector(axis,-elbow.dot(axis));
      elbow.setLength(Math.sqrt(Math.max(0,upper*upper-reach*reach))).addScaledVector(axis,reach).add(shoulder);
      hinge(bones[id],a,b,shoulder,elbow);hinge(bones[id+1],b,c,elbow,wrist);
      if(support<1){
        // Blend rotations, then reconnect at the shoulder, elbow and wrist.
        // Blending positions directly would shorten the arm mid-swing.
        for(const [j,joint] of freeArm.entries()){
          const m=bones[joint.id],pivot=j===0?a:j===1?b:c;
          const anchor=j===0?shoulder:from.copy(pivot).applyMatrix4(bones[freeArm[j-1].id]);
          q.setFromRotationMatrix(m).slerp(joint.rotation,1-support);
          m.makeRotationFromQuaternion(q).setPosition(to.copy(pivot).applyQuaternion(q).negate().add(anchor));
        }
      }
      if(bones[28+i])bones[28+i].copy(bones[0]);
    }
  }
  const neckPoint=new T.Vector3().fromArray(attentionClip.neck),tiltHead=new T.Matrix4();
  const legs=arrivalClip.legs.map(points=>points.map(p=>new T.Vector3().fromArray(p)));
  const chain=new T.Matrix4(),bend=new T.Matrix4();
  function flex(bone,pivot,angle){
    // Bend about the joint in the current stride, not its resting position.
    to.copy(pivot).applyMatrix4(bone);
    bend.makeRotationX(angle).setPosition(from.copy(to).applyMatrix4(bend).negate().add(to));
    chain.multiply(bend);
    bone.premultiply(chain);
  }
  function airborne({bones,lead,tuck,gun,armament}){
    // Carry the take-off leg through the apex, including a second impulse.
    for(let i=0;i<2;i++){
      const [hip,knee,ankle]=legs[i],id=i?9:4,front=lead===i;
      chain.identity();
      flex(bones[id],hip,-tuck*(front?1.09:.38));
      flex(bones[id+1],knee,tuck*(front?1.48:1.31));
      flex(bones[id+2],ankle,-tuck*(front?.27:.48));
      for(let j=17+i*5;j<22+i*5;j++)bones[j]?.premultiply(chain);
      if(gun&&(i||!armament.sidearm))continue;
      chain.identity();
      flex(bones[id-2],arms[i].a,tuck*(front?.42:-.41));
      flex(bones[id-1],arms[i].b,-tuck*.49);
      bones[15+i].premultiply(chain);
    }
    if(gun)return 0;
    // Fold the upper assembly toward the leading knee. Counter at the neck.
    const lean=.135*tuck,pivot=attentionClip.chest[1];
    bend.makeRotationX(lean).setPosition(0,pivot*(1-cos(lean)),-pivot*sin(lean));
    for(const id of [0,1,2,3,7,8,12,15,16,28,29])bones[id]?.premultiply(bend);
    return lean;
  }
  function animate(actor,p,now){
    const {bones,root}=actor;
    if(actor.weapon!==p.weapon){
      actor.gun?.removeFromParent();actor.gun=null;actor.weapon=p.weapon;
      for(const [i,hand] of actor.palms.entries()){
        hand.geometry=handGeometry(actor.model,15+i,p.weapon,'full');
        // Three leaves the old weights in place when the new mesh has no targets.
        hand.morphTargetInfluences=hand.morphTargetDictionary=undefined;
        hand.updateMorphTargets();
      }
      if(p.weapon){
        actor.gun=remoteWeapon(p.weapon,p.id);root.add(actor.gun);
        actor.armament=Arms.WEAPONS.find(w=>w.id===p.weapon);
      }
    }
    const sample=actor.phase*(patrol.length-1),frame=Math.floor(sample),mix=sample-frame;
    const gait=actor.gait*(1-actor.tuck);
    for(let id=0;id<bones.length;id++){
      if(!bones[id])continue;
      const m=bones[id].elements,a=patrol[frame][id],b=patrol[frame+1][id];
      for(let k=0;k<16;k++)m[k]=(k%5===0?1-gait:0)+gait*(a[k]+(b[k]-a[k])*mix);
    }
    const lean=actor.tuck?airborne(actor):0;
    from.copy(neckPoint).applyMatrix4(bones[1]);
    const pitch=clamp(p.pitch,-.55,.55)+lean;
    tiltHead.makeRotationX(-pitch).setPosition(to.copy(from).sub(axis.copy(from).applyMatrix4(tiltHead)));
    bones[1].premultiply(tiltHead);bones[12]?.premultiply(tiltHead);
    if(actor.gun)raiseWeapon(actor,p,now);
  }

  // Balance the close sprint contacts. The rug and wood takes are dense,
  // while Field's short toe strikes and Kestrel's stair taps need less trim.
  const localRun={
    kestrel:{marble:.28,rug:.18,wood:.23,stairs:.47,cabin:.32},
    bryce:  {marble:.36,rug:.29,wood:.30,stairs:.36,cabin:.36},
    field:  {marble:.50,rug:.40,wood:.40,stairs:.50,cabin:.50}
  };
  function footsteps(actor,p,me,dt){
    // World retains the intended velocity at a blocked wall. Only advance
    // the patrol clip and strike the floor for distance actually travelled.
    const {x,z}=actor.pos??p,run=hypot(p.vx,p.vz)>(World.WALK+World.SPRINT)/2;
    const distance=Math.min(dt*7,hypot(x-(actor.x??x),z-(actor.z??z)));
    actor.x=x;actor.z=z;
    if(dt){
      if(actor.bones)actor.gait=damp(actor.gait,Math.min(1,distance/dt/.9),14,dt);
      else actor.pace=damp(actor.pace,p.jumps?0:Math.min(1,distance/dt/World.SPRINT),12,dt);
    }
    const direction=p.vx*sin(p.yaw)+p.vz*cos(p.yaw)>.1?-1:1;
    const before=actor.phase;
    actor.phase=(1+before+direction*distance/(run?2.16:1.6))%1;
    const old=actor.jumps;actor.jumps=p.jumps;
    if(actor.bones){
      if(!old&&p.jumps)actor.lead=before<.5?1:0;
      const target=p.jumps?T.MathUtils.smoothstep(p.vy,-5.5,-1.8):0;
      actor.tuck=damp(actor.tuck??0,target,p.jumps?12:28,dt);
      if(actor.tuck<.001)actor.tuck=0;
    }
    if(old===undefined)return;
    if(old===p.jumps&&(p.jumps||(before<.5)===(actor.phase<.5)))return;
    const mine=p.id===me.id,stairs=onStairFlight(p);
    const floor=stairs?'stairs':World.inCabin(p)?'cabin':movementSurface(p);
    let action;
    if(p.jumps>old)action=p.jumps===1?'takeoff':'boost';
    else if(!p.jumps&&old)action=(stairs?'marble':floor)+'/land';
    else action=floor+(run?'/run':'/walk');
    const name=['kestrel','bryce','field','bryce','bryce','kestrel'][actor.model];
    const key=`movement/${name}/${action}`;
    if(mine&&action.endsWith('/run')){
      // Keep the pad strike but fade the second metallic knock on marble.
      const tail=name==='kestrel'&&floor==='marble'?{release:.075}:undefined;
      cue(key,localRun[name][floor],0,tail);
    }else worldCue(key,.72,mine?null:p,me);
  }

  function drawActors(snapshot,me,dt,age,frameGap){
    // The occupied suite is drawn at local zero. In transit the closed
    // cabin is our coordinate frame, so no intermediate slab sweeps by.
    const base=(lift.riding?snapshot.lift.at:level)*storey;
    player.position.set(me.x,me.y-base,me.z);
    if(lift.riding)player.position.y=.032;
    if(camera.fov!==68||camera.near!==.035){
      camera.fov=68;camera.near=.035;camera.updateProjectionMatrix();
    }
    camera.rotation.set(me.pitch,me.yaw,0,'YXZ');
    camera.position.copy(player.position);
    if(me.body)camera.position.y+=Arms.EYE;
    else{
      // A floor becomes visible half a storey before the ghost clears its slab.
      // Keep the chase view inside it, without changing flight or binding range.
      camera.position.y=clamp(player.position.y,0,1.6)+1.25;
      camera.position.add(from.set(.78,.46,2.85).applyQuaternion(camera.quaternion));
      camera.position.y=clamp(camera.position.y,.3,3.65);
    }
    camera.updateMatrixWorld();
    drawRush(me,dt);
    for(const body of snapshot.bodies)drawStand(body,me,snapshot.now,dt);
    for(const [id,v] of visitors){
      if(!snapshot.players.some(p=>(p.online||p.body)&&p.id===id&&p.body===v.body)){
        v.root.removeFromParent();visitors.delete(id);
      }
    }
    // Spread each move over one 15 Hz update plus half a tick for jitter.
    const remaining=4.5*tick-age;
    for(const other of snapshot.players){
      // A disconnected player can still be hit until the server releases the body.
      if(!other.online&&!other.body)continue;
      const mine=other.id===me.id,p=mine?me:other,model=stands.get(p.body)?.model;
      if(mine&&p.body){
        if(self?.body!==p.body)self={body:p.body,model,phase:0,pace:0};
        if(!snapshot.ended)footsteps(self,p,me,dt);
        continue;
      }
      if(mine)self=null;
      let v=visitors.get(p.id);
      if(!v){
        const art=p.body?rig(stands.get(p.body)):{root:ghost(mine)};
        v={...art,model,body:p.body,phase:0,gait:0,pos:new T.Vector3(p.x,p.y,p.z),yaw:p.yaw};
        visitors.set(p.id,v);scene.add(v.root);
      }
      const {root,pos}=v;
      // Catch up after a missed draw, but keep the stair reveal tied to capped motion.
      const gap=frameGap>dt&&(onStairFlight(pos)||onStairFlight(p))?dt:frameGap;
      const t=mine||remaining<=0||pos.distanceToSquared(p)>4?1:gap/(gap+remaining);
      pos.lerp(p,t);v.yaw+=atan2(sin(p.yaw-v.yaw),cos(p.yaw-v.yaw))*t;
      root.position.copy(pos);root.position.y-=base;
      root.rotation.y=v.yaw+PI;
      const passenger=World.inCabin(p);
      if(passenger)root.position.y=.032;
      root.visible=lift.riding?passenger:passenger?car.visible&&p.level===level:
        mine||p.level===level||p.level===stairNeighbour||Math.abs(root.position.y-player.position.y)<2.4;
      if(p.body&&!snapshot.ended)footsteps(v,p,me,dt);
      if(!root.visible)continue;
      if(!p.body){
        if(mine)root.position.y=clamp(root.position.y,0,1.6);
        root.position.y+=1.25+.055*sin(snapshot.now*.0028);
        const lean=mine?flow.speed.value:0;
        const forward=-(p.vx*sin(p.yaw)+p.vz*cos(p.yaw))/10;
        const right=(p.vx*cos(p.yaw)-p.vz*sin(p.yaw))/10;
        root.rotation.set(-p.pitch*.25+.32*forward*lean,v.yaw+PI,.23*right*lean,'YXZ');
      }else{
        animate(v,p,snapshot.now);
        // Only project onto level marble. Keep the normal shadow on furniture and stairs.
        const grounded=!passenger&&!onStairFlight(p)&&Math.abs(root.position.y)<.105;
        for(const patch of v.patches)patch.visible=grounded;
        // The shoulder roll is baked in. Settle over one foot after landing
        // or stopping; release the weight during the first step.
        v.rest=p.weapon||p.jumps?0:clamp((v.rest??0)+dt*(v.gait>.02?-6:1),0,1.1);
        if(v.rest>.3){
          const weight=T.MathUtils.smoothstep(v.rest,.3,1.1);
          const phase=elapsed*1.48+Number(p.id)*2.4,breath=.0026*weight*sin(phase);
          const lean=weight*(.007+.004*sin(phase*.43)),pivot=attentionClip.chest[1];
          tiltHead.makeRotationZ(lean).setPosition(pivot*sin(lean),pivot*(1-cos(lean))+breath,.55*breath);
          // One rigid transform keeps both wrists and shoulder caps seated.
          for(const id of [0,1,2,3,7,8,12,15,16,28,29])v.bones[id]?.premultiply(tiltHead);
        }
      }
    }
    return self;
  }
  function renderedPosition(id){
    const actor=visitors.get(id);
    if(actor?.root.visible)return actor.pos;
  }
  function aimedName(snapshot,me){
    from.copy(camera.position);
    from.y+=(lift.riding?snapshot.lift.at:level)*storey;
    return World.sightedPlayer(snapshot,me,from,camera.getWorldDirection(to),renderedPosition)?.name??'';
  }
  return {initActors,warmActors,resetActors,predictActor,drawActors,handGeometry,aimedName};
})();
