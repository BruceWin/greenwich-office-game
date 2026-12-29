function hotelReception({root,box,block}){
  // Everything stays in x=7.35..14.45, z=11.35..13.75. The guest side is +Z.
  const gold=new T.MeshStandardMaterial({color:0xb89350,metalness:.76,roughness:.3});
  const teal=new T.MeshStandardMaterial({color:0x123d3c,roughness:.38,metalness:.16});
  const black=new T.MeshStandardMaterial({color:0x14191c,roughness:.5,metalness:.18});
  const silver=new T.MeshStandardMaterial({color:0x7f898b,metalness:.8,roughness:.28});
  const green=new T.MeshStandardMaterial({color:0x33533c,roughness:.8});
  const petal=new T.MeshStandardMaterial({color:0xf5e6d4,roughness:.72});
  const garnet=new T.MeshStandardMaterial({color:0x782c3c,roughness:.66});
  const marble=new T.MeshStandardMaterial({color:0xf1e7d5,roughness:.27,map:canvas(1024,256,(c,w,h)=>{
    c.fillStyle='#eee7d7';c.fillRect(0,0,w,h);
    for(let j=0;j<30;j++){
      c.strokeStyle=j%4?'rgba(127,113,92,.13)':'rgba(153,125,78,.23)';
      c.lineWidth=j%4?.7:1.6;c.beginPath();
      for(let x=0;x<=w;x+=8)c.lineTo(x,j*17-130+x*.16+14*Math.sin(x*.008+j*4)+3*Math.sin(x*.037+j));
      c.stroke();
    }
  })});
  const batches=new Map(),dummy=new T.Object3D();
  const sphere=new T.SphereGeometry(1,12,8),cylinder=new T.CylinderGeometry(1,1,1,32);
  function part(g,m,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
    let byMaterial=batches.get(g);if(!byMaterial)batches.set(g,byMaterial=new Map());
    let matrices=byMaterial.get(m);if(!matrices)byMaterial.set(m,matrices=[]);
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();matrices.push(dummy.matrix.clone());
  }
  function capsule(y,height,radius,material){
    box(10.9,y,12.5,5.2,height,radius*2,material);
    for(const x of [8.3,13.5])part(cylinder,material,x,y,12.5,radius,height,radius);
  }
  capsule(.095,.19,.9,gold);
  capsule(.61,.94,.85,teal);
  capsule(1.105,.065,.91,gold);
  capsule(1.18,.1,.95,marble);
  // Fine reeds, panel mouldings and stone end cheeks read from across the hall.
  for(let i=0;i<49;i++)box(8.39+i*.104,.61,13.353,.016,.79,.022,gold);
  for(const x of [8.65,10.9,13.15]){
    box(x,.62,13.38,1.85,.66,.035,teal);
    for(const y of [.28,.96])box(x,y,13.408,1.89,.016,.019,gold);
    for(const dx of [-.945,.945])box(x+dx,.62,13.408,.016,.69,.019,gold);
  }
  for(const x of [7.57,14.23])box(x,.65,12.5,.17,.91,.98,marble);
  block(10.9,12.5,7.1,2.5);
  function label(x,y,z,w,h,draw){
    const m=new T.MeshBasicMaterial({map:canvas(1024,512,draw),transparent:true,depthWrite:false});
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),m);mesh.position.set(x,y,z);root.add(mesh);return mesh;
  }
  label(10.9,.63,13.432,1.62,.52,(c,w,h)=>{
    c.fillStyle='#d4b67c';c.textAlign='center';
    c.font='48px serif';c.fillText('✦',w/2,115);
    c.font='72px Georgia,serif';c.fillText('A U R E L I A',w/2,250);
    c.font='25px Georgia,serif';c.fillText('G R A N D   H O T E L',w/2,345);
    c.fillRect(w*.35,392,w*.3,2);
  });
  // Dell UltraSharp-style display, silver stand and weighted foot.
  box(11,1.254,12.94,.41,.038,.29,silver);
  box(11,1.45,12.885,.075,.39,.065,silver);
  box(11,1.73,13,.697,.416,.045,black);
  box(11,1.73,12.969,.6,.34,.025,black);
  label(11,1.744,13.024,.657,.364,(c,w,h)=>drawMakerPortal(c,w,h,true));
  label(11,1.536,13.025,.061,.022,(c,w,h)=>{
    c.strokeStyle='#afb8b9';c.lineWidth=26;c.beginPath();c.ellipse(w/2,h/2,230,222,0,0,Math.PI*2);c.stroke();
    c.fillStyle='#c4cccc';c.font='bold 145px sans-serif';c.textAlign='center';c.fillText('DELL',w/2,305);
  });
  part(sphere,silver,11.302,1.539,13.025,.003,.003,.002);
  box(10.96,1.249,13.38,.48,.025,.162,black);
  for(let row=0;row<5;row++)for(let col=0;col<15;col++)box(10.739+col*.03,1.265,13.325+row*.025,.023,.005,.018,0x51585b);
  box(10.95,1.269,13.43,.16,.004,.018,0x7b8487);
  box(11.39,1.235,13.39,.21,.009,.23,0x253e40);
  part(sphere,black,11.39,1.265,13.39,.034,.023,.054);
  // Compact Dell tower: inset intake, I/O sockets, power button and metal feet.
  box(13.08,1.43,12.83,.19,.39,.36,black);
  box(13.08,1.43,13.014,.161,.35,.009,0x272e31);
  for(let i=0;i<16;i++)box(13.08,1.31+i*.012,13.02,.125,.003,.003,0x080d0f);
  for(const x of [13.037,13.075])box(x,1.556,13.023,.022,.008,.004,0x090d10);
  part(sphere,silver,13.123,1.564,13.024,.009,.009,.003);
  // Concierge bell: turned foot, domed brass shell and spring-loaded button.
  part(cylinder,black,12.03,1.244,13.24,.115,.026,.115);
  part(cylinder,gold,12.03,1.264,13.24,.105,.018,.105);
  part(sphere,gold,12.03,1.278,13.24,.09,.072,.09);
  part(cylinder,gold,12.03,1.356,13.24,.012,.04,.012);
  part(sphere,gold,12.03,1.379,13.24,.033,.009,.033);
  // Leather guest ledger with gilt page edges and a pen on its rest.
  box(12.52,1.252,13.29,.36,.038,.28,garnet);
  box(12.52,1.255,13.298,.337,.019,.26,0xd4c5a0);
  box(12.52,1.278,13.29,.36,.009,.28,garnet);
  box(12.52,1.285,13.29,.015,.004,.235,gold);
  part(cylinder,gold,12.8,1.257,13.3,.007,.26,.007,Math.PI/2,0,-.2);
  // Brass urn and a low, hand-arranged bouquet of ivory and burgundy flowers.
  const urn=new T.LatheGeometry([[0,0],[.16,0],[.17,.025],[.1,.065],[.08,.12],[.19,.21],[.235,.4],[.21,.45],[.185,.45],[.205,.4],[.16,.25],[0,.2]].map(p=>new T.Vector2(...p)),32);
  part(urn,gold,8.62,1.23,12.85,1,1,1);
  for(let i=0;i<17;i++){
    const a=i*2.39996,r=.12+.27*Math.sqrt(i/17),x=8.62+Math.cos(a)*r,z=12.85+Math.sin(a)*r;
    const y=1.83+.27*(1-r/.42)+.045*Math.sin(i*4);
    const from=new T.Vector3(8.62,1.56,12.85),to=new T.Vector3(x,y,z),delta=to.clone().sub(from);
    dummy.position.copy(from.add(to).multiplyScalar(.5));dummy.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.clone().normalize());dummy.scale.set(.006,delta.length(),.006);dummy.updateMatrix();
    let by=batches.get(cylinder);if(!by)batches.set(cylinder,by=new Map());if(!by.has(green))by.set(green,[]);by.get(green).push(dummy.matrix.clone());
    part(sphere,green,x+.05,y-.14,z,.12,.025,.055,0,a,.55);
    for(let p=0;p<5;p++){
      const b=p*Math.PI*2/5;part(sphere,i%5===0?garnet:petal,x+.041*Math.cos(b),y,z+.041*Math.sin(b),.052,.034,.043,0,b,.3);
    }
    part(sphere,gold,x,y+.023,z,.019,.013,.019);
  }
  // Only the repeated shapes below create meshes; hardware and petals are instanced.
  for(const [geometry,materials] of batches)for(const [material,matrices] of materials){
    const mesh=new T.InstancedMesh(geometry,material,matrices.length);
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.instanceMatrix.needsUpdate=true;root.add(mesh);
  }
  return {x:11,z:13};
}
