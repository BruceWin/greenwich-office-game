const T=THREE,{clamp,damp}=T.MathUtils;
function unpack(packed){
  return new Response(new Blob([Uint8Array.from(atob(packed),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip')));
}
for(const frames of [patrol,pressClip.frames,turnClip.frames,arrivalClip.frames,braceClip.frames]){
  const tracks=frames.splice(0),count=tracks[0].length/16;
  for(let i=0;i<count;i++)frames.push(tracks.map(track=>track&&new Array(16)));
  tracks.forEach((track,part)=>{
    if(!track)return;
    for(let k=0;k<16;k++){
      let delta=0,value=0;
      for(let i=0;i<count;i++){
        delta+=track[k*count+i];value+=delta;
        frames[i][part][k]=value/1e8;
      }
    }
  });
}
const kestrel=await meshes(packed),bryce=await meshes(homeModel);
const field=await meshes(fieldModel);
// mesh_pack.py leaves the identical palms and finger segments empty.
for(let id=0;id<60;id++)if(id===15||id===16||id>=30)field[id]=bryce[id];
const actors=[kestrel,bryce,field];
let geometry=kestrel,isBryce=false;
const walls=[],occluders=[],suites=[],haze=scene.fog,ceiling=new T.Group(),sky=new T.Group(),marker=new T.Group();
let blockers=[],desks=[],area=scene,floorMirror;
const colour=k=>{
  const c=new T.Color(PALETTE[k]);
  return c.lerp(new T.Color().setScalar(.2126*c.r+.7152*c.g+.0722*c.b),.32);
},light=(k,t)=>colour(k).lerp(new T.Color(0xffffff),t),dark=(k,t)=>colour(k).multiplyScalar(t);
const ink=dark('muted',.12),graphite=dark('muted',.38),metal=light('muted',.28),plaster=light('yellow',.94),oak=dark('orange',.52);
haze.color.copy(light('muted',.65));
function block(x,z,w,d,top){blockers.push({x,z,w:w/2,d:d/2,top})}
const ledClearance=1.54;
function clearance(x,z){
  // The crown is 2.26 m high. Allow for the visor ahead of the root when
  // crossing under the lower LED housings on the 5 × 3 m grid.
  const dx=x-clamp(Math.round(x/5),-2,2)*5,dz=z-clamp(Math.round(z/3),-3,3)*3;
  return dx*dx+dz*dz<1.08**2?ledClearance:1.68;
}
function distanceSq(b,x,z){
  const dx=Math.max(0,Math.abs(x-b.x)-b.w),dz=Math.max(0,Math.abs(z-b.z)-b.d);
  return dx*dx+dz*dz;
}
function blocked(x,z){
  const p=player.position;
  if(Math.abs(x)>13.42||z< -11.4||z>29.45||p.y>clearance(x,z))return true;
  if(z>11.4&&hallBlocked(x,z))return true;
  for(const b of blockers){
    if(b.top<=p.y)continue;
    const r=p.y===0?.46:b.top-p.y>1?.4:b.top-p.y>.35?.3:.215,d=distanceSq(b,x,z);
    // On stepping down the shoulder may already be inside the walking
    // margin. Allow movement out or along that face, never further in.
    if(d<r*r&&d<distanceSq(b,p.x,p.z))return true;
  }
  return false;
}
function supportHeight(x,y,z){
  let top=0;
  for(const b of blockers)if(b.top<=y&&b.top>top&&distanceSq(b,x,z)<.135**2)top=b.top;
  return top;
}
function canvas(w,h,paint){
  const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}
function put(parent,g,mat,x,y,z,angle=0){const m=new T.Mesh(g,mat);m.position.set(x,y,z);m.rotation.y=angle;parent.add(m);return m}
const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,14);
const batches=new Map(),scratch=new T.Object3D();
function instance(parent,g,mat,x,y,z,w,h,d,colour,yaw=0,roll=0){
  const key=parent.id+':'+g.id+':'+mat.id;
  if(!batches.has(key))batches.set(key,{parent,g,mat,items:[]});
  scratch.rotation.set(0,yaw,roll,'YXZ');scratch.position.set(x,y,z);scratch.scale.set(w,h,d);scratch.updateMatrix();
  batches.get(key).items.push([scratch.matrix.clone(),colour]);
}
const solid=new T.MeshStandardMaterial({roughness:.77}),white=new T.Color(0xffffff);
function box(x,y,z,w,h,d,c,parent=area,mat=solid){instance(parent,cube,mat,x,y,z,w,h,d,c)}
function tube(x,y,z,w,h,c){instance(area,cylinder,solid,x,y,z,w,h,w,c)}
function cutaway(x,z,r){const obj=new T.Group();obj.position.set(x,0,z);obj.userData.width=r;area.add(obj);occluders.push(obj);return obj}
function workstationScreen(index){
  // Reproduce the old editor's variable-length rows in the random stream.
  // Even an early line break affects the chair placements that follow.
  for(let row=0;row<16;row++){
    random();
    for(let x=121+Math.round(random()*3)*12;x<455;){
      x+=random()*68+22;random();if(random()<.18)break;
    }
  }
  return canvas(512,288,(c,w,h)=>{
    function rect(t,x,y,a,b){c.fillStyle=t;c.fillRect(x,y,a,b)}
    function shape(d,fill,stroke,width=1){
      const p=new Path2D(d);
      if(fill){c.fillStyle=fill;c.fill(p)}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
    }
    function dot(t,x,y,r){c.fillStyle=t;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill()}
    if(index===1){
      // Long section on tracing paper, with the maquette's open stair and lift.
      const cut='#303a3c',brick='#ac5032',rule='#998d76';
      rect('#f4ecda',0,0,w,h);
      rect('#b7d4ce',99,52,346,180);
      for(let x=104;x<400;x+=18)rect('#779c99',x,52,1,180);
      rect('#f8f2e4',120,52,145,180);
      rect('#c0985b',399,52,46,180);
      for(const x of [99,171,252,396,443]){
        rect(rule,x,22,1,234);rect(cut,x,52,5,180);
        shape(`M${x-4} 36l8 -8`,null,cut,2);
      }
      rect(rule,85,32,376,1);
      for(let y=232;y>52;y-=45){
        rect('#625448',408,y-32,28,32);rect('#ebc887',411,y-29,22,29);rect(cut,421,y-29,2,29);
        rect(cut,89,y,194,6);rect(cut,377,y,79,6);
        rect(y===187?brick:cut,131,y-14,28,4);
        for(const x of [134,153])rect(cut,x,y-10,2,10);
        if(y===232)continue;
        for(const x of [186,225]){
          rect(y===187?brick:cut,x,y-17,17,17);rect('#ae8660',x-3,y-20,23,4);
        }
        shape(`M280 ${y+45}l97 -45M280 ${y+30}l97 -45`,null,brick,2);
        for(let i=0;i<12;i++)rect(brick,280+i*8,y+41-i*3.75,9,5);
      }
      for(const x of [188,227]){rect(cut,x,216,14,16);rect(brick,x+3,204,8,12);dot(cut,x+7,200,4)}
      rect(cut,86,45,374,9);rect(cut,34,232,447,3);
      dot('#99ab83',58,181,24);shape('M58 232V173M58 197l-13 -15M58 188l12 -12',null,cut,3);
      return;
    }
    if(index===2){
      // Pin joints and tendon runs of the hand on the test bed.
      const blue='#102c48',ice='#c5f2fd',pin='#ffbd61';
      rect(blue,0,0,w,h);
      for(let i=0;i<w;i+=24){rect('#214463',i,0,1,h);rect('#214463',0,i,w,1)}
      shape('M151 170A138 138 0 0 1 347 45M385 46A160 160 0 0 1 421 235M37 201L482 122',null,'#5688a1',2);
      shape('M42 167L110 148L231 90L268 105L277 195L237 232L130 236L64 253Z','#214c69',ice,4);
      shape('M82 157L103 242M98 153L119 238M137 167L219 125L236 204L154 212Z',blue,ice,3);
      c.lineCap=c.lineJoin='round';
      for(const joints of [
        [[131,168],[142,102],[179,57],[211,35]],
        [[235,105],[309,72],[362,55],[402,50]],
        [[254,139],[344,117],[404,108],[452,108]],
        [[256,175],[339,170],[393,171],[431,178]],
        [[238,211],[303,220],[343,230],[374,241]]
      ]){
        const path='M'+joints.join('L');
        shape(path,null,ice,24);shape(path,null,blue,17);
        shape('M123 199L'+joints.join('L'),null,pin,3);
        for(const [x,y] of joints.slice(0,-1)){dot(pin,x,y,10);dot(blue,x,y,5)}
      }
      return;
    }
    if(index===3){
      // Greenwich reach, looking past the dome towards Canary Wharf.
      const sky=c.createLinearGradient(0,0,0,180);
      sky.addColorStop(0,'#779ba4');sky.addColorStop(1,'#fcd7ab');rect(sky,0,0,w,180);
      dot('#fff1c6',257,109,30);
      for(let x=0;x<w;x+=13)rect('#999b94',x,146+12*sin(x),14,46);
      for(const [x,y,b] of [[0,118,47],[37,85,25],[68,105,35],[86,54,38],[130,95,25],[162,74,19],[184,124,33]]){
        rect('#405e69',x,y,b,180-y);rect('#718386',x+b*.7,y,b*.3,180-y);
        for(let i=y+6;i<165;i+=8)rect('#91a2a1',x,i,b*.7,1);
      }
      shape('M86 54L105 31L124 54Z','#405e69');
      shape('M286 177Q386 88 493 177Z','#fff2d9');
      for(let i=-2;i<=2;i++){
        const x=388+i*35,y=99+i*i*5;
        shape(`M${x-29} 176L${x+i*7} ${y}L${x+29} 176`,null,'#fff3ce',2);
        shape(`M${x} 176L${x+i*7} ${y-9}`,null,'#ac652d',4);
      }
      rect('#324a50',0,174,w,10);rect('#47767c',0,184,w,104);
      for(let i=0;i<90;i++){
        const x=(i*179+i*i*13)%w;
        rect(Math.abs(x-237)<36?'#ffd99c':x<184?'#345760':'#91b5b1',x,185+i,17+i%39,2);
      }
      shape('M-5 249L159 232H223L208 242Z','#daede1');
      shape('M140 232H223L210 242H154Z','#203b47');rect('#fff4d8',159,221,47,11);rect('#345760',164,224,39,5);
      return;
    }
    const text=light('muted',.78),fn=light('blue',.24),keyword=light('magenta',.2),value=light('yellow',.25),prompt=light('green',.28);
    function line(x,y,...runs){
      for(const [word,tint=text] of runs){
        c.fillStyle=tint.getStyle();c.fillText(word,x,y);x+=c.measureText(word).width;
      }
    }
    c.fillStyle=dark('muted',.06).getStyle();c.fillRect(0,0,w,h);
    c.fillStyle=dark('muted',.22).getStyle();c.fillRect(0,0,w,181);
    c.fillStyle=ink.getStyle();c.fillRect(165,0,w-165,34);
    c.fillStyle=fn.getStyle();c.fillRect(0,0,165,3);
    c.font='bold 21px monospace';line(16,26,['JS  ',value],['walk.js']);
    c.fillStyle=graphite.getStyle();c.fillRect(0,139,w,34);
    c.font='bold 26px monospace';
    for(let i=1;i<=4;i++)line(16,34+i*33,[String(i),metal]);
    line(54,67,['function ',keyword],['walk',fn],['(steps) {']);
    line(54,100,['  return ',keyword],['steps * '],['0.72',value]);
    line(54,133,['}']);
    line(54,166,['console.'],['log',fn],['('],['walk',fn],['('],['4',value],['))']);
    c.fillStyle=metal.getStyle();c.fillRect(0,181,w,2);
    line(16,214,['❯ ',prompt],['node walk.js']);
    line(16,245,['2.88',value]);
    line(16,276,['❯',prompt]);c.fillStyle=text.getStyle();c.fillRect(48,255,13,23);
  });
}
function setDeskGlow(desk,glow){
  desk.glow=glow;
  desk.screen.material.color.setScalar(.606*glow);
  desk.light.intensity=.65*glow;
  desk.light.visible=glow>.002;
}
function architecture(){
  // A small reflection panorama gives the tinted visor a window line even
  // when the free camera is orbiting under the suspended lights.
  const pano=canvas(512,256,(c,w,h)=>{
    c.fillStyle=graphite.getStyle();c.fillRect(0,0,w,h);
    for(let i=0;i<12;i++){c.fillStyle=light(i<6?'blue':'orange',.73).getStyle();c.fillRect(i*43,86,38,37);c.fillRect(i*43+9,46,20,5)}
  });pano.mapping=T.EquirectangularReflectionMapping;scene.environment=pano;
  const fill=new T.DirectionalLight(light('cyan',.5),1.22);fill.position.set(5,4,7);scene.add(fill);
  const marble=canvas(1024,1024,(c,w,h)=>{
    c.fillStyle=light('muted',.48).getStyle();c.fillRect(0,0,w,h);
    for(let y=0;y<2;y++)for(let x=0;x<2;x++){
      c.save();c.beginPath();c.rect(x*512+2,y*512+2,508,508);c.clip();
      c.fillStyle=light('yellow',.88+random()*.045).getStyle();c.fillRect(x*512,y*512,512,512);
      for(let j=0;j<13;j++){
        const start=random()*900-200,phase=random()*6,curve=random()*38+12;
        for(const [width,alpha] of [[15,.025],[5,.035],[.8,.12]]){
          c.beginPath();c.lineWidth=width;c.strokeStyle=colour('muted').getStyle();c.globalAlpha=alpha;
          for(let k=-20;k<540;k+=7){const px=x*512+k,py=y*512+start+k*.55+sin(k*.013+phase)*curve+sin(k*.047+phase)*5;k===-20?c.moveTo(px,py):c.lineTo(px,py)}c.stroke();
        }
      }
      c.restore();c.globalAlpha=1;
    }
  });marble.wrapS=marble.wrapT=T.RepeatWrapping;marble.repeat.set(7,6);
  const floor=put(scene,plane,new T.MeshPhysicalMaterial({map:marble,color:white.clone().multiplyScalar(.59),roughness:.22,clearcoat:.85,clearcoatRoughness:.18,envMapIntensity:.45}),0,0,0);
  floor.name='Polished marble · 2 m tiles';floor.rotation.x=-PI/2;floor.scale.set(28,24,1);floor.receiveShadow=true;
  floorMirror={mesh:floor,target:new T.WebGLRenderTarget(512,320),camera:new T.PerspectiveCamera(),matrix:new T.Matrix4(),direction:new T.Vector3(),targetPoint:new T.Vector3(),strength:{value:1}};
  floor.material.onBeforeCompile=shader=>{
    shader.uniforms.floorReflection={value:floorMirror.target.texture};shader.uniforms.floorProjection={value:floorMirror.matrix};shader.uniforms.floorStrength=floorMirror.strength;
    shader.vertexShader='uniform mat4 floorProjection; varying vec4 floorCoord;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nfloorCoord=floorProjection*modelMatrix*vec4(position,1.);');
    shader.fragmentShader='uniform sampler2D floorReflection; uniform float floorStrength; varying vec4 floorCoord;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','vec3 reflected=texture2DProj(floorReflection,floorCoord).rgb;\nfloat sheen=floorStrength*(.12+.24*pow(1.-abs(dot(normal,geometryViewDir)),3.));\noutgoingLight=mix(outgoingLight,reflected,sheen);\n#include <opaque_fragment>');
  };
  scene.add(ceiling,sky,marker);
  greenwich();
  // Backlit screen cloth. Mip-filter irregular yarns, not a repeating mesh.
  const screenCloth=canvas(1024,160,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#95999a');g.addColorStop(.24,'#deddd6');
    g.addColorStop(.92,'#e9e7df');g.addColorStop(1,'#c7c6bf');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<w+h;i++){
      c.fillStyle=`rgba(77,71,60,${.045+.044*sin(i*i)})`;
      if(i<w)c.fillRect(i,0,1,h);else c.fillRect(0,i-w,w,1);
    }
    c.fillStyle='#88877866';c.fillRect(0,0,3,h);c.fillRect(w-3,0,3,h);
  });
  const screenMat=new T.MeshBasicMaterial({map:screenCloth,transparent:true,opacity:.78,depthWrite:false});
  for(let side=0;side<4;side++){
    const a=side*PI/2,w=side%2?24:28,d=side%2?14:12;
    const wall=new T.Group();wall.rotation.y=a;wall.position.set(-sin(a)*d,0,-cos(a)*d);scene.add(wall);walls.push(wall);
    wall.userData={inward:new T.Vector3(sin(a),0,cos(a)),extent:d};
    if(side===2){
      wall.position.z=wall.userData.extent=30;
      continue;
    }
    if(side<2){
      box(0,.34,0,w,.68,.15,plaster,wall);box(0,.7,0,w,.06,.36,metal,wall);
      for(let j=0;j<=w/2;j++)box(-w/2+2*j,2.3,0,.068,3.25,.12,graphite,wall);
      for(const y of [1.08,3.33,3.92])box(0,y,0,w,.055,.11,graphite,wall);
      for(let j=0;j<w/4;j++){
        const x=-w/2+2+4*j,h=.34+random()*.47;
        instance(wall,plane,screenMat,x,4-h/2,.078,3.92,h,1,white);
        box(x,3.967,.099,3.96,.066,.072,metal,wall);
        box(x,4-h,.08,3.93,.032,.023,metal,wall);
      }
    }else{
      box(0,2,0,w,4,.12,plaster,wall);box(0,.085,.07,w,.17,.055,graphite,wall);
      for(let j=-w/2+1;j<w/2;j+=4)box(j,2,.068,.026,4,.01,metal,wall);
      for(let i=-78;i<79;i++)box(i*.08,2,.09,.06,4,.07,i%2?oak:dark('orange',.38),wall);
    }
  }
  box(0,4.06,0,28,.1,24,plaster,ceiling);
  for(let i=-12;i<=12;i+=2)box(0,4,i,28,.045,.035,metal,ceiling);
  for(let i=-14;i<=14;i+=2)box(i,4,0,.035,.045,24,metal,ceiling);
  // Turn the champagne edge back to a short suspension collar. The lowest
  // lip stays at 3.834 m, with the opal face just inside it.
  const rim=new T.LatheGeometry([[.59,0],[.618,0],[.66,.028],[.66,.0685],[.12,.0685],[.12,.176]]
    .map(([r,y])=>new T.Vector2(r,y)),40);
  const champagne=brass.clone().lerp(stone,.45),face=new T.CircleGeometry(.60,40).rotateX(PI/2);
  const opal=new T.MeshBasicMaterial({map:canvas(256,256,c=>{
    const g=c.createRadialGradient(128,128,0,128,128,128);
    for(const [p,tint] of [[0,white],[.74,stone],[.76,brass],[.78,bronze],[.84,bronze],[.855,lamp.color],[.91,white],[1,white]])
      g.addColorStop(p,tint.getStyle());
    c.fillStyle=g;c.fillRect(0,0,256,256);
  })});
  // Feather the uplight on the plaster behind the existing grid.
  const pool=plane.clone().rotateX(PI/2);
  const wash=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:canvas(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#fff9eacd');g.addColorStop(.46,'#fff4d982');g.addColorStop(1,'#fff4d900');
    c.fillStyle=g;c.fillRect(0,0,64,64);
  })});
  for(let z=-9;z<=9;z+=3)for(let x=-10;x<=10;x+=5){
    instance(ceiling,rim,trim,x,3.834,z,1,1,1,champagne);
    instance(ceiling,face,opal,x,3.835,z,1,1,1,white);
    instance(ceiling,pool,wash,x,4.006,z,2.8,1,2.8,white);
  }
  const ring=put(marker,new T.RingGeometry(.68,.84,40),new T.MeshBasicMaterial({color:white}),0,0,0);ring.rotation.x=-PI/2;
  const pip=put(marker,new T.CircleGeometry(.62,36),new T.MeshBasicMaterial({color:colour('orange')}),0,.005,0);pip.rotation.x=-PI/2;
}

function furnish(){
  architecture();
  buildHall();
  const shared=blockers;
  for(const [index,info] of directory.entries()){
    area=new T.Group();area.name=info.name;scene.add(area);
    blockers=shared.slice();desks=[];
    suites.push({area,blockers,desks});
    furnishSuite(area,index);
  }
  area=scene;
}
function furnishSuite(scene,index){
  const deskMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.67}),screen=workstationScreen(index);
  // Detail layer 1 is for direct viewing. The reflected camera and its
  // shadow pass use layer 2 silhouettes instead of 24 sets of keycaps, etc.
  camera.layers.enable(1);
  const silhouettes=new T.Group(),needle=new T.BufferGeometry();
  scene.add(silhouettes);
  const green=dark('green',.37),tuft=new T.IcosahedronGeometry(.5),pot=new T.CylinderGeometry(.32,.25,.46,24);
  // One outward-facing areole: a woolly centre and five splayed, tapered spines.
  const fan=[],straw=new T.MeshStandardMaterial({side:T.DoubleSide}),gold=new T.Color(PALETTE.yellow).lerp(white,.17);
  for(let i=0;i<5;i++){
    const a=i*PI*.4,c=cos(a),s=sin(a),r=i%2?.68:1;
    fan.push(.25,0,0, 0,.28*c,.28*s, 0,.28*cos(a+PI*.4),.28*sin(a+PI*.4),
      .12,.15*c-.06*s,.15*s+.06*c, .12,.15*c+.06*s,.15*s-.06*c, .65,r*c,r*s);
  }
  needle.setAttribute('position',new T.Float32BufferAttribute(fan,3));needle.computeVertexNormals();
  const barrel=new T.SphereGeometry(.5,64,14),crown=new T.SphereGeometry(.5,12,5),column=new T.CapsuleGeometry(.5,4,4,36),padShape=new T.SphereGeometry(.5,16,10);
  // Four samples per rib. Shade the folds and brighten the new growth at the tips.
  for(const [shape,ribs,depth] of [[barrel,16,.072],[column,9,.1],[padShape,0,0]]){
    const p=shape.attributes.position;
    const tones=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),t=.5+y/(shape===column?5:1),fold=cos(atan2(z,x)*ribs);
      const r=(1+depth*fold)*(shape===barrel?1+.32*y*y:shape===padShape?1+.38*y:1);
      p.setXYZ(i,x*r,y,z*(shape===padShape?1:r));
      const value=(.53+.52*t)*(.8+.2*fold);
      tones.push(value*(.73+.52*t*t),value,value*(1-.32*t));
    }
    shape.setAttribute('color',new T.Float32BufferAttribute(tones,3));
    shape.computeVertexNormals();
  }
  const cactusGreen=new T.Color(PALETTE.green).multiplyScalar(.76),blueGreen=new T.Color(PALETTE.cyan).lerp(cactusGreen,.28);
  // Project staggered glochids onto both faces of each paddle, without a mesh per dot.
  const padSkin=new T.MeshStandardMaterial({vertexColors:true,map:canvas(256,384,(c,w,h)=>{
    const skin=c.createLinearGradient(0,0,0,h);
    skin.addColorStop(0,cactusGreen.getStyle());skin.addColorStop(1,cactusGreen.clone().lerp(blueGreen,.56).getStyle());
    c.fillStyle=skin;c.fillRect(0,0,w,h);
    for(let row=0;row<10;row++)for(let col=0;col<7;col++){
      const x=10+col*37+row%2*18,y=19+row*38+3*sin(col*3+row),r=4+sin(row*5+col*2);
      c.fillStyle=green.getStyle();c.beginPath();c.ellipse(x,y+2,r+1,r+3,0,0,2*PI);c.fill();
      c.fillStyle=gold.getStyle();c.beginPath();c.arc(x,y,r,0,2*PI);c.fill();
      c.fillStyle=white.getStyle();c.fillRect(x-1,y-r,2,r);
    }
  })});
  const {position,uv}=padShape.attributes;
  for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)*.96,.5+position.getY(i));
  let plantNumber=0;
  function plant(x,z,size){
    const kind=plantNumber++%3,scale=size*.7;
    block(x,z,.66,.66,.53+[.61,1.55,1.01][kind]*scale);
    instance(scene,pot,solid,x,.23,z,1,1,1,kind===1?light('orange',.28):plaster);
    tube(x,.474,z,.65,.045,kind===1?dark('orange',.55):light('yellow',.78));tube(x,.499,z,.585,.018,dark('orange',.14));
    for(let i=0;i<32;i++){const a=i*2.4,r=.25*Math.sqrt(random());instance(scene,tuft,solid,x+cos(a)*r,.516,z+sin(a)*r,.025,.016,.022,light('yellow',.28+random()*.25))}
    if(kind===0){
      const w=.55*scale,h=.64*scale,base=.51;
      instance(scene,barrel,deskMat,x,base+h*.43,z,w,h,w,cactusGreen);
      const ridge=barrel.attributes.position;
      for(let rib=0;rib<16;rib++)for(let j=1;j<=11;j++){
        const i=j*(barrel.parameters.widthSegments+1)+4*rib,a=atan2(ridge.getZ(i),ridge.getX(i)),l=scale*(.034+.005*sin(7*j+rib));
        instance(scene,needle,straw,x+w*ridge.getX(i),base+h*(.43+ridge.getY(i)),z+w*ridge.getZ(i),l,l,l,gold,-a,PI/2-j*PI/14);
      }
      instance(scene,crown,solid,x,base+h*.92,z,w*.21,h*.042,w*.21,gold);
    }else if(kind===1){
      for(const [dx,dz,h,w] of [[0,0,1.55,.26],[-.17,.1,.82,.2],[.17,.08,1.06,.19]]){
        const px=x+dx*scale,pz=z+dz*scale,height=h*scale,width=w*scale;
        const lean=-dx*.52,c=cos(lean),s=sin(lean),base=.51-height*.04;
        instance(scene,column,deskMat,px-s*height/2,base+c*height/2,pz,width,height/5,width,blueGreen.clone().multiplyScalar(.9+random()*.2),0,lean);
        // Stagger rows along the shaft, then follow the 45° ring of the cap.
        for(let rib=0;rib<9;rib++)for(let j=0;j<12;j++){
          const a=rib*PI*2/9,b=j===11?PI/4:0,l=.017*scale,r=width*.55*cos(b);
          const y=height*(b?.9+.1*sin(b):.12+j*.076+.016*sin(4*rib));
          instance(scene,needle,straw,px+c*cos(a)*r-s*y,base+c*y+s*cos(a)*r,pz+sin(a)*r,l,l,l,gold,-a,b+lean*cos(a));
        }
      }
    }else{
      for(const [dx,dy,w,h,tilt] of [[0,.21,.27,.48,0],[-.16,.56,.25,.39,.46],[.15,.59,.23,.43,-.42],[-.26,.81,.19,.29,.18],[.25,.87,.18,.27,-.25]]){
        const px=x+dx*scale,py=.51+dy*scale,width=w*scale,height=h*scale;
        instance(scene,padShape,padSkin,px,py,z,width,height,.085*scale,white.clone().multiplyScalar(.73+.34*dy),0,tilt);
      }
    }
  }
  function chair(x,z,dir){
    block(x,z,.58,.52,.553);
    block(x,z+.28*dir,.51,.15,1.305);
    for(const sign of [-1,1])block(x+sign*.29,z,.06,.28,.724);
  }
  function station(x,z,angle){
    const c=cos(angle),s=sin(angle);
    instance(scene,geometry[13],deskMat,x,0,z,1,1,1,white,angle);
    box(x-.39*c,.75,z,1.38,.057,.65,oak,silhouettes);
    for(const leg of [-1.015,.221])for(const dz of [-.245,.245])box(x+leg*c,.36,z+dz,.044,.72,.044,graphite,silhouettes);
    box(x+.743*c,.44,z,.782,.87,.58,oak,silhouettes);
    box(x+.706*c,1.126,z-.068*c,.2,.493,.49,ink,silhouettes);
    box(x-.355*c,1.216,z-.128*c,.727,.431,.059,ink,silhouettes);
    const shift=random()*.16;
    instance(scene,geometry[14],deskMat,x+s*shift,0,z+c*shift,1,1,1,white,angle);
    const display=put(scene,plane,new T.MeshBasicMaterial({map:screen}),x-.355*c-.096*s,1.223,z+.355*s-.096*c,angle);
    display.scale.set(.696,.381,1);
    const number=desks.length+1;
    const paper=canvas(420,594,(c,w,h)=>{
      c.fillStyle=light('yellow',.98).getStyle();c.fillRect(0,0,w,h);
      c.fillStyle=ink.getStyle();c.textAlign='center';c.textBaseline='middle';c.font='500 220px sans-serif';c.fillText(String(number),w/2,h*.52);
    });
    // The divider face is 382.5 mm behind the desk origin. Clear the
    // middle pillar and leave the top edge below the partition trim.
    const sheet=put(scene,plane,new T.MeshStandardMaterial({map:paper,roughness:.86}),x+.38*c,1.22,z-.38*c,angle);
    sheet.name='Taped A4 · '+number;sheet.scale.set(.21,.297,1);
    sheet.layers.set(1);
    for(const y of [1.072,1.368])box(x+.38*c,y,z-.378*c,.086,.027,.002,light('yellow',.64));
    // A short, forward/downward cone cannot illuminate the next desk or
    // shine through the divider into the opposite workstation.
    const glow=new T.SpotLight(light('muted',.82),0,1.1,.9,1,2);
    glow.position.set(display.position.x+s*.045,1.24,display.position.z+c*.045);
    glow.target.position.set(display.position.x+s*.38,.78,display.position.z+c*.38);
    scene.add(glow,glow.target);
    const desk={number,sheet,screen:display,light:glow,awake:false,glow:0,origin:new T.Vector3(x,0,z),angle,
      x:x+.623*c+.196*s,z:z-.623*s+.196*c,nx:s,nz:c};
    desks.push(desk);setDeskGlow(desk,0);
    // The two row directions are 0 and π. Keep the desktop, drawers,
    // screen, webcam and tower distinct so there is room to stand between.
    block(x-.39*c,z,1.38,.65,.779);
    block(x+.743*c,z,.814,.62,.879);
    block(x-.355*c,z-.128*c,.727,.065,1.432);
    block(x-.355*c,z-.11*c,.126,.067,1.526);
    block(x+.706*c,z-.058*c,.21,.512,1.373);
    chair(x-.36*c,z+c*(.765+shift),c);
  }
  // Keep the four structural columns on every level. The upper floors
  // trade whole banks of workstations for project and meeting spaces.
  const {rows,accent}=directory[index];
  // Broken twill, with a local yarn pattern so the chair positions don't change.
  const weave=canvas(128,64,(c,w,h)=>{
    c.fillStyle='#cecece';c.fillRect(0,0,w,h);
    for(let v=0;v<h;v++)for(let u=0;u<w;u+=2){
      const warp=(v+(u%32<16?u:-u)/2)&2;
      c.fillStyle=sin(u*71+v*113+u*v*13)>0?'#fff':'#999';
      c.fillRect(u,v,warp?1:2,warp?2:1);
    }
  });
  weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(6,6);
  const wool=new T.MeshStandardMaterial({map:weave,roughness:.96});
  const felt=accent.clone().lerp(stone,.09),alloy=metal.clone().lerp(stone,.49),shell=stone.clone().lerp(white,.31);
  for(let i=0;i<4;i++){
    const dir=i%2?1:-1,x=dir*5.58,z=i<2?3.43:-3.43;
    const panel=cutaway(x,z,.48);
    // Four folded casings around a recessed spline, all in the same cutaway.
    box(0,2,0,.44,4,.46,graphite,panel);
    box(0,2.035,0,.45,3.85,.025,alloy,panel);
    box(0,2.035,0,.025,3.85,.47,alloy,panel);
    for(const a of [-1,1])for(const b of [-1,1])box(a*.126,2.035,b*.131,.208,3.85,.218,shell,panel);
    box(0,.045,0,.455,.09,.475,alloy,panel);block(x,z,.46,.48,4);
    if(!rows.includes(i)){
      projectBay(x,z,index,plant);
      continue;
    }
    for(let n=-1;n<=1;n++)for(let s of [-1,1])station(x+n*2.42,z+s*.42,s>0?0:PI);
    // The fabric stays flush behind the A4s. Only the joints stand proud.
    box(x,.695,z,7.2,1.39,.065,graphite);
    for(const n of [-1,0,1])box(x+n*2.4,.74,z,2.366,1.3,.075,felt,scene,wool);
    for(const dx of [-3.593,-1.2,1.2,3.593])box(x+dx,.74,z,.022,1.3,.085,alloy);
    box(x,1.394,z,7.2,.009,.077,graphite);box(x,1.411,z,7.21,.025,.098,alloy);
    block(x,z,7.21,.098,1.4235);
    const end=x-dir*3.69;
    box(end,.65,z,.067,1.3,1.47,graphite);
    box(end,.41,z,.075,.64,1.44,felt.clone().multiplyScalar(.56),scene,wool);
    box(end,1.03,z,.075,.54,1.44,felt,scene,wool);
    for(const s of [-1,1])box(end,.695,z+s*.735,.085,1.21,.02,alloy);
    box(end,.745,z,.079,.012,1.45,alloy);box(end,1.31,z,.085,.02,1.49,alloy);
    box(x-dir*3.63,.695,z,.06,1.21,.055,graphite);block(end,z,.085,1.49,1.32);
    plant(x+dir*4.31,z,1.18);
  }
  // Window reading corner: tailored wool, separate cushions, quiet stone tables.
  const yarn=canvas(128,128,(c,w,h)=>{
    c.fillStyle='#deded9';c.fillRect(0,0,w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const v=sin(x*73+y*139+x*y*17);
      c.fillStyle=v>.48?'#f1f0e9':v<-.48?'#b6b8af':'#d3d5cb';
      c.fillRect(x,y,1,(x+y)%3?1:2);
    }
  });
  yarn.wrapS=yarn.wrapT=T.RepeatWrapping;yarn.repeat.set(9,5);
  const cloth=new T.MeshPhysicalMaterial({map:yarn,bumpMap:yarn,bumpScale:.002,roughness:.94,sheen:.65,sheenRoughness:.87,sheenColor:new T.Color(0xb3bba2)});
  const soft=new T.BoxGeometry(1,1,1,8,6,6),p=soft.attributes.position,n=soft.attributes.normal,q=new T.Vector3(),v=new T.Vector3();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);q.set(clamp(v.x,-.39,.39),clamp(v.y,-.39,.39),clamp(v.z,-.39,.39));
    v.sub(q).normalize();n.setXYZ(i,v.x,v.y,v.z);v.multiplyScalar(.11).add(q);p.setXYZ(i,v.x,v.y,v.z);
  }
  const sage=new T.Color(0x405448),welt=sage.clone().multiplyScalar(.75),roundTop=new T.CylinderGeometry(.5,.5,1,48);
  for(const z of [-10.38,-7.6]){
    const s=z<-9?-1:1;block(-6,z,4.3,.91,.615);block(-6,z+s*.392,4.3,.19,1.02);
    box(-6,.13,z,4.04,.12,.74,ink);
    instance(scene,soft,cloth,-6,.33,z,4.3,.34,.91,sage);
    instance(scene,soft,cloth,-6,.65,z+s*.392,4.3,.74,.19,welt);
    for(let i=-1;i<=1;i++){
      const x=-6+i*1.32;
      instance(scene,soft,cloth,x,.573,z-s*.05,1.296,.024,.726,welt);
      instance(scene,soft,cloth,x,.525,z-s*.05,1.29,.18,.72,sage);
      instance(scene,soft,cloth,x,.795,z+s*.27,1.29,.4,.23,sage.clone().multiplyScalar(1.04));
    }
    for(const dx of [-2.06,2.06]){
      instance(scene,soft,cloth,-6+dx,.55,z,.18,.55,.89,sage);block(-6+dx,z,.18,.89,.825);
      for(const dz of [-.3,.3])box(-6+dx*.93,.115,z+dz,.065,.09,.065,graphite);
    }
  }
  for(const x of [-6.75,-5.25]){
    tube(x,.035,-9,.54,.07,graphite);tube(x,.235,-9,.24,.4,graphite);
    instance(scene,roundTop,solid,x,.457,-9,1.08,.026,1.08,bronze);
    instance(scene,roundTop,solid,x,.48,-9,1.12,.04,1.12,stone.clone().multiplyScalar(.86));block(x,-9,1,1,.5);
  }
  // Meeting table, using the same exported task chair.
  block(6,-9,4.96,1.5,.8145);
  // Bookmatch the veneer across the centreline, with a fine perimeter stringing.
  const leaf=new T.Shape();
  for(let i=0;i<4;i++)leaf.absarc(i===0||i===3?2.27:-2.27,i<2?.54:-.54,.21,i*PI/2,(i+1)*PI/2);
  const slab=new T.ExtrudeGeometry(leaf,{depth:1,bevelEnabled:false,curveSegments:6}).rotateX(-PI/2);
  const grain=canvas(1024,320,(c,w,h)=>{
    c.fillStyle=walnut.getStyle();c.fillRect(0,0,w,h);
    for(let j=-12;j<175;j++){
      c.beginPath();c.strokeStyle=(j%3?bronze:brass).getStyle();c.globalAlpha=.16+.13*sin(j*43);
      for(let u=0;u<=w;u+=8)c.lineTo(u,j+5*sin(u*.009+j*.053)+2*sin(u*.032+j*.081));
      c.stroke();
    }
    c.globalAlpha=1;c.save();c.translate(0,h);c.scale(1,-1);c.drawImage(c.canvas,0,0,w,h/2,0,0,w,h/2);c.restore();
    c.strokeStyle=brass.getStyle();c.lineWidth=2;c.beginPath();c.roundRect(12,12,w-24,h-24,32);c.stroke();
  });
  grain.repeat.set(1/4.96,1/1.5);grain.offset.set(.5,.5);
  instance(scene,slab,new T.MeshStandardMaterial({map:grain,roughness:.43}),6,.766,-9,1,.0485,1,white);
  instance(scene,slab,solid,6,.755,-9,.997,.011,.99,brass);
  instance(scene,slab,solid,6,.7255,-9,.985,.0295,.95,bronze);
  const hide=accent.clone().lerp(ink,.48);
  for(const s of [-1,1]){
    const p=6+s*1.78;
    box(p,.36,-9,.22,.72,1.04,bronze);
    for(let j=-8;j<=8;j++)box(p,.385,-9+j*.06,.244,.65,.041,walnut);
    box(p,.052,-9,.25,.016,1.06,brass);box(p,.022,-9,.24,.044,1.05,ink);
    box(p,.718,-9,.28,.015,1.09,ink);
    box(6+s*.76,.816,-9,.48,.003,.13,bronze);
    box(6+s*.76,.819,-9,.46,.003,.102,brass);
    for(let i=-1;i<=1;i++){
      const x=6+i*1.52;instance(scene,geometry[14],deskMat,x+s*.36,0,-9+s*.45,1,1,1,white,s===1?0:PI);chair(x,-9+s*1.215,s);
      const z=-9+s*.46;
      instance(scene,slab,solid,x,.8145,z,.15,.007,.275,hide);
      if(index===3||i===0){
        box(x,.829,z,.245,.015,.32,index===3?bronze:stone);
        box(x-.096*s,.838,z,.009,.003,.32,brass);
        box(x+.17*s,.828,z,.014,.013,.19,ink);box(x+.17*s,.828,z-.07*s,.015,.014,.026,brass);
      }
      if(index===1&&i===s)for(let j=0;j<4;j++)box(x+(j-1.5)*.116,.83,z,.106,.017,.18,[stone,walnut,accent,green][j]);
      if(index===2&&i===-s){
        box(x,.824,z,.48,.005,.3,plaster);
        for(let j=-4;j<=4;j++)box(x+j*.05,.827,z,.002,.001,.29,metal);
        for(let j=-2;j<=2;j++)box(x,.827,z+j*.05,.47,.001,.002,metal);
      }
    }
  }
  for(const s of [-1,1]){
    const x=s*7.3;
    block(x,11.48,7.34,.88,1.035);
    box(x,.06,11.52,7.04,.12,.66,ink);
    box(x,.54,11.49,7.2,.85,.78,bronze);
    box(x,1,11.48,7.34,.07,.88,stone);
    box(x,.927,11.091,7.16,.016,.02,brass);
    for(let i=-4;i<=4;i++){
      const px=x+i*.8;
      box(px,.52,11.08,.788,.79,.048,walnut.clone().multiplyScalar(1+.07*(i%3)));
      box(px,.899,11.052,.786,.016,.018,brass);
    }
    if(s<0){
      block(x,11.43,.81,.65,1.72);
      // Twin-group espresso machine, with a recessed splashback and drain grate.
      box(x,1.35,11.56,.8,.63,.38,ink);
      box(x,1.3,11.36,.73,.42,.025,metal);
      box(x,1.586,11.425,.81,.18,.64,graphite);
      box(x,1.686,11.43,.79,.022,.6,brass);
      box(x,1.066,11.24,.8,.062,.27,graphite);
      for(let i=-5;i<=5;i++)box(x+i*.065,1.101,11.23,.042,.008,.215,metal);
      for(const side of [-1,1]){
        const p=x+side*.168;
        tube(p,1.46,11.236,.153,.072,metal);tube(p,1.408,11.236,.061,.032,brass);
        tube(p,1.38,11.236,.025,.024,metal);tube(p,1.368,11.236,.032,.006,brass);
        box(p+side*.107,1.443,11.217,.16,.031,.04,ink);
        box(x+side*.386,1.295,11.35,.034,.396,.18,walnut);
      }
      box(x+.93,1.041,11.43,.78,.012,.42,walnut);
      const spout=x-.168,front=11.236;
      for(const [p,y,z] of [[spout,1.105,front],[x+.71,1.047,11.43],[x+.93,1.047,11.43],[x+1.15,1.047,11.43]]){
        tube(p,y+.009,z,.184,.018,stone);
        if(p===spout){
          const cup=new T.LatheGeometry([[.046,.018],[.046,.026],[.059,.04],[.066,.067],[.066,.128],[.063,.131],[.059,.128],[.059,.051],[0,.038]].map(([r,h])=>new T.Vector2(r,h)),28);
          instance(scene,cup,solid,p,y,z,1,1,1,plaster);
        }else{tube(p,y+.074,z,.133,.112,plaster);tube(p,y+.13,z,.112,.002,bronze)}
        for(const h of [.051,.104])box(p-.083,y+h,z,.052,.014,.018,plaster);
        box(p-.107,y+.078,z,.014,.061,.018,plaster);
      }
      const crema=put(scene,cylinder,new T.MeshStandardMaterial({color:0xc5803d,roughness:.38}),spout,0,front);
      const coffee=new T.MeshStandardMaterial({color:0x803614,roughness:.23});
      const stream=put(scene,new T.CylinderGeometry(.006,.0035,1,10),coffee,spout,0,front);
      const drop=put(scene,crown,coffee,spout,0,front);
      crema.scale.set(.121,.003,.121);drop.scale.set(.011,.016,.011);
      for(const part of [crema,stream,drop])part.layers.set(1);
      suites[index].pour=t=>{
        const surface=1.157+.07*clamp((t-.66)/3.3,0,1);
        crema.visible=t>=.66;crema.position.y=surface;
        const top=1.366-.14*clamp((t-3.8)/.16,0,1)**2;
        const bottom=1.366-(1.366-surface)*clamp((t-.46)/.2,0,1)**2;
        stream.visible=top>bottom;
        stream.position.y=(top+bottom)/2;
        const width=1+.09*sin(22*t)+.05*sin(37*t);
        stream.scale.set(width,Math.max(0,top-bottom),width);
        drop.visible=t>=4.18&&t<4.4;
        drop.position.y=1.363-.136*clamp((t-4.23)/.17,0,1)**2;
      };
      suites[index].pour(-1);
    }else for(const dx of [-1.7,1.7]){
      block(x+dx,11.47,1.07,.71,1.53);
      const p=x+dx;
      box(p,1.145,11.49,1.02,.22,.65,plaster);
      box(p,1.152,11.154,.866,.147,.026,metal);
      box(p,1.147,11.139,.848,.132,.022,plaster);
      box(p,1.194,11.126,.36,.034,.012,graphite);
      box(p,1.327,11.63,1.02,.144,.37,ink);
      for(const side of [-1,1])box(p+side*.455,1.327,11.302,.11,.144,.29,plaster);
      box(p,1.267,11.303,.744,.024,.36,graphite);
      box(p,1.285,11.2735,.42,.012,.297,white);
      for(const y of [1.336,1.37]){
        instance(scene,cylinder,solid,p,y,11.443,.015,.44,.015,metal,0,PI/2);
        for(const offset of [-.15,0,.15])instance(scene,cylinder,solid,p+offset,y,11.443,.031,.055,.031,graphite,0,PI/2);
      }
      box(p,1.419,11.47,1.07,.048,.71,graphite);
      box(p,1.462,11.478,1.04,.038,.68,plaster);
      if(dx>0){
        box(p+.29,1.505,11.49,.34,.05,.53,metal);
        instance(scene,cube,solid,p-.064,1.504,11.49,.39,.018,.45,graphite,0,-.085);
        // One A3 sheet per suite. Rebuild from rest so the audio clock can seek or restart.
        const page=new T.BoxGeometry(.42,.001,.297,4,1,20),pos=page.attributes.position,rest=pos.array.slice();
        const sheet=put(scene,page,solid,0,0,0);
        sheet.visible=false;sheet.receiveShadow=true;sheet.layers.set(1);
        suites[index].printSheet=(x,t)=>{
          sheet.visible=t>.30&&t<1.09;
          if(!sheet.visible)return;
          const feed=.297*clamp((t-.30)/.548,0,1),coast=clamp((t-.848)/.085,0,1);
          const bend=1-smooth((t-.848)/.107),tap=smooth((t-.697)/.027)-smooth((t-.724)/.058);
          const bounce=smooth((t-.955)/.022)-smooth((t-.977)/.113);
          const travel=feed+.023*coast*(2-coast);
          sheet.position.set(x,1.2915,11.445-travel);
          for(let i=0;i<pos.count;i++){
            const edge=rest[i*3]+.21,z=rest[i*3+2]+.1485,d=travel-z;
            const drop=smooth((d-.017)/.198),curl=smooth((d-.125)/.09)*(1-smooth(z/.075));
            pos.setY(i,rest[i*3+1]+(.0615*bend+.005*bounce)*(1-drop)+edge*curl*(.015*bend+.012*tap));
            // The bowed section takes up 11 mm of travel until the trailing edge lets go.
            pos.setZ(i,z+.011*bend*bend*drop);
          }
          pos.needsUpdate=true;page.computeVertexNormals();
        };
      }
    }
  }
  const counters=suites[index].benches??=[];
  counters.push({x:-7.3,z:11.42,height:1.36,span:new T.Vector3(.84,.68,.66),pitch:.23,side:-1,
    sound:'office/espresso',animate:suites[index].pour});
  for(const x of [5.6,9])counters.push({x,z:11.47,height:1.28,span:new T.Vector3(1.09,.5,.74),pitch:.09,side:-1,
    sound:'office/printer',animate:t=>suites[index].printSheet(x,t)});
  for(const x of [-12.5,12.5])for(const z of [-10.7,-5.8,5.8,10.7])plant(x,z,1.55);
  furnishLanding(index,plant);
  for(const {parent,g,mat,items} of batches.values()){
    const mesh=new T.InstancedMesh(g,mat,items.length);
    items.forEach(([matrix,c],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,c)});
    const detail=g===geometry[13]||g===needle||g===tuft;
    if(detail)mesh.layers.set(1);
    if(parent===silhouettes)mesh.layers.set(2);
    mesh.castShadow=!detail&&parent!==ceiling&&!walls.includes(parent)&&!mat.isMeshBasicMaterial;
    mesh.receiveShadow=true;parent.add(mesh);
  }
  batches.clear();
}
