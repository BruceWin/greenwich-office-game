function hotelStairs({root,box,block}){
  // A single ceremonial flight: no centre rail or furniture in the procession.
  // Four Seasons Downtown's continuous bronze rail informs the edge treatment;
  // the turned stone and gilded newels belong to Aurelia's Roman idiom.
  const clamp=t=>Math.max(0,Math.min(1,t));
  const widthAt=z=>5.8+1.85*Math.pow(1-clamp((3-z)/15),3);
  // Include the projecting newel plinths when reporting the unobstructed span.
  const halfWidth=z=>widthAt(z)-.2;
  const heightAt=z=>6*clamp((3-z)/15);
  const marbleMap=canvas(512,512,(ctx,w,h)=>{
    ctx.fillStyle='#eee5d3';ctx.fillRect(0,0,w,h);
    for(let n=0;n<32;n++){
      ctx.beginPath();
      const ox=(n*193)%700-120,oy=(n*113)%620-70;
      ctx.moveTo(ox,oy);
      ctx.bezierCurveTo(ox+80,oy+38,ox-10,oy+130,ox+190,oy+230);
      ctx.strokeStyle=n%5?'rgba(126,114,93,.09)':'rgba(155,125,74,.15)';
      ctx.lineWidth=n%5?1:2.2;ctx.stroke();
    }
  });
  marbleMap.wrapS=marbleMap.wrapT=T.RepeatWrapping;
  const marble=new T.MeshLambertMaterial({color:0xfff8e7,map:marbleMap});
  const shadedStone=new T.MeshLambertMaterial({color:0xc9bca2});
  const gold=new T.MeshStandardMaterial({color:0xbb914a,roughness:.28,metalness:.72});
  const walnut=new T.MeshStandardMaterial({color:0x3a2620,roughness:.27,metalness:.08});
  const teal=new T.MeshStandardMaterial({color:0x164e50,roughness:.36,metalness:.14});
  const garnet=new T.MeshStandardMaterial({color:0x672e30,roughness:.3,metalness:.15});
  const light=new T.MeshBasicMaterial({color:0xffdba3});
  // One small alpha ramp bakes the contact below each lip and at the tread back.
  // Unlit pigment retains depth under the hall's strong fill without shadow maps.
  const contactMap=canvas(8,64,(ctx,w,h)=>{
    const gradient=ctx.createLinearGradient(0,0,0,h);
    gradient.addColorStop(0,'rgba(67,52,35,.58)');
    gradient.addColorStop(.24,'rgba(75,59,41,.32)');
    gradient.addColorStop(.65,'rgba(83,66,47,.10)');
    gradient.addColorStop(1,'rgba(83,66,47,0)');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  });
  const contact=new T.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false,toneMapped:false});
  const batches=new Map();
  const cube=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,10,6);
  const cylinder=new T.CylinderGeometry(1,1,1,12);
  const matrix=new T.Matrix4(),normalMatrix=new T.Matrix3(),point=new T.Vector3(),normal=new T.Vector3();
  function add(geo,material,x=0,y=0,z=0,sx=1,sy=1,sz=1,quaternion){
    let bucket=batches.get(material);
    if(!bucket){bucket={p:[],n:[],uv:[],i:[]};batches.set(material,bucket);}
    matrix.compose(new T.Vector3(x,y,z),quaternion||new T.Quaternion(),new T.Vector3(sx,sy,sz));
    normalMatrix.getNormalMatrix(matrix);
    const p=geo.attributes.position,n=geo.attributes.normal,uv=geo.attributes.uv;
    const offset=bucket.p.length/3;
    if(geo.index)for(let i=0;i<geo.index.count;i++)bucket.i.push(offset+geo.index.getX(i));
    else for(let i=0;i<p.count;i++)bucket.i.push(offset+i);
    for(let j=0;j<p.count;j++){
      point.fromBufferAttribute(p,j).applyMatrix4(matrix);
      normal.fromBufferAttribute(n,j).applyMatrix3(normalMatrix).normalize();
      bucket.p.push(point.x,point.y,point.z);bucket.n.push(normal.x,normal.y,normal.z);
      // World-space stone mapping keeps the broad treads finely veined.
      if(material===marble)bucket.uv.push((point.x+point.y*.63)/5,(point.z+point.y*.82)/5);
      else bucket.uv.push(uv?uv.getX(j):0,uv?uv.getY(j):0);
    }
  }
  function stoneBox(x,y,z,w,h,d,material=marble){add(cube,material,x,y,z,w,h,d);}
  function pipe(points,radius,material,segments=points.length*3){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const geometry=new T.TubeGeometry(curve,segments,radius,7,false);
    add(geometry,material);geometry.dispose();
  }
  function band(points,width,depth,material){
    // A vertical-faced moulding with a flat top; unlike a tube this reads as stone.
    const positions=[];
    for(let i=0;i<points.length-1;i++){
      const a=points[i],b=points[i+1],dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);
      const nx=-dz/length*width/2,nz=dx/length*width/2;
      const v=[
        [a[0]+nx,a[1],a[2]+nz],[a[0]-nx,a[1],a[2]-nz],
        [b[0]-nx,b[1],b[2]-nz],[b[0]+nx,b[1],b[2]+nz],
        [a[0]+nx,a[1]-depth,a[2]+nz],[a[0]-nx,a[1]-depth,a[2]-nz],
        [b[0]-nx,b[1]-depth,b[2]-nz],[b[0]+nx,b[1]-depth,b[2]+nz]
      ];
      for(const face of [[0,3,2,0,2,1],[0,4,7,0,7,3],[1,2,6,1,6,5],[4,5,6,4,6,7],[0,1,5,0,5,4],[3,7,6,3,6,2]]){
        for(const j of face)positions.push(...v[j]);
      }
    }
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.computeVertexNormals();
    add(geometry,material);geometry.dispose();
  }
  // Forty shallow solid steps fill the whole width, including the flared edges.
  for(let i=0;i<40;i++){
    const front=3-i*.375,back=front-.375,y=(i+1)*.15;
    const wf=widthAt(front),wb=widthAt(back);
    const shape=new T.Shape();shape.moveTo(-wf,front);shape.lineTo(wf,front);shape.lineTo(wb,back);shape.lineTo(-wb,back);shape.closePath();
    const geometry=new T.ExtrudeGeometry(shape,{depth:y,bevelEnabled:false,steps:1});
    geometry.rotateX(Math.PI/2);geometry.translate(0,y,0);
    add(geometry,marble);geometry.dispose();
    // A rounded bullnose catches the warm hall light across each full tread.
    add(cylinder,marble,0,y-.035,front+.014,.045,wf*2,.045,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI/2));
    const shadows=new T.BufferGeometry(),vertices=[],uvs=[];
    // Recessed riser wash fades downwards from immediately below the bullnose.
    const riser=[[-wf,y-.143,front+.002],[wf,y-.143,front+.002],[wf,y-.073,front+.002],[-wf,y-.073,front+.002]];
    const quads=[riser];
    if(i<39){
      const reach=back+.15,w=widthAt(reach);
      // The landing is flush with the final tread, so it casts no contact line.
      quads.push([[-w,y+.002,reach],[w,y+.002,reach],[wb,y+.002,back+.001],[-wb,y+.002,back+.001]]);
    }
    const coords=[[0,0],[1,0],[1,1],[0,1]];
    for(const quad of quads)for(const j of [0,1,2,0,2,3]){vertices.push(...quad[j]);uvs.push(...coords[j]);}
    shadows.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    shadows.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));shadows.computeVertexNormals();
    add(shadows,contact);shadows.dispose();
    for(const side of [-1,1]){
      stoneBox(side*(wf-1.03),y+.003,(front+back)/2,.028,.009,.346,gold);
      stoneBox(side*(wf-.62),y+.004,(front+back)/2,.22,.01,.31,teal);
      stoneBox(side*(wf-.62),y+.01,front-.19,.075,.012,.075,gold);
    }
  }
  const profile=[[.13,0],[.15,.045],[.15,.095],[.09,.13],[.072,.2],[.105,.27],[.115,.35],[.09,.43],[.062,.51],[.065,.65],[.095,.7],[.095,.745],[.13,.775],[.13,.82]];
  const baluster=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),12);
  function spindle(x,y,z){
    add(baluster,marble,x,y,z);
    add(cylinder,gold,x,y+.12,z,.095,.035,.095);
    add(cylinder,gold,x,y+.745,z,.108,.027,.108);
  }
  function newel(x,y,z){
    stoneBox(x,y+.09,z,.72,.18,.72);
    stoneBox(x,y+.22,z,.59,.12,.59);
    stoneBox(x,y+.68,z,.45,.86,.45);
    stoneBox(x,y+1.1,z,.62,.12,.62);
    stoneBox(x,y+1.18,z,.67,.07,.67,gold);
    stoneBox(x,y+.66,z+.229,.27,.46,.015,teal);
    add(sphere,gold,x,y+1.35,z,.16,.18,.16);
    add(sphere,garnet,x,y+.68,z+.247,.065,.1,.035);
  }
  for(const side of [-1,1]){
    const rail=[];
    for(let i=0;i<=100;i++){
      const z=3-i*.15;rail.push([side*(widthAt(z)+.22),heightAt(z),z]);
    }
    // Widened stone stringers hide the stair ends and carry the continuous rail.
    band(rail.map(p=>[p[0],p[1]+.2,p[2]]),.49,.42,shadedStone);
    band(rail.map(p=>[p[0],p[1]+.23,p[2]]),.55,.075,marble);
    for(let i=0;i<=32;i++){
      const z=3-i*15/32;spindle(side*(widthAt(z)+.22),heightAt(z)+.23,z);
    }
    band(rail.map(p=>[p[0],p[1]+1.115,p[2]]),.34,.09,marble);
    pipe(rail.map(p=>[p[0],p[1]+1.18,p[2]]),.062,walnut,120);
    pipe(rail.map(p=>[p[0]-side*.17,p[1]+1.08,p[2]]),.018,gold,100);
    // Small warm inset lenses suggest concealed lighting without extra lights.
    for(let i=1;i<9;i++){
      const z=3-i*15/9;
      add(sphere,light,side*(widthAt(z)-.055),heightAt(z)+.09,z,.035,.025,.1);
    }
    newel(side*(widthAt(3)+.22),0,3);
    newel(side*(widthAt(-12)+.22),6,-12);
    // Landing edge rails stop at the side walls and leave the whole flight open.
    const start=widthAt(-12)+.22,end=19.45,landing=[];
    for(let i=0;i<=40;i++){
      const u=i/40,x=start+(end-start)*u;
      landing.push([side*x,6,-12-.35*Math.sin(Math.PI*u/2)]);
    }
    band(landing.map(p=>[p[0],p[1]+.18,p[2]]),.48,.18,marble);
    for(let i=1;i<22;i++){
      const u=i/22,x=start+(end-start)*u,z=-12-.35*Math.sin(Math.PI*u/2);
      spindle(side*x,6.18,z);
    }
    band(landing.map(p=>[p[0],p[1]+1.065,p[2]]),.34,.09,marble);
    pipe(landing.map(p=>[p[0],p[1]+1.13,p[2]]),.062,walnut,60);
    pipe(landing.map(p=>[p[0],p[1]+1.025,p[2]+.17]),.018,gold,60);
    newel(side*end,6,-12.35);
  }
  for(const [material,bucket] of batches){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(bucket.p,3));
    geometry.setAttribute('normal',new T.Float32BufferAttribute(bucket.n,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(bucket.uv,2));
    geometry.setIndex(bucket.i);
    const mesh=new T.Mesh(geometry,material);mesh.name='Aurelia grand stair';root.add(mesh);
  }
  cube.dispose();sphere.dispose();cylinder.dispose();baluster.dispose();
  // Movement owns the slope and the side/landing collision constraints.
  return {halfWidth};
}
