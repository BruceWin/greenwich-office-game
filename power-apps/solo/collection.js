// Extend the floor signs' Roman alphabet with the PvP case lettering.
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
  return plate;
}

// The three collections are arranged in pairs by period, then a trio on 3.
let collection;
function fitCollection(index){
  if(!collection){
    const [colt,m1911,browning]=galleryPistols();
    const [enfield,garand,winchester]=galleryHeritage();
    collection=[[colt,winchester],[m1911,garand],[browning,enfield],galleryService()];
  }
  const exhibits=collection[index];
  collection[index]=null; // Retain only the merged exhibits after fitting.
  for(const [i,model] of exhibits.entries()){
    const x=exhibits.length===2?(i?4.65:-4.65):[-6.65,-3.65,5.15][i];
    const z=26.75,small=i===0&&index<3;
    const w=small?1.03:1.88,d=.68,top=small?1.94:2.03;
    const stand=cutaway(x,z,w*.55),frame=new T.Group();
    stand.name='Vitrine · '+model.name;
    block(x,z,w,d,top);
    const champagne=brass.clone().lerp(stone,.52),ebony=bronze.clone().multiplyScalar(.21);
    const wood=walnut.clone().multiplyScalar(.6),lining=new T.Color(0x294141);
    function rail(x,y,z,a,b,c,colour,metal=.65,rough=.35){
      const part=put(frame,cube,{color:colour,metalness:metal,roughness:rough},x,y,z);
      part.scale.set(a,b,c);
    }
    // A recessed foot and a bookended walnut tambour, framed in champagne.
    rail(0,.054,0,w-.14,.108,d-.13,ebony);
    rail(0,.104,0,w-.12,.012,d-.11,champagne);
    rail(0,.605,0,w-.06,.99,d-.067,wood,.05,.48);
    const flutes=Math.round((w-.16)/.036),pitch=(w-.16)/flutes;
    for(const side of [-1,1]){
      for(let j=0;j<flutes;j++){
        const tint=wood.clone().multiplyScalar(1.22+.13*sin(11*j));
        rail((j-(flutes-1)*.5)*pitch,.611,side*(d/2-.03),pitch*.79,.973,.022,tint,.04,.45);
      }
      rail(side*(w/2-.044),.61,0,.058,1,d-.022,bronze);
      for(const face of [-1,1])rail(side*(w/2-.073),.61,face*(d/2-.017),.009,.98,.009,champagne);
    }
    rail(0,1.117,0,w-.046,.034,d-.04,ebony);
    rail(0,1.145,0,w,.022,d,champagne);
    rail(0,1.171,0,w-.026,.03,d-.026,lining,0,.79);
    rail(0,top-.015,0,w,.03,d,bronze);
    rail(0,top-.033,0,w-.008,.006,d-.008,champagne);
    for(const side of [-1,1]){
      for(const face of [-1,1])rail(side*(w/2-.016),(1.18+top)/2,face*(d/2-.016),.012,top-1.18,.012,champagne);
      box(0,top-.041,.236*side,w-.06,.01,.026,stone,stand,lamp);
    }
    // One low-iron cover. No printed panels on either viewing side.
    const cover=put(stand,cube,caseGlass,0,(top+1.15)/2,0);
    cover.scale.set(w-.034,top-1.22,d-.034);
    const bounds=new T.Box3().setFromObject(model,true),span=bounds.getSize(new T.Vector3());
    const centre=bounds.getCenter(new T.Vector3()),height=(top+1.14)/2;
    stand.userData.exhibit={span,height};
    model.position.sub(centre);model.position.y+=height;
    frame.add(model);model.updateWorldMatrix(true,true);
    // Support the actual underside at two points, including curved stocks.
    const ray=new T.Raycaster(),up=new T.Vector3(0,1,0);
    for(const side of [-1,1]){
      let hit;
      for(const fraction of [.24,.19,.13,.08]){
        ray.set(new T.Vector3(span.x*side*fraction,1.186,0),up);
        hit=ray.intersectObject(model,true)[0];if(hit)break;
      }
      if(!hit)continue;
      const p=hit.point,h=p.y-1.186;
      rail(p.x,1.186+h/2,0,.013,h,.023,champagne);
      rail(p.x,p.y-.005,0,.026,.012,.043,ebony);
      rail(p.x,1.19,0,.044,.008,.049,brass);
    }
    // Merge the front plate with the case, outside the weapon's inspection bounds.
    const plate=inscription(model.name,small?.91:1.66);
    plate.position.set(0,.92,.332);frame.add(plate);
    const display=new T.Mesh(caseGeometry(frame),steel);
    display.name=model.name;display.castShadow=display.receiveShadow=true;
    stand.add(display);
  }
}

const caseGlass=new THREE.MeshStandardMaterial({color:0xb1d3cf,roughness:.12,transparent:true,opacity:.072,depthWrite:false});

let inspection=null;
function leaveInspection(){
  if(inspection?.animate){
    inspection.animate(-1);
    if(inspection.sound)stopCue('machine');
  }
  inspection=null;
}
function inspectCase(event){
  if(inspection){leaveInspection();return true}
  if(overview||jumps||flight!==null||lift.riding||hallAction())return false;
  let closest=event?Infinity:2.2,choice,focus;
  if(event)pointer.set(2*event.clientX/innerWidth-1,1-2*event.clientY/innerHeight);
  if(player.position.z<12.5){
    const {benches,area}=suites[level];
    if(!benches||pressing||bracing||nearbyDesk())return false;
    // Test the visible surface rather than an invisible proxy over the aisle.
    const hit=event&&pick(area.children.filter(part=>part.visible))?.point;
    for(const bench of benches){
      const {x,z,height,span}=bench,dx=x-player.position.x,dz=z-player.position.z,d=hypot(dx,dz);
      if(bench.sound&&(dz<.5||player.position.y>0))continue;
      if(event){
        if(!hit||d>4.5||Math.abs(hit.y-height)>span.y/2+.02||Math.abs(hit.x-x)>span.x/2||Math.abs(hit.z-z)>span.z/2)continue;
      }else if(d>closest||dx*sin(facing)+dz*cos(facing)<.6*d)continue;
      closest=d;choice=bench;
    }
    if(!choice)return false;
    inspection={side:camera.position.z>choice.z?1:-1,...choice,angle:0,tilt:0};
    if(choice.animate){
      // Follow the actual recording even if a slow frame drops simulation ticks.
      inspection.clock=choice.sound&&cue(choice.sound,.64,0,{group:'machine'})?()=>_audio.currentTime:()=>elapsed;
      inspection.start=inspection.clock();
    }
    return true;
  }
  for(const stand of suites[level].area.children){
    if(!stand.userData.exhibit||!stand.visible)continue;
    let distance=stand.position.distanceTo(player.position);
    if(event){
      if(distance>(stand.userData.exhibit.portrait?6.5:4.5))continue;
      const hit=pick([stand]);if(!hit||hit.distance>=closest)continue;
      focus=hit.point;distance=hit.distance;
    }else if(distance>=closest)continue;
    closest=distance;choice=stand;
  }
  if(!choice)return false;
  const {x,z}=choice.position;
  inspection={x,z,...choice.userData.exhibit,side:camera.position.z>z?1:-1,angle:0,tilt:.065};
  if(inspection.portrait&&event){
    // Follow the picked sightline, even on the far side of a hand or visor.
    inspection.tilt=0;
    const orbit=new T.Spherical().setFromVector3(camera.position.clone().sub(focus));
    const bounds=new T.Box3().setFromObject(choice).translate(focus.clone().negate());
    inspection.detail={focus,orbit,rotation:camera.quaternion.clone(),
      bounds,cursor:pointer.clone(),pan:new T.Vector2(),zoom:1,
      start:matchMedia('(prefers-reduced-motion: reduce)').matches?-Infinity:performance.now()};
  }
  return true;
}
function frameDetail({focus,orbit,rotation,bounds,cursor,pan,zoom,start}){
  const t=T.MathUtils.smoothstep(performance.now()-start,0,440);
  const ray=camera.position.setFromSphericalCoords(1,orbit.phi-inspection.tilt*t,orbit.theta+inspection.angle*t);
  // Keep the lens outside the whole exhibit. Magnify optically instead of
  // dollying through glass, even when orbiting a point behind a shoulder.
  const corner=new T.Vector3();
  for(const k of ['x','y','z'])corner[k]=ray[k]>0?bounds.max[k]:bounds.min[k];
  const stone=focus.y<.82,radius=Math.max(stone?2.6:1.6,corner.dot(ray)+camera.near+.08);
  ray.multiplyScalar(orbit.radius*(radius/orbit.radius)**t).add(focus);
  ray.y=clamp(ray.y,.08,3.78+Math.max(0,focus.y+orbit.radius*cos(orbit.phi)-3.78)*(1-t));
  ceiling.visible=ray.y<3.87;
  camera.lookAt(focus);camera.quaternion.slerp(rotation,1-t);
  // Leave room for the whole inscription, including a tap on an end letter.
  const width=stone?inspection.span.x+2*Math.abs(focus.x-inspection.x):.47;
  const fit=Math.max(stone?.85:.54,width/camera.aspect);
  camera.zoom=zoom*(2*radius*Math.tan(camera.fov*PI/360)/fit)**t;
  // Interpolate the selected pixel to centre independently of the lens.
  camera.clearViewOffset();camera.updateMatrixWorld();
  const p=corner.copy(focus).project(camera),u=(1-t)*zoom;
  const dx=p.x-cursor.x*u-pan.x,dy=p.y-cursor.y*u-pan.y;
  camera.setViewOffset(innerWidth,innerHeight,dx*innerWidth/2,-dy*innerHeight/2,innerWidth,innerHeight);
}
function frameExhibit(){
  if(inspection.detail)return frameDetail(inspection.detail);
  const {x,z,height,side,span,angle,portrait,pitch}=inspection;
  inspection.animate?.(inspection.clock()-inspection.start);
  const tilt=pitch?pitch+inspection.tilt:height<.82?Math.max(0,inspection.tilt):inspection.tilt;
  // Keep both ends in frame, including the end nearest the eye on a raking view.
  const depth=span.z+span.x*Math.abs(sin(angle)),rise=Math.abs(sin(tilt));
  const width=portrait||pitch?span.x*cos(angle)+span.z*Math.abs(sin(angle)):span.x;
  const extent=Math.max(span.y+depth*rise,width/camera.aspect);
  const front=((pitch?depth*cos(tilt):depth)+span.y*rise)*.5,fit=extent*.64/Math.tan(camera.fov*PI/360);
  // Stay outside the cover and inside the windows. Use the lens for small objects.
  const radius=clamp(front+fit,.68,portrait?3.36:2.72);
  const {zoom=1,pan}=inspection;
  camera.zoom=zoom*(radius-front)/fit;
  if(zoom===1)camera.clearViewOffset();
  else camera.setViewOffset(innerWidth,innerHeight,-pan.x*innerWidth/2,pan.y*innerHeight/2,innerWidth,innerHeight);
  camera.position.set(x+side*sin(angle)*radius*cos(tilt),height+radius*sin(tilt),z+side*cos(angle)*radius*cos(tilt));
  camera.lookAt(x,height,z);
  ceiling.visible=true;
}

// One opaque draw per display, retaining the metal, wood and fabric response
// of each piece through the same finish attribute as the character meshes.
function caseGeometry(frame){
  frame.updateMatrixWorld(true);
  const parts=[];
  let count=0,n=0;
  frame.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const g=mesh.geometry;
    count+=g.attributes.position.count;n+=g.index?.count??g.attributes.position.count;
    parts.push(mesh);
  });
  const points=new Float32Array(count*3),normals=new Float32Array(count*3),rgb=new Float32Array(count*3);
  const finish=new Uint8Array(count*2),ids=count>65535?new Uint32Array(n):new Uint16Array(n);
  const point=new T.Vector3(),normal=new T.Matrix3(),colour=new T.Color();
  let base=0,out=0;
  for(const {geometry:g,matrixWorld:m,material:mat} of parts){
    const a=g.attributes;
    normal.getNormalMatrix(m);
    for(let i=0;i<a.position.count;i++){
      const j=base+i;
      point.fromBufferAttribute(a.position,i).applyMatrix4(m).toArray(points,j*3);
      point.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal).toArray(normals,j*3);
      if(a.color&&mat.vertexColors)colour.fromBufferAttribute(a.color,i).multiply(mat.color);
      else colour.copy(mat.color);
      colour.toArray(rgb,j*3);
      if(!a.finish){
        finish[j*2]=Math.round(mat.metalness*255);finish[j*2+1]=Math.round(mat.roughness*255);
      }
    }
    // The spare hands already carry the player's metal and ceramic finishes.
    if(a.finish)finish.set(a.finish.array,base*2);
    const reverse=m.determinant()<0,end=g.index?.count??a.position.count;
    for(let j=0;j<end;j++){
      const k=reverse?j+2-2*(j%3):j;
      ids[out++]=base+(g.index?g.index.array[k]:k);
    }
    base+=a.position.count;
  }
  const g=new T.BufferGeometry();
  g.setIndex(new T.BufferAttribute(ids,1));
  g.setAttribute('position',new T.BufferAttribute(points,3));
  g.setAttribute('normal',new T.BufferAttribute(normals,3));
  g.setAttribute('color',new T.BufferAttribute(rgb,3));
  g.setAttribute('finish',new T.BufferAttribute(finish,2,true));
  return g;
}
