const QUAY_DOORS=[{x:-14,start:16,end:28},{x:14,start:20,end:28}];
const quayDoors=new T.Group(),upperBays=new T.Group(),cornices=new T.Group();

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
  instance(wall,plane,facadeGlass,centre,(top+bottom)/2,0,width,top-bottom,1,white);
  box(centre,(4.13+top)/2,0,width,4.13-top,.10,bronze,wall,trim);
  for(let x=centre-width/2+1;x<centre+width/2;x+=2){
    for(const y of [.94,1.77])instance(wall,plane,frit,x,y,.008,1.88,.059,1,white);
  }
}

function fitQuay(curtain){
  const satin=brass.clone().lerp(stone,.44),seal=new T.Color(0x211c18),edge=new T.Color(0x376964);
  const leaf=new T.MeshBasicMaterial({color:0x95b8b6,transparent:true,opacity:.24,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  const sill=plane.clone().rotateX(-PI/2),inlay=trim.clone();
  inlay.polygonOffset=true;inlay.polygonOffsetUnits=-2;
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
    instance(wall,plane,facadeGlass,centre,3.77,0,width,.46,1,white);
    rail(centre,4.065,0,width,.13,.1,bronze);
    for(let z=start+2;z<end;z+=2)rail(side*z,3.77,0,.048,.46,.08,bronze);

    // Telescopic leaves park outside the clear opening on both banks.
    const count=Math.ceil(width/3),span=width+4;
    rail(centre,3.47,.14,span,.14,.46,bronze);
    for(const v of [-.093,.373])rail(centre,3.436,v,span,.016,.01,satin);
    let previous=-.09;
    for(let i=0;i<count;i++){
      const v=.096+i*.068;
      instance(wall,sill,inlay,centre,0,(previous+v-.01)/2,span,1,v-.01-previous,satin);
      instance(wall,sill,inlay,centre,0,v,span,1,.02,seal);
      previous=v+.01;
      rail(centre,3.404,v,span,.008,.043,seal);
      for(const dir of [-1,1]){
        const w=width/(2*count)+.035;
        const lead=centre+dir*(width/2+.04+(count-1-i)*.121),u=lead+dir*w/2;
        instance(wall,plane,leaf,u,1.7,v,w,3.32,1,white);
        for(const y of [.94,1.77])instance(wall,plane,frit,u,y,v+.006,w-.11,.052,1,white);
        for(const y of [.055,3.354])rail(u,y,v,w,.082,.05,bronze);
        for(const post of [lead,lead+dir*w]){
          rail(post,1.7,v,.043,3.386,.054,edge);
          rail(post,1.7,v,.025,3.386,.06,satin);
        }
        if(i===count-1){
          const pull=lead+dir*.108;
          for(const y of [.82,1.55])rail(pull,y,v+.046,.032,.035,.092,bronze);
          instance(wall,cylinder,trim,pull,1.185,v+.092,.036,.93,.036,satin);
        }
      }
    }
    instance(wall,sill,inlay,centre,0,(previous+.37)/2,span,1,.37-previous,satin);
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
function renderSoloOffice(){
  if(!quayViews){
    const shell=new T.Group();
    const entrance=entry.children.filter(child=>!suites.some(s=>s.sign===child));
    const hallBatches=scene.children.filter(child=>child.isInstancedMesh);
    for(const part of [...walls,ceiling,liftFront,...entrance,...hallBatches,hallFloor,officeFloor]){
      const copy=part.clone();copy.visible=true;shell.add(copy);
    }
    for(const part of [cornices,upperBays,quayDoors])part.traverse(m=>m.castShadow=false);
    const elevations=suites.map((suite,index)=>{
      const hall=index?shell.clone():shell;
      const bays=index===0?quayDoors:index===1?upperBays:upperBays.clone();
      hall.visible=false;scene.add(hall,bays);
      const distant=[];
      suite.area.traverse(mesh=>{
        if(mesh.isInstancedMesh&&(mesh.layers.isEnabled(1)||mesh.layers.isEnabled(2)))distant.push(mesh);
      });
      return {index,hall,bays,suite,distant,signHeight:suite.sign.position.y};
    });
    const active=[];
    quayViews={elevations,active,frustum:new T.Frustum(),projection:new T.Matrix4(),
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
  try{renderer.render(scene,camera)}finally{
    for(const {hall,bays,suite,distant,signHeight} of active){
      if(outside)for(const mesh of distant)mesh.layers.set(mesh.layers.isEnabled(1)?2:1);
      hall.visible=bays.visible=suite.area.visible=suite.sign.visible=false;
      suite.area.position.y=0;suite.sign.position.y=signHeight;
    }
    active.length=0;
  }
}
