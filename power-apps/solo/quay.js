const QUAY_DOORS=[{x:-14,start:16,end:28},{x:14,start:20,end:28}];
const quayDoors=new T.Group(),upperBays=new T.Group(),cornices=new T.Group();
const vaultLeaves=[];

// Keep the paving UVs and its baked bench shadows, without a second floor
// beneath the marble. The original quay mesh is scaled to 48 × 60 metres.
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
const facadeGlass=new T.MeshBasicMaterial({color:0x99c0c4,transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
facadeGlass.onBeforeCompile=shader=>{
  shader.uniforms.skyline={value:sky.getObjectByName('Thames · Greenwich Peninsula').material.map};
  const rays='varying vec3 paneSight; flat varying vec3 paneAxis;\n';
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
  const halfHeight=(top-bottom)/2,mid=bottom+halfHeight;
  // The east stairwell fills the first eight metres of the gallery wall.
  const stair=wall.position.x===14&&centre-width/2===12?8:0;
  if(stair)instance(wall,plane,etched,16,mid,0,stair,top-bottom,1,white);
  if(width>stair){
    instance(wall,plane,etched,centre+stair/2,bottom+halfHeight/2,0,width-stair,halfHeight,1,white);
    instance(wall,plane,facadeGlass,centre+stair/2,mid+halfHeight/2,0,width-stair,halfHeight,1,white);
  }
  box(centre,(4.13+top)/2,0,width,4.13-top,.10,bronze,wall,trim);
  for(let x=centre-width/2+1;x<centre+width/2;x+=2){
    for(const y of [1.25,2.09])for(const side of [-1,1])instance(wall,plane,frit,x,y,side*.008,1.88,.059,1,white);
  }
}

// Build one solid leaf per opening width, then mirror it onto the second
// hinge. The latch edge faces the quay. All the hardware shares one draw.
function vaultLeaf(width){
  const frame=new T.Group(),half=width/2;
  const gunmetal=new T.Color(0x384751),plate=new T.Color(0x71818a),polished=new T.Color(0xd4d7ce);
  const rubber=new T.Color(0x131f26),wheel=new T.Color(0xc45a2c);
  function part(shape,tint,x,y,z,w,h,d){
    const m=put(frame,shape,{color:tint,metalness:tint===rubber?.08:.68,roughness:tint===polished?.23:.44},x,y,z);
    m.scale.set(w,h,d);return m;
  }
  const disc=new T.CylinderGeometry(.5,.5,1,32).rotateX(PI/2);
  const nut=new T.CylinderGeometry(.5,.5,1,6).rotateX(PI/2);
  part(cube,gunmetal,0,0,0,width,3.36,.66);
  for(const s of [-1,1]){
    part(cube,rubber,0,0,s*.338,width-.18,3.18,.03);
    part(cube,plate,0,0,s*.36,width-.25,3.11,.045);
    part(cube,gunmetal,0,0,s*.39,width-.56,2.8,.027);
    for(const y of [-1.47,1.47])for(let j=0;j<=8;j++){
      part(nut,polished,(width-.46)*(j/8-.5),y,s*.395,.068,.068,.04);
    }
    for(const end of [-1,1]){
      part(cube,plate,end*(half-.48),0,s*.44,.17,2.8,.105);
      for(const y of [-1.13,0,1.13])part(nut,polished,end*(half-.48),y,s*.505,.095,.095,.045);
    }
    // Locking rods disappear behind the central gearbox and keeper bars.
    for(const y of [-.88,.88]){
      part(cylinder,polished,0,y,s*.465,.09,width-.65,.09).rotation.z=PI/2;
      for(const x of [-.55,.55])part(cube,plate,x,y,s*.47,.17,.27,.17);
    }
    part(cube,plate,0,0,s*.445,.87,2.14,.096);
    for(const [z,r,d,c] of [[.5,1.34,.09,rubber],[.56,1.23,.09,polished],[.62,1.11,.08,gunmetal],[.72,.28,.18,polished]]){
      part(disc,c,0,0,s*z,r,r,d);
    }
    for(let j=0;j<12;j++)part(nut,polished,.49*cos(j*PI/6),.49*sin(j*PI/6),s*.68,.065,.065,.045);
    for(let j=0;j<3;j++)part(cube,wheel,0,0,s*.8,1.54,.064,.067).rotation.z=j*PI/3;
    part(new T.TorusGeometry(.77,.058,8,48),wheel,0,0,s*.8,1,1,1);
    part(disc,polished,0,0,s*.82,.255,.255,.11);
    part(nut,gunmetal,0,0,s*.89,.145,.145,.055);
  }
  for(const y of [-1.22,0,1.22]){
    part(cylinder,gunmetal,-half,y,0,.54,.78,.54);
    for(const dy of [-.31,.31])part(cylinder,polished,-half,y+dy,0,.57,.09,.57);
  }
  for(let i=-2;i<=2;i++){
    part(cylinder,rubber,half,i*.585,0,.4,.04,.4).rotation.z=PI/2;
    part(cylinder,polished,half+.065,i*.585,0,.31,.13,.31).rotation.z=PI/2;
  }
  // Submit the wheel and hardware before the broad backing plates so
  // covered fragments fail the depth test on close approaches.
  frame.children.reverse();
  return caseGeometry(frame);
}

function fitQuay(curtain){
  const satin=brass.clone().lerp(stone,.44),seal=new T.Color(0x211c18),edge=new T.Color(0x376964);
  const iron=new T.Color(0x37444b),nickel=new T.Color(0xadb7b9);
  const armour=new T.MeshPhongMaterial({vertexColors:true,specular:0x525e61,shininess:32});
  for(const {x,start,end} of QUAY_DOORS){
    const side=Math.sign(x),centre=side*(start+end)/2,width=end-start;
    const wall=new T.Group(),upper=new T.Group();
    for(const bay of [wall,upper]){bay.position.x=x;bay.rotation.y=-side*PI/2}
    quayDoors.add(wall);upperBays.add(upper);
    curtain(upper,side*21,18);
    function rail(u,y,v,w,h,d,tint){box(u,y,v,w,h,d,tint,wall,trim)}
    for(const [a,b] of [[12,start],[end,30]]){
      const mid=side*(a+b)/2;
      exteriorPanes(wall,mid,b-a,0,4);
      for(let z=a;z<=b;z+=2){
        const u=side*(z+(z===start?-.04:z===end?.04:0));
        rail(u,2,0,.08,4,.115,bronze);
        rail(u,2,.061,.042,4,.01,satin);
      }
      rail(mid,.06,0,b-a,.12,.16,bronze);
      rail(mid,.124,0,b-a,.008,.17,satin);
    }
    // The vault doors stay parked at right angles outside the threshold.
    rail(centre,3.78,0,width+1.22,.70,.82,iron);
    rail(centre,.008,0,width,.016,.86,nickel);
    for(const s of [-1,1]){
      rail(centre,3.53,s*.42,width+.98,.067,.04,nickel);
      rail(centre,.017,s*.32,width,.004,.024,seal);
    }
    const leaf=vaultLeaf(width/2);
    for(const dir of [-1,1]){
      const z=(start+end)/2+dir*(width/2+.31),u=side*z;
      rail(u,1.715,0,.6,3.43,.82,iron);
      rail(u,1.715,.427,.41,3.43,.038,nickel);
      for(const y of [.5,1.71,2.92])rail(u,y,.46,.26,.19,.05,seal);
      const mesh=put(quayDoors,leaf,armour,x+side*(.41+width/4),1.71,z,side<0?PI:0);
      mesh.renderOrder=-1;
      const bounds=new T.Box3().setFromObject(mesh);
      bounds.expandByPoint(new T.Vector3(x-side*.41,0,z)); // include the jamb
      vaultLeaves.push({bounds,x:mesh.position.x,z,w:width/4+.13,d:.5});
    }
  }

  scene.add(cornices);
  for(const wall of walls){
    const face=wall.clone(false),long=walls.indexOf(wall)%2!==0,w=long?42:28;
    if(long)face.position.z=9;
    cornices.add(face);
    const height=directory.length*storey;
    const door=QUAY_DOORS.find(d=>d.x===wall.position.x);
    for(let u=-w/2;u<=w/2;u+=2){
      const z=9+Math.sign(wall.position.x)*u;
      const base=door&&z>door.start&&z<door.end?4:0;
      const pier=Math.abs(u)===w/2||(u+w/2)%6===0;
      const width=pier?.20:.072,mid=(height+base)/2;
      box(u,mid,-.137,width,height-base,.205,bronze,face,trim);
      box(u,mid,-.255,width*.68,height-base,.04,pier?bronze:edge,face,trim);
    }
    for(let i=1;i<=directory.length;i++){
      const y=i*storey;
      box(0,y-.2,-.045,w+.18,.4,.17,bronze,face,trim);
      box(0,y-.39,-.142,w+.2,.21,.079,edge,face,trim);
      box(0,y-.17,-.158,w+.32,.219,.109,stone,face,solid);
      box(0,y-.049,-.19,w+.4,.023,.12,satin,face,trim);
    }
    if(wall===walls[3]){
      for(let u=-20;u<3;u+=2){
        box(u,height/2,-.069,1.982,height,.012,edge,face,trim);
        for(const du of [-.92,-.83])box(u+du,height/2,-.104,.035,height,.074,bronze,face,trim);
      }
    }
  }
  box(0,directory.length*storey-.1,9,28,.2,42,stone,cornices,solid);
}

// Use the browser edition's perimeter, openings and bench footprints.
const quayBenches=[];
for(const side of [-1,1])for(let i=-15;i<26;i+=12){
  quayBenches.push({x:side*20.45,z:9-side*i,w:.32,d:1.06});
  if(i<20)quayBenches.push({x:side*i,z:9+side*26.45,w:1.06,d:.32});
}
function quayBlocked(x,z,radius=.52){
  const dx=Math.abs(x),dz=Math.abs(z-9);
  if(dx<13.4&&dz<20.4)return false;
  if(dx>23.2||dz>29.2)return true;
  for(const leaf of vaultLeaves)if(distanceSq(leaf,x,z)<radius*radius)return true;
  if(Math.abs(dz-21)<radius&&dx<=14+radius)return true;
  if(Math.abs(dx-14)<radius&&dz<=21+radius){
    const door=QUAY_DOORS[x<0?0:1];
    return z<door.start+radius||z>door.end-radius;
  }
  if(dx>19||dz>25)for(const seat of quayBenches)if(distanceSq(seat,x,z)<radius*radius)return true;
  return false;
}

// Snapshot architecture after all instance batches have been flushed. The
// occupied suite stays local; only visible neighbors get a temporary offset.
let quayViews;
function renderSoloOffice(dt){
  if(!quayViews){
    const shell=new T.Group();
    const entrance=entry.children.filter(child=>!suites.some(s=>s.sign===child));
    const hallBatches=scene.children.filter(child=>child.isInstancedMesh);
    // Let the opaque privacy screens reject hidden fragments before the
    // expensive furniture and workstation materials run, including upstairs.
    for(const part of [scene,upperBays,quayDoors])part.traverse(m=>{
      if(m.material?.map===etched.map)m.renderOrder=-1;
    });
    for(const part of [...walls,ceiling,liftFront,...entrance,...hallBatches,hallFloor,officeFloor]){
      const copy=part.clone();copy.visible=true;shell.add(copy);
    }
    for(const part of [cornices,upperBays,quayDoors])part.traverse(m=>m.castShadow=false);
    workstation.computeBoundingBox();
    const elevations=suites.map((suite,index)=>{
      const hall=index?shell.clone():shell;
      const bays=index===0?quayDoors:index===1?upperBays:upperBays.clone();
      hall.visible=false;scene.add(hall,bays);
      const distant=[];
      suite.area.traverse(mesh=>{
        if(mesh.isInstancedMesh&&(mesh.layers.isEnabled(1)||mesh.layers.isEnabled(2)))distant.push(mesh);
      });
      // Only compact fixed workstation bodies. Chairs, screens and the
      // simplified desk shadows are independent of this instance order.
      const batch=distant.find(mesh=>mesh.geometry===workstation);
      batch?.computeBoundingSphere(); // Keep bounds for the full set.
      const desks=Array.from({length:batch?.count??0},(_,i)=>{
        const matrix=new T.Matrix4();batch.getMatrixAt(i,matrix);
        return {matrix,box:workstation.boundingBox.clone().applyMatrix4(matrix).expandByScalar(.002)};
      });
      return {index,hall,bays,suite,distant,signHeight:suite.sign.position.y,batch,desks,slots:desks.slice()};
    });
    const active=[];
    quayViews={elevations,active,bounds:new T.Box3(),frustum:new T.Frustum(),projection:new T.Matrix4(),
      openings:[-.4,storey].map(y=>new T.Box3(new T.Vector3(8,y,12),new T.Vector3(13,y,stairStart)))};
    // Adjoining rooms must not cast several storeys of desk shadows into
    // the local suite. Restore them before the main colour pass continues.
    const drawShadows=renderer.shadowMap.render;
    const shadowView=new T.Camera();
    shadowView.layers.enable(2);
    renderer.shadowMap.render=function(lights,world,view){
      if(view!==camera)return drawShadows.call(this,lights,world,view);
      for(const {hall,suite} of active)hall.visible=suite.area.visible=suite.sign.visible=false;
      // As in the browser edition, write only depth and sample it directly.
      sun.shadow.map=sunTarget;
      const colour=renderer.state.buffers.color;
      colour.setMask(false);colour.setLocked(true);
      try{return drawShadows.call(this,lights,world,shadowView)}finally{
        colour.setLocked(false);colour.setMask(true);
        sun.shadow.map=sunSample;
        for(const {hall,suite} of active)hall.visible=suite.area.visible=suite.sign.visible=true;
      }
    };
  }
  const {elevations,active,frustum,projection,openings}=quayViews;
  const {x,z}=camera.position,outside=Math.abs(x)>=14||z<=-12||z>=30;
  cornices.visible=!overview;
  cornices.position.y=-level*storey;
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(const elevation of elevations){
    const {index,hall,bays,suite,distant,signHeight}=elevation,side=index-level;
    hall.position.y=bays.position.y=side*storey;
    bays.visible=!overview&&index===level;
    if(!side||overview||lift.riding)continue;
    if(!outside&&(Math.abs(side)!==1||!frustum.intersectsBox(openings[side>0?1:0])))continue;
    active.push(elevation);
    hall.visible=bays.visible=suite.area.visible=suite.sign.visible=true;
    suite.area.position.y=hall.position.y;suite.sign.position.y=signHeight+hall.position.y;
    if(outside)for(const mesh of distant)mesh.layers.set(mesh.layers.isEnabled(1)?2:1);
  }
  try{
    for(const {suite,batch,desks,slots} of elevations){
      if(!batch||!suite.area.visible||!camera.layers.test(batch.layers))continue;
      let count=0,changed=false;
      for(const desk of desks){
        if(!frustum.intersectsBox(quayViews.bounds.copy(desk.box).translate(suite.area.position)))continue;
        // Fixed desks keep their matrices even in slots beyond the draw count.
        if(slots[count]!==desk){
          slots[count]=desk;batch.setMatrixAt(count,desk.matrix);changed=true;
        }
        count++;
      }
      batch.count=count;
      if(changed)batch.instanceMatrix.needsUpdate=true;
    }
    visitors.update(dt);
    renderer.render(scene,camera);
  }finally{
    for(const {hall,bays,suite,distant,signHeight} of active){
      if(outside)for(const mesh of distant)mesh.layers.set(mesh.layers.isEnabled(1)?2:1);
      hall.visible=bays.visible=suite.area.visible=suite.sign.visible=false;
      suite.area.position.y=0;suite.sign.position.y=signHeight;
    }
    active.length=0;
  }
}
