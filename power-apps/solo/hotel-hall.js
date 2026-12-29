// Aurelia's enclosed grand hall. No lights or runtime animation are required.
function hotelHall({root,box,block}){
  const ivory=0xe9dfca,teal=0x164b50;
  // Use diffuse lighting for the large masonry surfaces, reserving reflections for gilding.
  const stone=new T.MeshLambertMaterial({color:ivory,map:canvas(512,512,(c,w,h)=>{
    c.fillStyle='#fff9e9';c.fillRect(0,0,w,h);
    for(let j=0;j<19;j++){
      c.beginPath();
      for(let k=0;k<=60;k++){
        const x=k*w/60,y=j*49-180+x*.43+Math.sin(x*.019+j*2)*17+Math.sin(x*.053+j)*4;
        k?c.lineTo(x,y):c.moveTo(x,y);
      }
      c.strokeStyle=j%3?'rgba(123,118,99,.12)':'rgba(156,125,75,.24)';c.lineWidth=j%3?1:2;c.stroke();
    }
  })});
  const gilding=new T.MeshStandardMaterial({color:0xd6a854,metalness:.42,roughness:.34});
  const blue=new T.MeshLambertMaterial({color:teal});
  const glow=new T.MeshBasicMaterial({color:0xffe7b3});
  // Each bay has its own UV square. The ochre lines follow the mouldings,
  // including the narrow return where one coffer meets the next.
  const plaster=new T.MeshBasicMaterial({vertexColors:true,map:canvas(1024,1024,(c,w,h)=>{
    c.translate(w/2,h/2);
    for(const [r,tint] of [[512,'#fff7e4'],[490,'#c49a51'],[483,'#ffefcc'],[479,'#ab8748'],[476,'#f6ecd8'],[450,'#d1bb96'],[435,'#fff8e7'],[423,'#a67c3b'],[418,'#ebcf90'],[414,'#fffaeb'],[399,'#ad9672'],[389,'#e4d3b4']]){
      c.fillStyle=tint;c.fillRect(-r,-r,2*r,2*r);
    }
    const light=c.createRadialGradient(0,0,180,0,0,500);
    light.addColorStop(0,'#f8f1df');light.addColorStop(.72,'#f3e9d3');light.addColorStop(1,'#d4bd98');
    c.beginPath();for(let i=0;i<8;i++){const a=(i+.5)*Math.PI/4;c.lineTo(414*Math.sin(a),414*Math.cos(a))}
    c.closePath();c.fillStyle=light;c.fill();c.strokeStyle='#b8985e';c.lineWidth=5;c.stroke();
    for(let i=0;i<4;i++){
      c.rotate(Math.PI/2);c.save();c.translate(359,359);c.rotate(-Math.PI/4);
      for(let j=-2;j<=2;j++){
        c.save();c.rotate(j*.36);const tip=-126+Math.abs(j)*22;
        c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-4,-42,-29,tip+32,0,tip);c.bezierCurveTo(29,tip+32,4,-42,0,0);
        c.fillStyle='#b08b4c';c.fill();c.lineTo(0,tip);c.lineWidth=3;c.strokeStyle='#ffe8af';c.stroke();c.restore();
      }
      c.restore();
    }
    for(const [r,width,tint] of [[210,11,'#fff9e9'],[201,4,'#b99152'],[188,3,'#c6ac74'],[148,16,'#dac8a7']]){
      c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.strokeStyle=tint;c.lineWidth=width;c.stroke();
    }
  })});

  // Merge decorative solids by material, including unlike geometries. A whole
  // colonnade costs one marble draw and one gilded draw, not a draw per leaf.
  const batches=new Map(),matrix=new T.Matrix4(),normalMatrix=new T.Matrix3();
  const position=new T.Vector3(),normal=new T.Vector3(),quaternion=new T.Quaternion();
  function solid(geometry,material,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
    let batch=batches.get(material);
    if(!batch){batch={p:[],n:[],uv:[],i:[]};batches.set(material,batch);}
    quaternion.setFromEuler(new T.Euler(rx,ry,rz));
    matrix.compose(new T.Vector3(x,y,z),quaternion,new T.Vector3(sx,sy,sz));normalMatrix.getNormalMatrix(matrix);
    const p=geometry.attributes.position,n=geometry.attributes.normal,uv=geometry.attributes.uv,offset=batch.p.length/3;
    for(let i=0;i<p.count;i++){
      position.fromBufferAttribute(p,i).applyMatrix4(matrix);normal.fromBufferAttribute(n,i).applyMatrix3(normalMatrix).normalize();
      batch.p.push(position.x,position.y,position.z);batch.n.push(normal.x,normal.y,normal.z);
      batch.uv.push(uv?uv.getX(i):0,uv?uv.getY(i):0);
    }
    if(geometry.index)for(let i=0;i<geometry.index.count;i++)batch.i.push(offset+geometry.index.getX(i));
    else for(let i=0;i<p.count;i++)batch.i.push(offset+i);
  }
  const cube=new T.BoxGeometry(1,1,1),shaft=new T.CylinderGeometry(.94,1.09,1,120,1,true);
  // Cut twenty scalloped flutes into the shaft instead of gilded rods that
  // lose contact with the taper. The short land between cuts catches light.
  const shaftPoints=shaft.attributes.position;
  for(let i=0;i<shaftPoints.count;i++){
    const r=1-.078*Math.sin(Math.PI*(i%121%6)/6);
    shaftPoints.setX(i,r*shaftPoints.getX(i));shaftPoints.setZ(i,r*shaftPoints.getZ(i));
  }
  shaft.computeVertexNormals();
  const drum=new T.CylinderGeometry(1,1,1,24),bead=new T.SphereGeometry(1,8,6);
  const ring=new T.TorusGeometry(1,.055,6,32);
  const leaf=new T.SphereGeometry(1,6,5);
  function trim(x,y,z,w,h,d,material=stone){solid(cube,material,x,y,z,w,h,d);}
  function arch(x,y,z,rise,span,depth,material=gilding,rotation=0){
    const shape=new T.Shape(),r=span/2,thick=.22;
    shape.moveTo(r+thick,0);shape.absellipse(0,0,r+thick,rise+thick,0,Math.PI,false,0);
    shape.lineTo(-r,0);shape.absellipse(0,0,r,rise,Math.PI,0,true,0);shape.closePath();
    const geometry=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:32});
    solid(geometry,material,x,y,z,1,1,1,0,rotation);geometry.dispose();
  }

  // Continuous masonry, not a collection of disconnected decorative bays.
  box(-20.25,11,3,.5,22,42,stone);box(20.25,11,3,.5,22,42,stone);
  box(0,11,24.25,41,22,.5,stone);
  block(-20.25,3,.5,42.5);block(20.25,3,.5,42.5);block(0,24.25,41,.5);
  // Rear portals are clear 3 x 3.6 m, at the 6 m landing level.
  box(0,3,-18.25,40,6,.5,stone);
  for(const [x,w] of [[-15.25,9.5],[0,15],[15.25,9.5]]){
    // Project the landing face beyond the ends of the suite partitions.
    box(x,7.8,-18.23,w,3.6,.54,stone);block(x,-18.23,w,.54);
  }
  // The suite ceiling beams finish 8 cm past the rear wall line.
  box(0,15.8,-18.19,40,12.4,.62,stone);
  box(0,5.77,-15,40,.46,6,stone);
  // The closed apron hides the inaccessible underside without blocking the
  // same x/z coordinates when guests walk across the raised landing.
  box(0,2.77,-12.12,40,5.54,.24,stone);
  for(const y of [5.52,5.89])trim(0,y,-12.02,40,.12,.3,gilding);
  for(const s of [-1,1]){
    const x=s*9;
    for(const j of [-1,1]){
      trim(x+j*1.69,7.85,-17.91,.38,3.7,.5);
      trim(x+j*1.91,7.92,-17.87,.12,3.86,.2,gilding);
      trim(x+j*1.82,6.16,-17.8,.62,.32,.64);
      trim(x+j*1.82,9.56,-17.8,.62,.26,.68);
    }
    trim(x,9.84,-17.79,4.22,.3,.64);
    trim(x,10.05,-17.78,4.5,.13,.77,gilding);
    arch(x,10.12,-17.89,.95,3.85,.22,stone);
    arch(x,10.12,-17.61,.75,3.65,.07);
    solid(bead,gilding,x,10.57,-17.43,.22,.29,.12);
    trim(x,6.015,-18,3,.03,1.05,gilding);
  }
  // Layered cornices visually bind the columns to the room on all four sides.
  for(const y of [.22,2.35,14.4,14.8,15.12,16.05,21.74]){
    // Set the enamel back from the two projecting lips so the shared edge
    // never puts blue and ivory on the same plane at a grazing angle.
    const frieze=y===14.8,h=frieze?.56:y===2.35?.13:.2;
    for(const s of [-1,1])trim(s*19.81,y,3,frieze?.28:.42,h,42,frieze?blue:stone);
    if(y===2.35){
      // Stop the dado at the pilasters, below the enamel panel.
      for(const s of [-1,1]){
        trim(s*13.05,1.27,23.94,13.24,1.98,.12,blue);
        for(const edge of [.32,2.28])trim(s*13.05,edge,23.88,13.24,.08,.2,gilding);
      }
    }else trim(0,y,24,40,h,frieze?.3:.45,frieze?blue:stone);
    if(y>11)trim(0,y,-17.94,40,h,frieze?.3:.45,frieze?blue:stone);
  }
  for(const s of [-1,1]){
    // Double-depth entablature creates a darker aisle around the luminous nave.
    trim(s*16,14.95,3,2.5,.85,42);
    for(const y of [14.45,15.35,15.58])trim(s*16,y,3,2.8,.12,42,gilding);
    trim(s*16,15.92,3,2.65,.6,42);
    trim(s*16,14.37,3,2.86,.18,42);
    trim(s*16,15.48,3,3.04,.14,42);
    for(let z=-17.5;z<24;z+=1)trim(s*16,14.19,z,2.7,.21,.38);
    for(const z of [-15,-8,-1,6,13,21]){
      const x=s*16;
      block(x,z,2.6,2.6);
      trim(x,.22,z,2.6,.44,2.6);trim(x,.51,z,2.3,.18,2.3,gilding);
      solid(drum,stone,x,.76,z,1.25,.34,1.25);
      solid(drum,stone,x,1.04,z,1.14,.22,1.14);
      for(const y of [.95,1.12,12.85,13.02])solid(drum,gilding,x,y,z,y<2?1.19:1.04,.1,y<2?1.19:1.04);
      solid(shaft,stone,x,7,z,1,11.74,1);
      solid(drum,stone,x,13.34,z,1.02,1.08,1.02);
      for(let a=0;a<12;a++){
        const angle=a*Math.PI/6;
        solid(leaf,gilding,x+Math.sin(angle)*.94,13.52,z+Math.cos(angle)*.94,.2,.47,.18,.2*Math.cos(angle),0,-.2*Math.sin(angle));
        solid(bead,stone,x+Math.sin(angle)*1.07,13.84,z+Math.cos(angle)*1.07,.22,.19,.22);
      }
      trim(x,14.02,z,2.45,.27,2.45);trim(x,14.21,z,2.63,.11,2.63,gilding);
    }
    // Blind side-wall panels are shallow, framed masonry recesses, never windows.
    for(const z of [-11.5,-4.5,2.5,9.5,17]){
      trim(s*19.94,7.15,z,.09,8.7,4.8,blue);
      for(const dz of [-2.48,2.48])trim(s*19.79,7.15,z+dz,.17,9,.13,gilding);
      for(const y of [2.7,11.6])trim(s*19.79,y,z,.17,.15,5.1,gilding);
      arch(s*19.72,10,z,.95,4,.1,gilding,s*Math.PI/2);
      // Alabaster sconces with opaque luminous cores add warmth, without lights.
      trim(s*19.58,5.9,z,.25,1.65,.55,gilding);
      trim(s*19.36,6.05,z,.2,1.12,.36,glow);
      trim(s*19.28,6.67,z,.34,.16,.68,gilding);
    }
  }

  // Fold the leaves down their spines. The crest over each end wall uses
  // the same relief as the vault, seen face on instead of from below.
  const rays=[],rayIndices=[];
  for(let i=0;i<16;i++){
    const angle=i*Math.PI/8,k=rays.length/3;
    for(const [a,r,h] of [[0,.14,0],[-.16,.64,0],[0,i%2?.84:.96,0],[.16,.64,0],[0,.55,.15]]){
      rays.push(Math.cos(angle+a)*r,Math.sin(angle+a)*r,h);
    }
    for(let j=0;j<4;j++)rayIndices.push(k+j,k+(j+1)%4,k+4);
  }
  const sun=new T.BufferGeometry();sun.setAttribute('position',new T.Float32BufferAttribute(rays,3));
  sun.setIndex(rayIndices);sun.computeVertexNormals();

  // A continuous barrel vault. Give the steep haunches more angle per bay
  // so the coffers remain nearly square along the surface of the ellipse.
  const vp=[],vu=[],vi=[],vc=[],bays=[-18,-11,-3.5,3.5,10.5,17.5,24];
  // Bake the chandelier falloff and the occlusion under each stepped lip
  // once. No additional lights or transparent layers in the render pass.
  const moulding=[[0,.64,1],[.032,.64,.97],[.06,.38,.45],[.087,.42,1],[.12,0,.42],[.17,0,.94],[.33,0,1],[.5,0,.96]];
  const cuts=moulding.concat(moulding.slice(0,-1).reverse().map(([u,d,light])=>[1-u,d,light]));
  const axes=[-Math.PI/2,-.74,-.23,.23,.74,Math.PI/2];
  for(let col=0;col<5;col++)for(let row=0;row<6;row++){
    const span=axes[col+1]-axes[col],depth=bays[row+1]-bays[row];
    for(const [j,[v,dv]] of cuts.entries())for(const [i,[u,du]] of cuts.entries()){
      const a=axes[col]+span*u,d=Math.max(du,dv),k=vp.length/3;
      const x=(16-d)*Math.sin(a),z=bays[row]+v*depth;
      vp.push(x,16+(6-d)*Math.cos(a),z);
      const spill=Math.exp(-(x*x+z*z)/135),shade=cuts[Math.min(i,j,cuts.length-i-1,cuts.length-j-1)][2];
      const value=shade*(.71+.14*Math.cos(a)+.25*spill);
      vc.push(value*(1+.05*spill),value,value*(1-.09*spill));
      vu.push(u,v);
      if(i&&j){const b=k-cuts.length;vi.push(b-1,b,k,k,k-1,b-1)}
    }
    const a=axes[col]+span/2,x=16*Math.sin(a),y=16+6*Math.cos(a),z=bays[row]+depth/2;
    const tilt=-Math.atan2(6*Math.sin(a),16*Math.cos(a));
    const mount=col===2&&row===2;
    // A sixteen-ray sun echoes the marble underfoot. The suspension has
    // its own wider collar, centred on the chandelier rather than a rib.
    const size=mount?2:1;
    solid(drum,stone,x,y,z,size+.04,.23,size+.04,0,0,tilt);
    solid(ring,gilding,x+.14*Math.sin(tilt),y-.14*Math.cos(tilt),z,size,size,1,Math.PI/2,tilt);
    solid(sun,gilding,x+.116*Math.sin(tilt),y-.116*Math.cos(tilt),z,size,size,1,Math.PI/2,tilt);
    if(mount)continue;
    solid(bead,gilding,x+.21*Math.sin(tilt),y-.21*Math.cos(tilt),z,.29,.19,.29,0,0,tilt);
  }
  const vault=new T.BufferGeometry();
  vault.setAttribute('position',new T.Float32BufferAttribute(vp,3));
  vault.setAttribute('color',new T.Float32BufferAttribute(vc,3));
  vault.setAttribute('uv',new T.Float32BufferAttribute(vu,2));vault.setIndex(vi);
  root.add(new T.Mesh(vault,plaster));
  // Flat aisle ceilings close the space outside the central vault.
  for(const s of [-1,1]){
    trim(s*18,16.35,3,4,.25,42);
    for(let i=0;i<6;i++){
      const z=(bays[i]+bays[i+1])/2;
      trim(s*18,16.15,z,3.3,.16,5.7);
      for(const dz of [-2.85,2.85])trim(s*18,16.06,z+dz,3.4,.1,.1,gilding);
    }
  }
  // A continuous opus sectile landscape on the landing: the island at dawn.
  // The pale joints break up the cut stone without thousands of little meshes.
  const mosaic=new T.MeshBasicMaterial({map:canvas(2048,768,(c,w,h)=>{
    let seed=1607;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    c.fillStyle='#c99350';c.fillRect(0,0,w,h);
    c.save();c.translate(1190,380);
    for(let j=0;j<72;j++){
      c.rotate(Math.PI/36);c.fillStyle=j%2?'#dfb86c':'#e8cb85';
      c.beginPath();c.moveTo(0,0);c.lineTo(-95,-1700);c.lineTo(50,-1700);c.fill();
    }
    for(const [r,tone] of [[220,'#ad693b'],[214,'#f2cb74'],[184,'#b67536'],[176,'#fff0bd']]){
      c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.fillStyle=tone;c.fill();
    }
    c.restore();
    for(const [i,tone] of ['#ab674d','#7d4541','#405958'].entries()){
      c.fillStyle=tone;c.beginPath();c.moveTo(0,h);
      for(let x=0;x<=w;x+=32)c.lineTo(x,185+91*i+112*Math.cos((x-1140)/333)+32*Math.sin(x/84+i)+rand()*20);
      c.lineTo(w,h);c.fill();
    }
    c.fillStyle='#1e4b4c';c.fillRect(0,474,w,294);
    for(let i=0;i<560;i++){
      const x=rand()*w,y=477+rand()*291;
      c.fillStyle=Math.abs(x-1180)<rand()*270?'#e8bf75':i%2?'#517570':'#153a3d';c.fillRect(x,y,10+rand()*84,2+rand()*5);
    }
    // Successive voussoirs pick out the arch stones in the aqueduct.
    for(let j=0;j<=6;j++){
      const x=100+j*186,width=j===6?26:186;
      c.fillStyle='#d7b880';c.fillRect(x-93,321,width,53);c.fillRect(x-93,368,25,166);
      c.fillStyle='#6b4934';c.fillRect(x-93,333,width,8);c.fillRect(x-92,516,34,24);
      if(j===6)break;
      for(let k=0;k<13;k++){
        c.beginPath();c.arc(x+12,427,84,Math.PI*(1+k/13),Math.PI*(1+(k+1)/13)-.01);
        c.strokeStyle=k%2?'#f0d9a3':'#cda771';c.lineWidth=30;c.stroke();
      }
    }
    // The hill temple and dark cypresses frame the water, leaving the sun clear.
    c.fillStyle='#203b36';c.beginPath();c.moveTo(1370,572);c.lineTo(1570,300);c.lineTo(w,200);c.lineTo(w,h);c.lineTo(1540,h);c.fill();
    c.fillStyle='#f5dfb0';c.fillRect(1550,267,376,28);
    for(let i=0;i<8;i++)c.fillRect(1576+44*i,144,24,130);
    c.beginPath();c.moveTo(1534,150);c.lineTo(1735,65);c.lineTo(1941,150);c.fill();
    for(const [x,y,size] of [[60,745,660],[163,744,520],[277,760,395],[384,784,294],[1503,437,242],[1975,525,426],[1910,703,369]]){
      c.fillStyle='#142f2f';c.fillRect(x-6,y-size*.45,12,size*.45);
      for(let j=0;j<26;j++){
        const t=j/26;c.beginPath();c.ellipse(x+rand()*9,y-size*(1-t*.66),size*(.004+.1*Math.sin(t*2.7)),size*.075,0,0,Math.PI*2);c.fill();
      }
    }
    for(let y=0;y<h;y+=9)for(let x=-6;x<w;x+=10){
      c.fillStyle=rand()<.5?'rgba(255,236,176,.12)':'rgba(44,26,22,.12)';c.fillRect(x+y%7,y,9,8);
    }
    for(const i of [11,27]){c.lineWidth=6;c.strokeStyle='#efce89';c.strokeRect(i,i,w-2*i,h-2*i)}
  })});
  trim(0,8.51,-17.87,10.1,4.06,.2,blue);
  const frieze=new T.PlaneGeometry(9.8,3.7);solid(frieze,mosaic,0,8.51,-17.75);frieze.dispose();
  for(const y of [6.58,10.44])trim(0,y,-17.73,10.12,.12,.15,gilding);
  block(0,-17.83,10.1,.35);

  // Opposite the mosaic, a celestial disc inlaid in the west wall. A fixed
  // star chart, with raised meridians and a cast sun in front of the enamel.
  const enamel=new T.MeshBasicMaterial({map:canvas(1024,1024,(c,w,h)=>{
    c.translate(w/2,h/2);
    const sky=c.createRadialGradient(-75,-80,0,0,0,500);
    sky.addColorStop(0,'#276164');sky.addColorStop(.79,'#133a40');sky.addColorStop(1,'#0d262c');
    c.fillStyle=sky;c.fillRect(-512,-512,w,h);
    for(let i=1;i<=440;i++){
      const r=Math.sqrt(i/440)*375,a=i*2.399963;
      c.beginPath();c.arc(r*Math.sin(a),r*Math.cos(a),i%13?1.5:4,0,2*Math.PI);c.fillStyle='#eedaa3';c.fill();
    }
    c.strokeStyle='#c99d50';
    for(const r of [182,292,380,392,456,479]){
      c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.lineWidth=r===392?8:3;c.stroke();
    }
    for(let i=0;i<120;i++){
      c.rotate(Math.PI/60);c.fillStyle='#edcd89';c.fillRect(-1,454,3,i%5?10:22);
      if(i%5===0){
        c.beginPath();c.moveTo(0,402);c.lineTo(8,426);c.lineTo(0,447);c.lineTo(-8,426);c.fill();
        c.beginPath();c.moveTo(0,380);c.lineTo(0,183);c.lineWidth=1.5;c.stroke();
      }
    }
  })});
  const disc=new T.CircleGeometry(3.62,96);
  trim(0,6.44,23.88,9.95,8.42,.24);
  block(0,23.73,10.25,.54);
  for(const y of [2.19,10.69]){
    trim(0,y,23.74,10.25,.19,.43);
    trim(0,y,23.5,10.25,.061,.07,gilding);
  }
  const bezel=new T.CylinderGeometry(1,1,1,80),fillet=new T.TorusGeometry(1,.038,6,80);
  solid(bezel,stone,0,6.44,23.76,4.05,.26,4.05,Math.PI/2);
  solid(fillet,gilding,0,6.44,23.61,3.94,3.94,1.2);
  solid(bezel,blue,0,6.44,23.69,3.84,.23,3.84,Math.PI/2);bezel.dispose();
  solid(disc,enamel,0,6.44,23.56,1,1,1,0,Math.PI);disc.dispose();
  for(const radius of [3.68,2.76,1.36])solid(fillet,gilding,0,6.44,23.52,radius,radius,1.45);
  for(const tilt of [-.61,.61])solid(fillet,gilding,0,6.44,23.48,2.75,.98,1,0,0,tilt);
  fillet.dispose();
  solid(sun,gilding,0,6.44,23.39,2.53,2.53,1.9,0,Math.PI);
  solid(bead,gilding,0,6.44,23.33,.65,.65,.34);
  for(const side of [-1,1])for(const end of [-1,1]){
    solid(sun,gilding,side*4,6.44+end*3.32,23.74,.72,.72,1,0,Math.PI);
    solid(bead,gilding,side*4,6.44+end*3.32,23.7,.18,.18,.1);
  }

  // Incised lettering on limestone, beneath the sun and laurel tympanum.
  const inscription=new T.MeshLambertMaterial({map:canvas(1536,384,(c,w,h)=>{
    c.fillStyle='#fff2d7';c.fillRect(0,0,w,h);c.textAlign='center';
    for(const [offset,tint] of [[4,'#fffef4'],[-3,'#987544'],[0,'#492f1b']]){
      c.fillStyle=tint;c.font='168px Georgia,serif';c.fillText('A U R E L I A',w/2,210+offset);
      c.font='44px Georgia,serif';c.fillText('G R A N D    H O T E L',w/2,302+offset);
    }
    c.fillStyle='#b28b47';for(const x of [155,1080])c.fillRect(x,284,301,5);
    c.lineWidth=5;c.strokeStyle='#cbac70';c.strokeRect(15,15,w-30,h-30);
  })});
  const panel=new T.PlaneGeometry(11.6,2.9);
  const pediment=new T.Shape();pediment.moveTo(-6.52,14.7);pediment.lineTo(6.52,14.7);pediment.lineTo(0,17.82);pediment.closePath();
  const tympanum=new T.ExtrudeGeometry(pediment,{bevelEnabled:false,depth:.64});
  for(const z of [-17.61,23.61]){
    const face=z<0?1:-1,rotation=z<0?0:Math.PI;
    trim(0,12.86,z-face*.16,12,3.3,.74);
    solid(tympanum,stone,0,0,z-face*.29,1,1,1,0,rotation);
    for(const x of [-5.93,5.93])trim(x,12.86,z,.22,3.28,.52,gilding);
    for(const y of [11.3,14.42]){
      trim(0,y,z,12.4,.2,.62,gilding);trim(0,y+(y<12?-.24:.24),z,12.86,.28,.8);
    }
    solid(panel,inscription,0,12.86,z+face*.22,1,1,1,0,rotation);
    // A shallow pediment rises from the cornice. The two ends face inwards.
    for(const s of [-1,1]){
      const base=z<0?6:0;
      trim(s*6.58,14.8,z,.64,.81,.74);
      for(const y of [14.4,15.2])trim(s*6.58,y,z,.82,.11,.86,gilding);
      solid(bead,gilding,s*6.58,14.8,z+face*.36,.19,.19,.115);
      trim(s*5.78,(base+11)/2,z-face*.22,.98,11-base,.54);
      block(s*5.78,z-face*.13,1.35,.75);
      for(const y of [base+.18,base+.47,10.57,10.84]){
        trim(s*5.78,y,z-face*.13,1.32,.23,.72);
        trim(s*5.78,y+.12,z-face*.13,1.35,.045,.75,gilding);
      }
      for(let j=-2;j<=2;j++)trim(s*5.78+j*.18,(base+11)/2,z+face*.05,.051,9.63-base,.057,gilding);
      solid(cube,stone,s*3.23,16.43,z,7.33,.36,.92,0,0,-s*.442);
      solid(cube,gilding,s*3.23,16.17,z,7.22,.105,.84,0,0,-s*.442);
      for(let i=0;i<10;i++){
        const a=i*.195+.16;
        for(const side of [-1,1]){
          const r=1.36+.092*side;
          solid(leaf,gilding,s*r*Math.sin(a),16.14-r*.84*Math.cos(a),z+face*.38,.085,.23,.075,0,0,s*(a-Math.PI/2+side*.5));
        }
      }
    }
    solid(drum,blue,0,16.14,z+face*.3,1,.32,1,Math.PI/2);
    solid(ring,gilding,0,16.14,z+face*.46,1,1,1);
    solid(sun,gilding,0,16.14,z+face*.47,1,1,1,0,rotation);
    solid(bead,gilding,0,16.14,z+face*.5,.29,.29,.21);
    for(const x of [-13,13]){
      solid(ring,gilding,x,12.1,z+(z<0?.2:-.2),1.3,1.3,.9);
      solid(bead,stone,x,12.1,z,.77,.77,.16);
      for(let a=0;a<12;a++){
        const angle=a*Math.PI/6;
        solid(leaf,gilding,x+Math.sin(angle)*.67,12.1+Math.cos(angle)*.67,z+(z<0?.23:-.23),.13,.36,.08,0,0,-angle);
      }
    }
  }
  for(const [material,batch] of batches){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(batch.p,3));geometry.setAttribute('normal',new T.Float32BufferAttribute(batch.n,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(batch.uv,2));geometry.setIndex(batch.i);geometry.computeBoundingSphere();
    const mesh=new T.Mesh(geometry,material);mesh.name='Aurelia hall architecture';root.add(mesh);
  }
  for(const geometry of [cube,shaft,drum,bead,ring,leaf,tympanum,sun,panel])geometry.dispose();
}
